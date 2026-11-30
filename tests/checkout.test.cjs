const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const ts = require('typescript');
const { randomUUID } = require('node:crypto');

const root = path.join(__dirname, '..', 'supabase', 'functions');
const eventId = '12345678-1234-1234-1234-123456789abc';
const userId = 'user-1';

function setup() {
  const tables = {
    events: [{ id: eventId, title: 'Test', ticket_price_cents: 1200 }],
    payment_orders: [],
    checkout_attempts: []
  };
  const sessions = new Map();
  const keys = new Map();
  let handler;

  class Query {
    constructor(table) { this.table = table; this.filters = []; this.action = 'select'; }
    select() { return this; }
    eq(key, value) { this.filters.push(row => row[key] === value); return this; }
    is(key, value) { return this.eq(key, value); }
    limit() { return this; }
    upsert(value) { this.action = 'upsert'; this.value = value; return this; }
    update(value) { this.action = 'update'; this.value = value; return this; }
    async execute(single = false) {
      const rows = tables[this.table];
      let found = rows.filter(row => this.filters.every(filter => filter(row)));
      if (this.action === 'upsert') {
        const duplicate = this.table === 'checkout_attempts'
          ? rows.find(row => row.user_id === this.value.user_id && row.event_id === this.value.event_id)
          : rows.find(row => row.stripe_session_id === this.value.stripe_session_id);
        if (!duplicate) rows.push({ ...this.value });
        return { data: null, error: null };
      }
      if (this.action === 'update') found.forEach(row => Object.assign(row, this.value));
      return { data: single ? (found[0] ?? null) : found, error: null };
    }
    single() { return this.execute(true); }
    maybeSingle() { return this.execute(true); }
    then(resolve, reject) { return this.execute().then(resolve, reject); }
  }

  function createClient() {
    return {
      auth: { getUser: async token => token === 'valid' || token === 'other'
        ? { data: { user: { id: token === 'valid' ? userId : 'user-2' } }, error: null }
        : { data: { user: null }, error: { message: 'invalid' } } },
      from: table => new Query(table)
    };
  }
  class Stripe {
    static createFetchHttpClient() { return {}; }
    constructor() {
      this.checkout = { sessions: {
        create: async (params, options) => {
          if (!keys.has(options.idempotencyKey)) {
            const id = `cs_test_${keys.size + 1}`;
            keys.set(options.idempotencyKey, id);
            sessions.set(id, {
              id, url: `https://checkout.stripe.com/${id}`, status: 'open',
              payment_status: 'unpaid', livemode: false, metadata: params.metadata,
              amount_total: params.line_items[0].price_data.unit_amount, currency: 'eur'
            });
          }
          return { ...sessions.get(keys.get(options.idempotencyKey)) };
        },
        retrieve: async id => ({ ...sessions.get(id) })
      } };
    }
  }
  const env = {
    SUPABASE_URL: 'https://example.test', SUPABASE_ANON_KEY: 'anon',
    SUPABASE_SERVICE_ROLE_KEY: 'service', STRIPE_SECRET_KEY: 'sk_test_fake',
    SITE_URL: 'http://localhost:4200'
  };
  function load(file) {
    const source = fs.readFileSync(path.join(root, file), 'utf8');
    const compiled = ts.transpileModule(source, {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
    }).outputText;
    const module = { exports: {} };
    vm.runInNewContext(compiled, {
      module, exports: module.exports, Request, Response, URL, console,
      crypto: { randomUUID },
      Deno: { env: { get: key => env[key] }, serve: fn => { handler = fn; } },
      require: name => name.startsWith('npm:stripe') ? Stripe
        : name.startsWith('npm:@supabase') ? { createClient }
          : load('_shared/record-payment.ts')
    });
    return module.exports;
  }
  load('checkout/index.ts');
  const request = (body, token = 'valid') => handler(new Request('http://localhost', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  }));
  return { request, tables, sessions, keys };
}

test('refuse un paiement déjà enregistré et une session non authentifiée', async () => {
  const app = setup();
  assert.equal((await app.request({ eventId }, 'invalid')).status, 401);
  app.tables.payment_orders.push({ stripe_session_id: 'old', event_id: eventId, user_id: userId });
  assert.equal((await app.request({ eventId })).status, 409);
  assert.equal(app.keys.size, 0);
});

test('réutilise une seule session pour des demandes simultanées et bloque après paiement', async () => {
  const app = setup();
  const [first, second] = await Promise.all([app.request({ eventId }), app.request({ eventId })]);
  assert.equal(first.status, 200);
  assert.equal(second.status, 200);
  assert.equal((await first.json()).url, (await second.json()).url);
  assert.equal(app.keys.size, 1);
  const session = app.sessions.get('cs_test_1');
  session.status = 'complete';
  session.payment_status = 'paid';
  const duplicate = await app.request({ eventId });
  assert.equal(duplicate.status, 409);
  assert.equal(app.tables.payment_orders.length, 1);
  assert.equal(app.tables.payment_orders[0].amount_cents, 1200);
  assert.equal(app.keys.size, 1);
});

test('enregistre une confirmation vérifiée au retour, sans doublon', async () => {
  const app = setup();
  await app.request({ eventId });
  const session = app.sessions.get('cs_test_1');
  session.status = 'complete';
  session.payment_status = 'paid';
  for (let i = 0; i < 2; i++) {
    const response = await app.request({ sessionId: session.id });
    assert.equal((await response.json()).paid, true);
  }
  assert.equal(app.tables.payment_orders.length, 1);
});

test('ne confirme pas une session impayée ni celle d’un autre compte', async () => {
  const app = setup();
  await app.request({ eventId });
  let response = await app.request({ sessionId: 'cs_test_1' });
  assert.equal((await response.json()).paid, false);
  assert.equal(app.tables.payment_orders.length, 0);
  response = await app.request({ sessionId: 'cs_test_1' }, 'other');
  assert.equal(response.status, 404);
  assert.equal(app.tables.payment_orders.length, 0);
});

test('une session expirée peut être remplacée', async () => {
  const app = setup();
  await app.request({ eventId });
  app.sessions.get('cs_test_1').status = 'expired';
  const response = await app.request({ eventId });
  assert.equal(response.status, 200);
  assert.equal(app.keys.size, 2);
});
