create or replace function public.buyer_link_discord_internal(p_user_id uuid,p_discord_id text,p_discord_username text,p_discord_avatar text,p_gmail text,p_role text,p_telegram_user_id bigint default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_existing_user uuid; v_existing_telegram bigint; v_existing_discord text;
begin
 if p_user_id is null or p_discord_id is null or p_discord_id !~ '^[0-9]{15,22}$' or p_role not in ('owner','buyer') then return jsonb_build_object('ok',false,'status','invalid_identity'); end if;
 select telegram_user_id,discord_id into v_existing_telegram,v_existing_discord from private.buyer_app_links where user_id=p_user_id for update;
 if found and v_existing_telegram is not null and p_telegram_user_id is not null and v_existing_telegram<>p_telegram_user_id then return jsonb_build_object('ok',false,'status','account_already_linked'); end if;
 if found and v_existing_discord is not null and v_existing_discord<>p_discord_id then return jsonb_build_object('ok',false,'status','discord_account_already_linked'); end if;
 select user_id into v_existing_user from private.buyer_app_links where discord_id=p_discord_id;
 if found and v_existing_user<>p_user_id then return jsonb_build_object('ok',false,'status','discord_already_linked'); end if;
 insert into private.buyer_app_links(user_id,telegram_user_id,discord_id,discord_username,discord_avatar,gmail,role,verified_at,created_at,updated_at)
 values(p_user_id,p_telegram_user_id,p_discord_id,p_discord_username,p_discord_avatar,lower(p_gmail),p_role,now(),now(),now())
 on conflict(user_id) do update set telegram_user_id=coalesce(excluded.telegram_user_id,private.buyer_app_links.telegram_user_id),discord_id=excluded.discord_id,discord_username=excluded.discord_username,discord_avatar=excluded.discord_avatar,gmail=excluded.gmail,role=excluded.role,verified_at=now(),updated_at=now();
 return jsonb_build_object('ok',true,'role',p_role);
exception when unique_violation then return jsonb_build_object('ok',false,'status','identity_already_linked');
end; $$;
revoke all on function public.buyer_link_discord_internal(uuid,text,text,text,text,text,bigint) from public,anon,authenticated;
grant execute on function public.buyer_link_discord_internal(uuid,text,text,text,text,text,bigint) to service_role;
create or replace function public.buyer_owner_decide_access_request(p_request_id uuid,p_decision text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_request private.buyer_access_requests; v_linked boolean:=false; v_buyer_status text; v_existing_telegram bigint; v_existing_discord text;
begin
 if auth.uid() is null or not private.buyer_is_owner() then raise exception 'owner_required' using errcode='42501'; end if;
 if p_decision not in ('approved','rejected') then raise exception 'invalid_decision'; end if;
 select * into v_request from private.buyer_access_requests where id=p_request_id and status='pending' for update;
 if not found then raise exception 'request_not_pending' using errcode='P0002'; end if;
 if p_decision='approved' then
  if v_request.telegram_user_id is null and v_request.gmail is not null then
   select b.telegram_user_id,b.status into v_request.telegram_user_id,v_buyer_status from public.satfeed_buyers b where lower(coalesce(b.gmail,''))=lower(v_request.gmail) limit 1;
  elsif v_request.telegram_user_id is not null then
   select b.status into v_buyer_status from public.satfeed_buyers b where b.telegram_user_id=v_request.telegram_user_id;
  end if;
  if v_buyer_status='banned' then raise exception 'buyer_banned' using errcode='42501'; end if;
  if v_request.telegram_user_id is not null then
   insert into public.satfeed_buyers(telegram_user_id,telegram_username,gmail,status,approved_at,created_at,updated_at,permanent_bonus_requests)
   values(v_request.telegram_user_id,v_request.telegram_username,v_request.gmail,'approved',now(),now(),now(),0)
   on conflict(telegram_user_id) do update set telegram_username=coalesce(excluded.telegram_username,public.satfeed_buyers.telegram_username),gmail=coalesce(excluded.gmail,public.satfeed_buyers.gmail),status='approved',approved_at=now(),banned_at=null,ban_reason=null,updated_at=now();
  end if;
  update private.buyer_access_requests set telegram_user_id=v_request.telegram_user_id where id=p_request_id;
  if v_request.auth_user_id is not null and (v_request.telegram_user_id is not null or v_request.discord_id is not null) then
   select telegram_user_id,discord_id into v_existing_telegram,v_existing_discord from private.buyer_app_links where user_id=v_request.auth_user_id for update;
   if found and v_existing_telegram is not null and v_request.telegram_user_id is not null and v_existing_telegram<>v_request.telegram_user_id then raise exception 'account_already_linked' using errcode='23505'; end if;
   if found and v_existing_discord is not null and v_request.discord_id is not null and v_existing_discord<>v_request.discord_id then raise exception 'discord_account_already_linked' using errcode='23505'; end if;
   if exists(select 1 from private.buyer_app_links l where l.user_id<>v_request.auth_user_id and ((v_request.telegram_user_id is not null and l.telegram_user_id=v_request.telegram_user_id) or (v_request.discord_id is not null and l.discord_id=v_request.discord_id))) then raise exception 'identity_already_linked' using errcode='23505'; end if;
   insert into private.buyer_app_links(user_id,telegram_user_id,telegram_username,discord_id,discord_username,discord_avatar,gmail,role,verified_at,created_at,updated_at)
   values(v_request.auth_user_id,v_request.telegram_user_id,v_request.telegram_username,v_request.discord_id,v_request.discord_username,v_request.discord_avatar,lower(v_request.gmail),'buyer',now(),now(),now())
   on conflict(user_id) do update set telegram_user_id=coalesce(excluded.telegram_user_id,private.buyer_app_links.telegram_user_id),telegram_username=coalesce(excluded.telegram_username,private.buyer_app_links.telegram_username),discord_id=coalesce(excluded.discord_id,private.buyer_app_links.discord_id),discord_username=coalesce(excluded.discord_username,private.buyer_app_links.discord_username),discord_avatar=coalesce(excluded.discord_avatar,private.buyer_app_links.discord_avatar),gmail=coalesce(excluded.gmail,private.buyer_app_links.gmail),role='buyer',verified_at=now(),updated_at=now();
   v_linked:=found;
  end if;
 end if;
 update private.buyer_access_requests set status=p_decision,decided_at=now(),decided_by=auth.uid(),updated_at=now() where id=p_request_id;
 return jsonb_build_object('ok',true,'request_id',p_request_id,'status',p_decision,'telegram_user_id',v_request.telegram_user_id,'discord_id',v_request.discord_id,'linked',v_linked);
end; $$;
revoke all on function public.buyer_owner_decide_access_request(uuid,text) from public,anon;
grant execute on function public.buyer_owner_decide_access_request(uuid,text) to authenticated;