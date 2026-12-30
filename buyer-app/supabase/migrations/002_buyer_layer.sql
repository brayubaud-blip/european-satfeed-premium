-- European Satfeed Premium Buyer App isolated layer.
-- PREPARED ONLY: this migration has not been applied to production.
-- Existing satfeed_* tables/functions are referenced read-only except the three existing
-- quota/queue RPCs invoked by the service-role-only internal processor below.

create schema if not exists private;

create table if not exists private.buyer_app_links (
  user_id uuid primary key references auth.users(id) on delete cascade,
  telegram_user_id bigint not null unique references public.satfeed_buyers(telegram_user_id) on delete restrict,
  telegram_username text,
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

alter table private.buyer_app_links enable row level security;
alter table private.buyer_app_requests enable row level security;
alter table private.buyer_telegram_login_nonces enable row level security;
revoke all on private.buyer_app_links from public, anon, authenticated;
revoke all on private.buyer_app_requests from public, anon, authenticated;
revoke all on private.buyer_telegram_login_nonces from public, anon, authenticated;

-- These private owner-device tables previously had RLS disabled.
-- No public or authenticated policies are created.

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

  select b.status, b.telegram_username, l.gmail, au.email,
         (au.email_confirmed_at is not null),
         coalesce(b.permanent_bonus_requests, 0),
         coalesce(u.access_count, 0),
         coalesce(u.bonus_requests, 0)
    into v_status, v_username, v_gmail, v_auth_email, v_email_confirmed,
         v_permanent_bonus, v_used, v_temp_bonus
  from private.buyer_app_links l
  join auth.users au on au.id = l.user_id
  join public.satfeed_buyers b on b.telegram_user_id = l.telegram_user_id
  left join public.satfeed_daily_usage u
    on u.telegram_user_id = l.telegram_user_id and u.usage_date = v_date
  where l.user_id = v_user_id and l.verified_at is not null;

  if not found then
    return jsonb_build_object(
      'linked', false, 'verified', false, 'approved', false,
      'gmail_approved', false, 'status', 'unlinked',
      'used', 0, 'limit', 0, 'remaining', 0, 'usage_date', v_date
    );
  end if;

  v_gmail_approved :=
    v_email_confirmed
    and v_auth_email is not null
    and v_gmail is not null
    and lower(v_auth_email) = lower(v_gmail)
    and lower(v_auth_email) ~ '^[a-z0-9._%+-]+@gmail\.com$';

  v_limit := 3 + v_permanent_bonus + v_temp_bonus;
  return jsonb_build_object(
    'linked', true,
    'verified', true,
    'approved', v_status = 'approved',
    'gmail_approved', v_gmail_approved,
    'status', v_status,
    'telegram_username', v_username,
    'used', v_used,
    'limit', v_limit,
    'remaining', greatest(0, v_limit - v_used),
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
  set gmail = v_email, updated_at = now()
  where user_id = auth.uid() and verified_at is not null;

  return found;
end;
$$;

create or replace function public.buyer_get_my_requests()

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
  select r.id, r.content_id, r.content_title,
         case
           when r.status in ('access_granted','quota_exceeded','failed','rejected','duplicate') then r.status
           when q.status = 'processed' then 'access_granted'
           when q.status = 'processing' then 'processing'
           when q.status = 'pending' then 'pending'
           else r.status
         end as status,
         coalesce(q.status, r.queue_status) as queue_status,
         r.queue_position, r.created_at, r.updated_at
  from private.buyer_app_requests r
  left join public.satfeed_pending_drive_requests q on q.id = r.satfeed_request_id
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
  position integer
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
    and exists (
      select 1
      from private.buyer_app_links l
      join public.satfeed_buyers b on b.telegram_user_id = l.telegram_user_id
      where l.user_id = auth.uid()
        and l.verified_at is not null
        and b.status = 'approved'
    )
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
    join public.satfeed_buyers b on b.telegram_user_id = l.telegram_user_id
    where l.user_id = v_user_id
      and l.verified_at is not null
      and b.status = 'approved'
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
  v_existing bigint;
  v_other_user uuid;
begin
  if p_user_id is null or p_telegram_user_id is null then
    return jsonb_build_object('ok', false, 'status', 'invalid_identity');
  end if;

  select b.status into v_status
  from public.satfeed_buyers b
  where b.telegram_user_id = p_telegram_user_id;

  if not found or v_status <> 'approved' then
    return jsonb_build_object('ok', false, 'status', 'not_approved');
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
    user_id, telegram_user_id, telegram_username, verified_at, updated_at
  )
  values (
    p_user_id, p_telegram_user_id, nullif(p_telegram_username, ''),
    now(), now()
  )
  on conflict (user_id) do update
    set telegram_username = excluded.telegram_username,
        verified_at = excluded.verified_at,
        updated_at = now();

  return jsonb_build_object('ok', true, 'status', 'linked');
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

-- Server-only processor. The quota check is read-only; enqueue does not consume quota.
-- The existing satfeed-drive function records usage only after Drive sharing succeeds.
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

-- Returns only approved-member state and the linked Auth UUID to the service-role Edge Function.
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
revoke all on function public.buyer_sync_verified_gmail() from public, anon;
revoke all on function public.buyer_get_my_requests() from public, anon;
revoke all on function public.buyer_list_contents() from public, anon;
revoke all on function public.buyer_create_request(text) from public, anon;
grant execute on function public.buyer_get_my_access_state() to authenticated;
grant execute on function public.buyer_sync_verified_gmail() to authenticated;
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
;

  v_limit := 3 + v_permanent_bonus + v_temp_bonus;
  return jsonb_build_object(
    'linked', true,
    'verified', true,
    'approved', v_status = 'approved',
    'gmail_approved', v_gmail_approved,
    'status', v_status,
    'telegram_username', v_username,
    'used', v_used,
    'limit', v_limit,
    'remaining', greatest(0, v_limit - v_used),
    'usage_date', v_date
  );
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
  select r.id, r.content_id, r.content_title,
         case
           when r.status in ('access_granted','quota_exceeded','failed','rejected','duplicate') then r.status
           when q.status = 'processed' then 'access_granted'
           when q.status = 'processing' then 'processing'
           when q.status = 'pending' then 'pending'
           else r.status
         end as status,
         coalesce(q.status, r.queue_status) as queue_status,
         r.queue_position, r.created_at, r.updated_at
  from private.buyer_app_requests r
  left join public.satfeed_pending_drive_requests q on q.id = r.satfeed_request_id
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
  position integer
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
    and exists (
      select 1
      from private.buyer_app_links l
      join public.satfeed_buyers b on b.telegram_user_id = l.telegram_user_id
      where l.user_id = auth.uid()
        and l.verified_at is not null
        and b.status = 'approved'
    )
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
    join public.satfeed_buyers b on b.telegram_user_id = l.telegram_user_id
    where l.user_id = v_user_id
      and l.verified_at is not null
      and b.status = 'approved'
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
  v_existing bigint;
  v_other_user uuid;
begin
  if p_user_id is null or p_telegram_user_id is null then
    return jsonb_build_object('ok', false, 'status', 'invalid_identity');
  end if;

  select b.status into v_status
  from public.satfeed_buyers b
  where b.telegram_user_id = p_telegram_user_id;

  if not found or v_status <> 'approved' then
    return jsonb_build_object('ok', false, 'status', 'not_approved');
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
    user_id, telegram_user_id, telegram_username, verified_at, updated_at
  )
  values (
    p_user_id, p_telegram_user_id, nullif(p_telegram_username, ''),
    now(), now()
  )
  on conflict (user_id) do update
    set telegram_username = excluded.telegram_username,
        verified_at = excluded.verified_at,
        updated_at = now();

  return jsonb_build_object('ok', true, 'status', 'linked');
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

-- Server-only processor. The quota check is read-only; enqueue does not consume quota.
-- The existing satfeed-drive function records usage only after Drive sharing succeeds.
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

-- Returns only approved-member state and the linked Auth UUID to the service-role Edge Function.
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
revoke all on function public.buyer_get_my_requests() from public, anon;
revoke all on function public.buyer_list_contents() from public, anon;
revoke all on function public.buyer_create_request(text) from public, anon;
grant execute on function public.buyer_get_my_access_state() to authenticated;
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
 then
    return false;
  end if;

  update private.buyer_app_links
  set gmail = v_email, updated_at = now()
  where user_id = auth.uid() and verified_at is not null;

  return found;
end;
$;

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
  select r.id, r.content_id, r.content_title,
         case
           when r.status in ('access_granted','quota_exceeded','failed','rejected','duplicate') then r.status
           when q.status = 'processed' then 'access_granted'
           when q.status = 'processing' then 'processing'
           when q.status = 'pending' then 'pending'
           else r.status
         end as status,
         coalesce(q.status, r.queue_status) as queue_status,
         r.queue_position, r.created_at, r.updated_at
  from private.buyer_app_requests r
  left join public.satfeed_pending_drive_requests q on q.id = r.satfeed_request_id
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
  position integer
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
    and exists (
      select 1
      from private.buyer_app_links l
      join public.satfeed_buyers b on b.telegram_user_id = l.telegram_user_id
      where l.user_id = auth.uid()
        and l.verified_at is not null
        and b.status = 'approved'
    )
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
    join public.satfeed_buyers b on b.telegram_user_id = l.telegram_user_id
    where l.user_id = v_user_id
      and l.verified_at is not null
      and b.status = 'approved'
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
  v_existing bigint;
  v_other_user uuid;
begin
  if p_user_id is null or p_telegram_user_id is null then
    return jsonb_build_object('ok', false, 'status', 'invalid_identity');
  end if;

  select b.status into v_status
  from public.satfeed_buyers b
  where b.telegram_user_id = p_telegram_user_id;

  if not found or v_status <> 'approved' then
    return jsonb_build_object('ok', false, 'status', 'not_approved');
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
    user_id, telegram_user_id, telegram_username, verified_at, updated_at
  )
  values (
    p_user_id, p_telegram_user_id, nullif(p_telegram_username, ''),
    now(), now()
  )
  on conflict (user_id) do update
    set telegram_username = excluded.telegram_username,
        verified_at = excluded.verified_at,
        updated_at = now();

  return jsonb_build_object('ok', true, 'status', 'linked');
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

-- Server-only processor. The quota check is read-only; enqueue does not consume quota.
-- The existing satfeed-drive function records usage only after Drive sharing succeeds.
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

-- Returns only approved-member state and the linked Auth UUID to the service-role Edge Function.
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
revoke all on function public.buyer_get_my_requests() from public, anon;
revoke all on function public.buyer_list_contents() from public, anon;
revoke all on function public.buyer_create_request(text) from public, anon;
grant execute on function public.buyer_get_my_access_state() to authenticated;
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
;

  v_limit := 3 + v_permanent_bonus + v_temp_bonus;
  return jsonb_build_object(
    'linked', true,
    'verified', true,
    'approved', v_status = 'approved',
    'gmail_approved', v_gmail_approved,
    'status', v_status,
    'telegram_username', v_username,
    'used', v_used,
    'limit', v_limit,
    'remaining', greatest(0, v_limit - v_used),
    'usage_date', v_date
  );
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
  select r.id, r.content_id, r.content_title,
         case
           when r.status in ('access_granted','quota_exceeded','failed','rejected','duplicate') then r.status
           when q.status = 'processed' then 'access_granted'
           when q.status = 'processing' then 'processing'
           when q.status = 'pending' then 'pending'
           else r.status
         end as status,
         coalesce(q.status, r.queue_status) as queue_status,
         r.queue_position, r.created_at, r.updated_at
  from private.buyer_app_requests r
  left join public.satfeed_pending_drive_requests q on q.id = r.satfeed_request_id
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
  position integer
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
    and exists (
      select 1
      from private.buyer_app_links l
      join public.satfeed_buyers b on b.telegram_user_id = l.telegram_user_id
      where l.user_id = auth.uid()
        and l.verified_at is not null
        and b.status = 'approved'
    )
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
    join public.satfeed_buyers b on b.telegram_user_id = l.telegram_user_id
    where l.user_id = v_user_id
      and l.verified_at is not null
      and b.status = 'approved'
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
  v_existing bigint;
  v_other_user uuid;
begin
  if p_user_id is null or p_telegram_user_id is null then
    return jsonb_build_object('ok', false, 'status', 'invalid_identity');
  end if;

  select b.status into v_status
  from public.satfeed_buyers b
  where b.telegram_user_id = p_telegram_user_id;

  if not found or v_status <> 'approved' then
    return jsonb_build_object('ok', false, 'status', 'not_approved');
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
    user_id, telegram_user_id, telegram_username, verified_at, updated_at
  )
  values (
    p_user_id, p_telegram_user_id, nullif(p_telegram_username, ''),
    now(), now()
  )
  on conflict (user_id) do update
    set telegram_username = excluded.telegram_username,
        verified_at = excluded.verified_at,
        updated_at = now();

  return jsonb_build_object('ok', true, 'status', 'linked');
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

-- Server-only processor. The quota check is read-only; enqueue does not consume quota.
-- The existing satfeed-drive function records usage only after Drive sharing succeeds.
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

-- Returns only approved-member state and the linked Auth UUID to the service-role Edge Function.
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
revoke all on function public.buyer_get_my_requests() from public, anon;
revoke all on function public.buyer_list_contents() from public, anon;
revoke all on function public.buyer_create_request(text) from public, anon;
grant execute on function public.buyer_get_my_access_state() to authenticated;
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
