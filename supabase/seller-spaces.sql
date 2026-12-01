-- À exécuter après events.sql et payments.sql. Les événements existants sont conservés.
alter table public.events add column if not exists seller_space_count integer not null default 0;
do $$
begin
  if not exists (select 1 from pg_constraint where conrelid = 'public.events'::regclass and conname = 'events_seller_space_count_check') then
    alter table public.events add constraint events_seller_space_count_check
      check (seller_space_count between 0 and 10000 and (seller_space_count = 0 or category = 'seconde-main'));
  end if;
end $$;

create table if not exists public.seller_space_reservations (
  event_id uuid not null references public.events(id),
  user_id uuid not null references auth.users(id),
  attempt_id uuid not null default gen_random_uuid(),
  status text not null check (status in ('pending', 'paid', 'expired')),
  stripe_session_id text unique,
  expires_at bigint not null,
  created_at timestamptz not null default now(),
  primary key (event_id, user_id)
);

alter table public.seller_space_reservations enable row level security;
revoke all on public.seller_space_reservations from public, anon, authenticated;
drop policy if exists "Lecture de ses emplacements" on public.seller_space_reservations;
create policy "Lecture de ses emplacements" on public.seller_space_reservations
  for select to authenticated using (auth.uid() = user_id);
grant select (event_id, user_id, status) on public.seller_space_reservations to authenticated;

create or replace view public.seller_space_availability as
  select e.id as event_id, e.seller_space_count,
    greatest(0, e.seller_space_count - count(r.event_id))::integer as available
  from public.events e
  left join public.seller_space_reservations r on r.event_id = e.id and r.status in ('pending', 'paid')
  where e.seller_space_count > 0
  group by e.id, e.seller_space_count;
grant select on public.seller_space_availability to anon, authenticated;

create or replace function public.reserve_seller_space(p_event_id uuid, p_user_id uuid)
returns public.seller_space_reservations
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  event_row public.events%rowtype;
  reservation public.seller_space_reservations%rowtype;
  used_count bigint;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_event_id::text || ':' || p_user_id::text, 0));
  select * into event_row from public.events where id = p_event_id for update;
  if not found or event_row.category <> 'seconde-main' or event_row.seller_space_count <= 0
     or event_row.created_by = p_user_id then
    raise exception 'Location indisponible pour cet événement.';
  end if;
  if exists (select 1 from public.checkout_attempts a
      where a.event_id = p_event_id and a.user_id = p_user_id)
    and not exists (select 1 from public.payment_orders p
      where p.event_id = p_event_id and p.user_id = p_user_id) then
    raise exception 'Un paiement visiteur est en cours de vérification.';
  end if;
  select * into reservation from public.seller_space_reservations
    where event_id = p_event_id and user_id = p_user_id;
  if found and reservation.status in ('pending', 'paid') then return reservation; end if;
  select count(*) into used_count from public.seller_space_reservations
    where event_id = p_event_id and status in ('pending', 'paid');
  if used_count >= event_row.seller_space_count then raise exception 'Tous les espaces sont réservés.'; end if;
  insert into public.seller_space_reservations (event_id, user_id, status, expires_at)
    values (p_event_id, p_user_id, 'pending', extract(epoch from now())::bigint + 3600)
    on conflict (event_id, user_id) do update set
      attempt_id = gen_random_uuid(), status = 'pending', stripe_session_id = null,
      expires_at = extract(epoch from now())::bigint + 3600, created_at = now()
    returning * into reservation;
  return reservation;
end $$;

revoke all on function public.reserve_seller_space(uuid, uuid) from public, anon, authenticated;
grant execute on function public.reserve_seller_space(uuid, uuid) to service_role;

create or replace function public.block_visitor_checkout_for_seller()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(new.event_id::text || ':' || new.user_id::text, 0));
  if exists (select 1 from public.seller_space_reservations
    where event_id = new.event_id and user_id = new.user_id and status in ('pending', 'paid')) then
    raise exception 'Une réservation vendeur est déjà en cours ou confirmée.';
  end if;
  return new;
end $$;
drop trigger if exists block_visitor_checkout_for_seller on public.checkout_attempts;
create trigger block_visitor_checkout_for_seller before insert on public.checkout_attempts
  for each row execute function public.block_visitor_checkout_for_seller();

create or replace function public.has_active_seller_space(p_event_id text)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from public.seller_space_reservations
    where event_id::text = p_event_id and user_id = auth.uid() and status in ('pending', 'paid')
  );
$$;
revoke all on function public.has_active_seller_space(text) from public;
grant execute on function public.has_active_seller_space(text) to anon, authenticated;

do $$
begin
  if to_regclass('public.event_registrations') is not null then
    drop policy if exists "Ajout d'une inscription ou liste d'attente" on public.event_registrations;
    create policy "Ajout d'une inscription ou liste d'attente"
      on public.event_registrations for insert to anon, authenticated
      with check (
        (user_id is null or auth.uid() = user_id)
        and not public.has_active_seller_space(event_id)
        and exists (
          select 1 from public.events
          where events.id::text = event_registrations.event_id and events.ticket_price_cents = 0
        )
      );
  end if;
end $$;
