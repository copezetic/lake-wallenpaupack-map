// Homes for sale that their listing agents send in, for wallymap.com. A Cloudflare Worker with one KV namespace bound as HOMES
// and one secret, ADMIN_KEY.
//   GET  /                 -> {listings: [...]}   approved homes still in date; never the sender's email
//   POST /submit           <- the form on /guide/homes-for-sale.html; the home waits in a queue, nothing is shown until approved
//   GET  /admin?k=KEY      -> the queue, for the map's owner: approve (free card or lit-up house), fix the position, reject, remove
//   POST /admin?k=KEY      <- {id, act: approve|reject|remove|edit, plan?, lat?, lon?, days?}
// Guards: only the site may post, a hidden field catches robots, one connection may send only a few homes an hour, every field
// is length-limited plain text, the home must be in one of the eight lake ZIP codes, the listing link must be an https address, and the sender must tick that they are the listing
// agent or brokerage. The position comes from the U.S. Census Bureau's public geocoder and can be corrected before approval.
// Nothing is read from a listing website.
const SITE = 'https://wallymap.com', PER_HOUR = 5, DAYS = 60, MAX_PENDING = 200;
const ORIGINS = new Set([SITE, 'https://www.wallymap.com', 'http://localhost:8768']);
const BOX = {lat0: 41.20, lat1: 41.80, lon0: -75.60, lon1: -74.90};        // the eight ZIP codes' area, generously
// Homes are taken only in the eight ZIP codes around the lake, the same eight the homes page lists.
const ZIPS = new Set(['18426', '18428', '18431', '18436', '18438', '18445', '18451', '18464']);
const OUTSIDE = 'WallyMap lists homes in the eight ZIP codes around Lake Wallenpaupack: ' + [...ZIPS].join(', ') + '. This home is outside them, so we cannot add it.';
const cors = o => ({'Access-Control-Allow-Origin': ORIGINS.has(o) ? o : SITE, 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Vary': 'Origin'});
const json = (body, status, o, extra = {}) => new Response(JSON.stringify(body), {status, headers: {'Content-Type': 'application/json', ...cors(o), ...extra}});
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const day = t => new Date(t).toISOString().slice(0, 10);
async function hash(s){ const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)); return [...new Uint8Array(d)].slice(0, 12).map(b => b.toString(16).padStart(2, '0')).join(''); }
const txt = (v, max) => typeof v === 'string' ? v.replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max) : '';
const inBox = (lat, lon) => Number.isFinite(lat) && Number.isFinite(lon) && lat > BOX.lat0 && lat < BOX.lat1 && lon > BOX.lon0 && lon < BOX.lon1;
const load = async env => JSON.parse(await env.HOMES.get('homes') || '[]');
const save = (env, all) => env.HOMES.put('homes', JSON.stringify(all));
const live = (h, now) => h.status === 'approved' && h.until >= day(now);
// a price typed as a plain number ("399000", "249,000", "$1,299,900.00") is shown as dollars; anything else stays as the agent typed it
const usd = p => { const m = /^\$?\s*(\d[\d,]*)(\.\d\d?)?$/.exec(String(p || '').trim()); if (!m) return p; const n = +m[1].replace(/,/g, ''); return n >= 1000 ? '$' + n.toLocaleString('en-US') : p; };
const pub = h => ({id: h.id, t: h.t, town: h.town, price: usd(h.price), note: h.note, url: h.url, by: h.by, firm: h.firm, phone: h.phone, plan: h.plan, until: h.until,
  open: h.open, ...(h.lat != null ? {lat: h.lat, lon: h.lon} : {})});

async function geocode(addr, town, zip, fetcher){            // -> {lat, lon, zip} (lat, lon null when off the map) or null; a street-level estimate, checked by eye before approval
  try {
    const u = 'https://geocoding.geo.census.gov/geocoder/locations/onelineaddress?benchmark=Public_AR_Current&format=json&address=' + encodeURIComponent(`${addr}, ${town}, PA ${zip}`);
    const r = await fetcher(u); if (!r.ok) return null;
    const m = ((await r.json()).result || {}).addressMatches || []; if (!m.length) return null;
    const lat = +m[0].coordinates.y, lon = +m[0].coordinates.x, z = String((m[0].addressComponents || {}).zip || '');
    return inBox(lat, lon) ? {lat: +lat.toFixed(6), lon: +lon.toFixed(6), zip: z} : {lat: null, lon: null, zip: z};
  } catch { return null; }
}
function clean(b){                                            // -> a home, or a string saying what is wrong
  const h = {t: txt(b.t, 90), town: txt(b.town, 40), zip: txt(b.zip, 10).slice(0, 5), price: txt(b.price, 24), note: txt(b.note, 220), url: txt(b.url, 300),
    by: txt(b.by, 70), firm: txt(b.firm, 90), phone: txt(b.phone, 24), email: txt(b.email, 120), want: b.want === 'map' ? 'map' : 'free'};
  if (h.t.length < 4) return 'Add the address of the home.';
  if (!h.town) return 'Add the town.';
  if (!/^\d{5}$/.test(h.zip)) return 'Add the five-digit ZIP code of the home.';
  if (!ZIPS.has(h.zip)) return OUTSIDE;
  if (!h.by || !h.firm) return 'Add your name and your brokerage.';
  if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(h.email)) return 'Add an email address we can reach you at.';
  if (h.phone && h.phone.replace(/\D/g, '').length < 10) return 'That phone number looks short.';
  if (h.price && !/\d/.test(h.price)) return 'The asking price should be a number.';
  if (!h.url) return 'Add the link to the listing on your own or your brokerage\'s website. We check every home against it.';
  { let u; try { u = new URL(h.url); } catch { return 'The listing link should be a full web address.'; }
    if (u.protocol !== 'https:') return 'The listing link should start with https://.'; h.url = u.href; }
  if (b.listing !== true) return 'Tick the box to confirm you are the listing agent or brokerage.';
  h.open = (Array.isArray(b.open) ? b.open : []).slice(0, 4).map(o => ({d: txt(o && o.d, 10), time: txt(o && o.time, 30)})).filter(o => /^\d{4}-\d{2}-\d{2}$/.test(o.d));
  return h;
}
const FIELD = 'font:16px system-ui;padding:6px 8px;border:1px solid #bbb;border-radius:8px';
function adminPage(all, key, now){
  const row = h => `<form method="post" action="/admin?k=${esc(key)}" style="border:1px solid #ccc;border-left:6px solid ${h.status === 'pending' ? '#e08a3c' : '#4a8f6a'};border-radius:12px;padding:12px 16px;margin:12px 0">
<input type="hidden" name="id" value="${esc(h.id)}"><b style="font-size:19px">${esc(h.t)}, ${esc(h.town)}${h.zip ? ' ' + esc(h.zip) : ''}</b> · ${esc(h.price || 'no price')}<br>${esc(h.note)}
<p style="margin:6px 0">${esc(h.by)}, ${esc(h.firm)} · ${esc(h.phone)} · <a href="mailto:${esc(h.email)}">${esc(h.email)}</a><br>
${h.url ? `<a href="${esc(h.url)}" target="_blank" rel="noopener">Their listing page</a> · ` : '<b>no listing link</b> · '}<a href="https://www.zillow.com/homes/${encodeURIComponent(h.t + ' ' + h.town + ' PA')}_rb/" target="_blank" rel="noopener">Look it up on Zillow</a>
${h.lat != null ? ` · <a href="https://www.google.com/maps?q=${h.lat},${h.lon}" target="_blank" rel="noopener">Position on Google Maps</a> · <a href="${SITE}/?hp=${h.lat},${h.lon}" target="_blank" rel="noopener">Preview the lit house</a>` : ' · <b>no position found</b>'}</p>
${(h.open || []).map(o => `<p style="margin:2px 0">Open house ${esc(o.d)} ${esc(o.time)}</p>`).join('')}
<p style="margin:6px 0">Asked for: <b>${h.want === 'map' ? 'lit-up house on the map (paid)' : 'free card'}</b> · sent ${day(h.at)} · ${h.status}${h.status === 'approved' ? ` as <b>${h.plan === 'map' ? 'lit-up house' : 'free card'}</b> until ${h.until}` : ''}${h.check ? ` · check: ${esc(h.check)}` : ''}</p>
<p style="margin:6px 0">Position (lat, lon): <input name="ll" value="${h.lat != null ? h.lat + ', ' + h.lon : ''}" placeholder="41.4123, -75.2345" style="${FIELD};width:230px"> Days up: <input name="days" value="${DAYS}" style="${FIELD};width:60px"></p>
<button name="act" value="approve-free" style="${FIELD};background:#eef6f0">Approve: free card</button> <button name="act" value="approve-map" style="${FIELD};background:#fdf0dc">Approve: lit-up house</button>
<button name="act" value="edit" style="${FIELD}">Save position only</button> <button name="act" value="${h.status === 'pending' ? 'reject' : 'remove'}" style="${FIELD};color:#a33">${h.status === 'pending' ? 'Reject' : 'Take down'}</button></form>`;
  const pend = all.filter(h => h.status === 'pending'), up = all.filter(h => live(h, now)), old = all.filter(h => h.status === 'approved' && !live(h, now));
  return `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>WallyMap homes queue</title>
<body style="font:16px/1.4 system-ui;max-width:760px;margin:20px auto;padding:0 14px"><h1 style="margin:0">Homes queue</h1>
<p>Check each home against the agent's own listing page and Zillow before approving: is it for sale, does the price match, and is the sender the listing agent or brokerage?</p>
<h2>Waiting · ${pend.length}</h2>${pend.map(row).join('') || '<p>Nothing waiting.</p>'}<h2>Showing now · ${up.length}</h2>${up.map(row).join('') || '<p>None.</p>'}
${old.length ? `<h2>Expired · ${old.length}</h2>${old.map(row).join('')}` : ''}</body>`;
}
export async function handle(request, env, fetcher = fetch, now = Date.now()){
  const o = request.headers.get('Origin') || '', url = new URL(request.url), path = url.pathname.replace(/\/+$/, '') || '/';
  if (request.method === 'OPTIONS') return new Response(null, {status: 204, headers: cors(o)});
  if (path === '/admin'){
    const key = url.searchParams.get('k') || '';
    if (!env.ADMIN_KEY || key.length < 20 || key !== env.ADMIN_KEY) return new Response('Not found', {status: 404});
    let all = await load(env);
    if (request.method === 'POST'){
      const ct = request.headers.get('Content-Type') || '', b = ct.includes('json') ? await request.json() : Object.fromEntries(await request.formData());
      const h = all.find(x => x.id === b.id); if (!h) return new Response('No such home', {status: 404});
      if (typeof b.ll === 'string' && b.ll.trim()){ const [la, lo] = b.ll.split(',').map(Number); if (inBox(la, lo)){ h.lat = +la.toFixed(6); h.lon = +lo.toFixed(6); } }
      if (typeof b.check === 'string') h.check = txt(b.check, 200);
      const act = String(b.act || '');
      if (act.startsWith('approve')){ h.status = 'approved'; h.plan = act === 'approve-map' && h.lat != null ? 'map' : 'free';
        h.until = day(now + Math.min(365, Math.max(1, +b.days || DAYS)) * 864e5); }
      else if (act === 'reject' || act === 'remove') all = all.filter(x => x !== h);
      await save(env, all);
      if (ct.includes('json')) return json({ok: true}, 200, o);
      return new Response(null, {status: 303, headers: {Location: '/admin?k=' + encodeURIComponent(key)}});
    }
    if (url.searchParams.get('f') === 'json') return json({homes: all}, 200, o);
    return new Response(adminPage(all, key, now), {headers: {'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer'}});
  }
  if (request.method === 'GET' && path === '/') return json({listings: (await load(env)).filter(h => live(h, now)).map(pub)}, 200, o, {'Cache-Control': 'public, max-age=60'});
  if (request.method !== 'POST' || path !== '/submit') return json({error: 'Not supported.'}, 405, o);
  if (!ORIGINS.has(o)) return json({error: 'Homes are only accepted from the WallyMap form.'}, 403, o);
  let b; try { b = JSON.parse((await request.text()).slice(0, 4000)); } catch { return json({error: 'Could not read that.'}, 400, o); }
  if (b.website) return json({ok: true}, 200, o);              // the hidden field: a robot filled it in, so say thanks and keep nothing
  const h = clean(b); if (typeof h === 'string') return json({error: h}, 400, o);
  const who = 'rl:' + await hash((env.SALT || 'wally') + '|' + (request.headers.get('CF-Connecting-IP') || '') + '|' + Math.floor(now / 3600e3));
  const n = +(await env.HOMES.get(who) || 0);
  if (n >= PER_HOUR) return json({error: 'That is a lot of homes at once. Try again in an hour, or email info@wallymap.com.'}, 429, o);
  await env.HOMES.put(who, String(n + 1), {expirationTtl: 3700});
  const all = await load(env);
  if (all.filter(x => x.status === 'pending').length >= MAX_PENDING) return json({error: 'The queue is full for now. Please email info@wallymap.com.'}, 503, o);
  const g = await geocode(h.t, h.town, h.zip, fetcher);
  if (g && /^\d{5}$/.test(g.zip) && !ZIPS.has(g.zip)) return json({error: OUTSIDE}, 400, o);   // the address itself sits in another ZIP code
  Object.assign(h, {id: await hash(h.t + '|' + h.email + '|' + now), at: now, status: 'pending', lat: g ? g.lat : null, lon: g ? g.lon : null});
  all.push(h); await save(env, all);
  return json({ok: true}, 200, o);
}
export default { fetch: (request, env) => handle(request, env) };
