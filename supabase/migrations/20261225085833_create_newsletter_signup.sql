-- The newsletter's mailing list. Visitors can only add an address, through the function below. Nobody can read the list through the site.
create table public.newsletter_subscribers (
  id uuid primary key default gen_random_uuid(),   -- hard to guess, so it can later serve in each email's unsubscribe link
  email text not null unique check (email = lower(btrim(email)) and char_length(email) <= 254 and email ~ '^[^\s@<>(),;:"\[\]\\]+@[^\s@<>(),;:"\[\]\\]+\.[^\s@<>(),;:"\[\]\\.]{2,}$'),
  created_at timestamptz not null default now()
);
create index newsletter_subscribers_created_at on public.newsletter_subscribers (created_at);

alter table public.newsletter_subscribers enable row level security;   -- no policies: closed to visitors and signed-in readers
revoke all on public.newsletter_subscribers from anon, authenticated;

-- Answers the same for a new and a known address, so nobody can find out who is on the list.
create function public.newsletter_subscribe(address text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  -- A brake on robots: at most 200 new addresses an hour in all.
  if (select count(*) from public.newsletter_subscribers where created_at > now() - interval '1 hour') >= 200 then
    raise exception 'Too many sign-ups at the moment' using errcode = 'P0001';
  end if;
  insert into public.newsletter_subscribers (email) values (lower(btrim(address))) on conflict (email) do nothing;
end $$;
revoke all on function public.newsletter_subscribe(text) from public;
grant execute on function public.newsletter_subscribe(text) to anon, authenticated;
