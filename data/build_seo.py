"""Search pages. The map itself is a canvas a search engine cannot read, so this writes plain pages from the same data: one per
place (docs/place/), a set of guides (docs/guide/), sitemap.xml and robots.txt. Nothing is written that is not already in the
map's data files. Run after build.py and whenever the guide JSON files change."""
import zlib, json, re, os, html, math, datetime, glob, urllib.parse
SITE = 'https://wallymap.com'; TODAY = str(datetime.date.today())
D = json.load(open('../docs/lake-data.json')); M = D['meta']; POIS = D['pois']
DETAILS = json.load(open('../docs/place-details.json')) if os.path.exists('../docs/place-details.json') else {}
from curation import curated
POIS = curated(D, DETAILS)
retired = {f'place/{row["slug"]}.html':row for row in DETAILS.get('retired',{}).values() if row.get('slug')}
J = lambda f: json.load(open(f'../docs/{f}.json'))
e = lambda s: html.escape(str(s), quote=True)
GUIDES = []   # (slug, title) filled as pages are written
import weekly
import shared_calendar as cal
import restaurant_month as rm
import holiday_guides as holiday
from event_images import EVENT_PHOTO_SCRIPT, LAKE_PHOTO, event_photos
import sitenav
story_covers = {}
GUIDE_TITLES = {
    'guide/history.html': 'Lake Wallenpaupack History | Wilsonville Photos & Landmark Map',
    'guide/restaurants.html': 'Lake Wallenpaupack Restaurants & Bars | Search by Town and Food',
    'guide/dock-and-dine.html': 'Lake Wallenpaupack Dock and Dine | Restaurants by Boat',
    'guide/waterfront-dining.html': 'Lake Wallenpaupack Waterfront Dining | Restaurants Near the Shore',
    'guide/marinas.html': 'Lake Wallenpaupack Marinas | Dock Layouts, Locations & Contacts',
    'guide/boat-rentals.html': 'Lake Wallenpaupack Boat Rentals & Scenic Tours | Map and Contacts',
    'guide/real-estate.html': 'Lake Wallenpaupack Real Estate | Prices, Market Trends & Agents',
}

def page(path, title, desc, body, ld=None, kick='Lake Wallenpaupack', mapb=None):
    title = GUIDE_TITLES.get(path, title)
    holiday_path = '/' + path in (holiday.CHRISTMAS_PATH, holiday.NEW_YEAR_PATH)
    signup = holiday_path or path in story_covers or path == 'guide/weekend-report.html' or path.startswith('event/') or path in ('guide/events.html','guide/this-weekend.html','guide/live-music-near-lake-wallenpaupack.html','guide/index.html')
    styles = weekly.STYLES if signup else ''
    alias = DETAILS.get('pageAliases',{}).get(path[6:-5]) if path.startswith('place/') else None
    canonical = f'place/{slugs[alias]}.html' if alias in slugs else path
    share, sw, sh = SITE+'/og.jpg?v=2', 1200, 630
    if '/' + path == holiday.CHRISTMAS_PATH and '2026-12-20' <= TODAY <= '2027-01-01':
        share, sw, sh = SITE+'/img/christmas-lake.jpg', 1200, 461
    if path.startswith('community/') or path == 'guide/communities.html':
        styles += '<link rel="stylesheet" href="/community.css">'
    if path.startswith('community/'):
        share, sw, sh = ld['image'], 896, 504
    if path in ('guide/real-estate.html','guide/homes-for-sale.html'):
        styles += '<link rel="stylesheet" href="/estate.css">'
        if path == 'guide/homes-for-sale.html':
            styles += '<link rel="stylesheet" href="/lake-sales.css?v=6">'
        else:
            styles += '<script defer src="/estate-agents.js"></script>'
    if path.startswith('service/'): styles += '<link rel="stylesheet" href="/profile.css">'
    if path in retired: styles += '<meta name="robots" content="noindex">'
    elif path != canonical: styles += f'<meta http-equiv="refresh" content="0; url=/{canonical}">'
    elif path.startswith('place/'): styles += '<link rel="stylesheet" href="/profile.css"><script type="module" src="/profile.js"></script>'
    # Use the directory URL in search and shares without redirecting the index file to itself.
    if path == 'guide/index.html': canonical = 'guide/'
    if path == '404.html': styles += '<meta name="robots" content="noindex"><script src="/recover.js"></script>'
    if path in ('guide/weekend-report.html','guide/share-wallymap.html'):
        styles += '<link rel="stylesheet" href="/partners.css">'
    if path == 'guide/share-wallymap.html':
        styles += '<script defer src="/partners.js"></script>'
    if path == 'guide/history.html':
        styles += '<link rel="stylesheet" href="/history.css"><script defer src="/history.js"></script>'
        share, sw, sh = SITE+'/img/history/wilsonville.jpg', 1280, 816
    if path in ('guide/fishing.html', 'guide/what-fish-are-in-lake-wallenpaupack.html'):
        styles += '<link rel="stylesheet" href="/angler.css">'
    if path == 'guide/things-to-do.html':
        styles += '<script defer src="/shopping.js"></script>'
    if path in ('guide/antique-shops-near-lake-wallenpaupack.html', 'guide/route-6-artisan-trail.html'):
        styles += '<link rel="stylesheet" href="/discover.css"><link rel="stylesheet" href="/shopping.css"><script defer src="/discover.js"></script>'
    if path in story_covers:
        share, sw, sh = story_covers[path]
        styles += '<link rel="stylesheet" href="/discover.css"><script defer src="/discover.js"></script>'
    if path in ('guide/live-music-near-lake-wallenpaupack.html','guide/events.html','guide/this-weekend.html','guide/next-weekend.html') or path.startswith('guide/lake-wallenpaupack-events-in-'):
        styles += '<link rel="stylesheet" href="/calendar-days.css"><script src="/calendar-days.js"></script>'
    if path=='guide/index.html':
        body=body.replace('<div class="ff">',_RLINK+'<div class="ff">',1) if '<div class="ff">' in body else body.replace('<h2>',_RLINK+'<h2>',1)
    if path=='guide/restaurant-month.html':
        styles += '<link rel="stylesheet" href="/restaurant-month.css">'
    if path in ('guide/this-weekend.html','guide/next-weekend.html'): styles += '<link rel="stylesheet" href="/weekend.css">'
    if 'eventPhotoFallback(this)' in body:
        styles += EVENT_PHOTO_SCRIPT
    related = {
        'guide/history.html': ('before-lake-wallenpaupack', 'View the valley before the lake filled'),
        'guide/dock-and-dine.html': ('lake-wallenpaupack-restaurants-by-boat', 'Explore the dock and dine map'),
        'guide/waterfront-dining.html': ('lake-wallenpaupack-restaurants-by-boat', 'Which restaurants welcome boats?'),
        'guide/real-estate.html': ('lake-wallenpaupack-hoa-fees', 'Compare three association budgets'),
        'guide/winter.html': ('winter-day-hawley', 'Plan a winter day in Hawley'),
        'guide/coves-and-islands.html': ('lake-wallenpaupack-islands-and-coves', 'Explore the 14-stop shoreline atlas'),
    }
    if path in related:
        slug, label = related[path]
        body += f'<p><a class="btn" href="/guide/{slug}.html">{label} →</a></p>'
    nav = ''.join(f'<a href="/guide/{s}.html">{e(t)}</a>' for s, t in NAV)
    doc = f"""<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{e(title)}</title><meta name="description" content="{e(desc[:158])}"><link rel="canonical" href="{SITE}/{canonical}">
<meta property="og:title" content="{e(title)}"><meta property="og:description" content="{e(desc[:158])}"><meta property="og:image" content="{share}"><meta property="og:image:width" content="{sw}"><meta property="og:image:height" content="{sh}"><meta property="og:site_name" content="WallyMap"><meta name="twitter:image" content="{share}"><meta property="og:url" content="{SITE}/{canonical}"><meta property="og:type" content="article"><meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.ico" sizes="any"><link rel="icon" type="image/png" sizes="96x96" href="/favicon-96.png"><link rel="icon" type="image/svg+xml" href="/logo.svg"><link rel="apple-touch-icon" href="/icon-180.png">{sitenav.STYLES}
<link rel="stylesheet" href="/directory.css">{styles}{weekly.SCRIPT}{'<script type="application/ld+json">' + json.dumps(ld).replace('</', '<\\/') + '</script>' if ld else ''}</head>
<body>{sitenav.header(maph='/' + mapb[0], mapw=mapb[1]) if mapb else sitenav.header()}<script>{sitenav.JS}</script><main>
{f'<div class="kick">{e(kick)}</div>' if kick else ''}{body}
{weekly.FORM if signup else ''}
{sitenav.footer()}
<p><a href="/advertise/">Advertise on WallyMap: visitor figures and options</a> · <a href="https://www.facebook.com/wallymap" rel="noopener">WallyMap on Facebook</a> · <a href="https://www.instagram.com/wallymapcom/" rel="noopener">Instagram</a></p>
<p class="fine">An independent map of Lake Wallenpaupack, not affiliated with the places shown. Details come from the sources named and can be out of date: check with the place before you go. Page built {TODAY}.</p></main><!-- Cloudflare Web Analytics: page views only, no cookies --><script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{{"token": "671646e84d3f4599956f46f296fa6530"}}'></script></body></html>"""
    os.makedirs(os.path.dirname('../docs/' + path), exist_ok=True); open('../docs/' + path, 'w').write(doc); URLS.append(path)
URLS = []
# ---- place pages
PCAT = {'water': 'On the water', 'food': 'Food and drink', 'stay': 'Places to stay', 'nature': 'Things to do'}
def town(p):
    if p.get('locality'): return p['locality']
    for k, v in p.get('facts', []):
        if k == 'Address' and ',' in v: return v.rsplit(',', 1)[1].strip()
    return ''
# Preserve existing page addresses when another branch opens or a pin is renamed.
slugs = {}
published = json.load(open('place_urls.json'))
reserved = set(published.values()) | set(DETAILS.get('pageAliases', {})) | {path[6:-5] for path in retired}
def slug(p):
    pid = p['id']
    if pid in published:
        slugs[pid] = published[pid]
        return slugs[pid]
    def clean(text): return re.sub(r'[^a-z0-9]+', '-',text.lower().replace('&','and').replace("'",'')).strip('-')[:60].strip('-')
    base = clean(p['name']) or 'place'
    locality = clean(town(p))
    if locality and (base in reserved or name_counts[p['name'].casefold()] > 1): base += '-'+locality
    key = base
    n = 2
    while key in reserved:
        key = f'{base}-{n}'
        n += 1
    reserved.add(key)
    slugs[pid] = key
    return key

from collections import Counter
name_counts = Counter(p['name'].casefold() for p in POIS)
def has_profile(p):
    # Shops and services follow directory overrides in listings.py. Keep nonbusiness
    # map features (boat ramps, trail signs, private community facilities) separate.
    if p['cat'] in ('food','stay'): return True
    if p['cat'] not in ('water','nature') or p['name'] in ('Marina','Boat launch','Beach'): return False
    return (p['id'] in published or bool(p.get('facts')) or p['kind'] in ('Golf course','Boat rental','Marina','Arts and entertainment')
            or (p['kind']=='Farm' and 'Beach' not in p['name']))
PAGED = sorted((p for p in POIS if has_profile(p)),key=lambda p:p['name'])
for p in PAGED:
    p.setdefault('facts',[])
    slug(p)
exec(open('listings.py').read())
PCAT['shops'] = 'Shops and services'
plink = lambda pid, name=None: (f'<a href="/place/{slugs[pid]}.html">{e(name or BY[pid]["name"])}</a>' if pid in slugs else e(name or ''))
# ---- restaurants guide: a card for each place, filters, and a locator map drawn from the map's own data
_PH = {**json.load(open('food_photos.json'))['photos'], **(json.load(open('place_photos.json'))['photos'] if os.path.exists('place_photos.json') else {})}
_GAL = json.load(open('place_gallery.json'))['photos'] if os.path.exists('place_gallery.json') else {}
for _k in list(_GAL):                       # a place with no lead picture of its own takes the first of its gallery, on its page and on cards
    if _k not in _PH and _GAL[_k]: _PH[_k] = _GAL[_k][0]; _GAL[_k] = _GAL[_k][1:]
# Context only. Never put surrounding-area photography in the business photo
# catalog, a venue gallery, the visitor picks or a LocalBusiness image field.
_AREA_SOURCE = 'https://www.pasda.psu.edu/uci/FullMetadataDisplay.aspx?file=NAIP2024.xml'
_AREA_VIEWS = {}
area_pins = {p["id"]: p for p in PAGED}
for pid, latlon in json.load(open('place_areas.json')).items():
    if pid not in slugs or pid in _PH: continue
    point = area_pins[pid]
    if latlon != [point['dlat'], point['dlon']]: continue
    path = f'/img/place-areas/{slugs[pid]}.jpg'
    if os.path.isfile('../docs'+path): _AREA_VIEWS[pid] = path
with open('../docs/place-areas.json','w') as out:
    json.dump({'source':_AREA_SOURCE,'ids':sorted(_AREA_VIEWS)},out,separators=(',',':'))

# Keep marks separate so a logo is never presented as a venue photo.
_LOGOS = json.load(open('business_logos.json'))['logos']
with open('../docs/business-logos.json','w') as out:
    json.dump({k:[v['src'],v['page'],bool(v.get('dark'))] for k,v in _LOGOS.items() if k in slugs},out,separators=(',',':'))

def business_logo(pid, name, loading='lazy'):
    mark = _LOGOS.get(pid)
    if not mark: return ''
    tone = ' dark' if mark.get('dark') else ''
    return (f'<img class="business-logo{tone}" src="{e(mark["src"])}" loading="{loading}" decoding="async" '
            f'referrerpolicy="no-referrer" alt="{e(name)} logo" onload="this.classList.add(&quot;ready&quot;);if(this.naturalWidth&lt;1.25*this.naturalHeight)this.classList.add(&quot;square&quot;)" onerror="this.remove()">')

# the same lead pictures for the map's place cards: id -> [picture, page it is on, credit]
json.dump({k: [v['src'], v['page'], v['credit']] for k, v in sorted(_PH.items()) if k in {p['id'] for p in POIS}}, open('../docs/photos.json', 'w'), ensure_ascii=False, separators=(',', ':'))
_CC = {'water': '#2f6f8f', 'food': '#8c4a3a', 'stay': '#7a5a9a', 'nature': '#3f6b4f', 'shops': '#9a7a1c'}
_PAL = ['#c2552d', '#3f8f6b', '#5a8fd0', '#7a5a9a', '#9a7a1c', '#b0456a', '#3f6c9c', '#7a5a3a', '#6b7b84']
_IK = [(r'Marina', '⚓'), (r'Beach', '🏖️'), (r'Boat|launch', '🚤'), (r'Camp|RV', '⛺'), (r'Golf', '⛳'), (r'[Mm]useum|Historic', '🏛️'), (r'Farm', '🚜'), (r'Art', '🎨'), (r'Music', '🎵'), (r'Amusement', '🎡'), (r'Fuel|Gas station', '⛽'), (r'Grocery', '🛒'), (r'Beer distributor', '🍺'), (r'Wine and spirits', '🍷')]
def _ico(p): return next((i for r, i in _IK if re.search(r, p.get('kind', ''))), {'water': '⛵', 'stay': '🛏️', 'nature': '🌲', 'shops': '🛍️'}.get(p['cat'], '🍴'))
_BOAT = {i.get('poi') for s in J('dine')['sections'] for i in s['items']}
_GC = {'restaurants': '#8c4a3a', 'italian-pizza': '#c2552d', 'bars': '#3f6c9c', 'breweries-wineries': '#9a7a1c', 'asian': '#b0456a', 'quick': '#d08a1e', 'breakfast-coffee': '#7a5a3a', 'sweets': '#b65c98', 'other': '#6b7b84'}
_GI = {'restaurants': '🍽️', 'italian-pizza': '🍕', 'bars': '🍺', 'breweries-wineries': '🍷', 'asian': '🥢', 'quick': '🍔', 'breakfast-coffee': '☕', 'sweets': '🍦', 'other': '🍴'}
def _pth(pts, step, close=False):
    q = pts[::step] if len(pts) > 3 * step else pts
    if not close and q[-1] != pts[-1]: q = q + [pts[-1]]
    return 'M' + 'L'.join(f'{x:.0f} {z:.0f}' for x, z in q) + ('Z' if close else '')
_LK = ''.join(_pth(w['o'], 4 if len(w['o']) > 400 else 2, True) for w in sorted(D['water'], key=lambda w: -len(w['o']))[:70] if len(w['o']) >= 12)
_RD = ''.join(_pth(r['p'], 3) for r in D['roads'] if r['k'] in ('hwy', 'main'))
open('../docs/lake.svg', 'w').write(f'<svg xmlns="http://www.w3.org/2000/svg"><defs><path id="lk" d="{_LK}"/><path id="rd" fill="none" stroke-width="1.2" vector-effect="non-scaling-stroke" d="{_RD}"/></defs></svg>')
_tw = lambda p: (lambda t: t.title() if t.isupper() else t)(town(p))
def _pp(id, name, kind, lat=None, lon=None, **kw):
    """A card for something that is not a map pin: an event, a town, a community, a service."""
    d = {'id': id, 'name': name, 'kind': kind, 'cat': kw.pop('cat', 'shops'), 'facts': kw.pop('facts', []), 'dlat': lat, 'dlon': lon,
         'x': None if lat is None else (lon - M['lon0']) * M['kx'], 'z': None if lat is None else -(lat - M['lat0']) * M['kz']}
    d.update(kw); return d
def food_picture(p):
    name = (p.get('kind','') + ' ' + p.get('name','')).lower()
    for key, pattern in [('pizza','pizza|pizzeria'),('cafe','coffee|cafe|bakery'),('burger','burger'),('taco','taco|mexican'),('icecream','ice cream'),('sandwich','deli|sandwich'),('wine','wine'),('beer','brewery|pub'),('noodles','ramen|noodle'),('dining','restaurant|bistro')]:
        if re.search(pattern,name):
            return '/place-art/' + key + '.jpg'
    return '/place-art/table.jpg'

def _card(p, g=None, note='', extra=''):
    col = p.get('col') or _GC.get(g) or _CC.get(p['cat'], '#6b7b84'); ico = _GI.get(g) or _ico(p)
    f = dict(p.get('facts', [])); tw = _tw(p); ph = p.get('ph') or _PH.get(p['id']); has = p.get('x') is not None
    href = p['href'] if 'href' in p else (f'/place/{slugs[p["id"]]}.html' if p['id'] in slugs else f'/?p={p["id"]}')
    maph = p['maph'] if 'maph' in p else f'/?p={p["id"]}'
    rel = ' rel="nofollow noopener"' if href.startswith('http') else ''
    pic = (f'<svg viewBox="{p["x"] - 2400:.0f} {p["z"] - 1500:.0f} 4800 3000" aria-hidden="true" preserveAspectRatio="xMidYMid slice"><use class="rd" href="/lake.svg#rd"/><use class="lk" href="/lake.svg#lk"/><circle cx="{p["x"]:.0f}" cy="{p["z"]:.0f}" r="140" fill="{col}"/></svg>' if has else '') + (p.get('badge') or f'<span class="ico">{ico}</span>')
    # Keep the map underneath each photo. With a logo, the local aerial stays
    # visible while the association image loads, including on offline visits.
    food_art = p['cat']=='food' and not p.get('ph')
    if ph:
        failed = "eventPhotoFallback(this)" if ph.get("event") else "this.parentNode.classList.remove('ph');this.remove()"
        if food_art:
            failed = f"this.onerror=null;this.alt='';this.nextElementSibling.textContent='Category illustration';this.src='{food_picture(p)}'"
        pic += f'<img loading="lazy" referrerpolicy="no-referrer" src="{e(ph["src"])}" alt="{e(ph.get("alt",p["name"]))}" onerror="{failed}"><span class="cr">Photo: {e(ph["credit"])}</span>'
        if cover := ph.get('community_photo'):
            pic += (f'<img class="area-cover" loading="lazy" decoding="async" referrerpolicy="no-referrer" '
                    f'src="{e(cover["src"])}" alt="{e(cover["alt"])}" onload="this.classList.add(\'ready\')" onerror="this.remove()">'
                    f'<span class="cr cover-credit">{e(cover["credit"])}</span>')
        if logo := ph.get('emblem'):
            theme = ' dark' if logo.get('dark') else ' compact' if logo.get('compact') else ''
            pic += (f'<img class="community-logo{theme}" loading="lazy" referrerpolicy="no-referrer" src="{e(logo["src"])}" '
                    f'alt="{e(p["name"])} logo" onload="this.classList.add(\'ready\')" onerror="this.remove()">')
    elif food_art:
        pic += f'<img loading="lazy" src="{food_picture(p)}" alt=""><span class="cr">Category illustration</span>'
    elif p['id'] in _AREA_VIEWS:
        pic += (f'<img class="area-view" loading="lazy" decoding="async" src="{_AREA_VIEWS[p["id"]]}" '
                f'alt="Area around {e(p["name"])} from above" onerror="this.parentNode.classList.remove(&quot;ph&quot;);this.remove()">'
                '<span class="cr">Area view · USDA FSA 2024</span>')
    pic += business_logo(p['id'], p['name'])
    acts = (f'<a href="{e(maph)}">3D map</a>' if maph else '') + (f'<a href="tel:{e(re.sub(r"[^+0-9]", "", f["Phone"]))}">Call</a>' if f.get('Phone') else '') + (f'<a href="{e(p["url"])}" rel="nofollow noopener">{e(p.get("urlLabel") or p.get("urlw", "Website"))}</a>' if p.get('url') else '')
    geo = f' data-la="{p["dlat"]}" data-lo="{p["dlon"]}" data-x="{p["x"]:.0f}" data-z="{p["z"]:.0f}"' if has else ''
    if p.get('start'):
        geo += f' data-start="{e(p["start"])}" data-end="{e(p["end"])}" data-music="{int(bool(p.get("music")))}"'
    if p.get('dates'): geo+=' data-dates="'+','.join(p['dates'])+'"'
    pcl = 'pic' + (' ph' if ph or food_art or p['id'] in _AREA_VIEWS else '') + ('' if has else ' np')
    return (f'<li class="fc" id="f-{e(p["id"])}" data-g="{g or ''}" data-t="{e(tw)}" data-n="{e((p["name"] + " " + p["kind"] + " " + f.get("Serves", "") + " " + f.get("Address", "") + " " + p.get("sub", "") + " " + tw).lower())}"{geo}{" data-b=1" if p["id"] in _BOAT else ""}>'
            + (f'<a class="{pcl}" href="{e(href)}"{rel} tabindex="-1" aria-hidden="true">{pic}</a>' if href else f'<span class="{pcl}">{pic}</span>')
            + f'<div class="bd"><h3>' + (f'<a href="{e(href)}"{rel}>{e(p["name"])}</a>' if href else f'<span>{e(p["name"])}</span>') + f'</h3><p class="k">{e(p["kind"])}{" · " + e(tw) if tw else ""}{", " + e(p["region"]) if tw and p.get("region") else ""}<span class="dist"></span></p>'
            + (f'<p class="ad">{e(f["Address"])}</p>' if f.get('Address') else '') + (f'<p class="ad">{e(p["sub"])}</p>' if p.get('sub') else '') + (f'<p class="ad">Serves {e(f["Serves"])}</p>' if f.get('Serves') else '') + ('<p class="bt">Arrive by boat</p>' if p['id'] in _BOAT else '')
            + (f'<p class="nt">{e(p["notice"])}</p>' if p.get('notice') else '')
            + (f'<p class="nt">{e(note or p.get("note", ""))}</p>' if note or p.get('note') else '') + extra + (f'<div class="ac">{acts}</div>' if acts else '') + '</div></li>')

BY = {p['id']: p for p in POIS}
NAV = [('marinas', 'Marinas'), ('public-access', 'Public beaches and boat launches'), ('dock-and-dine', 'Dock and dine'), ('restaurants', 'Restaurants and bars'),
       ('places-to-stay', 'Places to stay'), ('things-to-do', 'Things to do'), ('hiking-and-outdoors', 'Hiking and outdoors'), ('winter', 'Winter: ice fishing, snowmobiling, skiing'), ('fishing', 'Fishing'), ('boating-rules', 'Boating rules'),
       ('history', 'History'), ('events', 'Events'), ('beer-wine-trail', 'Beer and wine trail')]
if os.path.exists('../docs/market.json'): NAV += [('real-estate', 'Real estate market'), ('homes-for-sale', 'Homes for sale')]
NAV += [('local-businesses', 'Local shops and services'), ('groceries-beer-and-liquor', 'Groceries, beer and liquor'), ('gas-prices', 'Gas prices and stations'), ('utilities-and-services', 'Utilities and services'), ('boat-rentals', 'Boat rentals and tours'), ('coves-and-islands', 'Coves, islands and points'), ('waterfront-dining', 'By the water'), ('communities', 'Lake communities'), ('towns', 'Towns')]
PARKS = {p['poi']: p for p in J('parks')['parks']}
exec(open('profiles.py').read())
exec(open('service_pages.py').read())
for p in PAGED:
    f = dict(p['facts'])
    rows = ''.join(f'<dt>{e(k)}</dt><dd>{e(v)}</dd>' for k,v in p['facts'] if k not in ('Hours','Address'))
    if p.get('url'): rows += f'<dt>Website</dt><dd><a href="{e(p["url"])}" rel="nofollow noopener">{e(re.sub(r"^https?://(www\.)?", "", p["url"]).rstrip("/"))}</a></dd>'
    if p.get('sources'): rows += ('<dt>Source check</dt><dd>' + e(p['checked']) + ' · ' if p.get('checked') else '<dt>Source</dt><dd>') + ', '.join(f'<a href="{e(v["url"])}">{e(v["name"])}</a>' for v in p['sources']) + '</dd>'
    pk = PARKS.get(p['id'])
    ph = _PH.get(p['id'])
    # more pictures, each shown from the place's own website with a credit that links to the page it is on; one that fails to load is dropped
    gal = _GAL.get(p['id'], [])
    if not ph and gal and gal[0].get('cc'): ph, gal = gal[0], gal[1:]          # no picture of its own: the first Commons photograph leads the page
    own = sorted({g['credit'] for g in gal if not g.get('cc')}); cc = any(g.get('cc') for g in gal)
    galh = ('<h2>Photos</h2><div class="gal">' + ''.join(f'<figure><img loading="lazy" referrerpolicy="no-referrer" src="{e(g["src"])}" alt="{e(p["name"])}, photo {i + 2 if ph else i + 1}" onerror="var f=this.parentNode,d=f.parentNode;f.remove();if(!d.children.length){{d.previousElementSibling.remove();d.nextElementSibling.remove();d.remove()}}"><a class="pc{' cc' if g.get("cc") else ''}" href="{e(g["page"])}" rel="nofollow noopener">Photo: {e(g["credit"])}</a></figure>' for i, g in enumerate(gal))
            + '</div><p class="fine">' + (f'Photographs credited to {e(" and ".join(own))} are shown from that website and belong to that business. ' if own else '') + ('Photographs credited with a Creative Commons or public-domain licence (from Wikimedia Commons or Flickr) are used under the licence named in the credit, which links to the source. ' if cc else '')
            + f'Run the place and want one changed or removed? <a href="/?p={e(p["id"])}&amp;claim">Claim or correct this listing</a>.</p>') if gal else ''
    render_profile(p,rows,pk,ph,galh)
# ---- guides
def listing(ps, note=None): return '<ul class="fg">' + ''.join(_card(p, None, note(p) if note else '') for p in ps) + '</ul>'
def srcs(d): return ('<p class="fine">Sources: ' + ', '.join(f'<a href="{e(s["url"])}" rel="nofollow noopener">{e(s["n"])}</a>' for s in d.get('sources', [])) + f'. Checked {e(d.get("updated", ""))}.</p>') if d.get('sources') else ''
def sections(d):
    o = ''
    for s in d['sections']:
        o += f'<h2>{e(s["title"])}</h2>' + (f'<p>{e(s["text"])}</p>' if s.get('text') else '')
        its = s.get('items', []); pc = [i for i in its if i.get('poi') in slugs]; ot = [i for i in its if i.get('poi') not in slugs]
        if pc: o += '<ul class="fg">' + ''.join(_card(BY[i['poi']], None, i.get('note', '')) for i in pc) + '</ul>'
        if ot: o += '<ul class="l">' + ''.join(f'<li>{(f"""<a href="{e(i["url"])}" rel="nofollow noopener">{e(i["n"])}</a>""" if i.get("url") else "<b>" + e(i["n"]) + "</b>")}<small>{e(i.get("note", ""))}</small></li>' for i in ot) + '</ul>'
    return o
_CRD = json.load(open('../docs/img/credits.json'))['photos']; _HIMG = ['lake-dawn', 'lake-shore', 'lake-mist', 'lake-dusk', 'lacawac']
def hero(k, kick, title, desc, btns):
    c = _CRD[k]; return f'<div class="hero"><img src="/img/{k}.jpg" alt=""><div class="in"><div class="kick">{e(kick)}</div><h1>{e(title)}</h1><p>{e(desc)}</p>{btns}</div><a class="pc" href="{e(c["source"])}" rel="noopener">Photo: {e(c["artist"].split(" from ")[0])}, {e(c["licence"])}</a></div>'
GDESC = {}
_gimg = lambda sl: _HIMG[zlib.crc32(sl.encode()) % len(_HIMG)]
def maphero(x, z, kick, title, desc, btns):
    return f'<div class="hero map"><svg viewBox="{x - 6000:.0f} {z - 1150:.0f} 12000 4400" aria-hidden="true" preserveAspectRatio="xMidYMid slice"><use class="rd" href="/lake.svg#rd"/><use class="lk" href="/lake.svg#lk"/><circle cx="{x:.0f}" cy="{z:.0f}" r="170" fill="#f08a5d" stroke="#fff" stroke-width="50"/></svg><div class="in"><div class="kick">{e(kick)}</div><h1>{e(title)}</h1><p>{e(desc)}</p>{btns}</div></div>'
def pinq(ps):
    """The map link that shows just these places: ?pins=id,id for a short list, ?show=cat when they are one whole category's worth."""
    ids = list(dict.fromkeys(p['id'] for p in ps if p.get('id') in BY and p.get('cat') in ('water', 'food', 'stay', 'nature', 'shops', 'everyday', 'community')))
    if not ids or len(ids) < len(ps) * .6: return ''
    if len(ids) <= 90: return '?pins=' + ','.join(ids)
    cs = {BY[i]['cat'] for i in ids}
    return '?show=' + cs.pop() if len(cs) == 1 else ''
def secq(d): return pinq([BY[i['poi']] for s in d['sections'] for i in s.get('items', []) if i.get('poi') in BY])
def guide(sl, title, desc, body, mapq='', path=None, top=None, ptitle=None, mapw=None):
    mapw = mapw or ('See these on the map' if mapq else 'Open the 3D map')      # the button says what it does: a guide with places opens the map on them
    btns = f'<a class="btn" href="/{mapq}">{e(mapw)}</a><a class="btn ghost" href="/guide/">All guides</a>'
    if not path: GDESC[sl] = desc
    page(path or f'guide/{sl}.html', ptitle or f'{title} | Lake Wallenpaupack map', desc, (top(btns) if top else hero(_gimg(sl), 'Guide', title, desc, btns)) + body, kick='', mapb=(mapq, mapw) if mapq else None)
cat = lambda c, kinds=None: [p for p in PAGED if p['cat'] == c and (kinds is None or p['kind'] in kinds)]
_marina_call = lambda: cardguide('marinas', 'Marinas on Lake Wallenpaupack', 'Every marina on Lake Wallenpaupack with its address, phone and website, and a traced layout of its docks on the 3D map.', [('marinas', 'Marinas', cat('water', ('Marina',))), ('boat-services', 'Boat dealers and services', cat('water', ('Boat dealer','Boat service')))], 'Search marinas', _PFINE)
d = J('access'); guide('public-access', 'Public beaches and boat launches on Lake Wallenpaupack', d['intro'], sections(d) + f'<p class="fine">{e(d["fine"])}</p>' + srcs(d), mapq=secq(d))
d = J('dine'); guide('dock-and-dine', 'Dock and dine on Lake Wallenpaupack', d['intro'], sections(d) + f'<p class="fine">{e(d["fine"])}</p>' + srcs(d), mapq=secq(d))
FOODG = [('restaurants', 'Restaurants', ('Restaurant', 'American restaurant', 'Comfort food restaurant', 'Buffet restaurant', 'Seafood restaurant', 'French restaurant', 'German restaurant', 'Polish restaurant', 'Vegan restaurant', 'Vegetarian restaurant', 'Wood-fired grill', 'Food and drink')),
    ('italian-pizza', 'Italian and pizza', ('Italian restaurant', 'Pizza restaurant')),
    ('bars', 'Bars, pubs and grills', ('Bar', 'Bar and grill restaurant', 'Pub', 'Dive bar', 'Beer bar', 'Wine bar', 'Gastropub', 'Bar and grill', 'Seasonal lakeside bar and grill', 'Tavern', 'Indoor golf and taproom')),
    ('breweries-wineries', 'Breweries and wineries', ('Brewery', 'Brewpub', 'Winery')),
    ('asian', 'Chinese, sushi and other Asian', ('Chinese restaurant', 'Vietnamese restaurant', 'Sushi restaurant', 'Asian restaurant', 'Asian buffet restaurant')),
    ('quick', 'Barbecue, burgers, delis and quick bites', ('Barbecue restaurant', 'Burger restaurant', 'Hot dog restaurant', 'Taco restaurant', 'Fast food restaurant', 'Quick bite', 'Sandwich shop', 'Delicatessen', 'Italian deli', 'Food truck stand', 'Food truck')),
    ('breakfast-coffee', 'Breakfast, coffee and bakeries', ('Diner', 'Breakfast and brunch restaurant', 'Cafe', 'Café', 'Coffee shop', 'Bagel shop', 'Bakery', 'Bubble tea shop', 'Chocolate factory and cafe')),
    ('sweets', 'Ice cream and sweets', ('Ice cream shop', 'Candy store', 'Chocolatier', 'Pretzel shop'))]
_food = cat('food'); _used = {k for g in FOODG for k in g[2]}
# a place typed only as "Restaurant" (or the like) is sorted by, in order: a hand entry backed by its own website (food_groups.json),
# what the map data says it serves, then a plain word in its name; with none of those it stays under Restaurants
_HAND = {k: v['group'] for k, v in json.load(open('food_groups.json'))['groups'].items()} if os.path.exists('food_groups.json') else {}
_SERVES = [('italian-pizza', r'pizza|italian'), ('asian', r'chinese|vietnamese|japanese|sushi|thai|asian'), ('breakfast-coffee', r'donut|coffee|breakfast|bagel'), ('quick', r'burger|sandwich|hot ?dog|taco|chicken|barbecue|bbq'), ('sweets', r'ice.cream|frozen yogurt')]
_NAME = [('italian-pizza', r'pizza|italian'), ('bars', r'bar (&|and) grill|tavern|saloon'), ('sweets', r'ice cream'), ('quick', r'\btaco|\bdeli\b')]
def _group(p):
    if p['id'] in _HAND: return _HAND[p['id']]
    if p['kind'] in ('Restaurant', 'Quick bite', 'Food and drink'):
        sv = dict(p.get('facts', [])).get('Serves', '')
        for g, rx in _SERVES:
            if sv and re.search(rx, sv, re.I): return g
        for g, rx in _NAME:
            if re.search(rx, p['name'], re.I): return g
    return next((sl_ for sl_, t, ks in FOODG if p['kind'] in ks), 'other')
_fg = [(sl_, t, [p for p in _food if _group(p) == sl_]) for sl_, t, ks in FOODG] + [('other', 'Other food and drink', [p for p in _food if _group(p) == 'other'])]
_fg = [g for g in _fg if g[2]]
_towns = {}
for p in _food:
    if _tw(p): _towns[_tw(p)] = _towns.get(_tw(p), 0) + 1
_TL = [t for t in D['towns'] if t['k'] == 'town' and t['n'] in ('Hawley', 'Honesdale', 'Greentown', 'Hamlin', 'Newfoundland', 'Waymart', 'Beach Lake', 'Blooming Grove', 'Mount Cobb')]
_VB = f'{M["xmin"]:.0f} {M["zmin"]:.0f} {M["xmax"] - M["xmin"]:.0f} {M["zmax"] - M["zmin"]:.0f}'; _VW = M['xmax'] - M['xmin']
_FJS = r"""(()=>{const $=s=>document.querySelector(s),C=[...document.querySelectorAll('.fc')],S=[...document.querySelectorAll('.fs')],D=new Map([...document.querySelectorAll('#fd circle')].map(c=>[c.dataset.id,c]));
const map=$('#fmap'),FULL=map.getAttribute('viewBox').split(' ').map(Number),AR=FULL[2]/FULL[3];let g='',boat=false,vb=FULL.slice(),raf=0;const W=($('#fcount').dataset.w||'place|places').split('|');
function paint(){map.setAttribute('viewBox',vb.join(' '));const unit=Math.max(vb[2]/(map.clientWidth||360),vb[3]/(map.clientHeight||300));D.forEach(c=>c.setAttribute('r',unit*4.8));map.style.setProperty('--fs',unit*11+'px')}
addEventListener('resize',paint);
function view(t){cancelAnimationFrame(raf);const a=vb.slice(),t0=performance.now();if(matchMedia('(prefers-reduced-motion:reduce)').matches){vb=t.slice();return paint()}
 (function st(n){const k=Math.max(0,Math.min(1,(n-t0)/450)),q=k*(2-k);vb=a.map((v,i)=>v+(t[i]-v)*q);paint();if(k<1)raf=requestAnimationFrame(st)})(t0)}
function run(){const q=$('#fq').value.trim().toLowerCase(),t=$('#ft').value;let n=0,x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;
 C.forEach(c=>{const ok=(!g||c.dataset.g===g)&&(!t||c.dataset.t===t)&&(!boat||c.dataset.b)&&(!q||c.dataset.n.includes(q));c.hidden=!ok;const d=D.get(c.id.slice(2));if(d)d.style.display=ok?'':'none';
  if(ok){n++;if(!c.dataset.x)return;const x=+c.dataset.x,z=+c.dataset.z;x0=Math.min(x0,x);x1=Math.max(x1,x);z0=Math.min(z0,z);z1=Math.max(z1,z)}});
 S.forEach(s=>{const k=s.querySelectorAll('.fc:not([hidden])').length;s.hidden=!k;s.querySelector('h2 span').textContent=k});
 $('#fcount').textContent=n?n+' '+W[n>1?1:0]+(g||t||boat||q?(n>1?' match':' matches'):''):'Nothing matches. Try another word or clear the filters.';$('#fx').hidden=!(g||t||boat||q);
 if(!n||!(g||t||boat||q)||x0>x1)return view(FULL);let w=Math.max(x1-x0,2500)*1.35,h=Math.max(z1-z0,2500)*1.35;if(w/h>AR)h=w/AR;else w=h*AR;view([(x0+x1)/2-w/2,(z0+z1)/2-h/2,w,h])}
$('#fq').addEventListener('input',run);$('#ft').addEventListener('change',run);
$('#fch').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if('b' in b.dataset){boat=!boat;b.setAttribute('aria-pressed',boat)}else{g=b.dataset.g;document.querySelectorAll('#fch button[data-g]').forEach(x=>x.setAttribute('aria-pressed',x===b))}run()});
$('#fx').addEventListener('click',()=>{g='';boat=false;$('#fq').value='';$('#ft').value='';document.querySelectorAll('#fch button').forEach(x=>x.setAttribute('aria-pressed',x.dataset.g===''));run()});
function go(id){const c=document.getElementById('f-'+id);if(!c)return;c.scrollIntoView({behavior:'smooth',block:'center'});c.classList.add('hot');setTimeout(()=>c.classList.remove('hot'),2200)}
$('#fd').addEventListener('click',e=>{const c=e.target.closest('circle');if(c)go(c.dataset.id)});
$('#fd').addEventListener('pointerover',e=>{const c=e.target.closest('circle');$('#ftip').textContent=c?c.dataset.n:''});$('#fd').addEventListener('pointerout',()=>{$('#ftip').textContent=''});
C.forEach(c=>{const d=D.get(c.id.slice(2));if(!d)return;c.addEventListener('pointerenter',()=>{d.classList.add('on');d.parentNode.appendChild(d)});c.addEventListener('pointerleave',()=>d.classList.remove('on'))});
const nb=$('#fnear');if(!navigator.geolocation)nb.hidden=true;nb.addEventListener('click',()=>{nb.textContent='Finding you…';navigator.geolocation.getCurrentPosition(p=>{const la=p.coords.latitude,lo=p.coords.longitude,R=3958.8,rad=Math.PI/180;
 C.forEach(c=>{if(!c.dataset.la){c._d=1e9;return}const a=+c.dataset.la,b=+c.dataset.lo,h=Math.sin((a-la)*rad/2)**2+Math.cos(a*rad)*Math.cos(la*rad)*Math.sin((b-lo)*rad/2)**2;c._d=2*R*Math.asin(Math.sqrt(h));c.querySelector('.dist').textContent=' · '+(c._d<10?c._d.toFixed(1):Math.round(c._d))+' mi'});
 S.forEach(s=>{const u=s.querySelector('ul');[...u.children].sort((a,b)=>a._d-b._d).forEach(c=>u.appendChild(c))});nb.textContent='Nearest first';nb.setAttribute('aria-pressed','true')},()=>{nb.textContent='Location not available'},{maximumAge:6e5,timeout:1e4})});
const h=location.hash.slice(1),hb=h&&document.querySelector('#fch button[data-g="'+h+'"]');if(hb)hb.click();else run()})();"""
def cardguide(sl, title, desc, groups, ask, fine, boat=False, mapq='', pre='', notes=None, noun='place|places', keep=False, **gk):
    groups = [g for g in groups if g[2] or (sl=='events' and g[0]=='on-now')]; allp = [p for g in groups for p in g[2]]; n = len(allp); tw = {}; notes = notes or {}
    mapq = mapq or pinq(allp)
    if not mapq and sl == 'things-to-do': mapq = '?show=nature'      # too many, of mixed kinds, to list in a link: the parks and sights category covers most of them
    for i, g in enumerate(groups): _GC.setdefault(g[0], _PAL[i % len(_PAL)])
    for p in allp:
        if _tw(p): tw[_tw(p)] = tw.get(_tw(p), 0) + 1
    shopping_tip = '<p class="snl"><a href="/guide/antique-shops-near-lake-wallenpaupack.html">Follow the antique trail →</a><a href="/guide/route-6-artisan-trail.html">Route 6 Artisan Trail →</a><a href="/?shopping">See shops in 3D</a></p>'
    filters = _FJS
    if sl == 'events':
        filters = filters.replace('(!g||c.dataset.g===g)', '!c.dataset.past&&(window.calendarMatches?window.calendarMatches(c,g):(!g||c.dataset.g===g))')
    guide(sl, title, desc, pre +
      f'<div class="ff"><input type="search" id="fq" placeholder="{e(ask)}" aria-label="Search"><select id="ft" aria-label="Town"{"" if len(tw) > 1 else " hidden"}><option value="">All towns</option>'
      + ''.join(f'<option value="{e(t)}">{e(t)} · {c}</option>' for t, c in sorted(tw.items(), key=lambda kv: (-kv[1], kv[0]))) + '</select><button type="button" id="fnear">Nearest to me</button></div>'
      f'<div class="fch" id="fch"><button type="button" data-g="" aria-pressed="true">All · {n}</button>' + (''.join(f'<button type="button" data-g="{s}" aria-pressed="false"><i style="background:{_GC[s]}"></i>{e(t)} · {len(l)}</button>' for s, t, l in groups) if len(groups) > 1 else '')
      + (f'<button type="button" data-b aria-pressed="false">Arrive by boat · {sum(1 for p in allp if p["id"] in _BOAT)}</button>' if boat else '') + ('<button type="button" data-g="music" aria-pressed="false">Live music · 0</button>' if sl=='events' else '') + '</div>'
      f'<div class="fl"><div class="fmw"><svg id="fmap" viewBox="{_VB}" style="--fs:{_VW / 30:.0f}px" role="img" aria-label="Map of what is listed"><use class="rd" href="/lake.svg#rd"/><use class="lk" href="/lake.svg#lk"/>'
      + ''.join(f'<text x="{t["x"]:.0f}" y="{t["z"] - _VW / 60:.0f}">{e(t["n"])}</text>' for t in _TL)
      + '<g id="fd">' + ''.join(f'<circle data-id="{e(p["id"])}" data-n="{e(p["name"])}" cx="{p["x"]:.0f}" cy="{p["z"]:.0f}" r="{_VW / 130:.0f}" fill="{_GC[s]}"><title>{e(p["name"])}</title></circle>' for s, t, l in groups for p in l if p.get('x') is not None) + '</g></svg>'
      f'<p id="fcount" data-w="{e(noun)}" aria-live="polite"></p><small><span id="ftip"></span></small> <button type="button" id="fx" hidden style="font:inherit;font-size:15px;background:none;border:0;color:var(--acc);text-decoration:underline;cursor:pointer;padding:0">Clear filters</button></div><div>'
      + ''.join(f'<section class="fs" data-g="{s}"><h2 id="{s}">{e(t)} · <span>{len(l)}</span></h2>{shopping_tip if sl == 'things-to-do' and s == 'shopping' else ''}<ul class="fg">{"".join(_card(p, s, notes.get(p["id"], "")) for p in (l if keep else sorted(l, key=lambda p: p["id"] not in _PH)))}</ul></section>' for s, t, l in groups) + '</div></div>'
      + fine + f'<script>{filters}</script>', mapq, **gk)
_PFINE = '<p class="fine">A photograph on a card is shown from that place\'s own website and belongs to them; the credit names the site. Run the place and want it changed or removed? Open it on the map and choose “Claim or correct it”. Other cards show a small map of where the place is. Places and their types come from OpenStreetMap and Overture Maps.</p>'
_marina_call()
# the lake's own coves, islands and points (docs/lake-areas.json, also used by docs/areas.js on the map)
_LA = J('lake-areas'); _lap = [(a, _pp('a-' + a['id'], a['n'], 'Upper end of the lake' if a['k'] == 'Upper end' else a['k'], a['lat'], a['lon'], cat='water', note=a['note'], href=f'/?area={a["id"]}', maph=f'/?area={a["id"]}', badge='<span class="ico">🏝️</span>' if a['k'] == 'Island' else '<span class="ico">🌊</span>', ph={'src': f'/img/areas/{a["id"]}.jpg', 'credit': _LA['credit']})) for a in _LA['areas']]
cardguide('coves-and-islands', 'Coves, islands and points on Lake Wallenpaupack', "Martin's Cove, Walt's Cove, Party Cove, the four islands and the points: where each one is on Lake Wallenpaupack, what it is known for, and a picture from the air.",
    [(s_, t_, [p for a, p in _lap if a['k'] in k_]) for s_, t_, k_ in (('coves', 'Coves', ('Cove',)), ('islands', 'Islands', ('Island',)), ('points', 'Points and the upper end', ('Point', 'Upper end')))], 'Search coves and islands',
    f'<p class="fine">{e(_LA["fine"])} Aerial photographs: US Department of Agriculture, 2022 (public domain), brightened.</p>' + srcs(_LA), mapq='?areas=1', mapw='See them on the map', noun='spot|spots', keep=True)
_RLINK = '<p class="snl" data-event-end="2027-01-31"><a href="/guide/restaurant-month.html">Restaurant Month · Explore 18 specials on the map →</a></p>' if TODAY <= '2027-01-31' else ''
_n = len(_food)
cardguide('restaurants', 'Restaurants and bars around Lake Wallenpaupack', f'{_n} places to eat and drink around the lake, in Hawley, Honesdale, Greentown, Lake Ariel and along Route 507 and Route 6. Search by name or food, filter by type or town, and tap a dot on the map to find a place.',
      _fg, 'Search by name or food, e.g. pizza',
      '<p class="fine">A photograph on a card is shown from that restaurant\'s own website and belongs to them; the credit names the site. Run the place and want it changed or removed? Open it on the map and choose “Claim or correct it”. Other cards show a small map of where the place is. Grouped by the type each place is listed under in OpenStreetMap and Overture Maps. A place listed only as "Restaurant" is sorted by what the map data says it serves or by its name, and stays under Restaurants when neither says.</p>', boat=True, pre=_RLINK)
def _bykind(ps, G):
    out = [(s, t, [p for p in ps if re.search(r, p['kind'])]) for s, t, r in G]; used = {p['id'] for g in out for p in g[2]}
    seen = set(); out = [(s, t, [p for p in l if not (p['id'] in seen or seen.add(p['id']))]) for s, t, l in out]
    return out + [('other', 'More', [p for p in ps if p['id'] not in used])]
CAMPING = ('Campground', 'RV park', 'Equestrian campground')
cardguide('places-to-stay', 'Places to stay near Lake Wallenpaupack', f'{len(cat("stay"))} hotels, inns, lodges, cabins and campgrounds around Lake Wallenpaupack. Search by name, filter by type or town, and tap a dot on the map.',
    _bykind(cat('stay'), [('hotels', 'Hotels, resorts and lodges', r'(?i)hotel|resort|lodg'), ('inns', 'Inns, motels and B&Bs', r'Inn|Motel|Bed and breakfast|Guest'), ('cabins', 'Cabins and rentals', r'Cabin|Cottage|Chalet|rental|Rental'), ('camping', 'Campgrounds and RV parks', '^('+'|'.join(CAMPING)+')$')]),
    'Search places to stay', _PFINE,
    pre='<p>Looking for a <a href="/guide/things-to-do.html#camps">summer camp or group retreat</a>?</p>')
_COLDNOW = datetime.date.today().month in (11, 12, 1, 2, 3)
_TDG = [('parks', 'Parks, trails and nature', r'(?i)park|nature|trail|picnic|waterfall|viewpoint|forest|wildlife sanctuary|wildlife refuge|natural area|protected land'), ('museums', 'Museums and history', r'[Mm]useum|Historic'), ('arts', 'Arts and music', r'(?i)art|music|theat|cinema|entertainment|event venue|comedy|dance club|glass blowing'), ('farms', 'Farms', r'Farm|Orchard'), ('golf', 'Golf', r'Golf'), ('fun', 'Amusements, animals and stables', r'(?i)amusement|bowling|sport|stable|zoo|rail bike|fairground')]
_SKI = ('winter', 'Skiing and sledding', r'(?i)\bski')
# the season decides the order: indoors and winter sports lead from November to March, the outdoors the rest of the year
_TDG = ([_SKI] + [_TDG[i] for i in (1, 2, 0, 3, 4, 5)]) if _COLDNOW else (_TDG + [_SKI])
_TDG += [('camps','Summer camps and group retreats',r'^(Summer camp|Scout camp|Group camp|Camp and retreat center|Youth group campground)$'),
         ('communities','Private communities',r'^Private (camping )?community$')]
_tdp = [p for p in cat('nature') + [p for p in POIS if p['cat'] != 'nature' and re.search(r'Ski resort', p.get('kind', ''))] if 'Tanglwood' not in p['name']]  # Tanglwood: no site of its own and not confirmed as operating
_tdw = re.compile(r'Golf|Amusement|Zoo|Fairground|Picnic|Stable')
_plans = J('plans')
_antiques = next(p for p in _plans['plans'] if p['id']=='antiques')
_shop_notes = {s['poi']:s['note'] for s in _antiques['stops'] + _plans['shopping']}
_shopping = [BY[pid] for pid in _shop_notes]
_tdp = [p for p in _tdp if p['id'] not in _shop_notes]
_tdgroups = _bykind(_tdp, _TDG)
# Assign the existing palette before inserting the shopping filter. The business directory
# uses this same fragment for shopping centers and keeps its own color.
for _i, _g in enumerate(g for g in _tdgroups if g[2]):
    _GC.setdefault(_g[0], _PAL[_i % len(_PAL)])
_GC['shopping'] = '#a44421'
_tdgroups.insert(1, ('shopping', 'Shopping', _shopping))
_shoplinks = ('<p class="snl"><a href="#shopping">Shopping</a>'
              '<a href="/guide/antique-shops-near-lake-wallenpaupack.html">Antique trail · Hawley to Honesdale →</a>'
              '<a href="/guide/route-6-artisan-trail.html">Route 6 Artisan Trail →</a><a href="/?shopping">Shopping in 3D</a><a href="/guide/local-businesses.html">Full business directory</a></p>')
cardguide('things-to-do', 'Things to do around Lake Wallenpaupack', ('Shopping, antiques, museums, galleries, music, winter sports, parks and farms around the lake.' if _COLDNOW else 'Shopping, antiques, golf, parks, museums, galleries, farms and historic sites around the lake.') + ' Search by name, filter by type or town, and tap a dot on the map.',
    _tdgroups, 'Search things to do', _PFINE, keep=False, pre=_shoplinks + ('<p><a class="btn" href="/guide/winter.html">❄️ Winter: Winterfest, the Santa train, axe throwing, golf simulators, ice fishing and skiing</a></p>' if _COLDNOW else ''),
    notes=_shop_notes | {p['id']: 'Mainly a warm-weather outing. Check that it is open before going.' for p in _tdp if _COLDNOW and (_tdw.search(p.get('kind', '')) or (p.get('kind') == 'Farm' and not re.search(r'Maple|Tree', p['name'])))})
del _GC['shopping']
d = J('winter')
def _wc(it, gi, ii, ic):
    q = BY.get(it.get('poi')); la, lo = (q['dlat'], q['dlon']) if q else (it.get('lat'), it.get('lon'))
    return _pp(f'w-{gi}-{ii}', it['n'], it.get('kind', ''), la, lo, cat='nature', badge=f'<span class="ico">{ic}</span>', note=it.get('note', ''), url=it.get('url'), urlw=it.get('link', 'Source'),
               href=(f'/place/{slugs[q["id"]]}.html' if q and q['id'] in slugs else it.get('url', '')), maph=f'/?p={q["id"]}' if q else None, **({'ph': _PH[q['id']]} if q and q['id'] in _PH else {}))
cardguide('winter', 'Winter at Lake Wallenpaupack: ice fishing, snowmobiling and skiing', 'What to do around Lake Wallenpaupack in winter: Hawley Winterfest and the Santa train, indoor axe throwing, golf simulators and bowling, then ice fishing, snowmobile trails, cross-country skiing, skating, sledding and the nearest ski hill, each from the place that runs it.',
    [(g['id'], g['title'], [_wc(it, gi, ii, g['icon']) for ii, it in enumerate(g['items'])]) for gi, g in enumerate(d['groups'])], 'Search winter activities', f'<p class="fine">{e(d["fine"])}</p>' + srcs(d), noun='idea|ideas', keep=True,
    pre='<h2>How thick is thick enough?</h2><div class="st">' + ''.join(f'<div><b>{e(a)}</b><span>{e(b)}</span></div>' for a, b in d['ice']['tiles'])
        + f'</div><p class="fine" style="margin-top:8px">General guidance from the <a href="{e(d["ice"]["source"]["url"])}" rel="nofollow noopener">{e(d["ice"]["source"]["n"])}</a>, which also says never to assume ice is safe. Nobody measures the ice on Lake Wallenpaupack.</p>')
d = J('outdoors'); guide('hiking-and-outdoors', 'Hiking and the outdoors at Lake Wallenpaupack', 'Where to hike and get outside around Lake Wallenpaupack, from the organisations that look after each place.', sections(d) + f'<p class="fine">{e(d["fine"])}</p>' + srcs(d), mapq=secq(d) or '?open=trails')
d = J('boating'); guide('boating-rules', 'Boating rules on Lake Wallenpaupack', d['intro'], sections(d) + f'<p class="fine">{e(d["fine"])}</p>' + srcs(d), mapq='?open=boating', mapw='See the boating rules on the map')
HS = J('history')
_history_media = json.load(open('history_photos.json'))
_archive = _history_media['archive']
_landmark_photos = _history_media['landmarks']
for _site, _photo in [('dam-overlook','dam'), ('wilsonville','wilsonville')]:
    _landmark_photos[_site] = {'src':'/img/history/'+_photo+'.jpg','credit':'Wikimedia Commons'}

def archive_item(photo):
    src = '/img/history/' + photo['id'] + '.jpg'
    return (f'<figure class="archive-photo"><a class="archive-open" href="{src}" aria-label="View photo of {e(photo["title"])}">'
            f'<img src="{src}" alt="{e(photo["alt"])}"><span aria-hidden="true">⤢</span></a>'
            f'<figcaption><strong>{e(photo["title"])}</strong><small>{e(photo["date"])}</small>'
            f'<p>{e(photo["caption"])}</p><a href="{src}" target="_blank" rel="noopener">Open full size ↗</a>'
            f'<a href="{e(photo["source"])}" target="_blank" rel="noopener">Wikimedia Commons ↗</a></figcaption></figure>')

def history_top(_):
    return f"""
<section class="history-feature" id="archive">
  <div class="history-copy"><div class="kick">Photo archive</div>
    <h1>The history of Lake Wallenpaupack</h1>
    <p>Before the lake opened in 1926, a creek ran through a valley of farms, mills and homes. Start in Wilsonville, the village that stood in the path of the water.</p>
    <div class="history-actions"><a class="btn" href="/?history">Map the landmarks</a><a class="btn ghost" href="/?old">Compare old maps</a></div>
  </div>
  {archive_item(_archive[0])}
</section>
<div class="history-strip">{''.join(archive_item(f) for f in _archive[1:])}</div>
<dialog id="photo-view" aria-labelledby="archive-title">
  <div class="viewer-tools"><button type="button" data-step="-1" aria-label="Previous photo">←</button>
  <span id="archive-count"></span><button type="button" data-step="1" aria-label="Next photo">→</button>
  <button type="button" id="archive-close" autofocus>Close ×</button></div>
  <figure id="archive-current" aria-live="polite"></figure>
</dialog>
<nav class="history-jumps" aria-label="Explore lake history">
  <a href="#landmarks">Landmarks</a><a href="#timeline">Lake timeline</a><a href="/guide/discover-the-lake.html">Discover the Lake</a><a href="#markers">State markers</a><a href="/guide/">All guides</a>
</nav>"""

def history_era(era, index):
    rows = ''
    for item in era['items']:
        sources = ', '.join(f'<a href="{e(ref["u"])}" rel="nofollow noopener">{e(ref["n"])}</a>' for ref in item['src'])
        rows += f'<li><b>{e(item["y"])}</b><div>{e(item["text"])}<small>Sources · {sources}</small></div></li>'
    return f'<section class="history-era" id="era-{index}"><h3>{e(era["t"])}</h3><ol class="tl">{rows}</ol><a href="#timeline">↑ Back to timeline</a></section>'

hist = ('<nav class="history-jumps" aria-label="Choose an era">' +
        ''.join(f'<a href="#era-{i}">{e(era["t"])}</a>' for i,era in enumerate(HS['eras'])) + '</nav>' +
        ''.join(history_era(era,i) for i,era in enumerate(HS['eras'])) + f'<p class="fine">{e(HS["fine"])}</p>')
def historic_card(r, marker=False):
    href='/?history='+r['id']
    poi=r.get('poi')
    coords=(BY[poi]['dlat'],BY[poi]['dlon']) if poi else (r['lat'],r['lon'])
    kind='Historical landmark' if poi else 'Former site · approximate location'
    if marker:
        kind=r.get('location','State marker')+' · Dedicated '+r['year']
    note='This marker may no longer be standing.' if r.get('missing') else r.get('note','')
    links=[]
    if poi in slugs: links.append(f'<a href="/place/{slugs[poi]}.html">Place details</a>')
    if r.get('source'): links.append(f'<a href="{e(r["source"])}" rel="noopener">Source ↗</a>')
    photo = _landmark_photos.get(r['id'])
    if photo and photo.get('label'):
        links.append(f'<a href="{e(photo["page"])}" rel="noopener">{e(photo["label"])} ↗</a>')
    card=_pp(poi or r['id'],r['n'],kind,*coords,cat='nature',col='#c2552d',href=href,maph=href,
             ph=photo,
             badge='<span class="ico">🪧</span>' if marker else '<span class="ico">🏛️</span>')
    return _card(card,note=note,extra='<p>'+' · '.join(links)+'</p>' if links else '')
guide('history', 'The history of Lake Wallenpaupack',
    'See archival photos of Wilsonville and the dam, explore historic landmarks on the map and follow the Lake Wallenpaupack timeline.',
    '<h2 id="landmarks">Historical landmarks</h2><p>Former sites are approximate. <a href="/?history">Map all landmarks</a> · <a href="#archive">Photo archive ↑</a></p>'
    + '<ul class="fg">' + ''.join(historic_card(r) for r in HS['landmarks']) + '</ul>'
    + '<h2 id="timeline">Lake timeline</h2>' + hist
    + '<h2 id="markers">State historical markers</h2><p>Locations are approximate and based on street addresses. <a href="/?history=markers">Map all state markers</a></p><ul class="fg">'
    + ''.join(historic_card(m,True) for m in J('markers')['markers'])
    + '</ul><p class="fine">Marker names, positions and years are from the Pennsylvania Historical and Museum Commission dataset on data.pa.gov.</p>',
    '?history',mapw='Map the landmarks',top=history_top)
_event_media = json.load(open('event_photos.json'))
d = J('events')
_EPH = event_photos(d, _event_media)
_music = J('music')
_combined = cal.merge(d, _music)
cal.export(_combined, _EPH, _event_media['venues'])
guide('restaurant-month','Restaurant Month in Hawley and Honesdale, January 2027',
      'Explore 18 dining specials across Hawley and Honesdale with an interactive map, prices and directions for January 2027.',
      rm.render(BY, M, TODAY),top=lambda _: '',ptitle='Hawley & Honesdale Restaurant Month 2027 | Map and menus | WallyMap')
if _RLINK: NAV.append(('restaurant-month','Restaurant Month'))
_D = datetime.date.fromisoformat; _DOW = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
def _when(x):
    a = _D(x['d0']); b = _D(x['d1']) if x.get('d1') else None
    if not b or b == a: return a.strftime('%A, %B %-d, %Y')
    return a.strftime('%B %-d') + ' to ' + b.strftime('%B %-d, %Y' if b.month != a.month else '%-d, %Y')
def _evc(x, i, badge, kind, sub):
    music=x.get('artist')
    if music: kind='Live music · ' + kind
    if music and not x.get('gig') and music!=x['n']: sub=music+' · '+sub
    return _pp(f'ev-{i}', x['n'], kind, x.get('lat'), x.get('lon'), cat='nature', start=x.get('d0'), end=x.get('d1') or x.get('d0'), music=music, dates=x.get('dates'), badge=badge, sub=sub, note=x.get('note', ''), href=cal.MAP if x['n']==cal.RESTAURANT else x.get('url', ''), maph=None, url=x.get('url'), urlw='Organiser’s page', ph=_EPH.get(x['n']))
_mon, _yr = {}, []
for i, x in enumerate(sorted(_combined, key=lambda x: x.get('d0') or x.get('sort') or '9')):
    wh = ' · '.join(v for v in (x.get('time'), x.get('where')) if v)
    if x.get('d0'):
        if (x.get('d1') or x['d0']) < TODAY: continue
        a = _D(x['d0']); b = _D(x['d1']) if x.get('d1') else a
        day = f'{a.day}' if b == a else (f'{a.day}–{b.day}' if b.month == a.month else f'{a.day}+')
        c = _evc(x, i, f'<span class="dtb"><i>{a.strftime("%b")}</i><b>{day}</b><u>{a.strftime("%a") if b == a else a.strftime("%a") + "–" + b.strftime("%a") if (b - a).days < 7 else "to " + b.strftime("%b %-d")}</u></span>', _when(x), wh)
        bucket=max(a,_D(TODAY))
        _mon.setdefault(bucket.strftime('%Y-%m'), (bucket.strftime('%B %Y'), []))[1].append(c)
    elif x.get('usual'):
        a = _D(x['sort']) if x.get('sort') else None
        _yr.append(_evc(x, i, f'<span class="dtb"><i>Usually</i><b>{a.strftime("%b") if a else "Yearly"}</b><u>date to come</u></span>', 'Usually: ' + x['usual'], ' · '.join(v for v in (('Last held ' + x['last']) if x.get('last') else '', wh) if v)))
_mk = []
for i, m in enumerate(d.get('markets', [])):
    mo = datetime.date.today().month
    se = next((q for q in m['seasons'] if 'm0' not in q or (q['m0'] <= mo <= q['m1'] if q['m0'] <= q['m1'] else mo >= q['m0'] or mo <= q['m1'])), m['seasons'][0])
    on = not m.get('d1') or (m.get('d0', '') <= TODAY <= m['d1'])
    _mk.append(_pp(f'mkt-{i}', m['n'], (f'Every {_DOW[m["dow"]]}' if on else f'{_DOW[m["dow"]]}s in season') + ' · ' + m['time'], se.get('lat'), se.get('lon'), cat='food', badge=f'<span class="dtb"><i>{"Every" if on else "In season"}</i><b>{_DOW[m["dow"]][:3]}</b><u>{"market" if on else "closed now"}</u></span>',
                   sub=se['where'], note=m.get('note', ''), href=m.get('url', ''), maph=None, url=m.get('url'), urlw='Organiser’s page', ph=_EPH.get(m['n'])))
for i,g in enumerate(_music.get('weekly',[])):
    if g.get('d1','9')<TODAY:continue
    _mk.append(_pp(f'weekly-music-{i}',cal.title(g),'Weekly live music · '+_DOW[g['dow']]+' · '+g.get('time',''),
                   g.get('lat'),g.get('lon'),music=True,cat='food',sub=g['where'],note=g.get('what',''),
                   href=g['url'],maph=None,url=g['url'],urlw='Venue’s page',ph=_EPH.get(g['act'])))
cardguide('events', 'Events around Lake Wallenpaupack', 'Find concerts, festivals and farmers markets in Hawley, Honesdale and around the lake. Search by artist, venue or town.',
    [('on-now', 'On now', [])] + [('m' + k, t, l) for k, (t, l) in sorted(_mon.items())] + [('weekly', 'Every week', _mk), ('yearly', 'Every year, date to come', _yr)],
    'Search events, artists and venues', f'<p class="fine">Dates come from the organisers\' own listings, checked {e(d["updated"])}. A card with "date to come" is a yearly event whose next date has not been published; the usual timing and the last date held are shown. Confirm before you travel. Pictures come from organisers, venues and credited Wikimedia Commons photographers. Unsplash photos illustrate the activity. The event page links to the source.</p>', noun='event|events', pre=_RLINK+holiday.guide_links('guide/events.html', TODAY), keep=True, mapq='?open=events', mapw='See events on the map')
d = J('beer-wine')
_bs = {t['poi']: t for t in d['stops']}
body = ''.join('<h2>' + e(o['title']) + '</h2><p>' + e(o['note']) + '</p><ul class="fg">' + ''.join(_card(BY[pid], None, _bs[pid]['note'], '<p class="nt"><a href="' + e(_bs[pid]['url']) + '" rel="nofollow noopener">Official site and current hours</a></p>') for pid in o['stops'] if pid in BY) + '</ul>' for o in d['outings'])
body += '<p>' + e(d['transport']) + '</p><p class="fine">Sources checked ' + e(d['updated']) + '. Independent WallyMap selection. <a href="' + e(d['regional']['url']) + '">Official regional Pocono Beverage Trail</a>.</p>'
guide('beer-wine-trail', d['title'], d['intro'], body, '?trail=beer-wine')
# Keep historical shared page URLs useful after confirmed moves or renamed listings.
for old_slug, target in DETAILS.get('pageAliases', {}).items():
    if old_slug in slugs.values(): raise ValueError('A replacement URL is still active: '+old_slug)
    if target in slugs and old_slug != slugs[target]:
        page('place/'+old_slug+'.html', 'Updated place listing | WallyMap', 'This place listing has moved or changed.', '<h1>Updated place listing</h1><p>This old listing has been replaced by '+plink(target)+'.</p><a class="btn" href="/?p='+e(target)+'">Open the current map pin</a>')
        URLS.remove('place/'+old_slug+'.html')
for path, row in retired.items():
    if path in URLS: raise ValueError('Retired page conflict: '+path)
    current = row.get('currentAtAddress')
    label = 'Source' if current or row.get('background') else 'Announcement'
    source = f'<p><a href="{e(row["source"])}">{label}</a></p>' if row.get('source') else ''
    if current in slugs:
        source = '<p>At this address · ' + plink(current) + '</p>' + source
    page(path, row['name']+' | WallyMap', row['reason'],
         f'<h1>{e(row["name"])}</h1><p>{e(row["reason"])}</p>'+source+
         '<p><a class="btn" href="/guide/local-businesses.html">Browse local businesses</a> <a href="/">Open the map</a></p>', kick='Past listing')
    URLS.remove(path)
exec(open('seo_agents.py').read())
if os.path.exists('../docs/market.json'):
    exec(open('seo_market.py').read())
    exec(open('seo_homes.py').read())       # homes for sale: search links per ZIP code and homes agents send in
shop_groups = _bykind(cat("shops"), [
    ('grocery-stores', 'Grocery stores', r'^Grocery store$'),
    ('convenience-stores', 'Convenience stores', r'^Convenience store$'),
    ('food-shops', 'Farm & specialty shops', r'(?i)grocer|market|food|cider|butcher|produce|maple|^bakery|country store and deli|christmas tree farm'),
    ('health-care','Pharmacies and health',r'(?i)pharmacy|drugstore|vitamin|dispensary'),
    ('pets','Pets and veterinary care',r'(?i)veterinary|pet |dog bakery|horse boarding'),
    ('home-garden','Home and garden',r'(?i)furniture|lumber|hardware|garden|nursery|paint|appliance.*store|landscaping supplies|home goods|building supply|home improvement|farm equipment|kitchen and bath|hot tub|mattress|plumbing and heating supply|lawn mower|propane supplier'),
    ('auto-travel','Auto and travel',r'(?i)auto|gas station|^fuel$|vehicle|trailer|travel|motor|towing|safety equipment|junkyard|battery store'),
    ('gifts','Gifts, books and antiques',r'(?i)gift|flower|antique|florist|jewelry|bookstore|books store|vintage|candle|framing'),
    ('style','Clothing and accessories',r'(?i)clothing|fashion|boutique|shoe store'),
    ('beauty','Salons and personal care',r'(?i)salon|barber|tattoo|^spa$|beauty supply|personal care'),
    ('outdoor','Sports and outdoors',r'(?i)sporting goods|ski |outdoor store|hunting|fishing|bicycle|skate store'),
    ('crafts','Arts, hobbies and music',r'(?i)hobby|hobbies|arts crafts|yarn|quilt|fabric|musical instrument store|toy store'),
    ('drinks','Beer, wine and spirits',r'^(Beer distributor|Wine and spirits store)$'),
    ('discount','Discount and secondhand',r'(?i)discount|second hand'),
    ('shopping','Shopping centers',r'(?i)shopping (mall|center)'),
    ('specialty','Fireworks, firearms and tobacco',r'(?i)fireworks|gun and ammo|tobacco|smoke and vape'),
    ('phones','Mobile phones',r'(?i)mobile phone'),
    ('services','Local services',r'(?i)service|storage|cleaning|restoration|auction|library|post office|plumbing|real estate|contractor|fuel delivery|organization|publisher|radio station|machine shop|equipment supplier')])
cardguide('local-businesses','Local shops and services near Lake Wallenpaupack',
          'Search local businesses by name, town or type. Get directions, check listed hours or call ahead.',
          shop_groups,'Search shops and services',
          '<p><a href="/guide/utilities-and-services.html">More utilities and trades</a></p>')
from discover import build_discover, guide_components, masthead, season_links, STORIES
from angler import fishing_guide, survey, species_header
_photo_html, _atlas = guide_components(story_covers, D, BY, HS, _LA, _CRD, _archive, slugs, SITE, _pth)
from shopping import artisan_guide
GDESC['route-6-artisan-trail'] = artisan_guide(page, next(p for p in _plans['plans'] if p['id']=='artisan'), BY, slugs, _atlas, _PH, SITE)
NAV.append(('route-6-artisan-trail', 'Route 6 Artisan Trail'))
GDESC['fishing'], fish_search = fishing_guide(page, J('fishing'), _photo_html, _atlas, sections, srcs, SITE)
exec(open('seo_more.py').read())
exec(open('seo_answers.py').read())      # one page per search question; after seo_more because it uses the lake outline
story_search, GDESC['discover-the-lake'] = build_discover(page, story_covers, SITE, _photo_html, _atlas)
from partners import resources
story_search.extend(resources(page, hero, J('outings')))
NAV.append(('discover-the-lake', 'Discover the Lake'))
json.dump({'guides': NAV}, open('../docs/guides.json', 'w'), indent=0)      # the Guides menu on the map reads this
_GE = {'marinas': '⚓', 'public-access': '🏖️', 'dock-and-dine': '🚤', 'restaurants': '🍽️', 'places-to-stay': '🛏️', 'things-to-do': '🎡', 'hiking-and-outdoors': '🥾', 'winter': '❄️', 'fishing': '🎣', 'boating-rules': '🛟', 'history': '🏛️', 'events': '🎟️', 'beer-wine-trail': '🍺',
       'real-estate': '🏡', 'homes-for-sale': '🔑', 'groceries-beer-and-liquor': '🛒', 'gas-prices': '⛽', 'utilities-and-services': '🔧', 'boat-rentals': '⛵', 'coves-and-islands': '🏝️', 'waterfront-dining': '🌅', 'communities': '🏘️', 'towns': '📍'}
_idesc = 'Guides to Lake Wallenpaupack: where to eat, what is on, things to do, marinas, public beaches and launches, places to stay, fishing, boating rules, history and the towns around the lake.'
page('guide/index.html', 'Guides to Lake Wallenpaupack | WallyMap', _idesc,
     hero('lake-shore', 'WallyMap', 'Guides to Lake Wallenpaupack', 'Everything on the 3D map, sorted by what you came for.', '<a class="btn" href="/">Open the 3D map</a><a class="btn ghost" href="/visit/">Visitor guide</a><a class="btn" href="/guide/homes-for-sale.html">Homes for sale</a>')
     + sitenav.tiles() + season_links() + f'<p><a class="btn" href="/guide/discover-the-lake.html">Discover the Lake · {len(STORIES)} illustrated stories and maps →</a></p><p class="snl"><a href="/guide/share-wallymap.html">Free map widget and badge</a><a href="/guide/weekend-report.html">Weekend Report newsletter</a></p>' + ''.join(f'<h2 id="guide-{k}">{e(t)}</h2><p class="snl">' + ''.join(f'<a href="{e(h)}">{e(l)}</a>' for l, h, _ in items) + '</p>' for k, t, ic, sub, items in sitenav.MENU) + answers_block() + '<h2>Every guide</h2>'
     + '<ul class="fg">' + ''.join(f'<li class="fc"><a class="pic" href="/guide/{s}.html" tabindex="-1" aria-hidden="true"><img loading="lazy" src="/img/{_HIMG[i % len(_HIMG)]}.jpg" alt=""><span class="ico">{_GE.get(s, "🗺️")}</span></a><div class="bd"><h3><a href="/guide/{s}.html">{e(t)}</a></h3><p class="k">{e(GDESC.get(s, ""))}</p></div></li>' for i, (s, t) in enumerate(NAV)) + '</ul>'
     + '<p class="fine">Lake photographs: ' + '; '.join(f'<a href="{e(c["source"])}" rel="noopener">{e(c["title"])}</a> by {e(c["artist"].split(" from ")[0])}, {e(c["licence"])}' for k, c in _CRD.items() if k in _HIMG) + '.</p>', kick='')
# drop pages for places that no longer exist
live = set(URLS) | provider_redirects | set(retired) | {'place/'+name+'.html' for name,target in DETAILS.get('pageAliases',{}).items() if target in slugs}
for f in glob.glob('../docs/service/*.html') + glob.glob('../docs/place/*.html') + glob.glob('../docs/guide/*.html') + glob.glob('../docs/community/*.html') + glob.glob('../docs/town/*.html'):
    if f[len('../docs/'):] not in live: os.remove(f)
# lastmod only moves when a page's own content does: a site that claims every page changed every day is not believed
_lmf = 'lastmod.json'; _lm = json.load(open(_lmf)) if os.path.exists(_lmf) else {}; _new = {}
for u in URLS:
    # Shared menu edits alone don't change the date of every article or business.
    _content = re.sub(r'<header class="bar">.*?</header>|<nav class="sf".*?</nav>', '', open('../docs/' + u).read(), flags=re.S)
    _h = format(zlib.crc32(re.sub(r'(Page (?:built|refreshed)|checked) \d{4}-\d\d-\d\d|\?v=\d+', '', _content).encode()), '08x')
    _new[u] = _lm[u] if u in _lm and _lm[u][0] == _h else [_h, TODAY]
json.dump(_new, open(_lmf, 'w'), indent=0, sort_keys=True)
sm = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + f'<url><loc>{SITE}/</loc><lastmod>{TODAY}</lastmod></url>\n' + f'<url><loc>{SITE}/visit/</loc><lastmod>{TODAY}</lastmod></url>\n' + ''.join(f'<url><loc>{SITE}/{u.replace("guide/index.html", "guide/")}</loc><lastmod>{_new[u][1]}</lastmod></url>\n' for u in URLS) + '</urlset>\n'
open('../docs/sitemap.xml', 'w').write(sm); open('../docs/robots.txt', 'w').write(f'User-agent: *\nAllow: /\nSitemap: {SITE}/sitemap.xml\n')
json.dump(slugs, open('../docs/place/index.json', 'w'), separators=(',', ':'))
sitenav.write_nav(); _ns = sitenav.write_search(POIS, slugs, _tw, URLS, NAV, J('services')['groups'], service_search + story_search + fish_search + [(a['n'], 'On the water · ' + a['k'], f'/?area={a["id"]}', 2, a['n'].replace("'", '') + ' ' + a['n'].replace("'s", '') + ' ' + a['k'].lower()) for a in _LA['areas']] + [(q_, 'Quick answer', f'/guide/{s_}.html', 1) for s_, q_, g_ in ANSWERS] + [(r['n'], 'Real estate' + (' · ' + r['t'] if r.get('t') else ''), '/guide/real-estate.html#agents', 2, 'realtor real estate agent') for r in (J('realtors')['items'] if os.path.exists('../docs/realtors.json') else []) if r['k']=='agent']); sitenav.check()
print(len(PAGED), 'place pages', len(NAV), 'guides', len(URLS), 'urls', _ns, 'search entries')
