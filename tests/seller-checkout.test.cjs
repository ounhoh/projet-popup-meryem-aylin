const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const ts = require('typescript');

const root = path.join(__dirname, '..', 'supabase', 'functions');
const eventId = '12345678-1234-1234-1234-123456789abc';
const userId = 'user-1';

function setup() {
  const tables = {
    events: [{ id: eventId, title: 'Vide-grenier', category: 'seconde-main', seller_space_count: 1, created_by: 'owner' }],
    checkout_attempts: [], payment_orders: [], seller_space_reservations: []
  };
  const sessions = new Map();
  let handler;
  let createParams;
  class Query {
    constructor(name) { this.name = name; this.filters = []; this.action = 'select'; }
    select() { return this; }
    eq(key, value) { this.filters.push(row => row[key] === value); return this; }
    lt(key, value) { this.filters.push(row => row[key] < value); return this; }
    not(key) { this.filters.push(row => row[key] != null); return this; }
    or(value) {
      const sessionId = value.split('stripe_session_id.eq.')[1];
      this.filters.push(row => row.stripe_session_id == null || row.stripe_session_id === sessionId);
      return this;
    }
    update(value) { this.action = 'update'; this.value = value; return this; }
    delete() { this.action = 'delete'; return this; }
    upsert(value) { this.action = 'upsert'; this.value = value; return this; }
    async execute(single = false) {
      const rows = tables[this.name];
      const matching = rows.filter(row => this.filters.every(filter => filter(row)));
      if (this.action === 'update') matching.forEach(row => Object.assign(row, this.value));
      if (this.action === 'delete') matching.forEach(row => rows.splice(rows.indexOf(row), 1));
      if (this.action === 'upsert' && !rows.some(row => row.stripe_session_id === this.value.stripe_session_id)) rows.push(this.value);
      return { data: single ? matching[0] ?? null : matching, error: null };
    }
    maybeSingle() { return this.execute(true); }
    then(resolve, reject) { return this.execute().then(resolve, reject); }
  }
  function createClient() {
    return {
      auth: { getUser: async token => ({ data: { user: token === 'valid' ? { id: userId } : null }, error: null }) },
      from: name => new Query(name),
      rpc: () => ({ single: async () => {
        let reservation = tables.seller_space_reservations.find(row => row.event_id === eventId && row.user_id === userId);
        if (!reservation) {
          reservation = { event_id: eventId, user_id: userId, attempt_id: 'attempt-1', status: 'pending', stripe_session_id: null, expires_at: Math.floor(Date.now() / 1000) + 3600 };
          tables.seller_space_reservations.push(reservation);
        }
        return { data: { ...reservation }, error: null };
      } })
    };
  }
  class Stripe {
    static createFetchHttpClient() { return {}; }
    constructor() {
      this.checkout = { sessions: {
        create: async (params, options) => {
          createParams = { params, options };
          const session = { id: 'cs_test_seller', url: 'https://checkout.stripe.com/test', metadata: params.metadata,
            status: 'open', payment_status: 'unpaid', amount_total: params.line_items[0].price_data.unit_amount, currency: 'eur', livemode: false };
          sessions.set(session.id, session);
          return session;
        },
        retrieve: async id => sessions.get(id)
      } };
    }
  }
  const env = { SUPABASE_URL: 'https://example.test', SUPABASE_ANON_KEY: 'anon',
    SUPABASE_SERVICE_ROLE_KEY: 'service', STRIPE_SECRET_KEY: 'sk_test_fake', SITE_URL: 'http://localhost:4200' };
  function load(file) {
    const source = fs.readFileSync(path.join(root, file), 'utf8');
    const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
    const module = { exports: {} };
    vm.runInNewContext(compiled, { module, exports: module.exports, Request, Response, URL, console,
      Deno: { env: { get: key => env[key] }, serve: fn => { handler = fn; } },
      require: name => name.startsWith('npm:stripe') ? Stripe : name.startsWith('npm:@supabase') ? { createClient }
        : load(name.includes('seller-payment') ? '_shared/seller-payment.ts' : '_shared/record-payment.ts')
    });
    return module.exports;
  }
  const seller = load('_shared/seller-payment.ts');
  load('seller-checkout/index.ts');
  const request = (body, token = 'valid') => handler(new Request('http://localhost', {
    method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body)
  }));
  return { tables, sessions, request, seller, client: createClient(), params: () => createParams };
}

test('location : prix serveur, connexion et réutilisation de la session', async () => {
  const app = setup();
  assert.equal((await app.request({ eventId }, 'invalid')).status, 401);
  const first = await app.request({ eventId, price: 1 });
  assert.equal(first.status, 200);
  assert.equal(app.params().params.line_items[0].price_data.unit_amount, 3000);
  assert.equal(app.params().params.metadata.kind, 'seller');
  assert.equal(app.params().options.idempotencyKey, 'attempt-1');
  assert.equal((await app.request({ eventId })).status, 200);
  assert.equal(app.sessions.size, 1);
});

test('confirmation vérifiée et idempotente, puis aucun second stand', async () => {
  const app = setup();
  await app.request({ eventId });
  const session = app.sessions.get('cs_test_seller');
  session.status = 'complete';
  session.payment_status = 'paid';
  await app.seller.recordSellerPayment(app.client, session);
  await app.seller.recordSellerPayment(app.client, session);
  assert.equal(app.tables.seller_space_reservations[0].status, 'paid');
  assert.equal((await app.request({ eventId })).status, 409);
  await assert.rejects(app.seller.recordSellerPayment(app.client, { ...session, amount_total: 1 }));
});

test('session expirée libère le stand ; montant non confirmé reste indisponible', async () => {
  const app = setup();
  await app.request({ eventId });
  const session = app.sessions.get('cs_test_seller');
  await assert.rejects(app.seller.recordSellerPayment(app.client, session));
  session.status = 'expired';
  await app.seller.expireSellerSession(app.client, session);
  assert.equal(app.tables.seller_space_reservations[0].status, 'expired');
});
