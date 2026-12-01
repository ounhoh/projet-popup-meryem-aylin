import { Injectable, inject } from '@angular/core';

import { SupabaseService } from './supabase.service';

@Injectable({ providedIn: 'root' })
export class PaymentsService {
  private readonly client = inject(SupabaseService).client;

  async hasPaid(userId: string, eventId: string): Promise<boolean> {
    const { data, error } = await this.client.from('payment_orders')
      .select('stripe_session_id').eq('user_id', userId).eq('event_id', eventId).limit(1);
    if (error) throw new Error(`Impossible de vérifier ta participation : ${error.message}`);
    return data.length > 0;
  }

  async paidEventIds(userId: string): Promise<Set<string>> {
    const ids = new Set<string>();
    const pageSize = 1000;
    let offset = 0;
    for (;;) {
      const { data, error, count } = await this.client.from('payment_orders')
        .select('event_id', { count: 'exact' }).eq('user_id', userId)
        .order('stripe_session_id').range(offset, offset + pageSize - 1);
      if (error) throw new Error(`Impossible de charger tes participations : ${error.message}`);
      if (count === null || (data.length === 0 && offset < count)) {
        throw new Error('Impossible de charger toutes tes participations.');
      }
      for (const row of data) ids.add(row.event_id);
      offset += data.length;
      if (offset >= count) return ids;
    }
  }
}
