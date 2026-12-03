# run inside build_seo.py: lake community pages, town pages, boat rentals and waterfront dining. Everything is computed from the map's
# own data (positions and listings); nothing is said about a community beyond its name and where it meets the lake.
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
_cp = []
for t in COMS_:
    tn = nearest(t, TOWNPTS)[0] if TOWNPTS else None
    desc = f"{t['n']} is one of the lake communities around Lake Wallenpaupack{', about ' + format(mi(t, tn), '.1f') + ' miles from ' + tn['n'] if tn else ''}. See it on the 3D map, with the nearest marinas, public access and places to eat."
    body = maphero(t['x'], t['z'], 'Lake community', t['n'], desc, f'<a class="btn" href="/?c={sl(t["n"])}">See {e(t["n"])} on the 3D map</a><a class="btn ghost" href="/guide/communities.html">All lake communities</a>') + f'''
<h2>Nearest marinas</h2>{nl(t, MAR, 3)}{'<h2>Nearest public beach or launch</h2>' + nl(t, ACC, 3) if ACC else ''}
<h2>Places to eat nearby</h2>{nl(t, FOOD, 6)}<h2>Things to do nearby</h2>{nl(t, FUN, 4)}
<p><a href="/guide/real-estate.html">Housing market figures for the lake area →</a></p>
<p class="fine">Community names and positions are from the county's 2012 map of lake developments and landmarks, placed to within about 100 metres; the position marks where the community meets the lake. Most are private. This page is not affiliated with the community or its association, and says nothing about its rules or amenities.</p>'''
    page(f'community/{sl(t["n"])}.html', f'{t["n"]} · Lake Wallenpaupack community | WallyMap', desc, body, kick='')
    _cp.append(_pp('c-' + sl(t['n']), t['n'], 'Lake community', _lat(t), _lon(t), cat='stay', sub=f'About {mi(t, tn):.1f} mi from {tn["n"]}' if tn else '', href=f'/community/{sl(t["n"])}.html', maph=f'/?c={sl(t["n"])}', badge='<span class="ico">🏘️</span>'))
cardguide('communities', 'Lake communities on Lake Wallenpaupack', f'{len(COMS_)} named communities and developments around the shore of Lake Wallenpaupack, each placed on the 3D map. Search by name or tap a dot on the map.',
      [('communities', 'Lake communities', _cp)], 'Search communities', '<p class="fine">Community names and positions are from the county\'s 2012 map of lake developments and landmarks. Most are private; these pages are not affiliated with any community or association.</p>', mapq='?c=' + sl(COMS_[0]['n']) if COMS_ else '', noun='community|communities', keep=True)
# ---- towns
TOWNS_ = ['Hawley', 'Honesdale', 'Greentown', 'Lake Ariel', 'Hamlin', 'Tafton', 'Lakeville', 'Newfoundland']
def intown(n): return [p for p in sorted(POIS, key=lambda p: p['name']) if town(p) == n]
_TG = [('food', 't-food', 'Eat and drink'), ('nature', 't-do', 'Things to do'), ('stay', 't-stay', 'Places to stay'), ('water', 't-water', 'On the water'), ('shops', 't-shops', 'Shops and services')]
for c_, s_, lab in _TG: _GC[s_] = _CC[c_]
_tp = []
for n in TOWNS_:
    ps = intown(n)
    if not ps: continue
    pt = next((t for t in TOWNPTS if t['n'] == n), None) or {'x': sum(p['x'] for p in ps) / len(ps), 'z': sum(p['z'] for p in ps) / len(ps)}
    desc = f'{len(ps)} places to eat, shop, stay and visit in {n}, Pennsylvania, near Lake Wallenpaupack. Search by name, filter by type, and tap a dot on the map.'
    cardguide(sl(n), f'Things to do in {n}, PA', desc, [(s_, lab, [p for p in ps if p['cat'] == c_]) for c_, s_, lab in _TG], f'Search {n}', '<p class="fine">Listings are from OpenStreetMap and Overture Maps, grouped by the town in each address. A photograph on a card is shown from that place\'s own website and belongs to them.</p>',
              mapq='?town=' + n.replace(' ', '%20'), path=f'town/{sl(n)}.html', mapw=f'See {n} on the 3D map', top=lambda btns, pt=pt, n=n, desc=desc: maphero(pt['x'], pt['z'], 'Town', f'Things to do in {n}, PA', desc, btns))
    cn = {c_: sum(1 for p in ps if p['cat'] == c_) for c_, s_, lab in _TG}
    _tp.append(_pp('t-' + sl(n), n, f'{len(ps)} places', _lat(pt), _lon(pt), cat='nature', col='#c2552d', badge='<span class="ico">📍</span>', href=f'/town/{sl(n)}.html', maph='/?town=' + n.replace(' ', '%20'),
                   sub=' · '.join(f'{v} {w}' for v, w in ((cn['food'], 'to eat and drink'), (cn['nature'], 'things to do'), (cn['stay'], 'to stay'), (cn['shops'], 'shops and services')) if v)))
guide('towns', 'Towns around Lake Wallenpaupack', 'The towns around Lake Wallenpaupack and what is in each: where to eat, shop, stay and what to do.', '<ul class="fg">' + ''.join(_card(p) for p in _tp) + '</ul>')
# ---- boat rentals and tours; food by the water
RENT = [p for p in PAGED if 'boat' in p['kind'].lower() and any(k in p['kind'].lower() for k in ('rental', 'hire', 'tour'))]
ONL = [p for p in RENT if _LAKE.distance(_Pt(p['x'], p['z'])) <= 1500]; OFF = [p for p in RENT if p not in ONL]
guide('boat-rentals', 'Boat rentals and tours on Lake Wallenpaupack', f'{len(ONL)} listings for boat rentals and boat tours on Lake Wallenpaupack, with address, phone and website. Call ahead: seasons, prices and what each rents are not listed here.',
      listing(ONL) + ('<h2>On other lakes nearby</h2>' + listing(OFF) if OFF else ''))
SHORE = sorted((p for p in FOOD if _LAKE.distance(_Pt(p['x'], p['z'])) <= 150), key=lambda p: _LAKE.distance(_Pt(p['x'], p['z'])))
_ft = lambda p: max(10, round(_LAKE.distance(_Pt(p["x"], p["z"])) * 3.281 / 10) * 10)
cardguide('waterfront-dining', 'Restaurants by the water on Lake Wallenpaupack', f'{len(SHORE)} places to eat and drink within about 500 feet of the Lake Wallenpaupack shoreline, nearest the water first. Being close to the shore does not mean a place has a lake view or a dock: see Dock and dine for those that say boaters can arrive by water.',
      [('shore', 'By the water', SHORE)], 'Search by name or food', '<p><a href="/guide/dock-and-dine.html">Dock and dine →</a></p>' + _PFINE, boat=True, notes={p['id']: f'About {_ft(p):.0f} ft from the shoreline' for p in SHORE}, keep=True)

# ---- groceries, beer and liquor
_ST = [('Grocery store', 'Grocery stores'), ('Beer distributor', 'Beer distributors'), ('Wine and spirits store', 'Wine and spirits stores')]
cardguide('groceries-beer-and-liquor', 'Groceries, beer and liquor around Lake Wallenpaupack', 'Where to stock up around Lake Wallenpaupack: grocery stores, beer distributors, and the state wine and spirits stores. In Pennsylvania, liquor is sold at state Fine Wine & Good Spirits stores and cases of beer at beer distributors.',
      [(sl(t), t, [p for p in sorted(POIS, key=lambda p: p['name']) if p['kind'] == k]) for k, t in _ST], 'Search stores', '<p class="fine">From OpenStreetMap and Overture Maps; hours are not listed here, so check before a late run. Some groceries and restaurants also sell beer and wine to go, which this list does not cover.</p>', mapq='?stockup')

# ---- gas prices
if os.path.exists('../docs/gas.json'):
    _G = json.load(open('../docs/gas.json')); _ga = _G['avg']
    _yy = lambda k: f'${_ga[k]["yearAgo"]:.2f} a year ago'
    cardguide('gas-prices', 'Gas prices and gas stations around Lake Wallenpaupack', f'This week\'s average gas price for the region and the {len(_G["stations"])} gas stations around Lake Wallenpaupack, plus the marinas with a gas dock.',
          [('stations', 'Gas stations', [BY[x['poi']] for x in _G['stations'] if x['poi'] in BY]), ('docks', 'Fuel on the water', [BY[x['poi']] for x in _G['docks'] if x['poi'] in BY])], 'Search stations',
          '<p class="fine">Station list from OpenStreetMap and Overture Maps. No station\'s own price is shown here.</p>', mapq='?gas', notes={x['poi']: 'Says it has a gas dock. Docks close for the winter.' for x in _G['docks']},
          pre=f'<div class="st"><div><b>${_ga["regular"]["price"]:.2f}</b><span>Regular, regional average</span><em>{_yy("regular")}</em></div><div><b>${_ga["diesel"]["price"]:.2f}</b><span>Diesel, regional average</span><em>{_yy("diesel")}</em></div></div>'
              f'<p class="fine" style="margin-top:8px">Week of {e(_ga["regular"]["week"])}, averaged across the {e(_G["area"])}, which include Pennsylvania. Source: <a href="{e(_G["source"]["u"])}" rel="nofollow noopener">{e(_G["source"]["n"])}</a>. A regional average, not any one station\'s price.</p>')

# ---- utilities and services directory
if os.path.exists('../docs/services.json'):
    _SV = J('services'); _PW = J('outages')
    _fph = lambda v: (lambda d: f'({d[-10:-7]}) {d[-7:-4]}-{d[-4:]}' if len(d) >= 10 else v)(re.sub(r'\D', '', v))
    _SI = {'Emergency': '🚒', 'Plumbing': '🚿', 'Electric': '⚡', 'Septic': '💧', 'Trash': '♻️', 'Propane': '🔥', 'Property': '🧹', 'Builders': '🔨', 'Excavation': '🚜', 'Yard': '🌳', 'Pests': '🔐', 'Towing': '🛻', 'Veterinar': '🐾'}
    def _svc(it, gi, ii, ic, kd): return _pp(f'sv-{gi}-{ii}', it['n'], kd, it.get('lat'), it.get('lon'), facts=[v for v in (('Address', it['a']) if it.get('a') else None, ('Phone', it['ph']) if it.get('ph') else None) if v],
                                         sub=_fph(it['ph']) if it.get('ph') else '', url=it.get('url'), href=it.get('url', ''), maph='/?services', badge=f'<span class="ico">{ic}</span>')
    _sg = [(sl(g['t']), g['t'], [_svc(it, gi, ii, next((v for k, v in _SI.items() if g['t'].startswith(k)), '🔧'), g['t']) for ii, it in enumerate(g['items'])]) for gi, g in enumerate(_SV['groups'])]
    cardguide('utilities-and-services', 'Utilities and local services around Lake Wallenpaupack', 'Who to call around Lake Wallenpaupack: power outages, plumbers, electricians, septic and trash services, property managers, builders and emergency services. Search by name, filter by trade or town.',
          _sg, 'Search by name or trade, e.g. plumber', f'<p class="fine">{e(_SV["fine"])}</p>', mapq='?services', noun='listing|listings', keep=True,
          pre='<p><b>In an emergency, call 911.</b></p><h2>Power</h2><ul class="l">' + ''.join(f'<li><b>{e(u["n"])}</b><small><a href="{e(u["map"])}" rel="nofollow noopener">Live outage map</a> · <a href="{e(u["report"])}" rel="nofollow noopener">report an outage</a> · {e(u["phone"])}</small></li>' for u in _PW['utilities']) + f'</ul><p>{e(_SV["intro"])}</p>')
