-- Keep the owner profile anchored to the canonical buyer_app_links identity.
DO $migration$
DECLARE
  v_definition text;
  v_old text := $old$
   select u.id into v_owner_uid from auth.users u
   where lower(u.email)='bray.ubaud@gmail.com' and u.email_confirmed_at is not null
     and u.raw_app_meta_data->>'role'='owner' and u.raw_app_meta_data->>'discord_id'='776135138311929896'
   order by u.created_at limit 1;
   v_owner_uid:=coalesce(v_owner_uid,v_uid);
$old$;
  v_new text := $new$
   select l.user_id into v_owner_uid from private.buyer_app_links l
   where l.role='owner'
     and (l.telegram_user_id=5504884168 or l.discord_id='776135138311929896' or lower(l.gmail)='bray.ubaud@gmail.com')
   order by l.updated_at desc limit 1;
   v_owner_uid:=coalesce(v_owner_uid,v_uid);
$new$;
BEGIN
  SELECT pg_get_functiondef('public.esp_profile_resolve_identity()'::regprocedure) INTO v_definition;
  IF position(v_old IN v_definition)=0 THEN
    RAISE EXCEPTION 'Expected owner identity resolver block was not found; migration stopped without changing the function.';
  END IF;
  EXECUTE replace(v_definition,v_old,v_new);
END
$migration$;
