-- À exécuter après events.sql, registrations_and_stands.sql et payments.sql.

alter table public.events
  add column if not exists stand_rental_enabled boolean not null default false;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'events_stand_rental_category_check'
      and conrelid = 'public.events'::regclass
  ) then
    alter table public.events
      add constraint events_stand_rental_category_check
      check (
        not stand_rental_enabled
        or category in ('mode', 'seconde-main', 'autre')
      );
  end if;
end;
$$;

alter table public.events
  add column if not exists event_key text;

update public.events
set event_key = id::text
where event_key is null;

alter table public.events
  alter column event_key set not null;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'events_event_key_key'
      and conrelid = 'public.events'::regclass
  ) then
    alter table public.events
      add constraint events_event_key_key unique (event_key);
  end if;
end;
$$;

create or replace function public.set_event_key()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.event_key := new.id::text;
  return new;
end;
$$;

drop trigger if exists set_event_key_before_write on public.events;
create trigger set_event_key_before_write
  before insert or update on public.events
  for each row execute function public.set_event_key();

create table if not exists public.static_event_review_dates (
  event_id text primary key,
  event_date date not null
);

alter table public.static_event_review_dates enable row level security;

insert into public.static_event_review_dates (event_id, event_date)
values
  ('curly-mood-paris', '2026-12-05'),
  ('paalm-paris', '2026-12-06'),
  ('forme-paris', '2026-12-12'),
  ('joe-and-the-juice-paris', '2026-12-13'),
  ('essence-beauty-paris', '2026-12-19'),
  ('pop-up-paris-archive', '2026-12-20'),
  ('dressing-lila-paris', '2027-01-09'),
  ('club-dimanche', '2027-01-10'),
  ('vinted-irl-paris', '2027-01-16'),
  ('matcha-social-club', '2027-01-17'),
  ('bordeaux-beauty', '2027-01-21'),
  ('vestiaire-lyon', '2027-01-23'),
  ('lyon-seconde-main', '2027-01-24'),
  ('vestiaire-lila', '2027-01-30'),
  ('lille-matcha', '2027-01-31'),
  ('paris-peau-neuve', '2027-02-04'),
  ('marseille-sunset-dressing', '2027-02-06'),
  ('paris-archives-nocturne', '2027-02-12'),
  ('marseille-vide-grenier', '2027-02-13'),
  ('bordeaux-createurs', '2027-02-20'),
  ('lille-vinted', '2027-02-27'),
  ('beauty-lab', '2027-03-04'),
  ('vinted-influence-paris', '2027-03-13'),
  ('vinted-irl', '2027-03-20'),
  ('peau-neuve', '2027-03-27')
on conflict (event_id) do update
set event_date = excluded.event_date;

create table if not exists public.event_reviews (
  id uuid primary key default gen_random_uuid(),
  event_id text not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  author_name text not null check (length(btrim(author_name)) > 0),
  rating smallint not null check (rating between 1 and 5),
  comment text not null check (length(btrim(comment)) between 1 and 2000),
  created_at timestamptz not null default now(),
  constraint event_reviews_event_id_fkey
    foreign key (event_id) references public.events (event_key) on delete cascade,
  unique (event_id, user_id)
);

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'event_reviews_event_id_fkey'
      and conrelid = 'public.event_reviews'::regclass
  ) then
    alter table public.event_reviews
      add constraint event_reviews_event_id_fkey
      foreign key (event_id) references public.events (event_key)
      on delete cascade not valid;
  end if;
end;
$$;

create index if not exists event_reviews_event_created_idx
  on public.event_reviews (event_id, created_at desc);

alter table public.event_reviews enable row level security;

create table if not exists public.event_review_demos (
  id uuid primary key default gen_random_uuid(),
  event_id text not null references public.events (event_key) on delete cascade,
  author_name text not null check (length(btrim(author_name)) > 0),
  rating smallint not null check (rating between 1 and 5),
  comment text not null check (length(btrim(comment)) between 1 and 2000),
  created_at timestamptz not null default now()
);

create index if not exists event_review_demos_event_created_idx
  on public.event_review_demos (event_id, created_at desc);

alter table public.event_review_demos enable row level security;

drop policy if exists "Lecture publique des avis de démonstration" on public.event_review_demos;
create policy "Lecture publique des avis de démonstration"
  on public.event_review_demos for select
  to anon, authenticated
  using (true);

revoke all on public.event_review_demos from anon, authenticated;
grant select (id, event_id, author_name, rating, comment, created_at)
  on public.event_review_demos to anon, authenticated;

create or replace function public.can_review_event(p_event_id text)
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select auth.uid() is not null
    and (
      exists (
        select 1
        from public.event_registrations registration
        where registration.event_id = p_event_id
          and registration.status = 'confirmed'
          and (
            registration.user_id = auth.uid()
            or lower(registration.participant_email) = lower(auth.jwt() ->> 'email')
          )
      )
      or exists (
        select 1
        from public.payment_orders payment
        where payment.event_id::text = p_event_id
          and payment.user_id = auth.uid()
        )
    )
    and not exists (
      select 1
      from public.event_participation_cancellations cancellation
      where cancellation.event_id::text = p_event_id
        and cancellation.user_id = auth.uid()
    )
    and exists (
      select 1
      from public.events event
      where event.event_key = p_event_id
        and event.date < current_date
    );
$$;

revoke all on function public.can_review_event(text) from public, anon;
grant execute on function public.can_review_event(text) to authenticated;

create or replace function public.has_reviewed_event(p_event_id text)
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select auth.uid() is not null
    and exists (
      select 1
      from public.event_reviews review
      where review.event_id = p_event_id
        and review.user_id = auth.uid()
    );
$$;

revoke all on function public.has_reviewed_event(text) from public, anon;
grant execute on function public.has_reviewed_event(text) to authenticated;

drop policy if exists "Lecture publique des avis" on public.event_reviews;
create policy "Lecture publique des avis"
  on public.event_reviews for select
  to anon, authenticated
  using (true);

drop policy if exists "Les participants peuvent publier un seul avis après l’événement" on public.event_reviews;
create policy "Les participants peuvent publier un seul avis après l’événement"
  on public.event_reviews for insert
  to authenticated
  with check (
    user_id = auth.uid()
    and public.can_review_event(event_id)
  );

revoke all on public.event_reviews from anon, authenticated;
grant select (id, event_id, author_name, rating, comment, created_at)
  on public.event_reviews to anon, authenticated;
grant insert (event_id, user_id, author_name, rating, comment)
  on public.event_reviews to authenticated;

notify pgrst, 'reload schema';
