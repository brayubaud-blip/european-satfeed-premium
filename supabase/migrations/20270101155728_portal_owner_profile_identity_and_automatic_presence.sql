
create or replace function public.buyer_get_my_access_state()
returns jsonb language plpgsql security definer set search_path = ''
as $function$
declare
 v_user_id uuid:=auth.uid(); v_status text; v_username text; v_role text:='buyer';
 v_gmail text; v_auth_email text; v_email_confirmed boolean:=false; v_gmail_approved boolean:=false;
 v_used integer:=0; v_temp_bonus integer:=0; v_permanent_bonus integer:=0; v_limit integer:=3;
 v_date date:=(now() at time zone 'Europe/Paris')::date; v_discord_id text; v_telegram_id bigint;
 v_app_meta jsonb:='{}'::jsonb;
begin
 if v_user_id is null then raise exception 'authentication_required' using errcode='28000'; end if;
 select coalesce(u.raw_app_meta_data,'{}'::jsonb),lower(u.email),(u.email_confirmed_at is not null)
 into v_app_meta,v_auth_email,v_email_confirmed from auth.users u where u.id=v_user_id;
 if v_app_meta->>'role'='owner' and (
   v_app_meta->>'telegram_user_id'='5504884168'
   or v_app_meta->>'discord_id'='776135138311929896'
   or (v_email_confirmed and v_auth_email='bray.ubaud@gmail.com')
 ) then
   return jsonb_build_object('role','owner','is_owner',true,'unlimited',true,'linked',true,
     'verified',true,'approved',true,'gmail_approved',true,'status','owner',
     'used',null,'limit',null,'remaining',null,'usage_date',v_date);
 end if;
 select coalesce(b.status,r.status),coalesce(l.telegram_username,b.telegram_username,l.discord_username),
        l.role,l.gmail,au.email,(au.email_confirmed_at is not null),
        coalesce(b.permanent_bonus_requests,0),coalesce(u.access_count,0),coalesce(u.bonus_requests,0),
        l.discord_id,l.telegram_user_id
 into v_status,v_username,v_role,v_gmail,v_auth_email,v_email_confirmed,
      v_permanent_bonus,v_used,v_temp_bonus,v_discord_id,v_telegram_id
 from private.buyer_app_links l join auth.users au on au.id=l.user_id
 left join public.satfeed_buyers b on b.telegram_user_id=l.telegram_user_id
 left join private.buyer_access_requests r on r.auth_user_id=l.user_id and r.discord_id=l.discord_id
 left join public.satfeed_daily_usage u on u.telegram_user_id=l.telegram_user_id and u.usage_date=v_date
 where l.user_id=v_user_id and l.verified_at is not null;
 if not found then
   return jsonb_build_object('role','buyer','is_owner',false,'unlimited',false,'linked',false,'verified',false,
     'approved',false,'gmail_approved',false,'status','unlinked','used',0,'limit',0,'remaining',0,'usage_date',v_date);
 end if;
 v_role:=coalesce(v_role,'buyer');
 v_gmail_approved:=v_role='owner' or (v_gmail is not null and (
   (v_email_confirmed and lower(coalesce(v_auth_email,''))=lower(v_gmail))
   or exists(select 1 from public.satfeed_buyers bx where bx.telegram_user_id=v_telegram_id and bx.status='approved' and lower(coalesce(bx.gmail,''))=lower(v_gmail))
   or exists(select 1 from private.buyer_access_requests rx where rx.auth_user_id=v_user_id and rx.status='approved' and lower(coalesce(rx.gmail,''))=lower(v_gmail))
 ));
 v_limit:=3+v_permanent_bonus+v_temp_bonus;
 return jsonb_build_object('role',v_role,'is_owner',v_role='owner','unlimited',v_role='owner',
   'linked',true,'verified',true,'approved',v_role='owner' or v_status='approved','gmail_approved',v_gmail_approved,
   'status',coalesce(v_status,case when v_role='owner' then 'owner' else 'unlinked' end),
   'telegram_username',v_username,'discord_id',v_discord_id,
   'used',case when v_role='owner' then null else v_used end,
   'limit',case when v_role='owner' then null else v_limit end,
   'remaining',case when v_role='owner' then null else greatest(0,v_limit-v_used) end,'usage_date',v_date);
end;
$function$;

create or replace function public.esp_profile_resolve_identity()
returns setof public.esp_profiles language plpgsql security definer set search_path = ''
as $function$
declare
 v_uid uuid:=auth.uid(); v_app_meta jsonb:='{}'::jsonb; v_email text; v_email_confirmed boolean:=false;
 v_owner boolean:=false; v_owner_uid uuid; v_telegram bigint; v_discord text; v_source public.esp_profiles%rowtype;
begin
 if v_uid is null then raise exception 'authentication_required'; end if;
 select coalesce(u.raw_app_meta_data,'{}'::jsonb),lower(u.email),(u.email_confirmed_at is not null)
 into v_app_meta,v_email,v_email_confirmed from auth.users u where u.id=v_uid;
 v_owner:=v_app_meta->>'role'='owner' and (
   v_app_meta->>'telegram_user_id'='5504884168' or v_app_meta->>'discord_id'='776135138311929896'
   or (v_email_confirmed and v_email='bray.ubaud@gmail.com'));
 if v_owner then
   select u.id into v_owner_uid from auth.users u
   where lower(u.email)='bray.ubaud@gmail.com' and u.email_confirmed_at is not null
     and u.raw_app_meta_data->>'role'='owner' and u.raw_app_meta_data->>'discord_id'='776135138311929896'
   order by u.created_at limit 1;
   v_owner_uid:=coalesce(v_owner_uid,v_uid);
   select p.* into v_source from public.esp_profiles p
   where p.user_id in (select l.user_id from private.buyer_app_links l where l.telegram_user_id=5504884168 or l.discord_id='776135138311929896')
      or p.telegram_user_id=5504884168 or p.discord_user_id='776135138311929896'
      or lower(coalesce(p.google_email,''))='bray.ubaud@gmail.com'
   order by case when lower(coalesce(p.nickname,'')) not in ('member','satfeed owner') then 0 else 1 end,
            (p.user_id=v_owner_uid) desc,p.updated_at desc limit 1;
   update public.esp_profiles set telegram_user_id=null,discord_user_id=null,google_email=null,updated_at=now()
   where user_id<>v_owner_uid and (telegram_user_id=5504884168 or discord_user_id='776135138311929896'
      or lower(coalesce(google_email,''))='bray.ubaud@gmail.com');
   insert into public.esp_profiles(user_id,nickname,avatar_url,banner_url,bio,google_email,favorite_player,favorite_team,
     profile_music_url,last_seen_at,avatar_path,presence_status,favorite_player_image_url,favorite_team_logo_url,
     profile_badges,presence_activity,telegram_user_id,discord_user_id,favorite_player_id,favorite_player_name,
     favorite_player_logo_url,favorite_club_id,favorite_club_name,favorite_club_logo_url,updated_at)
   values(v_owner_uid,coalesce(nullif(v_source.nickname,''),'Njr.edit.10'),v_source.avatar_url,v_source.banner_url,
     coalesce(v_source.bio,''),'bray.ubaud@gmail.com',coalesce(v_source.favorite_player,''),coalesce(v_source.favorite_team,''),
     v_source.profile_music_url,now(),v_source.avatar_path,'online',v_source.favorite_player_image_url,
     v_source.favorite_team_logo_url,case when jsonb_typeof(v_source.profile_badges)='array' then v_source.profile_badges else '[]'::jsonb end,
     'idle',5504884168,'776135138311929896',v_source.favorite_player_id,v_source.favorite_player_name,
     v_source.favorite_player_logo_url,v_source.favorite_club_id,v_source.favorite_club_name,v_source.favorite_club_logo_url,now())
   on conflict(user_id) do update set
     nickname=case when esp_profiles.nickname in ('Member','Satfeed Owner') and excluded.nickname not in ('Member','Satfeed Owner') then excluded.nickname else esp_profiles.nickname end,
     avatar_url=coalesce(esp_profiles.avatar_url,excluded.avatar_url),banner_url=coalesce(esp_profiles.banner_url,excluded.banner_url),
     bio=coalesce(nullif(esp_profiles.bio,''),excluded.bio),google_email='bray.ubaud@gmail.com',
     favorite_player=coalesce(nullif(esp_profiles.favorite_player,''),excluded.favorite_player),
     favorite_team=coalesce(nullif(esp_profiles.favorite_team,''),excluded.favorite_team),
     profile_music_url=coalesce(esp_profiles.profile_music_url,excluded.profile_music_url),
     avatar_path=coalesce(esp_profiles.avatar_path,excluded.avatar_path),presence_status='online',
     favorite_player_image_url=coalesce(esp_profiles.favorite_player_image_url,excluded.favorite_player_image_url),
     favorite_team_logo_url=coalesce(esp_profiles.favorite_team_logo_url,excluded.favorite_team_logo_url),
     profile_badges=case when esp_profiles.profile_badges='[]'::jsonb then excluded.profile_badges else esp_profiles.profile_badges end,
     presence_activity=case when esp_profiles.last_seen_at>now()-interval '2 minutes' and esp_profiles.presence_activity in ('typing','sending_file') then esp_profiles.presence_activity else 'idle' end,
     telegram_user_id=5504884168,discord_user_id='776135138311929896',
     favorite_player_id=coalesce(esp_profiles.favorite_player_id,excluded.favorite_player_id),
     favorite_player_name=coalesce(esp_profiles.favorite_player_name,excluded.favorite_player_name),
     favorite_player_logo_url=coalesce(esp_profiles.favorite_player_logo_url,excluded.favorite_player_logo_url),
     favorite_club_id=coalesce(esp_profiles.favorite_club_id,excluded.favorite_club_id),
     favorite_club_name=coalesce(esp_profiles.favorite_club_name,excluded.favorite_club_name),
     favorite_club_logo_url=coalesce(esp_profiles.favorite_club_logo_url,excluded.favorite_club_logo_url),
     last_seen_at=now(),updated_at=now();
   return query select * from public.esp_profiles where user_id=v_owner_uid; return;
 end if;
 select lower(u.email) into v_email from auth.users u where u.id=v_uid and u.email_confirmed_at is not null;
 select l.telegram_user_id,l.discord_id into v_telegram,v_discord from private.buyer_app_links l where l.user_id=v_uid;
 select p.* into v_source from public.esp_profiles p
 where p.user_id=v_uid or (v_telegram is not null and p.telegram_user_id=v_telegram)
   or (v_discord is not null and p.discord_user_id=v_discord) or (v_email is not null and lower(p.google_email)=v_email)
 order by (p.user_id=v_uid) desc,p.updated_at desc limit 1 for update;
 if found and v_source.user_id<>v_uid then
   if exists(select 1 from public.esp_profiles p where p.user_id=v_uid) then
     update public.esp_profiles target set
       nickname=case when target.nickname='Member' then coalesce(nullif(v_source.nickname,''),target.nickname) else target.nickname end,
       avatar_url=coalesce(target.avatar_url,v_source.avatar_url),banner_url=coalesce(target.banner_url,v_source.banner_url),
       bio=coalesce(nullif(target.bio,''),v_source.bio),google_email=coalesce(target.google_email,v_source.google_email,v_email),
       favorite_player=coalesce(nullif(target.favorite_player,''),v_source.favorite_player),
       favorite_team=coalesce(nullif(target.favorite_team,''),v_source.favorite_team),
       profile_music_url=coalesce(target.profile_music_url,v_source.profile_music_url),
       avatar_path=coalesce(target.avatar_path,v_source.avatar_path),
       favorite_player_image_url=coalesce(target.favorite_player_image_url,v_source.favorite_player_image_url),
       favorite_team_logo_url=coalesce(target.favorite_team_logo_url,v_source.favorite_team_logo_url),
       profile_badges=case when target.profile_badges='[]'::jsonb then v_source.profile_badges else target.profile_badges end,
       telegram_user_id=coalesce(target.telegram_user_id,v_source.telegram_user_id,v_telegram),
       discord_user_id=coalesce(target.discord_user_id,v_source.discord_user_id,v_discord),
       favorite_player_id=coalesce(target.favorite_player_id,v_source.favorite_player_id),
       favorite_player_name=coalesce(target.favorite_player_name,v_source.favorite_player_name),
       favorite_player_logo_url=coalesce(target.favorite_player_logo_url,v_source.favorite_player_logo_url),
       favorite_club_id=coalesce(target.favorite_club_id,v_source.favorite_club_id),
       favorite_club_name=coalesce(target.favorite_club_name,v_source.favorite_club_name),
       favorite_club_logo_url=coalesce(target.favorite_club_logo_url,v_source.favorite_club_logo_url),updated_at=now()
     where target.user_id=v_uid;
     delete from public.esp_profiles where user_id=v_source.user_id;
   else
     update public.esp_profiles set user_id=v_uid,google_email=coalesce(google_email,v_email),
       telegram_user_id=coalesce(telegram_user_id,v_telegram),discord_user_id=coalesce(discord_user_id,v_discord),
       updated_at=now() where user_id=v_source.user_id;
   end if;
 end if;
 update public.esp_profiles set google_email=coalesce(google_email,v_email),
   telegram_user_id=coalesce(telegram_user_id,v_telegram),discord_user_id=coalesce(discord_user_id,v_discord),
   updated_at=now() where user_id=v_uid;
 return query select * from public.esp_profiles where user_id=v_uid;
end;
$function$;

create or replace function public.esp_profile_save_owner(p_payload jsonb)
returns setof public.esp_profiles language plpgsql security definer set search_path = ''
as $function$
declare v_uid uuid:=auth.uid(); v_meta jsonb:='{}'::jsonb; v_email text; v_confirmed boolean:=false; v_owner_uid uuid;
begin
 if v_uid is null then raise exception 'authentication_required'; end if;
 select coalesce(raw_app_meta_data,'{}'::jsonb),lower(email),(email_confirmed_at is not null)
 into v_meta,v_email,v_confirmed from auth.users where id=v_uid;
 if not (v_meta->>'role'='owner' and (v_meta->>'telegram_user_id'='5504884168'
   or v_meta->>'discord_id'='776135138311929896' or (v_confirmed and v_email='bray.ubaud@gmail.com')))
 then raise exception 'owner_required' using errcode='42501'; end if;
 select u.id into v_owner_uid from auth.users u where lower(u.email)='bray.ubaud@gmail.com'
   and u.email_confirmed_at is not null and u.raw_app_meta_data->>'role'='owner'
   and u.raw_app_meta_data->>'discord_id'='776135138311929896' order by u.created_at limit 1;
 v_owner_uid:=coalesce(v_owner_uid,v_uid);
 insert into public.esp_profiles(user_id,nickname,avatar_path,bio,google_email,favorite_player,favorite_player_image_url,
   favorite_team,favorite_team_logo_url,profile_music_url,presence_status,presence_activity,telegram_user_id,discord_user_id,
   favorite_player_id,favorite_player_name,favorite_player_logo_url,favorite_club_id,favorite_club_name,favorite_club_logo_url,
   profile_badges,last_seen_at,updated_at)
 values(v_owner_uid,coalesce(nullif(trim(p_payload->>'nickname'),''),'Njr.edit.10'),nullif(p_payload->>'avatar_path',''),
   coalesce(p_payload->>'bio',''),'bray.ubaud@gmail.com',coalesce(p_payload->>'favorite_player',''),
   nullif(p_payload->>'favorite_player_image_url',''),coalesce(p_payload->>'favorite_team',''),
   nullif(p_payload->>'favorite_team_logo_url',''),nullif(p_payload->>'profile_music_url',''),'online','idle',
   5504884168,'776135138311929896',nullif(p_payload->>'favorite_player_id',''),
   nullif(p_payload->>'favorite_player_name',''),nullif(p_payload->>'favorite_player_logo_url',''),
   nullif(p_payload->>'favorite_club_id',''),nullif(p_payload->>'favorite_club_name',''),
   nullif(p_payload->>'favorite_club_logo_url',''),
   case when jsonb_typeof(p_payload->'profile_badges')='array' then p_payload->'profile_badges' else '[]'::jsonb end,now(),now())
 on conflict(user_id) do update set nickname=excluded.nickname,avatar_path=excluded.avatar_path,bio=excluded.bio,
   google_email='bray.ubaud@gmail.com',favorite_player=excluded.favorite_player,
   favorite_player_image_url=excluded.favorite_player_image_url,favorite_team=excluded.favorite_team,
   favorite_team_logo_url=excluded.favorite_team_logo_url,profile_music_url=excluded.profile_music_url,
   presence_status='online',presence_activity='idle',telegram_user_id=5504884168,discord_user_id='776135138311929896',
   favorite_player_id=excluded.favorite_player_id,favorite_player_name=excluded.favorite_player_name,
   favorite_player_logo_url=excluded.favorite_player_logo_url,favorite_club_id=excluded.favorite_club_id,
   favorite_club_name=excluded.favorite_club_name,favorite_club_logo_url=excluded.favorite_club_logo_url,
   profile_badges=excluded.profile_badges,last_seen_at=now(),updated_at=now();
 return query select * from public.esp_profiles where user_id=v_owner_uid;
end;
$function$;

create or replace function public.esp_profile_heartbeat()
returns void language plpgsql security definer set search_path = ''
as $function$
declare v_uid uuid:=auth.uid(); v_meta jsonb:='{}'::jsonb; v_email text; v_confirmed boolean:=false; v_owner_uid uuid;
begin
 if v_uid is null or not private.esp_current_user_approved() then raise exception 'approved_member_required' using errcode='42501'; end if;
 select coalesce(raw_app_meta_data,'{}'::jsonb),lower(email),(email_confirmed_at is not null)
 into v_meta,v_email,v_confirmed from auth.users where id=v_uid;
 if v_meta->>'role'='owner' and (v_meta->>'telegram_user_id'='5504884168'
   or v_meta->>'discord_id'='776135138311929896' or (v_confirmed and v_email='bray.ubaud@gmail.com')) then
   select u.id into v_owner_uid from auth.users u where lower(u.email)='bray.ubaud@gmail.com'
     and u.email_confirmed_at is not null and u.raw_app_meta_data->>'role'='owner'
     and u.raw_app_meta_data->>'discord_id'='776135138311929896' order by u.created_at limit 1;
   v_owner_uid:=coalesce(v_owner_uid,v_uid);
   insert into public.esp_profiles(user_id,nickname,last_seen_at,presence_status)
   values(v_owner_uid,'Njr.edit.10',now(),'online')
   on conflict(user_id) do update set last_seen_at=now(),presence_status='online',updated_at=now();
 else
   insert into public.esp_profiles(user_id,nickname,last_seen_at) values(v_uid,'Member',now())
   on conflict(user_id) do update set last_seen_at=now(),updated_at=now();
 end if;
end;
$function$;

create or replace function public.esp_get_public_member_profile(p_user_id uuid)
returns table(user_id uuid,nickname text,username text,avatar_path text,bio text,presence_status text,
 presence_activity text,last_seen_at timestamptz,favorite_player text,favorite_player_image_url text,
 favorite_team text,favorite_team_logo_url text,profile_badges jsonb,profile_music_url text,
 is_friend boolean,mutual_friends_count integer)
language plpgsql security definer set search_path = ''
as $function$
declare v_uid uuid:=auth.uid();
begin
 if v_uid is null or not private.esp_current_user_approved() then raise exception 'approved_member_required' using errcode='42501'; end if;
 if p_user_id is null or not private.esp_member_is_approved(p_user_id)
   or exists(select 1 from public.esp_member_blocks b where (b.blocker_id=v_uid and b.blocked_id=p_user_id)
     or (b.blocker_id=p_user_id and b.blocked_id=v_uid)) then raise exception 'member_unavailable' using errcode='42501'; end if;
 return query select p.user_id,p.nickname,
   coalesce(nullif(l.discord_username,''),nullif(l.telegram_username,''),nullif(u.raw_user_meta_data->>'user_name',''),nullif(u.raw_user_meta_data->>'preferred_username','')),
   p.avatar_path,p.bio,case when p.last_seen_at>now()-interval '2 minutes' then 'online' else 'offline' end,
   case when p.last_seen_at>now()-interval '2 minutes' then p.presence_activity else 'idle' end,p.last_seen_at,
   p.favorite_player,p.favorite_player_image_url,p.favorite_team,p.favorite_team_logo_url,p.profile_badges,p.profile_music_url,
   exists(select 1 from public.esp_friendships f where f.status='accepted' and
     ((f.requester_id=v_uid and f.addressee_id=p.user_id) or (f.addressee_id=v_uid and f.requester_id=p.user_id))),
   (select count(*)::integer from public.esp_friendships mine join public.esp_friendships theirs
     on theirs.status='accepted' and
       (theirs.requester_id=case when mine.requester_id=v_uid then mine.addressee_id else mine.requester_id end
        or theirs.addressee_id=case when mine.requester_id=v_uid then mine.addressee_id else mine.requester_id end)
     where mine.status='accepted' and (mine.requester_id=v_uid or mine.addressee_id=v_uid)
       and (theirs.requester_id=p.user_id or theirs.addressee_id=p.user_id)
       and (case when theirs.requester_id=case when mine.requester_id=v_uid then mine.addressee_id else mine.requester_id end
          then theirs.addressee_id else theirs.requester_id end)<>v_uid)
 from public.esp_profiles p join auth.users u on u.id=p.user_id
 left join private.buyer_app_links l on l.user_id=p.user_id where p.user_id=p_user_id;
end;
$function$;

revoke all on function public.buyer_get_my_access_state() from public,anon;
grant execute on function public.buyer_get_my_access_state() to authenticated;
revoke all on function public.esp_profile_resolve_identity() from public,anon;
grant execute on function public.esp_profile_resolve_identity() to authenticated;
revoke all on function public.esp_profile_save_owner(jsonb) from public,anon;
grant execute on function public.esp_profile_save_owner(jsonb) to authenticated;
revoke all on function public.esp_profile_heartbeat() from public,anon;
grant execute on function public.esp_profile_heartbeat() to authenticated;
revoke all on function public.esp_get_public_member_profile(uuid) from public,anon;
grant execute on function public.esp_get_public_member_profile(uuid) to authenticated;
