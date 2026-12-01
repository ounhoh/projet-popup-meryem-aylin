export type EventCategory = 'matcha' | 'mode' | 'beaute' | 'seconde-main' | 'autre';

export interface EventCoordinates {
  lat: number;
  lng: number;
}

export const EVENT_CITIES = ['Paris', 'Lyon', 'Bordeaux', 'Lille', 'Marseille'] as const;

export type EventCity = typeof EVENT_CITIES[number];

export const EVENT_CITY_COORDINATES: Record<EventCity, EventCoordinates> = {
  Paris: { lat: 48.8566, lng: 2.3522 },
  Lyon: { lat: 45.764, lng: 4.8357 },
  Bordeaux: { lat: 44.8378, lng: -0.5792 },
  Lille: { lat: 50.6292, lng: 3.0573 },
  Marseille: { lat: 43.2965, lng: 5.3698 }
};

export interface StandOption {
  label: string;
  size: string;
  price: number;
  total: number;
  available: number;
}

export interface EventReview {
  id: string;
  author: string;
  rating: number;
  comment: string;
  dateLabel: string;
  photoUrl?: string;
  photoAlt?: string;
  isDemo: boolean;
}

export interface PopUpEvent {
  id: string;
  title: string;
  category: EventCategory;
  type: string;
  city: string;
  location: string;
  coordinates: EventCoordinates;
  date: string;
  dateIso?: string;
  time: string;
  image: string;
  imageAlt: string;
  description: string;
  createdBy?: string;
  ticketPriceCents?: number | null;
  sellerSpaceCount?: number;
  capacity?: number;
  initialRegistered?: number;
  standOptions?: StandOption[];
  occupiedSlots?: string[];
  reviews?: EventReview[];
}

export const EVENT_CATEGORY_LABELS: Record<EventCategory, string> = {
  matcha: 'Matcha & food',
  mode: 'Mode',
  beaute: 'Beauté',
  'seconde-main': 'Seconde main',
  autre: 'Autre'
};
