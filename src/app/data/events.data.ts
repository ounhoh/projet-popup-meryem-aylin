import { PopUpEvent } from '../models/event.model';

const premiumStands = [
  { label: 'Corner premium', size: '6 m²', price: 95, total: 4, available: 2 },
  { label: 'Grand stand', size: '4 m²', price: 65, total: 8, available: 5 },
  { label: 'Stand classique', size: '2 m²', price: 35, total: 18, available: 11 },
  { label: 'Petite table', size: '1 m²', price: 20, total: 10, available: 7 }
];
const regularStands = [
  { label: 'Stand duo', size: '3 m²', price: 45, total: 6, available: 4 },
  { label: 'Stand classique', size: '2 m²', price: 30, total: 12, available: 8 },
  { label: 'Petite table', size: '1 m²', price: 18, total: 8, available: 6 }
];
const image = (id: string) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=900&q=80`;

export const POP_UP_EVENTS: PopUpEvent[] = [
  {
    id: 'matcha-social-club',
    title: 'Matcha Social Club',
    category: 'matcha',
    type: 'Matcha & food',
    city: 'Paris',
    location: 'Paris · Le Marais',
    coordinates: { lat: 48.8566, lng: 2.3622 },
    date: 'Samedi 15 novembre',
    time: '11:00',
    image: 'https://images.unsplash.com/photo-1515823064-d6e0c04616a7?auto=format&fit=crop&w=900&q=80',
    imageAlt: 'Matcha latte dans une tasse',
    description: 'Une parenthèse douce autour du matcha : dégustation, atelier latte art et nouvelles rencontres.'
  },
  {
    id: 'vestiaire-lila',
    title: 'Le vestiaire de Lila',
    category: 'mode',
    type: 'Mode & créatrices',
    city: 'Lyon',
    location: 'Lyon · La Commune',
    coordinates: { lat: 45.7522, lng: 4.8422 },
    date: 'Samedi 22 novembre',
    time: '14:00',
    image: 'https://images.unsplash.com/photo-1525507119028-ed4c629a60a3?auto=format&fit=crop&w=900&q=80',
    imageAlt: 'Vêtements colorés sur un portant',
    description: 'Un dressing de créatrice, des pièces choisies avec soin et une après-midi pour chiner, discuter et repartir avec un coup de cœur.'
  },
  {
    id: 'beauty-lab',
    title: 'Beauty Lab Afterwork',
    category: 'beaute',
    type: 'Beauté & bien-être',
    city: 'Bordeaux',
    location: 'Bordeaux · Darwin',
    coordinates: { lat: 44.8665, lng: -0.554 },
    date: 'Jeudi 27 novembre',
    time: '18:30',
    image: 'https://images.unsplash.com/photo-1596462502278-27bfdc403348?auto=format&fit=crop&w=900&q=80',
    imageAlt: 'Produits de beauté colorés',
    description: 'Un afterwork feel good pour tester, apprendre et rencontrer les marques beauté qui font les choses autrement.'
  },
  {
    id: 'vinted-irl',
    title: 'Vinted IRL — Grand Dressing',
    category: 'seconde-main',
    type: 'Seconde main',
    city: 'Lille',
    location: 'Lille · Gare Saint Sauveur',
    coordinates: { lat: 50.631, lng: 3.0709 },
    date: 'Dimanche 30 novembre',
    time: '10:00',
    image: 'https://images.unsplash.com/photo-1555529669-e69e7aa0ba9a?auto=format&fit=crop&w=900&q=80',
    imageAlt: 'Portants et vêtements dans une boutique',
    description: 'Le plaisir de trouver la bonne pièce en vrai, sans frais de port, avec une ambiance vide-dressing XXL et ultra conviviale.'
  },
  {
    id: 'peau-neuve',
    title: 'Peau neuve, idées neuves',
    category: 'beaute',
    type: 'Beauté & marques',
    city: 'Paris',
    location: 'Paris · Canal Saint-Martin',
    coordinates: { lat: 48.872, lng: 2.366 },
    date: 'Mercredi 3 décembre',
    time: '18:00',
    image: 'https://images.unsplash.com/photo-1571781926291-c477ebfd024b?auto=format&fit=crop&w=900&q=80',
    imageAlt: 'Soin et accessoires de beauté sur fond clair',
    description: 'Un mini pop-up imaginé pour découvrir des marques indépendantes, parler routines et prendre le temps d’essayer.'
  },
  {
    id: 'club-dimanche',
    title: 'Le club du dimanche',
    category: 'matcha',
    type: 'Communauté & food',
    city: 'Marseille',
    location: 'Marseille · Cours Julien',
    coordinates: { lat: 43.2945, lng: 5.383 },
    date: 'Dimanche 7 décembre',
    time: '11:30',
    image: 'https://images.unsplash.com/photo-1529156069898-49953e39b3ac?auto=format&fit=crop&w=900&q=80',
    imageAlt: 'Amies réunies autour d’une table',
    description: 'Un dimanche simple : une boisson chaude, une grande table et quelques nouvelles personnes à rencontrer.'
  },
  { id: 'pop-up-paris-archive', title: 'POP UP Paris — L’Archive', category: 'mode', type: 'Édition signature', city: 'Paris', location: 'Paris · Carreau du Temple', coordinates: { lat: 48.8566, lng: 2.3522 }, date: 'Samedi 5 décembre', time: '10:00', image: image('photo-1525507119028-ed4c629a60a3'), imageAlt: 'Portants de vêtements dans un espace lumineux', description: 'Le grand rendez-vous POP UP : pièces vintage, créatrices invitées et dressings de personnalités dans un lieu parisien emblématique.', standOptions: premiumStands, occupiedSlots: ['10:00', '14:00'] },
  { id: 'dressing-lila-paris', title: 'Le dressing de Lila', category: 'mode', type: 'Dressing invité', city: 'Paris', location: 'Paris · Bastille', coordinates: { lat: 48.853, lng: 2.369 }, date: 'Dimanche 6 décembre', time: '11:00', image: image('photo-1558769132-cb1aea458c5e'), imageAlt: 'Sélection de vêtements et accessoires', description: 'Les pièces préférées de Lila réunies le temps d’un week-end : looks de ville, accessoires et surprises à chiner.', standOptions: regularStands, occupiedSlots: ['13:00'] },
  { id: 'vinted-irl-paris', title: 'Vinted IRL — Grand Dressing', category: 'seconde-main', type: 'Seconde main XXL', city: 'Paris', location: 'Paris · La Villette', coordinates: { lat: 48.8937, lng: 2.3908 }, date: 'Samedi 12 décembre', time: '09:30', image: image('photo-1555529669-e69e7aa0ba9a'), imageAlt: 'Vêtements présentés dans une boutique', description: 'Des centaines de pièces, des prix doux et l’énergie d’un grand vide-dressing pour passer du scroll à la vraie vie.', standOptions: premiumStands, occupiedSlots: ['09:30', '11:30'] },
  { id: 'vestiaire-lyon', title: 'Le vestiaire de Romy', category: 'mode', type: 'Dressing invité', city: 'Lyon', location: 'Lyon · La Commune', coordinates: { lat: 45.764, lng: 4.8357 }, date: 'Samedi 19 décembre', time: '11:00', image: image('photo-1490481651871-ab68de25d43d'), imageAlt: 'Tenues de mode colorées', description: 'Un dressing solaire, des pièces de tous les jours et quelques looks de soirée choisis par Romy.', standOptions: premiumStands, occupiedSlots: ['11:00'] },
  { id: 'lyon-seconde-main', title: 'Lyon seconde main club', category: 'seconde-main', type: 'Vide-dressing collectif', city: 'Lyon', location: 'Lyon · La Sucrière', coordinates: { lat: 45.739, lng: 4.818 }, date: 'Dimanche 20 décembre', time: '10:00', image: image('photo-1445205170230-053b83016050'), imageAlt: 'Portants de seconde main', description: 'Le grand marché de seconde main lyonnais pour vendre, chiner et repartir avec une pièce qui a déjà une histoire.', standOptions: premiumStands, occupiedSlots: ['10:00', '12:00'] },
  { id: 'marseille-sunset-dressing', title: 'Sunset Dressing Club', category: 'mode', type: 'Dressing & musique', city: 'Marseille', location: 'Marseille · Les Docks', coordinates: { lat: 43.2965, lng: 5.3698 }, date: 'Samedi 9 janvier', time: '16:00', image: image('photo-1529139574466-a303027c1d8b'), imageAlt: 'Sélection de looks dans un dressing', description: 'Une édition au coucher du soleil avec DJ set, pièces fortes et stands de créatrices méditerranéennes.', standOptions: premiumStands, occupiedSlots: ['16:00', '18:00'] },
  { id: 'marseille-vide-grenier', title: 'Le vide-grenier du Cours', category: 'seconde-main', type: 'Vide-grenier', city: 'Marseille', location: 'Marseille · Cours Julien', coordinates: { lat: 43.2945, lng: 5.383 }, date: 'Dimanche 10 janvier', time: '09:30', image: image('photo-1494438639946-1ebd1d20bf85'), imageAlt: 'Objets et vêtements de seconde main', description: 'Une matinée pour faire circuler les objets, les vêtements et les histoires qui dormaient dans les placards.', standOptions: regularStands, occupiedSlots: ['09:30'] },
  { id: 'bordeaux-createurs', title: 'Darwin — Les pépites', category: 'mode', type: 'Créateurs & seconde main', city: 'Bordeaux', location: 'Bordeaux · Darwin', coordinates: { lat: 44.8378, lng: -0.5792 }, date: 'Samedi 16 janvier', time: '12:00', image: image('photo-1441986300917-64674bd600d8'), imageAlt: 'Vêtements dans une boutique indépendante', description: 'Friperies, créatrices et marques indépendantes réunies dans l’un des lieux les plus cool de Bordeaux.', standOptions: premiumStands, occupiedSlots: ['12:00', '14:00'] },
  { id: 'bordeaux-beauty', title: 'Beauty Lab Afterwork', category: 'beaute', type: 'Beauté & bien-être', city: 'Bordeaux', location: 'Bordeaux · Les Halles', coordinates: { lat: 44.855, lng: -0.565 }, date: 'Jeudi 21 janvier', time: '18:30', image: image('photo-1596462502278-27bfdc403348'), imageAlt: 'Produits de beauté colorés', description: 'Un afterwork pour tester, apprendre et rencontrer les marques beauté qui font les choses autrement.', standOptions: regularStands, occupiedSlots: ['18:30'] },
  { id: 'lille-vinted', title: 'Vinted IRL — Lille édition', category: 'seconde-main', type: 'Seconde main XXL', city: 'Lille', location: 'Lille · Gare Saint Sauveur', coordinates: { lat: 50.631, lng: 3.0709 }, date: 'Dimanche 24 janvier', time: '10:00', image: image('photo-1483985988355-763728e1935b'), imageAlt: 'Vêtements colorés sur des portants', description: 'Le plaisir de trouver la bonne pièce en vrai, avec une ambiance vide-dressing XXL et ultra conviviale.', standOptions: premiumStands, occupiedSlots: ['10:00', '12:00'] },
  { id: 'lille-matcha', title: 'Matcha Social Club', category: 'matcha', type: 'Food & rencontres', city: 'Lille', location: 'Lille · Gare Saint Sauveur', coordinates: { lat: 50.631, lng: 3.0709 }, date: 'Dimanche 31 janvier', time: '11:30', image: image('photo-1515823064-d6e0c04616a7'), imageAlt: 'Matcha latte posé sur une table', description: 'Un dimanche pour goûter un bon matcha, chiner quelques pépites et rencontrer les personnes du quartier.', standOptions: regularStands, occupiedSlots: ['11:30'] },
  { id: 'paris-peau-neuve', title: 'Peau neuve, idées neuves', category: 'beaute', type: 'Beauté & marques', city: 'Paris', location: 'Paris · Canal Saint-Martin', coordinates: { lat: 48.872, lng: 2.366 }, date: 'Jeudi 4 février', time: '18:00', image: image('photo-1571781926291-c477ebfd024b'), imageAlt: 'Soin et accessoires de beauté', description: 'Un mini pop-up pour découvrir des marques indépendantes, parler routines et prendre le temps d’essayer.', standOptions: regularStands, occupiedSlots: ['18:00'] },
  { id: 'paris-archives-nocturne', title: 'Archives Nocturne', category: 'mode', type: 'Édition collector', city: 'Paris', location: 'Paris · Hôtel particulier', coordinates: { lat: 48.86, lng: 2.337 }, date: 'Vendredi 12 février', time: '18:00', image: image('photo-1496747611176-843222e1e57c'), imageAlt: 'Looks de mode dans un espace élégant', description: 'Une édition de nuit, en jauge limitée, dédiée aux pièces fortes et aux dressings les plus désirables.', standOptions: premiumStands, occupiedSlots: ['18:00', '20:00'] },
  { id: 'curly-mood-paris', title: 'Curly Mood — Good Hair Day', category: 'beaute', type: 'Marque invitée · édition illustrative', city: 'Paris', location: 'Paris · Le Marais', coordinates: { lat: 48.86, lng: 2.36 }, date: 'Samedi 20 février', time: '11:00', image: '/images/curly-mood.jpg', imageAlt: 'Campagne Curly Mood autour des cheveux bouclés', description: 'Une journée autour des cheveux bouclés, des routines simples et de la confiance en soi. Événement imaginé pour la présentation POP UP, sans partenariat officiel.', standOptions: regularStands, occupiedSlots: ['11:00'] },
  { id: 'paalm-paris', title: 'PAALM — Summer Skin Club', category: 'beaute', type: 'Marque invitée · édition illustrative', city: 'Paris', location: 'Paris · Le Marais', coordinates: { lat: 48.86, lng: 2.36 }, date: 'Samedi 27 février', time: '12:00', image: '/images/paalm-logo.webp', imageAlt: 'Logo PAALM Sunkissed Cosmetics', description: 'Un pop-up solaire autour des soins corps, des textures plaisir et de la routine glow. Événement imaginé pour la présentation POP UP, sans partenariat officiel.', standOptions: premiumStands, occupiedSlots: ['12:00', '16:00'] },
  { id: 'forme-paris', title: 'For Me — Cosmetics by Fabian', category: 'beaute', type: 'Cosmétiques · édition illustrative', city: 'Paris', location: 'Paris · Le Marais', coordinates: { lat: 48.86, lng: 2.36 }, date: 'Jeudi 4 mars', time: '18:30', image: '/images/forme-logo.jpeg', imageAlt: 'Logo For.me, marque cosmétique de Fabian', description: 'Une soirée beauté consacrée à For Me, la marque cosmétique de Fabian, pour découvrir ses produits et composer sa routine signature. Événement imaginé pour la présentation POP UP, sans partenariat officiel.', standOptions: regularStands, occupiedSlots: ['18:30'] },
  { id: 'vinted-influence-paris', title: 'Le dressing des créatrices', category: 'seconde-main', type: 'Dressing de créatrices · édition illustrative', city: 'Paris', location: 'Paris · La Villette', coordinates: { lat: 48.8937, lng: 2.3908 }, date: 'Samedi 13 mars', time: '10:00', image: image('photo-1529139574466-a303027c1d8b'), imageAlt: 'Looks de mode présentés sur des portants', description: 'Un grand dressing inspiré des vide-dressings d’influenceuses mode, avec des pièces fortes et des prix de seconde main. Événement fictif sans affiliation avec une personnalité.', standOptions: premiumStands, occupiedSlots: ['10:00', '12:00', '14:00'] },
  { id: 'joe-and-the-juice-paris', title: 'Joe & The Juice — Sunday Social', category: 'matcha', type: 'Food & communauté · édition illustrative', city: 'Paris', location: 'Paris · Saint-Honoré', coordinates: { lat: 48.865, lng: 2.328 }, date: 'Dimanche 21 mars', time: '11:00', image: image('photo-1495474472287-4d71bcdd2085'), imageAlt: 'Boisson fraîche et table de café', description: 'Un dimanche POP UP autour des jus, du café, de la musique et des rencontres. Événement imaginé pour la présentation, sans partenariat officiel.', standOptions: regularStands, occupiedSlots: ['11:00', '13:00'] },
  { id: 'essence-beauty-paris', title: 'essence — Color Playground', category: 'beaute', type: 'Beauté & makeup · édition illustrative', city: 'Paris', location: 'Paris · Le Marais', coordinates: { lat: 48.86, lng: 2.36 }, date: 'Samedi 27 mars', time: '12:00', image: '/images/essence-makeup.jpg', imageAlt: 'Produits de maquillage essence sur fond rose', description: 'Un playground beauté accessible et créatif pour tester des couleurs, composer son look et repartir avec ses essentiels. Événement imaginé pour la présentation, sans partenariat officiel.', standOptions: premiumStands, occupiedSlots: ['12:00', '14:00'] }
];
