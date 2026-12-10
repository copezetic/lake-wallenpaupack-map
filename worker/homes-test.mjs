import { handle } from './homes-worker.js';
import assert from 'node:assert';
const store = new Map(), env = {ADMIN_KEY: 'k'.repeat(32), HOMES: {get: async k => store.get(k) ?? null, put: async (k, v) => { store.set(k, v); }}};
let geo = {result: {addressMatches: [{coordinates: {x: -75.2001, y: 41.4702}}]}};
const fetcher = async () => new Response(JSON.stringify(geo));
let T = Date.UTC(2026, 11, 8);
const post = (body, origin = 'https://wallymap.com', ip = '1.1.1.1') => handle(new Request('https://x/submit', {method: 'POST', headers: {Origin: origin, 'CF-Connecting-IP': ip}, body: typeof body === 'string' ? body : JSON.stringify(body)}), env, fetcher, T);
const get = () => handle(new Request('https://x/'), env, fetcher, T).then(r => r.json());
const admin = (b, k = env.ADMIN_KEY) => handle(new Request('https://x/admin?k=' + k, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(b)}), env, fetcher, T);
const queue = async () => (await (await handle(new Request('https://x/admin?f=json&k=' + env.ADMIN_KEY), env, fetcher, T)).json()).homes;
const ok = {t: '12 Maple Lane', town: 'Hawley', zip: '18428', price: '$399,000', note: 'Three bedrooms <b>and</b> a dock.', url: 'https://example.com/12-maple', by: 'Pat Agent', firm: 'Sample Realty', phone: '(570) 555-0100', email: 'pat@example.com', listing: true, open: [{d: '2026-12-13', time: '1–3 pm'}, {d: 'soon'}]};
let r = await post(ok); assert.equal(r.status, 200);
assert.deepEqual((await get()).listings, []);                                              // nothing shows until approved
assert.equal((await post({...ok, listing: false})).status, 400);                           // must confirm they are the listing agent
assert.equal((await post({...ok, url: 'javascript:alert(1)'})).status, 400);               // link must be https
assert.equal((await post({...ok, url: ''})).status, 400);                                  // link is required: it is how each home is checked
assert.equal((await post({...ok, email: 'nope'})).status, 400);
assert.equal((await post({...ok, zip: ''})).status, 400);                                  // ZIP code is required
r = await post({...ok, town: 'Dingmans Ferry', zip: '18328'}); assert.equal(r.status, 400); assert.ok((await r.json()).error.includes('eight ZIP codes'));   // outside the lake ZIP codes
{ const g0 = geo; geo = {result: {addressMatches: [{coordinates: {x: -75.05, y: 41.215}, addressComponents: {zip: '18328'}}]}};
  assert.equal((await post(ok, undefined, '4.4.4.4')).status, 400); geo = g0; }                 // right ZIP typed, but the address is in another
assert.equal((await post({...ok, firm: ''})).status, 400);
assert.equal((await post('not json')).status, 400);
assert.equal((await post(ok, 'https://evil.example')).status, 403);                        // wrong site
r = await post({...ok, website: 'http://spam'}); assert.equal(r.status, 200); assert.equal((await queue()).length, 1);   // robot: thanked, nothing kept
let q = await queue(); assert.equal(q[0].note, 'Three bedrooms b and /b a dock.'); assert.equal(q[0].open.length, 1); assert.equal(q[0].lat, 41.4702);
assert.equal((await handle(new Request('https://x/admin?k=wrong'), env, fetcher, T)).status, 404);
assert.equal((await handle(new Request('https://x/admin'), env, fetcher, T)).status, 404);
const page = await (await handle(new Request('https://x/admin?k=' + env.ADMIN_KEY), env, fetcher, T)).text(); assert.ok(page.includes('12 Maple Lane') && page.includes('Waiting · 1'));
await admin({id: q[0].id, act: 'approve-free'});
let L = (await get()).listings; assert.equal(L.length, 1); assert.equal(L[0].plan, 'free'); assert.ok(!('email' in L[0])); assert.equal(L[0].lat, 41.4702);   // a free card has a position too (a plain pin), but is never lit assert.equal(L[0].until, '2027-02-06');
await admin({id: q[0].id, act: 'approve-map', ll: '41.4711, -75.2011', days: 30});
L = (await get()).listings; assert.equal(L[0].plan, 'map'); assert.equal(L[0].lat, 41.4711); assert.equal(L[0].until, '2027-01-07');
await admin({id: q[0].id, act: 'edit', ll: '10, 10'}); assert.equal((await get()).listings[0].lat, 41.4711);   // a position off the map is ignored
T += 31 * 864e5; assert.deepEqual((await get()).listings, []);                              // expired homes drop off
await admin({id: q[0].id, act: 'remove'}); assert.equal((await queue()).length, 0);
geo = {result: {addressMatches: []}}; r = await post({...ok, want: 'map'}, undefined, '2.2.2.2'); q = await queue(); assert.equal(q[0].lat, null); assert.equal(q[0].want, 'map');
await admin({id: q[0].id, act: 'approve-map'}); assert.equal((await get()).listings[0].plan, 'free');           // no position, so no lit house
for (let i = 0; i < 5; i++) r = await post(ok, undefined, '3.3.3.3'); assert.equal(r.status, 200);
assert.equal((await post(ok, undefined, '3.3.3.3')).status, 429);                           // sixth in the hour
assert.ok(![...store.keys()].some(k => k.includes('3.3.3.3')));                             // no raw address stored
console.log('all homes checks pass');
