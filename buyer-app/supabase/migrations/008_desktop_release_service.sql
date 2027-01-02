-- Service-role-only publisher for native Windows and macOS desktop installers.
-- It writes only the isolated Buyer-App package inventory; no satfeed_* tables are changed.
create or replace function public.buyer_service_publish_desktop_package(
 p_platform text,
 p_title text,
 p_version text,
 p_version_code integer,
 p_release_notes text,
 p_file_name text,
 p_storage_path text,
 p_file_size_bytes bigint
) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare v_id uuid;
begin
 if current_setting('request.jwt.claim.role',true) is distinct from 'service_role' then
  raise exception 'service_role_required' using errcode='42501';
 end if;
 if p_platform not in ('Windows','macOS')
  or nullif(trim(p_title),'') is null
  or nullif(trim(p_version),'') is null
  or p_version_code is null or p_version_code<=0
  or nullif(trim(p_file_name),'') is null
  or p_file_size_bytes is null or p_file_size_bytes<=0 or p_file_size_bytes>=52428800
  or (p_platform='Windows' and lower(p_file_name) not like '%.exe' and lower(p_file_name) not like '%.msi')
  or (p_platform='macOS' and lower(p_file_name) not like '%.dmg')
  or p_storage_path not like 'applications/'||p_platform||'/%'
 then raise exception 'invalid_desktop_package_metadata'; end if;
 if exists(select 1 from private.buyer_app_packages p
  where p.platform=p_platform and p.title=trim(p_title)
   and p.status='published' and p.version_code>=p_version_code) then
  raise exception 'version_code_must_increase';
 end if;
 insert into private.buyer_app_packages(
  platform,title,version,version_code,minimum_version_code,release_notes,
  file_name,storage_path,status,file_size_bytes
 ) values(
  p_platform,trim(p_title),trim(p_version),p_version_code,1,coalesce(p_release_notes,''),
  trim(p_file_name),trim(p_storage_path),'published',p_file_size_bytes
 ) on conflict(platform,title) do update set
  version=excluded.version,version_code=excluded.version_code,minimum_version_code=1,
  release_notes=excluded.release_notes,file_name=excluded.file_name,storage_path=excluded.storage_path,
  status='published',file_size_bytes=excluded.file_size_bytes,updated_at=now()
 returning id into v_id;
 return v_id;
end;
$$;
revoke all on function public.buyer_service_publish_desktop_package(text,text,text,integer,text,text,text,bigint) from public,anon,authenticated;
grant execute on function public.buyer_service_publish_desktop_package(text,text,text,integer,text,text,text,bigint) to service_role;
