import { createClient } from 'npm:@supabase/supabase-js@2';
import Stripe from 'npm:stripe@17.7.0';
import { recordPayment } from '../_shared/record-payment.ts';
import { recordSellerPayment } from '../_shared/seller-payment.ts';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (request.method !== 'POST') return json({ error: 'Méthode non autorisée.' }, 405);

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    const secretKey = Deno.env.get('STRIPE_SECRET_KEY');
    const siteUrl = Deno.env.get('SITE_URL');
    if (!supabaseUrl || !anonKey || !serviceKey || !secretKey?.startsWith('sk_test_') || !siteUrl) {
      throw new Error('Configuration du paiement test manquante ou invalide.');
    }
    const origin = new URL(siteUrl);
    if (origin.origin !== siteUrl.replace(/\/$/, '') ||
        (origin.protocol !== 'https:' && !(origin.protocol === 'http:' && origin.hostname === 'localhost'))) {
      throw new Error('SITE_URL doit être une origine HTTPS ou localhost.');
    }

    const authHeader = request.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) return json({ error: 'Connexion requise.' }, 401);
    const client = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authHeader } } });
    const admin = createClient(supabaseUrl, serviceKey);
    const { data: { user }, error: authError } = await client.auth.getUser(authHeader.slice(7));
    if (authError || !user) return json({ error: 'Connexion requise.' }, 401);

    const body = await request.json();
    const stripe = new Stripe(secretKey, { httpClient: Stripe.createFetchHttpClient() });
    if (typeof body.sessionId === 'string') {
      const session = await stripe.checkout.sessions.retrieve(body.sessionId);
      if (session.livemode || session.metadata?.user_id !== user.id) {
        return json({ error: 'Session introuvable.' }, 404);
      }
      if (session.payment_status === 'paid') {
        if (session.metadata?.kind === 'seller') await recordSellerPayment(admin, session);
        else await recordPayment(admin, session);
      }
      return json({ paid: session.payment_status === 'paid' });
    }
    if (typeof body.eventId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(body.eventId)) {
      return json({ error: 'Événement invalide.' }, 400);
    }
    const { data: event, error: eventError } = await client.from('events')
      .select('id, title, ticket_price_cents').eq('id', body.eventId).maybeSingle();
    if (eventError) throw eventError;
    if (!event || !Number.isInteger(event.ticket_price_cents) ||
        event.ticket_price_cents < 50 || event.ticket_price_cents > 99999999) {
      return json({ error: 'Paiement indisponible pour cet événement.' }, 400);
    }

    const { data: orders, error: ordersError } = await admin.from('payment_orders')
      .select('stripe_session_id').eq('user_id', user.id).eq('event_id', event.id).limit(1);
    if (ordersError) throw ordersError;
    if (orders.length) return json({ error: 'Tu as déjà payé pour cet événement.' }, 409);

    const newAttempt = () => ({
      user_id: user.id,
      event_id: event.id,
      attempt_id: crypto.randomUUID(),
      event_title: event.title,
      amount_cents: event.ticket_price_cents,
      site_origin: origin.origin,
      expires_at: Math.floor(Date.now() / 1000) + 3600,
      stripe_session_id: null
    });
    const { error: insertError } = await admin.from('checkout_attempts')
      .upsert(newAttempt(), { onConflict: 'user_id,event_id', ignoreDuplicates: true });
    if (insertError) throw insertError;

    for (let tries = 0; tries < 3; tries++) {
      const { data: attempt, error: attemptError } = await admin.from('checkout_attempts')
        .select('*').eq('user_id', user.id).eq('event_id', event.id).single();
      if (attemptError) throw attemptError;

      let expired = !attempt.stripe_session_id &&
        attempt.expires_at <= Math.floor(Date.now() / 1000) + 1800;
      if (attempt.stripe_session_id) {
        const existing = await stripe.checkout.sessions.retrieve(attempt.stripe_session_id);
        if (existing.payment_status === 'paid') {
          await recordPayment(admin, existing);
          return json({ error: 'Tu as déjà payé pour cet événement.' }, 409);
        }
        if (existing.status === 'open' && existing.url) return json({ url: existing.url });
        if (existing.status !== 'expired') {
          return json({ error: 'Ton paiement est en cours de vérification.' }, 409);
        }
        expired = true;
      }

      if (expired) {
        let update = admin.from('checkout_attempts')
          .update(newAttempt()).eq('user_id', user.id).eq('event_id', event.id)
          .eq('attempt_id', attempt.attempt_id);
        if (!attempt.stripe_session_id) update = update.is('stripe_session_id', null);
        const { data: updated, error: updateError } = await update.select('attempt_id').maybeSingle();
        if (updateError) throw updateError;
        if (!updated) continue;
        continue;
      }

      const session = await stripe.checkout.sessions.create({
        mode: 'payment',
        payment_method_types: ['card'],
        line_items: [{
          price_data: {
            currency: 'eur',
            unit_amount: attempt.amount_cents,
            product_data: { name: `Billet visiteur — ${attempt.event_title}` }
          },
          quantity: 1
        }],
        metadata: { event_id: event.id, user_id: user.id },
        expires_at: attempt.expires_at,
        success_url: `${attempt.site_origin}/paiement?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${attempt.site_origin}/paiement?annule=1`
      }, { idempotencyKey: attempt.attempt_id });
      if (!session.url) throw new Error('Stripe n’a pas fourni d’URL de paiement.');
      const { data: saved, error: saveError } = await admin.from('checkout_attempts')
        .update({ stripe_session_id: session.id }).eq('user_id', user.id).eq('event_id', event.id)
        .eq('attempt_id', attempt.attempt_id).select('attempt_id').maybeSingle();
      if (saveError) throw saveError;
      if (!saved) continue;
      return json({ url: session.url });
    }
    return json({ error: 'Une autre demande est en cours. Réessaie.' }, 409);
  } catch (error) {
    console.error('Erreur checkout :', error);
    return json({ error: 'Impossible de traiter la demande de paiement.' }, 500);
  }
});
