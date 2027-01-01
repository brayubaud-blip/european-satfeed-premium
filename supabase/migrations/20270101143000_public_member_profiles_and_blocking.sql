-- Public member profiles, transient activity and member blocking.
-- Isolated to esp_* member-social tables; no satfeed_* or public.catalogue changes.

alter table public.esp_profiles
  add column if not exists presence_activity text not null default 'idle'
    check (presence_activity in ('idle','typing','sending_file'));

create table if not exists public.esp_member_blocks (
  blocker_id uuid not null references auth.users(id) on delete cascade,
  blocked_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  constraint esp_member_blocks_no_self check (blocker_id <> blocked_id)
);
alter table public.esp_member_blocks enable row level security;
revoke all on public.esp_member_blocks from public, anon, authenticated;

create or replace function public.esp_set_presence_activity(p_activity text)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null or not private.esp_current_user_approved() then
    raise exception 'approved_member_required' using errcode='42501';
  end if;
  if p_activity not in ('idle','typing','sending_file') then
    raise exception 'invalid_presence_activity' using errcode='22023';
  end if;
  update public.esp_profiles set presence_activity=p_activity, last_seen_at=now(), updated_at=now()
    where user_id=v_uid;
  if not found then
    insert into public.esp_profiles(user_id,nickname,last_seen_at,presence_activity)
      values(v_uid,'Member',now(),p_activity);
  end if;
end;
$$;

create or replace function public.esp_get_public_member_profile(p_user_id uuid)
returns table(
  user_id uuid,nickname text,username text,avatar_path text,bio text,
  presence_status text,presence_activity text,last_seen_at timestamptz,
  favorite_player text,favorite_player_image_url text,
  favorite_team text,favorite_team_logo_url text,profile_badges jsonb,
  profile_music_url text,is_friend boolean,mutual_friends_count integer
)
language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null or not private.esp_current_user_approved() then
    raise exception 'approved_member_required' using errcode='42501';
  end if;
  if p_user_id is null or not private.esp_member_is_approved(p_user_id)
     or exists(select 1 from public.esp_member_blocks b
       where (b.blocker_id=v_uid and b.blocked_id=p_user_id)
          or (b.blocker_id=p_user_id and b.blocked_id=v_uid)) then
    raise exception 'member_unavailable' using errcode='42501';
  end if;
  return query
    select p.user_id,p.nickname,
      coalesce(nullif(l.discord_username,''),nullif(l.telegram_username,''),nullif(u.raw_user_meta_data->>'user_name',''),nullif(u.raw_user_meta_data->>'preferred_username','')),
      p.avatar_path,p.bio,p.presence_status,
      case when p.last_seen_at > now()-interval '2 minutes' then p.presence_activity else 'idle' end,
      p.last_seen_at,p.favorite_player,p.favorite_player_image_url,
      p.favorite_team,p.favorite_team_logo_url,p.profile_badges,p.profile_music_url,
      exists(select 1 from public.esp_friendships f where f.status='accepted'
        and ((f.requester_id=v_uid and f.addressee_id=p.user_id)
          or (f.addressee_id=v_uid and f.requester_id=p.user_id))),
      (select count(*)::integer from public.esp_friendships mine
        join public.esp_friendships theirs
          on theirs.status='accepted'
         and (theirs.requester_id=case when mine.requester_id=v_uid then mine.addressee_id else mine.requester_id end
           or theirs.addressee_id=case when mine.requester_id=v_uid then mine.addressee_id else mine.requester_id end)
       where mine.status='accepted' and (mine.requester_id=v_uid or mine.addressee_id=v_uid)
         and (theirs.requester_id=p.user_id or theirs.addressee_id=p.user_id)
         and (case when theirs.requester_id=case when mine.requester_id=v_uid then mine.addressee_id else mine.requester_id end
               then theirs.addressee_id else theirs.requester_id end) <> v_uid)
    from public.esp_profiles p
    join auth.users u on u.id=p.user_id
    left join private.buyer_app_links l on l.user_id=p.user_id
    where p.user_id=p_user_id;
end;
$$;

create or replace function public.esp_block_member(p_user_id uuid)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null or not private.esp_current_user_approved() then
    raise exception 'approved_member_required' using errcode='42501';
  end if;
  if p_user_id is null or p_user_id=v_uid or not private.esp_member_is_approved(p_user_id) then
    raise exception 'member_unavailable' using errcode='42501';
  end if;
  insert into public.esp_member_blocks(blocker_id,blocked_id) values(v_uid,p_user_id)
    on conflict do nothing;
  delete from public.esp_friendships
    where (requester_id=v_uid and addressee_id=p_user_id)
       or (requester_id=p_user_id and addressee_id=v_uid);
  return true;
end;
$$;

create or replace function public.esp_unblock_member(p_user_id uuid)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null or not private.esp_current_user_approved() then
    raise exception 'approved_member_required' using errcode='42501';
  end if;
  delete from public.esp_member_blocks where blocker_id=v_uid and blocked_id=p_user_id;
  return found;
end;
$$;

create or replace function public.esp_get_member_block_state(p_user_id uuid)
returns table(is_blocked_by_me boolean,is_blocked_by_them boolean)
language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null or not private.esp_current_user_approved() then
    raise exception 'approved_member_required' using errcode='42501';
  end if;
  return query select
    exists(select 1 from public.esp_member_blocks b where b.blocker_id=v_uid and b.blocked_id=p_user_id),
    exists(select 1 from public.esp_member_blocks b where b.blocker_id=p_user_id and b.blocked_id=v_uid);
end;
$$;

create or replace function public.esp_remove_friend(p_user_id uuid)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null or not private.esp_current_user_approved() then
    raise exception 'approved_member_required' using errcode='42501';
  end if;
  delete from public.esp_friendships
    where status='accepted' and
      ((requester_id=v_uid and addressee_id=p_user_id) or (requester_id=p_user_id and addressee_id=v_uid));
  return found;
end;
$$;

create or replace function public.esp_get_my_friends_v2()
returns table(
  friend_id uuid,nickname text,avatar_path text,presence_status text,presence_activity text,
  last_seen_at timestamptz,bio text,favorite_player text,favorite_player_image_url text,
  favorite_team text,favorite_team_logo_url text,profile_badges jsonb,profile_music_url text
)
language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null or not private.esp_current_user_approved() then raise exception 'approved_member_required' using errcode='42501'; end if;
  return query
    select p.user_id,p.nickname,p.avatar_path,p.presence_status,
      case when p.last_seen_at>now()-interval '2 minutes' then p.presence_activity else 'idle' end,
      p.last_seen_at,p.bio,p.favorite_player,p.favorite_player_image_url,p.favorite_team,
      p.favorite_team_logo_url,p.profile_badges,p.profile_music_url
    from public.esp_friendships f
    join public.esp_profiles p on p.user_id=case when f.requester_id=v_uid then f.addressee_id else f.requester_id end
    where f.status='accepted' and (f.requester_id=v_uid or f.addressee_id=v_uid)
      and private.esp_member_is_approved(p.user_id)
      and not exists(select 1 from public.esp_member_blocks b
        where (b.blocker_id=v_uid and b.blocked_id=p.user_id)
           or (b.blocker_id=p.user_id and b.blocked_id=v_uid))
    order by (p.presence_status='online' and p.last_seen_at>now()-interval '5 minutes') desc,p.nickname;
end;
$$;

create or replace function public.esp_get_friend_requests_v2()
returns table(id uuid,requester_id uuid,nickname text,avatar_path text,created_at timestamptz)
language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null or not private.esp_current_user_approved() then raise exception 'approved_member_required' using errcode='42501'; end if;
  return query select f.id,f.requester_id,p.nickname,p.avatar_path,f.created_at
    from public.esp_friendships f join public.esp_profiles p on p.user_id=f.requester_id
    where f.addressee_id=v_uid and f.status='pending'
      and not exists(select 1 from public.esp_member_blocks b
        where (b.blocker_id=v_uid and b.blocked_id=f.requester_id)
           or (b.blocker_id=f.requester_id and b.blocked_id=v_uid))
    order by f.created_at desc;
end;
$$;

create or replace function public.esp_search_members_v2(p_query text)
returns table(user_id uuid,nickname text,avatar_path text,presence_status text)
language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := auth.uid(); v_query text := trim(coalesce(p_query,''));
begin
  if v_uid is null or not private.esp_current_user_approved() then raise exception 'approved_member_required' using errcode='42501'; end if;
  if length(v_query)<2 then return; end if;
  return query select p.user_id,p.nickname,p.avatar_path,p.presence_status
    from public.esp_profiles p where p.user_id<>v_uid and p.nickname ilike '%'||v_query||'%'
      and private.esp_member_is_approved(p.user_id)
      and not exists(select 1 from public.esp_member_blocks b
        where (b.blocker_id=v_uid and b.blocked_id=p.user_id)
           or (b.blocker_id=p.user_id and b.blocked_id=v_uid))
    order by p.nickname limit 8;
end;
$$;

create or replace function public.esp_send_friend_request(p_nickname text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := auth.uid(); v_target uuid;
begin
  if v_uid is null or not private.esp_current_user_approved() then raise exception 'approved_member_required' using errcode='42501'; end if;
  select p.user_id into v_target from public.esp_profiles p
    where lower(p.nickname)=lower(trim(p_nickname)) and p.user_id<>v_uid
      and private.esp_member_is_approved(p.user_id)
      and not exists(select 1 from public.esp_member_blocks b
        where (b.blocker_id=v_uid and b.blocked_id=p.user_id)
           or (b.blocker_id=p.user_id and b.blocked_id=v_uid))
    order by p.updated_at desc limit 1;
  if v_target is null then raise exception 'member_not_found' using errcode='P0002'; end if;
  insert into public.esp_friendships(requester_id,addressee_id,status) values(v_uid,v_target,'pending')
    on conflict do nothing;
  return jsonb_build_object('ok',true,'friend_id',v_target);
end;
$$;

revoke all on function public.esp_set_presence_activity(text) from public,anon;
revoke all on function public.esp_get_public_member_profile(uuid) from public,anon;
revoke all on function public.esp_block_member(uuid) from public,anon;
revoke all on function public.esp_unblock_member(uuid) from public,anon;
revoke all on function public.esp_get_member_block_state(uuid) from public,anon;
revoke all on function public.esp_remove_friend(uuid) from public,anon;
revoke all on function public.esp_get_my_friends_v2() from public,anon;
revoke all on function public.esp_get_friend_requests_v2() from public,anon;
revoke all on function public.esp_search_members_v2(text) from public,anon;
revoke all on function public.esp_send_friend_request(text) from public,anon;
grant execute on function public.esp_set_presence_activity(text) to authenticated;
grant execute on function public.esp_get_public_member_profile(uuid) to authenticated;
grant execute on function public.esp_block_member(uuid) to authenticated;
grant execute on function public.esp_unblock_member(uuid) to authenticated;
grant execute on function public.esp_get_member_block_state(uuid) to authenticated;
grant execute on function public.esp_remove_friend(uuid) to authenticated;
grant execute on function public.esp_get_my_friends_v2() to authenticated;
grant execute on function public.esp_get_friend_requests_v2() to authenticated;
grant execute on function public.esp_search_members_v2(text) to authenticated;
grant execute on function public.esp_send_friend_request(text) to authenticated;
