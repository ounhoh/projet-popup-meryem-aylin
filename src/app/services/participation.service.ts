import { Injectable, effect, inject, signal } from '@angular/core';

import { PopUpEvent, StandOption } from '../models/event.model';
import { AuthService } from './auth.service';
import { SupabaseService } from './supabase.service';

export type RegistrationStatus = 'confirmed' | 'waitlist';

@Injectable({ providedIn: 'root' })
export class ParticipationService {
  private readonly client = inject(SupabaseService).client;
  private readonly auth = inject(AuthService);

  private readonly confirmedByEvent = signal<Record<string, number>>({});
  private readonly waitlistByEvent = signal<Record<string, number>>({});
  private readonly standReservedByKey = signal<Record<string, number>>({});
  private readonly userRegistrations = signal<Record<string, RegistrationStatus>>({});
  private loaded = false;
  private loadPromise: Promise<void> | null = null;
  readonly loadError = signal<string | null>(null);

  constructor() {
    effect(() => {
      this.auth.user();
      this.loaded = false;
      this.userRegistrations.set({});
      void this.loadState();
    });
  }

  loadState(): Promise<void> {
    if (this.loaded) {
      return Promise.resolve();
    }
    if (this.loadPromise) {
      return this.loadPromise;
    }
    this.loadPromise = this.fetchParticipationState();
    return this.loadPromise;
  }

  getCapacity(event: PopUpEvent): number {
    return event.capacity ?? 40;
  }

  getRemainingSpots(event: PopUpEvent): number {
    const capacity = this.getCapacity(event);
    const baseRegistered = event.initialRegistered ?? 0;
    const supabaseConfirmed = this.confirmedByEvent()[event.id] ?? 0;
    return Math.max(0, capacity - (baseRegistered + supabaseConfirmed));
  }

  isFull(event: PopUpEvent): boolean {
    return this.getRemainingSpots(event) === 0;
  }

  getWaitlistCount(eventId: string): number {
    return this.waitlistByEvent()[eventId] ?? 0;
  }

  getUserRegistrationStatus(eventId: string): RegistrationStatus | null {
    return this.userRegistrations()[eventId] ?? null;
  }

  getStandAvailable(eventId: string, stand: StandOption): number {
    const reserved = this.standReservedByKey()[this.standKey(eventId, stand.label)] ?? 0;
    return Math.max(0, stand.available - reserved);
  }

  async registerForEvent(event: PopUpEvent, name: string, email: string): Promise<void> {
    if (!event.createdBy || event.ticketPriceCents !== 0) {
      throw new Error('Inscription indisponible pour cet événement.');
    }
    if (this.isFull(event)) {
      throw new Error('Cet événement est complet. Tu peux rejoindre la liste d’attente.');
    }

    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanName || !cleanEmail) {
      throw new Error('Indique ton prénom et ton email pour confirmer ton inscription.');
    }

    const userId = this.auth.user()?.id ?? null;
    const { error } = await this.client.from('event_registrations').insert({
      event_id: event.id,
      user_id: userId,
      participant_name: cleanName,
      participant_email: cleanEmail,
      status: 'confirmed'
    });

    if (error) {
      if (error.code === '23505') {
        throw new Error('Tu es déjà inscrit ou sur la liste d’attente pour cet événement.');
      }
      throw new Error(`Impossible d’enregistrer ton inscription dans Supabase : ${error.message}`);
    }

    this.confirmedByEvent.update((prev) => ({
      ...prev,
      [event.id]: (prev[event.id] ?? 0) + 1
    }));
    this.userRegistrations.update((prev) => ({ ...prev, [event.id]: 'confirmed' }));
  }

  async joinWaitlist(event: PopUpEvent, name: string, email: string): Promise<void> {
    if (!event.createdBy || event.ticketPriceCents !== 0 || !event.capacity || !this.isFull(event)) {
      throw new Error('Liste d’attente indisponible pour cet événement.');
    }
    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanName || !cleanEmail) {
      throw new Error('Indique ton prénom et ton email pour rejoindre la liste d’attente.');
    }

    const userId = this.auth.user()?.id ?? null;
    const { error } = await this.client.from('event_registrations').insert({
      event_id: event.id,
      user_id: userId,
      participant_name: cleanName,
      participant_email: cleanEmail,
      status: 'waitlist'
    });

    if (error) {
      if (error.code === '23505') {
        throw new Error('Tu es déjà enregistrée pour cet événement.');
      }
      throw new Error(`Impossible de rejoindre la liste d’attente dans Supabase : ${error.message}`);
    }

    this.waitlistByEvent.update((prev) => ({
      ...prev,
      [event.id]: (prev[event.id] ?? 0) + 1
    }));
    this.userRegistrations.update((prev) => ({ ...prev, [event.id]: 'waitlist' }));
  }

  async reserveStand(
    event: PopUpEvent,
    stand: StandOption,
    exhibitorName: string,
    exhibitorEmail: string,
    brandName: string
  ): Promise<void> {
    if (this.getStandAvailable(event.id, stand) <= 0) {
      throw new Error('Ce stand est déjà loué et n’est plus disponible.');
    }

    const cleanName = exhibitorName.trim();
    const cleanEmail = exhibitorEmail.trim().toLowerCase();
    const cleanBrand = brandName.trim();
    if (!cleanName || !cleanEmail || !cleanBrand) {
      throw new Error('Complète ton nom, ton email et le nom de ta marque pour réserver ce stand.');
    }

    const userId = this.auth.user()?.id ?? null;
    const { error } = await this.client.from('stand_reservations').insert({
      event_id: event.id,
      stand_label: stand.label,
      stand_size: stand.size,
      stand_price_eur: stand.price,
      user_id: userId,
      exhibitor_name: cleanName,
      exhibitor_email: cleanEmail,
      brand_name: cleanBrand
    });

    if (error) {
      throw new Error(`Impossible de réserver le stand dans Supabase : ${error.message}`);
    }

    const key = this.standKey(event.id, stand.label);
    this.standReservedByKey.update((prev) => ({
      ...prev,
      [key]: (prev[key] ?? 0) + 1
    }));
  }

  private async fetchParticipationState(): Promise<void> {
    const userId = this.auth.user()?.id;
    try {
      const currentUser = this.auth.user();
      const [regResult, standResult, ownResult] = await Promise.all([
        this.client.from('event_registration_counts').select('event_id, status, total'),
        this.client
          .from('stand_reservation_counts')
          .select('event_id, stand_label, total'),
        currentUser ? this.client.from('event_registrations')
          .select('event_id, user_id, status').eq('user_id', currentUser.id)
          : Promise.resolve({ data: [], error: null })
      ]);

      if (regResult.error || standResult.error || ownResult.error) {
        throw new Error('Impossible de charger les inscriptions. Vérifie la configuration Supabase.');
      }
      if (regResult.data && standResult.data && ownResult.data) {
        const confirmed: Record<string, number> = {};
        const waitlist: Record<string, number> = {};
        const userRegs: Record<string, RegistrationStatus> = {};

        for (const row of regResult.data) {
          if (row.status === 'confirmed') {
            confirmed[row.event_id] = row.total;
          } else if (row.status === 'waitlist') {
            waitlist[row.event_id] = row.total;
          }
        }
        for (const row of ownResult.data) userRegs[row.event_id] = row.status;
        this.confirmedByEvent.set(confirmed);
        this.waitlistByEvent.set(waitlist);
        if (this.auth.user()?.id === currentUser?.id) this.userRegistrations.set(userRegs);
        const stands: Record<string, number> = {};
        for (const row of standResult.data) {
          const key = this.standKey(row.event_id, row.stand_label);
          stands[key] = row.total;
        }
        this.standReservedByKey.set(stands);
      }

      this.loaded = true;
      this.loadError.set(null);
    } catch (error) {
      this.loadError.set(error instanceof Error ? error.message : 'Impossible de charger les inscriptions.');
    } finally {
      this.loadPromise = null;
      if (this.auth.user()?.id !== userId) {
        this.loaded = false;
        void this.loadState();
      }
    }
  }

  private standKey(eventId: string, standLabel: string): string {
    return `${eventId}::${standLabel}`;
  }
}
