-- Événement PAALM de démonstration payable en mode test.
-- À exécuter manuellement après events.sql et registrations_and_stands.sql.
-- Aucun compte créateur n'est créé : l'événement est publié par POP UP.

alter table public.events alter column created_by drop not null;

insert into public.events (
  id,
  title,
  organizer_name,
  category,
  type,
  city,
  location,
  lat,
  lng,
  date,
  time,
  image,
  image_alt,
  description,
  ticket_price_cents,
  created_by
)
values (
  '33333333-3333-4333-8333-333333333101',
  'PAALM — Summer Skin Club',
  'PAALM',
  'beaute',
  'Marque invitée',
  'Paris',
  'Paris · Le Marais',
  48.8608,
  2.3588,
  date '2026-12-06',
  '12:00',
  '/images/paalm-logo.webp',
  'Logo PAALM Sunkissed Cosmetics',
  'Un pop-up solaire autour des soins corps, des textures plaisir et de la routine glow.',
  800,
  null
)
on conflict (id) do update set
  title = excluded.title,
  organizer_name = excluded.organizer_name,
  category = excluded.category,
  type = excluded.type,
  city = excluded.city,
  location = excluded.location,
  lat = excluded.lat,
  lng = excluded.lng,
  date = excluded.date,
  time = excluded.time,
  image = excluded.image,
  image_alt = excluded.image_alt,
  description = excluded.description,
  ticket_price_cents = excluded.ticket_price_cents,
  created_by = excluded.created_by;

notify pgrst, 'reload schema';
