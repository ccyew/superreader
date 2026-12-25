-- A small table to test the connection. Anyone may read it; nobody can change it through the site.
create table public.todos (
  id bigint generated always as identity primary key,
  title text not null
);

alter table public.todos enable row level security;

create policy "Anyone can read todos"
  on public.todos for select
  to anon, authenticated
  using (true);

revoke all on public.todos from anon, authenticated;
grant select on public.todos to anon;

insert into public.todos (title) values ('Hello from Supabase');
