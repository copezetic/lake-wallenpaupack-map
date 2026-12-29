"""Real estate agents and offices -> ../docs/realtors.json. A free, plain list for the real estate page, taken from Overture Maps
places inside the map area (the same source as the services directory). Nothing is checked or recommended; paid agent spots
(agents.json) are shown above it and marked Sponsored. Hand corrections below: entries that are not agents, and the same agent
or office listed twice under different names."""
import json, re, datetime
A = json.load(open('area.json'))
DROP = {  # not an agent or brokerage
 'The Pocono Rental Vacation Home', 'The Hideout', 'Poconos Rental - Lake Wallenpaupack', 'Statewide Abstract Company', "Dawn's Tag and Title", 'Pike-Wayne Association of Realtors', 'Pocono Ranchettes', 'Ashley Gager Learning Center',
 # checked 2026-12-08 and not shown to be a working agent or brokerage: Schoenagel is a land surveyor; the Premutos are not on the Realty Executives roster their link points to;
 # McVeigh's and Ferretti's sites are no longer real estate sites; Peter Porter Realty's site is gone and its building was listed for sale
 'Schoenagel & Schoenagel', 'Al and Maria Elena Premuto, Realtors', 'Elizabeth Giglio McVeigh, Realtor', 'Jeffrey Ferretti Real Estate', 'Peter Porter Realty Inc',
 # 2026-12-09: Keller Williams (Kristin Terrones, by email) says Bernie Wright has not been with them for a while; removed at DeWitt's request
 'Bernie Wright Realtor',
 # a second listing of an agent or office already here
 'The Hideout Specialist', 'The Hideout in Lake Ariel Pa', 'Debbie Friese Broker Associate', 'Kevin Sives, Jr. - Associate Broker at Keller Williams | Lake Wallenpaupack Real Estate',
 '1ST CLASS REALTY', 'Lake Wallenpaupack Real Estate W/karen Rice', 'Jim Hoot with Remax of lake wallenpaupack', 'PMLR - Pike / Wayne', 'C21 Country Lake Homes, Hawley'}
RENAME = {'Lake Wallenpaupack Lakeville Hawley Neighborhood Page by Debbie Friese': 'Debbie Friese, Broker Associate', 'CENTURY 21 Select Group': 'Century 21 Select Group',
 'Wendy Schurgot, Realtor on Lake Wallenpaupack with Lake Homes Realty': 'Wendy Schurgot', 'Lake Wallenpaupack Realtor Ann Alexander': 'Ann Alexander',
 'Bud Smitchel - Lake Wallenpaupack Realtor': 'Bud Smitchel', 'Lisa Perry Smith, Realtor Pocono Mountains, PA': 'Lisa Perry Smith', 'Kevin Orr- Iron Valley Real Estate Innovate': 'Kevin Orr',
 'Ron Thieme | Re/Max Wayne': 'Ron Thieme', 'Bob Carmody - RE/MAX Wayne - Realtor': 'Bob Carmody', 'Anne McCausland, Realtor @ Keller Williams Real Estate': 'Anne McCausland',
 'Jessica A. Black, Realtor: Davis R. Chant Realtors': 'Jessica A. Black', 'James Hoot, REMAX Realtor': 'James Hoot', 'Jessica Morigl, Realtor': 'Jessica Morigl',
 'Elizabeth Giglio McVeigh, Realtor': 'Elizabeth Giglio McVeigh', 'Al and Maria Elena Premuto, Realtors': 'Al and Maria Elena Premuto', 'Bernie Wright Realtor': 'Bernie Wright', 'Go with Gomez': 'Jack Gomez (Go with Gomez)', 'Joe Sells The Poconos': 'Joe Sledzinski (Joe Sells The Poconos)', 'Kira Pocono Homes': 'Kira Rozman',
 'Wallenpaupack Area Homes': 'Greg Pollock', 'The Kevin Sives Team at KW': 'The Kevin Sives Team', 'The Meagher Team at REMAX': 'The Meagher Team'}
# details read from the agent's own or brokerage's page on 2026-12-08, where the map data was out of date ('' removes a field)
FIX = {'Jack Gomez (Go with Gomez)': {'a': '1226 Hamlin Hwy', 't': 'Lake Ariel', 'ph': '+15708789646', 'url': 'https://www.poconojack.com/'},
 'Kira Rozman': {'url': 'https://www.century21.com/real-estate-agent/profile/kira-rozman-P25306933'}, 'Lisa Perry Smith': {'url': 'https://lisaperrysmith.sites.c21.homes/'},
 'Greg Pollock': {'a': '8 Silk Mill Drive', 't': 'Hawley', 'ph': '+12722078134', 'url': 'https://gpollock.lewith-freeman.com/'},
 'Kristin Terrones': {'a': '', 't': '', 'url': 'https://kristinterrones.kw.com/'}, 'Bud Smitchel': {'url': ''}, 'Century 21 Country Lake Homes': {'url': ''}, 'Anne Marie Bartlett Team': {'url': 'https://abartlettteam.kw.com/'},
 'Bridget Gelderman': {'a': '2456 Route 6', 't': 'Hawley'}, 'Iron Valley Real Estate Innovate': {'a': '2456 Route 6'},   # (address written the way the office writes it)
  # the office's own postal town, as it asked 2026-12-09
 # 2026-12-10: the brokerage (Karen Field, by email) says both now work from its Hawley office, 2456 Route 6
 'Debbie Friese, Broker Associate': {'a': '2456 Route 6', 't': 'Hawley', 'lat': 41.44309, 'lon': -75.1775, 'url': 'https://debbiefriese.ironvalleyrealestate.com/'},      # web pages as the brokerage gave them 2026-12-11
 'Kevin Orr': {'a': '2456 Route 6', 't': 'Hawley', 'lat': 41.44309, 'lon': -75.1775, 'url': 'https://kevinorr.ironvalleyrealestate.com/'}}
# Iron Valley Real Estate Innovate's own agent list, sent by the brokerage (Rachel Thompson, by email 2026-12-10): name, mobile and
# the office each works from. Not in the map data, so added here as given. Debbie Friese and Kevin Orr are already listed above.
IV = 'Iron Valley Real Estate Innovate'
IVO = {'H': ('2456 Route 6', 'Hawley', 41.44309, -75.1775), 'N': ('501 Main St', 'Honesdale', 41.56948, -75.25406), 'L': ('110 Hemlock Farms Rd', 'Lords Valley', 41.34681, -75.04521)}
# 2026-12-11 (Rachel Thompson, by email): each agent's own web page, Jessica Beers-Hindley added, and Corinna's surname corrected to
# Muller-Huelbig. Corinna and Scott Reinhart stay at Hawley, as Karen Field asked on 2026-12-10 (the sheet still shows Lords Valley).
ADD = [(n, ph, o, 'https://' + u + '/') for n, ph, o, u in (l.split('|') for l in '''Alyson Burkavage|5704703469|N|alysonburkavage.ironvalleyrealestate.com
Caleb Vogler|5703522322|H|calebvogler.ironvalleyrealestate.com
Carly Seana|5702418314|N|carlyseana.ironvalleyrealestate.com
Corinna Muller-Huelbig|8458935565|H|corinnamullerhuelbig.ironvalleyrealestate.com
Cynthia Blanchard|3177276201|L|cynthiablanchard.ironvalleyrealestate.com
Ethel Schmitt|5704930570|H|ethelschmitt.ironvalleyrealestate.com
Irene Englert|5704707603|H|ireneenglert.ironvalleyrealestate.com
Jennifer Simpson|5704701077|H|jennifersimpson.ironvalleyrealestate.com
Jerry Romanik|5702414080|H|www.geldermangroup.com
Jessica Beers-Hindley|5705614572|N|jessicabeershindley.ironvalleyrealestate.com
Jill Saylor|5705044437|H|jillsaylor.ironvalleyrealestate.com
Joe Scarpaci|5704990185|H|josephscarpaci.ironvalleyrealestate.com
Joey Ward|5706047004|H|josephward.ironvalleyrealestate.com
Kristina McMenimon|9144202968|L|kristinamcmenimon.ironvalleyrealestate.com
Lindsey Bamford|5703526889|N|lindseybamford.ironvalleyrealestate.com
Maryann Collins|7186894724|L|maryanncollins.ironvalleyrealestate.com
Michele Talbot|9147723742|L|micheletalbot.ironvalleyrealestate.com
Megan Gustafson|5702800377|N|megangustafson.ironvalleyrealestate.com
Michael Wheatley|5703900370|H|michaelwheatley.ironvalleyrealestate.com
Pam Wheatley|5709724323|H|pamelawheatley.ironvalleyrealestate.com
Peter Schmitt|5703522656|H|peterschmitt.ironvalleyrealestate.com
Richard Caridi|5704700920|L|richcaridi.ironvalleyrealestate.com
Scott Reinhart|2723895095|H|scottreinhart.ironvalleyrealestate.com
Tina Haser|4843573871|H|tinahaser.ironvalleyrealestate.com
Tom Kelly|5704930085|H|thomaskelly.ironvalleyrealestate.com
Trudessa Batzel|5706162090|N|trudessabatzel.ironvalleyrealestate.com
Al Ryan|5702418075|H|alfredryan.ironvalleyrealestate.com'''.split('\n'))]
# the brokerage each agent or team is with, and where that was read (the agent's own site unless noted). An agent with no entry
# shows no brokerage rather than a guess. Offices and brokerages themselves are not in this table.
FIRM = json.load(open('realtor_firms.json'))['firms']
# in the map data but under the 0.6 confidence bar; kept because the office itself asked to be listed and gave these details
# (Iron Valley Real Estate Innovate, by email 2026-12-09; address and phone also on geldermangroup.com/contact)
KEEP = {'Iron Valley Real Estate Innovate', 'Bridget Gelderman'}
rows = []
for l in open('places_overture.geojsonl'):
    f = json.loads(l); p = f['properties']; pr = (p.get('taxonomy') or {}).get('primary') or ''; n = (p.get('names') or {}).get('primary')
    if pr not in ('real_estate_agent', 'real_estate_service') or not n or ((p.get('confidence') or 0) < 0.6 and n not in KEEP) or n in DROP: continue
    if p.get('operating_status') in ('permanently_closed', 'temporarily_closed'): continue
    lon, lat = f['geometry']['coordinates'][:2]
    if not (A['W'] <= lon <= A['E'] and A['S'] <= lat <= A['N']): continue
    ph = (p.get('phones') or [''])[0]; url = (p.get('websites') or [''])[0].split('?utm_')[0]
    if not ph and not url: continue                                   # nothing a reader could act on
    if url and not url.startswith('http'): url = 'https://' + url
    ad = (p.get('addresses') or [{}])[0]; a = (ad.get('freeform') or '').strip(); t = ad.get('locality') or ''
    n = RENAME.get(n, n).strip()
    fx = FIX.get(n, {}); a, t, ph, url = fx.get('a', a), fx.get('t', t), fx.get('ph', ph), fx.get('url', url)
    lat, lon = fx.get('lat', lat), fx.get('lon', lon)
    rows.append({'n': n, 'k': 'agent' if n in FIRM or n in ('Bud Smitchel',) else 'office', 'f': (FIRM.get(n) or {}).get('firm', ''), 'a': a, 't': t, 'ph': ph, 'url': url, 'lat': round(lat, 5), 'lon': round(lon, 5), 'c': p.get('confidence') or 0})
for n, ph, o, u in ADD: rows.append({'n': n, 'k': 'agent', 'f': IV, 'a': IVO[o][0], 't': IVO[o][1], 'ph': '+1' + ph, 'url': u, 'lat': IVO[o][2], 'lon': IVO[o][3], 'c': 1})
out, seen = [], set()
for r in sorted(rows, key=lambda r: (-bool(r['url']), -r['c'])):        # of two listings with one name and phone, keep the fuller
    k = (r['n'].lower(), r['ph'])
    if k in seen or (r['n'].lower(), '') in seen and not r['url']: continue
    seen.add(k); seen.add((r['n'].lower(), '')) if not r['ph'] else None; del r['c']; out.append({k_: v for k_, v in r.items() if v})
names = {}
for r in out: names.setdefault((r['n'].lower()), []).append(r)
out = [r for r in out if not (len(names[r['n'].lower()]) > 1 and not r.get('url') and any(x.get('url') for x in names[r['n'].lower()]))]
# December 2026 office review. Keep branch-specific fixes scoped to the
# imported address. A stale Hawley branch and a Greentown duplicate both
# point to Berkshire Hathaway's Hawley office number. The current office
# directories are https://www.century21selectgroup.com/contact and
# https://www.bhhspoconorealestate.com/contact.php .
out = [r for r in out if (r['n'],r.get('a'),r.get('ph')) not in {
    ('Century 21 Select Group','10 Roosevelt Dr','+15702261800'),
    ('Pocono Real Estate','1361 Route 507','+15702261800'),
}]
iv_offices = 'https://www.ironvalleyrealestate.com/region/innovate/real-estate-offices'
# Address points for the Hamlin Highway and Hemlock Farms moves are from
# the Census address geocoder. Replicate the known Chant office for its agent.
hamlin = dict(a='1226 Hamlin Hwy',t='Lake Ariel',lat=41.41109,lon=-75.34742)
office_edits = {
    ('Century 21 Select Group','606 Hamlin Hwy'): dict(**hamlin,url='https://www.century21selectgroup.com/contact'),
    ('Jack Gomez (Go with Gomez)','1226 Hamlin Hwy'): hamlin,
    ('Joe Sledzinski (Joe Sells The Poconos)','1226 Hamlin Hwy'): dict(**hamlin,url='https://www.joesellsthepoconos.com/meet-joe'),
    ('Hemlock Realty Group','110 Hemlock Farms Rd Ste 1'): dict(n=IV,lat=IVO['L'][2],lon=IVO['L'][3],url=iv_offices),
    ('Berkshire Hathaway HomeServices Pocono Real Estate','10 Roosevelt Dr'): dict(url='https://www.bhhspoconorealestate.com/contact.php'),
    ('Maxwell Stevens','10 Roosevelt Dr'): dict(t='Hawley',url='https://www.bhhspoconorealestate.com/agent.php?agentid=1585590'),
    ('Jessica A. Black','Route 6'): dict(a='2483 Route 6',lat=41.44619,lon=-75.17894,url='https://lakeregionhomes.com/'),
    ('Pocono Mountain Lakes Realty','1446 Purdytown Turnpike'): dict(url='https://poconomountainlakes.com/meet-pmlr-hawley-office',lat=41.4657,lon=-75.19558),
    ('Lewith & Freeman Real Estate','Silk Mill Bldg, 8 Silk Mill Drive Ste 101'): dict(a='8 Silk Mill Drive, Suite 101',url='https://www.lewith-freeman.com/hawleyoffice'),
    ('RE/MAX of Lake Wallenpaupack','1361 Route 507'): dict(url='https://www.lakewallenpaupack.biz/pages/about-us'),
    ('James Hoot','1345 Pennsylvania 507'): dict(a='1361 Route 507',url='https://jimhoot.remax.com/',ph='+16108583292',lat=41.3492,lon=-75.30779),
    ('David and Marie The Kovaleski Team','100 Moore Rd'): dict(a='1200 Hamlin Hwy',lat=41.41012,lon=-75.34939),
    ("Bill O'Neill",'416 Main St'): dict(ph='+15705758897',url='https://www.billoneill.net/'),
    ('Keller Williams Real Estate','2515 US-6'): dict(a='2515 Route 6',t='Hawley',ph='+15702260500'),
    ('Anne Marie Bartlett Team','2515 US-6 Ste b'): dict(a='2515 Route 6, Suite B',t='Hawley'),
    ('Anne McCausland','2515 US-6'): dict(a='2515 Route 6',t='Hawley',url='https://www.yourmovemymissionpa.com/'),
    ('Wendy Schurgot','289 Maple Lane'): dict(ph='+15708730695'),
}
for r in out:
    r.update(office_edits.get((r['n'], r.get('a')), {}))
    if r.get('url','').rstrip('/') == 'http://www.chantre.com':
        r['url']='https://www.chantre.com/'
if not any(r['k']=='office' and r.get('ph')=='+15702511721' for r in out):
    out.append(dict(n=IV,k='office',a=IVO['N'][0],t=IVO['N'][1],lat=IVO['N'][2],lon=IVO['N'][3],
                    ph='+15702511721',url=iv_offices))
out.sort(key=lambda r: (r['n'].lower(),r.get('t','')))
json.dump({'_note': 'Real estate agents and offices inside the map area, from Overture Maps place data. Not checked, licence-verified or recommended. Hand corrections in data/build_realtors.py.',
           'updated': datetime.date.today().isoformat(), 'items': out}, open('../docs/realtors.json', 'w'), ensure_ascii=False, separators=(',', ':'))
for r in out: print(r['n'], '|', r.get('f', '-'), '|', r.get('a', ''), r.get('t', ''), '|', r.get('ph', ''), '|', r.get('url', ''))
print(len(out), 'listed;', sum(1 for r in out if r.get('f')), 'with a brokerage;', 'unused FIRM keys:', sorted(set(FIRM) - {r['n'] for r in out}))
