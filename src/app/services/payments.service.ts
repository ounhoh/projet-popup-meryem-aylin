import { Injectable, inject, signal } from '@angular/core';

import { SupabaseService } from './supabase.service';

@Injectable({ providedIn: 'root' })
export class PaymentsService {
  private readonly client = inject(SupabaseService).client;
  readonly cancellationSchemaAvailable = signal(true);

  async participationStatus(userId: string, eventId: string): Promise<'paid' | 'cancelled' | 'unpaid'> {
    const [payment, cancellation] = await Promise.all([
      this.client.from('payment_orders')
        .select('stripe_session_id').eq('user_id', userId).eq('event_id', eventId).limit(1),
      this.client.from('event_participation_cancellations')
        .select('event_id').eq('user_id', userId).eq('event_id', eventId).limit(1)
    ]);

    if (payment.error) {
      throw new Error(`Impossible de vérifier ta participation : ${payment.error.message}`);
    }
    if (cancellation.error) {
      if (this.isMissingCancellationSchema(cancellation.error)) {
        this.cancellationSchemaAvailable.set(false);
        return payment.data.length > 0 ? 'paid' : 'unpaid';
      }
      throw new Error(`Impossible de vérifier l’annulation de ta participation : ${cancellation.error.message}`);
    }
    this.cancellationSchemaAvailable.set(true);
    if (cancellation.data.length > 0) return 'cancelled';
    return payment.data.length > 0 ? 'paid' : 'unpaid';
  }

  async cancelPaidParticipation(eventId: string): Promise<void> {
    const { error } = await this.client.rpc('cancel_paid_participation', { p_event_id: eventId });
    if (error) {
      if (this.isMissingCancellationSchema(error)) {
        this.cancellationSchemaAvailable.set(false);
        throw new Error('La migration d’annulation des participations payées doit d’abord être appliquée dans Supabase.');
      }
      throw new Error(`Impossible d’annuler ta participation : ${error.message}`);
    }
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
      if (offset >= count) break;
    }

    const cancelledIds = new Set<string>();
    offset = 0;
    for (;;) {
      const { data, error, count } = await this.client.from('event_participation_cancellations')
        .select('event_id', { count: 'exact' }).eq('user_id', userId)
        .order('event_id').range(offset, offset + pageSize - 1);
      if (error) {
        if (this.isMissingCancellationSchema(error)) {
          this.cancellationSchemaAvailable.set(false);
          return ids;
        }
        throw new Error(`Impossible de charger tes annulations : ${error.message}`);
      }
      if (count === null || (data.length === 0 && offset < count)) {
        throw new Error('Impossible de charger toutes tes annulations.');
      }
      for (const row of data) cancelledIds.add(row.event_id);
      offset += data.length;
      if (offset >= count) break;
    }

    for (const eventId of cancelledIds) ids.delete(eventId);
    this.cancellationSchemaAvailable.set(true);
    return ids;
  }

  private isMissingCancellationSchema(error: { code?: string; message: string }): boolean {
    return error.code === 'PGRST205'
      || error.code === 'PGRST202'
      || error.message.includes("Could not find the table 'public.event_participation_cancellations'")
      || error.message.includes('Could not find the function public.cancel_paid_participation');
  }
}
