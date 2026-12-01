const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawn, spawnSync } = require('node:child_process');
const { randomUUID } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const owner = '00000000-0000-0000-0000-000000000001';
const first = '00000000-0000-0000-0000-000000000002';
const second = '00000000-0000-0000-0000-000000000003';
const event = '10000000-0000-0000-0000-000000000001';

test('la migration protège les places et les paiements simultanés', { timeout: 90000 }, async () => {
  const name = `popup-test-${randomUUID()}`;
  const run = spawnSync('docker', ['run', '-d', '--rm', '--name', name, '-e', 'POSTGRES_PASSWORD=test', 'postgres:16-alpine'], { encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr);
  const id = run.stdout.trim();
  const sql = (input) => spawnSync('docker', ['exec', '-i', id, 'psql', '-X', '-q', '-U', 'postgres', '-v', 'ON_ERROR_STOP=1'], { input, encoding: 'utf8' });
  const must = (input) => {
    const result = sql(input);
    assert.equal(result.status, 0, result.stderr);
    return result.stdout;
  };
  try {
    let ready = false;
    for (let i = 0; i < 30; i++) {
      if (spawnSync('docker', ['exec', id, 'pg_isready', '-U', 'postgres']).status === 0) { ready = true; break; }
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
    assert.ok(ready, 'PostgreSQL indisponible');
    must(`create role anon; create role authenticated; create role service_role;
      create schema auth; create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql stable as $$
        select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
      $$;
      grant usage on schema auth to anon, authenticated;
      grant execute on function auth.uid() to anon, authenticated;`);
    for (const file of ['events.sql', 'payments.sql', 'registrations_and_stands.sql', 'seller-spaces.sql']) {
      must(fs.readFileSync(path.join(root, 'supabase', file), 'utf8'));
    }
    must(`insert into auth.users(id) values ('${owner}'),('${first}'),('${second}');
      insert into public.events(id,title,organizer_name,category,type,city,location,lat,lng,date,time,image,image_alt,description,created_by,ticket_price_cents,seller_space_count)
      values ('${event}','Test','Organisateur','seconde-main','Test','Paris','Paris',0,0,'2026-12-10','10h','image','image','test','${owner}',0,1);`);
    const query = user => queryFor(id, `select public.reserve_seller_space('${event}', '${user}');`);
    const results = await Promise.all([query(first), query(second)]);
    assert.equal(results.filter(result => result.status === 0).length, 1, JSON.stringify(results));
    assert.match(results.find(result => result.status !== 0).stderr, /Tous les espaces/);
    const winner = must(`select user_id from public.seller_space_reservations where event_id='${event}';`).includes(first) ? first : second;
    assert.match(must(`select count(*) from public.seller_space_reservations where status='pending';`), /\b1\b/);
    assert.equal(sql(`insert into public.checkout_attempts(user_id,event_id,event_title,amount_cents,site_origin,expires_at)
      values ('${winner}','${event}','Test',100,'https://example.com',9999999999);`).status, 3);
    assert.equal(sql(`set role authenticated; set request.jwt.claim.sub='${winner}';
      insert into public.event_registrations(event_id,user_id,participant_name,participant_email,status)
      values ('${event}','${winner}','Test','test@example.invalid','confirmed');`).status, 3);
    must(`update public.seller_space_reservations set status='expired' where event_id='${event}';
      select public.reserve_seller_space('${event}', '${winner}');`);
    assert.equal(sql(`select public.reserve_seller_space('${event}', '${owner}');`).status, 3);
    must(`insert into public.events(id,title,organizer_name,category,type,city,location,lat,lng,date,time,image,image_alt,description,created_by,ticket_price_cents,seller_space_count)
      values ('10000000-0000-0000-0000-000000000002','Test','Organisateur','seconde-main','Test','Paris','Paris',0,0,'2026-12-10','10h','image','image','test','${owner}',100,1);`);
    const buyerAndSeller = await Promise.all([
      queryFor(id, `insert into public.checkout_attempts(user_id,event_id,event_title,amount_cents,site_origin,expires_at)
        values ('${first}','10000000-0000-0000-0000-000000000002','Test',100,'https://example.com',9999999999);`),
      queryFor(id, `select public.reserve_seller_space('10000000-0000-0000-0000-000000000002','${first}');`)
    ]);
    assert.equal(buyerAndSeller.filter(result => result.status === 0).length, 1, JSON.stringify(buyerAndSeller));
    const paidEvent = '10000000-0000-0000-0000-000000000003';
    must(`insert into public.events(id,title,organizer_name,category,type,city,location,lat,lng,date,time,image,image_alt,description,created_by,ticket_price_cents,seller_space_count)
      values ('${paidEvent}','Test','Organisateur','seconde-main','Test','Paris','Paris',0,0,'2026-12-10','10h','image','image','test','${owner}',100,1);
      insert into public.checkout_attempts(user_id,event_id,event_title,amount_cents,site_origin,expires_at)
      values ('${first}','${paidEvent}','Test',100,'https://example.com',9999999999);
      insert into public.payment_orders(stripe_session_id,event_id,user_id,amount_cents,currency)
      values ('cs_test_visitor','${paidEvent}','${first}',100,'eur');`);
    const sameBuyer = await Promise.all([
      queryFor(id, `select public.reserve_seller_space('${paidEvent}','${first}');`),
      queryFor(id, `select public.reserve_seller_space('${paidEvent}','${first}');`)
    ]);
    assert.equal(sameBuyer.filter(result => result.status === 0).length, 2, JSON.stringify(sameBuyer));
    assert.match(must(`select count(*) from public.seller_space_reservations where event_id='${paidEvent}';`), /\b1\b/);
    must(`update public.seller_space_reservations set status='paid' where event_id='${paidEvent}';`);
    assert.equal(sql(`insert into public.checkout_attempts(user_id,event_id,event_title,amount_cents,site_origin,expires_at)
      values ('${first}','${paidEvent}','Test',100,'https://example.com',9999999999)
      on conflict (user_id,event_id) do nothing;`).status, 3);
  } finally {
    spawnSync('docker', ['stop', id], { encoding: 'utf8' });
  }
});

function queryFor(container, sql) {
  return new Promise(resolve => {
    const child = spawn('docker', ['exec', '-i', container, 'psql', '-X', '-q', '-U', 'postgres', '-v', 'ON_ERROR_STOP=1']);
    let stderr = '';
    child.stderr.on('data', chunk => { stderr += chunk; });
    child.on('close', status => resolve({ status, stderr }));
    child.stdin.end(sql);
  });
}
