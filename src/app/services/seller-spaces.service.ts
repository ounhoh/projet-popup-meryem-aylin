import { Injectable, inject } from '@angular/core';

import { SupabaseService } from './supabase.service';

@Injectable({ providedIn: 'root' })
export class SellerSpacesService {
  private readonly client = inject(SupabaseService).client;

  async status(eventId: string, userId: string | null): Promise<{ available: number; status: 'pending' | 'paid' | 'expired' | null }> {
    const [availability, reservation] = await Promise.all([
      this.client.from('seller_space_availability').select('available').eq('event_id', eventId).maybeSingle(),
      userId ? this.client.from('seller_space_reservations').select('status')
        .eq('event_id', eventId).eq('user_id', userId).maybeSingle()
        : Promise.resolve({ data: null, error: null })
    ]);
    if (availability.error || reservation.error || !availability.data) {
      throw new Error('Impossible de vérifier les stands disponibles.');
    }
    return { available: availability.data.available, status: reservation.data?.status ?? null };
  }

  async paidEventIds(userId: string): Promise<Set<string>> {
    const ids = new Set<string>();
    let offset = 0;
    for (;;) {
      const { data, error, count } = await this.client.from('seller_space_reservations')
        .select('event_id', { count: 'exact' }).eq('user_id', userId).eq('status', 'paid')
        .order('event_id').range(offset, offset + 999);
      if (error || count === null || (data.length === 0 && offset < count)) {
        throw new Error('Impossible de charger tes événements vendeur.');
      }
      for (const row of data) ids.add(row.event_id);
      offset += data.length;
      if (offset >= count) return ids;
    }
  }
}
