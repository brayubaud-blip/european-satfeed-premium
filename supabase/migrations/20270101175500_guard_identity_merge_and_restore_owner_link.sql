-- Guard the identity merge trigger against re-entry and restore the canonical Owner link.
-- The prior backfill was stopped; this migration intentionally performs no bulk link rewrite.

create or replace function private.buyer_merge_same_verified_gmail_links()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  v_auth_email text;
  v_source private.buyer_app_links%rowtype;
  v_is_owner_identity boolean;
  v_previous_guard text := coalesce(current_setting('app.buyer_merge_active', true), 'off');
begin
  if v_previous_guard = 'on' then return new; end if;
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

  perform set_config('app.buyer_merge_active','on',true);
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
  perform set_config('app.buyer_merge_active',v_previous_guard,true);
  return new;
end;
$$;

revoke all on function private.buyer_merge_same_verified_gmail_links() from public,anon,authenticated;

-- Rebuild the single canonical Owner app link from the two verified identities
-- already established in auth metadata and the approved Telegram buyer record.
insert into private.buyer_app_links(
  user_id,telegram_user_id,telegram_username,discord_id,gmail,role,verified_at,created_at,updated_at
)
select
  u.id,5504884168,'Njr_edit_10','776135138311929896',
  'bray.ubaud@gmail.com','owner',now(),now(),now()
from auth.users u
where lower(u.email)='bray.ubaud@gmail.com'
  and u.email_confirmed_at is not null
  and u.raw_app_meta_data->>'role'='owner'
  and u.raw_app_meta_data->>'discord_id'='776135138311929896'
order by u.created_at
limit 1
on conflict(user_id) do update set
  telegram_user_id=coalesce(private.buyer_app_links.telegram_user_id,excluded.telegram_user_id),
  telegram_username=coalesce(private.buyer_app_links.telegram_username,excluded.telegram_username),
  discord_id=coalesce(private.buyer_app_links.discord_id,excluded.discord_id),
  gmail=excluded.gmail,role='owner',verified_at=now(),updated_at=now();
