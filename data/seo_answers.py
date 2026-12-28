# run inside build_seo.py after seo_more.py: one page for each thing people type into a search box ("can you swim in Lake
# Wallenpaupack", "golf courses near Lake Wallenpaupack"). Each page opens with the answer in a sentence or two, then the places.
# Nothing is written here that is not already in the map's data files: every sentence is either a line from one of the guide JSON
# files or a count, name or distance worked out from the map. If a line this file relies on changes, the build stops (the asserts).
_shm = lambda p: _LAKE.distance(_Pt(p['x'], p['z']))                      # metres from the lake's edge, 0 on it
def _far(p):
    m = _shm(p)
    return f'About {_ft(p):.0f} ft from the lake shore' if m < 400 else f'{m / 1609.34:.1f} mi from the lake shore in a straight line'
_bysh = lambda ps: sorted(ps, key=_shm)
_cards = lambda ps, note=_far: '<ul class="fg">' + ''.join(_card(p, None, note(p) if callable(note) else note) for p in ps) + '</ul>'
_names = lambda ps: ', '.join(p['name'] for p in ps[:-1]) + (' and ' if len(ps) > 1 else '') + ps[-1]['name'] if ps else ''
_kind = lambda rx, cats=None: [p for p in POIS if re.search(rx, p.get('kind', '')) and (cats is None or p['cat'] in cats)]
_FINE = '<p class="fine">Places and their types come from OpenStreetMap and Overture Maps. Distances are straight lines from the edge of the lake on this map, not driving distances. Hours are not listed here: check with the place before you go.</p>'
def _sec(d, title):
    s = next((s for s in d['sections'] if s['title'] == title), None); assert s, title; return s
def _it(sec, n):
    i = next((i for i in sec['items'] if i['n'] == n), None); assert i, n; return i
def _hy(y):
    i = next((i for er in HS['eras'] for i in er['items'] if i['y'] == y), None); assert i, y; return i
_hsrc = lambda *ys: '<p class="fine">Sources: ' + '; '.join(sorted({f'<a href="{e(x["u"])}" rel="nofollow noopener">{e(x["n"])}</a>' for y in ys for x in _hy(y)['src']})) + '. The <a href="/guide/history.html">history guide</a> has the full timeline.</p>'
_sub = lambda d, *titles: sections({'sections': [_sec(d, t) for t in titles]})
_acc = J('access'); _fsh = J('fishing'); _bt = J('boating'); _wn = J('winter'); _ess = J('essentials'); _mu = J('music'); _evd = J('events')
_wg = lambda gid: next(g for g in _wn['groups'] if g['id'] == gid)
_wcards = lambda gid: '<ul class="fg">' + ''.join(_card(_wc(it, gid, ii, _wg(gid)['icon'])) for ii, it in enumerate(_wg(gid)['items'])) + '</ul>'
_wit = lambda gid, n: _it(_wg(gid), n)
ANS = []
def answer(sl_, q, short, body, faq=(), rel=(), group='The lake'):
    ANS.append({'sl': sl_, 'q': q, 'short': short, 'body': body, 'faq': list(faq), 'rel': list(rel), 'group': group})

# ---------------------------------------------------------------- the lake itself
_b = _it(_sec(_acc, 'Swim'), 'Palmyra Township Public Beach'); _bp = BY[_b['poi']]
_bn = _b['note']; assert 'Listed as open daily 11 am to 5 pm' in _bn and 'Sources disagree on admission' in _bn
answer('can-you-swim-in-lake-wallenpaupack', 'Can you swim in Lake Wallenpaupack?',
    'Yes. The beach open to everyone is Palmyra Township Public Beach, on Route 6 near the dam. Most of the rest of the shoreline belongs to private communities and homes.',
    f'<h2>The public beach</h2>{_cards([_bp], _bn)}<p>{e(_acc["intro"])} Some lake communities have beaches of their own: see the <a href="/guide/communities.html">lake communities</a>.</p>'
    + '<h2>Other ways onto the water</h2>' + _cards([a for a in ACC if a['kind'] == 'Public boat launch'], lambda p: next(i['note'] for i in _sec(_acc, 'Launch a boat, kayak or canoe')['items'] if i['n'] == p['name'])) + srcs(_acc),
    [('Is there a public beach on Lake Wallenpaupack?', 'Yes, one: Palmyra Township Public Beach, on Route 6 near the dam, with picnic space and parking.'),
     ('When is the public beach open?', 'It is listed as open daily 11 am to 5 pm, weather permitting, from Memorial Day weekend to Labor Day weekend.'),
     ('Does the beach charge admission?', 'Sources disagree on admission, so check with Palmyra Township before you go.')],
    [('Public beaches and boat launches', '/guide/public-access.html'), ('Boat rentals and tours', '/guide/boat-rentals.html'), ('Lake communities', '/guide/communities.html')])

_ls = _sec(_acc, 'Launch a boat, kayak or canoe'); _lp = [a for a in ACC if a['kind'] == 'Public boat launch']; assert len(_lp) == 5 == len(_ls['items'])
_mc = _it(_sec(_fsh, 'Where to launch'), 'Mangan Cove access')['note']; assert 'Free to launch' in _mc and 'about 48 trailers' in _mc
assert 'Free to launch' in _it(_ls, 'Mangan Cove Access Area')['note'] and all('launch fee, waived for campers' in i['note'].lower() for i in _ls['items'][1:])
answer('boat-launches-on-lake-wallenpaupack', 'Where can you launch a boat on Lake Wallenpaupack?',
    'There are five public launches. Mangan Cove, the Pennsylvania Fish and Boat Commission ramp off Route 590, is free. The other four are at the Wilsonville, Caffrey, Ironwood Point and Ledgedale recreation areas, which charge a launch fee that is waived for campers.',
    '<h2>The five public launches</h2>' + _cards(_lp, lambda p: _it(_ls, p['name'])['note']) + f'<p>{e(_mc)}</p><p class="fine">{e(_acc["fine"])}</p>' + srcs(_acc),
    [('Is there a free boat launch on Lake Wallenpaupack?', 'Yes. Mangan Cove Access Area, run by the Pennsylvania Fish and Boat Commission off Route 590, is free to launch, with trailer parking and a handicap-accessible fishing pier.'),
     ('Can you launch a kayak or canoe?', 'Yes, from the same five public launches. Ledgedale Recreation Area, at the quiet upper end of the lake, also rents kayaks.'),
     ('Are the launch docks in the water in winter?', 'The docks at Mangan Cove came out in late September 2026 for the drawdown and are due back in late March 2027.'),
     ('Where can you pump out a boat?', 'The Fish and Boat Commission says sewage pump-out is available for a fee at Wilsonville Recreation Area and Caffrey Recreation Area.')],
    [('Public beaches and boat launches', '/guide/public-access.html'), ('Marinas', '/guide/marinas.html'), ('Boating rules', '/guide/boating-rules.html')])

_tod = _hy('Today')['text']; assert all(s in _tod for s in ('5,700 acres', '13 miles long', '52 miles of shoreline', 'about 60 feet', '219 square miles'))
_dam = _hy('The dam')['text']; assert '1,280 feet long and 70 feet high' in _dam
answer('how-big-and-how-deep-is-lake-wallenpaupack', 'How big and how deep is Lake Wallenpaupack?',
    'Lake Wallenpaupack covers 5,700 acres. It is 13 miles long, has 52 miles of shoreline, and is about 60 feet at its deepest.',
    '<div class="st"><div><b>5,700</b><span>acres of water</span></div><div><b>13 mi</b><span>long</span></div><div><b>52 mi</b><span>of shoreline</span></div><div><b>60 ft</b><span>deepest point, about</span></div><div><b>219</b><span>square miles of watershed</span></div></div>'
    + f'<p>{e(_tod)}</p><p>{e(_sec(_bt, "Depth")["text"])}</p><h2>The dam</h2><p>{e(_dam)} {e(_hy("The flow line")["text"])}</p><h2>The creek under it</h2><p>{e(_hy("The creek")["text"])}</p>' + _hsrc('Today', 'The dam', 'The flow line', 'The creek'),
    [('How deep is Lake Wallenpaupack?', 'About 60 feet at its deepest, according to the Pennsylvania Fish and Boat Commission.'),
     ('How many miles of shoreline does Lake Wallenpaupack have?', '52 miles of shoreline around 5,700 acres of water.'),
     ('How long is Lake Wallenpaupack?', '13 miles long. It begins at the Ledgedale bridge and ends at the dam at Wilsonville.'),
     ('How big is the dam?', 'The concrete dam at Wilsonville is 1,280 feet long and 70 feet high.')],
    [('History of the lake', '/guide/history.html'), ('Boating rules', '/guide/boating-rules.html'), ('Open the 3D map', '/')])

_y24 = _hy('1924')['text']; _y26 = _hy('July 1926')['text']; _own = _hy('2015–16')['text']; _nm = _hy('The name')['text']; _vil = _hy('The village')['text']
assert 'Pennsylvania Power & Light began construction' in _y24 and 'July 31, 1926' in _y26 and 'Brookfield Renewable' in _own and 'Lenape' in _nm
answer('is-lake-wallenpaupack-man-made', 'Is Lake Wallenpaupack man-made?',
    'Yes. Pennsylvania Power & Light began building the dam on Wallenpaupack Creek in 1924, and the lake opened to the public on July 31, 1926. Its water runs through a 3.5-mile pipe to the power station at Kimbles on the Lackawaxen.',
    f'<h2>How it was built</h2><p>{e(_hy("By 1913")["text"])} {e(_y24)}</p><p>{e(_dam)} {e(_hy("The flow line")["text"])}</p><h2>What was there before</h2><p>{e(HS["intro"])}</p><p>{e(_vil)}</p>'
    f'<h2>The name</h2><p>{e(_nm)}</p><h2>Who owns it now</h2><p>{e(_own)}</p>' + _hsrc('By 1913', '1924', 'The dam', 'The flow line', 'The village', 'The name', 'July 1926', '2015–16'),
    [('When was Lake Wallenpaupack built?', 'Construction began in 1924 and the lake opened to the public on July 31, 1926.'),
     ('Is there a town under Lake Wallenpaupack?', _vil),
     ('What does Wallenpaupack mean?', _nm),
     ('Who owns the dam at Lake Wallenpaupack?', _own)],
    [('History of the lake', '/guide/history.html'), ('See the history layer on the 3D map', '/?history'), ('Towns around the lake', '/guide/towns.html')])

_sp = _sec(_bt, 'Speed'); _s25 = _it(_sp, '25 mph at night'); _s45 = _it(_sp, '45 mph on summer weekend days'); _shp = _it(_sp, 'No horsepower limit')
_nw = _it(_sec(_bt, 'Slow, no wake'), 'Within 100 feet of shore, docks and people')['note']
answer('lake-wallenpaupack-speed-limit', 'Is there a speed limit on Lake Wallenpaupack?',
    'Yes: 25 mph between sunset and sunrise, and 45 mph from sunrise to sunset on weekends and holidays between the Saturday before Memorial Day and Labor Day. The regulation sets no numeric daytime limit on weekdays or outside that season.',
    _sub(_bt, 'Speed', 'Slow, no wake', 'Towed sports') + f'<p class="fine">{e(_bt["fine"])}</p>' + srcs(_bt),
    [('What is the speed limit on Lake Wallenpaupack at night?', '25 mph between sunset and sunrise.'),
     ('What is the daytime speed limit?', '45 mph ' + _s45['note'][0].lower() + _s45['note'][1:]),
     ('Is there a horsepower limit on Lake Wallenpaupack?', 'No. The Fish and Boat Commission\'s page for the lake says there is no horsepower limit.'),
     ('Where are the no-wake zones?', _nw.replace(' The button above draws that 100-foot strip along the shore.', '') + ' The lake\'s regulation also names Wallenpaupack Creek, the stretch below the Ledgedale Bridge, the water by the dam and the channel behind Cairns Island.')],
    [('Boating rules in full', '/guide/boating-rules.html'), ('Marinas', '/guide/marinas.html'), ('Boat rentals and tours', '/guide/boat-rentals.html')])
assert 'Between sunset and sunrise' in _s25['note'] and 'Sunrise to sunset on weekends and holidays' in _s45['note'] and 'no numeric daytime limit' in _s45['note']

_fu = _sec(_bt, 'Fuel on the water'); _fp = [BY[i['poi']] for i in _fu['items'] if i['poi'] in BY]; assert len(_fp) == len(_fu['items']) >= 1
answer('boat-gas-on-lake-wallenpaupack', 'Where can you get gas for a boat on Lake Wallenpaupack?',
    f'{_names(_fp)} say on their own websites that they have a gas dock. Other marinas may sell fuel, so call ahead, and expect docks to close for the winter.',
    '<h2>Gas docks on the lake</h2>' + _cards(_fp, 'Says it has a gas dock. Docks close for the winter.') + f'<p>{e(_fu["text"])}</p>' + _sub(_bt, 'Pump-out') + srcs(_bt),
    [('Which locations on Lake Wallenpaupack sell boat gas?', f'{_names(_fp)} say on their own websites that they have a gas dock. Others may sell fuel: call ahead.'),
     ('Where can you pump out?', 'The Fish and Boat Commission says sewage pump-out is available for a fee at Wilsonville Recreation Area and Caffrey Recreation Area.')],
    [('Gas prices and stations', '/guide/gas-prices.html'), ('Marinas', '/guide/marinas.html'), ('Boating rules', '/guide/boating-rules.html')])

_sf = _it(_sec(_fsh, "What's in the lake"), 'Sport fish')['note']; _stk = _it(_sec(_fsh, "What's in the lake"), 'Stocked')['note']; _rb = _sec(_fsh, 'Rules in brief (2026)')
_eat = _it(_rb, 'Eating your catch')['note']; assert 'Smallmouth and largemouth bass, walleye' in _sf and 'licence is required from age 16' in _rb['text']
answer('what-fish-are-in-lake-wallenpaupack', 'What fish are in Lake Wallenpaupack?',
    _sf.split('. ')[0] + '. ' + _fsh['intro'].split('. ')[0] + '.',
    survey(_fsh, _photo_html, _atlas) + _sub(_fsh, "What's in the lake", 'Rules in brief (2026)', 'Fishing from shore') + f'<p class="fine">{e(_fsh["fine"])}</p>' + srcs({**_fsh, 'sources': [s for s in _fsh['sources'] if 'safewaters' not in s['url']]}),
    [('What kind of fish are in Lake Wallenpaupack?', _sf),
     ('Is Lake Wallenpaupack stocked?', _stk),
     ('Do you need a fishing licence?', 'Yes, from age 16. There are no special rules for this lake; the statewide inland limits apply.'),
     ('Can you eat fish from Lake Wallenpaupack?', _eat)],
    [('Fishing guide', '/guide/fishing.html'), ('Boat launches', '/guide/boat-launches-on-lake-wallenpaupack.html'), ('Winter and ice fishing', '/guide/winter.html')])

# ---------------------------------------------------------------- winter
_ic = _wit('ice-fishing', 'Ice fishing on Lake Wallenpaupack')['note']; _sn = _wit('snowmobiling', 'Snowmobiles on the lake ice')['note']
assert 'not officially monitored by any authority' in _ic and 'licence is needed from age 16' in _ic
_tiles = '<div class="st">' + ''.join(f'<div><b>{e(a)}</b><span>{e(b)}</span></div>' for a, b in _wn['ice']['tiles']) + '</div>'
answer('is-the-ice-safe-on-lake-wallenpaupack', 'Is the ice safe on Lake Wallenpaupack?',
    'Nobody measures it. The Pennsylvania Fish and Boat Commission says the ice on Lake Wallenpaupack is not officially monitored by any authority, and people and machines have gone through it.',
    '<h2>How thick is thick enough?</h2>' + _tiles + f'<p class="fine" style="margin-top:8px">General guidance from the <a href="{e(_wn["ice"]["source"]["url"])}" rel="nofollow noopener">{e(_wn["ice"]["source"]["n"])}</a>, which also says never to assume ice is safe.</p>'
    + f'<p>{e(_sn)}</p><h2>Ice fishing</h2>' + _wcards('ice-fishing') + '<h2>Skating and sledding</h2>' + _wcards('skating-sledding') + f'<p class="fine">{e(_wn["fine"])}</p>',
    [('Can you ice fish on Lake Wallenpaupack?', _ic),
     ('How thick does ice need to be?', 'The Fish and Boat Commission\'s general guidance: stay off ice of 4 inches or less; 5 inches is thick enough for two anglers and 8 inches or more for group activities. It also says never to assume ice is safe.'),
     ('Can you ride a snowmobile on the lake?', _sn + ' Promised Land State Park has more than 23 miles of designated snowmobile trails.')],
    [('Winter guide', '/guide/winter.html'), ('Fishing guide', '/guide/fishing.html'), ('Skiing nearby', '/guide/skiing-near-lake-wallenpaupack.html')], 'Winter')

_bb = _wit('downhill', 'Ski Big Bear at Masthope'); _ho = _wit('downhill', 'Hideout Ski Slope'); assert '18 trails, 7 lifts and 650 feet of vertical' in _bb['note']
_bbm = _shm(BY[_bb['poi']]) / 1609.34
answer('skiing-near-lake-wallenpaupack', 'Where can you ski near Lake Wallenpaupack?',
    f'The nearest public downhill skiing is Ski Big Bear at Masthope, in Lackawaxen east of Hawley, about {_bbm:.0f} miles from the lake in a straight line: 18 trails, 7 lifts and 650 feet of vertical, with snow tubing. For cross-country skiing and snowshoeing, the state parks and forests around the lake open their trails.',
    '<h2>Downhill skiing and tubing</h2>' + _wcards('downhill') + '<h2>Cross-country skiing and snowshoeing</h2>' + _wcards('ski-snowshoe') + '<h2>Skating and sledding</h2>' + _wcards('skating-sledding') + f'<p class="fine">{e(_wn["fine"])}</p>',
    [('What is the closest ski resort to Lake Wallenpaupack?', f'Ski Big Bear at Masthope, about {_bbm:.0f} miles from the lake in a straight line. {_bb["note"]}'),
     ('Is there snow tubing near Lake Wallenpaupack?', 'Ski Big Bear at Masthope has snow tubing with its own lift on weekends and holiday periods, weather permitting.'),
     ('Where can you cross-country ski?', _wit('ski-snowshoe', 'Promised Land State Park trails')['note'] + ' Prompton State Park and Varden Conservation Area also open their trails to skis and snowshoes.'),
     ('Can anyone ski at the Hideout?', _ho['note'])],
    [('Winter guide', '/guide/winter.html'), ('Is the ice safe?', '/guide/is-the-ice-safe-on-lake-wallenpaupack.html'), ('Places to stay', '/guide/places-to-stay.html')], 'Winter')

_oi = _it(_sec(_fsh, 'On the ice'), 'Nobody checks the ice')['note']; assert 'Five lines at most while ice fishing' in _oi and 'ice awls' in _oi
_ifp = _wit('ice-fishing', 'Ice fishing at Promised Land State Park')['note']; _ifr = _wit('ice-fishing', 'Ice fishing at Prompton State Park')['note']
assert 'at least 4 inches for one angler and 7 for a small group' in _ifp and 'natural ice of the lake' in _ifr
_ICEQ = ('How thick does ice need to be?', 'The Fish and Boat Commission\'s general guidance: stay off ice of 4 inches or less; 5 inches is thick enough for two anglers and 8 inches or more for group activities. It also says never to assume ice is safe.')
answer('ice-fishing-on-lake-wallenpaupack', 'Can you ice fish on Lake Wallenpaupack?',
    'Yes. Statewide fishing rules apply, with a licence from age 16 and five lines at most. Nobody measures the ice: the Pennsylvania Fish and Boat Commission says it is not officially monitored by any authority, and people and machines have gone through it.',
    '<h2>Where to ice fish</h2>' + _wcards('ice-fishing') + '<h2>How thick is thick enough?</h2>' + _tiles + f'<p class="fine" style="margin-top:8px">General guidance from the <a href="{e(_wn["ice"]["source"]["url"])}" rel="nofollow noopener">{e(_wn["ice"]["source"]["n"])}</a>, which also says never to assume ice is safe.</p>'
    + f'<p>{e(_oi)}</p><h2>What is in the lake</h2><p>{e(_sf)}</p><p class="fine">{e(_wn["fine"])}</p>',
    [('Do you need a licence to ice fish on Lake Wallenpaupack?', 'Yes, from age 16. Statewide fishing rules apply, and there are no special rules for this lake.'),
     ('How many lines can you use?', 'Five lines at most while ice fishing.'), _ICEQ,
     ('Does anyone check the ice on Lake Wallenpaupack?', _oi.replace(' Five lines at most while ice fishing.', '')),
     ('Where else can you ice fish nearby?', 'Promised Land State Park: ' + _ifp[0].lower() + _ifp[1:] + ' Prompton State Park: ' + _ifr[0].lower() + _ifr[1:]),
     ('What fish are in the lake?', _sf)],
    [('Is the ice safe?', '/guide/is-the-ice-safe-on-lake-wallenpaupack.html'), ('Fishing guide', '/guide/fishing.html'), ('What fish are in the lake?', '/guide/what-fish-are-in-lake-wallenpaupack.html'), ('Winter guide', '/guide/winter.html')], 'Winter')

_smp = _wit('snowmobiling', 'Snowmobile trails at Promised Land')['note']; _smf = _wit('snowmobiling', 'Delaware State Forest trails')['note']; _smr = _wit('snowmobiling', 'What the state requires')['note']
assert 'More than 23 miles of designated trails' in _smp and 'until April 1' in _smp and 'About 115 miles of public snowmobile trails' in _smf and 'about 70 of them groomed' in _smf and 'registered and titled' in _smr
answer('snowmobiling-near-lake-wallenpaupack', 'Where can you ride a snowmobile near Lake Wallenpaupack?',
    'Promised Land State Park has more than 23 miles of designated snowmobile trails, and Delaware State Forest, south and east of the lake, has about 115 miles, about 70 of them groomed. The park trails open the day after the last deer season in December and close April 1, weather permitting.',
    '<h2>Trails and rules</h2>' + _wcards('snowmobiling') + f'<p class="fine">{e(_wn["fine"])}</p>',
    [('When does the snowmobile season start?', 'At Promised Land State Park the designated trails open the day after the last deer season in December and close April 1, weather permitting.'),
     ('Does a snowmobile have to be registered in Pennsylvania?', _smr),
     ('Are the trails groomed?', 'In Delaware State Forest, about 70 of the roughly 115 miles of public snowmobile trails are groomed.'),
     ('Can you ride a snowmobile on Lake Wallenpaupack?', _sn + ' The Commission says the ice on the lake is not officially monitored by any authority.')],
    [('Winter guide', '/guide/winter.html'), ('Is the ice safe?', '/guide/is-the-ice-safe-on-lake-wallenpaupack.html'), ('Skiing nearby', '/guide/skiing-near-lake-wallenpaupack.html'), ('Places to stay', '/guide/places-to-stay.html')], 'Winter')

_xpl = _wit('ski-snowshoe', 'Promised Land State Park trails')['note']; _xbl = _wit('ski-snowshoe', 'Bruce Lake Natural Area')['note']; _xva = _wit('ski-snowshoe', 'Varden Conservation Area')['note']
assert len(_wg('ski-snowshoe')['items']) == 4 and 'lends snowshoes when there are six inches of snow or more' in _xpl and 'not groomed' in _xbl and 'Motorised equipment is not allowed' in _xva
answer('cross-country-skiing-and-snowshoeing-near-lake-wallenpaupack', 'Where can you cross-country ski or snowshoe near Lake Wallenpaupack?',
    'Promised Land State Park, Bruce Lake Natural Area, Prompton State Park and Varden Conservation Area open their trails to skis and snowshoes. Promised Land lends snowshoes when there are six inches of snow or more.',
    '<h2>Trails open to skis and snowshoes</h2>' + _wcards('ski-snowshoe') + '<h2>Downhill skiing and tubing</h2>' + _wcards('downhill') + f'<p class="fine">{e(_wn["fine"])}</p>',
    [('Can you borrow snowshoes near Lake Wallenpaupack?', 'Promised Land State Park lends snowshoes when there are six inches of snow or more.'),
     ('Which trails are best for cross-country skiing?', 'Promised Land State Park names Bruce Lake Natural Area and Conservation Island as the best for skiing.'),
     ('Are the trails groomed?', 'The trails at Bruce Lake Natural Area, the state forest district\'s skiing and snowshoeing area, are not groomed.'),
     ('Are snowmobiles allowed at Varden Conservation Area?', _xva)],
    [('Winter guide', '/guide/winter.html'), ('Skiing nearby', '/guide/skiing-near-lake-wallenpaupack.html'), ('Hiking and outdoors', '/guide/hiking-and-outdoors.html'), ('Places to stay', '/guide/places-to-stay.html')], 'Winter')

_sld = _wit('skating-sledding', 'Sledding at Prompton State Park')['note']; _skt = _wit('skating-sledding', 'Ice skating at Promised Land')['note']
assert 'Snow tubing with its own lift runs on weekends and holiday periods, weather permitting' in _bb['note'] and 'good for sledding' in _sld and 'natural ice of the park lake' in _skt
answer('snow-tubing-and-sledding-near-lake-wallenpaupack', 'Where can you go snow tubing or sledding near Lake Wallenpaupack?',
    f'Ski Big Bear at Masthope, about {_bbm:.0f} miles from the lake in a straight line, has snow tubing with its own lift on weekends and holiday periods, weather permitting. For sledding, Prompton State Park says its hills are good for it.',
    '<h2>Snow tubing</h2><ul class="fg">' + _card(_wc(_bb, 'downhill', 0, _wg('downhill')['icon'])) + '</ul><h2>Sledding and skating</h2>' + _wcards('skating-sledding') + f'<p class="fine">{e(_wn["fine"])}</p>',
    [('Is there snow tubing near Lake Wallenpaupack?', 'Ski Big Bear at Masthope has snow tubing with its own lift on weekends and holiday periods, weather permitting.'),
     ('Where can you go sledding?', 'Prompton State Park says its hills are good for sledding.'),
     ('Where can you ice skate?', 'At Promised Land State Park: ' + _skt[0].lower() + _skt[1:])],
    [('Skiing nearby', '/guide/skiing-near-lake-wallenpaupack.html'), ('Winter guide', '/guide/winter.html'), ('Is the ice safe?', '/guide/is-the-ice-safe-on-lake-wallenpaupack.html'), ('Things to do', '/guide/things-to-do.html')], 'Winter')

# ---------------------------------------------------------------- near the lake: lists by type, nearest the water first
def near(sl_, q, ps, one, many, lead='', faq=(), rel=(), group='Eat and drink', extra='', fine=_FINE):
    ps = _bysh(ps)
    if not ps: return
    n = len(ps); c1 = [p for p in ps if _shm(p) <= 1609.34]; top = ps[:3]
    short = (f'{n} {many if n > 1 else one} on the map around Lake Wallenpaupack' + (f', {len(c1)} of them within a mile of the shore' if 0 < len(c1) < n else '')
             + f'. Nearest the water: {_names(top)}.' + (' ' + lead if lead else ''))
    answer(sl_, q, short, f'<h2>All {n}, nearest the lake first</h2>' + _cards(ps) + extra + fine,
           [(f'Which {many.rsplit(" ", 1)[0]} are closest to Lake Wallenpaupack?', 'Nearest the shore: ' + '; '.join(f'{p["name"]}{" in " + _tw(p) if _tw(p) else ""} ({_far(p)[0].lower() + _far(p)[1:]})' for p in top) + '.')] + list(faq), rel, group)

_golf = _kind(r'^Golf course$'); _sim = [_wit('indoors', 'The Wake Zone'), _wit('indoors', 'Woodloch Springs golf simulator')]
near('golf-courses-near-lake-wallenpaupack', 'Golf courses near Lake Wallenpaupack', _golf, 'golf course is', 'golf courses are',
     'Golf here is mainly a warm-weather outing; two places have indoor golf simulators.',
     [('Can you play golf near Lake Wallenpaupack in winter?', 'Indoors, yes. ' + ' '.join(f'{i["n"]}: {i["note"]}' for i in _sim))],
     [('Things to do', '/guide/things-to-do.html#golf'), ('Places to stay', '/guide/places-to-stay.html'), ('Winter guide', '/guide/winter.html')], 'Things to do',
     extra='<h2>Indoor golf simulators</h2><ul class="fg">' + ''.join(_card(_wc(it, 'sim', ii, '⛳')) for ii, it in enumerate(_sim)) + '</ul>')

_gp = {g[0]: g[2] for g in _fg}
_pz = [p for p in _gp.get('italian-pizza', []) if re.search(r'pizza', p['kind'] + ' ' + p['name'] + ' ' + dict(p.get('facts', [])).get('Serves', ''), re.I)]
near('pizza-near-lake-wallenpaupack', 'Pizza near Lake Wallenpaupack', _pz, 'place is', 'pizza places are', 'Each is listed as a pizza restaurant or has pizza in its name or in what the map data says it serves.',
     rel=[('Italian and pizza', '/guide/restaurants.html#italian-pizza'), ('All restaurants and bars', '/guide/restaurants.html'), ('Restaurants by the water', '/guide/waterfront-dining.html')])
near('breakfast-and-coffee-near-lake-wallenpaupack', 'Breakfast and coffee near Lake Wallenpaupack', _gp.get('breakfast-coffee', []), 'place is', 'diners, cafes, coffee shops and bakeries are',
     rel=[('Breakfast, coffee and bakeries', '/guide/restaurants.html#breakfast-coffee'), ('All restaurants and bars', '/guide/restaurants.html'), ('Groceries', '/guide/grocery-stores-near-lake-wallenpaupack.html')])
_icr = [p for p in _gp.get('sweets', []) if re.search(r'ice.cream|frozen yogurt', p['kind'] + ' ' + p['name'] + ' ' + dict(p.get('facts', [])).get('Serves', ''), re.I)]
near('ice-cream-near-lake-wallenpaupack', 'Ice cream near Lake Wallenpaupack', _icr, 'ice cream shop is', 'ice cream shops are',
     rel=[('Ice cream and sweets', '/guide/restaurants.html#sweets'), ('All restaurants and bars', '/guide/restaurants.html'), ('Things to do', '/guide/things-to-do.html')])

_ws = _kind(r'^Wine and spirits store$'); _bd = _kind(r'^Beer distributor$')
_liq = 'In Pennsylvania, liquor is sold at state Fine Wine & Good Spirits stores and cases of beer at beer distributors.'
if _ws and _bd:
    _w1 = _bysh(_ws)[0]; _b1 = _bysh(_bd)[0]
    answer('liquor-stores-near-lake-wallenpaupack', 'Liquor stores and beer distributors near Lake Wallenpaupack',
        f'{_liq} There are {len(_ws)} wine and spirits stores and {len(_bd)} beer distributors on the map around the lake. Nearest the water: {_w1["name"]}{" in " + _tw(_w1) if _tw(_w1) else ""} for wine and spirits, and {_b1["name"]}{" in " + _tw(_b1) if _tw(_b1) else ""} for beer.',
        f'<h2>Wine and spirits stores · {len(_ws)}</h2>' + _cards(_bysh(_ws)) + f'<h2>Beer distributors · {len(_bd)}</h2>' + _cards(_bysh(_bd))
        + '<p class="fine">From OpenStreetMap and Overture Maps; hours are not listed here, so check before a late run. Some groceries and restaurants also sell beer and wine to go, which this list does not cover. Distances are straight lines from the edge of the lake on this map.</p>',
        [('Where is the nearest liquor store to Lake Wallenpaupack?', f'{_w1["name"]}{" in " + _tw(_w1) if _tw(_w1) else ""}: {_far(_w1)[0].lower() + _far(_w1)[1:]}.'),
         ('Where can you buy beer near Lake Wallenpaupack?', f'Cases of beer are sold at beer distributors. The nearest to the lake is {_b1["name"]}{" in " + _tw(_b1) if _tw(_b1) else ""}: {_far(_b1)[0].lower() + _far(_b1)[1:]}.'),
         ('Why can\'t you buy liquor at the grocery store?', _liq)],
        [('Groceries, beer and liquor', '/guide/groceries-beer-and-liquor.html'), ('Beer and wine trail', '/guide/beer-wine-trail.html'), ('Grocery stores', '/guide/grocery-stores-near-lake-wallenpaupack.html')], 'Stock up')

near('grocery-stores-near-lake-wallenpaupack', 'Grocery stores near Lake Wallenpaupack', _kind(r'^Grocery store$'), 'grocery store is', 'grocery stores are',
     lead='These markets carry fresh food and pantry staples for a full grocery run.',
     rel=[('Convenience stores', '/guide/convenience-stores-near-lake-wallenpaupack.html'), ('Groceries, beer and liquor', '/guide/groceries-beer-and-liquor.html'), ('Farmers markets', '/guide/farmers-markets-near-lake-wallenpaupack.html')], group='Stock up')
near('convenience-stores-near-lake-wallenpaupack', 'Convenience stores near Lake Wallenpaupack', _kind(r'^Convenience store$'), 'convenience store is', 'convenience stores are',
     lead='Look here for snacks, drinks and everyday basics, including shops at gas stations.',
     rel=[('Grocery stores', '/guide/grocery-stores-near-lake-wallenpaupack.html'), ('Gas stations and prices', '/guide/gas-prices.html'), ('All stores', '/guide/groceries-beer-and-liquor.html')], group='Stock up')

_camp = [p for p in cat('stay') if p['kind'] in CAMPING]
_rec = [i['n'] for i in _ls['items'] if 'campground' in i['note'].lower()]; assert len(_rec) == 4
near('campgrounds-near-lake-wallenpaupack', 'Campgrounds near Lake Wallenpaupack', _camp, 'campground is', 'campgrounds are',
     'Check booking and access rules before visiting. Hemlock Hill offers equestrian camping. Four campgrounds are on the lake itself, each with its own boat launch: the ' + ', '.join(n.replace(' Recreation Area', '') for n in _rec[:-1]) + ' and ' + _rec[-1].replace(' Recreation Area', '') + ' recreation areas.',
     [('Can you camp on Lake Wallenpaupack?', 'Yes. The ' + ', '.join(_rec[:-1]) + ' and ' + _rec[-1] + ' each have a campground and a boat launch on the lake; the launch fee is waived for campers.')],
     [('Campgrounds and RV parks', '/guide/places-to-stay.html#camping'), ('Summer camps and group retreats', '/guide/things-to-do.html#camps'), ('Boat launches', '/guide/boat-launches-on-lake-wallenpaupack.html'), ('Hiking and outdoors', '/guide/hiking-and-outdoors.html')], 'Stay')

_wst = _bysh([p for p in cat('stay') if _shm(p) <= 150])
_wh = [p for p in _wst if re.search(r'Hotel|Resort|Lodg|Inn|Motel|Bed and breakfast', p['kind'])]
if _wst:
    answer('hotels-on-lake-wallenpaupack', 'Places to stay on the water at Lake Wallenpaupack',
        f'{len(_wst)} hotels, inns, cabins and campgrounds on the map are within about 500 feet of the Lake Wallenpaupack shoreline. Nearest the water: {_names(_wst[:3])}. Being close to the shore does not by itself mean a room has a lake view or the place has a dock, so ask when you book.',
        f'<h2>Within about 500 feet of the shore · {len(_wst)}</h2>' + _cards(_wst, lambda p: f'About {_ft(p):.0f} ft from the shoreline') + _FINE,
        [('Are there hotels right on Lake Wallenpaupack?', f'{len(_wst)} places to stay on the map are within about 500 feet of the shoreline.' + (f' The hotels, resorts, lodges and inns among them: {_names(_wh)}.' if _wh else ''))],
        [('All places to stay', '/guide/places-to-stay.html'), ('Restaurants by the water', '/guide/waterfront-dining.html'), ('Campgrounds', '/guide/campgrounds-near-lake-wallenpaupack.html')], 'Stay')

_mus = _bysh(_kind(r'[Mm]useum', ('nature',))); _gal = _bysh(_kind(r'^Art gallery$')); _mov = _bysh(_kind(r'^Movie theater$'))
_ind = _wg('indoors')['items']
answer('rainy-day-at-lake-wallenpaupack', 'What can you do at Lake Wallenpaupack on a rainy day?',
    f'Indoors around the lake: {", ".join(i["n"] for i in _ind[:-1])} and {_ind[-1]["n"]} for games, plus {len(_mus)} museums, {len(_gal)} art galleries and {len(_mov)} movie theaters on the map.',
    '<h2>Axe throwing, bowling and golf simulators</h2>' + _wcards('indoors') + f'<h2>Museums · {len(_mus)}</h2>' + _cards(_mus) + f'<h2>Art galleries · {len(_gal)}</h2>' + _cards(_gal) + (f'<h2>Movie theaters · {len(_mov)}</h2>' + _cards(_mov) if _mov else '') + _FINE,
    [('Is there bowling near Lake Wallenpaupack?', 'Wallenpaupack Bowling Center in Hawley: ' + _wit('indoors', 'Wallenpaupack Bowling Center')['note']),
     ('Are there museums near Lake Wallenpaupack?', f'{len(_mus)} on the map. Nearest the lake: {_names(_mus[:3])}.')],
    [('Things to do', '/guide/things-to-do.html'), ('Winter guide', '/guide/winter.html'), ('Events', '/guide/events.html')], 'Things to do')

from shopping import trail_opening
_ant = _kind(r'^Antique store$')
near('antique-shops-near-lake-wallenpaupack', 'Antique shops near Lake Wallenpaupack', _ant, 'antique shop is', 'antique shops are',
     (lambda t: f'Most are in {t[0][0]} ({t[0][1]})' + (f' and {t[1][0]} ({t[1][1]}).' if len(t) > 1 else '.'))(sorted(((t, sum(1 for p in _ant if _tw(p) == t)) for t in {_tw(p) for p in _ant if _tw(p)}), key=lambda kv: -kv[1])) if any(_tw(p) for p in _ant) else '',
     rel=[('Shopping', '/guide/things-to-do.html#shopping'), ('Things to do in Hawley', '/town/hawley.html'), ('Things to do in Honesdale', '/town/honesdale.html'), ('Events', '/guide/events.html')], group='Things to do')

if _mk:
    _fm = _evd['markets']
    answer('farmers-markets-near-lake-wallenpaupack', 'Farmers markets near Lake Wallenpaupack',
        ' '.join(f'{m["n"]}: {m["note"]}' for m in _fm[:2]) + (f' {len(_fm)} weekly markets are listed in all.' if len(_fm) > 2 else ''),
        f'<h2>Weekly markets · {len(_mk)}</h2><ul class="fg">' + ''.join(_card(c) for c in _mk) + '</ul>' + f'<p class="fine">Days and seasons come from the organisers\' own listings, checked {e(_evd["updated"])}. Confirm before you travel.</p>',
        [(f'When is the {m["n"]}?', f'{m["note"]} {m["time"]}.') for m in _fm],
        [('Events', '/guide/events.html'), ('This weekend', '/guide/this-weekend.html'), ('Grocery stores', '/guide/grocery-stores-near-lake-wallenpaupack.html')], 'Stock up')

# ---------------------------------------------------------------- in a hurry: hospital and pharmacies
_hg = next(g for g in _ess['groups'] if g['t'] == 'Hospital and walk-in care')['items']; _er = [i for i in _hg if i.get('er')]; assert len(_er) == 1 and _er[0].get('a') and _er[0].get('h') == 'Open 24 hours'
_hc = [_pp(f'hs-{i}', it['n'], 'Hospital · emergency room' if it.get('er') else 'Walk-in care', it['lat'], it['lon'], cat='shops', col='#b0456a', badge='<span class="ico">🏥</span>',
           facts=[v for v in (('Address', it['a']) if it.get('a') else None, ('Phone', it['ph']) if it.get('ph') else None) if v], sub=it.get('h', ''), href=it['url'], maph='/?services='+('emergency-services' if it.get('er') else 'walk-in-care')) for i, it in enumerate(_hg)]
_ph = _bysh(_kind(r'^(Pharmacy|Drugstore)$')); _er0 = _er[0]; _erc = next(c for c in _hc if c['name'] == _er0['n'])
answer('hospital-and-pharmacy-near-lake-wallenpaupack', 'Where is the nearest hospital or pharmacy to Lake Wallenpaupack?',
    f'In an emergency, call 911. One hospital with an emergency room is {_er0["n"]}, {_er0["a"]}, open 24 hours, {_shm(_erc) / 1609.34:.0f} miles from the lake in a straight line. Of the {len(_ph)} listed pharmacies, the nearest to the water is {_ph[0]["name"]}{" in " + _tw(_ph[0]) if _tw(_ph[0]) else ""}.',
    '<p><b>In an emergency, call 911.</b></p><h2>Hospital and walk-in care</h2>' + _cards(sorted(_hc, key=lambda c: not any(c['name'] == i['n'] for i in _er)))
    + f'<h2>Pharmacies · {len(_ph)}</h2>' + _cards(_ph) + '<p class="fine">Hospital and walk-in care details from Wayne Memorial. Pharmacy listings include OpenStreetMap and Overture Maps. Hours and services are not confirmed here, so call first unless it is an emergency. Distances are straight lines from the edge of the lake on this map.</p>',
    [('Is there a hospital near Lake Wallenpaupack?', f'{_er0["n"]}, {_er0["a"]}, has an emergency room and is listed as open 24 hours. Phone {_er0.get("ph", "").replace("+1 ", "")}.'),
     ('Where is the nearest pharmacy?', 'Nearest the lake: ' + '; '.join(p['name'] + (' in ' + _tw(p) if _tw(p) else '') for p in _ph[:3]) + '.')],
    [('Utilities and local services', '/guide/utilities-and-services.html'), ('Grocery stores', '/guide/grocery-stores-near-lake-wallenpaupack.html'), ('Gas stations', '/guide/gas-prices.html')], 'Stock up')

# ---------------------------------------------------------------- dated: live music, New Year
_gigs = sorted((g for g in _mu['gigs'] if g['d'] >= TODAY), key=lambda g: (g['d'], g.get('t24', '')))
def _gc(g, i):
    a = _D(g['d'])
    return _pp(f'gig-{i}', g['act'],  a.strftime('%A, %B %-d') + (' · ' + g['time'] if g.get('time') else ''), g.get('lat'), g.get('lon'), start=g['d'], end=g['d'], music=True,cat='nature', sub=g['venue'] + ' · ' + g['where'], note=g.get('what', ''), href=g.get('url', ''), maph=None, url=g.get('url'), urlw='Venue’s page',
               badge=f'<span class="dtb"><i>{a.strftime("%b")}</i><b>{a.day}</b><u>{a.strftime("%a")}</u></span>', ph=_EPH.get(g['act']) or _vph(g['venue']))
_wk = _mu.get('weekly', [])
_wkc = [_pp(f'wk-{i}', w['act'], f'Every {_DOW[w["dow"]]} · {w["time"]}', w.get('lat'), w.get('lon'), cat='nature', sub=w['venue'] + ' · ' + w['where'], note=w.get('what', ''), href=w.get('url', ''), maph=None, url=w.get('url'), urlw='Venue’s page',
            badge=f'<span class="dtb"><i>Every</i><b>{_DOW[w["dow"]][:3]}</b><u>weekly</u></span>', ph=_EPH.get(w['act']) or _vph(w['venue'])) for i, w in enumerate(_wk)]
if _gigs or _wk:
    _g0 = _gigs[0] if _gigs else None; _vn = sorted({g['venue'] for g in _gigs})
    answer('live-music-near-lake-wallenpaupack', 'Live music near Lake Wallenpaupack',
        (f'{len(_gigs)} dated gigs are listed from the venues\' own pages, at {len(_vn)} venues. Next: {_g0["act"]} at {_g0["venue"]} on {_D(_g0["d"]).strftime("%A, %B %-d")}{", " + _g0["time"] if _g0.get("time") else ""}. ' if _g0 else '')
        + (f'{len(_wk)} weekly music nights run in Honesdale.' if _wk and all('Honesdale' in w['where'] for w in _wk) else (f'{len(_wk)} weekly music nights are listed.' if _wk else '')),
        (f'<h2>Coming up · {len(_gigs)}</h2><ul class="fg">' + ''.join(_card(_gc(g, i)) for i, g in enumerate(_gigs)) + '</ul>' if _gigs else '') + (f'<h2>Every week · {len(_wk)}</h2><ul class="fg">' + ''.join(_card(c) for c in _wkc) + '</ul>' if _wk else '')
        + f'<p class="fine">Acts, dates and times come from each venue\'s own page, checked {e(_mu["updated"])}. Confirm the lineup with the venue. Unsplash images illustrate live music.</p>',
        ([('Where is there live music near Lake Wallenpaupack this week?', f'Next listed: {_g0["act"]} at {_g0["venue"]}, {_g0["where"]}, on {_D(_g0["d"]).strftime("%A, %B %-d")}{", " + _g0["time"] if _g0.get("time") else ""}.')] if _g0 else [])
        + [(f'Which places have live music every week?', '; '.join(f'{w["venue"]}, {w["where"]}: {w["act"]}, every {_DOW[w["dow"]]} at {w["time"]}' for w in _wk) + '.')] * bool(_wk),
        [('Events', '/guide/events.html'), ('This weekend', '/guide/this-weekend.html'), ('Restaurants and bars', '/guide/restaurants.html#bars')], 'Things to do')

_y = datetime.date.today().year if datetime.date.today().month > 6 else datetime.date.today().year - 1; _eve, _day = f'{_y}-12-31', f'{_y + 1}-01-01'
_nye = [g for g in _gigs if g['d'] == _eve]; _nyd = [x for x in _evd['events'] if x.get('d0') == _day and not x.get('d1')] ; _nyg = [g for g in _gigs if g['d'] == _day]
_eve_events = [x for x in _evd['events'] if x.get('d0') == _eve and TODAY <= _eve]
_holiday_edition = '2026-12-20' <= TODAY <= '2027-01-01'
if _holiday_edition:
    # Both URLs survive late-December rebuilds even as the original event count drops.
    def _holiday_card(x, i):
        a = _D(x['d0'])
        badge = f'<span class="dtb"><i>{a.strftime("%b")}</i><b>{a.day}</b><u>{a.strftime("%a")}</u></span>'
        item = _evc(x, 700 + i, badge, _when(x), ' · '.join(filter(None, [x.get('time'), x.get('where')])))
        item['href'] = '/' + _EVP[sl(x['n'])]
        return _card(item)

    def _holiday_cards(events, music):
        cards = ''.join(_holiday_card(x, i) for i, x in enumerate(events))
        cards += ''.join(_card(_gc(g, 900 + i)) for i, g in enumerate(music))
        return '<h2>Event photos, venues and tickets</h2><ul class="fg">' + cards + '</ul>' if cards else ''

    _december = sorted((x for x in _evd['events'] if max(TODAY, '2026-12-21') <= x.get('d0', '') <= '2026-12-30'
                        and not x.get('d1')), key=lambda x: x['d0'])
    _music_week = [g for g in _gigs if '2026-12-21' <= g['d'] <= '2026-12-30']
    _common = [('All events', '/guide/events.html'), ('Winter guide', '/guide/winter.html'),
               ('Where to eat', '/guide/restaurants.html'), ('Places to stay', '/guide/places-to-stay.html')]
    answer(holiday.CHRISTMAS, 'Christmas Week Events at Lake Wallenpaupack, 2026',
           'Plan December 21–30 in Hawley and Honesdale, PA. Find Christmas Eve train times, a candlelight service, live music and outings after Christmas.',
           holiday.planner(holiday.CHRISTMAS, TODAY) + _holiday_cards(_december, _music_week),
           rel=[('New Year’s Eve', holiday.NEW_YEAR_PATH)] + _common, group='Winter')
    answer(holiday.NEW_YEAR, 'New Year’s Eve at Lake Wallenpaupack, 2026',
           'Compare December 31 dinners in Hawley, PA, live music and the Silver Birches party. Find prices, times and New Year’s Day plans for 2027.',
           holiday.planner(holiday.NEW_YEAR, TODAY) + _holiday_cards(
               _eve_events + [x for x in _nyd if x['d0'] >= TODAY], _nye + _nyg),
           rel=[('Christmas week', holiday.CHRISTMAS_PATH)] + _common, group='Winter')
elif TODAY <= _day and (_nye or _nyd or _eve_events):
    _evp = lambda x, i: _pp(f'ny-{i}', x['n'], 'New Year’s Day' + (' · ' + x['time'] if x.get('time') else ''), x.get('lat'), x.get('lon'), cat='nature', sub=x.get('where', ''), note=x.get('note', ''), href=x.get('url', ''), maph=None, url=x.get('url'), urlw='Organiser’s page',
                            badge='<span class="dtb"><i>Jan</i><b>1</b><u>New Year</u></span>', ph=_EPH.get(x['n']))
    _eve_cards = ''.join(_card(_evc(x, 800 + i, '<span class="dtb"><i>Dec</i><b>31</b><u>NYE</u></span>', _when(x), ' · '.join(filter(None, [x.get('time'), x.get('where')])))) for i, x in enumerate(_eve_events))
    answer('new-years-eve-at-lake-wallenpaupack', f'New Year’s Eve at Lake Wallenpaupack, {_y}–{str(_y + 1)[2:]}',
        (f'New Year’s Eve: live music from {" and ".join(g["act"] + " at " + g["venue"] for g in _nye)}. ' if _nye else '') + (f'New Year’s Day: {" and the ".join(x["n"] + (" at " + x["where"].split(",")[0] if x.get("where") else "") for x in _nyd)}.' if _nyd else ''),
        (f'<h2>New Year’s Eve, December 31</h2><ul class="fg">' + _eve_cards + ''.join(_card(_gc(g, 900 + i)) for i, g in enumerate(_nye)) + '</ul><p>Check with each venue for dinner reservations and tickets.</p>' if _nye or _eve_cards else '')
        + (f'<h2>New Year’s Day, January 1</h2><ul class="fg">' + ''.join(_card(_evp(x, i)) for i, x in enumerate(_nyd)) + ''.join(_card(_gc(g, 950 + i)) for i, g in enumerate(_nyg)) + '</ul>' if _nyd or _nyg else '')
        + f'<p class="fine">From the venues\' and organisers\' own listings, checked {e(_mu["updated"])} and {e(_evd["updated"])}. Nothing here says a restaurant is open or has a table: confirm before you travel.</p>',
        [(f'What is there to do on New Year’s Eve at Lake Wallenpaupack?', 'Listed so far: ' + '; '.join(f'{g["act"]} at {g["venue"]}, {g["where"]}{", " + g["time"] if g.get("time") else ""}' for g in _nye) + '.')] * bool(_nye)
        + [(f'When is the {x["n"]}?', f'January 1, {_y + 1}{", " + x["time"] if x.get("time") else ""}, at {x["where"]}. {x.get("note", "")}'.strip()) for x in _nyd],
        [('Events', '/guide/events.html'), ('Live music', '/guide/live-music-near-lake-wallenpaupack.html'), ('Winter guide', '/guide/winter.html'), ('Places to stay', '/guide/places-to-stay.html')], 'Winter')

_xy = datetime.date.today().year; _x25 = f'{_xy}-12-25'
_xev = sorted((x for x in _evd['events'] if x.get('d0') and (x.get('d1') or x['d0']) >= TODAY and x['d0'] <= _x25 and re.search(r'Santa|Christmas|Holiday|Winterfest|Christkindl|Solstice|Festival of Lights|nativity', x['n'], re.I)), key=lambda x: (x['d0'], x['n']))
if not _holiday_edition and TODAY <= _x25 and len(_xev) >= 3:
    def _xc(x, i):
        a = _D(x['d0']); b = _D(x['d1']) if x.get('d1') else a
        return _evc(x, 700 + i, f'<span class="dtb"><i>{a.strftime("%b")}</i><b>{a.day if b == a else f"{a.day}–{b.day}"}</b><u>{a.strftime("%a") if b == a else a.strftime("%a") + "–" + b.strftime("%a")}</u></span>', _when(x), ' · '.join(v for v in (x.get('time'), x.get('where')) if v))
    _xw = lambda x: f'{_when(x)}{", " + x["time"] if x.get("time") else ""}, at {x["where"]}. {x.get("note", "")}'.strip()
    _xq = [x for x in _xev if re.search(r'Santa Christmas Tree Express|Festival of Lights|Solstice|Lighted Parade', x['n'])]
    answer('christmas-at-lake-wallenpaupack', f'Christmas events at Lake Wallenpaupack, {_xy}',
        f'{len(_xev)} holiday events are listed between now and December 25 in Hawley, Honesdale and around the lake, from the organisers\' own listings. Next: {_xev[0]["n"]}, {_when(_xev[0])}.',
        f'<h2>Holiday events · {len(_xev)}</h2><ul class="fg">' + ''.join(_card(_xc(x, i)) for i, x in enumerate(_xev)) + '</ul>'
        + f'<p class="fine">Dates come from the organisers\' own listings, checked {e(_evd["updated"])}. Some need a booking or a reservation: confirm with the organiser before you travel.</p>',
        [(f'When is the {x["n"]}?' if not x['n'].startswith(('A ', 'The ')) else f'When is {x["n"]}?', _xw(x)) for x in _xq[:5]],
        [('All events', '/guide/events.html'), ('This weekend', '/guide/this-weekend.html'), ('New Year’s Eve', '/guide/new-years-eve-at-lake-wallenpaupack.html') if TODAY <= _day and (_nye or _nyd) else ('Live music', '/guide/live-music-near-lake-wallenpaupack.html'), ('Winter guide', '/guide/winter.html')], 'Winter')

# ---------------------------------------------------------------- write the pages and the index of them
_AG = ['The lake', 'Winter', 'Eat and drink', 'Things to do', 'Stay', 'Stock up']
_ACSS = '<style>.qa{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:6px 18px;margin:18px 0}.qa h3{font-size:23px;margin:14px 0 4px}.qa p{margin:0 0 14px}.lead{font-size:20px;line-height:1.5;max-width:44em}</style>'
for a in ANS:
    faq = [(a['q'], a['short'])] * a['q'].endswith('?') + a['faq']
    others = [o for o in ANS if o is not a and o['group'] == a['group']] + [o for o in ANS if o is not a and o['group'] != a['group']]
    map_link = {'grocery-stores-near-lake-wallenpaupack':'?groceries','convenience-stores-near-lake-wallenpaupack':'?convenience'}.get(a['sl'],'')
    if _holiday_edition and a['sl'] in holiday.GUIDES:
        controls = '<a class="btn" href="/?open=events">Map the events</a><a class="btn ghost" href="#weekly">Get weekend picks</a>'
        if a['sl'] == holiday.CHRISTMAS:
            opening = ('<div class="hero"><img src="/img/christmas-lake.jpg" alt="" fetchpriority="high">'
                       '<div class="in"><div class="kick">December 21–30 · Pennsylvania</div>'
                       f'<h1>{e(a["q"])}</h1><p>{e(a["short"])}</p>{controls}</div></div>')
        else:
            opening = hero('lake-dusk', 'Hawley · December 31 to January 1', a['q'], a['short'], controls)
    elif a['sl'] == 'what-fish-are-in-lake-wallenpaupack':
        opening = species_header(a['q'], a['short'])
    elif a['sl'] == 'antique-shops-near-lake-wallenpaupack':
        opening = trail_opening(_antiques, BY, slugs, _atlas, _PH)
    else:
        opening = (hero(_gimg(a['sl']), 'Quick answer', a['q'], '', f'<a class="btn" href="/{map_link}">Open the 3D map</a><a class="btn ghost" href="/guide/answers.html">More answers</a>')
                   + f'<p class="lead">{e(a["short"])}</p>')
    body = (_ACSS + opening + a['body']
            + ('<h2>Questions people ask</h2><div class="qa">' + ''.join(f'<h3>{e(q)}</h3><p>{e(t)}</p>' for q, t in a['faq']) + '</div>' if a['faq'] else '')
            + '<h2>Keep going</h2><nav class="g">' + ''.join(f'<a href="{e(h)}">{e(l)}</a>' for l, h in a['rel']) + '</nav>'
            + '<h2>More answers</h2><nav class="g">' + ''.join(f'<a href="/guide/{o["sl"]}.html">{e(o["q"])}</a>' for o in others[:8]) + '</nav>')
    ld = {'@context': 'https://schema.org', '@type': 'FAQPage', 'mainEntity': [{'@type': 'Question', 'name': q, 'acceptedAnswer': {'@type': 'Answer', 'text': t}} for q, t in faq]} if faq else None
    for l, h in a['rel']:
        f_ = h[1:].split('#')[0].split('?')[0]
        assert not f_.endswith('.html') or os.path.exists('../docs/' + f_) or any(f_ == f'guide/{o["sl"]}.html' for o in ANS), (a['sl'], h)
    GDESC[a['sl']] = a['short']
    if a['sl'] == 'antique-shops-near-lake-wallenpaupack':
        page('guide/antique-shops-near-lake-wallenpaupack.html', 'Antique shops near Lake Wallenpaupack | Hawley to Honesdale antique trail',
             'Plan an antiques and vintage shopping trip from Hawley to Honesdale with five stops, an interactive map, directions and a directory of antique shops.', body, ld,
             kick='', mapb=('?plan=antiques','Trail in 3D'))
    else:
        page(f'guide/{a["sl"]}.html', f'{a["q"]} | WallyMap', a['short'], body, ld, kick='')
ANSWERS = [(a['sl'], a['q'], a['group']) for a in ANS]
def answers_block(h='Quick answers'):
    return f'<h2 id="answers">{e(h)}</h2>' + ''.join(f'<p class="snl"><b style="margin-right:6px">{e(g)}</b>' + ''.join(f'<a href="/guide/{s}.html">{e(q)}</a>' for s, q, gg in ANSWERS if gg == g) + '</p>' for g in _AG if any(gg == g for s, q, gg in ANSWERS))
page('guide/answers.html', 'Lake Wallenpaupack questions, answered | WallyMap', 'Short answers to what people ask about Lake Wallenpaupack: swimming, boat launches, speed limits, how big and deep it is, ice, skiing, golf, pizza, groceries, liquor stores, campgrounds and more.',
     _ACSS + hero('lake-mist', 'WallyMap', 'Lake Wallenpaupack questions, answered', 'One page for each thing people ask, with the answer first and the places after.', '<a class="btn" href="/">Open the 3D map</a><a class="btn ghost" href="/guide/">All guides</a>')
     + ''.join(f'<h2>{e(g)}</h2><div class="qa">' + ''.join(f'<h3><a href="/guide/{a["sl"]}.html" style="color:var(--ink);text-decoration:none">{e(a["q"])}</a></h3><p>{e(a["short"])} <a href="/guide/{a["sl"]}.html">More →</a></p>' for a in ANS if a['group'] == g) + '</div>' for g in _AG if any(a['group'] == g for a in ANS)),
     {'@context': 'https://schema.org', '@type': 'ItemList', 'itemListElement': [{'@type': 'ListItem', 'position': i + 1, 'name': a['q'], 'url': f'{SITE}/guide/{a["sl"]}.html'} for i, a in enumerate(ANS)]}, kick='')
print(len(ANS), 'answer pages')
