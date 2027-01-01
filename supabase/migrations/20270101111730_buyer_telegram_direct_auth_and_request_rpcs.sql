create or replace function public.buyer_upsert_access_request_internal(p_telegram_user_id bigint,p_telegram_first_name text,p_telegram_username text,p_gmail text default null)
returns jsonb language sql security definer set search_path='' as $$
  select private.buyer_upsert_access_request_internal(p_telegram_user_id,p_telegram_first_name,p_telegram_username,p_gmail);
$$;
revoke all on function public.buyer_upsert_access_request_internal(bigint,text,text,text) from public,anon,authenticated;
grant execute on function public.buyer_upsert_access_request_internal(bigint,text,text,text) to service_role;

create or replace function public.buyer_link_telegram_internal(p_user_id uuid,p_telegram_user_id bigint,p_telegram_username text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_status text; v_has_buyer boolean:=false; v_existing bigint; v_other_user uuid; v_auth_email text; v_email_confirmed boolean:=false; v_db_gmail text; v_effective_gmail text; v_role text:='buyer';
begin
  if p_user_id is null or p_telegram_user_id is null then return jsonb_build_object('ok',false,'status','invalid_identity'); end if;
  select u.email,(u.email_confirmed_at is not null) into v_auth_email,v_email_confirmed from auth.users u where u.id=p_user_id;
  select b.status,b.gmail into v_status,v_db_gmail from public.satfeed_buyers b where b.telegram_user_id=p_telegram_user_id; v_has_buyer:=found;
  if p_telegram_user_id=5504884168 then
    v_role:='owner'; v_effective_gmail:='bray.ubaud@gmail.com';
    if v_email_confirmed and lower(coalesce(v_auth_email,''))<>v_effective_gmail then return jsonb_build_object('ok',false,'status','owner_email_mismatch'); end if;
  else
    if not v_has_buyer then
      perform public.buyer_upsert_access_request_internal(p_telegram_user_id,null,p_telegram_username,null);
      return jsonb_build_object('ok',false,'status','not_registered','role','buyer');
    end if;
    if v_status='pending' then
      perform public.buyer_upsert_access_request_internal(p_telegram_user_id,null,p_telegram_username,v_db_gmail);
      return jsonb_build_object('ok',false,'status','pending','role','buyer');
    end if;
    if v_status='banned' then return jsonb_build_object('ok',false,'status','banned','role','buyer'); end if;
    if v_status<>'approved' then return jsonb_build_object('ok',false,'status','not_approved','role','buyer'); end if;
    if nullif(trim(v_db_gmail),'') is not null then
      v_effective_gmail:=lower(trim(v_db_gmail));
      if v_email_confirmed and lower(coalesce(v_auth_email,''))<>v_effective_gmail then return jsonb_build_object('ok',false,'status','approved_gmail_mismatch'); end if;
    elsif v_email_confirmed and v_auth_email is not null and lower(v_auth_email)~'^[a-z0-9._%+-]+@gmail\.com$' then
      v_effective_gmail:=lower(v_auth_email);
      update public.satfeed_buyers set gmail=v_effective_gmail,updated_at=now() where telegram_user_id=p_telegram_user_id;
    else return jsonb_build_object('ok',false,'status','confirmed_gmail_required'); end if;
  end if;
  select l.telegram_user_id into v_existing from private.buyer_app_links l where l.user_id=p_user_id for update;
  if found and v_existing<>p_telegram_user_id then return jsonb_build_object('ok',false,'status','account_already_linked'); end if;
  select l.user_id into v_other_user from private.buyer_app_links l where l.telegram_user_id=p_telegram_user_id and l.user_id<>p_user_id;
  if found then return jsonb_build_object('ok',false,'status','telegram_already_linked'); end if;
  insert into private.buyer_app_links(user_id,telegram_user_id,telegram_username,gmail,role,verified_at,updated_at)
  values(p_user_id,p_telegram_user_id,nullif(regexp_replace(coalesce(p_telegram_username,''),'^@',''),''),v_effective_gmail,v_role,now(),now())
  on conflict(user_id) do update set telegram_username=excluded.telegram_username,gmail=excluded.gmail,role=excluded.role,verified_at=excluded.verified_at,updated_at=now();
  return jsonb_build_object('ok',true,'status','linked','role',v_role);
end; $$;

create or replace function public.buyer_get_my_access_state()
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  v_user_id uuid:=auth.uid(); v_status text; v_username text; v_role text:='buyer'; v_gmail text; v_auth_email text;
  v_email_confirmed boolean:=false; v_gmail_approved boolean:=false; v_used integer:=0; v_temp_bonus integer:=0;
  v_permanent_bonus integer:=0; v_limit integer:=3; v_date date:=(now() at time zone 'Europe/Paris')::date;
begin
  if v_user_id is null then raise exception 'authentication_required' using errcode='28000'; end if;
  select b.status,coalesce(l.telegram_username,b.telegram_username),l.role,l.gmail,au.email,(au.email_confirmed_at is not null),
         coalesce(b.permanent_bonus_requests,0),coalesce(u.access_count,0),coalesce(u.bonus_requests,0)
    into v_status,v_username,v_role,v_gmail,v_auth_email,v_email_confirmed,v_permanent_bonus,v_used,v_temp_bonus
  from private.buyer_app_links l join auth.users au on au.id=l.user_id
  left join public.satfeed_buyers b on b.telegram_user_id=l.telegram_user_id
  left join public.satfeed_daily_usage u on u.telegram_user_id=l.telegram_user_id and u.usage_date=v_date
  where l.user_id=v_user_id and l.verified_at is not null;
  if not found then return jsonb_build_object('role','buyer','is_owner',false,'unlimited',false,'linked',false,'verified',false,'approved',false,'gmail_approved',false,'status','unlinked','used',0,'limit',0,'remaining',0,'usage_date',v_date); end if;
  v_role:=coalesce(v_role,'buyer');
  v_gmail_approved:=v_role='owner'
    or (v_status='approved' and v_gmail is not null and lower(v_gmail)=lower(coalesce((select b.gmail from public.satfeed_buyers b join private.buyer_app_links l2 on l2.telegram_user_id=b.telegram_user_id where l2.user_id=v_user_id),'')))
    or (v_email_confirmed and v_auth_email is not null and v_gmail is not null and lower(v_auth_email)=lower(v_gmail) and lower(v_auth_email)~'^[a-z0-9._%+-]+@gmail\.com$');
  v_limit:=3+v_permanent_bonus+v_temp_bonus;
  return jsonb_build_object('role',v_role,'is_owner',v_role='owner','unlimited',v_role='owner','linked',true,'verified',true,
    'approved',v_role='owner' or v_status='approved','gmail_approved',v_gmail_approved,
    'status',coalesce(v_status,case when v_role='owner' then 'owner' else 'unlinked' end),'telegram_username',v_username,
    'used',case when v_role='owner' then null else v_used end,'limit',case when v_role='owner' then null else v_limit end,
    'remaining',case when v_role='owner' then null else greatest(0,v_limit-v_used) end,'usage_date',v_date);
end; $$;

create or replace function public.buyer_sync_verified_gmail()
returns boolean language plpgsql security definer set search_path='' as $$
declare v_email text; v_confirmed boolean:=false; v_role text; v_link_gmail text; v_telegram_id bigint; v_buyer_status text; v_buyer_gmail text;
begin
  if auth.uid() is null then raise exception 'authentication_required' using errcode='28000'; end if;
  select u.email,(u.email_confirmed_at is not null) into v_email,v_confirmed from auth.users u where u.id=auth.uid();
  select l.role,l.gmail,l.telegram_user_id into v_role,v_link_gmail,v_telegram_id from private.buyer_app_links l where l.user_id=auth.uid() and l.verified_at is not null;
  if not found then return false; end if;
  if v_role='owner' and v_telegram_id=5504884168 and lower(coalesce(v_link_gmail,''))='bray.ubaud@gmail.com' then return true; end if;
  select b.status,b.gmail into v_buyer_status,v_buyer_gmail from public.satfeed_buyers b where b.telegram_user_id=v_telegram_id;
  if v_buyer_status='approved' and v_link_gmail is not null and lower(v_link_gmail)=lower(coalesce(v_buyer_gmail,'')) then return true; end if;
  if not coalesce(v_confirmed,false) or v_email is null or lower(v_email)!~'^[a-z0-9._%+-]+@gmail\.com$' then return false; end if;
  if v_link_gmail is not null and lower(v_link_gmail)<>lower(v_email) then return false; end if;
  update private.buyer_app_links set gmail=lower(v_email),updated_at=now() where user_id=auth.uid() and verified_at is not null;
  return found;
end; $$;
