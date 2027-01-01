create or replace function public.esp_get_my_blocked_members()
returns table(user_id uuid,nickname text,avatar_path text,created_at timestamptz)
language plpgsql security definer set search_path = ''
as $$
declare v_uid uuid := auth.uid();
begin
 if v_uid is null or not private.esp_current_user_approved() then
  raise exception 'approved_member_required' using errcode='42501';
 end if;
 return query select p.user_id,p.nickname,p.avatar_path,b.created_at
 from public.esp_member_blocks b join public.esp_profiles p on p.user_id=b.blocked_id
 where b.blocker_id=v_uid order by b.created_at desc;
end;
$$;
revoke all on function public.esp_get_my_blocked_members() from public,anon;
grant execute on function public.esp_get_my_blocked_members() to authenticated;
