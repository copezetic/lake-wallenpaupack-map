// What people do on wallymap.com once the map is open, as anonymous counts. A Cloudflare Worker with one D1 database bound
// as DB and one secret, STATS_KEY.
//   POST /a            <- docs/activity.js: one small summary per page load (sent again as the visit goes on, same id)
//   GET  /stats?k=KEY  -> totals per day, for the map's owner
// Nothing personal is kept: no address, no cookie, nothing typed into the search box. The id is a random number made for one
// page load and forgotten when the page closes; it only lets a later summary replace the earlier one for the same load.
// Guards: only the site may post, every number is clamped, every label is short plain text, and a day takes only so many rows.
import {receive, remove} from './growth.js';
const SITE = 'https://wallymap.com', MAX_VISITS = 5000, MAX_LABELS = 3000;
const ORIGINS = new Set([SITE, 'https://www.wallymap.com']);
const NUM = ['secs', 'first_s', 'pans', 'zooms', 'pins', 'places', 'cards', 'typed', 'picks', 'chips', 'navs', 'acts', 'guide', 'errs'];
const KINDS = new Set(['place', 'card', 'chip', 'nav', 'act', 'btn']);
const DEV = new Set(['phone', 'desktop']), REF = new Set(['facebook', 'google', 'none', 'other']);
export const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS visits (id TEXT PRIMARY KEY, day TEXT NOT NULL, dev TEXT, ref TEXT, drew_ms INTEGER, slow INTEGER DEFAULT 0, ${NUM.map(n => n + ' INTEGER DEFAULT 0').join(', ')})`,
  'CREATE INDEX IF NOT EXISTS visits_day ON visits (day)',
  'CREATE TABLE IF NOT EXISTS events (day TEXT NOT NULL, kind TEXT NOT NULL, label TEXT NOT NULL, n INTEGER DEFAULT 0, PRIMARY KEY (day, kind, label))'];
const day = t => new Date(t - 5 * 3600e3).toISOString().slice(0, 10);          // the lake's day (Eastern standard time), not UTC
const int = (v, max) => Number.isFinite(+v) ? Math.max(0, Math.min(max, Math.round(+v))) : 0;
const label = v => typeof v === 'string' ? v.replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 70) : '';
const json = (body, status = 200) => new Response(JSON.stringify(body), {status, headers: {'Content-Type': 'application/json', 'Cache-Control': 'no-store'}});
const done = o => new Response(null, {status: 204, headers: {'Access-Control-Allow-Origin': ORIGINS.has(o) ? o : SITE, 'Vary': 'Origin'}});

export async function handle(request, env, now = Date.now()){
  const o = request.headers.get('Origin') || '', url = new URL(request.url), path = url.pathname.replace(/\/+$/, '') || '/';
  if (request.method === 'GET' && path === '/stats'){
    const key = url.searchParams.get('k') || '';
    if (!env.STATS_KEY || key.length < 20 || key !== env.STATS_KEY) return new Response('Not found', {status: 404});
    const days = int(url.searchParams.get('days') || 14, 90) || 14, from = day(now - (days - 1) * 864e5);
    const sums = NUM.filter(n => n !== 'secs' && n !== 'first_s').map(n => `SUM(${n} > 0) AS ${n}`).join(', ');
    const [v, e, t, growth, subscribers] = await env.DB.batch([
      env.DB.prepare(`SELECT day, dev, COUNT(*) AS visits, SUM(drew_ms IS NOT NULL) AS drew, SUM(slow) AS slow, ${sums},
        SUM(pans + zooms + pins + places + cards + typed + chips + navs + acts + guide > 0) AS did_anything, SUM(secs >= 30) AS stayed_30s, SUM(secs >= 120) AS stayed_2m
        FROM visits WHERE day >= ? GROUP BY day, dev ORDER BY day DESC, dev`).bind(from),
      env.DB.prepare('SELECT day, kind, label, n FROM events WHERE day >= ? ORDER BY day DESC, n DESC, kind, label LIMIT 2000').bind(from),
      env.DB.prepare('SELECT day, dev, ref, drew_ms, secs, first_s FROM visits WHERE day >= ? ORDER BY day DESC LIMIT 20000').bind(from),
      env.DB.prepare('SELECT day,source,action,n FROM growth WHERE day>=? ORDER BY day DESC').bind(from),
      env.DB.prepare('SELECT COUNT(*) AS n FROM weekly_list')]);
    return json({from, days: v.results, events: e.results, timings: t.results, growth:growth.results, subscribers:subscribers.results[0].n});
  }
  if (path === '/unsubscribe') return remove(request, env.DB, url.searchParams.get('t') || '');
  if (request.method === 'POST' && ['/growth','/subscribe'].includes(path)){
    if (!ORIGINS.has(o)) return new Response('Not allowed', {status:403});
    return receive(request,env,path,new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York'}).format(new Date(now)),now);
  }
  if (request.method === 'OPTIONS') return done(o);
  if (request.method !== 'POST' || path !== '/a') return new Response('Not found', {status: 404});
  if (!ORIGINS.has(o)) return new Response('Not allowed', {status: 403});
  let b; try { b = JSON.parse((await request.text()).slice(0, 4000)); } catch { return new Response('Bad request', {status: 400}); }
  if (!b || typeof b.id !== 'string' || !/^[a-z0-9]{12,24}$/.test(b.id) || !DEV.has(b.dev)) return new Response('Bad request', {status: 400});
  const d = day(now), n = Object.fromEntries(NUM.map(k => [k, int(b[k], k === 'secs' ? 7200 : k === 'first_s' ? 3600 : 500)]));
  const known = await env.DB.prepare('SELECT 1 FROM visits WHERE id = ?').bind(b.id).first();
  if (!known){ const c = await env.DB.prepare('SELECT COUNT(*) AS c FROM visits WHERE day = ?').bind(d).first(); if (c && c.c >= MAX_VISITS) return done(o); }
  const drew = b.drew_ms == null ? null : int(b.drew_ms, 600000);
  const stmts = [env.DB.prepare(`INSERT INTO visits (id, day, dev, ref, drew_ms, slow, ${NUM.join(', ')}) VALUES (?, ?, ?, ?, ?, ?, ${NUM.map(() => '?').join(', ')})
    ON CONFLICT(id) DO UPDATE SET drew_ms = excluded.drew_ms, slow = excluded.slow, ${NUM.map(k => `${k} = MAX(${k}, excluded.${k})`).join(', ')}`)
    .bind(b.id, d, b.dev, REF.has(b.ref) ? b.ref : 'other', drew, b.slow ? 1 : 0, ...NUM.map(k => n[k]))];
  const ev = Array.isArray(b.ev) ? b.ev.slice(0, 30) : [];
  if (ev.length){
    const c = await env.DB.prepare('SELECT COUNT(*) AS c FROM events WHERE day = ?').bind(d).first(), room = !c || c.c < MAX_LABELS;
    for (const x of ev){ const k = Array.isArray(x) ? x[0] : '', l = Array.isArray(x) ? label(x[1]) : '';
      if (!KINDS.has(k) || !l) continue;
      stmts.push(room ? env.DB.prepare('INSERT INTO events (day, kind, label, n) VALUES (?, ?, ?, 1) ON CONFLICT(day, kind, label) DO UPDATE SET n = n + 1').bind(d, k, l)
        : env.DB.prepare('UPDATE events SET n = n + 1 WHERE day = ? AND kind = ? AND label = ?').bind(d, k, l)); }
  }
  await env.DB.batch(stmts);
  return done(o);
}
export default { fetch: (request, env) => handle(request, env) };
