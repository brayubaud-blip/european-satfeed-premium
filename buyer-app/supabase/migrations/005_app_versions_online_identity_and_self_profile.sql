-- Online identity deduplication, self-profile access, and secure app release metadata.
-- Deliberately isolated from all satfeed_* tables, Telegram functions, public.catalogue and covers.

alter table private.buyer_app_packages
  add column if not exists version_code integer not null default 1,
  add column if not exists release_notes text not null default '',
  add column if not exists minimum_version_code integer not null default 1;

do $$
begin
  if not exists (select 1 from pg_constraint where conrelid='private.buyer_app_packages'::regclass and conname='buyer_app_packages_version_code_positive') then
    alter table private.buyer_app_packages add constraint buyer_app_packages_version_code_positive check (version_code > 0);
  end if;
  if not exists (select 1 from pg_constraint where conrelid='private.buyer_app_packages'::regclass and conname='buyer_app_packages_minimum_version_code_positive') then
    alter table private.buyer_app_packages add constraint buyer_app_packages_minimum_version_code_positive check (minimum_version_code > 0);
  end if;
end $$;

drop function if exists public.esp_get_online_buyers();
create function public.esp_get_online_buyers()
returns table(
  user_id uuid,
  nickname text,
  avatar_path text,
  presence_activity text,
  last_seen_at timestamptz,
  member_role text,
  telegram_user_id bigint,
  discord_id text
)
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_uid uuid := auth.uid();
  v_telegram_id bigint;
  v_discord_id text;
begin
  if v_uid is null or not private.esp_current_user_approved() then
    raise exception 'approved_member_required' using errcode = '42501';
  end if;

  select coalesce(l.telegram_user_id,p.telegram_user_id),
         coalesce(l.discord_id,p.discord_user_id)
    into v_telegram_id,v_discord_id
  from private.buyer_app_links l
  left join public.esp_profiles p on p.user_id=l.user_id
  where l.user_id=v_uid
  order by case when l.role='owner' then 0 else 1 end
  limit 1;

  return query
  with raw_members as (
    select
      p.user_id,
      coalesce(nullif(p.nickname,''),'Member') as nickname,
      p.avatar_path,
      case
        when p.last_seen_at > now()-interval '2 minutes'
          and p.presence_activity in ('typing','sending_file')
        then p.presence_activity
        else 'idle'
      end as presence_activity,
      p.last_seen_at,
      case when l.role='owner' then 'owner' else 'buyer' end as member_role,
      coalesce(l.telegram_user_id,p.telegram_user_id) as telegram_user_id,
      coalesce(l.discord_id,p.discord_user_id) as discord_id
    from public.esp_profiles p
    join private.buyer_app_links l on l.user_id=p.user_id
    where p.user_id <> v_uid
      and (v_telegram_id is null or coalesce(l.telegram_user_id,p.telegram_user_id) is distinct from v_telegram_id)
      and (v_discord_id is null or coalesce(l.discord_id,p.discord_user_id) is distinct from v_discord_id)
      and p.last_seen_at > now()-interval '5 minutes'
      and private.esp_member_is_approved(p.user_id)
  ),
  one_row_per_user as (
    select distinct on (rm.user_id) rm.*
    from raw_members rm
    order by rm.user_id, case when rm.member_role='owner' then 0 else 1 end, rm.last_seen_at desc
  ),
  ranked_identities as (
    select ou.*,
      row_number() over (partition by ou.telegram_user_id order by case when ou.member_role='owner' then 0 else 1 end, ou.last_seen_at desc) as telegram_rank,
      row_number() over (partition by ou.discord_id order by case when ou.member_role='owner' then 0 else 1 end, ou.last_seen_at desc) as discord_rank
    from one_row_per_user ou
  )
  select ri.user_id,ri.nickname,ri.avatar_path,ri.presence_activity,ri.last_seen_at,ri.member_role,ri.telegram_user_id,ri.discord_id
  from ranked_identities ri
  where (ri.telegram_user_id is null or ri.telegram_rank=1)
    and (ri.discord_id is null or ri.discord_rank=1)
  order by case when ri.member_role='owner' then 0 else 1 end, ri.nickname asc;
end;
$function$;

revoke all on function public.esp_get_online_buyers() from public, anon;
grant execute on function public.esp_get_online_buyers() to authenticated;

create or replace function public.esp_get_public_member_profile(p_user_id uuid)
returns table(
  user_id uuid,
  nickname text,
  username text,
  avatar_path text,
  bio text,
  presence_status text,
  presence_activity text,
  last_seen_at timestamptz,
  favorite_player text,
  favorite_player_image_url text,
  favorite_team text,
  favorite_team_logo_url text,
  profile_badges jsonb,
  profile_music_url text,
  is_friend boolean,
  mutual_friends_count integer,
  member_role text
)
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null or not private.esp_current_user_approved() then
    raise exception 'approved_member_required' using errcode='42501';
  end if;

  -- Approved members may always open their own profile, even if an old link
  -- record has incomplete secondary identity metadata.
  if p_user_id is null or (p_user_id <> v_uid and not private.esp_member_is_approved(p_user_id)) then
    raise exception 'member_unavailable' using errcode='42501';
  end if;

  return query
  select
    p.user_id,
    p.nickname,
    coalesce(
      nullif(l.telegram_username,''),
      nullif(l.discord_username,''),
      nullif(u.raw_user_meta_data->>'user_name',''),
      nullif(u.raw_user_meta_data->>'preferred_username','')
    ),
    p.avatar_path,
    p.bio,
    case when p.last_seen_at>now()-interval '2 minutes' then 'online' else 'offline' end,
    case when p.last_seen_at>now()-interval '2 minutes' then p.presence_activity else 'idle' end,
    p.last_seen_at,
    p.favorite_player,
    p.favorite_player_image_url,
    p.favorite_team,
    p.favorite_team_logo_url,
    p.profile_badges,
    p.profile_music_url,
    exists(
      select 1 from public.esp_friendships f
      where f.status='accepted'
        and ((f.requester_id=v_uid and f.addressee_id=p.user_id)
          or (f.addressee_id=v_uid and f.requester_id=p.user_id))
    ),
    (
      select count(*)::integer
      from public.esp_friendships mine
      join public.esp_friendships theirs
        on theirs.status='accepted'
       and (
         theirs.requester_id=case when mine.requester_id=v_uid then mine.addressee_id else mine.requester_id end
         or theirs.addressee_id=case when mine.requester_id=v_uid then mine.addressee_id else mine.requester_id end
       )
      where mine.status='accepted'
        and (mine.requester_id=v_uid or mine.addressee_id=v_uid)
        and (theirs.requester_id=p.user_id or theirs.addressee_id=p.user_id)
        and (
          case
            when theirs.requester_id=case when mine.requester_id=v_uid then mine.addressee_id else mine.requester_id end
            then theirs.addressee_id else theirs.requester_id
          end
        )<>v_uid
    ),
    case when l.role='owner' then 'owner' else 'buyer' end
  from public.esp_profiles p
  join auth.users u on u.id=p.user_id
  left join private.buyer_app_links l on l.user_id=p.user_id
  where p.user_id=p_user_id;
end;
$function$;

revoke all on function public.esp_get_public_member_profile(uuid) from public, anon;
grant execute on function public.esp_get_public_member_profile(uuid) to authenticated;

create or replace function public.buyer_owner_publish_application_v2(
  p_platform text,
  p_app_name text,
  p_version_name text,
  p_version_code integer,
  p_minimum_version_code integer,
  p_release_notes text,
  p_file_name text,
  p_storage_path text,
  p_file_size_bytes bigint,
  p_status text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_id uuid;
begin
  if auth.uid() is null or not private.buyer_is_owner() then
    raise exception 'owner_access_required' using errcode='42501';
  end if;
  if p_platform not in ('Windows','macOS','iOS','Android')
     or p_status not in ('coming_soon','published','disabled')
     or nullif(trim(p_app_name),'') is null
     or nullif(trim(p_version_name),'') is null
     or p_version_code is null or p_version_code <= 0
     or p_minimum_version_code is null or p_minimum_version_code <= 0
     or p_minimum_version_code > p_version_code
     or nullif(trim(p_file_name),'') is null
     or p_storage_path not like 'applications/%'
     or p_file_size_bytes < 0 then
    raise exception 'invalid_application_metadata';
  end if;

  if exists (
    select 1 from private.buyer_app_packages old
    where old.platform=p_platform and old.title=trim(p_app_name)
      and old.status='published' and old.version_code>=p_version_code
  ) then
    raise exception 'version_code_must_increase';
  end if;

  insert into private.buyer_app_packages(
    platform,title,version,version_code,minimum_version_code,release_notes,
    file_name,storage_path,status,file_size_bytes
  )
  values(
    p_platform,trim(p_app_name),trim(p_version_name),p_version_code,
    p_minimum_version_code,coalesce(p_release_notes,''),trim(p_file_name),
    p_storage_path,p_status,p_file_size_bytes
  )
  on conflict(platform,title) do update set
    version=excluded.version,
    version_code=excluded.version_code,
    minimum_version_code=excluded.minimum_version_code,
    release_notes=excluded.release_notes,
    file_name=excluded.file_name,
    storage_path=excluded.storage_path,
    status=excluded.status,
    file_size_bytes=excluded.file_size_bytes,
    updated_at=now()
  returning id into v_id;

  return v_id;
end;
$function$;

revoke all on function public.buyer_owner_publish_application_v2(text,text,text,integer,integer,text,text,text,bigint,text) from public, anon;
grant execute on function public.buyer_owner_publish_application_v2(text,text,text,integer,integer,text,text,text,bigint,text) to authenticated;

create or replace function public.buyer_owner_list_applications_v2()
returns table(
  id uuid,
  platform text,
  title text,
  version text,
  version_code integer,
  minimum_version_code integer,
  release_notes text,
  file_name text,
  status text,
  file_size_bytes bigint,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $function$
begin
  if auth.uid() is null or not private.buyer_is_owner() then
    raise exception 'owner_access_required' using errcode='42501';
  end if;
  return query
  select p.id,p.platform,p.title,p.version,p.version_code,p.minimum_version_code,
         p.release_notes,p.file_name,p.status,p.file_size_bytes,p.created_at
  from private.buyer_app_packages p
  order by p.platform,p.title;
end;
$function$;

revoke all on function public.buyer_owner_list_applications_v2() from public, anon;
grant execute on function public.buyer_owner_list_applications_v2() to authenticated;

create or replace function public.buyer_get_latest_app_version(p_platform text)
returns table(
  package_id uuid,
  platform text,
  version_name text,
  version_code integer,
  file_size_bytes bigint,
  release_notes text,
  minimum_version_code integer,
  updated_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $function$
begin
  if auth.uid() is null or not private.esp_current_user_approved() then
    raise exception 'approved_member_required' using errcode='42501';
  end if;
  if p_platform not in ('Windows','macOS','iOS','Android') then
    raise exception 'invalid_platform';
  end if;

  return query
  select p.id,p.platform,p.version,p.version_code,p.file_size_bytes,
         p.release_notes,p.minimum_version_code,p.updated_at
  from private.buyer_app_packages p
  where p.platform=p_platform
    and p.status='published'
    and p.storage_path is not null
  order by p.version_code desc,p.updated_at desc
  limit 1;
end;
$function$;

revoke all on function public.buyer_get_latest_app_version(text) from public, anon;
grant execute on function public.buyer_get_latest_app_version(text) to authenticated;

notify pgrst, 'reload schema';
