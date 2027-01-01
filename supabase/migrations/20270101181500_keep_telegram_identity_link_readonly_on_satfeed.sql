-- Keep Telegram/Discord account linking read-only against protected satfeed_* tables.
-- Gmail is stored on the private buyer_app_links row only; no satfeed_* UPDATE.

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
  v_has_buyer boolean:=false;
  v_auth_email text;
  v_email_confirmed boolean:=false;
  v_db_gmail text;
  v_effective_gmail text;
  v_role text:='buyer';
  v_current_telegram bigint;
  v_current_gmail text;
  v_target_exists boolean:=false;
  v_other_user uuid;
  v_other_gmail text;
  v_other_verified timestamptz;
  v_username text;
begin
  if p_user_id is null or p_telegram_user_id is null then
    return jsonb_build_object('ok',false,'status','invalid_identity');
  end if;
  v_username:=nullif(regexp_replace(coalesce(p_telegram_username,''),'^@',''),'');

  select u.email,(u.email_confirmed_at is not null)
    into v_auth_email,v_email_confirmed
  from auth.users u where u.id=p_user_id;

  select b.status,b.gmail into v_status,v_db_gmail
  from public.satfeed_buyers b where b.telegram_user_id=p_telegram_user_id;
  v_has_buyer:=found;

  if p_telegram_user_id=5504884168 then
    v_role:='owner';
    v_effective_gmail:='bray.ubaud@gmail.com';
    if v_email_confirmed and lower(coalesce(v_auth_email,''))<>v_effective_gmail then
      return jsonb_build_object('ok',false,'status','owner_email_mismatch');
    end if;
  else
    if not v_has_buyer then
      perform public.buyer_upsert_access_request_internal(p_telegram_user_id,null,p_telegram_username,null,p_user_id);
      return jsonb_build_object('ok',false,'status','not_registered','role','buyer');
    end if;
    if v_status='pending' then
      perform public.buyer_upsert_access_request_internal(p_telegram_user_id,null,p_telegram_username,v_db_gmail,p_user_id);
      return jsonb_build_object('ok',false,'status','pending','role','buyer');
    end if;
    if v_status='banned' then return jsonb_build_object('ok',false,'status','banned','role','buyer'); end if;
    if v_status<>'approved' then return jsonb_build_object('ok',false,'status','not_approved','role','buyer'); end if;
    if nullif(trim(v_db_gmail),'') is not null then
      v_effective_gmail:=lower(trim(v_db_gmail));
      if v_email_confirmed and lower(coalesce(v_auth_email,''))<>v_effective_gmail then
        return jsonb_build_object('ok',false,'status','approved_gmail_mismatch');
      end if;
    elsif v_email_confirmed and v_auth_email is not null
       and lower(v_auth_email)~'^[a-z0-9._%+-]+@gmail\.com$' then
      -- Do not backfill the protected public.satfeed_buyers table.
      v_effective_gmail:=lower(v_auth_email);
    else
      return jsonb_build_object('ok',false,'status','confirmed_gmail_required');
    end if;
  end if;

  select l.telegram_user_id,l.gmail into v_current_telegram,v_current_gmail
  from private.buyer_app_links l where l.user_id=p_user_id for update;
  v_target_exists:=found;
  if v_target_exists and v_current_telegram is not null
     and v_current_telegram<>p_telegram_user_id then
    return jsonb_build_object('ok',false,'status','account_already_linked');
  end if;
  if v_target_exists and v_current_gmail is not null
     and lower(v_current_gmail)<>v_effective_gmail then
    return jsonb_build_object('ok',false,'status','account_already_linked');
  end if;

  select l.user_id,l.gmail,l.verified_at
    into v_other_user,v_other_gmail,v_other_verified
  from private.buyer_app_links l
  where l.telegram_user_id=p_telegram_user_id and l.user_id<>p_user_id
  for update;

  if found then
    if v_other_verified is null or lower(coalesce(v_other_gmail,''))<>v_effective_gmail then
      return jsonb_build_object('ok',false,'status','telegram_already_linked');
    end if;
    if v_target_exists then
      update private.buyer_app_links set telegram_user_id=null
      where user_id=v_other_user;
      update private.buyer_app_links set
        telegram_user_id=p_telegram_user_id,
        telegram_username=v_username,
        gmail=v_effective_gmail,
        role=v_role,
        verified_at=now(),
        updated_at=now()
      where user_id=p_user_id;
    else
      update private.buyer_app_links set
        user_id=p_user_id,
        telegram_username=v_username,
        gmail=v_effective_gmail,
        role=v_role,
        verified_at=now(),
        updated_at=now()
      where user_id=v_other_user;
    end if;
  elsif v_target_exists then
    update private.buyer_app_links set
      telegram_user_id=p_telegram_user_id,
      telegram_username=v_username,
      gmail=v_effective_gmail,
      role=v_role,
      verified_at=now(),
      updated_at=now()
    where user_id=p_user_id;
  else
    insert into private.buyer_app_links(
      user_id,telegram_user_id,telegram_username,gmail,role,verified_at,updated_at
    ) values(
      p_user_id,p_telegram_user_id,v_username,v_effective_gmail,v_role,now(),now()
    );
  end if;

  return jsonb_build_object('ok',true,'status','linked','role',v_role);
exception
  when unique_violation then
    return jsonb_build_object('ok',false,'status','identity_already_linked');
end;
$$;
