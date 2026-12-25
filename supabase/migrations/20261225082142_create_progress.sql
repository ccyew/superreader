-- Saved progress: one row for each reader, which only that reader can see or change.
create table public.progress (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  data jsonb not null check (jsonb_typeof(data) = 'object' and octet_length(data::text) < 500000),
  updated_at timestamptz not null default now()
);

alter table public.progress enable row level security;

create policy "Readers see their own progress"
  on public.progress for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Readers add their own progress"
  on public.progress for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Readers change their own progress"
  on public.progress for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.progress from anon, authenticated;
grant select, insert, update on public.progress to authenticated;
