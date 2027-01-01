create or replace function public.buyer_get_my_access_request_status()
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_status text; v_gmail text; v_created timestamptz;
begin
  if auth.uid() is null then raise exception 'authentication_required' using errcode='28000'; end if;
  select r.status,r.gmail,r.created_at into v_status,v_gmail,v_created
  from private.buyer_access_requests r where r.auth_user_id=auth.uid()
  order by r.updated_at desc limit 1;
  if not found then return jsonb_build_object('status','not_found'); end if;
  return jsonb_build_object('status',v_status,'gmail_present',nullif(trim(v_gmail),'') is not null,'created_at',v_created);
end; $$;
revoke all on function public.buyer_get_my_access_request_status() from public,anon;
grant execute on function public.buyer_get_my_access_request_status() to authenticated;
