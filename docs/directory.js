// Lists are derived from the map records. No hours, amenities or waterfront access inferred from proximity.
const groups = {
  food: [
    ['Breakfast, coffee & bakeries', /breakfast|brunch|caf[eé]|coffee|bakery|bagel|tea house/i],
    ['Pizza & Italian', /pizza|italian/i],
    ['Pubs, bars & breweries', /pub|\bbar\b|brew|taproom|winery|distillery|tavern/i],
    ['Burgers, BBQ & quick bites', /burger|barbecue|bbq|quick bite|fast food|sandwich|deli\b/i],
    ['Ice cream & sweets', /ice cream|dessert|candy|chocolate|gelato|frozen yogurt/i],
    ['Asian restaurants', /japanese|chinese|thai|sushi|asian|vietnamese|korean|indian\b/i],
    ['Grills & steakhouses', /steak|grill/i]
  ],
  stay: [
    ['Hotels, lodges & resorts', /hotel|resort|lodge/i],
    ['Inns, motels & B&Bs', /motel|inn\b|bed and breakfast|guest house|hostel/i],
    ['Cabins & rentals', /cabin|cottage|rental|chalet/i],
    ['Campgrounds & RV parks', /campground|rv park|campsite/i]
  ],
  shops: [
    ['Outfitters & sporting goods', /sporting|outdoor|ski\b|bicycle|bike|fishing|tackle|sports\b/i],
    ['Gifts, galleries & books', /gift|gallery|art shop|book|craft|souvenir/i],
    ['Antiques & vintage', /antique|vintage|second hand|thrift|consignment/i],
    ['Clothing & shoes', /clothing|fashion|apparel|shoe|boutique/i],
    ['Markets & specialty food', /market|farm|deli\b|food|cheese|butcher|produce/i]
  ],
  everyday: [
    ['Groceries & convenience', /grocery|convenience|superstore|produce|butcher/i],
    ['Gas stations', /fuel|gas station/i],
    ['Pharmacies', /pharmacy|drugstore/i],
    ['Wine, beer & spirits', /liquor|wine|beer/i],
    ['Hardware & supplies', /hardware|lumber|building|auto parts|paint store/i],
    ['Libraries & post offices', /library|post office/i]
  ],
  nature: [
    ['Museums & historic sites', /museum|historic|monument/i],
    ['Parks & trails', /park|trail|preserve|nature reserve/i],
    ['Arts & entertainment', /theat|cinema|art gallery|arts cent/i]
  ],
  water: [
    ['Beaches', /beach/i], ['Boat launches', /launch|boat ramp/i],
    ['Boat rentals & tours', /rental|tour|outfitter/i], ['Marinas', /marina/i]
  ]
};
export function townOf(p){
  const a = p.facts?.find(([k]) => k === 'Address')?.[1];
  return a?.includes(',') ? a.split(',').pop().trim() : '';
}
export function filters(places, kinds){
  const all = places.filter(p => kinds.includes(p.cat));
  const buckets = [{label:'All', places:all}];
  for (const k of kinds) for (const [label, match] of groups[k] || []){
    const hits = all.filter(p => p.cat === k && match.test([p.kind, p.facts?.find(([key]) => key === 'Serves')?.[1]].join(' ')));
    if (hits.length && hits.length < all.length) buckets.push({label, places:hits});
  }
  return buckets;
}
export function destination(w, data){
  const lake = data.lakes.find(l => l.n === w.name);
  const places = w.places.map(id => data.pois.find(p => p.id === id)).filter(Boolean);
  const center = lake || places[0];
  return {places, view:center && [center.x,center.z, Math.max(2300, Math.sqrt(lake?.a || 0)*3.2)]};
}
export function readStops(store, key){
  try {
    const a = JSON.parse(store.getItem(key));
    if (Array.isArray(a)) return a.filter(v => v && typeof v.id === 'string' && typeof v.name === 'string');
  } catch {}
  return [];
}
export function eventStop(e){
  const date = e.d0 || e.d;
  const name = e.n || e.act || 'Live music';
  const where = e.venue || e.where || '';
  return {id:JSON.stringify([date, name, e.time, where]), name, date, end:e.d1, time:e.time, where, url:e.url};
}
export function mailDraft(address, subject, body){
  return 'mailto:' + address + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
}
