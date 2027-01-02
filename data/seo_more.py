# run inside build_seo.py: lake community pages, town pages, boat rentals and waterfront dining. Everything is computed from the map's
# own data (positions and listings); community details are credited to the sources each page lists in
# community_facts.json and community_pages.json.
from shapely.geometry import Polygon as _Pg, Point as _Pt
_W = max((w for w in D['water'] if w.get('n') == 'Lake Wallenpaupack'), key=lambda w: len(w['o'])); _LAKE = _Pg(_W['o'], _W['h']).buffer(0)
sl = lambda n: re.sub(r'[^a-z0-9]+', '-', n.lower()).strip('-')
mi = lambda a, b: math.hypot(a['x'] - b['x'], a['z'] - b['z']) / 1609.34
def nearest(pt, ps, n=1): return sorted(ps, key=lambda q: mi(pt, q))[:n]
ANAME = {}
def nl(pt, ps, n): return '<ul class="fg">' + ''.join(_card(q, None, f'{mi(pt, q):.1f} mi in a straight line') for q in nearest(pt, ps, n)) + '</ul>'
TOWNPTS = [t for t in D['towns'] if t.get('k') == 'town']
COMS_ = []; seen = set()
for t in sorted((t for t in D['towns'] if t.get('k') == 'community' or t.get('a')), key=lambda t: t['n']):
    if sl(t['n']) not in seen: seen.add(sl(t['n'])); COMS_.append(t)
MAR = cat('water', ('Marina',)); FOOD = cat('food'); STAY = cat('stay'); FUN = cat('nature')
ACC = []                                           # the public beach and the public launches only, from access.json
for s_ in J('access')['sections'][:2]:
    for i in s_.get('items', []):
        q = BY.get(i.get('poi')); la, lo = (q['dlat'], q['dlon']) if q else (i.get('lat'), i.get('lon'))
        if la is None: continue
        pid = i.get('poi') if q else 'acc-' + sl(i['n']); ANAME[pid] = i['n']
        kd = 'Public beach' if s_['title'] == 'Swim' else 'Public boat launch'
        ACC.append({**q, 'name': i['n'], 'kind': kd} if q else _pp(pid, i['n'], kd, la, lo, cat='water', href='/guide/public-access.html', maph=None))
_lat = lambda t: M['lat0'] - t['z'] / M['kz']; _lon = lambda t: M['lon0'] + t['x'] / M['kx']
_CPG = {k: v for k, v in json.load(open('community_pages.json')).items() if not k.startswith('_')}
_community_media = json.load(open('community_photos.json'))
_galleries, _logos = _community_media['galleries'], _community_media['logos']
_CFX = {k: v for k, v in json.load(open('community_facts.json')).items() if not k.startswith('_')} if os.path.exists('community_facts.json') else {}
def _cfacts(n):
    """Facts the association publishes on its own website, then plain facts from local brokerage community guides (community_facts.json), each credited and linked."""
    f = _CFX.get(n)
    if not f: return ''
    import urllib.parse
    host = lambda u: re.sub(r'^www\.', '', urllib.parse.urlparse(u).netloc)
    row = lambda k, v: f'<p style="margin:4px 0"><b style="display:inline">{e(k)}:</b> {e(v)}</p>'
    out = ''
    if f.get('facts'):
        out += (f'<div class="cx">' + ''.join(row(k, v) for k, v in f['facts']) +
                f'<p class="fine" style="margin-top:8px">From the association\'s website, <a href="{e(f["web"])}" rel="nofollow noopener">{e(host(f["web"]))}</a>, checked {e(f["checked"])}. Ask the association for current fees and rules.</p></div>')
    gd = f.get('guides')
    if gd:
        out += (f'<div class="cx">' + ''.join(row(k, v) for k, v in gd['facts']) +
                f'<p class="fine" style="margin-top:8px">Local real estate guides · ' + ', '.join(f'<a href="{e(u)}" rel="nofollow noopener">{e(b)}</a>' for b, u in gd['src']) +
                f', checked {e(gd["checked"])}. Confirm fees, rules and rentals with the association.</p></div>')
    if f.get('notes'):
        out += (f'<div class="cx">' + ''.join(f'<p style="margin:4px 0"><b style="display:inline">{e(x["label"])}:</b> {e(x["value"])} <small style="opacity:.75">· <a href="{e(x["url"])}" rel="nofollow noopener">{e(x["source"])}</a></small></p>' for x in f['notes']) +
                f'<p class="fine" style="margin-top:8px">From news reports, public records and other published sources, each linked beside the fact{", checked " + e(f["notesChecked"]) if f.get("notesChecked") else ""}.</p></div>')
    return f'<h2>About {e(n)}</h2>' + out
def _full(t, c):
    """A full community page: its own places with hours and contacts, and its events. Built for communities listed in community_pages.json."""
    mine = [p for p in POIS if p.get('com') == t['n']]; sec = ''
    for g in c['groups']:
        ps = sorted((p for p in mine if p.get('grp') == g['id']), key=lambda p: (not p.get('photo'), p['name']))
        if not ps: continue
        sec += f'<h2>{e(g["title"])}</h2><ul class="fg">' + ''.join(_card({**p, 'href': f'/?p={p["id"]}', 'urlw': 'Association page', **({'ph': {'src': p['photo'], 'credit': p['photoCredit']}} if p.get('photo') else {})}, None, p.get('blurb', ''),
            ''.join(f'<p class="ad"><b>{e(k)}:</b> {e(v)}</p>' for k, v in p.get('facts', []) if k not in ('Address', 'Phone'))) for p in ps) + '</ul>'
    ev = c.get('events') or {}; nm = {p['id']: p['name'] for p in mine}
    _d = lambda x: datetime.date.fromisoformat(x)
    wk = ''.join(f'<li><b>{e(w["when"])}</b><span>{e(w["title"])}<small>{e(" · ".join(x for x in (nm.get(w.get("where")), w.get("note")) if x))}</small></span></li>' for w in ev.get('weekly', []))
    dt = ''.join(f'<li data-d="{w["date"]}"><b>{_d(w["date"]).strftime("%a, %b %-d")}</b><span>{e(w["title"])}<small>{e(" · ".join(x for x in (nm.get(w.get("where")), w.get("note")) if x))}</small></span></li>' for w in ev.get('dated', []) if _d(w['date']) >= datetime.date.today())
    evs = ((f'<h2>Every week</h2><ul class="evl">{wk}</ul>' if wk else '') + (f'<h2>Coming up</h2><ul class="evl" id="cev">{dt}</ul><script>(()=>{{const n=new Date(),t=n.getFullYear()+"-"+String(n.getMonth()+1).padStart(2,"0")+"-"+String(n.getDate()).padStart(2,"0");document.querySelectorAll("#cev li").forEach(l=>{{if(l.dataset.d<t)l.remove()}})}})()</script>' if dt else '')
           + (f'<p class="fine">Events are from the {e(ev["source"])}, checked {_d(ev["checked"]).strftime("%B %-d, %Y")}. They are for property owners and their guests.</p>' if wk or dt else ''))
    return (sec + evs
            + f'<p class="fine">{e(c["fine"])} Details checked {_d(c["checked"]).strftime("%B %-d, %Y")}.</p>')

_NAIP = '<a href="https://www.pasda.psu.edu/uci/FullMetadataDisplay.aspx?file=NAIP2024.xml">USDA FSA NAIP 2024 via PASDA</a>'
_LOCATIONS = ('<p class="fine">Locations are approximate. Sources include the <a href="https://wallenpaupackwatershed.org/wp-content/uploads/2024/04/Wallenpaupack-Landmarks-and-Place-Names.pdf">2012 lake landmarks map</a>, the U.S. Census Bureau and OpenStreetMap contributors. '
              'WallyMap is independent of the communities and their associations.</p>')
_refs = [t for t in TOWNPTS if t['n'] in ('Hawley','Honesdale','Hamlin','Greentown','Ledgedale','Blooming Grove','Newfoundland')]
TOWNS_ = ['Hawley', 'Honesdale', 'Greentown', 'Lake Ariel', 'Hamlin', 'Tafton', 'Lakeville', 'Newfoundland']
exec(open('community_overviews.py').read())
_near, _inland = [], []
for t in COMS_:
    n = t['n']
    slug = sl(n)
    info = _OV['profiles'][n]
    nearby = nearest(t, _refs, 2)
    towns = [f'{q["n"]} {mi(t, q):.1f} mi' for q in nearby]
    overview = _snapshot(t, slug, info, towns)
    tn = nearby[0]
    ref = f'{mi(t, tn):.1f} mi from {tn["n"]}'
    shore = _LAKE.distance(_Pt(t['x'], t['z'])) / 1609.34
    lake = f'{shore:.1f} mi from Lake Wallenpaupack' if shore > 2 else 'Near Lake Wallenpaupack'
    full = _CPG.get(n)
    source = full['source']['url'] if full else _CFX.get(n, {}).get('web') or _galleries.get(n, [{}])[0].get('page') or _logos.get(n, {}).get('page')
    site_label = 'Owner fees' if n == 'The Escape' else 'Community website'
    site_link = f'<a class="btn ghost" href="{e(source)}" rel="nofollow noopener">{site_label}</a>' if source else ''
    sale_link = f'<a class="btn ghost" href="/guide/homes-for-sale.html?community={slug}">Homes &amp; land for sale</a>' if t.get('a') else ''
    detail = (f'<h2>For property owners and guests</h2><div class="cx">{e(full["access"])}</div>' if full else _cfacts(n))
    if full: detail += _full(t, full)
    src = '/img/communities/' + slug
    photo = _area_photos(n, src)
    lead = info["lead"]
    desc = f'{n}, PA · {ref}. {lead.split(". ")[0].rstrip(".")}.'
    body = f"""
<div class="community-intro">
<div><a class="community-back" href="/guide/communities.html">← All communities</a>
<h1>{e(n)}</h1><p class="community-loc">{e(lake)} · {e(ref)}</p>
{f'<p>{e(lead)}</p>' if lead else ''}
<div class="community-actions"><a class="btn" href="/?c={slug}">Show on 3D map</a>{sale_link}{site_link}</div></div>
{photo}</div>
{overview}
<p class="community-access">Community beaches and docks may be private. <a href="#public-access">Find public lake access ↓</a></p>
{detail}
<h2 id="public-access">Public beaches and boat launches</h2>
<p>Distances are straight lines from the community marker. Routes by road or water may be longer. <a href="/guide/public-access.html">All public access points →</a></p>
{nl(t, ACC, 3)}
<h2>Nearby marinas</h2>{nl(t, MAR, 3)}
<h2>Places to eat nearby</h2>{nl(t, FOOD, 6)}<h2>Things to do nearby</h2>{nl(t, FUN, 4)}
{expert_section(n)}
<p><a href="/guide/homes-for-sale.html">Homes for sale around the lake →</a><br><a href="/guide/real-estate.html">Housing market figures for the lake area →</a></p>
{_LOCATIONS}"""
    path = f'community/{slug}.html'
    ld = {'@context':'https://schema.org', '@type':'Place', 'name':n, 'url':SITE+'/'+path, 'image':SITE+src+'.jpg',
          'geo':{'@type':'GeoCoordinates', 'latitude':round(_lat(t),6), 'longitude':round(_lon(t),6)}}
    title = 'amenities, hours and map' if full else ('amenities, dues and map' if info.get('published') else 'neighborhood guide and map')
    page(path, f'{n} · {title} | WallyMap', desc, body, ld=ld, kick='', mapb=('?c='+slug, '3D map'))
    group = _inland if shore > 2 else _near
    # Keep logos as directory covers. Where the association has no logo,
    # layer its lake view over the local aerial with a linked photo credit.
    cover = _galleries.get(n, [None])[0] if n not in _logos else None
    group.append(_pp('c-'+slug, n, ' · '.join(towns), _lat(t), _lon(t), cat='stay', href='/'+path, maph='/?c='+slug,
                     sub=' · '.join(filter(None, [info.get('size'), info.get('features')])) or lake,
                     note=info['dues'] if info.get('published') else _example_summary(info),
                     ph={'src':src+'-sm.jpg', 'credit':'USDA FSA NAIP 2024', 'emblem':_logos.get(n), 'community_photo':cover},
                     url=cover['page'] if cover else _logos.get(n, {}).get('page'), urlw='Photo source' if cover else 'Association'))
# Feature the large neighborhoods within each group as well. The remaining
# listings keep their alphabetical order, independent of the comparison menus.
_priority = list(_community_media['featured'])
for _cards in (_near, _inland):
    _cards.sort(key=lambda p: _priority.index(p['name']) if p['name'] in _priority else len(_priority))
# Keep the photo list within reach on phones. The map remains visible without JavaScript.
_COMMUNITY_TOOLS = """<script>(()=>{
  const picks = document.querySelector('.area-picks');
  const controls = document.querySelector('.pick-controls');
  const [previous,next] = controls.querySelectorAll('button');
  const total = picks.children.length;
  const index = () => Math.max(0,Math.min(total-1,Math.round(picks.scrollLeft / (picks.children[1].offsetLeft-picks.children[0].offsetLeft || 1))));
  const position = () => controls.querySelector('span').textContent = (index()+1)+' / '+total;
  function step(delta) {
    const target = picks.children[(index()+delta+total)%total];
    picks.scrollTo({left:target.offsetLeft-picks.firstElementChild.offsetLeft,
                    behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'});
  }
  controls.hidden = false;
  previous.onclick = () => step(-1);
  next.onclick = () => step(1);
  picks.addEventListener('scroll',position,{passive:true});
  window.addEventListener('resize',position);
  position();
  const map = document.getElementById('fmap');
  const toggle = document.createElement('button');
  toggle.id = 'community-map-toggle';
  toggle.setAttribute('aria-controls', 'fmap');
  function show(on) {
    toggle.textContent = on ? 'Hide area map' : 'Show area map';
    toggle.setAttribute('aria-expanded', String(on));
    if (on) window.dispatchEvent(new Event('resize'));
  }
  toggle.onclick = () => show(toggle.getAttribute('aria-expanded') !== 'true');
  map.before(toggle);
  show(false);
  // Community cards have no street address. Use the guide's secondary
  // filter for fee availability while leaving towns in the search box.
  const fees = document.getElementById('ft');
  const profiles = JSON.parse(document.getElementById('area-data').textContent);
  const count = Object.values(profiles).filter(p => p.published).length;
  const examples = Object.values(profiles).filter(p => p.example && !p.published).length;
  fees.setAttribute('aria-label', 'Filter by dues availability');
  fees.replaceChildren(new Option('All communities', ''), new Option('Published dues · '+count, 'published'), new Option('Listing examples · '+examples, 'example'));
  fees.hidden = false;
  for (const card of document.querySelectorAll('.fc')) {
    const profile = profiles[card.id.slice(4)];
    if (profile.published) card.dataset.t = 'published';
    else if (profile.example) card.dataset.t = 'example';
    card.dataset.n += ' ' + profile.towns.join(' ').toLowerCase();
    const name = card.querySelector('h3').textContent.toLowerCase();
    if (name.includes("'")) card.dataset.n += ' ' + name.replaceAll("'", '') + ' ' + name.replaceAll("'", '’');
  }
  const feeFilter = new URLSearchParams(location.search).get('fees');
  if (['published','example'].includes(feeFilter)) {
    fees.value = feeFilter;
    // The directory attaches its filter listeners in the next script.
    document.addEventListener('DOMContentLoaded',()=>fees.dispatchEvent(new Event('change')), {once:true});
  }
  function shareFilter() {
    const url = new URL(location.href);
    if (fees.value) url.searchParams.set('fees',fees.value);
    else url.searchParams.delete('fees');
    history.replaceState(null,'',url);
  }
  fees.addEventListener('change',shareFilter);
  document.addEventListener('DOMContentLoaded',()=>document.getElementById('fx').addEventListener('click',shareFilter), {once:true});
})();</script>"""
cardguide('communities', 'Communities around Lake Wallenpaupack',
          f'Compare {len(COMS_)} communities by nearby towns, size, amenities and published HOA dues. Explore each neighborhood on the map.',
          [('communities', 'Near the lake', _near), ('inland', 'Inland', _inland)], 'Name, town or amenity',
          f'<p class="fine">Community logos belong to the associations linked above. Aerial views from {_NAIP} show the surrounding area. They do not mark property boundaries.</p>'+_LOCATIONS+_COMMUNITY_TOOLS,
          pre='<p class="snl"><a href="/guide/lake-wallenpaupack-hoa-fees.html">Compare HOA costs</a><a href="/guide/choosing-a-lake-wallenpaupack-community.html">Which community fits?</a><a href="/guide/lake-wallenpaupack-luxury-homes.html">Lakefront sales</a></p>' + _featured_communities() + _comparison() + '<p class="fine">Published dues come from associations. Listing examples show charges for individual properties. Distances are straight lines. Near the lake means within two miles of shore. Many docks and beaches are private. <a href="/guide/public-access.html">Find public access →</a></p>',
          ptitle='Lake Wallenpaupack Communities Compared – HOA Fees, Amenities & Interactive Map', mapq='?open=communities', mapw='Map communities', noun='community|communities', keep=True)
# ---- towns
def intown(n): return [p for p in sorted(POIS, key=lambda p: p['name']) if town(p) == n]
_TG = [('food', 't-food', 'Eat and drink'), ('nature', 't-do', 'Things to do'), ('stay', 't-stay', 'Places to stay'), ('water', 't-water', 'On the water'), ('shops', 't-shops', 'Shops and services')]
for c_, s_, lab in _TG: _GC[s_] = _CC[c_]
_tp = []
for n in TOWNS_:
    ps = intown(n)
    if not ps: continue
    pt = next((t for t in TOWNPTS if t['n'] == n), None) or {'x': sum(p['x'] for p in ps) / len(ps), 'z': sum(p['z'] for p in ps) / len(ps)}
    desc = f'{len(ps)} places to eat, shop, stay and visit in {n}, Pennsylvania, near Lake Wallenpaupack. Search by name, filter by type, and tap a dot on the map.'
    cardguide(sl(n), f'Things to do in {n}, PA', desc, [(s_, lab, [p for p in ps if p['cat'] == c_]) for c_, s_, lab in _TG], f'Search {n}', (f'<p><a href="/guide/homes-for-sale.html#z{HOMEZ[n]}">Homes for sale in {n} →</a></p>' if n in globals().get('HOMEZ', {}) else '') + '<p class="fine">Listings are from OpenStreetMap and Overture Maps, grouped by the town in each address. A photograph on a card is shown from that place\'s own website and belongs to them.</p>',
              mapq='?town=' + n.replace(' ', '%20'), path=f'town/{sl(n)}.html', mapw=f'See {n} on the 3D map', top=lambda btns, pt=pt, n=n, desc=desc: maphero(pt['x'], pt['z'], 'Town', f'Things to do in {n}, PA', desc, btns))
    cn = {c_: sum(1 for p in ps if p['cat'] == c_) for c_, s_, lab in _TG}
    _tp.append(_pp('t-' + sl(n), n, f'{len(ps)} places', _lat(pt), _lon(pt), cat='nature', col='#c2552d', badge='<span class="ico">📍</span>', href=f'/town/{sl(n)}.html', maph='/?town=' + n.replace(' ', '%20'),
                   sub=' · '.join(f'{v} {w}' for v, w in ((cn['food'], 'to eat and drink'), (cn['nature'], 'things to do'), (cn['stay'], 'to stay'), (cn['shops'], 'shops and services')) if v)))
guide('towns', 'Towns around Lake Wallenpaupack', 'The towns around Lake Wallenpaupack and what is in each: where to eat, shop, stay and what to do.', '<ul class="fg">' + ''.join(_card(p) for p in _tp) + '</ul>', mapq='?open=towns', mapw='See the towns on the map')
# ---- boat rentals and tours; food by the water
RENT = [p for p in PAGED if 'boat' in p['kind'].lower() and any(k in p['kind'].lower() for k in ('rental', 'hire', 'tour'))]
ONL = [p for p in RENT if _LAKE.distance(_Pt(p['x'], p['z'])) <= 1500]; OFF = [p for p in RENT if p not in ONL]
guide('boat-rentals', 'Boat rentals and tours on Lake Wallenpaupack', f'{len(ONL)} listings for boat rentals and boat tours on Lake Wallenpaupack, with address, phone and website. Call ahead: seasons, prices and what each rents are not listed here.',
      listing(ONL) + ('<h2>On other lakes nearby</h2>' + listing(OFF) if OFF else ''), mapq=pinq(ONL + OFF))
SHORE = sorted((p for p in FOOD if _LAKE.distance(_Pt(p['x'], p['z'])) <= 150), key=lambda p: _LAKE.distance(_Pt(p['x'], p['z'])))
_ft = lambda p: max(10, round(_LAKE.distance(_Pt(p["x"], p["z"])) * 3.281 / 10) * 10)
cardguide('waterfront-dining', 'Restaurants by the water on Lake Wallenpaupack', f'{len(SHORE)} places to eat and drink within about 500 feet of the Lake Wallenpaupack shoreline, nearest the water first. Being close to the shore does not mean a place has a lake view or a dock: see Dock and dine for those that say boaters can arrive by water.',
      [('shore', 'By the water', SHORE)], 'Search by name or food', '<p><a href="/guide/dock-and-dine.html">Dock and dine →</a></p>' + _PFINE, boat=True, notes={p['id']: f'About {_ft(p):.0f} ft from the shoreline' for p in SHORE}, keep=True)

# ---- groceries, beer and liquor
_ST = [
    ('Grocery stores', ['Grocery store'], 'groceries'),
    ('Convenience stores', ['Convenience store'], 'convenience'),
    ('Farm & specialty shops', ['Butcher shop', 'Bakery', 'Cider mill', 'Country store and deli', 'Market and grill', 'Produce store', 'Specialty foods store', 'Health food store', 'Farmers market', 'Farm market', 'Seasonal farm market and gift shop'], 'specialty'),
    ('Beer distributors', ['Beer distributor'], 'beer'),
    ('Wine and spirits stores', ['Wine and spirits store'], 'wine')]
# Match both map buttons to the active store filter, including same-page menu links.
_stock_js = """<script>(()=>{
const routes = """ + json.dumps({sl(t):q for t,_,q in _ST}) + """;
for(const card of document.querySelectorAll('.fc')){
  if(card.dataset.g==='grocery-stores') card.dataset.n+=' grocery stores groceries supermarkets';
  if(card.dataset.g==='convenience-stores') card.dataset.n+=' convenience stores minimart snacks';
}
const links = document.querySelectorAll('a[href="/?stockup"]'), chips = document.getElementById('fch');
function update(group){
  for(const a of links) a.href='/?'+(routes[group] || 'stockup');
  if(location.hash.slice(1)!==group) history.replaceState(null,'',location.pathname+location.search+(group?'#'+group:''));
}
chips.addEventListener('click',e=>{
  const button=e.target.closest('button[data-g]');
  if(button) update(button.dataset.g);
});
document.getElementById('fx').addEventListener('click',()=>update(''));
addEventListener('hashchange',()=>{
  const button=[...chips.querySelectorAll('button')].find(b=>b.dataset.g===location.hash.slice(1));
  if(button) button.click();
});
})();</script>"""
cardguide('groceries-beer-and-liquor', 'Groceries & quick stops',
      'Find a grocery store for a week at the lake or a convenience store for snacks, drinks and a few basics.',
      [(sl(t), t, [p for p in sorted(POIS, key=lambda p: p['name']) if p['kind'] in kinds]) for t, kinds, _ in _ST],
      'Search stores', '<p class="fine">Check hours before a late run. Some groceries and restaurants also sell beer and wine to go.</p>' + _stock_js,
      pre='<style>#fch{flex-wrap:wrap}#fch button{white-space:normal}@media(max-width:600px){#fch{display:grid;grid-template-columns:1fr 1fr}#fch button{font-size:14px;padding:6px;min-height:44px}}</style><p>Need fuel? <a href="/guide/gas-prices.html">Gas stations and prices</a></p>',
      mapq='?stockup', ptitle='Grocery stores, convenience stores, beer and liquor near Lake Wallenpaupack | WallyMap',
      notes={p['id']:dict(p['facts'])['Fuel'] for p in POIS if p['kind']=='Convenience store' and 'Fuel' in dict(p.get('facts', []))})

# ---- gas prices
if os.path.exists('../docs/gas.json'):
    _G = json.load(open('../docs/gas.json')); _ga = _G['avg']
    _yy = lambda k: f'${_ga[k]["yearAgo"]:.2f} a year ago'
    # Keep the fuel brand searchable when the pin uses the store's name.
    _stations = []
    for row in _G['stations']:
        p = BY.get(row['poi'])
        if not p: continue
        _stations.append(dict(p, sub=dict(p.get('facts', [])).get('Fuel', '')))
    cardguide('gas-prices', 'Gas prices and gas stations around Lake Wallenpaupack', f'Regional fuel prices by reporting week and the {len(_G["stations"])} gas stations around Lake Wallenpaupack, plus the locations with a gas dock.',
          [('stations', 'Gas stations', _stations), ('docks', 'Fuel on the water', [BY[x['poi']] for x in _G['docks'] if x['poi'] in BY])], 'Search stations',
          '<p class="fine">Station list from OpenStreetMap and Overture Maps. No station\'s own price is shown here.</p>', mapq='?gas', notes={x['poi']: 'Says it has a gas dock. Docks close for the winter.' for x in _G['docks']},
          pre=f'<p data-fuel-week="{_ga["regular"]["week"]}" role="status"></p><script defer src="/fuel-age.js"></script><div class="st"><div><b>${_ga["regular"]["price"]:.2f}</b><span>Regular, regional average</span><em>{_yy("regular")}</em></div><div><b>${_ga["diesel"]["price"]:.2f}</b><span>Diesel, regional average</span><em>{_yy("diesel")}</em></div></div>'
              f'<p class="fine" style="margin-top:8px">Week of {e(_ga["regular"]["week"])}, averaged across the {e(_G["area"])}, which include Pennsylvania. Source: <a href="{e(_G["source"]["u"])}" rel="nofollow noopener">{e(_G["source"]["n"])}</a>. A regional average, not any one station\'s price.</p>')

# ---- utilities and services directory
if os.path.exists('../docs/services.json'):
    _SV = J('services'); _PW = J('outages')
    _fph = lambda v: (lambda d: f'({d[-10:-7]}) {d[-7:-4]}-{d[-4:]}' if len(d) >= 10 else v)(re.sub(r'\D', '', v))
    _SI = {'Emergency': '🚒', 'Plumbing': '🚿', 'Electric': '⚡', 'Septic': '💧', 'Trash': '♻️', 'Propane': '🔥', 'Property': '🧹', 'Builders': '🔨', 'Excavation': '🚜', 'Yard': '🌳', 'Pests': '🔐', 'Towing': '🛻', 'Veterinar': '🐾', 'Banks': '🏦', 'Attorneys': '⚖️', 'Walk-in': '🩺', 'Primary care': '🩺', 'Land surveyors': '📐'}
    def _svc(it, gi, ii, ic, kd):
        if it['n'] in service_pages: return service_pages[it['n']]
        path=service_paths.get(service_key(it),it.get('url',''))
        return _pp(f'sv-{gi}-{ii}', it['n'], kd, it.get('lat'), it.get('lon'), facts=[v for v in (('Address', it['a']) if it.get('a') else None, ('Phone', it['ph']) if it.get('ph') else None) if v],
                                         sub=_fph(it['ph']) if it.get('ph') else '', url=it.get('url'), href=path, ph=service_photos.get(path), maph='/?services='+sl(kd), badge=f'<span class="ico">{ic}</span>')
    _sg = [(sl(g['t']), g['t'], [_svc(it, gi, ii, next((v for k, v in _SI.items() if g['t'].startswith(k)), '🔧'), g['t']) for ii, it in enumerate(g['items'])]) for gi, g in enumerate(_SV['groups'])]
    cardguide('utilities-and-services', 'Utilities and local services around Lake Wallenpaupack', 'Who to call around Lake Wallenpaupack: power outages, plumbers, electricians, septic and trash services, property managers, builders, banks, attorneys and emergency services. Search by name, filter by trade or town.',
          _sg, 'Search by name or trade, e.g. plumber', f'<p class="fine">{e(_SV["fine"])}</p>', mapq='?services', noun='listing|listings', keep=True,
          pre='<p><b>In an emergency, call 911.</b></p><h2>Power</h2><ul class="l">' + ''.join(f'<li><b>{e(u["n"])}</b><small><a href="{e(u["map"])}" rel="nofollow noopener">Live outage map</a> · <a href="{e(u["report"])}" rel="nofollow noopener">report an outage</a> · {e(u["phone"])}</small></li>' for u in _PW['utilities']) + f'</ul><p>{e(_SV["intro"])}</p>', mapw='See services on the map')

# ---- advertising page: who visits (figures read from Cloudflare Web Analytics into audience.json), what is on offer, and the price
if os.path.exists('../docs/audience.json'):
    _A = J('audience'); _B = J('business'); _dd = lambda s: datetime.date.fromisoformat(s)
    _rng = f'{_dd(_A["from"]).strftime("%B %-d")} to {_dd(_A["to"]).strftime("%B %-d, %Y")}'; _nd = len(_A['daily'])
    def _hb(rows, tot=None):
        tot = tot or sum(r[1] for r in rows); mx = max(r[1] for r in rows)
        return '<div class="hb">' + ''.join(f'<div><span>{e(r[0])}</span><i><u style="width:{max(1.5, r[1] / mx * 100):.1f}%"></u></i><b>{r[1]:,}</b><em>{r[1] / tot * 100:.0f}%</em></div>' for r in rows) + '</div>'
    _mx = max(v for _, v in _A['daily'])
    _days = '<div class="vb" role="img" aria-label="Visits per day">' + ''.join(f'<div><b>{v}</b><i style="height:{v / _mx * 100:.0f}%"></i><span>{_dd(d).strftime("%a")}<br>{_dd(d).strftime("%b %-d")}</span></div>' for d, v in _A['daily']) + '</div>'
    _ph = next(v for k, v in _A['devices'] if k == 'Phone'); _us = _A['countries'][0][1]
    _PR = J('pricing'); _price = _B['contact'].get('price'); _mail = _B['contact'].get('email')
    _ask = (f'<a class="btn" href="mailto:{e(_mail)}?subject=Advertising%20on%20WallyMap">Email {e(_mail)}</a>' if _mail else '') + '<a class="btn ghost" href="/?business">For businesses</a><a class="btn ghost" href="https://www.facebook.com/wallymap" rel="noopener">Facebook</a><a class="btn ghost" href="https://www.instagram.com/wallymapcom/" rel="noopener">Instagram</a>'
    _acss = ('<style>.hb{display:grid;gap:8px;margin:10px 0}.hb div{display:grid;grid-template-columns:minmax(120px,34%) 1fr 54px 44px;gap:10px;align-items:center;font-size:15px}.hb i{display:block;height:14px;background:var(--line);border-radius:7px;overflow:hidden}.hb u{display:block;height:100%;background:var(--sun);border-radius:7px}.hb b{text-align:right;font-variant-numeric:tabular-nums}.hb em{font-style:normal;color:var(--mut);text-align:right;font-size:13.5px}'
             '.vb{display:flex;gap:10px;align-items:flex-end;height:230px;margin:14px 0 6px;padding:12px 14px 0;background:var(--card);border:1px solid var(--line);border-radius:16px}.vb div{flex:1;height:100%;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;min-width:0}.vb i{display:block;width:min(64px,100%);background:var(--sun);border-radius:8px 8px 0 0;min-height:3px}.vb b{font-size:15px;margin-bottom:4px}.vb span{font-size:12.5px;color:var(--mut);text-align:center;line-height:1.25;padding:6px 0 8px}'
             '.of{display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:14px;margin:12px 0}.of>div{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:16px 18px}.of h3{margin:0 0 6px;font-size:23px}.of ul{margin:8px 0 0;padding-left:18px}.of li{margin:4px 0;font-size:15px}.of .pr{font:700 30px/1.1 "Cormorant Garamond",Georgia,serif;color:var(--sun);margin:10px 0 2px}.fo{display:flex;flex-wrap:wrap;gap:4px 12px;align-items:baseline;background:var(--card);border:2px solid var(--sun);border-radius:16px;padding:14px 18px;margin:12px 0}.fo b{font:700 23px/1.1 "Cormorant Garamond",Georgia,serif;color:var(--sun)}.fo span{font-size:16px}.of .pr small{display:block;font:14px/1.3 system-ui,sans-serif;color:var(--mut);font-weight:400}</style>')
    _F = _PR.get('founding'); _fo = f'<div class="fo"><b>{e(_F["title"])}</b><span>{e(_F["text"])}</span></div>' if _F else ''
    _CM = _PR.get('community') or {}
    _cfo = f'<div class="fo"><b>Founding offer</b><span>{e(_CM["founding"])}</span></div>' if _CM.get('founding') else ''
    _cpr = ''.join(f'<div><h3>{e(q["n"])}</h3><p>{e(q["lead"])}</p><ul>' + ''.join(f'<li>{e(x)}</li>' for x in q["points"]) + f'</ul><p class="pr">{"+ " if q.get("add") else ""}${q["price"]:,} a year<small>{("$" + format(q["setup"], ",") + " to set up, once") if q.get("setup") else "Added to the yearly price"}</small></p></div>' for q in _CM.get('products', []))
    _prc = lambda k: (f'<p class="pr">{e(_price[k] if isinstance(_price, dict) else _price)}</p>' if (_price and (not isinstance(_price, dict) or _price.get(k))) else '<p class="pr">Price on request<small>Rates are being set. Ask and we will send them.</small></p>')
    _abody = _acss + f'''
<h2>Who is using the map</h2><p>Counted by {e(_A["source"])} from {_rng}, the first {_nd} full days of counting. Automated traffic is left out.</p>
<div class="st"><div><b>{_A["visits"]:,}</b><span>Visits in {_nd} days</span></div><div><b>{_A["pageviews"]:,}</b><span>Pages viewed</span></div><div><b>{_ph / sum(v for _, v in _A["devices"]) * 100:.0f}%</b><span>On a phone</span></div><div><b>{_us / _A["visits"] * 100:.0f}%</b><span>In the United States</span></div></div>
<h2>Visits by day</h2>{_days}
<h2>Where visitors are</h2>{_hb(_A["countries"], _A["visits"])}<p class="fine">The counter reports the country only, not the state or town.</p>
<h2>How they found the map</h2>{_hb(_A["sources"], _A["visits"])}
<h2>What they use</h2>{_hb(_A["devices"])}
<h2>What they open</h2>{_hb([r[:2] for r in _A["pages"]], _A["pageviews"])}<p class="fine">Almost everything happens inside the 3D map itself, which counts as one page. Taps on individual pins are not counted yet, so there is no per-business figure to show.</p>
<h2>What you can buy</h2><p>Annual subscriptions, except where a price says otherwise. Prices set {_dd(_PR["set"]).strftime("%B %-d, %Y")}.</p>{_fo}<div class="of">
{''.join(f'<div><h3>{e(q["n"])}</h3><p>{e(q["lead"])}</p><ul>' + ''.join(f'<li>{e(x)}</li>' for x in q["points"]) + f'<li>Always marked ‘Sponsored’</li></ul><p class="pr">${q["price"]:,} {e(q.get("term") or _PR["term"])}<small>{e(q.get("per") or q.get("also") or "")}</small></p></div>' for q in _PR["products"])}
<div><h3>Free listing</h3><p>{e(_B["free"])}</p><p class="pr">Free</p></div></div><p class="fine">{e(_PR["fine"])}</p>
<h2>For lake communities</h2><p>A full page for your community: every amenity on the 3D map with its hours, contacts and photos from your own website, your events, and the community shown on its own with everything else faded back.</p>
{_cfo}<div class="of">{_cpr}</div><p><a class="btn" href="/community/wallenpaupack-lake-estates.html">See the example page</a> <a class="btn ghost" href="/?c=wallenpaupack-lake-estates">See it on the map</a></p><p>Wallenpaupack Lake Estates is set up as the example.</p>
<p class="fine">The example was built from the association's public website and is not an official page of the association.</p>
<p><a href="/?demo">See a sample featured pin on the map</a> · <a href="/visit/?demo">See a sample visitor guide message</a></p>
<h2>Ask about advertising</h2><p>Tell us the business and what you have in mind.</p><div class="cta" style="display:flex;gap:10px;flex-wrap:wrap">{_ask}</div>
<p class="fine">Figures are read from {e(_A["source"])} on {_dd(_A["read"]).strftime("%B %-d, %Y")}; counting began {_dd(_A["started"]).strftime("%B %-d, %Y")}. It uses no cookies and does not identify anyone. The counts include the map maker’s own visits. {e(_B["fine"])}</p>'''
    guide('advertise', 'Advertise on WallyMap', f'Who uses the Lake Wallenpaupack map, where they come from and what they open, with the advertising options and prices. {_A["visits"]:,} visits in the first {_nd} days of counting.', _abody, path='advertise/index.html')

# ---- one page per event (docs/event/), and "This weekend at the lake" (guide/this-weekend.html), from events.json and music.json.
# Search people look for a named event ("Hawley Winterfest", "Ice Fest"); each page says only what the organiser's listing says.
_EV = J('events'); _MU = J('music') if os.path.exists('../docs/music.json') else {'gigs': [], 'weekly': []}
_Dt = datetime.date.fromisoformat; _td = datetime.date.fromisoformat(TODAY)
# pictures: an event shows the one on file under its name (event_photos.json); a gig borrows the one on file for its venue.
# Explicit venue pictures take priority over matching a host by its domain.
_VSITE = {'The Settlers Inn': 'thesettlersinn.com', 'The Dock on Wallenpaupack': 'silverbirchesresortpa.com', 'Wallenpaupack Brewing Company': 'wallenpaupackbrewingco.com', 'Glass – wine.bar.kitchen': 'ledgeshotel.com',
          'The Cooperage': 'thecooperageproject.org', 'Vault 240': 'vault240.com'}
def _vph(venue):
    if photo := _event_media.get('venues', {}).get(venue):
        return dict(photo, event=True)
    return next((v for v in _EPH.values() if v['credit'] == _VSITE.get(venue)), LAKE_PHOTO)
def _phero(ph, alt, kick, title, desc, btns):
    return (f'<div class="hero"><img src="{e(ph["src"])}" alt="{e(ph.get("alt",alt))}" referrerpolicy="no-referrer" onerror="eventPhotoFallback(this)"><a class="pc" href="{e(ph["page"])}" rel="nofollow noopener">Photo: {e(ph["credit"])}</a>'
            f'<div class="in"><div class="kick">{e(kick)}</div><h1>{e(title)}</h1><p>{e(desc)}</p>{btns}</div></div>')
_evg = {}
for x in _EV['events']: _evg.setdefault(sl(x['n']), []).append(x)
def _ewhen(x):
    if not x.get('d0'): return 'Usually ' + x['usual'][0].lower() + x['usual'][1:] + ('. Last held ' + x['last'] if x.get('last') else '') + '. Next date not yet published.'
    a = _Dt(x['d0']); b = _Dt(x['d1']) if x.get('d1') else a
    s = a.strftime('%A, %B %-d, %Y') if b == a else a.strftime('%B %-d') + ' to ' + b.strftime('%B %-d, %Y' if b.month != a.month else '%-d, %Y')
    return s + (' · ' + x['time'] if x.get('time') else '')
def _eup(xs): return [x for x in xs if x.get('d0') and (x.get('d1') or x['d0']) >= TODAY]
_EVP = {}                                           # slug -> page path, for events that get a page
for k, xs in _evg.items():
    up = _eup(xs); yr = [x for x in xs if x.get('usual')]
    if up or yr: _EVP[k] = f'event/{k}.html'
_nxt = sorted(((min(x['d0'] for x in _eup(xs)), k, xs[0]['n']) for k, xs in _evg.items() if _eup(xs)))
exec(open('seo_calendar.py').read())    # calendar pages by weekend, month, holiday and venue; built below by _cal_build()
for k, xs in _evg.items():
    if k not in _EVP: continue
    up = sorted(_eup(xs), key=lambda x: x['d0']); x0 = (up or xs)[0]
    pt = _pp('evp-' + k, x0['n'], 'Event', x0.get('lat'), x0.get('lon'), cat='nature')
    yr = f' {_Dt(up[0]["d0"]).year}' if up else ''
    lead = f'{x0["n"]}{": " + _ewhen(up[0]) if up else ""}{" at " + x0["where"] if x0.get("where") else ""}. {x0.get("note", "")}'.strip()
    dates = ''.join(f'<p><b>{e(_ewhen(x))}</b>' + (f'<br>{e(x["where"])}' if x.get('where') else '') + (f'<br><small>{e(x["note"])}</small>' if x.get('note') and len(up or xs) > 1 else '') + '</p>' for x in (up or xs))
    org = x0.get('url'); ld = None
    if up:
        ld = [{'@context': 'https://schema.org', '@type': 'Event', 'name': x['n'], 'startDate': x['d0'], 'endDate': x.get('d1') or x['d0'], 'eventAttendanceMode': 'https://schema.org/OfflineEventAttendanceMode',
               'eventStatus': 'https://schema.org/EventScheduled', 'description': x.get('note', ''), 'url': x.get('url', f'{SITE}/{_EVP[k]}'),
               'location': {'@type': 'Place', 'name': x.get('where', 'Lake Wallenpaupack'), 'address': {'@type': 'PostalAddress', 'streetAddress': x.get('where', ''), 'addressRegion': 'PA', 'addressCountry': 'US'},
                            **({'geo': {'@type': 'GeoCoordinates', 'latitude': x['lat'], 'longitude': x['lon']}} if x.get('lat') else {})}} for x in up]
    import event_schema
    details = []
    for event, info in zip(up, ld or []):
        details.append(event_schema.enrich(info, event, _EPH.get(event['n'],{}).get('src')))
        venue = venue_slug(event)
        if venue:
            info['location']['@id'] = f'{SITE}/place/{venue}.html#place'
            info['location']['url'] = f'{SITE}/place/{venue}.html'
    more = [(d0, k2, n2) for d0, k2, n2 in _nxt if k2 != k][:8]
    _eb = (f'<a class="btn" href="{e(org)}" rel="nofollow noopener">Organiser’s page</a>' if org else '') + '<a class="btn ghost" href="/guide/events.html">All events</a>'
    body = ((_phero(_EPH[x0['n']], x0['n'], 'Event near Lake Wallenpaupack', x0['n'] + yr, lead, _eb) if x0['n'] in _EPH
             else maphero(pt['x'], pt['z'], 'Event near Lake Wallenpaupack', x0['n'] + yr, lead, _eb) if pt['x'] is not None
             else f'<h1>{e(x0["n"] + yr)}</h1><p>{e(lead)}</p>')
            + ('<h2>When</h2>' if up else '<h2>Usual timing</h2>') + dates + ''.join(dict.fromkeys(host_link(x) for x in (up or xs)))
            + (f'<p><a href="{e(org)}" rel="nofollow noopener">Tickets, times and details from the organiser →</a></p>' if org else '')
            + (_RLINK if x0['n']==cal.RESTAURANT else '') + holiday.guide_links(_EVP[k], TODAY)
            + (f'<h2>Places to eat nearby</h2>{nl(pt, FOOD, 6)}<h2>Places to stay nearby</h2>{nl(pt, STAY, 3)}' if pt['x'] is not None else '')
            + ('<h2>Also coming up</h2><ul class="l">' + ''.join(f'<li><a href="/{_EVP[k2]}">{e(n2)}</a><small>{_Dt(d0).strftime("%a, %b %-d")}</small></li>' for d0, k2, n2 in more) + '</ul>' if more else '')
            + '<p><a href="/guide/this-weekend.html">This weekend at the lake →</a>' + (' · ' + _cal_mlink(up[0]['d0']) if up and _cal_mlink(up[0]['d0']) else '') + '</p>'
            + f'<p class="fine">From the organiser’s own listing, checked {e(_EV["updated"])}. WallyMap is not the organiser; dates, times and prices can change, so confirm on the organiser’s page before you go.</p>')
    body += ''.join(dict.fromkeys(details))
    page(_EVP[k], f'{x0["n"]}{yr} · {_ewhen(up[0]).split(" · ")[0] if up else "Lake Wallenpaupack"} | WallyMap', lead, body, ld, kick='')
# this weekend: Friday to Sunday, the current one from Friday on, otherwise the next
_fri = _td + datetime.timedelta(days=(4 - _td.weekday()) % 7 if _td.weekday() < 4 else -(_td.weekday() - 4))
_jd = lambda d: (d.weekday() + 1) % 7
def _week_data(_fri):
    _days = [_fri + datetime.timedelta(days=i) for i in range(3)]; _sun = _days[-1]
    _jd = lambda d: (d.weekday() + 1) % 7                # events.json and music.json count Sunday as 0
    _wk = {d: [] for d in _days}; _all = []
    for x in _EV['events']:
        if not x.get('d0'): continue
        a = _Dt(x['d0']); b = _Dt(x['d1']) if x.get('d1') else a
        if b < _fri or a > _sun: continue
        k = sl(x['n']); c = _pp('tw-' + k + x['d0'], x['n'], _ewhen(x), x.get('lat'), x.get('lon'), cat='nature', sub=x.get('where', ''), note=x.get('note', ''),
                                href='/' + _EVP[k] if k in _EVP else x.get('url', ''), maph=None, url=x.get('url'), urlw='Organiser’s page', badge='<span class="ico">🎟️</span>', ph=_EPH.get(x['n']))
        if (b - a).days >= 1 and a <= _fri and b >= _sun and not x.get('dates'): _all.append(c)
        else:
            for d in _days:
                if a <= d <= b and (not x.get('dates') or d.isoformat() in x['dates']): _wk[d].append(c)
    for i, m in enumerate(_EV.get('markets', [])):
        for d in _days:
            if d.isoformat() in m.get('skip',[]) or _jd(d) != m['dow'] or (m.get('d1') and not (m.get('d0', '') <= d.isoformat() <= m['d1'])): continue
            se = next((q for q in m['seasons'] if 'm0' not in q or (q['m0'] <= d.month <= q['m1'] if q['m0'] <= q['m1'] else d.month >= q['m0'] or d.month <= q['m1'])), None)
            if se: _wk[d].append(_pp(f'twm-{i}', m['n'], 'Market · ' + m['time'], se.get('lat'), se.get('lon'), cat='food', sub=se['where'], note=m.get('note', ''), href=m.get('url', ''), maph=None, url=m.get('url'), urlw='Organiser’s page', badge='<span class="ico">🧺</span>', ph=_EPH.get(m['n'])))
    for i, g in enumerate(_MU.get('gigs', [])):
        d = _Dt(g['d'])
        if d in _wk and not cal.booking(g,_EV['events']): _wk[d].append(_pp(f'twg-{i}', f'{g["act"]} at {g["venue"]}', 'Live music · ' + g.get('time', ''), g.get('lat'), g.get('lon'), cat='food', sub=g.get('where', ''), note=g.get('what', ''), href=g.get('url', ''), maph=None, url=g.get('url'), urlw='Venue’s page', badge='<span class="ico">🎸</span>', ph=_EPH.get(g['act']) or _vph(g['venue'])))
    for i, g in enumerate(_MU.get('weekly', [])):
        for d in _days:
            if _jd(d) == g['dow'] and g.get('d0', '') <= d.isoformat() <= g.get('d1', '9') and d.isoformat() not in g.get('skip', []): _wk[d].append(_pp(f'tww-{i}', f'{g["act"]} · {g["venue"]}', 'Weekly live music · ' + g.get('time', ''), g.get('lat'), g.get('lon'), cat='food', sub=g.get('where', ''), note=g.get('what', ''), href=g.get('url', ''), maph=None, url=g.get('url'), urlw='Venue’s page', badge='<span class="ico">🎸</span>', ph=_EPH.get(g['act']) or _vph(g['venue'])))
    _rng = _fri.strftime('%B %-d') + '–' + (_sun.strftime('%-d') if _sun.month == _fri.month else _sun.strftime('%B %-d'))
    _n = len({c['id'] for c in _all + [c for rows in _wk.values() for c in rows]})
    return _days,_sun,_wk,_all,_rng,_n
_days,_sun,_wk,_all,_rng,_n=_week_data(_fri)
_twd = f'What is on around Lake Wallenpaupack this weekend, {_rng}: events, markets and live music in Hawley, Honesdale and around the lake, each linked to the organiser.'
_twb = (f'<div class="cx" id="twold" data-end="{_sun.isoformat()}" style="display:none"><b>This page is for the weekend of {_rng}.</b> New dates appear each Monday; see <a href="/guide/events.html">all upcoming events</a>.</div>'
        + f'<script>(()=>{{const n=new Date(),t=n.getFullYear()+"-"+String(n.getMonth()+1).padStart(2,"0")+"-"+String(n.getDate()).padStart(2,"0");if(t>"{_sun.isoformat()}")document.getElementById("twold").style.display="block"}})()</script>'
        + ('' if _n else '<p>Nothing dated is listed yet for this weekend. See <a href="/guide/events.html">all upcoming events</a>.</p>')
        + '<p><a href="/guide/next-weekend.html">Next weekend →</a> · <a href="/guide/weekends-at-lake-wallenpaupack.html">Weekends ahead →</a> · <a href="/guide/events.html">All upcoming events →</a> · <a href="/guide/restaurants.html">Where to eat →</a> · <a href="/guide/winter.html">Winter at the lake →</a></p>'
        + f'<p class="fine">Events and music come from the organisers’ and venues’ own pages, checked {e(_EV["updated"])}. Weekly music is listed when the venue says it plays every week; confirm before you go. Page refreshed {TODAY}.</p>')
import weekend
_wkhtml = weekend.build(_days, _wk, _all, _rng, _card, hero)
# Only fetch this small rolling schedule if a visitor is ahead of the static build.
_future={}
for _offset in range(1,14):
    _dates,_,_group,_continuous,_label,_ = _week_data(_fri+datetime.timedelta(weeks=_offset))
    weekend.build(_dates,_group,_continuous,_label,_card,hero,_future)
with open('../docs/rolling-weekends.json','w') as _out:
    json.dump(_future,_out,ensure_ascii=False,separators=(',',':'))
_warn, _tail = _twb.split('</script>', 1)
_twb = _warn + '</script>' + _wkhtml + _RLINK + holiday.guide_links('guide/this-weekend.html', TODAY) + _tail
guide('this-weekend', f'This weekend at Lake Wallenpaupack ({_rng})', _twd, _twb, top=lambda _: '', mapq='?outing=all', mapw='Map this weekend', ptitle=f'This weekend at Lake Wallenpaupack, {_rng} | WallyMap')
if ('this-weekend', 'This weekend') not in NAV: NAV.insert(next((i for i, (s, t) in enumerate(NAV) if s == 'events'), len(NAV)), ('this-weekend', 'This weekend'))
_cal_build()
# an event that has passed keeps its page for 13 months: Google goes on listing it, and a dead link there loses the visitor.
# past_events.json holds every dated event ever listed; this adds today's, so one dropped from events.json later is already here.
_past = {(x['n'], x['d0']): x for x in json.load(open('past_events.json'))}
_past.update({(x['n'], x['d0']): x for x in _EV['events'] if x.get('d0') and not x.get('usual')})
json.dump(sorted(_past.values(), key=lambda x: (x['d0'], x['n'])), open('past_events.json', 'w'), ensure_ascii=False, indent=1)
_oldest = (_td - datetime.timedelta(days=395)).isoformat(); _np = 0
for x in sorted(_past.values(), key=lambda x: x['d0'], reverse=True):
    _pu = f"event/{sl(x['n'])}.html"
    if _pu in URLS or not _oldest <= (x.get('d1') or x['d0']) < TODAY: continue
    _held = _ewhen(x); _pl = f'{x["n"]} was held {_held}{" at " + x["where"] if x.get("where") else ""}. No new date is listed yet.'
    _arch_title = ('Woodloch Festival of Lights Public Night' if x['n'] == 'Festival of Lights Public Night'
                   and 'Woodloch' in x.get('where', '') else x['n'])
    _arch_header = (_phero(_EPH[x['n']], x['n'], 'Past event', _arch_title, _held, '')
                    if x['n'] in _EPH else f'<h1>{e(_arch_title)}</h1>')
    page(_pu, f'{_arch_title}: held {_held.split(" · ")[0]} | WallyMap', _pl,
         _arch_header + f'<p class="cx"><b>This event has passed.</b> {e(_pl)}</p>' + (f'<p>{e(x["note"])}</p>' if x.get('note') else '')
         + (f'<p><a href="{e(x["url"])}" rel="nofollow noopener">Organiser’s page →</a></p>' if x.get('url') else '')
         + holiday.guide_links(_pu, TODAY) + host_link(x) + '<h2>Coming up around the lake</h2><ul class="l">' + ''.join(f'<li><a href="/{_EVP[k2]}">{e(n2)}</a><small>{_Dt(d0).strftime("%a, %b %-d")}</small></li>' for d0, k2, n2 in _nxt[:12]) + '</ul>'
         + '<p><a href="/guide/this-weekend.html">This weekend at the lake →</a> · <a href="/guide/events.html">All events →</a> · <a href="/">Open the map →</a></p>', kick='')
    _np += 1
# the page GitHub shows for an address that does not exist; kept out of the sitemap
page('404.html', 'Page not found | WallyMap', 'That page is not here any more.',
     '<h1>We couldn’t find that page</h1><div id="matches"></div><p>It may have moved, or the place may have closed. These should get you where you were going:</p><ul class="l">'
     + ''.join(f'<li><a href="{h}">{t}</a></li>' for h, t in (('/', 'The map of Lake Wallenpaupack'), ('/guide/this-weekend.html', 'This weekend at the lake'), ('/guide/events.html', 'Events'), ('/guide/restaurants.html', 'Restaurants'), ('/guide/things-to-do.html', 'Things to do'), ('/guide/', 'Every guide'))) + '</ul>', kick='')
URLS.remove('404.html')
print(_np, 'past event pages kept')
for f in glob.glob('../docs/event/*.html'):
    if f[len('../docs/'):] not in URLS: os.remove(f)
print(len(_EVP), 'event pages;', _n, 'things this weekend', _rng)
