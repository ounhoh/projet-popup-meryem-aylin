import { Injectable, inject, signal } from '@angular/core';

import { Database } from '../data/database.types';
import { PopUpEvent, StandOption } from '../models/event.model';
import { AuthService } from './auth.service';
import { SupabaseService } from './supabase.service';

export type RegistrationStatus = 'confirmed' | 'waitlist';

export type MyEventRegistration =
  | { eventId: string; status: 'confirmed'; createdAt: string }
  | { eventId: string; status: 'waitlist'; createdAt: string; rank: number; totalWaiting: number };

type MyRegistrationRow = Pick<
  Database['public']['Tables']['event_registrations']['Row'],
  'id' | 'event_id' | 'user_id' | 'participant_email' | 'status' | 'created_at'
>;
type WaitlistPositionRow = Pick<MyRegistrationRow, 'id' | 'event_id' | 'created_at'>;

interface RegistrationRow {
  event_id: string;
  user_id: string | null;
  participant_email: string;
  status: RegistrationStatus;
}

interface StandReservationRow {
  event_id: string;
  stand_label: string;
}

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

  async loadMyRegistrations(userId: string, email: string | null): Promise<MyEventRegistration[]> {
    const columns = 'id, event_id, user_id, participant_email, status, created_at';
    const { data: byUserId, error: userError } = await this.client
      .from('event_registrations')
      .select(columns)
      .eq('user_id', userId)
      .order('created_at', { ascending: true })
      .order('id', { ascending: true });

    if (userError) {
      throw new Error(`Impossible de charger tes inscriptions : ${userError.message}`);
    }

    let byEmail: MyRegistrationRow[] = [];
    if (email) {
      const { data, error } = await this.client
        .from('event_registrations')
        .select(columns)
        .eq('participant_email', email.toLowerCase())
        .order('created_at', { ascending: true })
        .order('id', { ascending: true });
      if (error) {
        throw new Error(`Impossible de charger tes inscriptions : ${error.message}`);
      }
      byEmail = data;
    }

    const rowsById = new Map<string, MyRegistrationRow>();
    for (const row of [...byUserId, ...byEmail]) {
      rowsById.set(row.id, row);
    }

    const registrationsByEvent = new Map<string, MyRegistrationRow[]>();
    for (const row of rowsById.values()) {
      const eventRows = registrationsByEvent.get(row.event_id) ?? [];
      eventRows.push(row);
      registrationsByEvent.set(row.event_id, eventRows);
    }

    const confirmed: MyEventRegistration[] = [];
    const waitingRows: MyRegistrationRow[] = [];
    for (const [eventId, eventRows] of registrationsByEvent) {
      eventRows.sort((first, second) =>
        first.created_at.localeCompare(second.created_at) || first.id.localeCompare(second.id)
      );
      const confirmedRow = eventRows.find((row) => row.status === 'confirmed');
      if (confirmedRow) {
        confirmed.push({
          eventId,
          status: 'confirmed',
          createdAt: confirmedRow.created_at
        });
        continue;
      }

      const waitingRow = eventRows.find((row) => row.status === 'waitlist');
      if (waitingRow) {
        waitingRows.push(waitingRow);
      }
    }

    if (waitingRows.length === 0) {
      return confirmed;
    }

    const eventIds = [...new Set(waitingRows.map((row) => row.event_id))];
    const queueRows = await this.loadWaitlistPositions(eventIds);
    const rowsByEvent = new Map<string, WaitlistPositionRow[]>();
    for (const row of queueRows) {
      const eventRows = rowsByEvent.get(row.event_id) ?? [];
      eventRows.push(row);
      rowsByEvent.set(row.event_id, eventRows);
    }

    const waiting: MyEventRegistration[] = [];
    for (const ownRow of waitingRows) {
      const queue = rowsByEvent.get(ownRow.event_id) ?? [];
      const index = queue.findIndex((row) => row.id === ownRow.id);
      if (index < 0) {
        const { data: latest, error } = await this.client
          .from('event_registrations')
          .select(columns)
          .eq('id', ownRow.id)
          .maybeSingle();
        if (error) {
          throw new Error(`Impossible d’actualiser ta liste d’attente : ${error.message}`);
        }
        if (!latest) {
          continue;
        }
        if (latest.status === 'confirmed') {
          confirmed.push({
            eventId: latest.event_id,
            status: 'confirmed',
            createdAt: latest.created_at
          });
          continue;
        }
        throw new Error('La liste d’attente vient de changer. Actualise tes événements pour voir ton rang.');
      }

      waiting.push({
        eventId: ownRow.event_id,
        status: 'waitlist',
        createdAt: ownRow.created_at,
        rank: index + 1,
        totalWaiting: queue.length
      });
    }

    return [...confirmed, ...waiting];
  }

  async registerForEvent(event: PopUpEvent, name: string, email: string): Promise<void> {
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
      this.throwSupabaseError(error, 'confirmer ton inscription');
    }

    this.confirmedByEvent.update((prev) => ({
      ...prev,
      [event.id]: (prev[event.id] ?? 0) + 1
    }));
    this.userRegistrations.update((prev) => ({ ...prev, [event.id]: 'confirmed' }));
  }

  async joinWaitlist(event: PopUpEvent, name: string, email: string): Promise<void> {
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
      this.throwSupabaseError(error, 'rejoindre la liste d’attente');
    }

    this.waitlistByEvent.update((prev) => ({
      ...prev,
      [event.id]: (prev[event.id] ?? 0) + 1
    }));
    this.userRegistrations.update((prev) => ({ ...prev, [event.id]: 'waitlist' }));
  }

  async cancelRegistration(eventId: string): Promise<void> {
    const { data, error } = await this.client.rpc('cancel_event_registration', {
      p_event_id: eventId
    });
    if (error) {
      this.throwSupabaseError(error, 'annuler ton inscription');
    }
    if (!data) {
      throw new Error('Aucune inscription active trouvée pour cet événement.');
    }

    const status = this.userRegistrations()[eventId];
    if (status === 'confirmed') {
      this.confirmedByEvent.update((previous) => ({
        ...previous,
        [eventId]: Math.max(0, (previous[eventId] ?? 0) - 1)
      }));
    } else if (status === 'waitlist') {
      this.waitlistByEvent.update((previous) => ({
        ...previous,
        [eventId]: Math.max(0, (previous[eventId] ?? 0) - 1)
      }));
    }

    this.userRegistrations.update((previous) => {
      const updated = { ...previous };
      delete updated[eventId];
      return updated;
    });
  }

  async reserveStand(
    event: PopUpEvent,
    stand: StandOption,
    renterName: string,
    renterEmail: string
  ): Promise<void> {
    if (this.getStandAvailable(event.id, stand) <= 0) {
      throw new Error('Ce stand est déjà loué et n’est plus disponible.');
    }

    const cleanName = renterName.trim();
    const cleanEmail = renterEmail.trim().toLowerCase();
    if (!cleanName || !cleanEmail) {
      throw new Error('Indique ton nom et ton adresse e-mail pour réserver ce stand.');
    }

    const userId = this.auth.user()?.id ?? null;
    const { error } = await this.client.from('stand_reservations').insert({
      event_id: event.id,
      stand_label: stand.label,
      stand_size: stand.size,
      stand_price_eur: stand.price,
      user_id: userId,
      exhibitor_name: cleanName,
      exhibitor_email: cleanEmail
    });

    if (error) {
      this.throwSupabaseError(error, 'réserver le stand');
    }

    const key = this.standKey(event.id, stand.label);
    this.standReservedByKey.update((prev) => ({
      ...prev,
      [key]: (prev[key] ?? 0) + 1
    }));
  }

  private async fetchParticipationState(): Promise<void> {
    try {
      const [regResult, standResult] = await Promise.all([
        this.client
          .from('event_registrations')
          .select('event_id, user_id, participant_email, status'),
        this.client
          .from('stand_reservations')
          .select('event_id, stand_label')
      ]);

      if (!regResult.error && regResult.data) {
        const confirmed: Record<string, number> = {};
        const waitlist: Record<string, number> = {};
        const userRegs: Record<string, RegistrationStatus> = {};
        const currentUser = this.auth.user();
        const currentEmail = currentUser?.email?.toLowerCase();

        for (const row of regResult.data as RegistrationRow[]) {
          if (row.status === 'confirmed') {
            confirmed[row.event_id] = (confirmed[row.event_id] ?? 0) + 1;
          } else if (row.status === 'waitlist') {
            waitlist[row.event_id] = (waitlist[row.event_id] ?? 0) + 1;
          }
          if (
            (currentUser && row.user_id === currentUser.id) ||
            (currentEmail && row.participant_email.toLowerCase() === currentEmail)
          ) {
            userRegs[row.event_id] = row.status;
          }
        }
        this.confirmedByEvent.set(confirmed);
        this.waitlistByEvent.set(waitlist);
        this.userRegistrations.set(userRegs);
      }

      if (!standResult.error && standResult.data) {
        const stands: Record<string, number> = {};
        for (const row of standResult.data as StandReservationRow[]) {
          const key = this.standKey(row.event_id, row.stand_label);
          stands[key] = (stands[key] ?? 0) + 1;
        }
        this.standReservedByKey.set(stands);
      }

      this.loaded = true;
    } catch {
      // Keep base catalog state if Supabase tables haven't been migrated yet.
    } finally {
      this.loadPromise = null;
    }
  }

  private throwSupabaseError(error: { code: string; message: string }, action: string): never {
    if (error.code === 'PGRST205') {
      throw new Error(
        'Les tables d’inscription et de location de stands ne sont pas configurées dans Supabase. ' +
        'Exécute ou réexécute supabase/registrations_and_stands.sql dans le SQL Editor, puis réessaie.'
      );
    }

    throw new Error(`Impossible de ${action} dans Supabase : ${error.message}`);
  }

  private async loadWaitlistPositions(eventIds: string[]): Promise<WaitlistPositionRow[]> {
    const pageSize = 1000;
    const rows: WaitlistPositionRow[] = [];
    let total = 0;

    do {
      const { data, error, count } = await this.client
        .from('event_registrations')
        .select('id, event_id, created_at', { count: 'exact' })
        .eq('status', 'waitlist')
        .in('event_id', eventIds)
        .order('created_at', { ascending: true })
        .order('id', { ascending: true })
        .range(rows.length, rows.length + pageSize - 1);

      if (error) {
        throw new Error(`Impossible de calculer le rang de ta liste d’attente : ${error.message}`);
      }
      if (count === null || (data.length === 0 && rows.length < count)) {
        throw new Error('Impossible de charger toutes les personnes inscrites sur la liste d’attente.');
      }

      total = count;
      rows.push(...data);
    } while (rows.length < total);

    return rows;
  }

  private standKey(eventId: string, standLabel: string): string {
    return `${eventId}::${standLabel}`;
  }
}
