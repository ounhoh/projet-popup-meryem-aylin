import { createClient } from 'npm:@supabase/supabase-js@2';
import Stripe from 'npm:stripe@17.7.0';
import { recordPayment } from '../_shared/record-payment.ts';
import { expireSellerSession, recordSellerPayment } from '../_shared/seller-payment.ts';

Deno.serve(async (request) => {
  if (request.method !== 'POST') return new Response('Méthode non autorisée.', { status: 405 });
  const secretKey = Deno.env.get('STRIPE_SECRET_KEY');
  const webhookSecret = Deno.env.get('STRIPE_WEBHOOK_SECRET');
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const signature = request.headers.get('stripe-signature');
  if (!secretKey?.startsWith('sk_test_') || !webhookSecret || !supabaseUrl || !serviceKey) {
    console.error('Configuration du webhook test manquante.');
    return new Response('Configuration invalide.', { status: 500 });
  }
  if (!signature) return new Response('Signature manquante.', { status: 400 });

  const stripe = new Stripe(secretKey, { httpClient: Stripe.createFetchHttpClient() });
  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(
      await request.text(), signature, webhookSecret, undefined, Stripe.createSubtleCryptoProvider()
    );
  } catch (error) {
    console.error('Signature webhook invalide :', error);
    return new Response('Signature invalide.', { status: 400 });
  }
  if (event.livemode) return new Response('Mode réel interdit.', { status: 400 });
  if (event.type === 'checkout.session.expired' && event.data.object.metadata?.kind === 'seller') {
    try {
      await expireSellerSession(createClient(supabaseUrl, serviceKey), event.data.object);
      return new Response('OK');
    } catch (error) {
      console.error('Libération du stand impossible :', error);
      return new Response('Libération impossible.', { status: 500 });
    }
  }
  if (event.type !== 'checkout.session.completed' && event.type !== 'checkout.session.async_payment_succeeded') {
    return new Response('Événement ignoré.', { status: 200 });
  }

  const session = event.data.object;
  if (session.payment_status !== 'paid') return new Response('Paiement non confirmé.', { status: 200 });
  const client = createClient(supabaseUrl, serviceKey);
  try {
    if (session.metadata?.kind === 'seller') await recordSellerPayment(client, session);
    else await recordPayment(client, session);
  } catch (error) {
    console.error('Enregistrement du paiement impossible :', error);
    return new Response('Enregistrement impossible.', { status: 500 });
  }
  return new Response('OK');
});
