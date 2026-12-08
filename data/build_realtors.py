"""Real estate agents and offices -> ../docs/realtors.json. A free, plain list for the real estate page, taken from Overture Maps
places inside the map area (the same source as the services directory). Nothing is checked or recommended; paid agent spots
(agents.json) are shown above it and marked Sponsored. Hand corrections below: entries that are not agents, and the same agent
or office listed twice under different names."""
import json, re, datetime
A = json.load(open('area.json'))
DROP = {  # not an agent or brokerage
 'The Pocono Rental Vacation Home', 'The Hideout', 'Poconos Rental - Lake Wallenpaupack', 'Statewide Abstract Company', "Dawn's Tag and Title", 'Pike-Wayne Association of Realtors', 'Pocono Ranchettes', 'Ashley Gager Learning Center',
 # a second listing of an agent or office already here
 'The Hideout Specialist', 'The Hideout in Lake Ariel Pa', 'Debbie Friese Broker Associate', 'Kevin Sives, Jr. - Associate Broker at Keller Williams | Lake Wallenpaupack Real Estate',
 '1ST CLASS REALTY', 'Lake Wallenpaupack Real Estate W/karen Rice', 'Jim Hoot with Remax of lake wallenpaupack', 'PMLR - Pike / Wayne', 'C21 Country Lake Homes, Hawley'}
RENAME = {'Lake Wallenpaupack Lakeville Hawley Neighborhood Page by Debbie Friese': 'Debbie Friese, Broker Associate', 'CENTURY 21 Select Group': 'Century 21 Select Group',
 'Wendy Schurgot, Realtor on Lake Wallenpaupack with Lake Homes Realty': 'Wendy Schurgot, Lake Homes Realty', 'Lake Wallenpaupack Realtor Ann Alexander': 'Ann Alexander',
 'Bud Smitchel - Lake Wallenpaupack Realtor': 'Bud Smitchel', 'Lisa Perry Smith, Realtor Pocono Mountains, PA': 'Lisa Perry Smith', 'Kevin Orr- Iron Valley Real Estate Innovate': 'Kevin Orr, Iron Valley Real Estate Innovate',
 'Ron Thieme | Re/Max Wayne': 'Ron Thieme, RE/MAX Wayne', 'Bob Carmody - RE/MAX Wayne - Realtor': 'Bob Carmody, RE/MAX Wayne', 'Anne McCausland, Realtor @ Keller Williams Real Estate': 'Anne McCausland, Keller Williams Real Estate',
 'Jessica A. Black, Realtor: Davis R. Chant Realtors': 'Jessica A. Black, Davis R. Chant Realtors', 'James Hoot, REMAX Realtor': 'James Hoot, RE/MAX of Lake Wallenpaupack', 'Jessica Morigl, Realtor': 'Jessica Morigl',
 'Elizabeth Giglio McVeigh, Realtor': 'Elizabeth Giglio McVeigh', 'Al and Maria Elena Premuto, Realtors': 'Al and Maria Elena Premuto', 'Bernie Wright Realtor': 'Bernie Wright'}
rows = []
for l in open('places_overture.geojsonl'):
    f = json.loads(l); p = f['properties']; pr = (p.get('taxonomy') or {}).get('primary') or ''; n = (p.get('names') or {}).get('primary')
    if pr not in ('real_estate_agent', 'real_estate_service') or not n or (p.get('confidence') or 0) < 0.6 or n in DROP: continue
    if p.get('operating_status') in ('permanently_closed', 'temporarily_closed'): continue
    lon, lat = f['geometry']['coordinates'][:2]
    if not (A['W'] <= lon <= A['E'] and A['S'] <= lat <= A['N']): continue
    ph = (p.get('phones') or [''])[0]; url = (p.get('websites') or [''])[0].split('?utm_')[0]
    if not ph and not url: continue                                   # nothing a reader could act on
    if url and not url.startswith('http'): url = 'https://' + url
    ad = (p.get('addresses') or [{}])[0]; a = (ad.get('freeform') or '').strip(); t = ad.get('locality') or ''
    rows.append({'n': RENAME.get(n, n).strip(), 'a': a, 't': t, 'ph': ph, 'url': url, 'lat': round(lat, 5), 'lon': round(lon, 5), 'c': p.get('confidence') or 0})
out, seen = [], set()
for r in sorted(rows, key=lambda r: (-bool(r['url']), -r['c'])):        # of two listings with one name and phone, keep the fuller
    k = (r['n'].lower(), r['ph'])
    if k in seen or (r['n'].lower(), '') in seen and not r['url']: continue
    seen.add(k); seen.add((r['n'].lower(), '')) if not r['ph'] else None; del r['c']; out.append({k_: v for k_, v in r.items() if v})
names = {}
for r in out: names.setdefault((r['n'].lower()), []).append(r)
out = [r for r in out if not (len(names[r['n'].lower()]) > 1 and not r.get('url') and any(x.get('url') for x in names[r['n'].lower()]))]
out.sort(key=lambda r: r['n'].lower())
json.dump({'_note': 'Real estate agents and offices inside the map area, from Overture Maps place data. Not checked, licence-verified or recommended. Hand corrections in data/build_realtors.py.',
           'updated': datetime.date.today().isoformat(), 'items': out}, open('../docs/realtors.json', 'w'), ensure_ascii=False, separators=(',', ':'))
for r in out: print(r['n'], '|', r.get('a', ''), r.get('t', ''), '|', r.get('ph', ''), '|', r.get('url', ''))
print(len(out))
