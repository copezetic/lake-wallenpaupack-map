// What people do once the map is open, as anonymous counts, so the map can be made easier to use (worker/activity-worker.js).
// One small summary per page load: did the map draw and how fast, was it moved, were places opened, was the search used,
// which buttons were tapped, how long the page stayed in view. No cookie, no address, nothing typed into the search box.
// The id is a random number for this page load only and is never saved on the device.
// The map's owner opens wallymap.com/?notrack once on each of their own devices to be left out (?track puts it back).
(() => {
  const API = 'https://wallymap-activity.dewitt-bf3.workers.dev/a', qs = new URLSearchParams(location.search);
  try { if (qs.has('notrack')) localStorage.setItem('wm_me', '1'); if (qs.has('track')) localStorage.removeItem('wm_me'); } catch {}
  let me = false; try { me = localStorage.getItem('wm_me') === '1'; } catch {}
  const test = typeof window.__wmActivity === 'function';                       // a test page hands in its own receiver
  if (!test && (me || navigator.webdriver || !/(^|\.)wallymap\.com$/.test(location.hostname) || qs.has('embed') || window.top !== window)) return;
  const $ = id => document.getElementById(id), host = (() => { try { return new URL(document.referrer).hostname; } catch { return ''; } })();
  // Only record our dated public Facebook post codes, never a click ID.
  const fb=qs.get('utm_source')==='facebook'||qs.has('fbclid');
  const post=qs.get('utm_campaign')||'';
  const s = {id: [...crypto.getRandomValues(new Uint8Array(8))].map(b => b.toString(36).padStart(2, '0')).join('').slice(0, 16),
    dev: matchMedia('(max-width:760px)').matches ? 'phone' : 'desktop',
    ref: fb ? 'facebook' : !host || /(^|\.)wallymap\.com$/.test(host) ? 'none' : /facebook\.|fb\.|instagram\./.test(host) ? 'facebook' : /google\./.test(host) ? 'google' : 'other',
    drew_ms: null, slow: 0, secs: 0, first_s: 0, pans: 0, zooms: 0, pins: 0, places: 0, cards: 0, typed: 0, picks: 0, chips: 0, navs: 0, acts: 0, guide: 0, errs: 0};
  let ev = [], dirty = false, since = document.visibilityState === 'visible' ? performance.now() : null, drewAt = null, sent = 0;
  if(fb && /^ew-[0-9]{8}-[a-z-]{2,30}$/.test(post)) ev.push(['act','Post · '+post]);
  const clock = () => { const vis = document.visibilityState === 'visible', t = performance.now(); if (since != null) s.secs += (t - since) / 1000; since = vis ? t : null; };
  const text = el => (el?.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 70);
  const hit = (k, kind, lab) => { s[k]++; dirty = true; if (!s.first_s && drewAt != null) s.first_s = Math.max(1, Math.round((performance.now() - drewAt) / 1000));
    if (kind && lab && ev.length < 30) ev.push([kind, lab]); };
  // Fixed campaign IDs and public event titles only. Reuse the ordinary opt-out and batching.
  document.addEventListener('ew-offer', e=>{
    const {kind,id}=e.detail||{};
    if(!['view','click'].includes(kind)||!/^[a-f0-9-]{36}$/.test(id)||ev.length>=30)return;
    ev.push(['act','EW:'+kind+':'+id]);dirty=true;
  });
  const send = () => { clock(); if (!dirty && sent) return; dirty = false; sent++;
    const body = JSON.stringify({...s, secs: Math.round(s.secs), ev}); ev = [];
    if (test) return window.__wmActivity(JSON.parse(body));
    try { navigator.sendBeacon(API, new Blob([body], {type: 'text/plain'})); } catch {} };

  // the map has drawn when the "Drawing the map…" cover is taken away
  const ld = $('load'), drew = () => { if (s.drew_ms == null){ s.drew_ms = Math.round(performance.now()); drewAt = performance.now(); dirty = true; send(); } };
  if (!ld || ld.classList.contains('done')) drew();
  else { const mo = new MutationObserver(() => { if (ld.classList.contains('done') || !ld.isConnected){ mo.disconnect(); drew(); } });
    mo.observe(ld, {attributes: true}); mo.observe(document.body, {childList: true});
    const rec = ld.querySelector('.recovery'); if (rec) new MutationObserver(() => { if (!rec.hidden && s.drew_ms == null){ s.slow = 1; dirty = true; send(); } }).observe(rec, {attributes: true}); }

  // moving the map: a drag, a pinch, the wheel, the zoom buttons
  const stage = $('stage'), down = new Map(); let pinched = false;
  if (stage){
    stage.addEventListener('pointerdown', e => { down.set(e.pointerId, [e.clientX, e.clientY, false]); if (down.size === 2 && !pinched){ pinched = true; hit('zooms'); }
      if (e.target.closest?.('.pin')) hit('pins'); }, true);
    stage.addEventListener('pointermove', e => { const d = down.get(e.pointerId); if (d && !d[2] && down.size === 1 && Math.hypot(e.clientX - d[0], e.clientY - d[1]) > 12){ d[2] = true; hit('pans'); } }, true);
    const up = e => { down.delete(e.pointerId); if (!down.size) pinched = false; };
    addEventListener('pointerup', up, true); addEventListener('pointercancel', up, true);
    let wheel = 0; stage.addEventListener('wheel', () => { const t = performance.now(); if (t - wheel > 1500) hit('zooms'); wheel = t; }, {capture: true, passive: true});
  }
  // taps on the page's own controls
  document.addEventListener('click', e => { const t = e.target; if (!t.closest || !(e.isTrusted || test)) return;       // the page's own scripted clicks are not a person
    let b;
    if(t.closest('#panel [data-ew-event] a, #panel [data-ew-event] button[data-ev]')){
      const title=text(t.closest('[data-ew-event]').querySelector('h3'));
      if(title)return hit('acts','act','Event · '+title.slice(0,62));
    }
    if ((b = t.closest('#zoom button'))) return hit('zooms', 'btn', 'Zoom: ' + (text(b) || b.title));
    if ((b = t.closest('#locate, #compass, #vgTab, #vgMin'))) return hit(b.id.startsWith('vg') ? 'guide' : 'navs', 'btn', b.title || text(b));
    if ((b = t.closest('#results button'))) return hit('picks');
    if ((b = t.closest('.chip'))) return hit('chips', 'chip', text(b));
    if ((b = t.closest('#panel .acts a, #panel .acts button, #panel #goClaim, #panel #goPark'))) return hit('acts', 'act', (b.id === 'goClaim' ? 'Claim' : text(b)) + ' · ' + text($('panel').querySelector('h2')));
    if ((b = t.closest('header .hbtn, #nav button, #nav a, #nav summary, #credit a'))) return hit('navs', 'nav', text(b));
  }, true);
  const q = $('q'); if (q) q.addEventListener('input', () => { if (!s.typed) hit('typed'); });
  // a card opening: a place (it carries the claim button) or anything else the panel shows
  const panel = $('panel'); let last = '';
  if (panel) new MutationObserver(() => { const open = panel.classList.contains('open'), h = open ? text(panel.querySelector('h2')) : '';
    if (h && h !== last) panel.querySelector('#goClaim') ? hit('places', 'place', h) : hit('cards', 'card', h); last = h; }).observe(panel, {childList: true, attributes: true, attributeFilter: ['class']});
  // taps inside the visitor guide, which is this site's own page in a frame
  $('vg')?.addEventListener('pointerdown', () => hit('guide'), true);                 // the guide's own bar: dragging it up or down
  const fr = $('vgFrame'); if (fr) fr.addEventListener('load', () => { try { fr.contentDocument.addEventListener('pointerdown', () => hit('guide'), true); } catch {} });
  addEventListener('error', () => { if (s.errs < 20) hit('errs'); });

  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') send(); else since = performance.now(); });
  addEventListener('pagehide', send);
  setInterval(() => { if (document.visibilityState === 'visible' && (dirty || s.secs < 600)){ dirty = true; send(); } }, 30000);
})();
