alter table public.esp_profiles
  add column if not exists telegram_user_id bigint,
  add column if not exists discord_user_id text,
  add column if not exists favorite_player_id text,
  add column if not exists favorite_player_name text,
  add column if not exists favorite_player_logo_url text,
  add column if not exists favorite_club_id text,
  add column if not exists favorite_club_name text,
  add column if not exists favorite_club_logo_url text;

create unique index if not exists esp_profiles_telegram_user_id_uidx
  on public.esp_profiles (telegram_user_id) where telegram_user_id is not null;
create unique index if not exists esp_profiles_discord_user_id_uidx
  on public.esp_profiles (discord_user_id) where discord_user_id is not null;

create or replace function public.esp_profile_resolve_identity()
returns setof public.esp_profiles
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_telegram bigint;
  v_discord text;
  v_source public.esp_profiles%rowtype;
begin
  if v_uid is null then
    raise exception 'authentication_required';
  end if;

  select l.telegram_user_id, l.discord_id
    into v_telegram, v_discord
  from private.buyer_app_links l
  where l.user_id = v_uid;

  select p.*
    into v_source
  from public.esp_profiles p
  where p.user_id = v_uid
     or (v_telegram is not null and p.telegram_user_id = v_telegram)
     or (v_discord is not null and p.discord_user_id = v_discord)
  order by (p.user_id = v_uid) desc, p.updated_at desc
  limit 1
  for update;

  if found and v_source.user_id <> v_uid then
    if exists (select 1 from public.esp_profiles p where p.user_id = v_uid) then
      update public.esp_profiles target
      set nickname = coalesce(nullif(target.nickname, ''), v_source.nickname),
          avatar_url = coalesce(target.avatar_url, v_source.avatar_url),
          banner_url = coalesce(target.banner_url, v_source.banner_url),
          bio = coalesce(nullif(target.bio, ''), v_source.bio),
          google_email = coalesce(target.google_email, v_source.google_email),
          favorite_player = coalesce(nullif(target.favorite_player, ''), v_source.favorite_player),
          favorite_team = coalesce(nullif(target.favorite_team, ''), v_source.favorite_team),
          profile_music_url = coalesce(target.profile_music_url, v_source.profile_music_url),
          avatar_path = coalesce(target.avatar_path, v_source.avatar_path),
          presence_status = coalesce(target.presence_status, v_source.presence_status),
          favorite_player_image_url = coalesce(target.favorite_player_image_url, v_source.favorite_player_image_url),
          favorite_team_logo_url = coalesce(target.favorite_team_logo_url, v_source.favorite_team_logo_url),
          profile_badges = case when target.profile_badges = '[]'::jsonb then v_source.profile_badges else target.profile_badges end,
          telegram_user_id = coalesce(target.telegram_user_id, v_source.telegram_user_id, v_telegram),
          discord_user_id = coalesce(target.discord_user_id, v_source.discord_user_id, v_discord),
          favorite_player_id = coalesce(target.favorite_player_id, v_source.favorite_player_id),
          favorite_player_name = coalesce(target.favorite_player_name, v_source.favorite_player_name),
          favorite_player_logo_url = coalesce(target.favorite_player_logo_url, v_source.favorite_player_logo_url),
          favorite_club_id = coalesce(target.favorite_club_id, v_source.favorite_club_id),
          favorite_club_name = coalesce(target.favorite_club_name, v_source.favorite_club_name),
          favorite_club_logo_url = coalesce(target.favorite_club_logo_url, v_source.favorite_club_logo_url),
          updated_at = now()
      where target.user_id = v_uid;
      delete from public.esp_profiles where user_id = v_source.user_id;
    else
      update public.esp_profiles
      set user_id = v_uid,
          telegram_user_id = coalesce(telegram_user_id, v_telegram),
          discord_user_id = coalesce(discord_user_id, v_discord),
          updated_at = now()
      where user_id = v_source.user_id;
    end if;
  end if;

  insert into public.esp_profiles (user_id, telegram_user_id, discord_user_id)
  values (v_uid, v_telegram, v_discord)
  on conflict (user_id) do update
    set telegram_user_id = coalesce(public.esp_profiles.telegram_user_id, excluded.telegram_user_id),
        discord_user_id = coalesce(public.esp_profiles.discord_user_id, excluded.discord_user_id);

  return query select * from public.esp_profiles where user_id = v_uid;
end;
$$;

revoke all on function public.esp_profile_resolve_identity() from public, anon;
grant execute on function public.esp_profile_resolve_identity() to authenticated;
