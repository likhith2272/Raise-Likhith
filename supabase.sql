-- OPTIONAL: run in your own Supabase SQL Editor. No project is required for local mode.
create table if not exists public.raise_backups (
 user_id uuid primary key references auth.users(id) on delete cascade,
 payload jsonb not null,
 updated_at timestamptz not null default now()
);
alter table public.raise_backups enable row level security;
drop policy if exists "Read own backup" on public.raise_backups;
drop policy if exists "Insert own backup" on public.raise_backups;
drop policy if exists "Update own backup" on public.raise_backups;
create policy "Read own backup" on public.raise_backups for select to authenticated using (auth.uid() = user_id);
create policy "Insert own backup" on public.raise_backups for insert to authenticated with check (auth.uid() = user_id);
create policy "Update own backup" on public.raise_backups for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
revoke all on public.raise_backups from anon;
grant select,insert,update on public.raise_backups to authenticated;
