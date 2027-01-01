-- Online members: exclude the current user, expose server-derived roles,
-- include the Owner for approved buyers, and remove legacy block filtering
-- from the public profile preview. No satfeed_* data is modified.

drop function if exists public.esp_get_online_buyers();
drop function if exists public.esp_get_public_member_profile(uuid);

create function public.esp_get_online_buyers()
returns table(
  user_id uuid,
  nickname text,
  avatar_path text,
  presence_activity text,
  last_seen_at timestamptz,
  member_role text
)
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null or not private.esp_current_user_approved() then
    raise exception 'approved_member_required' using errcode = '42501';
  end if;

  return query
  select
    p.user_id,
    coalesce(nullif(p.nickname,''),'Member'),
    p.avatar_path,
    case
      when p.last_seen_at > now()-interval '2 minutes'
        and p.presence_activity in ('typing','sending_file')
      then p.presence_activity
      else 'idle'
    end,
    p.last_seen_at,
    case when l.role='owner' then 'owner' else 'buyer' end
  from public.esp_profiles p
  join private.buyer_app_links l on l.user_id=p.user_id
  where p.user_id <> v_uid
    and p.last_seen_at > now()-interval '5 minutes'
    and private.esp_member_is_approved(p.user_id)
  order by case when l.role='owner' then 0 else 1 end, p.nickname asc;
end;
$function$;

create function public.esp_get_public_member_profile(p_user_id uuid)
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

  if p_user_id is null or not private.esp_member_is_approved(p_user_id) then
    raise exception 'member_unavailable' using errcode='42501';
  end if;

  return query
  select
    p.user_id,
    p.nickname,
    coalesce(
      nullif(l.discord_username,''),
      nullif(l.telegram_username,''),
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

revoke all on function public.esp_get_online_buyers() from public, anon;
revoke all on function public.esp_get_public_member_profile(uuid) from public, anon;
grant execute on function public.esp_get_online_buyers() to authenticated;
grant execute on function public.esp_get_public_member_profile(uuid) to authenticated;

notify pgrst, 'reload schema';
