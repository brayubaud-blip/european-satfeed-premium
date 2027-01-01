create or replace function public.buyer_link_telegram_internal(p_user_id uuid,p_telegram_user_id bigint,p_telegram_username text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_status text; v_has_buyer boolean:=false; v_existing bigint; v_other_user uuid; v_auth_email text;
v_email_confirmed boolean:=false; v_db_gmail text; v_effective_gmail text; v_role text:='buyer';
begin
  if p_user_id is null or p_telegram_user_id is null then return jsonb_build_object('ok',false,'status','invalid_identity'); end if;
  select u.email,(u.email_confirmed_at is not null) into v_auth_email,v_email_confirmed from auth.users u where u.id=p_user_id;
  select b.status,b.gmail into v_status,v_db_gmail from public.satfeed_buyers b where b.telegram_user_id=p_telegram_user_id; v_has_buyer:=found;
  if p_telegram_user_id=5504884168 then
    v_role:='owner'; v_effective_gmail:='bray.ubaud@gmail.com';
    if v_email_confirmed and lower(coalesce(v_auth_email,''))<>v_effective_gmail then return jsonb_build_object('ok',false,'status','owner_email_mismatch'); end if;
  else
    if not v_has_buyer then perform public.buyer_upsert_access_request_internal(p_telegram_user_id,null,p_telegram_username,null,p_user_id); return jsonb_build_object('ok',false,'status','not_registered','role','buyer'); end if;
    if v_status='pending' then perform public.buyer_upsert_access_request_internal(p_telegram_user_id,null,p_telegram_username,v_db_gmail,p_user_id); return jsonb_build_object('ok',false,'status','pending','role','buyer'); end if;
    if v_status='banned' then return jsonb_build_object('ok',false,'status','banned','role','buyer'); end if;
    if v_status<>'approved' then return jsonb_build_object('ok',false,'status','not_approved','role','buyer'); end if;
    if nullif(trim(v_db_gmail),'') is not null then
      v_effective_gmail:=lower(trim(v_db_gmail));
      if v_email_confirmed and lower(coalesce(v_auth_email,''))<>v_effective_gmail then return jsonb_build_object('ok',false,'status','approved_gmail_mismatch'); end if;
    elsif v_email_confirmed and v_auth_email is not null and lower(v_auth_email)~'^[a-z0-9._%+-]+@gmail\.com$' then
      v_effective_gmail:=lower(v_auth_email); update public.satfeed_buyers set gmail=v_effective_gmail,updated_at=now() where telegram_user_id=p_telegram_user_id;
    else return jsonb_build_object('ok',false,'status','confirmed_gmail_required'); end if;
  end if;
  select l.telegram_user_id into v_existing from private.buyer_app_links l where l.user_id=p_user_id for update;
  if found and v_existing<>p_telegram_user_id then return jsonb_build_object('ok',false,'status','account_already_linked'); end if;
  select l.user_id into v_other_user from private.buyer_app_links l where l.telegram_user_id=p_telegram_user_id and l.user_id<>p_user_id for update;
  if found then
    update private.buyer_app_links set user_id=p_user_id,telegram_username=nullif(regexp_replace(coalesce(p_telegram_username,''),'^@',''),''),
      gmail=v_effective_gmail,role=v_role,verified_at=now(),updated_at=now() where telegram_user_id=p_telegram_user_id;
  else
    insert into private.buyer_app_links(user_id,telegram_user_id,telegram_username,gmail,role,verified_at,updated_at)
    values(p_user_id,p_telegram_user_id,nullif(regexp_replace(coalesce(p_telegram_username,''),'^@',''),''),v_effective_gmail,v_role,now(),now());
  end if;
  return jsonb_build_object('ok',true,'status','linked','role',v_role);
end; $$;
