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
    groups = ''.join(f'<div class="sg"><button type="button" aria-expanded="false"><i aria-hidden="true">{ic}</i><span>{e(t)}<small>{e(sub)}</small></span></button><div class="sd"><span class="sdh">{ic} {e(sub)}</span>'
                     + ''.join(f'<a href="{e(h)}">{e(l)}</a>' for l, h, _ in items) + '</div></div>' for k, t, ic, sub, items in MENU)
    tabs = ''.join(f'<a href="{h}"><i aria-hidden="true">{ic}</i>{e(t)}</a>' for ic, t, h in TABS)
    return (f'<header class="bar"><a class="logo" href="{logo}" aria-label="WallyMap visitor guide"><img src="/logo.svg" alt="" width="34" height="34">WallyMap</a>'
            f'<nav class="sn" id="sn" aria-label="Sections">{search()}{groups}</nav>'
            f'<a class="btn{btn}" href="{e(maph)}">{e(mapw)}</a><button class="smb ssb" id="ssb" type="button" aria-expanded="false" aria-controls="sn">Search</button><button class="smb" id="smb" type="button" aria-expanded="false" aria-controls="sn">Menu</button></header>'
            f'<nav class="tabs" aria-label="Main">{tabs}<a href="{e(maph)}"><i aria-hidden="true">🗺️</i>3D map</a><button type="button" id="tmb" aria-expanded="false" aria-controls="sn"><i aria-hidden="true">☰</i><span>Menu</span></button></nav>')

def tiles(h='What are you looking for?'):
    return (f'<section class="wl" id="find"><h2>{e(h)}</h2><div class="wlg">' + ''.join(f'<a href="{e(u)}"><span>{ic}</span>{e(t)}</a>' for ic, t, u in TILES) + '</div></section>')

def footer():
    """Every link in the menus, set out in columns at the foot of a page."""
    return '<nav class="sf" aria-label="All sections">' + ''.join(f'<div><b>{e(t)}</b>' + ''.join(f'<a href="{e(h)}">{e(l)}</a>' for l, h, _ in items) + '</div>' for k, t, ic, sub, items in MENU) + '<div><b>Answers</b><a href="/guide/answers.html">Lake questions, answered</a></div></nav>'

# colours come from whichever page carries the bar: --bg on the guide pages, --paper on the visitor page
CSS = """
.bar{gap:10px}.bar .sn{display:flex;gap:2px;flex:1;align-items:center;min-width:0}.sg{position:relative}
.sg>button,.smb{font:600 15px system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;color:var(--ink);background:none;border:0;border-radius:99px;padding:7px 11px;cursor:pointer;white-space:nowrap}
.sg>button::after{content:'';display:inline-block;width:6px;height:6px;border-right:2px solid currentColor;border-bottom:2px solid currentColor;transform:rotate(45deg);margin:0 0 3px 7px;opacity:.55}
.sg>button:hover,.sg.on>button{background:var(--line)}
.sd{display:none;position:absolute;left:0;top:calc(100% + 8px);z-index:30;min-width:270px;background:var(--card);border:1px solid var(--line);border-radius:16px;box-shadow:var(--shadow);padding:8px}
.sg>button i,.sg>button small{display:none}.sg.cur>button{box-shadow:inset 0 -2px 0 var(--sun);border-radius:10px 10px 0 0}.sd a[aria-current]{color:var(--sun);font-weight:700}.tabs,.smb.ssb{display:none}
.sg.on .sd{display:block}.sd a,.sr a{display:block;text-decoration:none;color:var(--ink);padding:8px 12px;border-radius:10px;font-size:15.5px;font-weight:500;line-height:1.3}.sd a:hover,.sr a:hover,.sr a.on{background:var(--line)}
.sdh{display:block;font-size:13px;color:var(--mut);padding:6px 12px 8px;border-bottom:1px solid var(--line);margin-bottom:6px}
.ss{position:relative;order:9;margin-left:auto;flex:0 1 250px;min-width:150px}.ss input{width:100%;font:inherit;font-size:15px;color:var(--ink);background:var(--card);border:1px solid var(--line);border-radius:99px;padding:7px 14px}
.ss input:focus{outline:2px solid var(--sun);outline-offset:1px}
.sr{position:absolute;right:0;top:calc(100% + 8px);z-index:31;width:min(380px,calc(100vw - 24px));max-height:70vh;overflow:auto;background:var(--card);border:1px solid var(--line);border-radius:16px;box-shadow:var(--shadow);padding:8px}
.sr small{display:block;color:var(--mut);font-size:13px;font-weight:400}.sr p{margin:8px 12px;color:var(--mut);font-size:15px}
.smb{display:none;border:1px solid var(--line);background:var(--card);font-weight:700;margin-left:auto}
@media(max-width:1080px){.bar .sn{display:none}.smb{display:inline-block}.bar .btn{margin-left:auto!important}.bar .btn+.smb{margin-left:0}
 body.sno{overflow:hidden}body.sno .bar .sn{display:block;position:absolute;left:0;right:0;top:100%;height:calc(100dvh - var(--barh,54px));z-index:19;overflow:auto;overscroll-behavior:contain;background:var(--bg,var(--paper));padding:14px 16px 60px}
 .ss{margin:0 0 6px;max-width:none}.ss input{font-size:17px;padding:11px 16px}.sr{position:static;width:auto;max-height:none;box-shadow:none;margin-top:8px}
 .sg{border-bottom:1px solid var(--line)}.sg>button{display:flex;align-items:center;gap:13px;width:100%;text-align:left;font:700 24px/1.1 'Cormorant Garamond',Georgia,serif;padding:13px 6px;border-radius:0;background:none!important;box-shadow:none!important;white-space:normal}
 .sg>button i{display:block;font:24px/1 system-ui;width:30px;text-align:center}.sg>button span{flex:1}.sg>button small{display:block;font:400 14.5px/1.3 system-ui,-apple-system,sans-serif;color:var(--mut);margin-top:2px}
 .sg>button::after{width:9px;height:9px;margin:0 8px 4px;transition:transform .2s}.sg.on>button::after{transform:rotate(-135deg);margin-bottom:-6px}
 .sg.on .sd{display:block;position:static;border:0;box-shadow:none;background:none;padding:0 0 12px 43px;min-width:0}.sdh{display:none}.sd a{padding:11px 6px;font-size:17px}}
@media(max-width:1080px) and (min-width:701px){.bar .btn{display:inline-block}}@media(max-width:700px){.bar .smb{margin-left:auto!important}}body.sno .pop{display:none}
@media(max-width:700px){.bar .smb{display:none}.bar .smb.ssb{display:inline-block}body{padding-bottom:calc(60px + env(safe-area-inset-bottom))}body.sno .bar .sn{padding-bottom:110px}.pop{bottom:calc(72px + env(safe-area-inset-bottom))!important}
 .tabs{display:grid;grid-template-columns:repeat(5,1fr);position:fixed;left:0;right:0;bottom:0;z-index:21;background:var(--card);border-top:1px solid var(--line);padding:5px 4px calc(5px + env(safe-area-inset-bottom));box-shadow:0 -6px 20px rgba(0,0,0,.12)}
 .tabs a,.tabs button{display:flex;flex-direction:column;align-items:center;gap:3px;min-height:48px;justify-content:center;border:0;border-radius:12px;background:none;color:var(--ink);text-decoration:none;font:600 12px/1.1 system-ui,-apple-system,sans-serif;cursor:pointer;padding:2px}.tabs i{font:20px/1 system-ui}
 .tabs [aria-current],.tabs [aria-expanded=true]{background:var(--line)}}
.emb .tabs{display:none}body.emb{padding-bottom:0}@media print{.tabs{display:none}}
.wl{margin:26px 0 8px}.wl h2{margin:0 0 12px}.wlg{display:grid;grid-template-columns:repeat(auto-fill,minmax(165px,1fr));gap:10px}
.wlg a{display:flex;align-items:center;gap:10px;text-decoration:none;color:var(--ink);background:var(--card);border:1px solid var(--line);border-radius:14px;padding:13px 14px;font-weight:650;font-size:16px;line-height:1.2}
.wlg a:hover{border-color:var(--sun);box-shadow:var(--shadow)}.wlg span{font-size:24px;line-height:1}
@media(max-width:520px){.wlg{grid-template-columns:repeat(3,1fr);gap:8px}.wlg a{flex-direction:column;justify-content:flex-start;text-align:center;padding:12px 6px;font-size:14px;gap:6px}.wlg span{font-size:25px}}
.snl{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 6px}.snl a{text-decoration:none;color:var(--ink);background:var(--card);border:1px solid var(--line);border-radius:99px;padding:7px 14px;font-size:15.5px;font-weight:600}.snl a:hover{border-color:var(--sun)}
.sf{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:18px 22px;margin:34px 0 18px;padding-top:22px;border-top:1px solid var(--line)}
.sf b{display:block;font:700 21px 'Cormorant Garamond',Georgia,serif;margin-bottom:4px}.sf a{display:block;color:var(--ink);text-decoration:none;font-size:14.5px;padding:3px 0;opacity:.85}.sf a:hover{text-decoration:underline;opacity:1}
"""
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
    json.dump({'menu': [{'k': k, 't': t, 'sub': sub, 'items': [[l, h] for l, h, _ in items]} for k, t, ic, sub, items in MENU]}, open('../docs/nav.json', 'w'), ensure_ascii=False, separators=(',', ':'))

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
_KW = [(r'Wine and spirits', 'liquor store'), (r'Beer distributor', 'beer store'), (r'Grocery', 'supermarket groceries'), (r'Gas station|Fuel', 'gas fuel'), (r'Real estate', 'realtor real estate agent'),
       (r'Pharmacy', 'drugstore drug store'), (r'Bed and breakfast', 'b&b bnb'), (r'Campground', 'camping rv'), (r'Marina', 'boat slip'), (r'Boat rental', 'rent a boat pontoon')]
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
