import {showOffer} from './sponsorship.js';
import {published,eventEdits} from './content.js';
import {installConditions,readings} from './conditions.js?v=3';
/* Lake Wallenpaupack map — the sky: live weather, night, fireworks, Santa, and the events list.
   © 2026 DeWitt Hutchins. All rights reserved.
   Test switches: ?wx=snow|rain|storm|fog|cloudy|clear  ?night=1  ?fx=fireworks|santa */
const TRAFFIC_KEY = '4eOfmF8XexLCSPsE5iGLfHHYVkbRUriY';      // TomTom key, restricted to this site's address; empty = no traffic layer
export function lakeDate(d = new Date()){
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', {timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'}).formatToParts(d).map(x => [x.type, x.value]));
  return {ymd: `${p.year}-${p.month}-${p.day}`, md: `${p.month}-${p.day}`, h: +p.hour + +p.minute / 60};
}

// The map uses the lake's Eastern clock even for visitors in other time zones.
export function fireworksScheduled(now, darkness, {fireworksDates = ['07-04', '12-31'], events = []}){
  if (darkness <= .85) return false;
  // Include visitors opening the map just after the New Year countdown.
  if (now.md === '01-01' && now.h < 1) return fireworksDates.includes('12-31');
  return now.h > 12 && (fireworksDates.includes(now.md) ||
    events.some(e => e.fx === 'fireworks' && e.d0 === now.ymd));
}

import {webcamSheet} from './webcams.js';
import region from './elsewhere-region.js';
export function initSky(c){
  const {THREE, scene, camera, M, D, openSheet, flyTo, esc, chips, maxH, getCamD, panel, tiles} = c;
  const Q = new URLSearchParams(location.search);
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const gl = document.getElementById('gl');
  const store = { get(k){ try { return localStorage.getItem(k); } catch(e){ return null; } }, set(k, v){ try { localStorage.setItem(k, v); } catch(e){} } };
  let animate = !c.LITE && store.get('lake-wx') !== 'off';

  /* ---------- overlays ---------- */
  const css = document.createElement('style');
  css.textContent = `#night,#haze,#flash,#wxc,#fxc{position:absolute;inset:0;pointer-events:none}
#wxc,#fxc{width:100%;height:100%}
#night{background:#101a3a;mix-blend-mode:multiply;opacity:0;transition:opacity 3s}
#haze{background:#8f979c;opacity:0;transition:opacity 3s}
#flash{background:#fff;opacity:0}
.chip.sky{background:var(--card);border-color:var(--ink)}
.chip.sky.alert{border-color:#b5562f;color:#8a3b30}
.chip.sky.fx{background:#7a3b2e;color:#fbf7ee;border-color:#7a3b2e}
#panel .wxnow{font:600 34px var(--serif);margin:2px 0 2px}
#panel .wxrow{display:grid;grid-template-columns:62px 46px 1fr;gap:8px;padding:6px 0;border-bottom:1px solid rgba(141,154,151,.55);font:500 16px var(--serif)}
#panel .wxrow small{color:var(--ink-soft);font-size:14px}
#panel .wxrow.cond{grid-template-columns:118px 1fr}
#panel .wxrow.cond>span:first-child{font:700 11px var(--sc);letter-spacing:.12em;color:var(--ink-soft);align-self:center}
#panel .wxalert{border-left:3px solid #b5562f;padding:2px 0 2px 10px;margin:10px 0}
#soon{display:flex;align-items:center;gap:6px;margin-top:8px;pointer-events:auto;max-width:100%;overflow-x:auto;scrollbar-width:none}
#soon::-webkit-scrollbar{display:none}
#soon>span{font:700 11px var(--sc);letter-spacing:.12em;color:#7a3b2e;white-space:nowrap;padding:0 2px 0 4px;text-shadow:0 0 6px var(--card),0 0 6px var(--card)}
#soon button{flex:none;font:500 15px var(--serif);padding:6px 11px;border:1px solid var(--rule);border-radius:16px;background:var(--card);color:var(--ink);cursor:pointer;white-space:nowrap;min-height:34px}
#soon button b{font:700 11px var(--sc);letter-spacing:.08em;color:#7a3b2e;margin-right:6px}
#soon button.x{padding:6px 10px;color:var(--ink-soft)}
body.embed #soon,body.tour #soon,body.riding #soon{display:none!important}
#panel h3.mk{font:700 12px var(--sc);letter-spacing:.14em;color:var(--ink-soft);margin:16px 0 0;padding-bottom:4px;border-bottom:1px solid var(--ink)}
#panel .ev{display:grid;grid-template-columns:64px 1fr;gap:12px;padding:10px 0;border-bottom:1px solid rgba(141,154,151,.55)}
#panel .ev .when{overflow-wrap:anywhere;font:700 11px var(--sc);letter-spacing:.12em;color:#7a3b2e;text-align:center;line-height:1.25}
#panel .ev .when b{display:block;font:600 26px var(--serif);letter-spacing:0;color:var(--ink)}
#panel .ev h3{margin:0;font:600 18.5px var(--serif)}
#panel .ev h3 button{all:unset;cursor:pointer}
#panel .ev h3 button:hover{color:#7a3b2e}
#panel .ev p{margin:2px 0 0;font-size:15.5px;line-height:1.3}
#panel .ev .meta{font:600 10.5px var(--sc);letter-spacing:.12em;color:var(--ink-soft)}
#panel .ev a{color:#7a3b2e}
#panel .tog{font:700 12px var(--sc);letter-spacing:.14em;background:none;border:1px solid var(--ink);color:var(--ink);padding:8px 12px;cursor:pointer;margin-top:12px}`;
  document.head.appendChild(css);
  const mk = (tag, id) => { const e = document.createElement(tag); e.id = id; return e; };
  const night = mk('div', 'night'), haze = mk('div', 'haze'), wxc = mk('canvas', 'wxc'), fxc = mk('canvas', 'fxc'), flash = mk('div', 'flash');
  gl.after(haze, night, wxc, fxc, flash);
  const wg = wxc.getContext('2d'), fg = fxc.getContext('2d');
  let CW = 1, CH = 1;
  function fit(){ CW = gl.clientWidth; CH = gl.clientHeight; for (const cv of [wxc, fxc]){ cv.width = CW; cv.height = CH; } }
  addEventListener('resize', fit); fit();

  /* ---------- time at the lake ---------- */
  const LAT = 41.42, LON = -75.22;
  let handHour = null;                               // an hour set by hand from the Time and season sheet, or null for the real time
  const nowD = () => { if (handHour == null) return new Date(); const d = new Date(), h = lakeDate(d).h; return new Date(d.getTime() + (handHour - h) * 36e5); };
  function sunAlt(d = nowD()){                    // degrees above the horizon, good to about a degree
    const n = d / 864e5 - 10957.5, L = (280.46 + .9856474 * n) % 360, g = (357.528 + .9856003 * n) * Math.PI / 180;
    const lam = (L + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * Math.PI / 180, eps = 23.439 * Math.PI / 180;
    const ra = Math.atan2(Math.cos(eps) * Math.sin(lam), Math.cos(lam)), dec = Math.asin(Math.sin(eps) * Math.sin(lam));
    const gmst = (18.697374558 + 24.06570982441908 * n) % 24, ha = (gmst * 15 + LON) * Math.PI / 180 - ra, la = LAT * Math.PI / 180;
    return Math.asin(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(ha)) * 180 / Math.PI;
  }
  const dark = () => handHour != null ? Math.min(1, Math.max(0, (3 - sunAlt()) / 10)) : Q.has('day') ? 0 : Q.has('night') || Q.has('fx') ? 1 : Math.min(1, Math.max(0, (3 - sunAlt()) / 10));   // 0 by day, 1 once the sun is 7° down

  /* ---------- weather: National Weather Service hourly forecast for the lake ---------- */
  const W = {kind: 'clear', heavy: 0, cover: 0, wind: 0, dir: 270, temp: null, text: '', periods: [], alerts: [], ok: false, fetched: null, stale: true};
  const DIRS = ['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSW','SW','WSW','W','WNW','NW','NNW'];
  function read(text, pop){
    const s = text.toLowerCase(), maybe = /chance/.test(s) && (pop == null || pop < 55);
    let kind = 'clear', cover = 0;
    if (/mostly (sunny|clear)/.test(s)) cover = .2; else if (/partly/.test(s)) cover = .45; else if (/mostly cloudy/.test(s)) cover = .75; else if (/cloud|overcast/.test(s)) cover = 1;
    if (cover > .3) kind = 'cloudy';
    if (!maybe){
      if (/thunder/.test(s)) kind = 'storm'; else if (/snow|flurr|blizzard|sleet|wintry|ice|freezing/.test(s)) kind = 'snow';
      else if (/rain|shower|drizzle/.test(s)) kind = 'rain'; else if (/fog|haze|mist/.test(s)) kind = 'fog';
    } else cover = Math.max(cover, .7), kind = 'cloudy';
    if (kind !== 'clear' && kind !== 'cloudy') cover = Math.max(cover, .9);
    return {kind, cover, heavy: /heavy/.test(s) ? 1 : /light|flurr|drizzle/.test(s) ? .35 : .65};
  }
  const chip = document.createElement('button'); chip.className = 'chip sky'; chip.dataset.menu='conditions'; chip.textContent='Weather · loading'; chip.onclick = weatherSheet; chips.prepend(chip);
  async function load(){
    try {
      const [f, a] = await Promise.all([
        fetch('https://api.weather.gov/gridpoints/BGM/94,30/forecast/hourly').then(r => r.json()),
        fetch(`https://api.weather.gov/alerts/active?point=${LAT},${LON}`).then(r => r.json()).catch(() => ({features: []}))]);
      const now = Date.now(), ps = f.properties.periods.filter(p => new Date(p.endTime) > now);
      const p = ps[0]; if (!p) throw new Error('No current forecast');
      Object.assign(W, read(p.shortForecast, p.probabilityOfPrecipitation && p.probabilityOfPrecipitation.value),
        {temp: p.temperature, text: p.shortForecast, wind: parseInt(p.windSpeed) || 0, dir: Math.max(0, DIRS.indexOf(p.windDirection)) * 22.5, from: p.windDirection, periods: ps.slice(0, 12),
         alerts: (a.features || []).map(x => x.properties), ok: true, fetched: Date.now(), stale: false});
    store.set('wally-weather',JSON.stringify(W));
    } catch(e){try{const old=JSON.parse(store.get('wally-weather'));if(old?.fetched)Object.assign(W,old);}catch{} W.stale=true;}
    const force = Q.get('wx');
    if (force) Object.assign(W, {kind: force, cover: force === 'clear' ? 0 : .9, heavy: .8, wind: W.wind || 9, text: W.text || force, ok: true});
    apply();
  }
  function apply(){
    if (W.ok){ chip.style.display = ''; chip.textContent = (W.temp != null ? W.temp + '° ' : '') + W.text; chip.classList.toggle('alert', W.alerts.length > 0);
      if(W.stale)chip.textContent += ' · saved';
      chip.title = W.alerts.length ? W.alerts.map(a => a.event).join(', ') : 'Weather at the lake'; }
    if(!W.ok){chip.style.display='';chip.textContent='Weather unavailable';} seed(); clouds();
  }
  const views = webcamSheet(c, region.webcams, weatherSheet);
  if (views) {
    c.hooks.webcams = views;
    if (Q.has('webcams')) views();
  }
  installConditions(c,region.slug,weatherSheet,views);
  function weatherSheet(){
    const hr = t => new Date(t).toLocaleTimeString('en-US', {timeZone: 'America/New_York', hour: 'numeric'});
    openSheet('Weather', 'At the lake now',
      `<p class="notice">${W.fetched ? (W.stale || !navigator.onLine || Date.now()-W.fetched>3600000 ? 'Saved forecast · may be out of date. ' : 'Forecast refreshed ') + new Date(W.fetched).toLocaleString('en-US',{timeZone:'America/New_York'}) + ' Eastern.' : 'Live weather is unavailable. The map scenery does not indicate current conditions.'}</p><div class="wxnow">${W.temp != null ? W.temp + '°F' : ''}</div><p>${esc(W.text)}${W.wind ? ` · wind ${esc(W.from || '')} ${W.wind} mph` : ''}</p>` +
      (c.hooks?.conditions?'<button class="tog" id="wxLive">Live conditions →</button>':'') +
      (views ? '<button class="tog" id="wxViews">View webcams →</button>' : '') +
      W.alerts.map(a => `<div class="wxalert"><b>${esc(a.event)}</b><br><span class="fine" style="margin:0">${esc(a.headline || '')}</span></div>`).join('') +
      `<div class="sec">Next hours</div>` + W.periods.map(p => `<div class="wxrow"><span>${hr(p.startTime)}</span><b>${p.temperature}°</b><span>${esc(p.shortForecast)} <small>${esc(p.windDirection)} ${esc(p.windSpeed)}</small></span></div>`).join('') +
`<div class="sec">Sun and moon</div>${skyRows()}<div id="cond">${condHTML()}</div>` +
            `<button class="tog" id="wxTog">${c.LITE ? 'Effects off in lightweight mode' : animate ? 'Turn weather effects off' : 'Turn weather effects on'}</button>
       <p class="fine">Hourly forecast and alerts from the U.S. National Weather Service for the middle of the lake. The rain, snow, clouds and night shading on the map follow it; they are an illustration, not a radar picture.</p>`);
    if(c.hooks?.conditions)panel.querySelector('#wxLive').onclick=c.hooks.conditions;
    if (views) panel.querySelector('#wxViews').onclick = views;
    panel.querySelector('#wxTog').onclick = () => { animate = !c.LITE && !animate; store.set('lake-wx', animate ? 'on' : 'off'); apply(); weatherSheet(); };
    loadCond().then(() => { const el = panel.querySelector('#cond'); if (el) el.innerHTML = condHTML(); });
  }

  /* sun, moon, and the river below the dam (U.S. Geological Survey gauges, public domain) */
  const clock = d => d ? d.toLocaleTimeString('en-US', {timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit'}) : '—';
  function sunTimes(){
    const t0 = Date.now() - lakeDate().h * 36e5; let up = null, down = null, prev = sunAlt(new Date(t0));
    for (let m = 2; m <= 1440; m += 2){ const a = sunAlt(new Date(t0 + m * 6e4));
      if (prev < -.83 && a >= -.83) up = new Date(t0 + m * 6e4); if (prev >= -.83 && a < -.83) down = new Date(t0 + m * 6e4); prev = a; }
    return {up, down};
  }
  function moon(){
    const P = 29.530588853, age = (((Date.now() / 864e5 - 10962.76) % P) + P) % P, f = age / P;
    const names = ['New moon', 'Waxing crescent', 'First quarter', 'Waxing gibbous', 'Full moon', 'Waning gibbous', 'Last quarter', 'Waning crescent'];
    return {name: names[Math.round(f * 8) % 8], lit: Math.round((1 - Math.cos(2 * Math.PI * f)) * 50), toFull: ((P / 2 - age) + P) % P};
  }
  const row = (k, v, sm) => `<div class="wxrow cond"><span>${k}</span><span><b>${v}</b>${sm ? ` <small>${sm}</small>` : ''}</span></div>`;
  function skyRows(){
    const s = sunTimes(), m = moon(), len = s.up && s.down ? (s.down - s.up) / 6e4 : 0, d = Math.round(m.toFull);
    return row('Sunrise', clock(s.up)) + row('Sunset', clock(s.down), len ? `${Math.floor(len / 60)} h ${Math.round(len % 60)} min of daylight` : '') +
      row('Moon', m.name, `${m.lit}% lit${d > 0 && d < 15 && m.name !== 'Full moon' ? ` · full in ${d} day${d === 1 ? '' : 's'}` : ''}`);
  }
  let COND = null, condAt = 0;
  async function loadCond(){
    if(COND && Date.now()-condAt<240000)return;
    try{
      const d=await readings('wallenpaupack',new AbortController().signal);
      COND={};condAt=Date.now();
      ['01431500','01432055'].forEach((id,i)=>{
        COND[id]={};
        for(const [code,o] of Object.entries(d.water?.[i]||{})){
          if(Date.now()-Date.parse(o.at)<10800000)COND[id][code]={v:o.value,t:new Date(o.at)};
        }
      });
    }catch{COND={}}
  }
  function condHTML(){
    const head = '<div class="sec">Water</div>', link = `<p class="fine">Lake level, and when the power plant is running, are posted by the dam's operator at <a href="https://safewaters.com/facility/wallenpaupack/" target="_blank" rel="noopener">safewaters.com</a>.</p>`;
    if (!COND) return head + '<p class="fine">Reading the river gauges…</p>' + link;
    const g = (s, c) => COND[s] && COND[s][c], f = c => Math.round(c * 9 / 5 + 32), cfs = n => Math.round(n).toLocaleString('en-US');
    const hT = g('01431500', '00010'), hQ = g('01431500', '00060'), bQ = g('01432055', '00060'), bT = g('01432055', '00010');
    const rows = (hT ? row('River temp', `${f(hT.v)}°F`, 'Lackawaxen at Hawley') : '') + (hQ ? row('River flow', `${cfs(hQ.v)} cfs`, 'Lackawaxen at Hawley') : '') +
      (bQ ? row('Below the plant', `${cfs(bQ.v)} cfs`, `Lackawaxen near Baoba${bT ? ` · ${f(bT.v)}°F` : ''}`) : '');
    const at = hT || hQ || bQ;
    return head + (rows ? rows + `<p class="fine">River readings from U.S. Geological Survey gauges${at ? `, last at ${clock(at.t)}` : ''}; provisional. These are the river, not the lake: there is no public gauge for the lake's own water temperature.</p>` : '<p class="fine">The river gauges are not answering just now.</p>') + link;
  }

  /* rain and snow fall across the screen, leaning with the wind as seen from where you are looking */
  let drops = [];
  function seed(){
    const wet = animate && !still && (W.kind === 'rain' || W.kind === 'storm' || W.kind === 'snow');
    const n = wet ? Math.round((W.kind === 'snow' ? 150 : 210) * (.4 + W.heavy) * Math.min(2, CW * CH / 9e5)) : 0;
    drops = Array.from({length: n}, () => ({x: Math.random() * CW, y: Math.random() * CH, k: .6 + Math.random() * .8, ph: Math.random() * 6.3}));
  }
  const v0 = new THREE.Vector3(), v1 = new THREE.Vector3();
  function lean(){                                   // the wind's direction on screen, from the camera's point of view
    const a = W.dir * Math.PI / 180; v0.set(0, 0, 0).project(camera); v1.set(-Math.sin(a) * 800, 0, Math.cos(a) * 800).project(camera);
    const dx = (v1.x - v0.x), dy = -(v1.y - v0.y), l = Math.hypot(dx, dy) || 1; return dx / l;
  }
  function precip(t, dt){
    wg.clearRect(0, 0, CW, CH); if (!drops.length) return;
    const snow = W.kind === 'snow', push = lean() * Math.min(1.2, W.wind / 14);
    if (snow){ wg.fillStyle = 'rgba(255,255,255,.95)'; wg.strokeStyle = 'rgba(96,116,138,.45)'; wg.lineWidth = .8; }
    else { wg.strokeStyle = 'rgba(62,88,116,.42)'; wg.lineWidth = 1.1; wg.beginPath(); }
    for (const d of drops){
      const vy = snow ? 55 * d.k : 950 * d.k, vx = snow ? push * 70 + Math.sin(t * 1.3 + d.ph) * 18 : push * 420;
      d.x += vx * dt; d.y += vy * dt;
      if (d.y > CH + 20){ d.y = -20; d.x = Math.random() * CW; } if (d.x > CW + 20) d.x = -20; else if (d.x < -20) d.x = CW + 20;
      if (snow){ wg.beginPath(); wg.arc(d.x, d.y, 1.1 + d.k * 1.3, 0, 6.3); wg.fill(); wg.stroke(); }
      else { wg.moveTo(d.x, d.y); wg.lineTo(d.x - vx * .017, d.y - vy * .017); }
    }
    if (!snow) wg.stroke();
  }

  /* clouds drift over the lake with the wind */
  const cg = new THREE.Group(); scene.add(cg);
  const ctex = [0, 1, 2].map(() => { const cv = document.createElement('canvas'); cv.width = cv.height = 256; const x = cv.getContext('2d');
    for (let i = 0; i < 7; i++){ const px = 70 + Math.random() * 116, py = 96 + Math.random() * 64, r = 38 + Math.random() * 44, gr = x.createRadialGradient(px, py, 0, px, py, r);
      gr.addColorStop(0, 'rgba(255,255,255,.75)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 256, 256); }
    return new THREE.CanvasTexture(cv); });
  const span = M.xmax - M.xmin, zspan = M.zmax - M.zmin;
  function clouds(){
    const want = animate ? Math.round(W.cover * 22) : 0;
    while (cg.children.length > want){ const m = cg.children[cg.children.length - 1]; cg.remove(m); m.geometry.dispose(); m.material.dispose(); }
    while (cg.children.length < want){
      const s = 1800 + Math.random() * 3200, grey = W.kind === 'rain' || W.kind === 'storm' ? .8 : 1;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s * .7).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({map: ctex[cg.children.length % 3], transparent: true, opacity: .5, depthWrite: false, color: new THREE.Color(grey, grey, grey)}));
      m.position.set(M.xmin + Math.random() * span, maxH + 700 + Math.random() * 500, M.zmin + Math.random() * zspan); m.rotation.y = Math.random() * 6.3; m.renderOrder = 6; cg.add(m);
    }
  }
  function drift(dt, camD){
    if (!cg.children.length) return;
    const a = W.dir * Math.PI / 180, sp = still ? 0 : (6 + W.wind) * 4, fade = Math.min(1, Math.max(0, (camD - 1800) / 2500));
    for (const m of cg.children){ m.position.x += -Math.sin(a) * sp * dt; m.position.z += Math.cos(a) * sp * dt; m.material.opacity = .5 * fade;
      if (m.position.x > M.xmax + 2500) m.position.x = M.xmin - 2500; else if (m.position.x < M.xmin - 2500) m.position.x = M.xmax + 2500;
      if (m.position.z > M.zmax + 2500) m.position.z = M.zmin - 2500; else if (m.position.z < M.zmin - 2500) m.position.z = M.zmax + 2500; }
    cg.visible = fade > 0;
  }
  let nextFlash = 0;
  function mood(t){
    const dk = dark();
    night.style.opacity = (animate ? dk * .42 : 0).toFixed(2);
    haze.style.opacity = (animate ? (W.kind === 'fog' ? .34 : W.cover * .13) * (1 - dk * .6) : 0).toFixed(2);
    if (animate && !still && W.kind === 'storm'){ if (!nextFlash) nextFlash = t + 4 + Math.random() * 8;
      if (t > nextFlash){ flash.animate([{opacity: 0}, {opacity: .55}, {opacity: .1}, {opacity: .4}, {opacity: 0}], {duration: 420}); nextFlash = t + 6 + Math.random() * 14; } }
  }

  /* ---------- events ---------- */
  let EV = {events: []};
  const toXZ = (lat, lon) => [(lon - M.lon0) * M.kx, -(lat - M.lat0) * M.kz];
  const fmt = (ymd, o) => new Date(ymd + 'T12:00:00').toLocaleDateString('en-US', o);
  const eventImage = key=>{
    const fallback=/music|concert|jazz/i.test(key)?'/event-art/music.jpg':'/event-art/calendar.svg';
    const photo=EV.pictures?.[key]||[fallback,'Category illustration'];
    return `<div style="margin-bottom:6px"><img src="${esc(photo[0])}" referrerpolicy="no-referrer" loading="lazy" alt="" style="width:100%;height:104px;object-fit:cover;border-radius:10px" onerror="this.onerror=null;this.nextElementSibling.textContent='Category illustration';this.src='${fallback}'"><small>${esc(photo[1])}</small></div>`;
  };
  function upcoming(){
    const today = lakeDate().ymd, rows=EV.events.slice();
    for(const g of MU.gigs||[]){
      if(rows.some(e=>e.d0===g.d&&(e.n===g.act||e.note?.includes(g.act))))continue;
      rows.push({...g,d0:g.d,n:(g.what?.startsWith('Fireside Live')?'Fireside Live · ':'')+g.act+' at '+g.venue,note:g.what});
    }
    return rows.filter(e => (e.d1 || e.d0 || '9999') >= today || !e.d0).sort((a, b) => (a.d0 || a.sort || '9999').localeCompare(b.d0 || b.sort || '9999')); }
  function eventsSheet(){
    const list = upcoming();
    const row = (e, i) => { const tba = !e.d0;
      const when = tba ? `<div class="when">${esc(e.usual || 'Date to come')}</div>` : `<div class="when">${fmt(e.d0, {month: 'short'}).toUpperCase()}<b>${+e.d0.slice(8)}</b>${e.d1 && e.d1 !== e.d0 ? 'to ' + fmt(e.d1, {month: 'short', day: 'numeric'}) : fmt(e.d0, {weekday: 'short'}).toUpperCase()}</div>`;
      const name = e.lat ? `<button data-ev="${i}">${esc(e.n)}</button>` : esc(e.n);
      return `<div class="ev" data-ew-event>${when}<div>${eventImage(e.act||e.n)}<h3>${name}</h3>${e.n==='Restaurant Month in Hawley & Honesdale'?'<a href="/guide/restaurant-month.html">Explore 18 specials on the map →</a>':''}<div class="meta">${esc([e.time, e.where].filter(Boolean).join(' · '))}</div>${e.note ? `<p>${esc(e.note)}</p>` : ''}${tba && e.last ? `<p class="fine" style="margin:2px 0 0">Next date not announced yet. Last held ${esc(e.last)}.</p>` : ''}${e.url ? `<p><a href="${esc(e.url)}" target="_blank" rel="noopener">Details from the organiser</a></p>` : ''}</div></div>`; };
    const mk = markets(), mrow = (m, i) => { const k = m.k, nx = m.nx, s = nx || (k.seasons || [])[0] || {};
      const when = nx ? `<div class="when">${fmt(nx.d, {month: 'short'}).toUpperCase()}<b>${+nx.d.slice(8)}</b>${fmt(nx.d, {weekday: 'short'}).toUpperCase()}</div>` : '<div class="when">Back in season</div>';
      return `<div class="ev">${when}<div>${eventImage(k.n)}<h3>${s.lat ? `<button data-mk="${i}">${esc(k.n)}</button>` : esc(k.n)}</h3><div class="meta">${esc([DOW[k.dow] + 's ' + k.time, s.where].filter(Boolean).join(' · '))}</div><p>${esc(k.note)}</p>${k.url ? `<a href="${esc(k.url)}" target="_blank" rel="noopener">${esc(k.by || 'Details')}</a>` : ''}</div></div>`; };
    const mkHtml = mk.length ? '<h3 class="mk">Farmers markets</h3>' + mk.map(mrow).join('') + (stands.length ? `<p class="fine" style="margin-top:8px">Also on the map: ${stands.length} farm stands and farm markets. <button class="lnk" data-stands>Show them</button></p>` : '') + '<h3 class="mk">Events</h3>' : '';
    openSheet('What’s on', 'Events and markets around the lake', mkHtml + (list.length ? list.map(row).join('') : '<p>No events listed yet.</p>') +
      `<p class="fine">Collected from the organisers' own pages${EV.updated ? ', last checked ' + fmt(EV.updated, {month: 'long', day: 'numeric', year: 'numeric'}) : ''}. Dates and times change: check with the organiser before you go.</p>`);
    showOffer(panel,'events');
    panel.querySelectorAll('button[data-ev]').forEach(b => b.onclick = () => { const e = list[+b.dataset.ev], [x, z] = toXZ(e.lat, e.lon); flyTo(x, z, 2600); });
    panel.querySelectorAll('button[data-mk]').forEach(b => b.onclick = () => { const m = mk[+b.dataset.mk], s = m.nx || m.k.seasons[0], [x, z] = toXZ(s.lat, s.lon); flyTo(x, z, 2600); });
    c.hooks.mapRows?.('[data-mk],[data-ev]',b=>{
      const m=mk[+b.dataset.mk],e=m?(m.nx||m.k.seasons[0]):list[+b.dataset.ev];
      const [x,z]=toXZ(e.lat,e.lon);return {x,z};
    });
    const sb = panel.querySelector('button[data-stands]'); if (sb) sb.onclick = () => { openSheet('On the map','Farm stands and markets','<div class="plist">'+stands.map(p=>`<button data-poi="${esc(p.id)}">${esc(p.name)}</button>`).join('')+'</div>'); c.hooks.showCollection(stands.map(p=>p.id),eventsSheet); };
  }
  const DOW = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const stands = (D.pois || []).filter(p => p.kind === 'Farmers market');
  /* farmers markets: weekly, so the next market day is worked out from the weekday and the season */
  const addDays = (ymd, n) => { const d = new Date(ymd + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const inMonths = (s, m) => s.m0 == null || (s.m0 <= s.m1 ? m >= s.m0 && m <= s.m1 : m >= s.m0 || m <= s.m1);
  function nextMarket(k){                      // -> {d, where, lat, lon} for the next market day within its season, or null when the season is over
    const today = lakeDate().ymd;
    for (let i = 0; i < 400; i++){ const d = addDays(today, i);
      if (k.d1 && d > k.d1) return null; if (k.d0 && d < k.d0) continue;
      if (new Date(d + 'T12:00:00Z').getUTCDay() !== k.dow) continue;
      const s = (k.seasons || []).find(s => inMonths(s, +d.slice(5, 7))); if (s) return {d, ...s}; }
    return null;
  }
  const markets = () => (EV.markets || []).map(k => ({k, nx: nextMarket(k)})).sort((a, b) => (a.nx ? a.nx.d : '9999').localeCompare(b.nx ? b.nx.d : '9999'));
  const short = ymd => { const t = lakeDate().ymd; return ymd === t ? 'TODAY' : ymd === addDays(t, 1) ? 'TOMORROW' : ymd < addDays(t, 7) ? fmt(ymd, {weekday: 'short'}).toUpperCase() : fmt(ymd, {month: 'short', day: 'numeric'}).toUpperCase(); };
  function soon(){                             // the "Coming up" line under the menu: the next few dated events and market days
    document.getElementById('soon')?.remove();
    const today = lakeDate().ymd; if (store.get('lake-soon-off') === today) return;
    const items = EV.events.map(e=>e.dates?{...e,d0:e.dates.find(d=>d>=today)}:e).filter(e => e.d0 && (e.d1 || e.d0) >= today && !(e.d0 < today && e.d1 > addDays(today, 6))).map(e => ({d: e.d0 < today ? today : e.d0, n: e.n})).filter(i => !(MU.gigs || []).some(g => g.d === i.d && g.act === i.n))
      .concat(markets().filter(m => m.nx).map(m => ({d: m.nx.d, n: m.k.n}))).sort((a, b) => a.d.localeCompare(b.d)).slice(0, 3);
    const nav = document.getElementById('nav'); if ((!items.length && !gigs(6).length) || !nav) return;
    const el = document.createElement('div'); el.id = 'soon'; el.setAttribute('aria-label', 'Coming up around the lake');
    el.innerHTML = '<span>Coming up</span>' + items.map(i => `<button data-s><b>${short(i.d)}</b>${esc(i.n)}</button>`).join('') + '<button data-s>All events</button><button class="x" aria-label="Hide for today">×</button>';
    nav.after(el);
    el.querySelectorAll('button[data-s]').forEach(b => b.onclick = eventsSheet);
    const mg = gigs(6); if (mg.length){ const t = mg.filter(g => g.d === today), b = document.createElement('button');
      b.innerHTML = t.length ? `<b>TONIGHT</b>Live music${t.length === 1 ? ' at ' + esc(t[0].venue) : ' · ' + t.length + ' places'}` : '<b>' + short(mg[0].d) + '</b>Live music'; b.onclick = musicSheet;
      el.querySelector('span').after(b); }
    el.querySelector('.x').onclick = () => { store.set('lake-soon-off', today); el.remove(); };
  }
  /* ---------- live music: dated gigs and weekly nights, hand-collected from the venues' own pages (music.json) ---------- */
  let MU = {gigs: [], weekly: []};
  c.hooks.planEvents = () => [...EV.events, ...gigs(90)];
  function gigs(days = 35){                    // dated gigs plus the weekly nights laid out as dates, from today on
    const today = lakeDate().ymd, end = addDays(today, days), out = (MU.gigs || []).filter(g => g.d >= today && g.d <= end).map(g => ({...g}));
    for (const w of MU.weekly || []) for (let i = 0; i <= Math.min(days, 13); i++){ const d = addDays(today, i);
      if (new Date(d + 'T12:00:00Z').getUTCDay() !== w.dow || (w.d0 && d < w.d0) || (w.d1 && d > w.d1) || (w.skip || []).includes(d)) continue;
      if (!out.some(g => g.d === d && g.venue === w.venue)) out.push({...w, d, weekly: true}); }
    return out.sort((a, b) => (a.d + (a.t24 || '')).localeCompare(b.d + (b.t24 || '')));
  }
  function musicSheet(){
    const list = gigs(), today = lakeDate().ymd; let day = '';
    const head = d => d === today ? 'Tonight' : d === addDays(today, 1) ? 'Tomorrow' : fmt(d, {weekday: 'long', month: 'long', day: 'numeric'});
    const row = (g, i) => (g.d !== day ? (day = g.d, `<h3 class="mk">${head(g.d)}</h3>`) : '') +
      `<div class="ev"><div class="when">${esc(g.time || '')}</div><div>${eventImage(g.act)}<h3>${g.lat ? `<button data-gig="${i}">${esc(g.act || 'Live music')}</button>` : esc(g.act || 'Live music')}</h3><div class="meta">${esc([g.venue, g.where].filter(Boolean).join(' · '))}</div>${g.what || g.cover ? `<p>${esc([g.what, g.cover].filter(Boolean).join(' '))}</p>` : ''}${g.url ? `<a href="${esc(g.url)}" target="_blank" rel="noopener">${g.weekly ? 'Weekly, per the venue' : 'From the venue'}</a>` : ''}</div></div>`;
    openSheet('What’s on', 'Live music around the lake', (list.length ? (list[0].d !== today ? '<p>Nothing listed for tonight. Here is what is coming up.</p>' : '') + list.map(row).join('') : '<p>No live music listed for the next few weeks.</p>') +
      `<p class="fine">Collected by hand from the venues' own pages${MU.updated ? ', last checked ' + fmt(MU.updated, {month: 'long', day: 'numeric', year: 'numeric'}) : ''}. Many bars only post on social media, so this is not every gig. Line-ups change: check with the venue before you go.</p>
       <p class="fine">Run a venue? <a href="mailto:info@wallymap.com?subject=Live%20music%20at%20our%20venue">Send your schedule</a> and it goes on the map.</p>`);
    panel.querySelectorAll('button[data-gig]').forEach(b => b.onclick = () => { const g = list[+b.dataset.gig], [x, z] = toXZ(g.lat, g.lon); flyTo(x, z, 2600); });
    c.hooks.mapRows?.('[data-gig]',b=>{
      const g=list[+b.dataset.gig],[x,z]=toXZ(g.lat,g.lon);return {x,z};
    });
  }
  fetch('music.json', {cache: 'no-cache'}).then(r => r.ok ? r.json() : MU).then(j => { MU = j; c.hooks.updateAgenda?.(); if (!gigs().length) return;
    const b = document.createElement('button'); b.className = 'chip'; b.textContent = 'Live music'; b.onclick = musicSheet; chips.append(b);
    soon(); if (Q.has('music')) setTimeout(musicSheet, 800); }).catch(() => {});
  const bEv = document.getElementById('bEvents'); if (bEv) bEv.onclick = eventsSheet;

  /* ---------- live traffic on the major roads (TomTom flow tiles, laid over the ground) ---------- */
  const tkey = Q.get('tk') || TRAFFIC_KEY;
  if (tkey){
    const TS = 2048, tc = document.createElement('canvas'); tc.width = tc.height = TS; const tx = tc.getContext('2d');
    const ttex = new THREE.CanvasTexture(tc); ttex.colorSpace = THREE.SRGBColorSpace; ttex.anisotropy = 8;
    const tg = new THREE.Group(); tg.visible = false; scene.add(tg);
    const tm = new THREE.MeshBasicMaterial({map: ttex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2});
    for (const t of tiles){ const m = new THREE.Mesh(t.mesh.geometry, tm); m.renderOrder = 1; tg.add(m); }
    const XS = M.xmax - M.xmin, ZS = M.zmax - M.zmin, px = x => (x - M.xmin) / XS * TS, pz = z => (z - M.zmin) / ZS * TS;
    const Z = 12, n = 2 ** Z, lon2x = lon => Math.floor((lon + 180) / 360 * n), lat2y = lat => Math.floor((1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 * n);
    const x2lon = x => x / n * 360 - 180, y2lat = y => Math.atan(Math.sinh(Math.PI * (1 - 2 * y / n))) * 180 / Math.PI;
    let on = false, timer = 0;
    const tchip = document.createElement('button');tchip.dataset.menu='conditions'; tchip.className = 'chip sky'; tchip.textContent = 'Traffic'; tchip.title = 'Live traffic on the major roads'; chip.after(tchip);
    const credit = document.getElementById('credit');
    async function draw(){
      const jobs = [];
      for (let x = lon2x(M.W); x <= lon2x(M.E); x++) for (let y = lat2y(M.N); y <= lat2y(M.S); y++) jobs.push(new Promise(res => { const im = new Image(); im.crossOrigin = 'anonymous';
        im.onload = () => res({im, x, y}); im.onerror = () => res(null); im.src = `https://api.tomtom.com/traffic/map/4/tile/flow/relative0/${Z}/${x}/${y}.png?key=${encodeURIComponent(tkey)}&tileSize=512`; }));
      const got = (await Promise.all(jobs)).filter(Boolean);
      if (!got.length){ tchip.textContent = 'Traffic unavailable'; return; }
      tx.globalCompositeOperation = 'source-over'; tx.clearRect(0, 0, TS, TS);
      for (const {im, x, y} of got){ const [x0, z0] = toXZ(y2lat(y), x2lon(x)), [x1, z1] = toXZ(y2lat(y + 1), x2lon(x + 1)); tx.drawImage(im, px(x0), pz(z0), px(x1) - px(x0), pz(z1) - pz(z0)); }
      tx.globalCompositeOperation = 'destination-in'; tx.lineCap = tx.lineJoin = 'round'; tx.strokeStyle = '#000'; tx.lineWidth = 90 / XS * TS; tx.beginPath();   // keep only what lies along a major road
      for (const r of D.roads) if (r.k !== 'street') r.p.forEach((p, i) => i ? tx.lineTo(px(p[0]), pz(p[1])) : tx.moveTo(px(p[0]), pz(p[1])));
      tx.stroke(); tx.globalCompositeOperation = 'source-over'; ttex.needsUpdate = true;
      tchip.textContent = 'Traffic · live';
    }
    addEventListener('offline',()=>{on=false;tg.visible=false;clearInterval(timer);tchip.textContent='Traffic · offline';tchip.classList.remove('fx');});
    c.hooks.traffic=()=>tchip.click();
    tchip.onclick = () => { if(!navigator.onLine){tchip.textContent='Traffic · offline';return;} on = !on; tg.visible = on; tchip.classList.toggle('fx', on); clearInterval(timer);
      let note = document.getElementById('ttc'); if (on && !note && credit){ note = document.createElement('span'); note.id = 'ttc'; note.textContent = ' Traffic © TomTom.'; credit.appendChild(note); } if (note) note.hidden = !on;
      if (on){ tchip.textContent = 'Traffic…'; draw(); timer = setInterval(draw, 5 * 60e3); } else tchip.textContent = 'Traffic'; };
  }

  /* ---------- fireworks ---------- */
  const PAL = ['#ff5a4a', '#ffd257', '#7fd0ff', '#8dff9a', '#ff8ad8', '#ffffff', '#ffb04a', '#b79bff'];
  let show = null, sparks = [], shells = [], lastCam = '';
  const focusFireworks = (x, z) => flyTo(x, z - 1000, 5200, 0);
  function startShow(x, z, label, automatic = false){
    if (show){
      if (!automatic) show.automatic = false; // An explicit replay can outlast the schedule.
      return;
    }
    const button = document.createElement('button');
    button.className = 'chip sky fx';
    button.textContent = label;
    // Look north, leaving room for bursts below the navigation and above the water.
    button.onclick = () => focusFireworks(x, z);
    show = {x, z, y: c.Y(x, z) + 4, next: 0, button, automatic};
    chips.prepend(button);
  }
  function stopScheduledShow(){
    if (!show?.automatic) return;
    show.button.remove();
    show = null;
    sparks.length = shells.length = 0;
    fg.clearRect(0, 0, CW, CH);
  }
  function fireworks(t, dt, camD){
    if (!show || still) return;
    const K = Math.min(5, Math.max(1.5, camD / 3000));              // stand farther back and the bursts grow so you can still see them
    // Near the top of the overview, enlarge the burst without sending the
    // rocket behind the header. Scale about the explosion, not the lake.
    const siteY = v0.set(show.x, show.y, show.z).project(camera).y;
    const lift = 1 + (K - 1) * Math.max(0, Math.min(1, (.28 - siteY) / .28));
    if (t > show.next){ show.next = t + (Math.random() < .12 ? .12 : .35 + Math.random() * 1.1);
      shells.push({x: show.x + (Math.random() - .5) * 160, z: show.z + (Math.random() - .5) * 160, y: show.y, vy: 190 + Math.random() * 60, top: 300 + Math.random() * 220, col: PAL[Math.floor(Math.random() * PAL.length)], y0: show.y}); }
    for (const s of shells){ s.y += s.vy * dt; if (s.y - s.y0 > s.top){ s.done = true;
      const n = 70 + Math.floor(Math.random() * 60), sp = 105 + Math.random() * 85, two = Math.random() < .3 ? PAL[Math.floor(Math.random() * PAL.length)] : s.col, willow = Math.random() < .25;
      for (let i = 0; i < n; i++){ const u = Math.random() * 2 - 1, a = Math.random() * 6.283, r = Math.sqrt(1 - u * u), v = sp * (.82 + Math.random() * .3);
        sparks.push({x: s.x, y: s.y, z: s.z, vx: r * Math.cos(a) * v, vy: u * v, vz: r * Math.sin(a) * v, life: 0, ttl: (willow ? 2.9 : 1.7) + Math.random() * .8, col: i % 2 ? two : s.col, g: willow ? 26 : 15, ox: s.x, oy: s.y, oz: s.z}); } } }
    shells = shells.filter(s => !s.done);
    const cam = camera.matrixWorld.elements.map(v => v.toFixed(1)).join();
    if (cam !== lastCam){ fg.clearRect(0, 0, CW, CH); lastCam = cam; }
    else { fg.globalCompositeOperation = 'destination-out'; fg.fillStyle = 'rgba(0,0,0,.3)'; fg.fillRect(0, 0, CW, CH); }
    fg.globalCompositeOperation = 'source-over';
    const dot = (x, y, z, ox, oy, oz, col, al, r) => { v0.set(ox + (x - ox) * K, show.y + (oy - show.y) * lift + (y - oy) * K, oz + (z - oz) * K).project(camera); if (v0.z > 1) return;
      fg.globalAlpha = al; fg.fillStyle = col; fg.beginPath(); fg.arc((v0.x + 1) / 2 * CW, (1 - v0.y) / 2 * CH, r, 0, 6.3); fg.fill(); };
    for (const s of shells) dot(s.x, s.y, s.z, s.x, s.y, s.z, '#ffe9b0', .9, 1.6);
    for (const p of sparks){ p.life += dt; const drag = Math.exp(-1.3 * dt); p.vx *= drag; p.vy = p.vy * drag - p.g * dt; p.vz *= drag; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      const k = 1 - p.life / p.ttl; if (k > 0) dot(p.x, p.y, p.z, p.ox, p.oy, p.oz, p.col, Math.min(1, k * 1.4), 1.2 + k * 1.6); }
    sparks = sparks.filter(p => p.life < p.ttl); fg.globalAlpha = 1;
  }

  /* ---------- Santa ---------- */
  let santa = null;
  function startSanta(){
    if (santa) return;
    const mat = col => new THREE.MeshBasicMaterial({color: col});
    const box = (w, h, d, col, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(col)); m.position.set(x, y, z); return m; };
    const ball = (r, col, x, y, z) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), mat(col)); m.position.set(x, y, z); return m; };
    const g = new THREE.Group(), RED = '#c0281f', GOLD = '#e0b04a', FUR = '#b07a44', WHITE = '#fbf7ee';
    g.add(box(3, 1, 1.7, RED, 0, .95, 0), box(.4, 1.5, 1.7, RED, -1.5, 1.7, 0), box(.4, .9, 1.7, RED, 1.5, 1.4, 0), box(3.2, .14, 1.74, GOLD, 0, 1.5, 0),
      box(4, .14, .14, GOLD, .1, .2, .75), box(4, .14, .14, GOLD, .1, .2, -.75), box(.14, .6, .14, GOLD, 2, .5, .75), box(.14, .6, .14, GOLD, 2, .5, -.75),
      ball(.85, '#3f6b3a', -.75, 2.05, 0), box(1, 1.1, 1, RED, .45, 1.95, 0), box(1.04, .16, 1.04, '#22303a', .45, 1.75, 0), ball(.36, '#e3c19a', .5, 2.85, 0), ball(.3, WHITE, .72, 2.68, 0), ball(.16, WHITE, .1, 3.5, 0));
    const hat = new THREE.Mesh(new THREE.ConeGeometry(.36, .75, 10), mat(RED)); hat.position.set(.42, 3.3, 0); hat.rotation.z = .35; g.add(hat, box(.8, .16, .8, WHITE, .5, 3.02, 0));
    const deer = [];
    const reindeer = (x, z, lead) => { const d = new THREE.Group(); d.add(box(1.5, .6, .5, FUR, 0, 1.1, 0), box(.5, .45, .4, FUR, .95, 1.6, 0), box(.3, .5, .3, FUR, .7, 1.35, 0), box(.2, .22, .2, WHITE, -.8, 1.2, 0),
        box(.1, .5, .1, '#d8c39a', .9, 2.05, .17), box(.1, .5, .1, '#d8c39a', .9, 2.05, -.17), box(.34, .1, .1, '#d8c39a', .98, 2.2, .17), box(.34, .1, .1, '#d8c39a', .98, 2.2, -.17));
      const legs = [[.55, .17], [.55, -.17], [-.55, .17], [-.55, -.17]].map(([lx, lz]) => { const l = box(.13, .85, .13, FUR, lx, .45, lz); d.add(l); return l; });
      if (lead) d.add(ball(.15, '#ff2a1a', 1.24, 1.6, 0)); d.position.set(x, 0, z); g.add(d); deer.push({d, legs, ph: Math.random() * 6}); };
    for (let i = 0; i < 4; i++){ reindeer(4 + i * 2.5, 1); reindeer(4 + i * 2.5, -1); } reindeer(14.4, 0, true);
    g.add(box(11.5, .05, .05, GOLD, 8.2, 1.25, 1), box(11.5, .05, .05, GOLD, 8.2, 1.25, -1));
    scene.add(g);
    // once round the lake, following the shore of the big lake
    const lake = D.water.reduce((a, b) => (b.o.length > a.o.length ? b : a)), step = Math.max(1, Math.floor(lake.o.length / 18));
    const pts = lake.o.filter((_, i) => i % step === 0).map(p => new THREE.Vector3(p[0], maxH + 260, p[1]));
    const path = new THREE.CatmullRomCurve3(pts, true, 'centripetal'), len = path.getLength();
    santa = {g, deer, path, len, u: Math.random(), trail: []};
    const b = document.createElement('button'); b.className = 'chip sky fx'; b.textContent = 'Find Santa'; b.onclick = () => flyTo(g.position.x, g.position.z, 3600); chips.prepend(b);
  }
  const pa = new THREE.Vector3(), pb = new THREE.Vector3();
  function flySanta(t, dt, camD){
    if (!santa) return; const s = santa;
    if (!still) s.u = (s.u + dt * 130 / s.len) % 1;
    s.path.getPointAt(s.u, pa); s.path.getPointAt((s.u + .004) % 1, pb);
    const k = Math.min(110, Math.max(4, camD / 150));
    s.g.position.copy(pa); s.g.position.y += Math.sin(t * .8) * 12; s.g.scale.setScalar(k);
    s.g.rotation.y = -Math.atan2(pb.z - pa.z, pb.x - pa.x); s.g.rotation.z = Math.sin(t * .8 + 1.4) * .06;
    for (const r of s.deer){ r.d.position.y = Math.sin(t * 7 + r.ph) * .16; r.legs.forEach((l, i) => l.rotation.z = Math.sin(t * 7 + r.ph + (i < 2 ? 0 : Math.PI)) * .7); }
    if (still) return;
    if (Math.random() < dt * 16){ const hx = pb.x - pa.x, hz = pb.z - pa.z, hl = Math.hypot(hx, hz) || 1, back = -(2.5 + Math.random() * 2) * k;
      s.trail.push({x: pa.x + hx / hl * back + (Math.random() - .5) * k, y: s.g.position.y + (.4 + Math.random() * 1.4) * k, z: pa.z + hz / hl * back + (Math.random() - .5) * k, life: 0, ttl: 1.4 + Math.random()}); }
    if (!show){ const cam = camera.matrixWorld.elements.map(v => v.toFixed(1)).join(); fg.globalCompositeOperation = 'source-over'; fg.clearRect(0, 0, CW, CH); lastCam = cam; }
    fg.globalCompositeOperation = 'lighter';
    for (const p of s.trail){ p.life += dt; p.y -= 6 * dt * k / 6; const q = 1 - p.life / p.ttl; if (q <= 0) continue; v0.set(p.x, p.y, p.z).project(camera); if (v0.z > 1) continue;
      fg.globalAlpha = q * .8; fg.fillStyle = '#ffd97a'; fg.beginPath(); fg.arc((v0.x + 1) / 2 * CW, (1 - v0.y) / 2 * CH, .6 + q * 1.2, 0, 6.3); fg.fill(); }
    s.trail = s.trail.filter(p => p.life < p.ttl); fg.globalAlpha = 1;
  }

  /* ---------- what is on today ---------- */
  function season(){
    const now = lakeDate(), fx = Q.get('fx'), dk = dark();
    const site = EV.fireworks || {lat: 41.4585, lon: -75.1795};
    const preview = fx === 'fireworks';
    if (preview || (!still && fireworksScheduled(now, dk, EV))){
      const [x, z] = toXZ(site.lat, site.lon);
      const newYear = now.md === '12-31' || now.md === '01-01';
      startShow(x, z, preview ? 'Fireworks' : newYear ? 'New Year’s fireworks' : 'Fireworks tonight', !preview);
    } else stopScheduledShow();
    if (fx === 'santa' || now.md === '12-24' || (now.md === '12-25' && now.h < 7)) startSanta();
  }

  Promise.all([fetch('events.json',{cache:'no-cache'}).then(r=>r.ok?r.json():EV),
    fetch('calendar.json').then(r=>r.ok?r.json():{}).catch(()=>({}))]).then(async ([j,media])=>{ eventEdits(j,await published('wallenpaupack')); EV={...j,...media}; c.hooks.updateAgenda?.(); if (bEv) bEv.hidden = !upcoming().length && !(j.markets || []).length; soon(); if (Q.has('events')) setTimeout(eventsSheet, 800); season(); }).catch(() => season());
  load(); setInterval(load, 15 * 60e3); setInterval(season, 60e3);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) season(); });

  let last = 0;
  return { update(now){ const t = now / 1000, dt = Math.min(.05, t - last || 0); last = t; const camD = getCamD();
      mood(t); precip(t, dt); drift(dt, camD); if (show) fireworks(t, dt, camD); flySanta(t, dt, camD); },
    W, eventsSheet, dark, sunAlt, lakeDate, setClock(h){ handHour = h; }, handHour: () => handHour, startFireworks(){ const site = EV.fireworks || {lat: 41.4585, lon: -75.1795}, [x, z] = toXZ(site.lat, site.lon); startShow(x, z, 'Fireworks'); focusFireworks(x, z); return [x, z]; } };
}
