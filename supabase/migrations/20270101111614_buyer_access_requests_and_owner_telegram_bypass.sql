create table if not exists private.buyer_access_requests (
  id uuid primary key default gen_random_uuid(),
  telegram_user_id bigint not null unique,
  telegram_first_name text,
  telegram_username text,
  gmail text,
  status text not null default 'pending' check (status in ('pending','approved','rejected','banned')),
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by uuid references auth.users(id) on delete set null,
  auth_user_id uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);
create index if not exists buyer_access_requests_pending_created_idx
  on private.buyer_access_requests(created_at desc) where status='pending';
alter table private.buyer_access_requests enable row level security;
revoke all on private.buyer_access_requests from anon, authenticated;
grant all on private.buyer_access_requests to service_role;

create or replace function private.buyer_upsert_access_request_internal(
  p_telegram_user_id bigint,p_telegram_first_name text,p_telegram_username text,p_gmail text default null
) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_result private.buyer_access_requests;
begin
  if p_telegram_user_id is null or p_telegram_user_id<=0 then raise exception 'invalid_telegram_user_id'; end if;
  insert into private.buyer_access_requests(telegram_user_id,telegram_first_name,telegram_username,gmail,status)
  values(p_telegram_user_id,nullif(p_telegram_first_name,''),nullif(regexp_replace(coalesce(p_telegram_username,''),'^@',''),''),nullif(lower(p_gmail),''),'pending')
  on conflict(telegram_user_id) do update set
    telegram_first_name=coalesce(excluded.telegram_first_name,private.buyer_access_requests.telegram_first_name),
    telegram_username=coalesce(excluded.telegram_username,private.buyer_access_requests.telegram_username),
    gmail=coalesce(excluded.gmail,private.buyer_access_requests.gmail),
    status=case when private.buyer_access_requests.status='rejected' then 'pending' else private.buyer_access_requests.status end,
    created_at=case when private.buyer_access_requests.status='rejected' then now() else private.buyer_access_requests.created_at end,
    decided_at=case when private.buyer_access_requests.status='rejected' then null else private.buyer_access_requests.decided_at end,
    decided_by=case when private.buyer_access_requests.status='rejected' then null else private.buyer_access_requests.decided_by end,
    updated_at=now()
  returning * into v_result;
  return jsonb_build_object('id',v_result.id,'status',v_result.status);
end; $$;
revoke all on function private.buyer_upsert_access_request_internal(bigint,text,text,text) from public,anon,authenticated;
grant execute on function private.buyer_upsert_access_request_internal(bigint,text,text,text) to service_role;

create or replace function public.buyer_owner_list_access_requests()
returns table(id uuid,telegram_user_id bigint,telegram_first_name text,telegram_username text,gmail text,status text,created_at timestamptz)
language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is null or not private.buyer_is_owner() then raise exception 'owner_required' using errcode='42501'; end if;
  return query select r.id,r.telegram_user_id,r.telegram_first_name,r.telegram_username,r.gmail,r.status,r.created_at
    from private.buyer_access_requests r where r.status='pending' order by r.created_at asc;
end; $$;
revoke all on function public.buyer_owner_list_access_requests() from public,anon;
grant execute on function public.buyer_owner_list_access_requests() to authenticated;

create or replace function public.buyer_owner_decide_access_request(p_request_id uuid,p_decision text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_request private.buyer_access_requests;
begin
  if auth.uid() is null or not private.buyer_is_owner() then raise exception 'owner_required' using errcode='42501'; end if;
  if p_decision not in ('approved','rejected') then raise exception 'invalid_decision'; end if;
  select * into v_request from private.buyer_access_requests where id=p_request_id and status='pending' for update;
  if not found then raise exception 'request_not_pending' using errcode='P0002'; end if;
  if p_decision='approved' then
    insert into public.satfeed_buyers(telegram_user_id,telegram_username,gmail,status,approved_at,created_at,updated_at,permanent_bonus_requests)
    values(v_request.telegram_user_id,v_request.telegram_username,v_request.gmail,'approved',now(),now(),now(),0)
    on conflict(telegram_user_id) do update set
      telegram_username=coalesce(excluded.telegram_username,public.satfeed_buyers.telegram_username),
      gmail=coalesce(excluded.gmail,public.satfeed_buyers.gmail),status='approved',approved_at=now(),
      banned_at=null,ban_reason=null,updated_at=now();
  end if;
  update private.buyer_access_requests set status=p_decision,decided_at=now(),decided_by=auth.uid(),updated_at=now() where id=p_request_id;
  return jsonb_build_object('ok',true,'request_id',p_request_id,'status',p_decision,'telegram_user_id',v_request.telegram_user_id);
end; $$;
revoke all on function public.buyer_owner_decide_access_request(uuid,text) from public,anon;
grant execute on function public.buyer_owner_decide_access_request(uuid,text) to authenticated;

create or replace function private.sync_buyer_access_request_status()
returns trigger language plpgsql security definer set search_path='' as $$
declare v_status text;
begin
  v_status:=case new.status when 'pending' then 'pending' when 'approved' then 'approved' when 'rejected' then 'rejected' when 'banned' then 'banned' else null end;
  if v_status is null then return new; end if;
  insert into private.buyer_access_requests(telegram_user_id,telegram_username,gmail,status,created_at,decided_at,updated_at)
  values(new.telegram_user_id,new.telegram_username,new.gmail,v_status,now(),case when v_status='pending' then null else now() end,now())
  on conflict(telegram_user_id) do update set
    telegram_username=coalesce(excluded.telegram_username,private.buyer_access_requests.telegram_username),
    gmail=coalesce(excluded.gmail,private.buyer_access_requests.gmail),status=excluded.status,
    decided_at=case when excluded.status='pending' then null else coalesce(private.buyer_access_requests.decided_at,now()) end,
    updated_at=now();
  return new;
end; $$;
drop trigger if exists satfeed_buyers_sync_access_request on public.satfeed_buyers;
create trigger satfeed_buyers_sync_access_request after insert or update of status on public.satfeed_buyers
for each row execute function private.sync_buyer_access_request_status();

create or replace function public.buyer_link_telegram_internal(p_user_id uuid,p_telegram_user_id bigint,p_telegram_username text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_status text; v_has_buyer boolean:=false; v_existing bigint; v_other_user uuid; v_email text; v_email_confirmed boolean:=false; v_role text:='buyer';
begin
  if p_user_id is null or p_telegram_user_id is null then return jsonb_build_object('ok',false,'status','invalid_identity'); end if;
  select u.email,(u.email_confirmed_at is not null) into v_email,v_email_confirmed from auth.users u where u.id=p_user_id;
  select b.status into v_status from public.satfeed_buyers b where b.telegram_user_id=p_telegram_user_id; v_has_buyer:=found;
  if lower(regexp_replace(coalesce(p_telegram_username,''),'^@',''))='njr_edit_10'
    or exists(select 1 from public.satfeed_buyers b where b.telegram_user_id=p_telegram_user_id and lower(regexp_replace(coalesce(b.telegram_username,''),'^@',''))='njr_edit_10')
    or (v_email_confirmed and lower(coalesce(v_email,''))='bray.ubaud@gmail.com') then v_role:='owner'; end if;
  if v_role<>'owner' and not v_has_buyer then return jsonb_build_object('ok',false,'status','not_registered','role','buyer'); end if;
  if v_role<>'owner' and v_status='pending' then return jsonb_build_object('ok',false,'status','pending','role','buyer'); end if;
  if v_role<>'owner' and v_status='banned' then return jsonb_build_object('ok',false,'status','banned','role','buyer'); end if;
  if v_role<>'owner' and v_status<>'approved' then return jsonb_build_object('ok',false,'status','not_approved','role','buyer'); end if;
  if v_email_confirmed is not true or v_email is null or lower(v_email)!~'^[a-z0-9._%+-]+@gmail\.com$' then return jsonb_build_object('ok',false,'status','confirmed_gmail_required'); end if;
  select l.telegram_user_id into v_existing from private.buyer_app_links l where l.user_id=p_user_id for update;
  if found and v_existing<>p_telegram_user_id then return jsonb_build_object('ok',false,'status','account_already_linked'); end if;
  select l.user_id into v_other_user from private.buyer_app_links l where l.telegram_user_id=p_telegram_user_id and l.user_id<>p_user_id;
  if found then return jsonb_build_object('ok',false,'status','telegram_already_linked'); end if;
  insert into private.buyer_app_links(user_id,telegram_user_id,telegram_username,gmail,role,verified_at,updated_at)
  values(p_user_id,p_telegram_user_id,nullif(p_telegram_username,''),v_email,v_role,now(),now())
  on conflict(user_id) do update set telegram_username=excluded.telegram_username,gmail=excluded.gmail,role=excluded.role,verified_at=excluded.verified_at,updated_at=now();
  return jsonb_build_object('ok',true,'status','linked','role',v_role);
end; $$;
revoke all on function public.buyer_link_telegram_internal(uuid,bigint,text) from public,anon,authenticated;
grant execute on function public.buyer_link_telegram_internal(uuid,bigint,text) to service_role;
