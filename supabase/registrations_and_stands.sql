-- À exécuter dans Supabase : SQL Editor > New query > Run
-- Gère les inscriptions participantes, les listes d'attente et les réservations de stands exposantes.

create table if not exists public.event_registrations (
  id uuid primary key default gen_random_uuid(),
  event_id text not null,
  user_id uuid references auth.users (id) on delete set null,
  participant_name text not null,
  participant_email text not null,
  status text not null check (status in ('confirmed', 'waitlist')),
  created_at timestamptz not null default now(),
  unique (event_id, participant_email)
);

create index if not exists event_registrations_event_idx
  on public.event_registrations (event_id, status);

alter table public.event_registrations enable row level security;

drop policy if exists "Lecture des inscriptions et listes d'attente" on public.event_registrations;
create policy "Lecture des inscriptions et listes d'attente"
  on public.event_registrations for select
  to anon, authenticated
  using (true);

drop policy if exists "Ajout d'une inscription ou liste d'attente" on public.event_registrations;
create policy "Ajout d'une inscription ou liste d'attente"
  on public.event_registrations for insert
  to anon, authenticated
  with check (user_id is null or auth.uid() = user_id);

grant select, insert on public.event_registrations to anon, authenticated;

create table if not exists public.stand_reservations (
  id uuid primary key default gen_random_uuid(),
  event_id text not null,
  stand_label text not null,
  stand_size text not null,
  stand_price_eur integer not null check (stand_price_eur >= 0),
  user_id uuid references auth.users (id) on delete set null,
  exhibitor_name text not null,
  exhibitor_email text not null,
  brand_name text not null,
  created_at timestamptz not null default now()
);

create index if not exists stand_reservations_event_idx
  on public.stand_reservations (event_id, stand_label);

alter table public.stand_reservations enable row level security;

drop policy if exists "Lecture des réservations de stands" on public.stand_reservations;
create policy "Lecture des réservations de stands"
  on public.stand_reservations for select
  to anon, authenticated
  using (true);

drop policy if exists "Création d'une réservation de stand" on public.stand_reservations;
create policy "Création d'une réservation de stand"
  on public.stand_reservations for insert
  to anon, authenticated
  with check (user_id is null or auth.uid() = user_id);

grant select, insert on public.stand_reservations to anon, authenticated;
