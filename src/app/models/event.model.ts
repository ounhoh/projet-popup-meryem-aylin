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

const EVENT_CITY_BOUNDS: Record<EventCity, { minLat: number; maxLat: number; minLng: number; maxLng: number }> = {
  Paris: { minLat: 48.70, maxLat: 49, minLng: 2.1, maxLng: 2.6 },
  Lyon: { minLat: 45.6, maxLat: 45.9, minLng: 4.6, maxLng: 5.1 },
  Bordeaux: { minLat: 44.7, maxLat: 45, minLng: -0.8, maxLng: -0.4 },
  Lille: { minLat: 50.5, maxLat: 50.8, minLng: 2.8, maxLng: 3.3 },
  Marseille: { minLat: 43.1, maxLat: 43.5, minLng: 5.1, maxLng: 5.6 }
};

export function isEventCity(city: string): city is EventCity {
  return EVENT_CITIES.some((knownCity) => knownCity === city);
}

export function isCoordinateInCity(city: string, coordinates: EventCoordinates): boolean {
  if (!isEventCity(city) || !Number.isFinite(coordinates.lat) || !Number.isFinite(coordinates.lng)) {
    return false;
  }

  const bounds = EVENT_CITY_BOUNDS[city];
  return coordinates.lat >= bounds.minLat &&
    coordinates.lat <= bounds.maxLat &&
    coordinates.lng >= bounds.minLng &&
    coordinates.lng <= bounds.maxLng;
}

export function isCoherentEventLocation(
  city: string,
  location: string,
  coordinates: EventCoordinates
): boolean {
  const locationCity = location.split(' · ', 1)[0].trim();
  return isEventCity(city) &&
    location.trim().length > 0 &&
    (!location.includes(' · ') || locationCity.toLocaleLowerCase() === city.toLocaleLowerCase()) &&
    isCoordinateInCity(city, coordinates);
}

export function isEventInPast(eventDate: string | undefined): boolean {
  if (!eventDate || !/^\d{4}-\d{2}-\d{2}$/.test(eventDate)) {
    return false;
  }

  const today = new Date();
  const localDate = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, '0'),
    String(today.getDate()).padStart(2, '0')
  ].join('-');
  return eventDate < localDate;
}

export function supportsStandRentalCategory(category: EventCategory): boolean {
  return category === 'mode' || category === 'seconde-main' || category === 'autre';
}

export function canRentStands(event: Pick<PopUpEvent, 'category' | 'standRentalEnabled'>): boolean {
  return event.standRentalEnabled === true && supportsStandRentalCategory(event.category);
}

export interface StandOption {
  label: string;
  size: string;
  price: number;
  total: number;
  available: number;
}

export interface EventReview {
  id: string;
  eventId: string;
  author: string;
  rating: number;
  comment: string;
  dateLabel: string;
  createdAt: string;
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
  paymentEventId?: string;
  ticketPriceCents?: number | null;
  standRentalEnabled?: boolean;
  capacity?: number;
  initialRegistered?: number;
  standOptions?: StandOption[];
  occupiedSlots?: string[];
}

export const EVENT_CATEGORY_LABELS: Record<EventCategory, string> = {
  matcha: 'Matcha & food',
  mode: 'Mode',
  beaute: 'Beauté',
  'seconde-main': 'Seconde main',
  autre: 'Autre'
};
