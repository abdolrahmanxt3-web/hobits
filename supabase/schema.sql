-- Run once in Supabase: Dashboard → SQL Editor → New query → paste → Run.
-- One row per user holding the whole app document. Row Level Security lets each
-- signed-in user read and write only their own row.

create table if not exists public.app_state (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  data       jsonb       not null,
  version    bigint      not null default 1,
  updated_at timestamptz not null default now()
);

alter table public.app_state enable row level security;

drop policy if exists "own row: select" on public.app_state;
drop policy if exists "own row: insert" on public.app_state;
drop policy if exists "own row: update" on public.app_state;

create policy "own row: select" on public.app_state
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "own row: insert" on public.app_state
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "own row: update" on public.app_state
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Live updates: another device's change shows up without reloading.
do $$
begin
  alter publication supabase_realtime add table public.app_state;
exception when duplicate_object then null;
end $$;
