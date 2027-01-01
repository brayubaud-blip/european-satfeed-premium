create or replace function private.buyer_upsert_access_request_internal(
  p_telegram_user_id bigint,p_telegram_first_name text,p_telegram_username text,p_gmail text default null,p_auth_user_id uuid default null
) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_result private.buyer_access_requests;
begin
  if p_telegram_user_id is null or p_telegram_user_id<=0 then raise exception 'invalid_telegram_user_id'; end if;
  insert into private.buyer_access_requests(telegram_user_id,telegram_first_name,telegram_username,gmail,auth_user_id,status)
  values(p_telegram_user_id,nullif(p_telegram_first_name,''),nullif(regexp_replace(coalesce(p_telegram_username,''),'^@',''),''),nullif(lower(p_gmail),''),p_auth_user_id,'pending')
  on conflict(telegram_user_id) do update set
    telegram_first_name=coalesce(excluded.telegram_first_name,private.buyer_access_requests.telegram_first_name),
    telegram_username=coalesce(excluded.telegram_username,private.buyer_access_requests.telegram_username),
    gmail=coalesce(excluded.gmail,private.buyer_access_requests.gmail),
    auth_user_id=coalesce(excluded.auth_user_id,private.buyer_access_requests.auth_user_id),
    status=case when private.buyer_access_requests.status='rejected' then 'pending' else private.buyer_access_requests.status end,
    created_at=case when private.buyer_access_requests.status='rejected' then now() else private.buyer_access_requests.created_at end,
    decided_at=case when private.buyer_access_requests.status='rejected' then null else private.buyer_access_requests.decided_at end,
    decided_by=case when private.buyer_access_requests.status='rejected' then null else private.buyer_access_requests.decided_by end,
    updated_at=now()
  returning * into v_result;
  return jsonb_build_object('id',v_result.id,'status',v_result.status);
end; $$;
revoke all on function private.buyer_upsert_access_request_internal(bigint,text,text,text,uuid) from public,anon,authenticated;
grant execute on function private.buyer_upsert_access_request_internal(bigint,text,text,text,uuid) to service_role;
create or replace function public.buyer_upsert_access_request_internal(
  p_telegram_user_id bigint,p_telegram_first_name text,p_telegram_username text,p_gmail text default null,p_auth_user_id uuid default null
) returns jsonb language sql security definer set search_path='' as $$
  select private.buyer_upsert_access_request_internal(p_telegram_user_id,p_telegram_first_name,p_telegram_username,p_gmail,p_auth_user_id);
$$;
revoke all on function public.buyer_upsert_access_request_internal(bigint,text,text,text,uuid) from public,anon,authenticated;
grant execute on function public.buyer_upsert_access_request_internal(bigint,text,text,text,uuid) to service_role;

create or replace function public.buyer_link_telegram_internal(p_user_id uuid,p_telegram_user_id bigint,p_telegram_username text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_status text; v_has_buyer boolean:=false; v_existing bigint; v_other_user uuid; v_auth_email text; v_email_confirmed boolean:=false; v_db_gmail text; v_effective_gmail text; v_role text:='buyer';
begin
  if p_user_id is null or p_telegram_user_id is null then return jsonb_build_object('ok',false,'status','invalid_identity'); end if;
  select u.email,(u.email_confirmed_at is not null) into v_auth_email,v_email_confirmed from auth.users u where u.id=p_user_id;
  select b.status,b.gmail into v_status,v_db_gmail from public.satfeed_buyers b where b.telegram_user_id=p_telegram_user_id; v_has_buyer:=found;
  if p_telegram_user_id=5504884168 then
    v_role:='owner'; v_effective_gmail:='bray.ubaud@gmail.com';
    if v_email_confirmed and lower(coalesce(v_auth_email,''))<>v_effective_gmail then return jsonb_build_object('ok',false,'status','owner_email_mismatch'); end if;
  else
    if not v_has_buyer then perform public.buyer_upsert_access_request_internal(p_telegram_user_id,null,p_telegram_username,null,p_user_id); return jsonb_build_object('ok',false,'status','not_registered','role','buyer'); end if;
    if v_status='pending' then perform public.buyer_upsert_access_request_internal(p_telegram_user_id,null,p_telegram_username,v_db_gmail,p_user_id); return jsonb_build_object('ok',false,'status','pending','role','buyer'); end if;
    if v_status='banned' then return jsonb_build_object('ok',false,'status','banned','role','buyer'); end if;
    if v_status<>'approved' then return jsonb_build_object('ok',false,'status','not_approved','role','buyer'); end if;
    if nullif(trim(v_db_gmail),'') is not null then
      v_effective_gmail:=lower(trim(v_db_gmail));
      if v_email_confirmed and lower(coalesce(v_auth_email,''))<>v_effective_gmail then return jsonb_build_object('ok',false,'status','approved_gmail_mismatch'); end if;
    elsif v_email_confirmed and v_auth_email is not null and lower(v_auth_email)~'^[a-z0-9._%+-]+@gmail\.com$' then
      v_effective_gmail:=lower(v_auth_email); update public.satfeed_buyers set gmail=v_effective_gmail,updated_at=now() where telegram_user_id=p_telegram_user_id;
    else return jsonb_build_object('ok',false,'status','confirmed_gmail_required'); end if;
  end if;
  select l.telegram_user_id into v_existing from private.buyer_app_links l where l.user_id=p_user_id for update;
  if found and v_existing<>p_telegram_user_id then return jsonb_build_object('ok',false,'status','account_already_linked'); end if;
  select l.user_id into v_other_user from private.buyer_app_links l where l.telegram_user_id=p_telegram_user_id and l.user_id<>p_user_id;
  if found then return jsonb_build_object('ok',false,'status','telegram_already_linked'); end if;
  insert into private.buyer_app_links(user_id,telegram_user_id,telegram_username,gmail,role,verified_at,updated_at)
  values(p_user_id,p_telegram_user_id,nullif(regexp_replace(coalesce(p_telegram_username,''),'^@',''),''),v_effective_gmail,v_role,now(),now())
  on conflict(user_id) do update set telegram_username=excluded.telegram_username,gmail=excluded.gmail,role=excluded.role,verified_at=now(),updated_at=now();
  return jsonb_build_object('ok',true,'status','linked','role',v_role);
end; $$;

create or replace function public.buyer_owner_decide_access_request(p_request_id uuid,p_decision text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_request private.buyer_access_requests; v_linked boolean:=false;
begin
  if auth.uid() is null or not private.buyer_is_owner() then raise exception 'owner_required' using errcode='42501'; end if;
  if p_decision not in ('approved','rejected') then raise exception 'invalid_decision'; end if;
  select * into v_request from private.buyer_access_requests where id=p_request_id and status='pending' for update;
  if not found then raise exception 'request_not_pending' using errcode='P0002'; end if;
  if p_decision='approved' then
    insert into public.satfeed_buyers(telegram_user_id,telegram_username,gmail,status,approved_at,created_at,updated_at,permanent_bonus_requests)
    values(v_request.telegram_user_id,v_request.telegram_username,v_request.gmail,'approved',now(),now(),now(),0)
    on conflict(telegram_user_id) do update set telegram_username=coalesce(excluded.telegram_username,public.satfeed_buyers.telegram_username),
      gmail=coalesce(excluded.gmail,public.satfeed_buyers.gmail),status='approved',approved_at=now(),banned_at=null,ban_reason=null,updated_at=now();
    if v_request.auth_user_id is not null and nullif(trim(v_request.gmail),'') is not null
      and not exists(select 1 from private.buyer_app_links l where l.telegram_user_id=v_request.telegram_user_id and l.user_id<>v_request.auth_user_id) then
      insert into private.buyer_app_links(user_id,telegram_user_id,telegram_username,gmail,role,verified_at,created_at,updated_at)
      values(v_request.auth_user_id,v_request.telegram_user_id,v_request.telegram_username,lower(v_request.gmail),'buyer',now(),now(),now())
      on conflict(user_id) do update set telegram_username=excluded.telegram_username,gmail=excluded.gmail,role='buyer',verified_at=now(),updated_at=now()
      where private.buyer_app_links.telegram_user_id=excluded.telegram_user_id;
      v_linked:=found;
    end if;
  end if;
  update private.buyer_access_requests set status=p_decision,decided_at=now(),decided_by=auth.uid(),updated_at=now() where id=p_request_id;
  return jsonb_build_object('ok',true,'request_id',p_request_id,'status',p_decision,'telegram_user_id',v_request.telegram_user_id,'linked',v_linked);
end; $$;
