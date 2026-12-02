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

create table if not exists public.event_participation_cancellations (
  event_id uuid not null references public.events(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (event_id, user_id)
);

alter table public.event_participation_cancellations enable row level security;
drop policy if exists "Les clients voient leurs annulations" on public.event_participation_cancellations;
create policy "Les clients voient leurs annulations"
  on public.event_participation_cancellations
  for select to authenticated
  using (auth.uid() = user_id);

revoke all on public.event_participation_cancellations from public, anon, authenticated;
grant select (event_id, user_id, created_at)
  on public.event_participation_cancellations to authenticated;

create or replace function public.cancel_paid_participation(p_event_id uuid)
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  event_date date;
begin
  if auth.uid() is null then
    raise exception 'Connecte-toi pour annuler ta participation.';
  end if;

  select event.date
    into event_date
  from public.events event
  where event.id = p_event_id
    and exists (
      select 1
      from public.payment_orders payment
      where payment.event_id = p_event_id
        and payment.user_id = auth.uid()
    );

  if event_date is null then
    raise exception 'Aucun paiement confirmé trouvé pour cet événement.';
  end if;

  if event_date < current_date then
    raise exception 'La participation à un événement passé ne peut plus être annulée.';
  end if;

  insert into public.event_participation_cancellations (event_id, user_id)
  values (p_event_id, auth.uid())
  on conflict (event_id, user_id) do nothing;
end;
$$;

revoke all on function public.cancel_paid_participation(uuid) from public, anon;
grant execute on function public.cancel_paid_participation(uuid) to authenticated;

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
