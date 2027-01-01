// Pure helpers shared by search, the map list, and saved trips.
export const normalize = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/['’‘]/g, '').replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim();
const groups = [ ['pizza','pizzeria'], ['coffee','cafe','coffeehouse'], ['beer','brewery','brewing','brewpub'], ['wine','winery'], ['food','restaurant','dining','eat'], ['stay','lodging'], ['boat','boating'], ['hike','hiking','trail'], ['gas','fuel','petrol'], ['station','stations'], ['grocery','groceries','supermarket','supermarkets'], ['convenience','minimart','snacks'], ['shop','shopping','store','stores'] ];
const broadGroups = [ ['pizza','pizzeria'], ['coffee','cafe','coffeehouse'], ['beer','brewery','brewing','brewpub'], ['wine','winery'], ['food','restaurant','dining','eat'], ['stay','hotel','lodging','lodge','inn','resort','campground'], ['boat','boating','marina','launch'], ['hike','hiking','trail'], ['gas','fuel','petrol'], ['shop','shopping','store'] ];
export function searchable(p, cats = {}, broad=false) {
  const raw = normalize([p.name, p.kind, cats[p.cat]?.label, ...(p.facts || []).flat(), ...(p.tags || []), ...(p.keywords || [])].join(' '));
  return raw + ' ' + (broad ? broadGroups : groups).filter(g => g.some(w => raw.split(' ').includes(w))).flat().join(' ');
}
// Exact category searches should not expand to other kinds of lodging or boating.
const categorySearch = [
  [/^rv parks?$/, p => p.kind === 'RV park'],
  [/^(campgrounds?|camping)$/, p => p.cat === 'stay' && ['Campground','Equestrian campground','RV park'].includes(p.kind)],
  [/^hotels?$/, p => p.cat === 'stay' && /hotel|resort|lodge/i.test(p.kind)],
  [/^(stay|lodging|places to stay)$/, p => p.cat === 'stay'],
  [/^summer camps?$/, p => p.kind === 'Summer camp'],
  [/^marinas?$/, p => p.kind === 'Marina'],
  [/^boat (launch(es)?|ramps?)$/, p => p.kind === 'Boat launch'],
  [/^boat rentals?$/, p => /boat rental|boat hire/i.test(p.kind)],
  [/^pharmac(y|ies)$/, p => ['Pharmacy','Drugstore'].includes(p.kind)]
];
export function searchEntries(entries, query, {cats = {}, origin, hidden = new Set(), broad=false} = {}) {
  const terms = normalize(query).split(' ').filter(Boolean), exact = normalize(query);
  const matchKind = !broad && categorySearch.find(([query]) => query.test(exact))?.[1];
  return entries.filter(e => !e.p || !hidden.has(e.p.cat)).map(e => {
    const name = normalize(e.n), words = e.p ? searchable(e.p, cats, broad) : name;
    return {...e, score: name === exact ? 3 : name.startsWith(exact) ? 2 : name.includes(exact) ? 1 : 0,
      distance: e.p && origin ? Math.hypot(e.p.x-origin[0], e.p.z-origin[1]) : Infinity,
      matches: matchKind && e.p ? matchKind(e.p) : terms.every(t => words.includes(t))};
  }).filter(e => e.matches).sort((a,b) => b.score-a.score || (origin ? a.distance-b.distance : 0) || a.n.localeCompare(b.n));
}
export function cleanTrip(raw, ids, redirects={}) {
  if (!raw || typeof raw !== 'object') return {title:'My lake weekend', stops:[]};
  return {title: String(raw.title || 'My lake weekend').slice(0,80), stops: [...new Set((Array.isArray(raw.stops) ? raw.stops : []).map(id=>Object.hasOwn(redirects,id)?redirects[id]:id).filter(id => typeof id === 'string' && ids.has(id)))].slice(0,30)};
}
export function parseTrip(value, ids, redirects={}) {
  if (!value || value.length > 12000) return null;
  try { const raw = JSON.parse(value); if (!Array.isArray(raw.stops)) return null; return cleanTrip(raw, ids, redirects); } catch { return null; }
}
export function applyPlaceDetails(D, details) {
  const replacements = details.redirects || {};
  D.redirects = replacements;
  D.pois = D.pois.filter(p => !Object.hasOwn(replacements,p.id) && (!details.retired?.[p.id] || details.retired[p.id].keepPin));
  for (const p of D.pois) {
    if(p.url && /^[\w.-]+\.[a-z]+(?:\/|$)/i.test(p.url)) p.url='https://'+p.url;
    const d = details.places?.[p.id]; if (!d) continue;
    const facts = new Map(p.facts || []);
    for (const [k,v] of Object.entries(d.facts || {})) { if(v === null) facts.delete(k); else facts.set(k,v); }
    Object.assign(p, d, {facts:[...facts]});
    if(Number.isFinite(d.dlat) && Number.isFinite(d.dlon)){
      const m=D.meta;
      p.x=Math.round((d.dlon-m.lon0)*m.kx*10)/10;
      p.z=Math.round(-(d.dlat-m.lat0)*m.kz*10)/10;
    }
  }
  return replacements;
}

// Keep tap targets separate. Relocated labels get a leader back to the actual point.
export function markerPosition(x,y,used,bounds){
  const [left,top,right,bottom]=bounds;
  const fits=(a,b)=>a>=left&&b>=top&&a<=right&&b<=bottom&&!used.some(([u,v])=>(a-u)**2+(b-v)**2<32**2);
  if(fits(x,y))return [x,y];
  const cx=Math.max(left,Math.min(right,x)),cy=Math.max(top,Math.min(bottom,y));
  if(fits(cx,cy))return [cx,cy];
  for(let ring=1;ring<=6;ring++)for(let n=0;n<ring*8;n++){
    const angle=n*Math.PI/(ring*4),a=cx+ring*34*Math.cos(angle),b=cy+ring*34*Math.sin(angle);
    if(fits(a,b))return [a,b];
  }
  return [x,y];
}
