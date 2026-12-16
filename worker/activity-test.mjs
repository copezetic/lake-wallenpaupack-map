import {readFileSync} from 'node:fs';
// node worker/activity-test.mjs — the activity worker against an in-memory SQLite standing in for D1
import { handle, SCHEMA } from './activity-worker.js';
import { DatabaseSync } from 'node:sqlite';
import assert from 'node:assert';
const db = new DatabaseSync(':memory:'); for (const s of SCHEMA) db.exec(s); db.exec(readFileSync(new URL('./growth.sql',import.meta.url),'utf8'));
const stmt = (sql, args = []) => ({ bind: (...a) => stmt(sql, a), first: async () => db.prepare(sql).get(...args) ?? null,
  all: async () => ({results: db.prepare(sql).all(...args)}), run: async () => { db.prepare(sql).run(...args); return {}; },
  _go: () => /^\s*SELECT/i.test(sql) ? {results: db.prepare(sql).all(...args)} : (db.prepare(sql).run(...args), {results: []}) });
const env = {STATS_KEY: 'k'.repeat(32), DB: {prepare: sql => stmt(sql), batch: async list => list.map(s => s._go())}};
const T = Date.UTC(2026, 11, 13, 15);
const post = (body, origin = 'https://wallymap.com') => handle(new Request('https://x/a', {method: 'POST', headers: {Origin: origin}, body: typeof body === 'string' ? body : JSON.stringify(body)}), env, T);
const stats = async (k = env.STATS_KEY) => { const r = await handle(new Request('https://x/stats?k=' + k), env, T); return r.status === 200 ? r.json() : r.status; };
const v = {id: 'abcdefabcdef1234', dev: 'phone', ref: 'facebook', drew_ms: 2100, secs: 4};
assert.equal((await post(v)).status, 204);
assert.equal((await post(v, 'https://evil.example')).status, 403);                       // only the site may post
assert.equal((await post('not json')).status, 400);
assert.equal((await post({...v, id: 'x'})).status, 400);
assert.equal((await post({...v, dev: 'fridge'})).status, 400);
assert.equal(await stats('wrong'.repeat(6)), 404);                                        // the totals need the key
// the same page load sends again later: one row, the larger numbers kept, events counted once each
await post({...v, secs: 95, first_s: 3, pans: 4, places: 2, typed: 1, ev: [['place', 'The Dock on Wallenpaupack'], ['act', 'Website · The Dock on Wallenpaupack'], ['nope', 'x'], ['chip', '<b>Food</b>']]});
await post({...v, secs: 40, pans: 2});                                                    // a late, older summary cannot lower anything
await post({id: 'zzzzzzzzzzzz9999', dev: 'desktop', ref: 'weird', drew_ms: null, slow: 1, secs: 9e9, ev: [['place', 'The Dock on Wallenpaupack']]});
const s = await stats();
const ph = s.days.find(d => d.dev === 'phone'), de = s.days.find(d => d.dev === 'desktop');
assert.equal(ph.day, '2026-12-13'); assert.equal(ph.visits, 1); assert.equal(ph.drew, 1); assert.equal(ph.pans, 1); assert.equal(ph.places, 1); assert.equal(ph.did_anything, 1); assert.equal(ph.stayed_30s, 1); assert.equal(ph.stayed_2m, 0);
assert.equal(de.visits, 1); assert.equal(de.drew, 0); assert.equal(de.slow, 1); assert.equal(de.did_anything, 0);
assert.equal(s.timings.find(t => t.dev === 'phone').secs, 95); assert.equal(s.timings.find(t => t.dev === 'desktop').secs, 7200); assert.equal(s.timings.find(t => t.dev === 'desktop').ref, 'other');
assert.deepEqual(s.events.map(e => [e.kind, e.label, e.n]), [['place', 'The Dock on Wallenpaupack', 2], ['act', 'Website · The Dock on Wallenpaupack', 1], ['chip', 'b Food /b', 1]]);
assert.equal((await handle(new Request('https://x/'), env, T)).status, 404);
console.log('activity worker: all checks pass');
const submit=(path,body,origin='https://wallymap.com')=>handle(new Request('https://x/'+path,{method:'POST',body,headers:{Origin:origin}}),env,T);
const join=body=>submit('subscribe',body+'&source=rental');
assert.equal((await submit('growth',JSON.stringify({source:'qr',action:'place'}))).status,204);
assert.equal((await submit('growth','{"source":"person@example.com","action":"map"}')).status,400);
assert.equal((await submit('subscribe','email=a@b.com','https://bad.example')).status,403);
assert.equal((await join('email=broken')).status,400);
assert.equal((await join('email=test@example.org&website=bot')).status,204);
assert.equal((await stats()).subscribers,0);
for(const email of ['test@example.org','Test@example.org'])assert.equal((await join('email='+email)).status,204);
const totals=await stats();
assert.equal(totals.subscribers,1);
assert.equal(totals.growth.find(g=>g.action==='signup').n,1);
assert(!JSON.stringify(totals).includes('test@example.org'));
const {token}=db.prepare('SELECT token FROM weekly_list').get();
const url='https://x/unsubscribe?t='+token;
await handle(new Request(url),env,T);
assert.equal((await stats()).subscribers,1);
await handle(new Request(url,{method:'POST'}),env,T);
assert.equal((await stats()).subscribers,0);
for(let i=0;i<10;i++)await join('email=test@example.org');
assert.equal((await join('email=spam@example.org')).status,429);
console.log('channel totals, signup, consent, deduplication, abuse cap and unsubscribe pass');
