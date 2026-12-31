-- Buyer-App catalogue and community layer.
-- Apply only after review in the Buyer-App Supabase project.

create schema if not exists private;

create table if not exists private.buyer_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists private.buyer_contents (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references private.buyer_categories(id) on delete restrict,
  cover_url text,
  title text not null,
  player text,
  match_competition text,
  content_type text not null check (content_type in ('comp','folder')),
  private_link text not null,
  position integer not null default 0,
  published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists private.buyer_channels (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  description text,
  visibility text not null default 'public' check (visibility in ('public','private')),
  read_only boolean not null default false,
  is_announcement boolean not null default false,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists private.buyer_messages (
  id uuid primary key default gen_random_uuid(),
  channel_id uuid not null references private.buyer_channels(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete restrict,
  body text not null check (char_length(body) between 1 and 4000),
  created_at timestamptz not null default now(),
  edited_at timestamptz
);

create index if not exists buyer_contents_category_position_idx
  on private.buyer_contents(category_id, position, created_at desc);
create index if not exists buyer_messages_channel_created_idx
  on private.buyer_messages(channel_id, created_at desc);

alter table private.buyer_categories enable row level security;
alter table private.buyer_contents enable row level security;
alter table private.buyer_channels enable row level security;
alter table private.buyer_messages enable row level security;

revoke all on private.buyer_categories, private.buyer_contents,
  private.buyer_channels, private.buyer_messages from public, anon, authenticated;

insert into private.buyer_categories(name,slug,position) values
 ('Nations','nations',0),('France','france',1),('Spain','spain',2),
 ('Germany','germany',3),('England','england',4),('Italy','italy',5),('Other','other',6)
on conflict (slug) do nothing;

insert into private.buyer_channels(name,slug,description,visibility,read_only,is_announcement,position) values
 ('Announcements','announcements','Official Owner announcements','private',true,true,0),
 ('Premium Updates','premium-updates','New content and important updates','private',true,true,1),
 ('General','general','Community discussion','public',false,false,2)
on conflict (slug) do nothing;

create or replace function private.buyer_is_member()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select auth.uid() is not null and exists (
    select 1
    from private.buyer_app_links l
    join auth.users u on u.id = l.user_id
    where l.user_id = auth.uid()
      and l.verified_at is not null
      and u.email_confirmed_at is not null
      and l.gmail is not null
      and lower(l.gmail) = lower(u.email)
      and lower(u.email) ~ '^[a-z0-9._%+-]+@gmail\.com
$$;

create or replace function private.buyer_is_owner()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select private.buyer_is_member() and exists (
    select 1 from private.buyer_app_links l
    where l.user_id = auth.uid() and l.role = 'owner' and l.verified_at is not null
  );
$$;

revoke all on function private.buyer_is_member() from public, anon, authenticated;
revoke all on function private.buyer_is_owner() from public, anon, authenticated;

create or replace function public.buyer_catalog_categories()
returns table(id uuid,name text,slug text,position integer)
language plpgsql security definer set search_path = ''
as $$
begin
  if not private.buyer_is_member() then raise exception 'member_access_required' using errcode='42501'; end if;
  return query select c.id,c.name,c.slug,c.position
    from private.buyer_categories c order by c.position,c.name;
end;
$$;

create or replace function public.buyer_catalog_contents(p_category uuid default null,p_search text default null)
returns table(id uuid,category_id uuid,cover_url text,title text,player text,
  match_competition text,content_type text,position integer)
language plpgsql security definer set search_path = ''
as $$
begin
  if not private.buyer_is_member() then raise exception 'member_access_required' using errcode='42501'; end if;
  return query
    select c.id,c.category_id,c.cover_url,c.title,c.player,c.match_competition,c.content_type,c.position
    from private.buyer_contents c
    where c.published
      and (p_category is null or c.category_id=p_category)
      and (nullif(trim(p_search),'') is null or
        concat_ws(' ',c.title,c.player,c.match_competition) ilike '%'||trim(p_search)||'%')
    order by c.position,c.created_at desc;
end;
$$;

-- Private links are returned only after a fresh server-side membership check.
create or replace function public.buyer_catalog_get_link(p_content_id uuid)
returns text
language plpgsql security definer set search_path = ''
as $$
declare v_link text;
begin
  if not private.buyer_is_member() then raise exception 'member_access_required' using errcode='42501'; end if;
  select c.private_link into v_link from private.buyer_contents c
  where c.id=p_content_id and c.published;
  if v_link is null then raise exception 'content_not_available' using errcode='22023'; end if;
  return v_link;
end;
$$;

create or replace function public.buyer_channels_list()
returns table(id uuid,name text,slug text,description text,visibility text,read_only boolean,is_announcement boolean,position integer)
language plpgsql security definer set search_path = ''
as $$
begin
  if not private.buyer_is_member() then raise exception 'member_access_required' using errcode='42501'; end if;
  return query select c.id,c.name,c.slug,c.description,c.visibility,c.read_only,c.is_announcement,c.position
    from private.buyer_channels c order by c.position,c.name;
end;
$$;

create or replace function public.buyer_channel_messages(p_channel_id uuid)
returns table(id uuid,author_id uuid,author_label text,body text,created_at timestamptz)
language plpgsql security definer set search_path = ''
as $$
begin
  if not private.buyer_is_member() then raise exception 'member_access_required' using errcode='42501'; end if;
  if not exists(select 1 from private.buyer_channels c where c.id=p_channel_id) then
    raise exception 'channel_not_found' using errcode='22023';
  end if;
  return query
    select m.id,m.author_id,
      case when m.author_id=auth.uid() then 'You'
           when exists(select 1 from private.buyer_app_links l where l.user_id=m.author_id and l.role='owner') then 'OWNER'
           else 'MEMBER' end,
      m.body,m.created_at
    from private.buyer_messages m
    where m.channel_id=p_channel_id
    order by m.created_at desc limit 200;
end;
$$;

-- Buyers can write only in public, non-read-only channels. Owner can post in any channel.
create or replace function public.buyer_channel_send_message(p_channel_id uuid,p_body text)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare v_id uuid; v_channel private.buyer_channels%rowtype;
begin
  if not private.buyer_is_member() then raise exception 'member_access_required' using errcode='42501'; end if;
  if nullif(trim(p_body),'') is null or char_length(p_body)>4000 then
    raise exception 'invalid_message' using errcode='22023';
  end if;
  select * into v_channel from private.buyer_channels where id=p_channel_id;
  if not found then raise exception 'channel_not_found' using errcode='22023'; end if;
  if not private.buyer_is_owner() and
     (v_channel.visibility <> 'public' or v_channel.read_only or v_channel.is_announcement) then
    raise exception 'channel_read_only' using errcode='42501';
  end if;
  insert into private.buyer_messages(channel_id,author_id,body)
  values(p_channel_id,auth.uid(),trim(p_body)) returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.buyer_owner_save_category(
  p_id uuid,p_name text,p_slug text,p_position integer
)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare v_id uuid;
begin
  if not private.buyer_is_owner() then raise exception 'owner_access_required' using errcode='42501'; end if;
  if nullif(trim(p_name),'') is null or trim(p_slug) !~ '^[a-z0-9-]{2,60}$' then
    raise exception 'invalid_category' using errcode='22023';
  end if;
  if p_id is null then
    insert into private.buyer_categories(name,slug,position)
    values(trim(p_name),trim(p_slug),coalesce(p_position,0)) returning id into v_id;
  else
    update private.buyer_categories set name=trim(p_name),slug=trim(p_slug),
      position=coalesce(p_position,0),updated_at=now() where id=p_id returning id into v_id;
    if v_id is null then raise exception 'category_not_found' using errcode='22023'; end if;
  end if;
  return v_id;
end;
$$;

create or replace function public.buyer_owner_delete_category(p_id uuid)
returns boolean language plpgsql security definer set search_path = ''
as $$
begin
  if not private.buyer_is_owner() then raise exception 'owner_access_required' using errcode='42501'; end if;
  if exists(select 1 from private.buyer_contents where category_id=p_id) then
    raise exception 'category_not_empty' using errcode='23503';
  end if;
  delete from private.buyer_categories where id=p_id;
  return found;
end;
$$;

create or replace function public.buyer_owner_save_channel(
  p_id uuid,p_name text,p_slug text,p_description text,p_visibility text,
  p_read_only boolean,p_is_announcement boolean,p_position integer
)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_id uuid;
begin
  if not private.buyer_is_owner() then raise exception 'owner_access_required' using errcode='42501'; end if;
  if nullif(trim(p_name),'') is null or trim(p_slug) !~ '^[a-z0-9-]{2,60}$'
     or p_visibility not in ('public','private') then
    raise exception 'invalid_channel' using errcode='22023';
  end if;
  if p_id is null then
    insert into private.buyer_channels(name,slug,description,visibility,read_only,is_announcement,position)
    values(trim(p_name),trim(p_slug),nullif(trim(p_description),''),p_visibility,
      coalesce(p_read_only,false) or p_visibility='private',
      coalesce(p_is_announcement,false),coalesce(p_position,0)) returning id into v_id;
  else
    update private.buyer_channels set name=trim(p_name),slug=trim(p_slug),
      description=nullif(trim(p_description),''),visibility=p_visibility,
      read_only=coalesce(p_read_only,false) or p_visibility='private',
      is_announcement=coalesce(p_is_announcement,false),
      position=coalesce(p_position,0),updated_at=now()
    where id=p_id returning id into v_id;
    if v_id is null then raise exception 'channel_not_found' using errcode='22023'; end if;
  end if;
  return v_id;
end;
$$;

create or replace function public.buyer_owner_delete_channel(p_id uuid)
returns boolean language plpgsql security definer set search_path = ''
as $$
begin
  if not private.buyer_is_owner() then raise exception 'owner_access_required' using errcode='42501'; end if;
  delete from private.buyer_channels where id=p_id;
  return found;
end;
$$;

create or replace function public.buyer_owner_moderate_message(p_message_id uuid)
returns boolean language plpgsql security definer set search_path = ''
as $$
begin
  if not private.buyer_is_owner() then raise exception 'owner_access_required' using errcode='42501'; end if;
  delete from private.buyer_messages where id=p_message_id;
  return found;
end;
$$;

create or replace function public.buyer_owner_save_content(
  p_id uuid,p_category_id uuid,p_cover_url text,p_title text,p_player text,
  p_match_competition text,p_content_type text,p_private_link text,p_position integer,p_published boolean
)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_id uuid;
begin
  if not private.buyer_is_owner() then raise exception 'owner_access_required' using errcode='42501'; end if;
  if nullif(trim(p_title),'') is null or p_content_type not in ('comp','folder')
     or nullif(trim(p_private_link),'') is null
     or not exists(select 1 from private.buyer_categories where id=p_category_id) then
    raise exception 'invalid_content' using errcode='22023';
  end if;
  if p_id is null then
    insert into private.buyer_contents(category_id,cover_url,title,player,match_competition,
      content_type,private_link,position,published)
    values(p_category_id,nullif(trim(p_cover_url),''),trim(p_title),nullif(trim(p_player),''),
      nullif(trim(p_match_competition),''),p_content_type,trim(p_private_link),
      coalesce(p_position,0),coalesce(p_published,true)) returning id into v_id;
  else
    update private.buyer_contents set category_id=p_category_id,cover_url=nullif(trim(p_cover_url),''),
      title=trim(p_title),player=nullif(trim(p_player),''),match_competition=nullif(trim(p_match_competition),''),
      content_type=p_content_type,private_link=trim(p_private_link),position=coalesce(p_position,0),
      published=coalesce(p_published,true),updated_at=now()
    where id=p_id returning id into v_id;
    if v_id is null then raise exception 'content_not_found' using errcode='22023'; end if;
  end if;
  return v_id;
end;
$$;

create or replace function public.buyer_owner_delete_content(p_id uuid)
returns boolean language plpgsql security definer set search_path = ''
as $$
begin
  if not private.buyer_is_owner() then raise exception 'owner_access_required' using errcode='42501'; end if;
  delete from private.buyer_contents where id=p_id;
  return found;
end;
$$;

-- Public RPCs are callable only by authenticated users; every function validates membership/Owner server-side.
revoke all on function public.buyer_catalog_categories() from public,anon;
revoke all on function public.buyer_catalog_contents(uuid,text) from public,anon;
revoke all on function public.buyer_catalog_get_link(uuid) from public,anon;
revoke all on function public.buyer_channels_list() from public,anon;
revoke all on function public.buyer_channel_messages(uuid) from public,anon;
revoke all on function public.buyer_channel_send_message(uuid,text) from public,anon;
revoke all on function public.buyer_owner_save_category(uuid,text,text,integer) from public,anon;
revoke all on function public.buyer_owner_delete_category(uuid) from public,anon;
revoke all on function public.buyer_owner_save_channel(uuid,text,text,text,text,boolean,boolean,integer) from public,anon;
revoke all on function public.buyer_owner_delete_channel(uuid) from public,anon;
revoke all on function public.buyer_owner_moderate_message(uuid) from public,anon;
revoke all on function public.buyer_owner_save_content(uuid,uuid,text,text,text,text,text,text,integer,boolean) from public,anon;
revoke all on function public.buyer_owner_delete_content(uuid) from public,anon;

grant execute on function public.buyer_catalog_categories() to authenticated;
grant execute on function public.buyer_catalog_contents(uuid,text) to authenticated;
grant execute on function public.buyer_catalog_get_link(uuid) to authenticated;
grant execute on function public.buyer_channels_list() to authenticated;
grant execute on function public.buyer_channel_messages(uuid) to authenticated;
grant execute on function public.buyer_channel_send_message(uuid,text) to authenticated;
grant execute on function public.buyer_owner_save_category(uuid,text,text,integer) to authenticated;
grant execute on function public.buyer_owner_delete_category(uuid) to authenticated;
grant execute on function public.buyer_owner_save_channel(uuid,text,text,text,text,boolean,boolean,integer) to authenticated;
grant execute on function public.buyer_owner_delete_channel(uuid) to authenticated;
grant execute on function public.buyer_owner_moderate_message(uuid) to authenticated;
grant execute on function public.buyer_owner_save_content(uuid,uuid,text,text,text,text,text,text,integer,boolean) to authenticated;
grant execute on function public.buyer_owner_delete_content(uuid) to authenticated;

comment on table private.buyer_categories is 'Buyer-App dynamic catalogue categories; isolated from the public website catalogue.';
comment on table private.buyer_contents is 'Buyer-App catalogue records; private_link is never returned by catalogue listing RPC.';
comment on table private.buyer_channels is 'Buyer-App chat channels; private/read-only channels are owner-write only.';
comment on table private.buyer_messages is 'Buyer-App channel messages; direct client table access is revoked.';

      and coalesce((public.buyer_get_my_access_state() ->> 'approved')::boolean,false)
  );
$$;

create or replace function private.buyer_is_owner()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select private.buyer_is_member() and exists (
    select 1 from private.buyer_app_links l
    where l.user_id = auth.uid() and l.role = 'owner' and l.verified_at is not null
  );
$$;

revoke all on function private.buyer_is_member() from public, anon, authenticated;
revoke all on function private.buyer_is_owner() from public, anon, authenticated;

create or replace function public.buyer_catalog_categories()
returns table(id uuid,name text,slug text,position integer)
language plpgsql security definer set search_path = ''
as $$
begin
  if not private.buyer_is_member() then raise exception 'member_access_required' using errcode='42501'; end if;
  return query select c.id,c.name,c.slug,c.position
    from private.buyer_categories c order by c.position,c.name;
end;
$$;

create or replace function public.buyer_catalog_contents(p_category uuid default null,p_search text default null)
returns table(id uuid,category_id uuid,cover_url text,title text,player text,
  match_competition text,content_type text,position integer)
language plpgsql security definer set search_path = ''
as $$
begin
  if not private.buyer_is_member() then raise exception 'member_access_required' using errcode='42501'; end if;
  return query
    select c.id,c.category_id,c.cover_url,c.title,c.player,c.match_competition,c.content_type,c.position
    from private.buyer_contents c
    where c.published
      and (p_category is null or c.category_id=p_category)
      and (nullif(trim(p_search),'') is null or
        concat_ws(' ',c.title,c.player,c.match_competition) ilike '%'||trim(p_search)||'%')
    order by c.position,c.created_at desc;
end;
$$;

-- Private links are returned only after a fresh server-side membership check.
create or replace function public.buyer_catalog_get_link(p_content_id uuid)
returns text
language plpgsql security definer set search_path = ''
as $$
declare v_link text;
begin
  if not private.buyer_is_member() then raise exception 'member_access_required' using errcode='42501'; end if;
  select c.private_link into v_link from private.buyer_contents c
  where c.id=p_content_id and c.published;
  if v_link is null then raise exception 'content_not_available' using errcode='22023'; end if;
  return v_link;
end;
$$;

create or replace function public.buyer_channels_list()
returns table(id uuid,name text,slug text,description text,visibility text,read_only boolean,is_announcement boolean,position integer)
language plpgsql security definer set search_path = ''
as $$
begin
  if not private.buyer_is_member() then raise exception 'member_access_required' using errcode='42501'; end if;
  return query select c.id,c.name,c.slug,c.description,c.visibility,c.read_only,c.is_announcement,c.position
    from private.buyer_channels c order by c.position,c.name;
end;
$$;

create or replace function public.buyer_channel_messages(p_channel_id uuid)
returns table(id uuid,author_id uuid,author_label text,body text,created_at timestamptz)
language plpgsql security definer set search_path = ''
as $$
begin
  if not private.buyer_is_member() then raise exception 'member_access_required' using errcode='42501'; end if;
  if not exists(select 1 from private.buyer_channels c where c.id=p_channel_id) then
    raise exception 'channel_not_found' using errcode='22023';
  end if;
  return query
    select m.id,m.author_id,
      case when m.author_id=auth.uid() then 'You'
           when exists(select 1 from private.buyer_app_links l where l.user_id=m.author_id and l.role='owner') then 'OWNER'
           else 'MEMBER' end,
      m.body,m.created_at
    from private.buyer_messages m
    where m.channel_id=p_channel_id
    order by m.created_at desc limit 200;
end;
$$;

-- Buyers can write only in public, non-read-only channels. Owner can post in any channel.
create or replace function public.buyer_channel_send_message(p_channel_id uuid,p_body text)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare v_id uuid; v_channel private.buyer_channels%rowtype;
begin
  if not private.buyer_is_member() then raise exception 'member_access_required' using errcode='42501'; end if;
  if nullif(trim(p_body),'') is null or char_length(p_body)>4000 then
    raise exception 'invalid_message' using errcode='22023';
  end if;
  select * into v_channel from private.buyer_channels where id=p_channel_id;
  if not found then raise exception 'channel_not_found' using errcode='22023'; end if;
  if not private.buyer_is_owner() and
     (v_channel.visibility <> 'public' or v_channel.read_only or v_channel.is_announcement) then
    raise exception 'channel_read_only' using errcode='42501';
  end if;
  insert into private.buyer_messages(channel_id,author_id,body)
  values(p_channel_id,auth.uid(),trim(p_body)) returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.buyer_owner_save_category(
  p_id uuid,p_name text,p_slug text,p_position integer
)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare v_id uuid;
begin
  if not private.buyer_is_owner() then raise exception 'owner_access_required' using errcode='42501'; end if;
  if nullif(trim(p_name),'') is null or trim(p_slug) !~ '^[a-z0-9-]{2,60}$' then
    raise exception 'invalid_category' using errcode='22023';
  end if;
  if p_id is null then
    insert into private.buyer_categories(name,slug,position)
    values(trim(p_name),trim(p_slug),coalesce(p_position,0)) returning id into v_id;
  else
    update private.buyer_categories set name=trim(p_name),slug=trim(p_slug),
      position=coalesce(p_position,0),updated_at=now() where id=p_id returning id into v_id;
    if v_id is null then raise exception 'category_not_found' using errcode='22023'; end if;
  end if;
  return v_id;
end;
$$;

create or replace function public.buyer_owner_delete_category(p_id uuid)
returns boolean language plpgsql security definer set search_path = ''
as $$
begin
  if not private.buyer_is_owner() then raise exception 'owner_access_required' using errcode='42501'; end if;
  if exists(select 1 from private.buyer_contents where category_id=p_id) then
    raise exception 'category_not_empty' using errcode='23503';
  end if;
  delete from private.buyer_categories where id=p_id;
  return found;
end;
$$;

create or replace function public.buyer_owner_save_channel(
  p_id uuid,p_name text,p_slug text,p_description text,p_visibility text,
  p_read_only boolean,p_is_announcement boolean,p_position integer
)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_id uuid;
begin
  if not private.buyer_is_owner() then raise exception 'owner_access_required' using errcode='42501'; end if;
  if nullif(trim(p_name),'') is null or trim(p_slug) !~ '^[a-z0-9-]{2,60}$'
     or p_visibility not in ('public','private') then
    raise exception 'invalid_channel' using errcode='22023';
  end if;
  if p_id is null then
    insert into private.buyer_channels(name,slug,description,visibility,read_only,is_announcement,position)
    values(trim(p_name),trim(p_slug),nullif(trim(p_description),''),p_visibility,
      coalesce(p_read_only,false) or p_visibility='private',
      coalesce(p_is_announcement,false),coalesce(p_position,0)) returning id into v_id;
  else
    update private.buyer_channels set name=trim(p_name),slug=trim(p_slug),
      description=nullif(trim(p_description),''),visibility=p_visibility,
      read_only=coalesce(p_read_only,false) or p_visibility='private',
      is_announcement=coalesce(p_is_announcement,false),
      position=coalesce(p_position,0),updated_at=now()
    where id=p_id returning id into v_id;
    if v_id is null then raise exception 'channel_not_found' using errcode='22023'; end if;
  end if;
  return v_id;
end;
$$;

create or replace function public.buyer_owner_delete_channel(p_id uuid)
returns boolean language plpgsql security definer set search_path = ''
as $$
begin
  if not private.buyer_is_owner() then raise exception 'owner_access_required' using errcode='42501'; end if;
  delete from private.buyer_channels where id=p_id;
  return found;
end;
$$;

create or replace function public.buyer_owner_moderate_message(p_message_id uuid)
returns boolean language plpgsql security definer set search_path = ''
as $$
begin
  if not private.buyer_is_owner() then raise exception 'owner_access_required' using errcode='42501'; end if;
  delete from private.buyer_messages where id=p_message_id;
  return found;
end;
$$;

create or replace function public.buyer_owner_save_content(
  p_id uuid,p_category_id uuid,p_cover_url text,p_title text,p_player text,
  p_match_competition text,p_content_type text,p_private_link text,p_position integer,p_published boolean
)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_id uuid;
begin
  if not private.buyer_is_owner() then raise exception 'owner_access_required' using errcode='42501'; end if;
  if nullif(trim(p_title),'') is null or p_content_type not in ('comp','folder')
     or nullif(trim(p_private_link),'') is null
     or not exists(select 1 from private.buyer_categories where id=p_category_id) then
    raise exception 'invalid_content' using errcode='22023';
  end if;
  if p_id is null then
    insert into private.buyer_contents(category_id,cover_url,title,player,match_competition,
      content_type,private_link,position,published)
    values(p_category_id,nullif(trim(p_cover_url),''),trim(p_title),nullif(trim(p_player),''),
      nullif(trim(p_match_competition),''),p_content_type,trim(p_private_link),
      coalesce(p_position,0),coalesce(p_published,true)) returning id into v_id;
  else
    update private.buyer_contents set category_id=p_category_id,cover_url=nullif(trim(p_cover_url),''),
      title=trim(p_title),player=nullif(trim(p_player),''),match_competition=nullif(trim(p_match_competition),''),
      content_type=p_content_type,private_link=trim(p_private_link),position=coalesce(p_position,0),
      published=coalesce(p_published,true),updated_at=now()
    where id=p_id returning id into v_id;
    if v_id is null then raise exception 'content_not_found' using errcode='22023'; end if;
  end if;
  return v_id;
end;
$$;

create or replace function public.buyer_owner_delete_content(p_id uuid)
returns boolean language plpgsql security definer set search_path = ''
as $$
begin
  if not private.buyer_is_owner() then raise exception 'owner_access_required' using errcode='42501'; end if;
  delete from private.buyer_contents where id=p_id;
  return found;
end;
$$;

-- Public RPCs are callable only by authenticated users; every function validates membership/Owner server-side.
revoke all on function public.buyer_catalog_categories() from public,anon;
revoke all on function public.buyer_catalog_contents(uuid,text) from public,anon;
revoke all on function public.buyer_catalog_get_link(uuid) from public,anon;
revoke all on function public.buyer_channels_list() from public,anon;
revoke all on function public.buyer_channel_messages(uuid) from public,anon;
revoke all on function public.buyer_channel_send_message(uuid,text) from public,anon;
revoke all on function public.buyer_owner_save_category(uuid,text,text,integer) from public,anon;
revoke all on function public.buyer_owner_delete_category(uuid) from public,anon;
revoke all on function public.buyer_owner_save_channel(uuid,text,text,text,text,boolean,boolean,integer) from public,anon;
revoke all on function public.buyer_owner_delete_channel(uuid) from public,anon;
revoke all on function public.buyer_owner_moderate_message(uuid) from public,anon;
revoke all on function public.buyer_owner_save_content(uuid,uuid,text,text,text,text,text,text,integer,boolean) from public,anon;
revoke all on function public.buyer_owner_delete_content(uuid) from public,anon;

grant execute on function public.buyer_catalog_categories() to authenticated;
grant execute on function public.buyer_catalog_contents(uuid,text) to authenticated;
grant execute on function public.buyer_catalog_get_link(uuid) to authenticated;
grant execute on function public.buyer_channels_list() to authenticated;
grant execute on function public.buyer_channel_messages(uuid) to authenticated;
grant execute on function public.buyer_channel_send_message(uuid,text) to authenticated;
grant execute on function public.buyer_owner_save_category(uuid,text,text,integer) to authenticated;
grant execute on function public.buyer_owner_delete_category(uuid) to authenticated;
grant execute on function public.buyer_owner_save_channel(uuid,text,text,text,text,boolean,boolean,integer) to authenticated;
grant execute on function public.buyer_owner_delete_channel(uuid) to authenticated;
grant execute on function public.buyer_owner_moderate_message(uuid) to authenticated;
grant execute on function public.buyer_owner_save_content(uuid,uuid,text,text,text,text,text,text,integer,boolean) to authenticated;
grant execute on function public.buyer_owner_delete_content(uuid) to authenticated;

comment on table private.buyer_categories is 'Buyer-App dynamic catalogue categories; isolated from the public website catalogue.';
comment on table private.buyer_contents is 'Buyer-App catalogue records; private_link is never returned by catalogue listing RPC.';
comment on table private.buyer_channels is 'Buyer-App chat channels; private/read-only channels are owner-write only.';
comment on table private.buyer_messages is 'Buyer-App channel messages; direct client table access is revoked.';
