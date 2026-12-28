"""The visitor brochure at /visit/: restaurants, events and things to do first, with rotating suggestions and a small pop-up
sponsor space. Everything shown is already on the map: place names, kinds and towns from lake-data.json, events read live from
events.json, outing ideas from plans.json. Place pictures are shown from each place's own website (food_photos.json and
place_photos.json, reviewed one by one) with credit; the wide lake photographs in docs/img are openly licensed (credits.json).
Run after build_seo.py (it reads docs/place/index.json for page addresses)."""
import re, json, html, datetime
e = lambda s: html.escape(str(s), quote=True)
D = json.load(open('../docs/lake-data.json'))
from curation import curated
BY = {p['id']:p for p in curated(D,json.load(open('../docs/place-details.json')))}
SL = json.load(open('../docs/place/index.json'))
PH = {**json.load(open('food_photos.json'))['photos'], **json.load(open('place_photos.json'))['photos']}
CR = json.load(open('../docs/img/credits.json'))['photos']
PLANS = json.load(open('../docs/plans.json'))
TODAY = str(datetime.date.today())
def town(p):
    t = dict(p.get('facts', [])).get('Address', '').split(',')[-1].strip()
    return t.title() if t.isupper() else t
def item(pid):
    p = BY[pid]; f = dict(p.get('facts', [])); ph = PH[pid]
    return {'n': p['name'], 'k': p.get('kind', ''), 't': town(p), 's': f.get('Serves', ''), 'h': f'/place/{SL[pid]}.html', 'm': f'/?p={pid}', 'i': ph['src'], 'c': ph['credit'], 'g': p['cat'], **({'z': _sz(p)} if _sz(p) else {})}
# warm-weather-only and winter-only kinds of place, so the guide does not suggest a beach in December or skiing in July
_WARM = re.compile(r'Boat|Marina|Beach|Golf|Camp|RV park|Zoo|Fairground|Amusement|Picnic|Stable'); _COLD = re.compile(r'Ski|Sledding')
def _sz(p):
    k = p.get('kind', '') + ' ' + p['name']
    if _COLD.search(k): return 'w'
    if _WARM.search(k) or (p.get('kind') == 'Farm' and not re.search(r'Maple|Tree', p['name'])): return 's'
    return ''
POOL = {'eat': [], 'do': [], 'water': [], 'stay': []}
# Keep private facilities and organized programs out of general visitor picks.
RESTRICTED = {'Private camping community','Private community','Summer camp','Group camp','Scout camp',
              'Youth group campground','Camp and retreat center','Private ski area','Equestrian campground','Community beach'}
for pid in PH:
    if pid in BY and (BY[pid]['kind'] in RESTRICTED or BY[pid].get('notice')): continue
    if pid in BY and pid in SL and BY[pid]['cat'] != 'shops': POOL['do' if _sz(BY[pid]) == 'w' else {'food': 'eat', 'nature': 'do', 'water': 'water', 'stay': 'stay'}[BY[pid]['cat']]].append(item(pid))
# Use the same reviewed photos as the guide cards, including credited gallery leads.
plan_photos = json.load(open('../docs/photos.json'))
def plan_stop(s):
    pid = s['poi']
    stop = {'n': BY[pid]['name'], 'h': f'/place/{SL[pid]}.html', 'note': s.get('note','')}
    if pid in plan_photos:
        image, source, credit = plan_photos[pid]
        stop.update(image=s.get('photo',image), source=source, credit=credit)
    return stop
plans = []
for pl in PLANS['plans'] if PLANS.get('approved') else []:
    st = [plan_stop(s) for s in pl['stops'] if s['poi'] in BY and s['poi'] in SL]
    if st: plans.append({'id': pl['id'], 'short': pl['short'], 'title': pl['title'], 'intro': pl['intro'], 'stops': st, **({'guide': '/guide/route-6-artisan-trail.html'} if pl['id']=='artisan' else {}), **({'z': 's'} if pl.get('season') == 'warm' else {'z': 'w'} if pl.get('season') == 'cold' else {})})
import os
_sl = lambda n: re.sub(r'[^a-z0-9]+', '-', n.lower()).strip('-')
from event_images import EVENT_PHOTO_SCRIPT, event_photos
_EPH = event_photos(json.load(open('../docs/events.json')), json.load(open('event_photos.json')))
EVS = {}                                            # event name -> [its page, picture, credit]
for n_ in sorted(_EPH):
    h_ = f'/event/{_sl(n_)}.html'; p_ = _EPH.get(n_, {}); EVS[n_] = [h_ if os.path.exists('../docs' + h_) else '', p_.get('src', ''), p_.get('credit', '')]
EVS['Restaurant Month in Hawley & Honesdale'][0]='/guide/restaurant-month.html'
DATA = json.dumps({'ev': EVS, 'pool': POOL, 'plans': plans, 'fine': PLANS.get('fine', '')}, separators=(',', ':')).replace('</', '<\\/')
credit = lambda k: f'{e(CR[k]["artist"].split(" from ")[0])}, {e(CR[k]["licence"])}'
import sitenav, weekly
HERO = ['lake-mist', 'lake-dawn', 'lake-shore', 'lake-dusk']

def explore():
    links = sitenav.illustrated_links()
    return ('<section id="find" aria-labelledby="explore-title"><div class="sh">'
            '<h2 id="explore-title">Explore the lake</h2><a class="more" href="/guide/">All guides</a>'
            f'</div><nav class="explore" aria-label="Visitor guides">{links}</nav></section>')

def photo_buttons():
    return ''.join(f'<button type="button" aria-label="Lake photo {i + 1} of {len(HERO)}" '
                   f'aria-pressed="{str(i == 0).lower()}" data-credit="{e(CR[k]["source"])}"></button>'
                   for i, k in enumerate(HERO))

def build_search():
    form = sitenav.search('h', 'Search places, towns, or things to do')
    return form.replace('</form>', '<button type="submit" aria-label="Search"><span aria-hidden="true">→</span></button></form>')

def build():
    from PIL import Image
    for k in CR:                                                   # keep the wide photographs a sensible size
        f = f'../docs/img/{k}.jpg'; im = Image.open(f)
        if im.width > 1600: im.resize((1600, round(im.height * 1600 / im.width)), Image.LANCZOS).save(f, quality=72, optimize=True, progressive=True)
    n = {k: len(v) for k, v in POOL.items()}
    hero = ''.join(f'<img {"src" if i == 0 else "data-src"}="/img/{k}.jpg" alt="{"Lake Wallenpaupack" if i == 0 else ""}" data-c="Photo: {credit(k)}"{" class=on fetchpriority=high" if i == 0 else ""}>' for i, k in enumerate(HERO))
    tiles = lambda L: '<div class="tiles">' + ''.join(f'<a href="{h}">{e(t)}</a>' for h, t in L) + '</div>'
    def chips(key):
        items=next(m for m in sitenav.MENU if m[0]==key)[4]
        links=[]
        for label,href,_ in items:
            if re.match('All (rest|things|places)', label): continue
            if href=='/guide/history.html':
                links.extend([(href+'#landmarks','Historical landmarks'),(href+'#archive','Historic photos')])
            else:
                links.append((href,label))
        return tiles(links)
    sec = lambda sid, h2, lead, gid, more, mt, key: f'<section id="{sid}"><div class="sh"><h2>{h2}</h2><a class="btn sm ghost" href="{more}">{mt}</a></div><p class="lead">{lead}</p><div class="strip" id="{gid}"></div>{chips(key)}</section>'
    jump = '<nav class="jump" aria-label="On this page"><div>' + ''.join(f'<a href="#{i}">{t}</a>' for i, t in [('events', 'Coming up'), ('picks', 'Ideas'), ('eat', 'Eat'), ('do', 'Things to do'), *([('ideas', 'Outings')] if plans else []), ('water', 'On the water'), ('stay', 'Stay'), ('need', 'Shops &amp; services')]) + '</div></nav>'
    shortcuts = tiles([(url, label) for _, label, url in sitenav.TILES])
    desc = 'Planning a visit to Lake Wallenpaupack? Where to eat, what is on and things to do, with fresh suggestions every time you look and the whole lake on a 3D map.'
    credits = ' · '.join(f'<a href="{e(v["source"])}" rel="noopener">{e(v["title"].rsplit(".", 1)[0])}</a> by {e(v["artist"])} ({e(v["licence"])})' for v in CR.values())
    doc = f"""<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Visit Lake Wallenpaupack: Where to Eat, Events and Things to Do | WallyMap</title><meta name="description" content="{e(desc)}"><link rel="canonical" href="https://wallymap.com/visit/">
<meta property="og:title" content="Visit Lake Wallenpaupack"><meta property="og:description" content="{e(desc)}"><meta property="og:image" content="https://wallymap.com/img/{HERO[0]}.jpg"><meta property="og:url" content="https://wallymap.com/visit/"><meta property="og:site_name" content="WallyMap"><meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.ico" sizes="any"><link rel="icon" type="image/png" sizes="96x96" href="/favicon-96.png"><link rel="icon" type="image/svg+xml" href="/logo.svg"><link rel="apple-touch-icon" href="/icon-180.png">{sitenav.STYLES}
{weekly.STYLES}<link rel="stylesheet" href="/visit/guide.css?v=2">{weekly.SCRIPT}{EVENT_PHOTO_SCRIPT}</head><body>
{sitenav.header('/visit/', ' sm')}<script>{sitenav.JS}</script>
<div class="hero">
{hero}
<div class="in"><h1>Lake Wallenpaupack</h1><p>Your guide to the lake, from breakfast to sunset.</p>{build_search()}</div>
<div class="photos" role="group" aria-label="Lake photographs">{photo_buttons()}</div>
<a class="pc" id="hcr" rel="noopener" href="{e(CR[HERO[0]]['source'])}">Photo: {credit(HERO[0])}</a>
</div>
{jump}
<main>
<aside class="estate-feature" aria-label="Real estate"><div><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 11 12 3l10 8M5 10v10h5v-6h4v6h5V10"/></svg><span><strong>Homes &amp; land for sale</strong><small>Search by price, bedrooms and distance to the lake.</small></span></div><nav aria-label="Property search"><a href="/guide/homes-for-sale.html">Browse listings</a><a href="/?homes">View on map <span aria-hidden="true">→</span></a></nav></aside>
{explore()}
<a class="lake-stories" href="/guide/discover-the-lake.html"><img src="/img/history/wilsonville.jpg" alt="" loading="lazy"><span><strong>Discover the Lake</strong>16 photo stories and interactive maps, with fresh picks for each season.</span><b aria-hidden="true">→</b></a>
<a class="lake-stories" id="restaurantMonth" href="/guide/restaurant-month.html" hidden><img src="{e(_EPH['Restaurant Month in Hawley & Honesdale']['src'])}" alt="" referrerpolicy="no-referrer" loading="lazy" onerror="eventPhotoFallback(this)"><span><strong>Restaurant Month</strong>18 January specials in Hawley and Honesdale · Explore the map →</span></a>
<section id="events"><div class="sh"><h2 class="calendar-title">Coming up</h2><a class="more" href="/guide/events.html">Events calendar</a></div>
<p class="sr-only" id="evn">Upcoming events around the lake.</p><div class="strip" id="sEv"></div>
<button id="expand" class="disclose" type="button" hidden aria-expanded="false" aria-controls="sEv">More events</button></section>
{weekly.FORM}
<p class="lead"><a href="/guide/weekend-report.html">Preview the Weekend Report</a> · <a href="/guide/share-wallymap.html">Share the map with guests</a></p>
<section id="picks"><div class="sh"><h2>Three local picks</h2><button class="btn sm" id="more" type="button">Show three more</button></div><p class="lead">Find a bite, an activity and an event for your visit.</p><div class="strip three" id="pk" aria-live="polite"></div></section>
{sec('eat', 'Where to eat', 'Explore restaurants by town or cuisine.', 'sEat', '/guide/restaurants.html', 'All restaurants', 'eat')}
{sec('do', 'Things to do', 'Museums, farms, trails, music and more.', 'sDo', '/guide/things-to-do.html', 'All things to do', 'do')}
{'<section id="ideas"><h2>Plan a day at the lake</h2><p class="lead">Choose an outing to see the stops in order.</p><div class="plan">' + ''.join(f'<button type="button">{e(p["short"])}</button>' for p in plans) + '</div><div class="planbox" id="planbox"></div></section>' if plans else ''}
{sec('water', 'On the water', 'Boat rentals, marinas, beaches and launches.', 'sWater', '/guide/boat-rentals.html', 'Boat rentals and tours', 'water')}
{sec('stay', 'Places to stay', 'Inns, lodges, cabins and campgrounds near the lake.', 'sStay', '/guide/places-to-stay.html', 'All places to stay', 'stay')}
<section id="need"><h2>Shops &amp; services</h2><p class="lead">Find the essentials around the lake.</p>{chips('stock')}</section>
<details id="shortcuts"><summary>Quick links</summary>{shortcuts}</details>
<div class="band"><img src="/img/lacawac.jpg" alt="" loading="lazy"><div><h2>See it all on one map</h2><p>Every place on this page is a pin on a 3D map of the whole lake, with marinas, launches, trails and towns.</p><a class="btn" href="/">Open the 3D map</a></div></div>
<p class="biz">Run a business at the lake? <a href="/?business">Add or correct your listing</a> for free, or <a href="/advertise/">see the advertising options</a>.</p>
<footer><p>WallyMap is an independent guide to Lake Wallenpaupack, not affiliated with the places shown. Details can be out of date: check with the place before you go.</p>
<p>Place photos are shown from each place's own website and belong to them; the credit on each photo names the site. Owners can ask for a change or removal at any time through the <a href="/?business">business page</a>.</p>
<p>Lake photographs: {credits}.</p><p><a href="/guide/">All guides</a> · <a href="https://www.facebook.com/wallymap" rel="noopener">Facebook</a> · <a href="https://www.instagram.com/wallymapcom/" rel="noopener">Instagram</a> · Page built {TODAY}.</p></footer>
</main>
<aside class="pop" id="pop" aria-label="Sponsored message"><button class="x" type="button" aria-label="Close">×</button><span class="lb">Sponsored</span><b></b><p></p><a class="btn sm" href="#">Learn more</a></aside>
<script type="application/json" id="vd">{DATA}</script><script src="/visit/guide.js?v=2"></script>
<!-- Cloudflare Web Analytics: page views only, no cookies --><script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{{"token": "671646e84d3f4599956f46f296fa6530"}}'></script></body></html>"""
    import os; os.makedirs('../docs/visit', exist_ok=True); open('../docs/visit/index.html', 'w').write(doc)
    print('visit page', len(doc) // 1024, 'KB;', n)
if __name__ == '__main__': build()
