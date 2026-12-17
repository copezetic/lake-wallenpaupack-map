/* Lake Wallenpaupack map — the lake's own coves, islands and points: labels, search, a picture list and a card for each.
   Everything shown comes from lake-areas.json, kept by hand. © 2026 DeWitt Hutchins. All rights reserved. */
export async function initAreas({D, M, openSheet, openPlace, flyTo, esc, panel, chips, addLabel, items, index, share, camera, controls}){
  let F; try { F = await (await fetch('lake-areas.json', {cache: 'no-cache'})).json(); } catch(e){ return; }
  const css = document.createElement('style');
  css.textContent = `.lb.town.cove{font:italic 600 13px var(--serif);letter-spacing:.02em;color:#2f5560}
#panel img.two{display:block;width:100%;border-radius:10px;margin:6px 0 12px}
#panel .ag{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:8px 0 4px}
#panel .ag button{all:unset;box-sizing:border-box;cursor:pointer;border:1px solid var(--line,rgba(141,154,151,.55));border-radius:10px;overflow:hidden;display:block;background:var(--card,transparent)}
#panel .ag button:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
#panel .ag img{display:block;width:100%;aspect-ratio:3/2;object-fit:cover}#panel .ag span{display:block;padding:7px 9px 9px;font:600 15px/1.2 var(--serif)}`;
  document.head.appendChild(css);
  const X = a => (a.lon - M.lon0) * M.kx, Z = a => -(a.lat - M.lat0) * M.kz, pic = a => `img/areas/${a.id}.jpg`, byId = new Map(F.areas.map(a => [a.id, a]));
  function open(a){
    const ps = (a.poi || []).map(id => D.pois.find(p => p.id === id)).filter(Boolean);
    openSheet(a.k === 'Upper end' ? 'On the water' : a.k + ' · On the water', a.n,
      `<img class="ph" src="${pic(a)}" alt="${esc(a.n)} from the air"><div class="cred">Photo: ${esc(F.credit)}</div><p>${esc(a.note)}</p>` +
      (ps.length ? `<div class="sec">Here</div><div class="plist">${ps.map(p => `<button data-poi="${esc(p.id)}">${esc(p.name)}<small>${esc(p.kind || '')}</small></button>`).join('')}</div>` : '') +
      (a.more ? `<div class="sec">From the shore</div><img class="two" src="img/${a.more.img}.jpg" alt="" loading="lazy"><div class="cred">Photo: <a href="${esc(a.more.url)}" target="_blank" rel="noopener">${esc(a.more.credit)}</a></div>` : '') +
      `<p><button class="btn p" data-all>All coves, islands and points</button> <button class="btn" data-sh>Share</button></p><p class="fine">${esc(F.fine)}</p>`);
    const h = panel.querySelector('h2'), k = panel.querySelector('.kick'), im = panel.querySelector('img.ph'), cr = panel.querySelector('.cred'); if (h && k && im){ panel.insertBefore(im, k); h.after(cr); }
    panel.querySelector('[data-all]').onclick = list;
    panel.querySelector('[data-sh]').onclick = () => share(a.n, `?area=${a.id}`);
    // the card covers part of the screen (the bottom on a phone, the right on a computer), so aim a little past the spot to leave it in the open part
    const phone = innerWidth <= 760, d = a.d * (phone ? 1.5 : 1), az = Math.atan2(camera.position.x - controls.target.x, camera.position.z - controls.target.z);
    if (phone) flyTo(X(a) + Math.sin(az) * d * .17, Z(a) + Math.cos(az) * d * .17, d);
    else flyTo(X(a) + Math.cos(az) * d * .1, Z(a) - Math.sin(az) * d * .1, d);
  }
  function list(){
    const groups = [['Cove', 'Coves'], ['Island', 'Islands'], ['Point', 'Points'], ['Upper end', 'The upper end']];
    openSheet('On the water', 'Coves, islands and points', '<p>The named parts of the lake. Tap one to go there.</p>' + groups.map(([k, t]) => `<div class="sec">${t}</div><div class="ag">${F.areas.filter(a => a.k === k).map(a => `<button data-a="${a.id}"><img loading="lazy" src="${pic(a)}" alt=""><span>${esc(a.n)}</span></button>`).join('')}</div>`).join('') +
      `<p class="fine">Aerial photographs: USDA, 2022. ${esc(F.fine)}</p><p class="fine">Sources: ${F.sources.map(s => `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.n)}</a>`).join(' · ')}</p>`);
    panel.querySelectorAll('.ag button').forEach(b => b.onclick = () => open(byId.get(b.dataset.a)));
  }
  for (const a of F.areas){
    const go = e => { e.stopPropagation(); open(a); };
    const was = a.k === 'Island' && items.find(i => i.town && i.town.k === 'island' && i.town.n === a.n);
    if (was){ was.el.classList.add('pick'); was.el.addEventListener('click', go); }
    else if (!a.labelled){ const el = document.createElement('div'); el.className = 'lb town cove pick'; el.textContent = a.n; el.addEventListener('click', go); const it = addLabel(el, X(a), Z(a), 4, 'center'); it.maxD = 7500; }
    const old = index.findIndex(e => e.kind === 'Island' && e.n === a.n); if (old >= 0) index.splice(old, 1);
    index.push({n: a.n, kind: (a.k === 'Upper end' ? 'Creek' : a.k) + ' on the lake', at: [X(a), Z(a), a.d], open: () => open(a)});
  }
  const chip = document.createElement('button'); chip.className = 'chip sky'; chip.dataset.menu = 'water'; chip.textContent = 'Coves, islands and points'; chip.onclick = list;
  chips.insertBefore(chip, chips.querySelector('.chip:not(.sky)'));
  const Q = new URLSearchParams(location.search), a = byId.get(Q.get('area'));
  if (a) setTimeout(() => open(a), 900); else if (Q.has('areas')) setTimeout(list, 800);
}
