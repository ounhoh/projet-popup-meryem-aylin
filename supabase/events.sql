-- À exécuter dans Supabase : SQL Editor > New query > Run

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  organizer_name text not null,
  category text not null check (category in ('matcha', 'mode', 'beaute', 'seconde-main', 'autre')),
  type text not null,
  city text not null,
  location text not null,
  lat double precision not null,
  lng double precision not null,
  date date not null,
  time text not null,
  image text not null,
  image_alt text not null,
  description text not null,
  ticket_price_cents integer check (ticket_price_cents = 0 or ticket_price_cents between 50 and 99999999),
  created_by uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

-- Ajout non destructif pour les tables déjà existantes ; les anciens prix restent inconnus.
alter table public.events add column if not exists ticket_price_cents integer
  check (ticket_price_cents = 0 or ticket_price_cents between 50 and 99999999);

create index if not exists events_created_at_idx on public.events (created_at desc);

alter table public.events enable row level security;

drop policy if exists "Tout le monde peut lire les événements" on public.events;
create policy "Tout le monde peut lire les événements"
  on public.events for select
  to anon, authenticated
  using (true);

drop policy if exists "Les utilisateurs connectés peuvent publier leurs événements" on public.events;
create policy "Les utilisateurs connectés peuvent publier leurs événements"
  on public.events for insert
  to authenticated
  with check (auth.uid() = created_by);

grant select on public.events to anon, authenticated;
grant insert on public.events to authenticated;
