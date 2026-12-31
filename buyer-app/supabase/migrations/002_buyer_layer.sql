-- European Satfeed Premium Buyer App isolated layer.
-- PREPARED ONLY: do not apply until explicitly authorized. Supabase production has not been changed.
-- Existing satfeed_* tables/functions are referenced read-only except the three existing
-- quota/queue RPCs invoked by the service-role-only internal processor below.

create schema if not exists private;

create table if not exists private.buyer_app_links (
  user_id uuid primary key references auth.users(id) on delete cascade,
  telegram_user_id bigint not null unique,
  telegram_username text,
  role text not null default 'buyer' check (role in ('buyer','owner')),
  gmail text,
  verified_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists private.buyer_app_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  content_id text not null references public.catalogue(id) on delete restrict,
  content_title jsonb not null,
  status text not null default 'submitted'
    check (status in ('submitted','pending','processing','approved','access_granted','duplicate','quota_exceeded','failed','rejected')),
  satfeed_request_id bigint,
  queue_status text,
  queue_position integer,
  error_code text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists private.buyer_telegram_login_nonces (
  payload_hash text primary key check (payload_hash ~ '^[0-9a-f]{64}$'),
  telegram_user_id bigint not null,
  auth_date timestamptz not null,
  consumed_at timestamptz not null default now()
);

create index if not exists buyer_app_requests_user_created_idx
  on private.buyer_app_requests(user_id, created_at desc);

create index if not exists buyer_app_requests_status_created_idx
  on private.buyer_app_requests(status, created_at);

alter table private.buyer_app_links add column if not exists role text not null default 'buyer' check (role in ('buyer','owner'));
alter table private.buyer_app_links enable row level security;
alter table private.buyer_app_requests enable row level security;
alter table private.buyer_telegram_login_nonces enable row level security;
revoke all on private.buyer_app_links from public, anon, authenticated;
revoke all on private.buyer_app_requests from public, anon, authenticated;
revoke all on private.buyer_telegram_login_nonces from public, anon, authenticated;

create or replace function public.buyer_get_my_access_state()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_status text;
  v_username text;
  v_role text := 'buyer';
  v_gmail text;
  v_auth_email text;
  v_email_confirmed boolean := false;
  v_gmail_approved boolean := false;
  v_used integer := 0;
  v_temp_bonus integer := 0;
  v_permanent_bonus integer := 0;
  v_limit integer := 3;
  v_date date := (now() at time zone 'Europe/Paris')::date;
begin
  if v_user_id is null then
    raise exception 'authentication_required' using errcode = '28000';
  end if;

  select b.status, coalesce(l.telegram_username, b.telegram_username),
         l.role, l.gmail, au.email, (au.email_confirmed_at is not null),
         coalesce(b.permanent_bonus_requests, 0),
         coalesce(u.access_count, 0), coalesce(u.bonus_requests, 0)
    into v_status, v_username, v_role, v_gmail, v_auth_email, v_email_confirmed,
         v_permanent_bonus, v_used, v_temp_bonus
  from private.buyer_app_links l
  join auth.users au on au.id = l.user_id
  left join public.satfeed_buyers b on b.telegram_user_id = l.telegram_user_id
  left join public.satfeed_daily_usage u
    on u.telegram_user_id = l.telegram_user_id and u.usage_date = v_date
  where l.user_id = v_user_id and l.verified_at is not null;

  if not found then
    return jsonb_build_object(
      'role', 'buyer', 'is_owner', false, 'unlimited', false,
      'linked', false, 'verified', false, 'approved', false,
      'gmail_approved', false, 'status', 'unlinked',
      'used', 0, 'limit', 0, 'remaining', 0, 'usage_date', v_date
    );
  end if;

  v_role := coalesce(v_role, 'buyer');
  v_gmail_approved :=
    v_role = 'owner'
    or (v_email_confirmed and v_auth_email is not null and v_gmail is not null
        and lower(v_auth_email) = lower(v_gmail)
        and lower(v_auth_email) ~ '^[a-z0-9._%+-]+@gmail\.com$');

  v_limit := 3 + v_permanent_bonus + v_temp_bonus;
  return jsonb_build_object(
    'role', v_role,
    'is_owner', v_role = 'owner',
    'unlimited', v_role = 'owner',
    'linked', true,
    'verified', true,
    'approved', v_role = 'owner' or v_status = 'approved',
    'gmail_approved', v_gmail_approved,
    'status', coalesce(v_status, case when v_role = 'owner' then 'owner' else 'unlinked' end),
    'telegram_username', v_username,
    'used', case when v_role = 'owner' then null else v_used end,
    'limit', case when v_role = 'owner' then null else v_limit end,
    'remaining', case when v_role = 'owner' then null else greatest(0, v_limit - v_used) end,
    'usage_date', v_date
  );
end;
$$;


-- Copy only the authenticated, confirmed Gmail address into the private buyer link.
-- A profile text field cannot approve an email; Supabase Auth confirmation is required.
create or replace function public.buyer_sync_verified_gmail()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text;
  v_confirmed boolean := false;
begin
  if auth.uid() is null then
    raise exception 'authentication_required' using errcode = '28000';
  end if;

  select u.email, (u.email_confirmed_at is not null)
    into v_email, v_confirmed
  from auth.users u
  where u.id = auth.uid();

  if not coalesce(v_confirmed, false)
     or v_email is null
     or lower(v_email) !~ '^[a-z0-9._%+-]+@gmail\.com$' then
    return false;
  end if;

  update private.buyer_app_links
  set gmail = v_email,
      role = case when lower(v_email) = 'bray.ubaud@gmail.com' then 'owner' else role end,
      updated_at = now()
  where user_id = auth.uid() and verified_at is not null;

  return found;
end;
$$;

create or replace function public.buyer_get_my_requests()
returns table (
  id uuid,
  content_id text,
  content_title jsonb,
  status text,
  queue_status text,
  queue_position integer,
  created_at timestamptz,
  updated_at timestamptz
)
language sql
security definer
set search_path = ''
as $$
  select r.id, r.content_id, r.content_title, r.status,
         r.queue_status, r.queue_position, r.created_at, r.updated_at
  from private.buyer_app_requests r
  where r.user_id = auth.uid()
  order by r.created_at desc
  limit 100;
$$;

create or replace function public.buyer_list_contents()
returns table (
  id text,
  title jsonb,
  description jsonb,
  category text,
  image_url text,
  updated_at timestamptz,
  "position" integer
)
language sql
security definer
set search_path = ''
as $$
  select c.id, c.title, c.description, c.category, c.image_url,
         c.updated_at, c.position
  from public.catalogue c
  where c.published = true
    and c.content_url is not null
  order by c.position asc, c.updated_at desc;
$$;

create or replace function public.buyer_create_request(p_content_id text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_title jsonb;
  v_request_id uuid;
begin
  if v_user_id is null then
    raise exception 'authentication_required' using errcode = '28000';
  end if;

  if not exists (
    select 1
    from private.buyer_app_links l
    left join public.satfeed_buyers b on b.telegram_user_id = l.telegram_user_id
    where l.user_id = v_user_id
      and l.verified_at is not null
      and (l.role = 'owner' or b.status = 'approved')
  ) then
    raise exception 'premium_membership_not_approved' using errcode = '42501';
  end if;

  select c.title into v_title
  from public.catalogue c
  where c.id = p_content_id
    and c.published = true
    and c.content_url is not null;

  if v_title is null then
    raise exception 'content_not_available' using errcode = '22023';
  end if;

  insert into private.buyer_app_requests(user_id, content_id, content_title, status)
  values (v_user_id, p_content_id, v_title, 'submitted')
  returning id into v_request_id;

  return v_request_id;
end;
$$;

-- Server-only helper: Telegram Login is cryptographically checked by buyer-auth-link
-- before this function is called with the authenticated Supabase user UUID.
drop function if exists public.buyer_link_telegram_internal(uuid, bigint, text);
create or replace function public.buyer_link_telegram_internal(
  p_user_id uuid,
  p_telegram_user_id bigint,
  p_telegram_username text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status text;
  v_has_buyer boolean := false;
  v_existing bigint;
  v_other_user uuid;
  v_email text;
  v_email_confirmed boolean := false;
  v_role text := 'buyer';
begin
  if p_user_id is null or p_telegram_user_id is null then
    return jsonb_build_object('ok', false, 'status', 'invalid_identity');
  end if;

  select u.email, (u.email_confirmed_at is not null)
    into v_email, v_email_confirmed
  from auth.users u where u.id = p_user_id;

  select b.status into v_status
  from public.satfeed_buyers b
  where b.telegram_user_id = p_telegram_user_id;
  v_has_buyer := found;

  if lower(regexp_replace(coalesce(p_telegram_username,''), '^@', '')) = 'njr_edit_10'
     or exists (
       select 1 from public.satfeed_buyers b
       where b.telegram_user_id = p_telegram_user_id
         and lower(regexp_replace(coalesce(b.telegram_username,''), '^@', '')) = 'njr_edit_10'
     )
     or (v_email_confirmed and lower(coalesce(v_email,'')) = 'bray.ubaud@gmail.com') then
    v_role := 'owner';
  end if;

  if v_role <> 'owner' and (not v_has_buyer or v_status <> 'approved') then
    return jsonb_build_object('ok', false, 'status', 'not_approved', 'role', 'buyer');
  end if;

  if v_email_confirmed is not true or v_email is null
     or lower(v_email) !~ '^[a-z0-9._%+-]+@gmail\.com$' then
    return jsonb_build_object('ok', false, 'status', 'confirmed_gmail_required');
  end if;

  select l.telegram_user_id into v_existing
  from private.buyer_app_links l
  where l.user_id = p_user_id
  for update;

  if found and v_existing <> p_telegram_user_id then
    return jsonb_build_object('ok', false, 'status', 'account_already_linked');
  end if;

  select l.user_id into v_other_user
  from private.buyer_app_links l
  where l.telegram_user_id = p_telegram_user_id
    and l.user_id <> p_user_id;

  if found then
    return jsonb_build_object('ok', false, 'status', 'telegram_already_linked');
  end if;

  insert into private.buyer_app_links(
    user_id, telegram_user_id, telegram_username, gmail, role, verified_at, updated_at
  )
  values (
    p_user_id, p_telegram_user_id, nullif(p_telegram_username, ''),
    v_email, v_role, now(), now()
  )
  on conflict (user_id) do update
    set telegram_username = excluded.telegram_username,
        gmail = excluded.gmail,
        role = excluded.role,
        verified_at = excluded.verified_at,
        updated_at = now();

  return jsonb_build_object('ok', true, 'status', 'linked', 'role', v_role);
end;
$$;

-- Server-only lookup. The private Drive URL is returned only to the Edge Function,
-- never to an authenticated client RPC.
create or replace function public.buyer_prepare_request_internal(p_request_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_result jsonb;
begin
  select jsonb_build_object(
    'request_id', r.id, 'user_id', r.user_id,
    'telegram_user_id', l.telegram_user_id, 'telegram_username', l.telegram_username,
    'content_id', c.id, 'content_title', c.title, 'drive_url', c.content_url
  )
  into v_result
  from private.buyer_app_requests r
  join private.buyer_app_links l on l.user_id = r.user_id
  left join public.satfeed_buyers b on b.telegram_user_id = l.telegram_user_id
  join public.catalogue c on c.id = r.content_id
  where r.id = p_request_id
    and r.status = 'submitted'
    and l.verified_at is not null
    and (l.role = 'owner' or b.status = 'approved')
    and c.published = true
    and c.content_url is not null;

  if v_result is null then
    raise exception 'request_or_premium_membership_not_available' using errcode = '42501';
  end if;
  return v_result;
end;
$$;

-- Server-only atomic processor. The quota check, enqueue and quota recording run
-- in one Postgres transaction. If enqueue or recording fails, the transaction rolls back.
create or replace function public.buyer_process_request_internal(
  p_request_id uuid, p_chat_id bigint, p_message_id bigint, p_thread_id bigint
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_telegram_user_id bigint;
  v_telegram_username text;
  v_drive_url text;
  v_role text;
  v_secret text;
  v_quota record;
  v_queue record;
  v_used integer;
  v_remaining integer;
begin
  select l.telegram_user_id, l.telegram_username, c.content_url, l.role
    into v_telegram_user_id, v_telegram_username, v_drive_url, v_role
  from private.buyer_app_requests r
  join private.buyer_app_links l on l.user_id = r.user_id
  left join public.satfeed_buyers b on b.telegram_user_id = l.telegram_user_id
  join public.catalogue c on c.id = r.content_id
  where r.id = p_request_id
    and r.status = 'submitted'
    and l.verified_at is not null
    and (l.role = 'owner' or b.status = 'approved')
    and c.published = true
    and c.content_url is not null
  for update of r;

  if not found then
    raise exception 'request_or_premium_membership_not_available' using errcode = '42501';
  end if;

  select c.config_value into v_secret
  from public.satfeed_bot_config c
  where c.config_key = 'rpc_secret';
  if v_secret is null or v_secret = '' then
    raise exception 'satfeed_rpc_secret_missing';
  end if;

  if coalesce(v_role, 'buyer') <> 'owner' then
    select * into v_quota
    from public.satfeed_consume_daily_access(v_telegram_user_id, v_secret);
    if not coalesce(v_quota.allowed, false) then
      update private.buyer_app_requests
        set status = 'quota_exceeded', error_code = 'daily_quota_exceeded', updated_at = now()
      where id = p_request_id;
      return jsonb_build_object(
        'ok', false, 'status', 'quota_exceeded',
        'used', coalesce(v_quota.used, 0), 'remaining', coalesce(v_quota.remaining, 0)
      );
    end if;
    v_used := v_quota.used;
    v_remaining := v_quota.remaining;
  else
    v_used := null;
    v_remaining := null;
  end if;

  select * into v_queue
  from public.satfeed_enqueue_drive_request(
    p_chat_id, p_message_id, p_thread_id,
    v_telegram_user_id, v_telegram_username, v_drive_url
  );

  if v_queue.queue_status = 'duplicate' then
    update private.buyer_app_requests
      set status = 'duplicate', satfeed_request_id = v_queue.request_id,
          queue_status = v_queue.queue_status, queue_position = v_queue.queue_position,
          updated_at = now()
    where id = p_request_id;
    return jsonb_build_object('ok', true, 'status', 'duplicate', 'satfeed_request_id', v_queue.request_id);
  end if;

  update private.buyer_app_requests
    set status = case when v_queue.queue_status = 'processing' then 'processing' else 'pending' end,
        satfeed_request_id = v_queue.request_id, queue_status = v_queue.queue_status,
        queue_position = v_queue.queue_position, error_code = null, updated_at = now()
  where id = p_request_id;

  return jsonb_build_object(
    'ok', true, 'status', v_queue.queue_status, 'satfeed_request_id', v_queue.request_id,
    'queue_position', v_queue.queue_position, 'used', v_used, 'remaining', v_remaining,
    'unlimited', coalesce(v_role, 'buyer') = 'owner'
  );
end;
$$;

create or replace function public.buyer_mark_request_failed_internal(
  p_request_id uuid,
  p_error_code text
)
returns void
language sql
security definer
set search_path = ''
as $$
  update private.buyer_app_requests
  set status = 'failed',
      error_code = left(coalesce(p_error_code, 'request_failed'), 120),
      updated_at = now()
  where id = p_request_id
    and status = 'submitted';
$$;


-- One-time replay protection for Telegram Login Widget payloads.
create or replace function public.buyer_consume_telegram_login_internal(
  p_payload_hash text,
  p_telegram_user_id bigint,
  p_auth_date bigint
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_inserted integer := 0;
  v_now bigint := extract(epoch from now())::bigint;
begin
  if p_payload_hash !~ '^[0-9a-f]{64}$'
     or p_telegram_user_id is null
     or p_auth_date is null
     or p_auth_date > v_now + 60
     or p_auth_date < v_now - 300 then
    return false;
  end if;

  delete from private.buyer_telegram_login_nonces
  where consumed_at < now() - interval '7 days';

  insert into private.buyer_telegram_login_nonces(
    payload_hash, telegram_user_id, auth_date
  )
  values (lower(p_payload_hash), p_telegram_user_id, to_timestamp(p_auth_date))
  on conflict (payload_hash) do nothing;

  get diagnostics v_inserted = row_count;
  return v_inserted = 1;
end;
$$;

create or replace function public.buyer_get_telegram_login_state_internal(
  p_telegram_user_id bigint
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status text;
  v_username text;
  v_user_id uuid;
begin
  select b.status, b.telegram_username, l.user_id
    into v_status, v_username, v_user_id
  from public.satfeed_buyers b
  left join private.buyer_app_links l
    on l.telegram_user_id = b.telegram_user_id
  where b.telegram_user_id = p_telegram_user_id;

  if not found then
    return jsonb_build_object('approved', false, 'status', 'not_found');
  end if;

  return jsonb_build_object(
    'approved', v_status = 'approved',
    'status', v_status,
    'user_id', v_user_id,
    'telegram_username', v_username
  );
end;
$$;

-- Client-facing RPCs: authenticated users only.
revoke all on function public.buyer_get_my_access_state() from public, anon;
revoke all on function public.buyer_sync_verified_gmail() from public, anon;
revoke all on function public.buyer_get_my_requests() from public, anon;
revoke all on function public.buyer_list_contents() from public, anon;
revoke all on function public.buyer_create_request(text) from public, anon;
grant execute on function public.buyer_get_my_access_state() to authenticated;
grant execute on function public.buyer_sync_verified_gmail() to authenticated;
grant execute on function public.buyer_get_my_requests() to authenticated;
grant execute on function public.buyer_list_contents() to authenticated;
grant execute on function public.buyer_create_request(text) to authenticated;

-- Internal RPCs: service_role only; never callable by anon/authenticated clients.
revoke all on function public.buyer_link_telegram_internal(uuid, bigint, text) from public, anon, authenticated;
revoke all on function public.buyer_consume_telegram_login_internal(text, bigint, bigint) from public, anon, authenticated;
revoke all on function public.buyer_get_telegram_login_state_internal(bigint) from public, anon, authenticated;
revoke all on function public.buyer_prepare_request_internal(uuid) from public, anon, authenticated;
revoke all on function public.buyer_process_request_internal(uuid, bigint, bigint, bigint) from public, anon, authenticated;
revoke all on function public.buyer_mark_request_failed_internal(uuid, text) from public, anon, authenticated;
grant execute on function public.buyer_link_telegram_internal(uuid, bigint, text) to service_role;
grant execute on function public.buyer_consume_telegram_login_internal(text, bigint, bigint) to service_role;
grant execute on function public.buyer_get_telegram_login_state_internal(bigint) to service_role;
grant execute on function public.buyer_prepare_request_internal(uuid) to service_role;
grant execute on function public.buyer_process_request_internal(uuid, bigint, bigint, bigint) to service_role;
grant execute on function public.buyer_mark_request_failed_internal(uuid, text) to service_role;

comment on table private.buyer_app_links is
  'Private link between Supabase Auth users and verified, approved Satfeed Telegram buyers.';
comment on table private.buyer_app_requests is
  'Private buyer-app request ledger. Satfeed quotas remain exclusively in existing satfeed_* tables.';


-- Private installer registry for the separate Download portal.
-- Files are stored in a private bucket; no public object URL is created.
create table if not exists private.buyer_app_packages (
  id uuid primary key default gen_random_uuid(),
  platform text not null check (platform in ('Windows','macOS','iOS','Android')),
  title text not null,
  version text not null default 'Coming soon',
  file_name text,
  storage_path text,
  status text not null default 'coming_soon'
    check (status in ('coming_soon','published','disabled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (platform, title)
);
alter table private.buyer_app_packages enable row level security;
revoke all on private.buyer_app_packages from public, anon, authenticated;

insert into storage.buckets (id, name, public)
values ('buyer-downloads', 'buyer-downloads', false)
on conflict (id) do update set public = false;

drop policy if exists "buyer download owner upload" on storage.objects;
create policy "buyer download owner upload"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'buyer-downloads'
  and coalesce(auth.jwt() -> 'app_metadata' ->> 'is_owner', 'false') = 'true'
);
drop policy if exists "buyer download owner update" on storage.objects;
create policy "buyer download owner update"
on storage.objects for update to authenticated
using (
  bucket_id = 'buyer-downloads'
  and coalesce(auth.jwt() -> 'app_metadata' ->> 'is_owner', 'false') = 'true'
)
with check (
  bucket_id = 'buyer-downloads'
  and coalesce(auth.jwt() -> 'app_metadata' ->> 'is_owner', 'false') = 'true'
);

create or replace function public.buyer_owner_upsert_download_package(
  p_platform text,
  p_title text,
  p_version text,
  p_file_name text,
  p_storage_path text,
  p_status text default 'coming_soon'
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if auth.uid() is null or not exists (
    select 1 from auth.users u
    where u.id = auth.uid()
      and coalesce((u.raw_app_meta_data ->> 'is_owner')::boolean, false)
  ) then
    raise exception 'owner_access_required' using errcode = '42501';
  end if;
  if p_platform not in ('Windows','macOS','iOS','Android')
     or p_status not in ('coming_soon','published','disabled')
     or nullif(trim(p_title),'') is null
     or nullif(trim(p_storage_path),'') is null
     or p_storage_path not like 'packages/%' then
    raise exception 'invalid_package_metadata' using errcode = '22023';
  end if;
  insert into private.buyer_app_packages(platform,title,version,file_name,storage_path,status)
  values (p_platform,trim(p_title),coalesce(nullif(trim(p_version),''),'Coming soon'),
          nullif(trim(p_file_name),''),p_storage_path,p_status)
  on conflict (platform,title) do update
    set version = excluded.version,
        file_name = excluded.file_name,
        storage_path = excluded.storage_path,
        status = excluded.status,
        updated_at = now()
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.buyer_list_download_packages()
returns table (id uuid, platform text, title text, version text, file_name text, status text)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not exists (
    select 1
    from private.buyer_app_links l
    join auth.users u on u.id = l.user_id
    left join public.satfeed_buyers b on b.telegram_user_id = l.telegram_user_id
    where l.user_id = auth.uid()
      and l.verified_at is not null
      and (
        l.role = 'owner'
        or (b.status = 'approved'
          and u.email_confirmed_at is not null
          and l.gmail is not null
          and lower(l.gmail) = lower(u.email)
          and lower(u.email) ~ '^[a-z0-9._%+-]+@gmail\.com$')
      )
  ) then
    raise exception 'approved_buyer_access_required' using errcode = '42501';
  end if;
  return query
    select p.id,p.platform,p.title,p.version,p.file_name,p.status
    from private.buyer_app_packages p
    where p.status <> 'disabled'
    order by p.platform,p.created_at desc;
end;
$$;

revoke all on function public.buyer_owner_upsert_download_package(text,text,text,text,text,text) from public, anon;
revoke all on function public.buyer_list_download_packages() from public, anon;
grant execute on function public.buyer_owner_upsert_download_package(text,text,text,text,text,text) to authenticated;
grant execute on function public.buyer_list_download_packages() to authenticated;
 then
    return jsonb_build_object('ok', false, 'status', 'confirmed_gmail_required');
  end if;

  select l.telegram_user_id into v_existing
  from private.buyer_app_links l
  where l.user_id = p_user_id
  for update;

  if found and v_existing <> p_telegram_user_id then
    return jsonb_build_object('ok', false, 'status', 'account_already_linked');
  end if;

  select l.user_id into v_other_user
  from private.buyer_app_links l
  where l.telegram_user_id = p_telegram_user_id
    and l.user_id <> p_user_id;

  if found then
    return jsonb_build_object('ok', false, 'status', 'telegram_already_linked');
  end if;

  insert into private.buyer_app_links(
    user_id, telegram_user_id, telegram_username, gmail, role, verified_at, updated_at
  )
  values (
    p_user_id, p_telegram_user_id, nullif(p_telegram_username, ''),
    v_email, v_role, now(), now()
  )
  on conflict (user_id) do update
    set telegram_username = excluded.telegram_username,
        gmail = excluded.gmail,
        role = excluded.role,
        verified_at = excluded.verified_at,
        updated_at = now();

  return jsonb_build_object('ok', true, 'status', 'linked', 'role', v_role);
end;
$;

-- Server-only lookup. The private Drive URL is returned only to the Edge Function,
-- never to an authenticated client RPC.
create or replace function public.buyer_prepare_request_internal(p_request_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_result jsonb;
begin
  select jsonb_build_object(
    'request_id', r.id,
    'user_id', r.user_id,
    'telegram_user_id', l.telegram_user_id,
    'telegram_username', l.telegram_username,
    'content_id', c.id,
    'content_title', c.title,
    'drive_url', c.content_url
  )
  into v_result
  from private.buyer_app_requests r
  join private.buyer_app_links l on l.user_id = r.user_id
  join public.satfeed_buyers b on b.telegram_user_id = l.telegram_user_id
  join public.catalogue c on c.id = r.content_id
  where r.id = p_request_id
    and r.status = 'submitted'
    and l.verified_at is not null
    and b.status = 'approved'
    and c.published = true
    and c.content_url is not null;

  if v_result is null then
    raise exception 'request_or_premium_membership_not_available' using errcode = '42501';
  end if;

  return v_result;
end;
$$;

-- Server-only atomic processor. The quota check, enqueue and quota recording run
-- in one Postgres transaction. If enqueue or recording fails, the transaction rolls back.
create or replace function public.buyer_process_request_internal(
  p_request_id uuid,
  p_chat_id bigint,
  p_message_id bigint,
  p_thread_id bigint
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_telegram_user_id bigint;
  v_telegram_username text;
  v_drive_url text;
  v_secret text;
  v_quota record;
  v_queue record;
begin
  select l.telegram_user_id, l.telegram_username, c.content_url
    into v_telegram_user_id, v_telegram_username, v_drive_url
  from private.buyer_app_requests r
  join private.buyer_app_links l on l.user_id = r.user_id
  join public.satfeed_buyers b on b.telegram_user_id = l.telegram_user_id
  join public.catalogue c on c.id = r.content_id
  where r.id = p_request_id
    and r.status = 'submitted'
    and l.verified_at is not null
    and b.status = 'approved'
    and c.published = true
    and c.content_url is not null
  for update of r;

  if not found then
    raise exception 'request_or_premium_membership_not_available' using errcode = '42501';
  end if;

  select c.config_value into v_secret
  from public.satfeed_bot_config c
  where c.config_key = 'rpc_secret';

  if v_secret is null or v_secret = '' then
    raise exception 'satfeed_rpc_secret_missing';
  end if;

  select * into v_quota
  from public.satfeed_consume_daily_access(v_telegram_user_id, v_secret);

  if not coalesce(v_quota.allowed, false) then
    update private.buyer_app_requests
      set status = 'quota_exceeded',
          error_code = 'daily_quota_exceeded',
          updated_at = now()
    where id = p_request_id;

    return jsonb_build_object(
      'ok', false, 'status', 'quota_exceeded',
      'used', coalesce(v_quota.used, 0),
      'remaining', coalesce(v_quota.remaining, 0)
    );
  end if;

  select * into v_queue
  from public.satfeed_enqueue_drive_request(
    p_chat_id,
    p_message_id,
    p_thread_id,
    v_telegram_user_id,
    v_telegram_username,
    v_drive_url
  );

  if v_queue.queue_status = 'duplicate' then
    update private.buyer_app_requests
      set status = 'duplicate',
          satfeed_request_id = v_queue.request_id,
          queue_status = v_queue.queue_status,
          queue_position = v_queue.queue_position,
          updated_at = now()
    where id = p_request_id;

    return jsonb_build_object(
      'ok', true, 'status', 'duplicate',
      'satfeed_request_id', v_queue.request_id
    );
  end if;

  update private.buyer_app_requests
    set status = case
          when v_queue.queue_status = 'processing' then 'processing'
          else 'pending'
        end,
        satfeed_request_id = v_queue.request_id,
        queue_status = v_queue.queue_status,
        queue_position = v_queue.queue_position,
        error_code = null,
        updated_at = now()
  where id = p_request_id;

  return jsonb_build_object(
    'ok', true,
    'status', v_queue.queue_status,
    'satfeed_request_id', v_queue.request_id,
    'queue_position', v_queue.queue_position,
    'used', v_quota.used,
    'remaining', v_quota.remaining
  );
end;
$$;

create or replace function public.buyer_mark_request_failed_internal(
  p_request_id uuid,
  p_error_code text
)
returns void
language sql
security definer
set search_path = ''
as $$
  update private.buyer_app_requests
  set status = 'failed',
      error_code = left(coalesce(p_error_code, 'request_failed'), 120),
      updated_at = now()
  where id = p_request_id
    and status = 'submitted';
$$;


-- One-time replay protection for Telegram Login Widget payloads.
create or replace function public.buyer_consume_telegram_login_internal(
  p_payload_hash text,
  p_telegram_user_id bigint,
  p_auth_date bigint
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_inserted integer := 0;
  v_now bigint := extract(epoch from now())::bigint;
begin
  if p_payload_hash !~ '^[0-9a-f]{64}$'
     or p_telegram_user_id is null
     or p_auth_date is null
     or p_auth_date > v_now + 60
     or p_auth_date < v_now - 300 then
    return false;
  end if;

  delete from private.buyer_telegram_login_nonces
  where consumed_at < now() - interval '7 days';

  insert into private.buyer_telegram_login_nonces(
    payload_hash, telegram_user_id, auth_date
  )
  values (lower(p_payload_hash), p_telegram_user_id, to_timestamp(p_auth_date))
  on conflict (payload_hash) do nothing;

  get diagnostics v_inserted = row_count;
  return v_inserted = 1;
end;
$$;

create or replace function public.buyer_get_telegram_login_state_internal(
  p_telegram_user_id bigint
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status text;
  v_username text;
  v_user_id uuid;
begin
  select b.status, b.telegram_username, l.user_id
    into v_status, v_username, v_user_id
  from public.satfeed_buyers b
  left join private.buyer_app_links l
    on l.telegram_user_id = b.telegram_user_id
  where b.telegram_user_id = p_telegram_user_id;

  if not found then
    return jsonb_build_object('approved', false, 'status', 'not_found');
  end if;

  return jsonb_build_object(
    'approved', v_status = 'approved',
    'status', v_status,
    'user_id', v_user_id,
    'telegram_username', v_username
  );
end;
$$;

-- Client-facing RPCs: authenticated users only.
revoke all on function public.buyer_get_my_access_state() from public, anon;
revoke all on function public.buyer_sync_verified_gmail() from public, anon;
revoke all on function public.buyer_get_my_requests() from public, anon;
revoke all on function public.buyer_list_contents() from public, anon;
revoke all on function public.buyer_create_request(text) from public, anon;
grant execute on function public.buyer_get_my_access_state() to authenticated;
grant execute on function public.buyer_sync_verified_gmail() to authenticated;
grant execute on function public.buyer_get_my_requests() to authenticated;
grant execute on function public.buyer_list_contents() to authenticated;
grant execute on function public.buyer_create_request(text) to authenticated;

-- Internal RPCs: service_role only; never callable by anon/authenticated clients.
revoke all on function public.buyer_link_telegram_internal(uuid, bigint, text) from public, anon, authenticated;
revoke all on function public.buyer_consume_telegram_login_internal(text, bigint, bigint) from public, anon, authenticated;
revoke all on function public.buyer_get_telegram_login_state_internal(bigint) from public, anon, authenticated;
revoke all on function public.buyer_prepare_request_internal(uuid) from public, anon, authenticated;
revoke all on function public.buyer_process_request_internal(uuid, bigint, bigint, bigint) from public, anon, authenticated;
revoke all on function public.buyer_mark_request_failed_internal(uuid, text) from public, anon, authenticated;
grant execute on function public.buyer_link_telegram_internal(uuid, bigint, text) to service_role;
grant execute on function public.buyer_consume_telegram_login_internal(text, bigint, bigint) to service_role;
grant execute on function public.buyer_get_telegram_login_state_internal(bigint) to service_role;
grant execute on function public.buyer_prepare_request_internal(uuid) to service_role;
grant execute on function public.buyer_process_request_internal(uuid, bigint, bigint, bigint) to service_role;
grant execute on function public.buyer_mark_request_failed_internal(uuid, text) to service_role;

comment on table private.buyer_app_links is
  'Private link between Supabase Auth users and verified, approved Satfeed Telegram buyers.';
comment on table private.buyer_app_requests is
  'Private buyer-app request ledger. Satfeed quotas remain exclusively in existing satfeed_* tables.';


-- Private installer registry for the separate Download portal.
-- Files are stored in a private bucket; no public object URL is created.
create table if not exists private.buyer_app_packages (
  id uuid primary key default gen_random_uuid(),
  platform text not null check (platform in ('Windows','macOS','iOS','Android')),
  title text not null,
  version text not null default 'Coming soon',
  file_name text,
  storage_path text,
  status text not null default 'coming_soon'
    check (status in ('coming_soon','published','disabled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (platform, title)
);
alter table private.buyer_app_packages enable row level security;
revoke all on private.buyer_app_packages from public, anon, authenticated;

insert into storage.buckets (id, name, public)
values ('buyer-downloads', 'buyer-downloads', false)
on conflict (id) do update set public = false;

drop policy if exists "buyer download owner upload" on storage.objects;
create policy "buyer download owner upload"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'buyer-downloads'
  and coalesce(auth.jwt() -> 'app_metadata' ->> 'is_owner', 'false') = 'true'
);
drop policy if exists "buyer download owner update" on storage.objects;
create policy "buyer download owner update"
on storage.objects for update to authenticated
using (
  bucket_id = 'buyer-downloads'
  and coalesce(auth.jwt() -> 'app_metadata' ->> 'is_owner', 'false') = 'true'
)
with check (
  bucket_id = 'buyer-downloads'
  and coalesce(auth.jwt() -> 'app_metadata' ->> 'is_owner', 'false') = 'true'
);

create or replace function public.buyer_owner_upsert_download_package(
  p_platform text,
  p_title text,
  p_version text,
  p_file_name text,
  p_storage_path text,
  p_status text default 'coming_soon'
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if auth.uid() is null or not exists (
    select 1 from auth.users u
    where u.id = auth.uid()
      and coalesce((u.raw_app_meta_data ->> 'is_owner')::boolean, false)
  ) then
    raise exception 'owner_access_required' using errcode = '42501';
  end if;
  if p_platform not in ('Windows','macOS','iOS','Android')
     or p_status not in ('coming_soon','published','disabled')
     or nullif(trim(p_title),'') is null
     or nullif(trim(p_storage_path),'') is null
     or p_storage_path not like 'packages/%' then
    raise exception 'invalid_package_metadata' using errcode = '22023';
  end if;
  insert into private.buyer_app_packages(platform,title,version,file_name,storage_path,status)
  values (p_platform,trim(p_title),coalesce(nullif(trim(p_version),''),'Coming soon'),
          nullif(trim(p_file_name),''),p_storage_path,p_status)
  on conflict (platform,title) do update
    set version = excluded.version,
        file_name = excluded.file_name,
        storage_path = excluded.storage_path,
        status = excluded.status,
        updated_at = now()
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.buyer_list_download_packages()
returns table (
  id uuid,
  platform text,
  title text,
  version text,
  file_name text,
  status text
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not exists (
    select 1
    from private.buyer_app_links l
    join auth.users u on u.id = l.user_id
    join public.satfeed_buyers b on b.telegram_user_id = l.telegram_user_id
    where l.user_id = auth.uid()
      and l.verified_at is not null
      and b.status = 'approved'
      and u.email_confirmed_at is not null
      and l.gmail is not null
      and lower(l.gmail) = lower(u.email)
      and lower(u.email) ~ '^[a-z0-9._%+-]+@gmail\.com$'
  ) then
    raise exception 'approved_buyer_access_required' using errcode = '42501';
  end if;
  return query
    select p.id,p.platform,p.title,p.version,p.file_name,p.status
    from private.buyer_app_packages p
    where p.status <> 'disabled'
    order by p.platform,p.created_at desc;
end;
$$;

revoke all on function public.buyer_owner_upsert_download_package(text,text,text,text,text,text) from public, anon;
revoke all on function public.buyer_list_download_packages() from public, anon;
grant execute on function public.buyer_owner_upsert_download_package(text,text,text,text,text,text) to authenticated;
grant execute on function public.buyer_list_download_packages() to authenticated;


-- Owner-only package inventory and publish/hide controls.
create or replace function public.buyer_owner_list_download_packages()
returns table (
  id uuid, platform text, title text, version text,
  file_name text, storage_path text, status text
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not exists (
    select 1 from private.buyer_app_links l
    where l.user_id = auth.uid() and l.role = 'owner' and l.verified_at is not null
  ) then
    raise exception 'owner_access_required' using errcode = '42501';
  end if;
  return query
    select p.id,p.platform,p.title,p.version,p.file_name,p.storage_path,p.status
    from private.buyer_app_packages p
    order by p.platform,p.created_at desc;
end;
$$;

create or replace function public.buyer_owner_set_package_status(
  p_package_id uuid,
  p_status text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not exists (
    select 1 from private.buyer_app_links l
    where l.user_id = auth.uid() and l.role = 'owner' and l.verified_at is not null
  ) then
    raise exception 'owner_access_required' using errcode = '42501';
  end if;
  if p_status not in ('coming_soon','published','disabled') then
    raise exception 'invalid_package_status' using errcode = '22023';
  end if;
  update private.buyer_app_packages
    set status = p_status, updated_at = now()
  where id = p_package_id;
  return found;
end;
$$;

revoke all on function public.buyer_owner_list_download_packages() from public, anon;
revoke all on function public.buyer_owner_set_package_status(uuid,text) from public, anon;
grant execute on function public.buyer_owner_list_download_packages() to authenticated;
grant execute on function public.buyer_owner_set_package_status(uuid,text) to authenticated;


-- Secure native-app handoff: one-time ticket, short expiry, no session tokens in deep links.
create table if not exists private.buyer_native_handoffs (
  ticket_hash text primary key check (ticket_hash ~ '^[0-9a-f]{64}$'),
  user_id uuid not null references auth.users(id) on delete cascade,
  token_hash text not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
alter table private.buyer_native_handoffs enable row level security;
revoke all on private.buyer_native_handoffs from public, anon, authenticated;

create or replace function public.buyer_create_native_handoff_internal(
  p_ticket_hash text, p_user_id uuid, p_token_hash text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_ticket_hash !~ '^[0-9a-f]{64}$'
     or p_user_id is null
     or nullif(p_token_hash, '') is null then
    return false;
  end if;

  insert into private.buyer_native_handoffs(ticket_hash, user_id, token_hash, expires_at)
  select lower(p_ticket_hash), l.user_id, p_token_hash, now() + interval '2 minutes'
  from private.buyer_app_links l
  join auth.users u on u.id = l.user_id
  left join public.satfeed_buyers b on b.telegram_user_id = l.telegram_user_id
  where l.user_id = p_user_id
    and l.verified_at is not null
    and u.email_confirmed_at is not null
    and l.gmail is not null
    and lower(l.gmail) = lower(u.email)
    and (l.role = 'owner' or b.status = 'approved')
  on conflict (ticket_hash) do nothing;

  return found;
end;
$$;

create or replace function public.buyer_consume_native_handoff_internal(p_ticket_hash text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_token_hash text;
begin
  if p_ticket_hash !~ '^[0-9a-f]{64}$' then
    return null;
  end if;

  delete from private.buyer_native_handoffs
  where ticket_hash = lower(p_ticket_hash)
    and expires_at > now()
  returning token_hash into v_token_hash;

  return v_token_hash;
end;
$$;

create or replace function public.buyer_prepare_package_download_internal(
  p_package_id uuid, p_user_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role text;
  v_email text;
  v_gmail text;
  v_email_confirmed boolean := false;
  v_buyer_status text;
  v_package jsonb;
begin
  select l.role, u.email, l.gmail, (u.email_confirmed_at is not null), b.status
    into v_role, v_email, v_gmail, v_email_confirmed, v_buyer_status
  from private.buyer_app_links l
  join auth.users u on u.id = l.user_id
  left join public.satfeed_buyers b on b.telegram_user_id = l.telegram_user_id
  where l.user_id = p_user_id
    and l.verified_at is not null;

  if not found or not coalesce(v_email_confirmed, false)
     or v_gmail is null or lower(v_gmail) <> lower(coalesce(v_email, ''))
     or lower(coalesce(v_email, '')) !~ '^[a-z0-9._%+-]+@gmail\.com$'
     or (coalesce(v_role, 'buyer') <> 'owner' and v_buyer_status <> 'approved') then
    raise exception 'approved_verified_membership_required' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'id', p.id, 'platform', p.platform, 'title', p.title,
    'version', p.version, 'file_name', p.file_name,
    'storage_path', p.storage_path
  )
  into v_package
  from private.buyer_app_packages p
  where p.id = p_package_id
    and p.status = 'published'
    and p.storage_path is not null
    and p.storage_path like 'packages/%';

  if v_package is null then
    raise exception 'package_not_published' using errcode = '22023';
  end if;

  return v_package;
end;
$$;

revoke all on function public.buyer_create_native_handoff_internal(text,uuid,text) from public, anon, authenticated;
revoke all on function public.buyer_consume_native_handoff_internal(text) from public, anon, authenticated;
revoke all on function public.buyer_prepare_package_download_internal(uuid,uuid) from public, anon, authenticated;
grant execute on function public.buyer_create_native_handoff_internal(text,uuid,text) to service_role;
grant execute on function public.buyer_consume_native_handoff_internal(text) to service_role;
grant execute on function public.buyer_prepare_package_download_internal(uuid,uuid) to service_role;
