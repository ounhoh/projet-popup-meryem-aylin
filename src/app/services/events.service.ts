import { Injectable, inject, signal } from '@angular/core';
import { isAuthSessionMissingError } from '@supabase/supabase-js';

import { Database } from '../data/database.types';
import { POP_UP_EVENTS, STANDARD_STAND_OPTIONS } from '../data/events.data';
import {
  EVENT_CATEGORY_LABELS,
  EventCategory,
  EventCity,
  EventCoordinates,
  PopUpEvent,
  isCoherentEventLocation,
  supportsStandRentalCategory
} from '../models/event.model';
import { SupabaseService } from './supabase.service';

export interface NewPopUpEvent {
  title: string;
  organizerName: string;
  category: EventCategory;
  city: EventCity;
  location: string;
  coordinates: EventCoordinates;
  standRentalEnabled: boolean;
  date: string;
  time: string;
  description: string;
  ticketPriceCents: number;
}

type EventRow = Database['public']['Tables']['events']['Row'];

@Injectable({ providedIn: 'root' })
export class EventsService {
  private readonly client = inject(SupabaseService).client;
  private readonly eventState = signal<PopUpEvent[]>(POP_UP_EVENTS);
  private loaded = false;
  private loadPromise: Promise<void> | null = null;

  readonly events = this.eventState.asReadonly();
  readonly loadError = signal<string | null>(null);

  loadEvents(): Promise<void> {
    if (this.loaded) {
      return Promise.resolve();
    }

    if (this.loadPromise) {
      return this.loadPromise;
    }

    this.loadError.set(null);
    this.loadPromise = this.fetchEvents();
    return this.loadPromise;
  }

  async createEvent(input: NewPopUpEvent): Promise<void> {
    const { data: { user }, error: userError } = await this.client.auth.getUser();
    if (userError && isAuthSessionMissingError(userError)) {
      throw new Error('Connecte-toi pour pouvoir publier un événement.');
    }
    if (userError) {
      throw new Error(`Impossible de vérifier la session : ${userError.message}`);
    }
    if (!user) {
      throw new Error('Connecte-toi pour pouvoir publier un événement.');
    }

    await this.loadEvents();
    const loadError = this.loadError();
    if (loadError) {
      throw new Error(loadError);
    }

    const location = input.location.includes(' · ')
      ? input.location.trim()
      : `${input.city} · ${input.location.trim()}`;
    if (!isCoherentEventLocation(input.city, location, input.coordinates)) {
      throw new Error('Choisis un quartier et un repère situés dans la ville sélectionnée.');
    }
    if (input.standRentalEnabled && !supportsStandRentalCategory(input.category)) {
      throw new Error('La location de stands est réservée aux événements mode, seconde main ou vente d’objets.');
    }

    const fallbackImage = POP_UP_EVENTS.find((event) => event.category === input.category)
      ?? POP_UP_EVENTS[0];
    if (!fallbackImage) {
      throw new Error('Aucune image par défaut n’est disponible pour cet événement.');
    }

    const { data, error } = await this.client
      .from('events')
      .insert({
        title: input.title,
        organizer_name: input.organizerName,
        category: input.category,
        type: EVENT_CATEGORY_LABELS[input.category],
        city: input.city,
        location,
        lat: input.coordinates.lat,
        lng: input.coordinates.lng,
        date: input.date,
        time: input.time,
        image: fallbackImage.image,
        image_alt: `${input.title} à ${input.city}`,
        description: input.description,
        ticket_price_cents: input.ticketPriceCents,
        stand_rental_enabled: input.standRentalEnabled,
        created_by: user.id
      })
      .select()
      .single();

    if (error) {
      throw new Error(`Impossible de publier l’événement : ${error.message}`);
    }

    this.eventState.update((events) => [...events, this.toPopUpEvent(data)]);
    this.loadError.set(null);
  }

  private async fetchEvents(): Promise<void> {
    try {
      const rows: EventRow[] = [];
      const pageSize = 1000;
      let total: number;
      do {
        const { data, error, count } = await this.client
          .from('events')
          .select('*', { count: 'exact' })
          .order('created_at', { ascending: false })
          .order('id', { ascending: false })
          .range(rows.length, rows.length + pageSize - 1);

        if (error) {
          this.loadError.set(
            `Impossible de charger les événements enregistrés. Vérifie que le script supabase/events.sql a été exécuté. Détail : ${error.message}`
          );
          return;
        }
        if (count === null || (data.length === 0 && rows.length < count)) {
          this.loadError.set('Impossible de charger la liste complète des événements enregistrés.');
          return;
        }
        total = count;
        rows.push(...data);
      } while (rows.length < total);

      const persistedEvents = rows.map((row) => this.toPopUpEvent(row));
      const persistedTitles = new Set(persistedEvents.map((event) => event.title));
      this.eventState.set([
        ...POP_UP_EVENTS.filter((event) => !persistedTitles.has(event.title)),
        ...persistedEvents
      ]);
      this.loaded = true;
    } catch (error) {
      this.loadError.set(
        error instanceof Error
          ? `Impossible de charger les événements enregistrés : ${error.message}`
          : 'Impossible de charger les événements enregistrés.'
      );
    } finally {
      this.loadPromise = null;
    }
  }

  private toPopUpEvent(row: EventRow): PopUpEvent {
    const coordinates = { lat: row.lat, lng: row.lng };
    if (!isCoherentEventLocation(row.city, row.location, coordinates)) {
      throw new Error(`L’emplacement enregistré pour « ${row.title} » n’est pas cohérent avec sa ville.`);
    }
    const standRentalEnabled = row.stand_rental_enabled && supportsStandRentalCategory(row.category);

    return {
      id: row.id,
      title: row.title,
      category: row.category,
      type: row.type,
      city: row.city,
      location: row.location,
      coordinates,
      date: this.toDisplayDate(row.date),
      dateIso: row.date,
      time: row.time,
      image: row.image,
      imageAlt: row.image_alt,
      description: row.description,
      createdBy: row.created_by ?? undefined,
      paymentEventId: row.id,
      ticketPriceCents: row.ticket_price_cents,
      standRentalEnabled,
      ...(standRentalEnabled ? { standOptions: STANDARD_STAND_OPTIONS } : {}),
      capacity: 40,
      initialRegistered: 0
    };
  }

  private toDisplayDate(date: string): string {
    const [year, month, day] = date.split('-').map(Number);
    if (!year || !month || !day) {
      return date;
    }

    const formatted = new Intl.DateTimeFormat('fr-FR', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    }).format(new Date(year, month - 1, day));
    return formatted.charAt(0).toUpperCase() + formatted.slice(1);
  }
}
