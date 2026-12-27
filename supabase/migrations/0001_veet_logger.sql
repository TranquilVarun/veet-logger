-- Fresh Supabase project only. No study records or Auth users are included.
begin;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  participant_code text not null unique check (btrim(participant_code) <> ''),
  site text,
  created_at timestamptz not null default now()
);

create table public.entries (
  id uuid primary key default gen_random_uuid(),
  -- Require a study-issued profile. Protect existing entries from account deletion.
  user_id uuid not null references public.profiles (id) on delete restrict,
  occurred_at timestamptz not null,
  ended_at timestamptz,
  labels jsonb not null default '{}'::jsonb check (jsonb_typeof(labels) = 'object'),
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Earlier versions also recorded instantaneous observations.
  constraint chronological_entry check (ended_at is null or ended_at >= occurred_at)
);

create index entries_user_time_idx on public.entries (user_id, occurred_at desc);

create function public.veet_stamp_edit()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  new.created_at := old.created_at;
  new.updated_at := now();
  return new;
end;
$$;
revoke all on function public.veet_stamp_edit() from public, anon, authenticated;

create trigger stamp_entry_edit before update on public.entries
for each row execute function public.veet_stamp_edit();

alter table public.profiles enable row level security;
alter table public.entries enable row level security;

-- Explicit grants work across projects with different default privileges.
revoke all on public.profiles, public.entries from public, anon, authenticated, service_role;
grant usage on schema public to authenticated, service_role;
grant select on public.profiles to authenticated;
grant select, insert, update, delete on public.entries to authenticated;
grant select, insert, update, delete on public.profiles, public.entries to service_role;

create policy read_own_profile on public.profiles
  for select to authenticated using ((select auth.uid()) = id);

create policy manage_own_entries on public.entries
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

commit;
