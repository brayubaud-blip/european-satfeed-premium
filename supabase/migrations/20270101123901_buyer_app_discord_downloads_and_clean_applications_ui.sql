-- Buyer-App: Discord identity linking and simplified private application releases.
-- Existing satfeed_* structures, catalogue rows, covers and bot functions are not modified.
alter table private.buyer_app_links alter column telegram_user_id drop not null;
alter table private.buyer_app_links add column if not exists discord_id text;
alter table private.buyer_app_links add column if not exists discord_username text;
alter table private.buyer_app_links add column if not exists discord_avatar text;
create unique index if not exists buyer_app_links_discord_id_uidx on private.buyer_app_links(discord_id) where discord_id is not null;
alter table private.buyer_access_requests alter column telegram_user_id drop not null;
alter table private.buyer_access_requests add column if not exists discord_id text;
alter table private.buyer_access_requests add column if not exists discord_username text;
alter table private.buyer_access_requests add column if not exists discord_avatar text;
do $$ begin
 if not exists(select 1 from pg_constraint where conrelid='private.buyer_access_requests'::regclass and conname='buyer_access_requests_identity_check') then
  alter table private.buyer_access_requests add constraint buyer_access_requests_identity_check check(telegram_user_id is not null or discord_id is not null);
 end if;
end $$;
create unique index if not exists buyer_access_requests_discord_id_uidx on private.buyer_access_requests(discord_id) where discord_id is not null;
create table if not exists private.buyer_app_owner_discord_ids(discord_id text primary key,created_at timestamptz not null default now());
alter table private.buyer_app_owner_discord_ids enable row level security;
revoke all on private.buyer_app_owner_discord_ids from public,anon,authenticated;
grant all on private.buyer_app_owner_discord_ids to service_role;
alter table private.buyer_app_packages add column if not exists file_size_bytes bigint not null default 0;
create or replace function private.buyer_upsert_discord_access_request_internal(p_discord_id text,p_discord_username text,p_discord_avatar text,p_gmail text,p_auth_user_id uuid,p_telegram_user_id bigint default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_request private.buyer_access_requests;
begin
 if p_discord_id is null or p_discord_id !~ '^[0-9]{15,22}$' then raise exception 'invalid_discord_id'; end if;
 insert into private.buyer_access_requests(telegram_user_id,discord_id,discord_username,discord_avatar,telegram_username,gmail,auth_user_id,status)
 values(p_telegram_user_id,p_discord_id,p_discord_username,p_discord_avatar,nullif(p_discord_username,''),nullif(lower(p_gmail),''),p_auth_user_id,'pending')
 on conflict(discord_id) where discord_id is not null do update set
 telegram_user_id=coalesce(excluded.telegram_user_id,private.buyer_access_requests.telegram_user_id),
 discord_username=coalesce(excluded.discord_username,private.buyer_access_requests.discord_username),
 discord_avatar=coalesce(excluded.discord_avatar,private.buyer_access_requests.discord_avatar),
 telegram_username=coalesce(excluded.telegram_username,private.buyer_access_requests.telegram_username),
 gmail=coalesce(excluded.gmail,private.buyer_access_requests.gmail),
 auth_user_id=coalesce(excluded.auth_user_id,private.buyer_access_requests.auth_user_id),
 status=case when private.buyer_access_requests.status='rejected' then 'pending' else private.buyer_access_requests.status end,
 created_at=case when private.buyer_access_requests.status='rejected' then now() else private.buyer_access_requests.created_at end,
 decided_at=case when private.buyer_access_requests.status='rejected' then null else private.buyer_access_requests.decided_at end,
 decided_by=case when private.buyer_access_requests.status='rejected' then null else private.buyer_access_requests.decided_by end,
 updated_at=now() returning * into v_request;
 return jsonb_build_object('id',v_request.id,'status',v_request.status);
end; $$;
revoke all on function private.buyer_upsert_discord_access_request_internal(text,text,text,text,uuid,bigint) from public,anon,authenticated;
grant execute on function private.buyer_upsert_discord_access_request_internal(text,text,text,text,uuid,bigint) to service_role;
create or replace function public.buyer_upsert_discord_access_request_internal(p_discord_id text,p_discord_username text,p_discord_avatar text,p_gmail text,p_auth_user_id uuid,p_telegram_user_id bigint default null)
returns jsonb language sql security definer set search_path='' as $$
 select private.buyer_upsert_discord_access_request_internal(p_discord_id,p_discord_username,p_discord_avatar,p_gmail,p_auth_user_id,p_telegram_user_id);
$$;
revoke all on function public.buyer_upsert_discord_access_request_internal(text,text,text,text,uuid,bigint) from public,anon,authenticated;
grant execute on function public.buyer_upsert_discord_access_request_internal(text,text,text,text,uuid,bigint) to service_role;
create or replace function public.buyer_get_my_access_state()
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_user_id uuid:=auth.uid(); v_status text; v_username text; v_role text:='buyer'; v_gmail text; v_auth_email text;
 v_email_confirmed boolean:=false; v_gmail_approved boolean:=false; v_used integer:=0; v_temp_bonus integer:=0;
 v_permanent_bonus integer:=0; v_limit integer:=3; v_date date:=(now() at time zone 'Europe/Paris')::date;
 v_discord_id text; v_telegram_id bigint;
begin
 if v_user_id is null then raise exception 'authentication_required' using errcode='28000'; end if;
 select coalesce(b.status,r.status),coalesce(l.telegram_username,b.telegram_username,l.discord_username),l.role,l.gmail,
  au.email,(au.email_confirmed_at is not null),coalesce(b.permanent_bonus_requests,0),coalesce(u.access_count,0),
  coalesce(u.bonus_requests,0),l.discord_id,l.telegram_user_id
 into v_status,v_username,v_role,v_gmail,v_auth_email,v_email_confirmed,v_permanent_bonus,v_used,v_temp_bonus,v_discord_id,v_telegram_id
 from private.buyer_app_links l join auth.users au on au.id=l.user_id
 left join public.satfeed_buyers b on b.telegram_user_id=l.telegram_user_id
 left join private.buyer_access_requests r on r.auth_user_id=l.user_id and r.discord_id=l.discord_id
 left join public.satfeed_daily_usage u on u.telegram_user_id=l.telegram_user_id and u.usage_date=v_date
 where l.user_id=v_user_id and l.verified_at is not null;
 if not found then return jsonb_build_object('role','buyer','is_owner',false,'unlimited',false,'linked',false,'verified',false,'approved',false,'gmail_approved',false,'status','unlinked','used',0,'limit',0,'remaining',0,'usage_date',v_date); end if;
 v_role:=coalesce(v_role,'buyer');
 v_gmail_approved:=v_role='owner' or (v_gmail is not null and (
  (v_email_confirmed and lower(coalesce(v_auth_email,''))=lower(v_gmail))
  or exists(select 1 from public.satfeed_buyers bx where bx.telegram_user_id=v_telegram_id and bx.status='approved' and lower(coalesce(bx.gmail,''))=lower(v_gmail))
  or exists(select 1 from private.buyer_access_requests rx where rx.auth_user_id=v_user_id and rx.status='approved' and lower(coalesce(rx.gmail,''))=lower(v_gmail))));
 v_limit:=3+v_permanent_bonus+v_temp_bonus;
 return jsonb_build_object('role',v_role,'is_owner',v_role='owner','unlimited',v_role='owner','linked',true,'verified',true,
  'approved',v_role='owner' or v_status='approved','gmail_approved',v_gmail_approved,
  'status',coalesce(v_status,case when v_role='owner' then 'owner' else 'unlinked' end),
  'telegram_username',v_username,'discord_id',v_discord_id,
  'used',case when v_role='owner' then null else v_used end,'limit',case when v_role='owner' then null else v_limit end,
  'remaining',case when v_role='owner' then null else greatest(0,v_limit-v_used) end,'usage_date',v_date);
end; $$;
revoke all on function public.buyer_get_my_access_state() from public,anon;
grant execute on function public.buyer_get_my_access_state() to authenticated;
create or replace function public.buyer_sync_verified_gmail()
returns boolean language plpgsql security definer set search_path='' as $$
declare v_email text; v_confirmed boolean:=false; v_role text; v_link_gmail text; v_telegram_id bigint; v_discord_id text;
begin
 if auth.uid() is null then raise exception 'authentication_required' using errcode='28000'; end if;
 select email,(email_confirmed_at is not null) into v_email,v_confirmed from auth.users where id=auth.uid();
 select role,gmail,telegram_user_id,discord_id into v_role,v_link_gmail,v_telegram_id,v_discord_id from private.buyer_app_links where user_id=auth.uid() and verified_at is not null;
 if not found then return false; end if;
 if v_role='owner' and lower(coalesce(v_link_gmail,''))='bray.ubaud@gmail.com' and (v_telegram_id=5504884168 or v_discord_id is not null) then return true; end if;
 if v_link_gmail is not null and v_telegram_id is not null and exists(select 1 from public.satfeed_buyers b where b.telegram_user_id=v_telegram_id and b.status='approved' and lower(coalesce(b.gmail,''))=lower(v_link_gmail)) then return true; end if;
 if v_link_gmail is not null and exists(select 1 from private.buyer_access_requests r where r.auth_user_id=auth.uid() and r.status='approved' and lower(coalesce(r.gmail,''))=lower(v_link_gmail))
  and v_confirmed and lower(coalesce(v_email,''))=lower(v_link_gmail) then return true; end if;
 if not coalesce(v_confirmed,false) or v_email is null or lower(v_email) !~ '^[a-z0-9._%+-]+@gmail\.com$' then return false; end if;
 if v_link_gmail is not null and lower(v_link_gmail)<>lower(v_email) then return false; end if;
 update private.buyer_app_links set gmail=lower(v_email),updated_at=now() where user_id=auth.uid() and verified_at is not null; return found;
end; $$;
drop function if exists public.buyer_owner_list_access_requests();
create function public.buyer_owner_list_access_requests()
returns table(id uuid,telegram_user_id bigint,telegram_first_name text,telegram_username text,gmail text,status text,created_at timestamptz,discord_id text,discord_username text,discord_avatar text)
language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not private.buyer_is_owner() then raise exception 'owner_required' using errcode='42501'; end if;
 return query select r.id,r.telegram_user_id,r.telegram_first_name,r.telegram_username,r.gmail,r.status,r.created_at,r.discord_id,r.discord_username,r.discord_avatar
 from private.buyer_access_requests r where r.status='pending' order by r.created_at asc;
end; $$;
revoke all on function public.buyer_owner_list_access_requests() from public,anon;
grant execute on function public.buyer_owner_list_access_requests() to authenticated;
create or replace function public.buyer_owner_decide_access_request(p_request_id uuid,p_decision text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_request private.buyer_access_requests; v_linked boolean:=false; v_buyer_status text;
begin
 if auth.uid() is null or not private.buyer_is_owner() then raise exception 'owner_required' using errcode='42501'; end if;
 if p_decision not in ('approved','rejected') then raise exception 'invalid_decision'; end if;
 select * into v_request from private.buyer_access_requests where id=p_request_id and status='pending' for update;
 if not found then raise exception 'request_not_pending' using errcode='P0002'; end if;
 if p_decision='approved' then
  if v_request.telegram_user_id is null and v_request.gmail is not null then
   select b.telegram_user_id,b.status into v_request.telegram_user_id,v_buyer_status from public.satfeed_buyers b where lower(coalesce(b.gmail,''))=lower(v_request.gmail) limit 1;
  end if;
  if v_request.telegram_user_id is not null then
   insert into public.satfeed_buyers(telegram_user_id,telegram_username,gmail,status,approved_at,created_at,updated_at,permanent_bonus_requests)
   values(v_request.telegram_user_id,v_request.telegram_username,v_request.gmail,'approved',now(),now(),now(),0)
   on conflict(telegram_user_id) do update set telegram_username=coalesce(excluded.telegram_username,public.satfeed_buyers.telegram_username),gmail=coalesce(excluded.gmail,public.satfeed_buyers.gmail),status='approved',approved_at=now(),banned_at=null,ban_reason=null,updated_at=now();
  end if;
  update private.buyer_access_requests set telegram_user_id=v_request.telegram_user_id where id=p_request_id;
  if v_request.auth_user_id is not null and (v_request.telegram_user_id is not null or v_request.discord_id is not null) then
   if exists(select 1 from private.buyer_app_links l where l.user_id<>v_request.auth_user_id and ((v_request.telegram_user_id is not null and l.telegram_user_id=v_request.telegram_user_id) or (v_request.discord_id is not null and l.discord_id=v_request.discord_id))) then raise exception 'identity_already_linked' using errcode='23505'; end if;
   insert into private.buyer_app_links(user_id,telegram_user_id,telegram_username,discord_id,discord_username,discord_avatar,gmail,role,verified_at,created_at,updated_at)
   values(v_request.auth_user_id,v_request.telegram_user_id,v_request.telegram_username,v_request.discord_id,v_request.discord_username,v_request.discord_avatar,lower(v_request.gmail),'buyer',now(),now(),now())
   on conflict(user_id) do update set telegram_user_id=coalesce(excluded.telegram_user_id,private.buyer_app_links.telegram_user_id),
    telegram_username=coalesce(excluded.telegram_username,private.buyer_app_links.telegram_username),discord_id=coalesce(excluded.discord_id,private.buyer_app_links.discord_id),
    discord_username=coalesce(excluded.discord_username,private.buyer_app_links.discord_username),discord_avatar=coalesce(excluded.discord_avatar,private.buyer_app_links.discord_avatar),
    gmail=coalesce(excluded.gmail,private.buyer_app_links.gmail),role='buyer',verified_at=now(),updated_at=now();
   v_linked:=found;
  end if;
 end if;
 update private.buyer_access_requests set status=p_decision,decided_at=now(),decided_by=auth.uid(),updated_at=now() where id=p_request_id;
 return jsonb_build_object('ok',true,'request_id',p_request_id,'status',p_decision,'telegram_user_id',v_request.telegram_user_id,'discord_id',v_request.discord_id,'linked',v_linked);
end; $$;
revoke all on function public.buyer_owner_decide_access_request(uuid,text) from public,anon;
grant execute on function public.buyer_owner_decide_access_request(uuid,text) to authenticated;
drop function if exists public.buyer_list_download_packages();
create function public.buyer_list_download_packages()
returns table(id uuid,platform text,title text,file_name text,status text,file_size_bytes bigint,created_at timestamptz)
language plpgsql security definer set search_path='' as $$
declare s jsonb;
begin
 s:=public.buyer_get_my_access_state();
 if coalesce((s->>'linked')::boolean,false) is not true or coalesce((s->>'verified')::boolean,false) is not true or coalesce((s->>'approved')::boolean,false) is not true or coalesce((s->>'gmail_approved')::boolean,false) is not true then raise exception 'approved_buyer_access_required' using errcode='42501'; end if;
 return query select p.id,p.platform,p.title,p.file_name,p.status,p.file_size_bytes,p.created_at from private.buyer_app_packages p where p.status<>'disabled' order by p.platform,p.created_at desc;
end; $$;
revoke all on function public.buyer_list_download_packages() from public,anon;
grant execute on function public.buyer_list_download_packages() to authenticated;
drop function if exists public.buyer_owner_list_download_packages();
create function public.buyer_owner_list_download_packages()
returns table(id uuid,platform text,title text,file_name text,storage_path text,status text,file_size_bytes bigint,created_at timestamptz)
language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not private.buyer_is_owner() then raise exception 'owner_access_required' using errcode='42501'; end if;
 return query select p.id,p.platform,p.title,p.file_name,p.storage_path,p.status,p.file_size_bytes,p.created_at from private.buyer_app_packages p order by p.platform,p.created_at desc;
end; $$;
revoke all on function public.buyer_owner_list_download_packages() from public,anon;
grant execute on function public.buyer_owner_list_download_packages() to authenticated;
create or replace function public.buyer_owner_publish_application(p_platform text,p_app_name text,p_file_name text,p_storage_path text,p_file_size_bytes bigint,p_status text)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_id uuid;
begin
 if auth.uid() is null or not private.buyer_is_owner() then raise exception 'owner_access_required' using errcode='42501'; end if;
 if p_platform not in ('Windows','macOS','iOS','Android') or p_status not in ('coming_soon','published','disabled') or nullif(trim(p_app_name),'') is null or nullif(trim(p_file_name),'') is null or p_storage_path not like 'applications/%' or p_file_size_bytes<0 then raise exception 'invalid_application_metadata'; end if;
 insert into private.buyer_app_packages(platform,title,version,file_name,storage_path,status,file_size_bytes) values(p_platform,trim(p_app_name),'Current',trim(p_file_name),p_storage_path,p_status,p_file_size_bytes)
 on conflict(platform,title) do update set version='Current',file_name=excluded.file_name,storage_path=excluded.storage_path,status=excluded.status,file_size_bytes=excluded.file_size_bytes,updated_at=now() returning id into v_id;
 return v_id;
end; $$;
revoke all on function public.buyer_owner_publish_application(text,text,text,text,bigint,text) from public,anon;
grant execute on function public.buyer_owner_publish_application(text,text,text,text,bigint,text) to authenticated;
create or replace function public.buyer_owner_delete_application(p_application_id uuid)
returns text language plpgsql security definer set search_path='' as $$
declare v_path text;
begin
 if auth.uid() is null or not private.buyer_is_owner() then raise exception 'owner_access_required' using errcode='42501'; end if;
 delete from private.buyer_app_packages where id=p_application_id returning storage_path into v_path; return v_path;
end; $$;
revoke all on function public.buyer_owner_delete_application(uuid) from public,anon;
grant execute on function public.buyer_owner_delete_application(uuid) to authenticated;
create or replace function public.buyer_prepare_package_download_internal(p_package_id uuid,p_user_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_role text; v_email text; v_gmail text; v_confirmed boolean:=false; v_buyer_status text; v_request_status text; v_request_gmail text; v_package jsonb;
begin
 select l.role,u.email,l.gmail,(u.email_confirmed_at is not null),b.status,r.status,r.gmail into v_role,v_email,v_gmail,v_confirmed,v_buyer_status,v_request_status,v_request_gmail
 from private.buyer_app_links l join auth.users u on u.id=l.user_id left join public.satfeed_buyers b on b.telegram_user_id=l.telegram_user_id
 left join private.buyer_access_requests r on r.auth_user_id=l.user_id and r.discord_id=l.discord_id where l.user_id=p_user_id and l.verified_at is not null;
 if not found or (coalesce(v_role,'buyer')<>'owner' and (coalesce(v_buyer_status,v_request_status)<>'approved' or v_gmail is null or not (
  (v_confirmed and lower(coalesce(v_email,''))=lower(v_gmail))
  or (v_buyer_status='approved' and lower(coalesce(v_gmail,''))=lower(coalesce((select b.gmail from public.satfeed_buyers b join private.buyer_app_links l2 on l2.telegram_user_id=b.telegram_user_id where l2.user_id=p_user_id limit 1),'')))
  or (v_request_status='approved' and lower(coalesce(v_gmail,''))=lower(coalesce(v_request_gmail,'')))))) then raise exception 'approved_verified_membership_required' using errcode='42501'; end if;
 select jsonb_build_object('id',p.id,'platform',p.platform,'title',p.title,'file_name',p.file_name,'storage_path',p.storage_path) into v_package
 from private.buyer_app_packages p where p.id=p_package_id and p.status='published' and p.storage_path is not null and (p.storage_path like 'applications/%' or p.storage_path like 'packages/%');
 if v_package is null then raise exception 'application_not_published' using errcode='22023'; end if; return v_package;
end; $$;
revoke all on function public.buyer_prepare_package_download_internal(uuid,uuid) from public,anon,authenticated;
grant execute on function public.buyer_prepare_package_download_internal(uuid,uuid) to service_role;
drop policy if exists "buyer downloads owner insert" on storage.objects;
drop policy if exists "buyer downloads owner select" on storage.objects;
drop policy if exists "buyer downloads owner update" on storage.objects;
drop policy if exists "buyer downloads owner delete" on storage.objects;
create policy "buyer downloads owner insert" on storage.objects for insert to authenticated with check(bucket_id='buyer-downloads' and name like 'applications/%' and coalesce((auth.jwt()->'app_metadata'->>'is_owner')::boolean,false));
create policy "buyer downloads owner select" on storage.objects for select to authenticated using(bucket_id='buyer-downloads' and name like 'applications/%' and coalesce((auth.jwt()->'app_metadata'->>'is_owner')::boolean,false));
create policy "buyer downloads owner update" on storage.objects for update to authenticated using(bucket_id='buyer-downloads' and name like 'applications/%' and coalesce((auth.jwt()->'app_metadata'->>'is_owner')::boolean,false)) with check(bucket_id='buyer-downloads' and name like 'applications/%' and coalesce((auth.jwt()->'app_metadata'->>'is_owner')::boolean,false));
create policy "buyer downloads owner delete" on storage.objects for delete to authenticated using(bucket_id='buyer-downloads' and name like 'applications/%' and coalesce((auth.jwt()->'app_metadata'->>'is_owner')::boolean,false));
