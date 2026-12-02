-- Données de démonstration uniquement : exécuter manuellement après les migrations
-- events.sql, registrations_and_stands.sql, payments.sql et event_reviews.sql.
-- Ce script ne crée aucun compte dans auth.users.

do $$
declare
  v_user_id uuid;
  v_user_name text;
  v_user_email text;
  v_profile_count integer;
  v_event_one constant uuid := '11111111-1111-4111-8111-111111111101';
  v_event_two constant uuid := '11111111-1111-4111-8111-111111111102';
begin
  select count(distinct profile.id)
    into v_profile_count
  from public.profiles profile
  where lower(profile.email) in (
    lower('aylin-danistekin@outlook.fr'),
    lower('aylindanistekin@outlook.fr')
  );

  if v_profile_count = 0 then
    raise exception 'Aucun profil existant trouvé pour l’adresse indiquée. Aucun compte n’a été créé.';
  end if;
  if v_profile_count > 1 then
    raise exception 'Deux profils correspondent aux variantes de l’adresse. Aucun événement ni avis n’a été ajouté.';
  end if;

  select profile.id, nullif(btrim(profile.first_name), ''), profile.email
    into v_user_id, v_user_name, v_user_email
  from public.profiles profile
  where lower(profile.email) in (
    lower('aylin-danistekin@outlook.fr'),
    lower('aylindanistekin@outlook.fr')
  )
  order by case
    when lower(profile.email) = lower('aylin-danistekin@outlook.fr') then 0
    else 1
  end
  limit 1;

  if v_user_id is null then
    raise exception 'Le profil existant n’a pas pu être lu. Aucun compte n’a été créé.';
  end if;

  if v_user_email is null then
    raise exception 'Le profil existant ne contient pas d’adresse e-mail. Aucun compte ni avis n’a été créé.';
  end if;

  -- Les événements de démonstration sont publics et ne sont la propriété d’aucun compte.
  alter table public.events alter column created_by drop not null;

  insert into public.events (
    id, title, organizer_name, category, type, city, location, lat, lng,
    date, time, image, image_alt, description, ticket_price_cents, created_by
  )
  values
    (
      v_event_one, 'Vide-dressing du Marais · Démonstration', 'POP UP',
      'seconde-main', 'Vide-dressing', 'Paris', 'Paris · Le Marais, 3e arrondissement',
      48.8612, 2.3615, date '2026-10-10', '10:00',
      'https://images.unsplash.com/photo-1558769132-cb1aea458c5e?auto=format&fit=crop&w=1200&q=85',
      'Sélection de vêtements dans un dressing lumineux',
      'Événement passé ajouté pour présenter la rubrique des avis. Données de démonstration.',
      0, null
    ),
    (
      v_event_two, 'Vestiaire d’automne · Démonstration', 'POP UP',
      'seconde-main', 'Marché de seconde main', 'Paris', 'Paris · Carreau du Temple, 3e arrondissement',
      48.8638, 2.3614, date '2026-11-14', '11:00',
      'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=1200&q=85',
      'Vêtements et accessoires présentés sur un portant',
      'Événement passé ajouté pour présenter la rubrique des avis. Données de démonstration.',
      0, null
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

  insert into public.event_registrations (
    event_id, user_id, participant_name, participant_email, status
  )
  values
    (v_event_one::text, v_user_id, coalesce(v_user_name, 'Aylin'), v_user_email, 'confirmed'),
    (v_event_two::text, v_user_id, coalesce(v_user_name, 'Aylin'), v_user_email, 'confirmed')
  on conflict (event_id, participant_email) do update set
    user_id = excluded.user_id,
    participant_name = excluded.participant_name,
    status = 'confirmed';

  insert into public.event_review_demos (
    id, event_id, author_name, rating, comment, created_at
  )
  values
    ('22222222-2222-4222-8222-222222222201', v_event_one::text, 'Camille', 5,
      'Une très belle sélection et une ambiance détendue. J’ai trouvé plusieurs pièces que je porte déjà tout le temps.', timestamptz '2026-10-11 13:15:00+00'),
    ('22222222-2222-4222-8222-222222222202', v_event_one::text, 'Inès', 4,
      'De jolies trouvailles et un lieu agréable. Il y avait un peu d’attente à l’entrée, mais l’équipe était adorable.', timestamptz '2026-10-12 10:30:00+00'),
    ('22222222-2222-4222-8222-222222222203', v_event_one::text, 'Sarah', 5,
      'Une super journée entre amies, avec beaucoup de choix et des prix accessibles.', timestamptz '2026-10-14 16:40:00+00'),
    ('22222222-2222-4222-8222-222222222204', v_event_one::text, 'Léa', 4,
      'Très bonne organisation et une belle sélection seconde main. Je reviendrai avec plaisir.', timestamptz '2026-10-18 12:05:00+00'),
    ('22222222-2222-4222-8222-222222222205', v_event_one::text, 'Maya', 5,
      'Une ambiance chaleureuse, des vendeuses accueillantes et de vraies pépites à dénicher.', timestamptz '2026-10-20 18:20:00+00'),
    ('22222222-2222-4222-8222-222222222206', v_event_two::text, 'Jade', 5,
      'Un vestiaire bien pensé et des pièces originales. J’ai adoré prendre le temps de discuter avec les exposantes.', timestamptz '2026-11-15 14:25:00+00'),
    ('22222222-2222-4222-8222-222222222207', v_event_two::text, 'Nora', 4,
      'Très belle sélection et espace agréable. Une petite pause café en plus aurait été parfaite !', timestamptz '2026-11-16 11:10:00+00'),
    ('22222222-2222-4222-8222-222222222208', v_event_two::text, 'Lou', 5,
      'J’ai trouvé exactement le manteau que je cherchais. Une belle initiative autour de la seconde main.', timestamptz '2026-11-18 17:00:00+00'),
    ('22222222-2222-4222-8222-222222222209', v_event_two::text, 'Manon', 4,
      'Un événement convivial et très bien situé. Le choix était varié et les vendeurs de bon conseil.', timestamptz '2026-11-20 09:45:00+00'),
    ('22222222-2222-4222-8222-222222222210', v_event_two::text, 'Émilie', 5,
      'Une belle découverte, avec une vraie attention portée à l’accueil. J’espère qu’il y aura une prochaine édition.', timestamptz '2026-11-22 15:35:00+00'),
    ('22222222-2222-4222-8222-222222222211', v_event_one::text, 'Anaïs', 5,
      'Une sélection vraiment soignée, avec des pièces pour tous les styles. J’ai passé un très bon moment.', timestamptz '2026-10-21 09:20:00+00'),
    ('22222222-2222-4222-8222-222222222212', v_event_one::text, 'Clara', 4,
      'Une belle ambiance et de bonnes trouvailles. Je suis repartie avec un sac plein de jolies pièces.', timestamptz '2026-10-22 12:45:00+00'),
    ('22222222-2222-4222-8222-222222222213', v_event_one::text, 'Sofia', 5,
      'Organisation au top, accueil chaleureux et beaucoup de choix. À refaire !', timestamptz '2026-10-24 15:10:00+00'),
    ('22222222-2222-4222-8222-222222222214', v_event_one::text, 'Yasmine', 4,
      'J’ai aimé pouvoir prendre mon temps et discuter avec les exposantes. Très chouette événement.', timestamptz '2026-10-26 11:35:00+00'),
    ('22222222-2222-4222-8222-222222222215', v_event_one::text, 'Chloé', 5,
      'Des vêtements en très bon état, des prix raisonnables et une atmosphère conviviale.', timestamptz '2026-10-29 17:05:00+00'),
    ('22222222-2222-4222-8222-222222222216', v_event_two::text, 'Pauline', 5,
      'Un très beau choix de vêtements et un accueil souriant dès l’entrée. Je recommande.', timestamptz '2026-11-23 10:15:00+00'),
    ('22222222-2222-4222-8222-222222222217', v_event_two::text, 'Amel', 4,
      'J’ai découvert de nouvelles marques et trouvé une jolie veste vintage. Bonne expérience.', timestamptz '2026-11-24 13:40:00+00'),
    ('22222222-2222-4222-8222-222222222218', v_event_two::text, 'Lucie', 5,
      'Un événement agréable, facile d’accès et avec une sélection très variée.', timestamptz '2026-11-26 16:25:00+00'),
    ('22222222-2222-4222-8222-222222222219', v_event_two::text, 'Aurore', 4,
      'Très contente de ma visite. Les exposantes étaient disponibles et les portants bien organisés.', timestamptz '2026-11-28 12:00:00+00'),
    ('22222222-2222-4222-8222-222222222220', v_event_two::text, 'Zoé', 5,
      'Une belle façon de consommer autrement, dans une ambiance simple et chaleureuse.', timestamptz '2026-11-30 18:10:00+00')
  on conflict (id) do update set
    event_id = excluded.event_id,
    author_name = excluded.author_name,
    rating = excluded.rating,
    comment = excluded.comment,
    created_at = excluded.created_at;
end;
$$;

notify pgrst, 'reload schema';
