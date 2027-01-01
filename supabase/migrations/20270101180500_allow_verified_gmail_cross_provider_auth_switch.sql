-- Allow sequential Telegram <-> Discord login to transfer one buyer_app_links
-- row between auth.users IDs only when the verified Gmail is the same.
-- Existing profile data remains merged by esp_profile_resolve_identity().

create or replace function public.buyer_link_discord_internal(
  p_user_id uuid,
  p_discord_id text,
  p_discord_username text,
  p_discord_avatar text,
  p_gmail text,
  p_role text,
  p_telegram_user_id bigint default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_auth_email text;
  v_existing_user uuid;
  v_existing_gmail text;
  v_existing_verified timestamptz;
  v_current_telegram bigint;
  v_current_discord text;
  v_current_gmail text;
begin
  if p_user_id is null or p_discord_id is null
     or p_discord_id !~ '^[0-9]{15,22}$'
     or p_role not in ('owner','buyer') then
    return jsonb_build_object('ok',false,'status','invalid_identity');
  end if;

  select lower(u.email) into v_auth_email
  from auth.users u
  where u.id=p_user_id and u.email_confirmed_at is not null;
  if v_auth_email is null or v_auth_email<>lower(trim(coalesce(p_gmail,''))) then
    return jsonb_build_object('ok',false,'status','confirmed_gmail_required');
  end if;
  if p_role='owner' and (
      p_discord_id<>'776135138311929896'
      or v_auth_email<>'bray.ubaud@gmail.com'
  ) then
    return jsonb_build_object('ok',false,'status','invalid_owner_identity');
  end if;

  select l.telegram_user_id,l.discord_id,l.gmail
    into v_current_telegram,v_current_discord,v_current_gmail
  from private.buyer_app_links l
  where l.user_id=p_user_id
  for update;

  if found and v_current_telegram is not null
     and p_telegram_user_id is not null
     and v_current_telegram<>p_telegram_user_id then
    return jsonb_build_object('ok',false,'status','account_already_linked');
  end if;
  if found and v_current_discord is not null and v_current_discord<>p_discord_id then
    return jsonb_build_object('ok',false,'status','discord_account_already_linked');
  end if;
  if found and v_current_gmail is not null
     and lower(v_current_gmail)<>v_auth_email then
    return jsonb_build_object('ok',false,'status','account_already_linked');
  end if;

  select l.user_id,l.gmail,l.verified_at
    into v_existing_user,v_existing_gmail,v_existing_verified
  from private.buyer_app_links l
  where l.discord_id=p_discord_id
  for update;

  if found and v_existing_user<>p_user_id then
    if v_existing_verified is null or lower(coalesce(v_existing_gmail,''))<>v_auth_email then
      return jsonb_build_object('ok',false,'status','discord_already_linked');
    end if;
    -- Free the unique Discord ID; the insert/update below fires the Gmail
    -- merge trigger, which transfers the other provider ID into this row.
    update private.buyer_app_links set discord_id=null
    where user_id=v_existing_user;
  end if;

  insert into private.buyer_app_links(
    user_id,telegram_user_id,discord_id,discord_username,discord_avatar,
    gmail,role,verified_at,created_at,updated_at
  )
  values(
    p_user_id,p_telegram_user_id,p_discord_id,p_discord_username,p_discord_avatar,
    v_auth_email,p_role,now(),now(),now()
  )
  on conflict(user_id) do update set
    telegram_user_id=coalesce(excluded.telegram_user_id,private.buyer_app_links.telegram_user_id),
    discord_id=excluded.discord_id,
    discord_username=coalesce(nullif(excluded.discord_username,''),private.buyer_app_links.discord_username),
    discord_avatar=coalesce(nullif(excluded.discord_avatar,''),private.buyer_app_links.discord_avatar),
    gmail=excluded.gmail,
    role=case when private.buyer_app_links.role='owner' or excluded.role='owner' then 'owner' else 'buyer' end,
    verified_at=now(),
    updated_at=now();

  return jsonb_build_object('ok',true,'role',p_role,'status','linked');
exception
  when unique_violation then
    return jsonb_build_object('ok',false,'status','identity_already_linked');
end;
$$;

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
      v_effective_gmail:=lower(v_auth_email);
      update public.satfeed_buyers set gmail=v_effective_gmail,updated_at=now()
      where telegram_user_id=p_telegram_user_id;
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
