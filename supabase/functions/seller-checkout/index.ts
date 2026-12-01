import { createClient } from 'npm:@supabase/supabase-js@2';
import Stripe from 'npm:stripe@17.7.0';
import { recordPayment } from '../_shared/record-payment.ts';
import { expireSellerSession, recordSellerPayment } from '../_shared/seller-payment.ts';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

function isReservation(value: unknown): value is {
  status: 'pending' | 'paid' | 'expired';
  stripe_session_id: string | null;
  expires_at: number;
  attempt_id: string;
} {
  return typeof value === 'object' && value !== null &&
    'status' in value && (value.status === 'pending' || value.status === 'paid' || value.status === 'expired') &&
    'stripe_session_id' in value && (typeof value.stripe_session_id === 'string' || value.stripe_session_id === null) &&
    'expires_at' in value && typeof value.expires_at === 'number' &&
    'attempt_id' in value && typeof value.attempt_id === 'string';
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (request.method !== 'POST') return json({ error: 'Méthode non autorisée.' }, 405);
  try {
    const url = Deno.env.get('SUPABASE_URL');
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    const stripeKey = Deno.env.get('STRIPE_SECRET_KEY');
    const siteUrl = Deno.env.get('SITE_URL');
    if (!url || !anonKey || !serviceKey || !stripeKey?.startsWith('sk_test_') || !siteUrl) {
      throw new Error('Configuration du paiement test manquante.');
    }
    const origin = new URL(siteUrl);
    if (origin.origin !== siteUrl.replace(/\/$/, '') ||
        (origin.protocol !== 'https:' && !(origin.protocol === 'http:' && origin.hostname === 'localhost'))) {
      throw new Error('SITE_URL invalide.');
    }
    const auth = request.headers.get('Authorization');
    if (!auth?.startsWith('Bearer ')) return json({ error: 'Connexion requise.' }, 401);
    const client = createClient(url, anonKey, { global: { headers: { Authorization: auth } } });
    const admin = createClient(url, serviceKey);
    const { data: { user }, error: authError } = await client.auth.getUser(auth.slice(7));
    if (authError || !user) return json({ error: 'Connexion requise.' }, 401);
    const body = await request.json();
    if (typeof body.eventId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(body.eventId)) {
      return json({ error: 'Événement invalide.' }, 400);
    }
    const { data: event, error: eventError } = await client.from('events')
      .select('id,title,category,seller_space_count,created_by').eq('id', body.eventId).maybeSingle();
    if (eventError) throw eventError;
    if (!event || event.category !== 'seconde-main' || event.seller_space_count <= 0 || event.created_by === user.id) {
      return json({ error: 'Location indisponible pour cet événement.' }, 400);
    }
    const stripe = new Stripe(stripeKey, { httpClient: Stripe.createFetchHttpClient() });
    const { data: visitor, error: visitorError } = await admin.from('checkout_attempts')
      .select('attempt_id,stripe_session_id').eq('event_id', event.id).eq('user_id', user.id).maybeSingle();
    if (visitorError) throw visitorError;
    if (visitor?.stripe_session_id) {
      const session = await stripe.checkout.sessions.retrieve(visitor.stripe_session_id);
      if (session.payment_status === 'paid') await recordPayment(admin, session);
      else if (session.status === 'expired') {
        const { error } = await admin.from('checkout_attempts').delete().eq('event_id', event.id)
          .eq('user_id', user.id).eq('attempt_id', visitor.attempt_id).eq('stripe_session_id', session.id);
        if (error) throw error;
      }
    }
    const { data: pending, error: pendingError } = await admin.from('seller_space_reservations')
      .select('stripe_session_id').eq('event_id', event.id).eq('status', 'pending')
      .lt('expires_at', Math.floor(Date.now() / 1000)).not('stripe_session_id', 'is', null);
    if (pendingError) throw pendingError;
    for (const row of pending) {
      const session = await stripe.checkout.sessions.retrieve(row.stripe_session_id);
      if (session.payment_status === 'paid') await recordSellerPayment(admin, session);
      else if (session.status === 'expired') await expireSellerSession(admin, session);
    }
    const { data: reservation, error: reserveError } = await admin.rpc('reserve_seller_space', {
      p_event_id: event.id, p_user_id: user.id
    }).single();
    if (reserveError) {
      if (reserveError.code === 'P0001') return json({ error: reserveError.message }, 409);
      throw reserveError;
    }
    if (!isReservation(reservation)) throw new Error('Réservation invalide.');
    if (reservation.status === 'paid') return json({ error: 'Tu as déjà réservé un stand.' }, 409);
    if (reservation.stripe_session_id) {
      const session = await stripe.checkout.sessions.retrieve(reservation.stripe_session_id);
      if (session.payment_status === 'paid') {
        await recordSellerPayment(admin, session);
        return json({ error: 'Tu as déjà réservé un stand.' }, 409);
      }
      if (session.status === 'open' && session.url) return json({ url: session.url });
      if (session.status === 'expired') {
        await expireSellerSession(admin, session);
        return json({ error: 'La session a expiré. Réessaie.' }, 409);
      }
      return json({ error: 'Le paiement est en cours de vérification.' }, 409);
    }
    if (reservation.expires_at <= Math.floor(Date.now() / 1000) + 1800) {
      throw new Error('Session non créée à temps : intervention nécessaire pour vérifier la réservation.');
    }
    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      payment_method_types: ['card'],
      line_items: [{ price_data: { currency: 'eur', unit_amount: 3000,
        product_data: { name: `Stand classique 2 m² — ${event.title}` } }, quantity: 1 }],
      metadata: { kind: 'seller', event_id: event.id, user_id: user.id, attempt_id: reservation.attempt_id },
      expires_at: reservation.expires_at,
      success_url: `${origin.origin}/paiement?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin.origin}/paiement?annule=1`
    }, { idempotencyKey: reservation.attempt_id });
    if (!session.url) throw new Error('Stripe n’a pas fourni d’URL.');
    const { data: saved, error: saveError } = await admin.from('seller_space_reservations')
      .update({ stripe_session_id: session.id }).eq('event_id', event.id).eq('user_id', user.id)
      .eq('attempt_id', reservation.attempt_id).eq('status', 'pending').select('event_id').maybeSingle();
    if (saveError) throw saveError;
    if (!saved) return json({ error: 'Réservation en cours de vérification. Réessaie.' }, 409);
    return json({ url: session.url });
  } catch (error) {
    console.error('Erreur paiement vendeur :', error);
    return json({ error: 'Impossible de démarrer la location du stand.' }, 500);
  }
});
