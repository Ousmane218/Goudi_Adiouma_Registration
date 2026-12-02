-- Touba DAUST Guddi Adiouma Registration — Supabase SQL Setup
-- Run this entire script once in the Supabase SQL Editor.

-- 1. Registrations table
create table if not exists public.registrations (
  id bigint generated always as identity primary key,
  full_name text not null check (char_length(btrim(full_name)) between 1 and 120),
  dormitory text not null check (char_length(btrim(dormitory)) between 1 and 100),
  created_at timestamptz not null default now()
);

create index if not exists idx_registrations_created_at
  on public.registrations (created_at asc, id asc);

-- 2. Authorized organizer allowlist table
-- Only users listed in this table are permitted to read registrations.
create table if not exists public.organizers (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

-- 3. Helper function to check whether the current signed-in user is an organizer
create or replace function public.is_organizer()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.organizers
    where user_id = auth.uid()
  );
$$;

revoke all on function public.is_organizer() from public;
grant execute on function public.is_organizer() to authenticated;

-- 4. Enable Row Level Security (RLS) on both tables
alter table public.registrations enable row level security;
alter table public.organizers enable row level security;

-- Lock down default table privileges so RLS + explicit grants enforce access
revoke all on table public.registrations from anon, authenticated;
grant insert on table public.registrations to anon, authenticated;
grant select on table public.registrations to authenticated;
grant usage, select on sequence public.registrations_id_seq to anon, authenticated;

revoke all on table public.organizers from anon, authenticated;
grant select on table public.organizers to authenticated;

-- 5. RLS Policies for public.registrations
drop policy if exists "Allow public registration inserts" on public.registrations;
create policy "Allow public registration inserts"
  on public.registrations
  for insert
  to anon, authenticated
  with check (
    char_length(btrim(full_name)) between 1 and 120
    and char_length(btrim(dormitory)) between 1 and 100
  );

drop policy if exists "Allow authorized organizer to read registrations" on public.registrations;
create policy "Allow authorized organizer to read registrations"
  on public.registrations
  for select
  to authenticated
  using (public.is_organizer());

-- 6. RLS Policy for public.organizers
-- Signed-in users can only check whether their own user_id is authorized.
drop policy if exists "Users can check own organizer status" on public.organizers;
create policy "Users can check own organizer status"
  on public.organizers
  for select
  to authenticated
  using (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- 7. Authorize your organizer account (run AFTER creating the user in Auth):
--    In Supabase Dashboard:
--      Authentication -> Users -> Add user -> Create new user
--    Then replace the email below and run this statement in the SQL Editor:
--
-- insert into public.organizers (user_id)
-- select id
-- from auth.users
-- where email = 'organizer@example.com'
-- on conflict (user_id) do nothing;
-- ---------------------------------------------------------------------------
