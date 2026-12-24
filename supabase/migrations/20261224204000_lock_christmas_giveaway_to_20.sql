-- Keep the Christmas giveaway draw locked to the exact 20 confirmed participants.
-- The draw row lock and scheduled_at guard ensure no draw can happen before
-- 25 Dec 2026 00:00 Europe/Paris (23:00 UTC on 24 Dec 2026).
create or replace function private.draw_scheduled_giveaway()
returns void
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  draw_row public.site_giveaway_draws%rowtype;
  picked public.site_giveaway_entries%rowtype;
  participant_count integer;
begin
  select *
    into draw_row
  from public.site_giveaway_draws
  where id = 'giveaway-2026-12-25'
  for update;

  if not found or draw_row.winner_name is not null or now() < draw_row.scheduled_at then
    return;
  end if;

  select count(*)
    into participant_count
  from public.site_giveaway_entries
  where nullif(trim(name), '') is not null;

  if participant_count <> 20 then
    return;
  end if;

  select *
    into picked
  from public.site_giveaway_entries
  where nullif(trim(name), '') is not null
  order by random()
  limit 1;

  if not found then
    return;
  end if;

  update public.site_giveaway_draws
  set winner_entry_id = picked.id,
      winner_name = trim(picked.name),
      drawn_at = now()
  where id = draw_row.id
    and winner_name is null;
end;
$function$;

-- Tighten the existing scheduled worker to one-second checks. The function's
-- scheduled_at guard remains authoritative and makes every pre-midnight run a no-op.
do $migration$
declare
  existing_job_id bigint;
begin
  select jobid into existing_job_id
  from cron.job
  where command ilike '%private.draw_scheduled_giveaway%'
  order by jobid
  limit 1;

  if existing_job_id is not null then
    perform cron.alter_job(existing_job_id, schedule := '1 second');
  end if;
end;
$migration$;
