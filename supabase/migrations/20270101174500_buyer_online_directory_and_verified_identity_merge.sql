-- Online buyers directory and cross-provider identity consolidation.
-- Does not modify satfeed_* tables, public.catalogue, covers, or bot functions.

create or replace function public.esp_get_online_buyers()
returns table (user_id uuid,nickname text,avatar_path text,presence_activity text,last_seen_at timestamptz)
language plpgsql stable security definer set search_path = ''
as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null or not private.esp_current_user_approved() then
    raise exception 'approved_member_required' using errcode = '42501';
  end if;
  return query
  select p.user_id,coalesce(nullif(p.nickname,''),'Member'),p.avatar_path,
    case when p.last_seen_at > now()-interval '2 minutes'
      and p.presence_activity in ('typing','sending_file')
      then p.presence_activity else 'idle' end,
    p.last_seen_at
  from public.esp_profiles p
  where p.last_seen_at > now()-interval '5 minutes'
    and private.esp_member_is_approved(p.user_id)
  order by (p.user_id=v_uid) desc,p.nickname asc;
end;
$$;
revoke all on function public.esp_get_online_buyers() from public,anon;
grant execute on function public.esp_get_online_buyers() to authenticated;

create or replace function private.buyer_merge_same_verified_gmail_links()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  v_auth_email text;
  v_source private.buyer_app_links%rowtype;
  v_is_owner_identity boolean;
begin
  -- Updates performed by this trigger must not recursively re-enter it.
  if pg_trigger_depth() > 1 then return new; end if;
  if new.gmail is null or new.verified_at is null then return new; end if;
  perform pg_advisory_xact_lock(hashtextextended(lower(trim(new.gmail)),0));
  select lower(u.email) into v_auth_email from auth.users u
    where u.id=new.user_id and u.email_confirmed_at is not null;
  v_is_owner_identity := new.role='owner'
    and lower(trim(new.gmail))='bray.ubaud@gmail.com'
    and (new.telegram_user_id=5504884168 or new.discord_id='776135138311929896');
  if coalesce(v_auth_email,'')<>lower(trim(new.gmail)) and not v_is_owner_identity then
    return new;
  end if;

  for v_source in
    select l.* from private.buyer_app_links l
    where l.user_id<>new.user_id and l.verified_at is not null
      and lower(trim(l.gmail))=lower(trim(new.gmail))
    order by l.created_at for update
  loop
    if (new.telegram_user_id is not null and v_source.telegram_user_id is not null
        and new.telegram_user_id<>v_source.telegram_user_id)
       or (new.discord_id is not null and v_source.discord_id is not null
        and new.discord_id<>v_source.discord_id) then
      raise exception 'identity_conflict_same_verified_gmail' using errcode='23505';
    end if;

    update private.buyer_app_links set telegram_user_id=null,discord_id=null
      where user_id=v_source.user_id;
    update private.buyer_app_links target
      set telegram_user_id=coalesce(target.telegram_user_id,v_source.telegram_user_id),
          telegram_username=coalesce(nullif(target.telegram_username,''),v_source.telegram_username),
          discord_id=coalesce(target.discord_id,v_source.discord_id),
          discord_username=coalesce(nullif(target.discord_username,''),v_source.discord_username),
          discord_avatar=coalesce(nullif(target.discord_avatar,''),v_source.discord_avatar),
          gmail=lower(trim(new.gmail)),
          role=case when target.role='owner' or v_source.role='owner' then 'owner' else 'buyer' end,
          verified_at=coalesce(target.verified_at,v_source.verified_at),
          created_at=least(target.created_at,v_source.created_at),
          updated_at=now()
      where target.user_id=new.user_id;
    delete from private.buyer_app_links where user_id=v_source.user_id;
  end loop;
  return new;
end;
$$;
revoke all on function private.buyer_merge_same_verified_gmail_links() from public,anon,authenticated;

drop trigger if exists buyer_app_links_merge_verified_gmail on private.buyer_app_links;
create trigger buyer_app_links_merge_verified_gmail
after insert or update of gmail,verified_at on private.buyer_app_links
for each row execute function private.buyer_merge_same_verified_gmail_links();

-- Trigger backfill also consolidates the Owner's two existing verified provider links.
update private.buyer_app_links set verified_at=verified_at
where gmail is not null and verified_at is not null;
