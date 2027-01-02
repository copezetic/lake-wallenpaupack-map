"""The site's navigation, in one place. Sorted by what a visitor is trying to do (eat, find something to do, get on the water,
stay, stock up, look at homes), not by how the map's data is filed. Used by build_seo.py (every guide, place, event, town and
community page), build_visit.py (the visitor page) and, through ../docs/nav.json, the menus on the 3D map (visitor.js).
Also writes ../docs/search.json, the index behind the search box in the header."""
import json, re, os, html, datetime
e = html.escape
COLD = datetime.date.today().month in (11, 12, 1, 2, 3)
G = '/guide/'
# (key, label, emoji, one line, [(label, href, extra search words)])
MENU = [
 ('eat', 'Eat & drink', '🍽️', 'Restaurants, bars, coffee, ice cream', [
  ('All restaurants and bars', G + 'restaurants.html', 'food eat dinner lunch restaurant where to eat'),
  ('Pizza and Italian', G + 'restaurants.html#italian-pizza', 'pasta'),
  ('Bars, pubs and grills', G + 'restaurants.html#bars', 'drinks tavern wings'),
  ('Breakfast, coffee and bakeries', G + 'restaurants.html#breakfast-coffee', 'brunch diner cafe bagels donuts'),
  ('Burgers, barbecue and quick bites', G + 'restaurants.html#quick', 'bbq deli sandwich takeout fast food'),
  ('Ice cream and sweets', G + 'restaurants.html#sweets', 'dessert candy'),
  ('Dining by the water', G + 'waterfront-dining.html', 'lake view waterfront lakefront'),
  ('Arrive by boat', G + 'dock-and-dine.html', 'dock and dine'),
  ('Breweries and wineries', G + 'beer-wine-trail.html', 'beer wine brewery winery cider trail tasting'),
 ]),
 ('do', 'Things to do', '🎟️', 'Events, golf, hikes, museums', [
  ('This weekend', G + 'this-weekend.html', 'whats on tonight today'),
  ('Events calendar', G + 'events.html', 'festival market concert live music'),
  ('Shopping', G + 'things-to-do.html#shopping', 'shopping local shops gifts books souvenirs Hawley Honesdale boutiques'),
  ('Antique trail', G + 'antique-shops-near-lake-wallenpaupack.html', 'antiques vintage shops Route 6 antiquing day trip Hawley Honesdale'),
  ('Route 6 Artisan Trail', G + 'route-6-artisan-trail.html', 'PA Route 6 artisan trail galleries crafts shopping art glass White Mills Hawley Honesdale'),
  ('Golf', G + 'things-to-do.html#golf', 'golf course tee time driving range'),
  ('Hiking and outdoors', G + 'hiking-and-outdoors.html', 'hike trail walk waterfall park'),
  ('Museums and history', G + 'things-to-do.html#museums', 'museum rainy day indoors'),
  ('Arts and live music', G + 'things-to-do.html#arts', 'gallery theatre theater movies cinema concert'),
  ('Farms and markets', G + 'things-to-do.html#farms', 'farm orchard pick your own'),
  ('Winter: skiing, ice fishing, sledding', G + 'winter.html', 'ski snow snowmobile skating'),
  ('The towns: Hawley, Honesdale and more', G + 'towns.html', 'shopping downtown main street'),
  ('History of the lake', G + 'history.html', 'dam wilsonville'),
  ('All things to do', G + 'things-to-do.html', 'kids family activities attractions amusement'),
 ]),
 ('water', 'On the water', '⛵', 'Boats, beaches and fishing', [
  ('Coves, islands and points', G + 'coves-and-islands.html', 'cove island point where to anchor swim raft party cove martins martin walts mangan'),
  ('Boat rentals and tours', G + 'boat-rentals.html', 'rent a boat pontoon jet ski kayak paddle board tour cruise'),
  ('Marinas', G + 'marinas.html', 'slip dock fuel'),
  ('Public beaches and boat launches', G + 'public-access.html', 'swim swimming beach launch ramp public access'),
  ('Fishing', G + 'fishing.html', 'bass walleye striper bait tackle license'),
  ('Boating rules', G + 'boating-rules.html', 'speed limit no wake regulations pump-out'),
 ]),
 ('stay', 'Stay', '🛏️', 'Hotels, cabins and campgrounds', [
  ('All places to stay', G + 'places-to-stay.html', 'lodging accommodation where to stay'),
  ('Hotels, resorts and lodges', G + 'places-to-stay.html#hotels', 'hotel resort'),
  ('Inns, motels and B&Bs', G + 'places-to-stay.html#inns', 'bed and breakfast motel inn'),
  ('Cabins and rentals', G + 'places-to-stay.html#cabins', 'cabin cottage vacation rental airbnb'),
  ('Campgrounds', G + 'places-to-stay.html#camping', 'camping rv tent'),
  ('Lake communities', G + 'communities.html', 'hoa association development'),
 ]),
 ('stock', 'Stock up', '🛒', 'Groceries, liquor, gas and help', [
  ('Grocery stores', G + 'groceries-beer-and-liquor.html#grocery-stores', 'supermarket food shopping groceries'),
  ('Convenience stores', G + 'groceries-beer-and-liquor.html#convenience-stores', 'quick stop convenience store snacks drinks minimart'),
  ('Liquor stores', G + 'groceries-beer-and-liquor.html#wine-and-spirits-stores', 'liquor store wine and spirits alcohol state store booze'),
  ('Beer distributors', G + 'groceries-beer-and-liquor.html#beer-distributors', 'beer store case six pack alcohol'),
  ('Gas stations and prices', G + 'gas-prices.html', 'gas fuel diesel cheapest'),
  ('Local shops and services', G + 'local-businesses.html', 'directory shopping hardware pharmacy'),
  ('Banks and ATMs', G + 'utilities-and-services.html#banks-and-credit-unions', 'bank atm cash'),
  ('Hospitals, police and fire', G + 'utilities-and-services.html#emergency-services', 'emergency urgent care hospital doctor police'),
  ('Vets', G + 'utilities-and-services.html#veterinarians', 'veterinarian animal hospital dog'),
  ('Plumbers, electricians and other services', G + 'utilities-and-services.html', 'plumber electrician septic trash propane contractor towing attorney handyman'),
 ]),
 ('homes', 'Homes', '🏡', 'Buying or owning at the lake', [
  ('Find a real estate agent', G + 'real-estate.html#agents', 'realtor realtors real estate agent broker buy a house'),
  ('Real estate market', G + 'real-estate.html', 'home prices sales median market'),
  ('Homes for sale', G + 'homes-for-sale.html', 'houses for sale listings buy a home open house zillow realtor'),
  ('Lake communities', G + 'communities.html', 'hoa association neighbourhood neighborhood'),
  ('Services for owners', G + 'utilities-and-services.html', 'property management cleaning builder roofer'),
 ]),
]
# the short list of things people actually arrive wanting; shown as big tiles on the visitor page and the guides index
TILES = [('🍽️', 'A place to eat', G + 'restaurants.html'), ('🗓️', 'What’s on this weekend', G + 'this-weekend.html'), ('⛳', 'Golf', G + 'things-to-do.html#golf'),
         ('⛵', 'A boat for the day', G + 'boat-rentals.html'),
         ('❄️', 'Winter fun', G + 'winter.html') if COLD else ('🏖️', 'A beach or boat launch', G + 'public-access.html'),
         ('🥾', 'A hike', G + 'hiking-and-outdoors.html'), ('🛏️', 'A place to stay', G + 'places-to-stay.html'), ('🛒', 'Groceries', G + 'groceries-beer-and-liquor.html#grocery-stores'),
         ('🍷', 'A liquor store', G + 'groceries-beer-and-liquor.html#wine-and-spirits-stores'), ('⛽', 'Gas', G + 'gas-prices.html'),
         ('🏡', 'A real estate agent', G + 'real-estate.html#agents'), ('🔧', 'A plumber or other help', G + 'utilities-and-services.html')]

def search(i='q', hint='Search: golf, pizza, liquor store…'):
    return (f'<form class="ss" role="search" action="/guide/"><input type="search" name="q" id="s{i}" placeholder="{e(hint)}" aria-label="Search WallyMap" autocomplete="off"><div class="sr" hidden></div></form>')

# the bar along the bottom of a phone: the same five buttons on every page
TABS = [('🧭', 'Guide', '/visit/'), ('🍽️', 'Eat', G + 'restaurants.html'), ('🗓️', 'What’s on', G + 'this-weekend.html')]

def header(logo='/visit/', btn='', maph='/', mapw='Open the 3D map'):
    """The bar on every page: the six menus, a search box and the map button. On a phone: Search at the top, and the same five tabs along the bottom."""
    groups = ''.join(f'<div class="sg"><button type="button" aria-expanded="false"><i class="art {k}" aria-hidden="true"></i><span>{e(t)}<small>{e(sub)}</small></span></button><div class="sd"><span class="sdh">{e(sub)}</span>'
                     + ''.join(f'<a href="{e(h)}">{e(l)}</a>' for l, h, _ in items) + '</div></div>' for k, t, ic, sub, items in MENU)
    tabs = ''.join(f'<a href="{h}"><i aria-hidden="true">{ic}</i>{e(t)}</a>' for ic, t, h in TABS)
    return (f'<header class="bar"><a class="logo" href="{logo}" aria-label="WallyMap visitor guide"><img src="/logo.svg" alt="" width="34" height="34">WallyMap</a>'
            f'<nav class="sn" id="sn" aria-label="Sections">{search()}{groups}</nav>'
            f'<a class="btn{btn}" href="{e(maph)}">{e(mapw)}</a><button class="smb ssb" id="ssb" type="button" aria-expanded="false" aria-controls="sn">Search</button><button class="smb" id="smb" type="button" aria-expanded="false" aria-controls="sn">Menu</button></header>'
            f'<nav class="tabs" aria-label="Main">{tabs}<a href="{e(maph)}"><i aria-hidden="true">🗺️</i>3D map</a><button type="button" id="tmb" aria-expanded="false" aria-controls="sn"><i aria-hidden="true">☰</i><span>Menu</span></button></nav>')

# Use the same illustrated routes as the visitor guide, with direct anchors for the index.
EXPLORE = [
    ('eat', 'Eat & drink', '/guide/restaurants.html'),
    ('events', 'This weekend', '/guide/this-weekend.html'),
    ('water', 'On the water', '#water'),
    ('do', 'Things to do', '/guide/things-to-do.html'),
    ('stay', 'Places to stay', '/guide/places-to-stay.html'),
    ('stock', 'Shops & services', '#need'),
]

def illustrated_links(index=False):
    def target(k, href):
        return f'#guide-{k}' if index and k != 'events' else href
    rows = list(EXPLORE)
    if not index:
        rows[2:2] = [('planner','Plan my day','/?planner'),('webcams','Webcams','/?webcams')]
    return ''.join(f'<a href="{target(k, href)}"><i class="art {k}" aria-hidden="true"></i>{e(label)}</a>'
                   for k, label, href in rows)

def tiles():
    extras = [(u, t) for _, t, u in TILES if u != G + 'this-weekend.html']
    extras.append(('#guide-homes', 'Homes'))
    return ('<nav class="shortcuts" aria-label="Guide categories">' + illustrated_links(index=True) + '</nav>'
            '<div class="snl shortcuts-extra">' +
            ''.join(f'<a href="{e(u)}">{e(t)}</a>' for u, t in extras) + '</div>')

def footer():
    """Every link in the menus, set out in columns at the foot of a page."""
    return '<nav class="sf" aria-label="All sections">' + ''.join(f'<div><b>{e(t)}</b>' + ''.join(f'<a href="{e(h)}">{e(l)}</a>' for l, h, _ in items) + '</div>' for k, t, ic, sub, items in MENU) + '<div><b>Answers</b><a href="/guide/answers.html">Lake questions, answered</a></div></nav>'

STYLES = ('<link rel="preconnect" href="https://fonts.googleapis.com">'
          '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>'
          '<link href="https://fonts.googleapis.com/css2?family=Source+Serif+4:wght@600;700&display=swap" rel="stylesheet">'
          '<link rel="stylesheet" href="/theme.css"><link rel="stylesheet" href="/navigation.css">')

# menus open on a click (and close on a click elsewhere or Escape); the search index is fetched the first time the box is used
JS = r"""(()=>{const $=s=>document.querySelector(s),bar=$('.bar'),nav=$('#sn'),mb=$('#smb'),sb=$('#ssb'),tb=$('#tmb'),tabs=$('.tabs');if(!nav)return;
const small=()=>matchMedia('(max-width:1080px)').matches,G=[...nav.querySelectorAll('.sg')],set=(g,on)=>{g.classList.toggle('on',on);g.firstChild.setAttribute('aria-expanded',on)},shut=x=>G.forEach(g=>{if(g!==x)set(g,false)});
// where you are: the menu that lists this page, the link itself, and the tab
const at=location.pathname,same=a=>a.getAttribute('href').split('#')[0]===at;let cur=null;
G.forEach(g=>{const l=[...g.querySelectorAll('a')].filter(same);if(!l.length)return;if(!cur){cur=g;g.classList.add('cur')}const x=l.find(a=>!a.hash);if(x)x.setAttribute('aria-current','page')});
if(tabs)tabs.querySelectorAll('a').forEach(a=>{if(same(a))a.setAttribute('aria-current','page')});
G.forEach(g=>g.firstChild.addEventListener('click',()=>{const on=!g.classList.contains('on');shut();set(g,on);if(on&&small())g.scrollIntoView({block:'nearest'})}));
const open=()=>document.body.classList.contains('sno');
const menu=(on,find)=>{if(on===open()&&!find)return;document.body.classList.toggle('sno',on);[mb,sb,tb].forEach(b=>b&&b.setAttribute('aria-expanded',on));mb.textContent=on?'Close':'Menu';sb.textContent=on?'Close':'Search';if(tb)tb.lastChild.textContent=on?'Close':'Menu';
 document.documentElement.style.setProperty('--barh',bar.getBoundingClientRect().bottom+'px');shut();if(on){if(cur&&!find)set(cur,true);if(find)$('#sq').focus();setTimeout(()=>nav.scrollTop=0)}};
mb.addEventListener('click',()=>menu(!open()));if(tb)tb.addEventListener('click',()=>menu(!open()));sb.addEventListener('click',()=>open()?menu(false):menu(true,true));
const hide=x=>document.querySelectorAll('.ss').forEach(f=>{if(f!==x)f.querySelector('.sr').hidden=true});
document.addEventListener('click',ev=>{if(!ev.target.closest('.sg')&&!small())shut();hide(ev.target.closest('.ss'));const a=ev.target.closest('.sn a');if(a)menu(false)});
document.addEventListener('keydown',ev=>{if(ev.key==='Escape'){shut();hide();menu(false)}});
// a menu link to another part of the page you are already on: the filter there listens for the hash
addEventListener('hashchange',()=>{const b=document.querySelector('#fch button[data-g="'+location.hash.slice(1)+'"]');if(b){b.click();b.scrollIntoView({block:'center'})}});
let IX=null;const esc=s=>s.replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const load=()=>IX||(IX=fetch('/search.json').then(r=>r.json()).then(j=>j.map(r=>({t:r[0],s:r[1],u:r[2],k:r[3],h:(r[0]+' '+r[1]+' '+(r[4]||'')).toLowerCase(),l:r[0].toLowerCase()}))).catch(()=>[]));
function find(ix,v){const w=v.toLowerCase().replace(/[’']/g,'').split(/\s+/).filter(x=>x.length>1||/\d/.test(x)).map(x=>x.length>4?x.replace(/(ies|es|s)$/,''):x);if(!w.length)return[];
 return ix.map(r=>{const h=r.h.replace(/[’']/g,'');if(!w.every(x=>h.includes(x)))return null;const l=r.l.replace(/[’']/g,'');return{r,n:r.k*10+(l.startsWith(w[0])?0:w.every(x=>l.includes(x))?2:5)}}).filter(Boolean).sort((a,b)=>a.n-b.n||a.r.t.localeCompare(b.r.t)).slice(0,9).map(x=>x.r)}
const ready=()=>document.querySelectorAll('.ss').forEach(f=>{const q=f.querySelector('input'),box=f.querySelector('.sr');let sel=-1,hits=[];
function show(){const v=q.value.trim();if(v.length<2){box.hidden=true;return}load().then(ix=>{if(q.value.trim()!==v)return;hits=find(ix,v);sel=-1;
 box.innerHTML=hits.length?hits.map(r=>`<a href="${esc(r.u)}">${esc(r.t)}<small>${esc(r.s)}</small></a>`).join(''):'<p>Nothing by that name. Try a plainer word, such as pizza, golf or marina.</p>';box.hidden=false})}
q.addEventListener('input',show);q.addEventListener('focus',()=>{load();show()});
q.addEventListener('keydown',ev=>{if(ev.key==='ArrowDown'||ev.key==='ArrowUp'){ev.preventDefault();const a=[...box.querySelectorAll('a')];if(!a.length)return;sel=(sel+(ev.key==='ArrowDown'?1:-1)+a.length)%a.length;a.forEach((x,i)=>x.classList.toggle('on',i===sel))}});
f.addEventListener('submit',ev=>{ev.preventDefault();const a=box.querySelectorAll('a');const t=a[sel<0?0:sel];if(t)t.click()})});
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',ready);else ready();
})();"""

def write_nav():
    menu = [{'k': k, 't': t, 'sub': sub, 'items': [[l, h] for l, h, _ in items]} for k, t, ic, sub, items in MENU]
    next(m['items'] for m in menu if m['k']=='do').append(['Discover the Lake', G+'discover-the-lake.html'])
    json.dump({'menu': menu}, open('../docs/nav.json', 'w'), ensure_ascii=False, separators=(',', ':'))

def check():
    """Every menu link must land on a page, and on a heading that exists there."""
    bad = []
    for l, h in [(l, h) for k, t, ic, sub, items in MENU for l, h, _ in items] + [(t, u) for ic, t, u in TILES]:
        if not h.startswith('/guide/'): continue
        f, _, a = h[1:].partition('#')
        if not os.path.exists('../docs/' + f): bad.append(h)
        elif a and not re.search(r'id="' + re.escape(a) + '"', open('../docs/' + f).read()): bad.append(h)
    if bad: print('NAV LINKS THAT GO NOWHERE:', sorted(set(bad)))
    return not bad

# the plain word people type for a kind of place the data files under another name
_KW = [(r'Wine and spirits', 'liquor store'), (r'Beer distributor', 'beer store'), (r'Grocery', 'supermarkets groceries grocery stores'), (r'Convenience store', 'convenience stores snacks drinks minimart'), (r'Gas station|Fuel', 'gas fuel'), (r'Real estate', 'realtor real estate agent'),
       (r'Pharmacy', 'drugstore drug store'), (r'Bed and breakfast', 'b&b bnb'), (r'^(Campground|RV park|Equestrian campground)$', 'campgrounds camping rv'), (r'^(Summer camp|Scout camp|Group camp)$','summer camps programs'), (r'Marina', 'boat slip'), (r'Boat rental', 'rent a boat pontoon')]
def write_search(pois, slugs, town, urls, guides, services=None, more=()):
    """[title, what it is, url, rank, extra words]. Rank 0 the sections people ask for by name, 1 guides, 2 places, 3 events and the rest."""
    rows, seen = [], set()
    def add(t, s, u, k, w=''):
        if (t.lower(), u) in seen: return
        seen.add((t.lower(), u)); rows.append([t, s, u, k, w] if w else [t, s, u, k])
    for k, t, ic, sub, items in MENU:
        for l, h, w in items: add(l, t, h, 0, w)
    for g in (services or []):
        add(g['t'], 'Stock up · services', G + 'utilities-and-services.html#' + re.sub(r'[^a-z0-9]+', '-', g['t'].lower()).strip('-'), 0)
    for s, t in guides: add(t, 'Guide', f'{G}{s}.html', 1)
    for r in more: add(*r)
    for p in sorted(pois, key=lambda p: p['name']):
        tw = town(p) or ''
        add(p['name'], (p.get('kind') or 'Place') + (' · ' + tw if tw else ''), f'/place/{slugs[p["id"]]}.html' if p['id'] in slugs else '/?p=' + p['id'], 2, ' '.join(x for x in (dict(p.get('facts', [])).get('Serves', ''), next((w for r, w in _KW if re.search(r, p.get('kind') or '')), '')) if x))
    for u in urls:
        if not u.startswith(('event/', 'town/', 'community/')): continue
        m = re.search(r'<title>(.*?)</title>', open('../docs/' + u).read(), re.S)
        if m: add(html.unescape(m.group(1)).split(' | ')[0].strip(), {'event': 'Event', 'town': 'Town', 'community': 'Lake community'}[u.split('/')[0]], '/' + u, 3)
    json.dump(rows, open('../docs/search.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    return len(rows)
