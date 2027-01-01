create or replace function public.buyer_link_discord_internal(
 p_user_id uuid,p_discord_id text,p_discord_username text,p_discord_avatar text,p_gmail text,p_role text,p_telegram_user_id bigint default null
) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_existing_user uuid;
begin
 if p_user_id is null or p_discord_id is null or p_discord_id !~ '^[0-9]{15,22}$' or p_role not in ('owner','buyer') then return jsonb_build_object('ok',false,'status','invalid_identity'); end if;
 select user_id into v_existing_user from private.buyer_app_links where discord_id=p_discord_id;
 if found and v_existing_user<>p_user_id then return jsonb_build_object('ok',false,'status','discord_already_linked'); end if;
 insert into private.buyer_app_links(user_id,telegram_user_id,discord_id,discord_username,discord_avatar,gmail,role,verified_at,created_at,updated_at)
 values(p_user_id,p_telegram_user_id,p_discord_id,p_discord_username,p_discord_avatar,lower(p_gmail),p_role,now(),now(),now())
 on conflict(user_id) do update set telegram_user_id=coalesce(excluded.telegram_user_id,private.buyer_app_links.telegram_user_id),
 discord_id=excluded.discord_id,discord_username=excluded.discord_username,discord_avatar=excluded.discord_avatar,gmail=excluded.gmail,role=excluded.role,verified_at=now(),updated_at=now();
 return jsonb_build_object('ok',true,'role',p_role);
exception when unique_violation then return jsonb_build_object('ok',false,'status','identity_already_linked');
end; $$;
revoke all on function public.buyer_link_discord_internal(uuid,text,text,text,text,text,bigint) from public,anon,authenticated;
grant execute on function public.buyer_link_discord_internal(uuid,text,text,text,text,text,bigint) to service_role;