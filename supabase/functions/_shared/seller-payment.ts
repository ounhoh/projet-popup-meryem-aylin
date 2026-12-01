import { SupabaseClient } from 'npm:@supabase/supabase-js@2';
import Stripe from 'npm:stripe@17.7.0';

export async function recordSellerPayment(client: SupabaseClient, session: Stripe.Checkout.Session): Promise<void> {
  const { event_id: eventId, user_id: userId, attempt_id: attemptId } = session.metadata ?? {};
  if (session.livemode || session.payment_status !== 'paid' || session.currency !== 'eur' ||
      session.amount_total !== 3000 || !eventId || !userId || !attemptId) {
    throw new Error('Paiement vendeur invalide.');
  }
  const { data, error } = await client.from('seller_space_reservations')
    .update({ status: 'paid', stripe_session_id: session.id })
    .eq('event_id', eventId).eq('user_id', userId).eq('attempt_id', attemptId)
    .eq('status', 'pending').or(`stripe_session_id.is.null,stripe_session_id.eq.${session.id}`)
    .select('event_id').maybeSingle();
  if (error) throw error;
  if (data) return;
  const { data: existing, error: existingError } = await client.from('seller_space_reservations')
    .select('event_id').eq('event_id', eventId).eq('user_id', userId)
    .eq('attempt_id', attemptId).eq('status', 'paid').eq('stripe_session_id', session.id).maybeSingle();
  if (existingError) throw existingError;
  if (!existing) throw new Error('Réservation vendeur introuvable.');
}

export async function expireSellerSession(client: SupabaseClient, session: Stripe.Checkout.Session): Promise<void> {
  const { event_id: eventId, user_id: userId, attempt_id: attemptId } = session.metadata ?? {};
  if (session.livemode || session.status !== 'expired' || !eventId || !userId || !attemptId) {
    throw new Error('Session vendeur expirée invalide.');
  }
  const { error } = await client.from('seller_space_reservations')
    .update({ status: 'expired', stripe_session_id: session.id })
    .eq('event_id', eventId).eq('user_id', userId).eq('attempt_id', attemptId)
    .eq('status', 'pending').or(`stripe_session_id.is.null,stripe_session_id.eq.${session.id}`);
  if (error) throw error;
}
