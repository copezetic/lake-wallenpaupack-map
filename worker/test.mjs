import { handle } from './gas-worker.js';
import assert from 'node:assert';
const store = new Map(), env = {GAS: {get: async k => store.get(k) ?? null, put: async (k, v) => { store.set(k, v); }}};
const gas = {avg: {regular: {price: 3.95}, diesel: {price: 6.15}}, stations: [{poi: 'a'}, {poi: 'b'}], docks: [{poi: 'dock'}]};
const fetcher = async () => new Response(JSON.stringify(gas));
const post = (body, origin = 'https://wallymap.com', ip = '1.1.1.1') => handle(new Request('https://x/', {method: 'POST', headers: {Origin: origin, 'CF-Connecting-IP': ip}, body: typeof body === 'string' ? body : JSON.stringify(body)}), env, fetcher, T);
const get = () => handle(new Request('https://x/'), env, fetcher, T).then(r => r.json());
let T = Date.UTC(2026, 10, 30), r;
r = await post({poi: 'a', regular: 3.899}); assert.equal(r.status, 200); assert.equal((await r.json()).report.regular, 3.9);
assert.equal((await post({poi: 'zzz', regular: 3.9})).status, 400);                       // not on the map
assert.equal((await post({poi: 'a', regular: 9.5})).status, 400);                         // far from the average
assert.equal((await post({poi: 'a', regular: '<b>'})).status, 400);                       // not a number
assert.equal((await post({poi: 'a'})).status, 400);                                       // nothing entered
assert.equal((await post('not json')).status, 400);
assert.equal((await post({poi: 'a', regular: 3.9}, 'https://evil.example')).status, 403); // wrong site
r = await post({poi: 'dock', regular: 6.5}, undefined, '2.2.2.2'); assert.equal(r.status, 200);   // dock fuel may sit well above the road average
r = await post({poi: 'a', diesel: 6.2}, undefined, '2.2.2.2'); assert.deepEqual((await r.json()).report, {at: T, regular: 3.9, diesel: 6.2});
for (let i = 0; i < 6; i++) r = await post({poi: 'b', regular: 4}, undefined, '3.3.3.3'); assert.equal(r.status, 200);
assert.equal((await post({poi: 'b', regular: 4}, undefined, '3.3.3.3')).status, 429);     // seventh in the hour
assert.deepEqual(Object.keys((await get()).reports).sort(), ['a', 'b', 'dock']);
T += 11 * 864e5; assert.deepEqual((await get()).reports, {});                             // stale reports drop off
assert.ok(![...store.keys()].some(k => k.includes('1.1.1.1')));                           // no raw address stored
console.log('all worker checks pass');
