// Price reports for the Gas prices panel on wallymap.com. A Cloudflare Worker with one KV namespace bound as GAS.
//   GET  /        -> {reports: {<poi>: {regular, diesel, at}}}   the latest report per station, none older than MAX_AGE_DAYS
//   POST /        <- {poi, regular?, diesel?}                    one report; numbers only, so nothing a visitor types is ever shown as text
// Guards: the station must be on the map's own list, prices must be plausible and near the regional average, and one
// connection may send only a few reports an hour. No names, emails or addresses are stored; the connection is kept only as a
// salted hash that expires within the hour.
const SITE = 'https://wallymap.com', MAX_AGE_DAYS = 10, PER_HOUR = 6, SPREAD = 1.75;
const ORIGINS = new Set([SITE, 'https://www.wallymap.com', 'http://localhost:8768']);
const cors = o => ({'Access-Control-Allow-Origin': ORIGINS.has(o) ? o : SITE, 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Vary': 'Origin'});
const json = (body, status, o, extra = {}) => new Response(JSON.stringify(body), {status, headers: {'Content-Type': 'application/json', ...cors(o), ...extra}});

let listCache = null, listAt = 0;                          // the map's own station list and this week's average, refetched hourly
async function stationList(fetcher){
  if (listCache && Date.now() - listAt < 3600e3) return listCache;
  const r = await fetcher(SITE + '/gas.json'); if (!r.ok) throw new Error('station list unavailable');
  const g = await r.json();
  listCache = {ids: new Set([...g.stations, ...(g.docks || [])].map(s => s.poi)), docks: new Set((g.docks || []).map(s => s.poi)), avg: {regular: g.avg.regular.price, diesel: g.avg.diesel.price}};
  listAt = Date.now(); return listCache;
}
const fresh = (all, now) => Object.fromEntries(Object.entries(all).filter(([, r]) => now - r.at < MAX_AGE_DAYS * 864e5));
async function hash(s){ const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)); return [...new Uint8Array(d)].slice(0, 12).map(b => b.toString(16).padStart(2, '0')).join(''); }
function price(v, avg, dock){                              // -> a number, null when left blank, or a string saying what is wrong
  if (v === undefined || v === null || v === '') return null;
  const n = Math.round(Number(v) * 100) / 100;
  if (!Number.isFinite(n) || n < 1.5 || n > 12) return 'That price does not look right.';
  if (Math.abs(n - avg) > (dock ? SPREAD * 2 : SPREAD)) return 'That is a long way from this week\'s average. Check the number and try again.';
  return n;
}
export async function handle(request, env, fetcher = fetch, now = Date.now()){
  const o = request.headers.get('Origin') || '';
  if (request.method === 'OPTIONS') return new Response(null, {status: 204, headers: cors(o)});
  const all = JSON.parse(await env.GAS.get('reports') || '{}');
  if (request.method === 'GET') return json({reports: fresh(all, now)}, 200, o, {'Cache-Control': 'public, max-age=60'});
  if (request.method !== 'POST') return json({error: 'Not supported.'}, 405, o);
  if (!ORIGINS.has(o)) return json({error: 'Reports are only accepted from the map.'}, 403, o);
  let b; try { b = JSON.parse((await request.text()).slice(0, 400)); } catch { return json({error: 'Could not read that.'}, 400, o); }
  let L; try { L = await stationList(fetcher); } catch { return json({error: 'Try again in a minute.'}, 503, o); }
  if (typeof b.poi !== 'string' || !L.ids.has(b.poi)) return json({error: 'That station is not on the map.'}, 400, o);
  const dock = L.docks.has(b.poi), reg = price(b.regular, L.avg.regular, dock), dsl = price(b.diesel, L.avg.diesel, dock);
  for (const v of [reg, dsl]) if (typeof v === 'string') return json({error: v}, 400, o);
  if (reg === null && dsl === null) return json({error: 'Enter at least one price.'}, 400, o);
  const who = 'rl:' + await hash((env.SALT || 'wally') + '|' + (request.headers.get('CF-Connecting-IP') || '') + '|' + Math.floor(now / 3600e3));
  const n = +(await env.GAS.get(who) || 0);
  if (n >= PER_HOUR) return json({error: 'That is a lot of reports. Try again in an hour.'}, 429, o);
  await env.GAS.put(who, String(n + 1), {expirationTtl: 3700});
  const prev = all[b.poi], rec = {at: now};                // a report of one fuel keeps the other fuel's still-fresh price
  if (reg !== null) rec.regular = reg; else if (prev && now - prev.at < MAX_AGE_DAYS * 864e5 && prev.regular) { rec.regular = prev.regular; }
  if (dsl !== null) rec.diesel = dsl; else if (prev && now - prev.at < MAX_AGE_DAYS * 864e5 && prev.diesel) { rec.diesel = prev.diesel; }
  const keep = fresh(all, now); keep[b.poi] = rec;
  await env.GAS.put('reports', JSON.stringify(keep));
  return json({ok: true, report: rec}, 200, o);
}
export default { fetch: (request, env) => handle(request, env) };
