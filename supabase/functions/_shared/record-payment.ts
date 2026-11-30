import { SupabaseClient } from 'npm:@supabase/supabase-js@2';
import Stripe from 'npm:stripe@17.7.0';

export async function recordPayment(client: SupabaseClient, session: Stripe.Checkout.Session): Promise<void> {
  const eventId = session.metadata?.event_id;
  const userId = session.metadata?.user_id;
  if (session.livemode || session.payment_status !== 'paid' ||
      !eventId || !userId || !session.amount_total || session.currency !== 'eur') {
    throw new Error('Session de paiement invalide ou incomplète.');
  }
  const { error } = await client.from('payment_orders').upsert({
    stripe_session_id: session.id,
    event_id: eventId,
    user_id: userId,
    amount_cents: session.amount_total,
    currency: session.currency
  }, { onConflict: 'stripe_session_id', ignoreDuplicates: true });
  if (error) throw error;
}
