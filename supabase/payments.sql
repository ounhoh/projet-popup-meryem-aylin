-- À exécuter après events.sql. Les confirmations sont écrites uniquement par le serveur.
create table if not exists public.payment_orders (
  stripe_session_id text primary key,
  event_id uuid not null references public.events(id),
  user_id uuid not null references auth.users(id),
  amount_cents integer not null check (amount_cents >= 50),
  currency text not null check (currency = 'eur'),
  created_at timestamptz not null default now()
);

create index if not exists payment_orders_user_event_idx on public.payment_orders (user_id, event_id);

alter table public.payment_orders enable row level security;
drop policy if exists "Les clients voient leurs paiements" on public.payment_orders;
create policy "Les clients voient leurs paiements" on public.payment_orders
  for select to authenticated using (auth.uid() = user_id);
grant select on public.payment_orders to authenticated;

-- Une seule session Checkout active par visiteur et événement.
create table if not exists public.checkout_attempts (
  user_id uuid not null references auth.users(id),
  event_id uuid not null references public.events(id),
  attempt_id uuid not null default gen_random_uuid(),
  event_title text not null,
  amount_cents integer not null check (amount_cents between 50 and 99999999),
  site_origin text not null,
  expires_at bigint not null,
  stripe_session_id text,
  primary key (user_id, event_id)
);

alter table public.checkout_attempts enable row level security;
revoke all on public.checkout_attempts from anon, authenticated;
