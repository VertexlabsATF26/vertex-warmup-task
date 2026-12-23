-- Vertex Tasks: database schema with Row-Level Security.
-- Run this whole file once in the Supabase SQL Editor. It is safe to re-run.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- tables
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text unique not null,
  created_at timestamptz not null default now()
);

create table if not exists public.lists (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.list_shares (
  id uuid primary key default gen_random_uuid(),
  list_id uuid not null references public.lists(id) on delete cascade,
  shared_with_user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (list_id, shared_with_user_id)
);

create table if not exists public.items (
  id uuid primary key default gen_random_uuid(),
  list_id uuid not null references public.lists(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 300),
  is_done boolean not null default false,
  due_date date null,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_lists_owner on public.lists(owner_id);
create index if not exists idx_items_list_pos on public.items(list_id, position);
create index if not exists idx_shares_user on public.list_shares(shared_with_user_id);
create index if not exists idx_shares_list on public.list_shares(list_id);

-- ------------------------------------------------- triggers and profiles
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email)
  values (new.id, lower(new.email))
  on conflict (id) do update set email = excluded.email;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Backfill profiles for users created before this script ran
insert into public.profiles (id, email)
select id, lower(email) from auth.users
where email is not null
on conflict (id) do nothing;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists lists_set_updated_at on public.lists;
create trigger lists_set_updated_at before update on public.lists
  for each row execute procedure public.set_updated_at();

drop trigger if exists items_set_updated_at on public.items;
create trigger items_set_updated_at before update on public.items
  for each row execute procedure public.set_updated_at();

-- ------------------------------------------------------ access helpers
-- SECURITY DEFINER lets these read across tables without triggering
-- recursive RLS checks between lists and list_shares.
create or replace function public.is_list_owner(target_list_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.lists l
    where l.id = target_list_id and l.owner_id = auth.uid()
  );
$$;

create or replace function public.is_list_shared_with_me(target_list_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.list_shares s
    where s.list_id = target_list_id and s.shared_with_user_id = auth.uid()
  );
$$;

create or replace function public.can_access_list(target_list_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select public.is_list_owner(target_list_id)
      or public.is_list_shared_with_me(target_list_id);
$$;

-- ------------------------------------------------ sharing by email (RPC)
-- Clients never query other users' emails directly. They call these
-- functions, which check that the caller owns the list.
create or replace function public.share_list_with_email(p_list_id uuid, p_email text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  target uuid;
  clean text := lower(trim(p_email));
begin
  if auth.uid() is null then
    raise exception 'You must be signed in.';
  end if;
  if not public.is_list_owner(p_list_id) then
    raise exception 'Only the list owner can share it.';
  end if;
  select id into target from public.profiles where email = clean;
  if target is null then
    raise exception 'No account found for that email. Ask them to sign up first.';
  end if;
  if target = auth.uid() then
    raise exception 'You already own this list.';
  end if;
  insert into public.list_shares (list_id, shared_with_user_id)
  values (p_list_id, target)
  on conflict do nothing;
  if not found then
    raise exception 'This list is already shared with that person.';
  end if;
  return clean;
end;
$$;

create or replace function public.list_collaborators(p_list_id uuid)
returns table (share_id uuid, email text)
language sql
security definer
stable
set search_path = public
as $$
  select s.id, p.email
  from public.list_shares s
  join public.profiles p on p.id = s.shared_with_user_id
  where s.list_id = p_list_id
    and public.is_list_owner(p_list_id)
  order by p.email;
$$;

revoke execute on function public.share_list_with_email(uuid, text) from public, anon;
revoke execute on function public.list_collaborators(uuid) from public, anon;
grant execute on function public.share_list_with_email(uuid, text) to authenticated;
grant execute on function public.list_collaborators(uuid) to authenticated;

-- ------------------------------------------------------------------ RLS
alter table public.profiles enable row level security;
alter table public.lists enable row level security;
alter table public.list_shares enable row level security;
alter table public.items enable row level security;

-- profiles: you can only see your own row
drop policy if exists "Read own profile" on public.profiles;
create policy "Read own profile" on public.profiles
  for select to authenticated using (id = auth.uid());

-- lists
drop policy if exists "Read own or shared lists" on public.lists;
create policy "Read own or shared lists" on public.lists
  for select to authenticated
  using (owner_id = auth.uid() or public.is_list_shared_with_me(id));

drop policy if exists "Create own lists" on public.lists;
create policy "Create own lists" on public.lists
  for insert to authenticated with check (owner_id = auth.uid());

drop policy if exists "Rename own or shared lists" on public.lists;
create policy "Rename own or shared lists" on public.lists
  for update to authenticated
  using (owner_id = auth.uid() or public.is_list_shared_with_me(id))
  with check (owner_id = auth.uid() or public.is_list_shared_with_me(id));

drop policy if exists "Only owners delete lists" on public.lists;
create policy "Only owners delete lists" on public.lists
  for delete to authenticated using (owner_id = auth.uid());

-- Only the name column may be changed (stops ownership being reassigned)
revoke update on public.lists from authenticated;
grant update (name) on public.lists to authenticated;

-- list_shares (rows are created only through share_list_with_email)
drop policy if exists "Owners and recipients read shares" on public.list_shares;
create policy "Owners and recipients read shares" on public.list_shares
  for select to authenticated
  using (shared_with_user_id = auth.uid() or public.is_list_owner(list_id));

drop policy if exists "Owners revoke shares or recipients leave" on public.list_shares;
create policy "Owners revoke shares or recipients leave" on public.list_shares
  for delete to authenticated
  using (shared_with_user_id = auth.uid() or public.is_list_owner(list_id));

revoke insert, update on public.list_shares from authenticated;

-- items: access follows the parent list
drop policy if exists "Read items in accessible lists" on public.items;
create policy "Read items in accessible lists" on public.items
  for select to authenticated using (public.can_access_list(list_id));

drop policy if exists "Add items to accessible lists" on public.items;
create policy "Add items to accessible lists" on public.items
  for insert to authenticated with check (public.can_access_list(list_id));

drop policy if exists "Update items in accessible lists" on public.items;
create policy "Update items in accessible lists" on public.items
  for update to authenticated
  using (public.can_access_list(list_id))
  with check (public.can_access_list(list_id));

drop policy if exists "Delete items in accessible lists" on public.items;
create policy "Delete items in accessible lists" on public.items
  for delete to authenticated using (public.can_access_list(list_id));

-- Anonymous (signed-out) visitors get no table access at all
revoke all on public.profiles, public.lists, public.list_shares, public.items from anon;


create or replace function public.health_ping()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select (select count(*) from public.profiles) >= 0;
$$;

revoke execute on function public.health_ping() from public;
grant execute on function public.health_ping() to anon, authenticated;