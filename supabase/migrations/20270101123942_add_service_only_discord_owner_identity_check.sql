create or replace function public.buyer_discord_owner_id_internal(p_discord_id text)
returns boolean language sql security definer set search_path='' as $$
 select exists(select 1 from private.buyer_app_owner_discord_ids where discord_id=p_discord_id);
$$;
revoke all on function public.buyer_discord_owner_id_internal(text) from public,anon,authenticated;
grant execute on function public.buyer_discord_owner_id_internal(text) to service_role;