"""The visitor brochure at /visit/: restaurants, events and things to do first, with rotating suggestions and a small pop-up
sponsor space. Everything shown is already on the map: place names, kinds and towns from lake-data.json, events read live from
events.json, outing ideas from plans.json. Place pictures are shown from each place's own website (food_photos.json and
place_photos.json, reviewed one by one) with credit; the wide lake photographs in docs/img are openly licensed (credits.json).
Run after build_seo.py (it reads docs/place/index.json for page addresses)."""
import re, json, html, re, datetime
e = lambda s: html.escape(str(s), quote=True)
D = json.load(open('../docs/lake-data.json')); BY = {p['id']: p for p in D['pois']}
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
for pid in PH:
    if pid in BY and pid in SL: POOL['do' if _sz(BY[pid]) == 'w' else {'food': 'eat', 'nature': 'do', 'water': 'water', 'stay': 'stay'}[BY[pid]['cat']]].append(item(pid))
plans = []
for pl in PLANS['plans'] if PLANS.get('approved') else []:
    st = [{'n': BY[s['poi']]['name'], 'h': f'/place/{SL[s["poi"]]}.html', 'note': s.get('note', '')} for s in pl['stops'] if s['poi'] in BY and s['poi'] in SL]
    if st: plans.append({'id': pl['id'], 'short': pl['short'], 'title': pl['title'], 'intro': pl['intro'], 'stops': st, **({'z': 's'} if pl.get('season') == 'warm' else {'z': 'w'} if pl.get('season') == 'cold' else {})})
DATA = json.dumps({'pool': POOL, 'plans': plans, 'fine': PLANS.get('fine', '')}, separators=(',', ':')).replace('</', '<\\/')
credit = lambda k: f'{e(CR[k]["artist"].split(" from ")[0])}, {e(CR[k]["licence"])}'
HERO = ['lake-dawn', 'lake-shore', 'lake-mist', 'lake-dusk']
CSS = """
:root{--paper:#f6f0e2;--card:#fffdf7;--ink:#1e2f3a;--mut:#5d6b73;--lake:#1f4a5f;--deep:#12303f;--sun:#c9562c;--pine:#3f6b4f;--line:#e0d6c0;--shadow:0 10px 30px rgba(30,47,58,.14)}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){--paper:#10202a;--card:#182c38;--ink:#f1eadb;--mut:#a9b7bd;--lake:#7fc0d6;--deep:#0b1920;--sun:#f08a5d;--pine:#8fc7a1;--line:#2b4250;--shadow:0 10px 30px rgba(0,0,0,.45)}}
:root[data-theme="dark"]{--paper:#10202a;--card:#182c38;--ink:#f1eadb;--mut:#a9b7bd;--lake:#7fc0d6;--deep:#0b1920;--sun:#f08a5d;--pine:#8fc7a1;--line:#2b4250;--shadow:0 10px 30px rgba(0,0,0,.45)}
*{box-sizing:border-box}html{scroll-behavior:smooth;scroll-padding-top:64px}
body{margin:0;background:var(--paper);color:var(--ink);font:400 17px/1.5 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;overflow-x:hidden}
h1,h2,h3,.serif{font-family:'Cormorant Garamond',Georgia,serif;font-weight:700;line-height:1.05;margin:0}
a{color:inherit}
.bar{position:sticky;top:0;z-index:20;background:color-mix(in srgb,var(--paper) 92%,transparent);backdrop-filter:blur(8px);border-bottom:1px solid var(--line);display:flex;align-items:center;gap:14px;padding:8px 16px}
.bar .logo img{vertical-align:-8px;margin-right:8px}.bar .logo{font:700 24px 'Cormorant Garamond',Georgia,serif;text-decoration:none;white-space:nowrap}
.bar nav{display:flex;gap:4px;overflow-x:auto;scrollbar-width:none;flex:1}.bar nav::-webkit-scrollbar{display:none}
.bar nav a{white-space:nowrap;text-decoration:none;padding:7px 11px;border-radius:99px;font-size:15px;font-weight:600}.bar nav a:hover{background:var(--line)}
.btn{display:inline-block;background:var(--sun);color:#fff;text-decoration:none;font-weight:700;padding:11px 18px;border-radius:99px;border:0;cursor:pointer;font-size:16px;white-space:nowrap}
.btn.ghost{background:transparent;color:inherit;border:2px solid currentColor}.btn.sm{padding:7px 13px;font-size:14px}
.hero{position:relative;min-height:min(78vh,640px);display:flex;align-items:flex-end;color:#fff;background:#12303f;overflow:hidden}
.hero img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0;transition:opacity 1.6s}.hero img.on{opacity:1}
.hero:after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(10,25,33,.15) 30%,rgba(10,25,33,.82))}
.hero .in{position:relative;z-index:2;padding:40px 16px 34px;max-width:1120px;margin:0 auto;width:100%}
.kick{font-size:13px;letter-spacing:.2em;text-transform:uppercase;font-weight:700;color:var(--sun)}.hero .kick{color:#ffd9b8}
.hero h1{font-size:clamp(46px,9vw,96px);text-wrap:balance}.hero p{font-size:clamp(18px,2.4vw,22px);max-width:34em;margin:10px 0 20px}
.hero .cta{display:flex;gap:10px;flex-wrap:wrap}.hero .pc{position:absolute;right:10px;bottom:6px;z-index:2;font-size:11px;opacity:.8}
main{max-width:1120px;margin:0 auto;padding:0 16px}
section{padding:46px 0 8px}section>h2{font-size:clamp(34px,5vw,52px)}section>.lead{color:var(--mut);margin:6px 0 18px;max-width:40em}
.picks{background:var(--card);border:1px solid var(--line);border-radius:22px;padding:22px;box-shadow:var(--shadow);margin-top:-46px;position:relative;z-index:3}
.picks .hd{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:14px}.picks h2{font-size:clamp(28px,4vw,40px);flex:1}
.grid{display:grid;gap:16px;grid-template-columns:repeat(3,1fr)}@media(max-width:820px){.grid{grid-template-columns:1fr}}
.strip{display:grid;gap:16px;grid-template-columns:repeat(4,1fr)}@media(max-width:980px){.strip{grid-template-columns:repeat(2,1fr)}}@media(max-width:520px){.strip{grid-auto-flow:column;grid-auto-columns:78%;grid-template-columns:none;overflow-x:auto;scroll-snap-type:x mandatory;padding-bottom:8px}.strip>*{scroll-snap-align:start}}
.pc-card{background:var(--card);border:1px solid var(--line);border-radius:16px;overflow:hidden;display:flex;flex-direction:column;transition:opacity .45s,transform .45s}
.pc-card.out{opacity:0;transform:translateY(8px)}
.pc-card .im{position:relative;aspect-ratio:3/2;background:linear-gradient(135deg,var(--lake),var(--pine));display:block}
.pc-card .im img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.pc-card .tag{position:absolute;left:10px;top:10px;background:var(--sun);color:#fff;font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;padding:4px 9px;border-radius:99px;z-index:1}
.pc-card .cr{position:absolute;right:6px;bottom:5px;font-size:10px;color:#fff;background:rgba(0,0,0,.5);padding:1px 6px;border-radius:6px}
.pc-card .bd{padding:13px 15px 15px;display:flex;flex-direction:column;gap:4px;flex:1}.pc-card h3{font-size:25px}.pc-card h3 a{text-decoration:none}.pc-card h3 a:hover{text-decoration:underline}
.pc-card .mt{color:var(--mut);font-size:14.5px}.pc-card .ac{margin-top:auto;padding-top:9px;display:flex;gap:8px;flex-wrap:wrap}
.date{aspect-ratio:3/2;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#fff;background:linear-gradient(140deg,var(--deep),#1f4a5f 60%,#c9562c);text-align:center}
.date b{font:700 64px/1 'Cormorant Garamond',Georgia,serif}.date span{font-size:14px;letter-spacing:.22em;text-transform:uppercase;font-weight:700}
.tiles{display:flex;flex-wrap:wrap;gap:10px;margin:18px 0 0}.tiles a{background:var(--card);border:1px solid var(--line);border-radius:99px;padding:9px 16px;text-decoration:none;font-weight:600;font-size:15px}.tiles a:hover{border-color:var(--sun);color:var(--sun)}
.sh{display:flex;align-items:end;gap:12px;flex-wrap:wrap}.sh h2{flex:1;font-size:clamp(34px,5vw,52px)}
.plan{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px}.plan button{background:var(--card);border:1px solid var(--line);color:inherit;border-radius:99px;padding:9px 16px;font:600 15px system-ui;cursor:pointer}.plan button[aria-pressed=true]{background:var(--lake);color:var(--paper);border-color:var(--lake)}
.planbox{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:18px 20px}.planbox h3{font-size:30px}.planbox ol{margin:10px 0 0;padding-left:22px}.planbox li{margin:7px 0}.planbox small{display:block;color:var(--mut)}
.band{position:relative;margin:54px 0 0;color:#fff;border-radius:22px;overflow:hidden;min-height:300px;display:flex;align-items:center;background:#12303f}
.band img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.band:after{content:"";position:absolute;inset:0;background:rgba(10,25,33,.55)}
.band div{position:relative;z-index:1;padding:30px 24px;max-width:36em}.band h2{font-size:clamp(34px,5vw,54px)}.band p{margin:8px 0 16px}
footer{color:var(--mut);font-size:13.5px;padding:34px 0 90px}footer a{color:inherit}
.pop{position:fixed;right:14px;bottom:14px;z-index:40;width:min(340px,calc(100vw - 28px));background:var(--card);color:var(--ink);border:1px solid var(--line);border-radius:16px;box-shadow:var(--shadow);padding:14px 40px 14px 16px;transform:translateY(140%);transition:transform .5s}
.pop.on{transform:none}.pop .lb{font-size:11px;letter-spacing:.16em;text-transform:uppercase;font-weight:700;color:var(--sun)}.pop b{display:block;font:700 23px/1.1 'Cormorant Garamond',Georgia,serif;margin:3px 0}.pop p{margin:0 0 8px;font-size:14.5px}
.pop .x{position:absolute;right:6px;top:6px;width:32px;height:32px;border:0;background:none;color:inherit;font-size:22px;cursor:pointer;border-radius:99px}.pop .x:hover{background:var(--line)}
@media(max-width:700px){.bar .btn{display:none}}
.emb .bar .logo,.emb .bar .btn,.emb .band,.emb .bar nav a[href^="/"]{display:none}.emb .hero{min-height:300px}.emb .hero h1{font-size:clamp(40px,11vw,60px)}.emb .hero .in{padding-top:24px}.emb footer{padding-bottom:70px}
@media (prefers-reduced-motion:reduce){*{transition:none!important;scroll-behavior:auto!important}}
"""
JS = r"""
const V=JSON.parse(document.getElementById('vd').textContent),P=V.pool,$=s=>document.querySelector(s),esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const still=matchMedia('(prefers-reduced-motion:reduce)').matches,Q=new URLSearchParams(location.search);
const shuf=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
const TD=new Date(Date.now()-new Date().getTimezoneOffset()*6e4).toISOString().slice(0,10);
const MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
function card(o,tag){return `<article class="pc-card"><a class="im" href="${esc(o.h)}">${tag?`<span class="tag">${tag}</span>`:''}<img loading="lazy" referrerpolicy="no-referrer" alt="" src="${esc(o.i)}" onerror="this.nextElementSibling.remove();this.remove()"><span class="cr">Photo: ${esc(o.c)}</span></a><div class="bd"><h3><a href="${esc(o.h)}">${esc(o.n)}</a></h3><div class="mt">${esc([o.k,o.t].filter(Boolean).join(' · '))}</div>${o.s?`<div class="mt">Serves ${esc(o.s)}</div>`:''}<div class="ac"><a class="btn sm" href="${esc(o.h)}">Details</a><a class="btn sm ghost" href="${esc(o.m)}">See on the 3D map</a></div></div></article>`}
function when(v){const a=new Date(v.d0+'T12:00'),b=v.d1?new Date(v.d1+'T12:00'):null;let s=MON[a.getMonth()]+' '+a.getDate();if(b)s+=(b.getMonth()==a.getMonth()?'–':' – '+MON[b.getMonth()]+' ')+b.getDate();return s+(v.time?' · '+v.time:'')}
function evCard(v,tag){const on=v.d0<TD&&v.d1,a=new Date((on?v.d1:v.d0)+'T12:00'),link=v.url||'/guide/events.html';return `<article class="pc-card"><a class="im date" href="/guide/events.html">${tag?`<span class="tag">${on?'On now':tag}</span>`:''}<span>${on?'Until ':''}${MON[a.getMonth()]}</span><b>${a.getDate()}</b><span>${['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][a.getDay()]}</span></a><div class="bd"><h3><a href="${esc(link)}"${v.url?' rel="nofollow noopener"':''}>${esc(v.n)}</a></h3><div class="mt">${esc(when(v))}</div><div class="mt">${esc(v.where||'')}</div><div class="mt">${esc(v.note||'')}</div><div class="ac"><a class="btn sm" href="/guide/events.html">All events</a>${v.url?`<a class="btn sm ghost" href="${esc(v.url)}" rel="nofollow noopener">Organiser's page</a>`:''}</div></div></article>`}
// inside the map's guide panel: map links talk to the map, everything else opens as a full page
if(Q.has('embed')&&parent!==window){document.body.classList.add('emb');document.addEventListener('click',ev=>{const a=ev.target.closest('a[href]');if(!a)return;const h=a.getAttribute('href');
  if(h[0]=='#')return;if(h=='/'){ev.preventDefault();parent.postMessage({wm:'min'},location.origin);return}
  if(h.startsWith('/?p=')){ev.preventDefault();parent.postMessage({wm:'place',id:decodeURIComponent(h.slice(4))},location.origin);return}
  a.target='_top'});
  document.querySelectorAll('a[href="/"]').forEach(a=>a.textContent='Show the whole map')}
// hero photographs cross-fade
const hs=[...document.querySelectorAll('.hero img')],hc=$('#hcr');let hi=0;
if(!still&&hs.length>1)setInterval(()=>{hs[hi].classList.remove('on');hi=(hi+1)%hs.length;hs[hi].classList.add('on');hc.textContent=hs[hi].dataset.c},7000);
// suggestions follow the season: November to March leaves out beaches, boats, golf and campgrounds; the rest of the year leaves out skiing
const MO=new Date().getMonth()+1,COLD=MO>=11||MO<=3,inS=o=>!o.z||o.z==(COLD?'w':'s');for(const k in P)P[k]=P[k].filter(inS);
if(!P.water.length){const el=$('#sWater');if(el)el.outerHTML='<p class="lead" id="sWater">Boat tours, rentals and launches are a warm-weather thing here. The guides below are for planning the season ahead.</p>'}
// each section shows a different handful every visit
for(const[k,id,n]of[['eat','#sEat',4],['do','#sDo',4],['water','#sWater',4],['stay','#sStay',4]]){const el=$(id);if(el&&P[k].length)el.innerHTML=shuf(P[k]).slice(0,n).map(o=>card(o)).join('')}
// today's three: somewhere to eat, something to do, something coming up; they change on their own and on request
let EV=[],qe=shuf(P.eat),qd=shuf(P.do.concat(P.water)),qv=[],ti,paused=false;const pk=$('#pk');
const next=q=>{const o=q.shift();q.push(o);return o};
function deal(){const c=[card(next(qe),'Eat here'),card(next(qd),'Do this'),qv.length?evCard(next(qv),'Coming up'):card(next(qd),'Or this')];
  if(!pk.children.length||still){pk.innerHTML=c.join('');return}
  [...pk.children].forEach(x=>x.classList.add('out'));setTimeout(()=>{pk.innerHTML=c.join('');[...pk.children].forEach(x=>{x.classList.add('out');requestAnimationFrame(()=>requestAnimationFrame(()=>x.classList.remove('out')))})},450)}
function auto(){clearInterval(ti);if(!still)ti=setInterval(()=>{if(!paused&&!document.hidden)deal()},10000)}
deal();auto();$('#more').onclick=()=>{deal();auto()};
pk.addEventListener('pointerenter',()=>paused=true);pk.addEventListener('pointerleave',()=>paused=false);pk.addEventListener('focusin',()=>paused=true);pk.addEventListener('focusout',()=>paused=false);
// events come straight from the map's own list, so this stays current between page builds
fetch('/events.json').then(r=>r.json()).then(j=>{const t=new Date(Date.now()-new Date().getTimezoneOffset()*6e4).toISOString().slice(0,10);
  EV=j.events.filter(v=>v.d0&&(v.d1||v.d0)>=t).sort((a,b)=>a.d0<b.d0?-1:1);qv=EV.slice(0,8);
  const el=$('#sEv');if(EV.length){el.innerHTML=EV.slice(0,4).map(v=>evCard(v)).join('');deal()}
  else el.innerHTML='<p class="lead">No dated events are listed right now. The events guide has the yearly ones.</p>'}).catch(()=>{$('#sEv').innerHTML='<p class="lead">The events list could not be loaded. <a href="/guide/events.html">Open the events guide.</a></p>'});
// outing ideas
const pb=$('#planbox'),pbs=[...document.querySelectorAll('.plan button')];
function plan(i){const p=V.plans[i];pbs.forEach((b,j)=>b.setAttribute('aria-pressed',j==i));pb.innerHTML=`<h3>${esc(p.title)}</h3><p>${esc(p.intro)}</p><ol>${p.stops.map(s=>`<li><a href="${esc(s.h)}"><b>${esc(s.n)}</b></a><small>${esc(s.note)}</small></li>`).join('')}</ol><p class="mt" style="color:var(--mut);font-size:14px;margin:12px 0 0">${esc(V.fine)}</p>`}
pbs.forEach((b,i)=>{b.onclick=()=>plan(i);if(!inS(V.plans[i]))b.hidden=true});{const ok=V.plans.map((p,i)=>i).filter(i=>inS(V.plans[i]));if(ok.length)plan(ok[Math.random()*ok.length|0]);else{const s=$('#ideas');if(s)s.hidden=true}}
// pop-up sponsor space: paid messages from popups.json, always labelled; otherwise one quiet note about the space itself
const pop=$('#pop');let seen=false;try{seen=sessionStorage.getItem('wm-pop')=='1'}catch{}
function show(list,i){const a=list[i%list.length];pop.querySelector('.lb').textContent=a.house?'WallyMap':'Sponsored';pop.querySelector('b').textContent=a.title;pop.querySelector('p').textContent=a.text;
  const l=pop.querySelector('a');l.textContent=a.cta||'Learn more';l.href=a.url;l.rel=a.house?'':'sponsored noopener';pop.classList.add('on');
  if(list.length>1&&!still)setTimeout(()=>{if(!pop.classList.contains('on'))return;pop.classList.remove('on');setTimeout(()=>show(list,i+1),700)},12000)}
pop.querySelector('.x').onclick=()=>{pop.classList.remove('on');pop.dataset.off=1;try{sessionStorage.setItem('wm-pop','1')}catch{}};
fetch('/popups.json').then(r=>r.json()).then(j=>{const t=new Date().toISOString().slice(0,10),demo=Q.has('demo');
  let a=(j.popups||[]).filter(p=>p.title&&p.url&&(!p.until||p.until>=t)&&(!p.from||p.from<=t)&&(demo?true:!p.demo));
  if(!a.length&&j.house&&!seen)a=[Object.assign({house:true},j.house)];
  if(a.length&&!(seen&&a[0].house))setTimeout(()=>{if(!pop.dataset.off)show(shuf(a),0)},demo?800:6000)}).catch(()=>{});
"""
def build():
    from PIL import Image
    for k in CR:                                                   # keep the wide photographs a sensible size
        f = f'../docs/img/{k}.jpg'; im = Image.open(f)
        if im.width > 1600: im.resize((1600, round(im.height * 1600 / im.width)), Image.LANCZOS).save(f, quality=72, optimize=True, progressive=True)
    n = {k: len(v) for k, v in POOL.items()}
    hero = ''.join(f'<img src="/img/{k}.jpg" alt="{"Lake Wallenpaupack" if i == 0 else ""}" data-c="Photo: {credit(k)}"{" class=on fetchpriority=high" if i == 0 else " loading=lazy"}>' for i, k in enumerate(HERO))
    tiles = lambda L: '<div class="tiles">' + ''.join(f'<a href="{h}">{e(t)}</a>' for h, t in L) + '</div>'
    sec = lambda sid, kick, h2, lead, gid, more, mt, L: f'<section id="{sid}"><div class="kick">{kick}</div><div class="sh"><h2>{h2}</h2><a class="btn sm ghost" href="{more}">{mt}</a></div><p class="lead">{lead}</p><div class="strip" id="{gid}"></div>{tiles(L)}</section>'
    desc = 'Planning a visit to Lake Wallenpaupack? Where to eat, what is on and things to do, with fresh suggestions every time you look and the whole lake on a 3D map.'
    credits = ' · '.join(f'<a href="{e(v["source"])}" rel="noopener">{e(v["title"].rsplit(".", 1)[0])}</a> by {e(v["artist"])} ({e(v["licence"])})' for v in CR.values())
    doc = f"""<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Visit Lake Wallenpaupack: Where to Eat, Events and Things to Do | WallyMap</title><meta name="description" content="{e(desc)}"><link rel="canonical" href="https://wallymap.com/visit/">
<meta property="og:title" content="Visit Lake Wallenpaupack"><meta property="og:description" content="{e(desc)}"><meta property="og:image" content="https://wallymap.com/img/lake-dawn.jpg"><meta property="og:url" content="https://wallymap.com/visit/"><meta property="og:site_name" content="WallyMap"><meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.ico" sizes="any"><link rel="icon" type="image/png" sizes="96x96" href="/favicon-96.png"><link rel="icon" type="image/svg+xml" href="/logo.svg"><link rel="apple-touch-icon" href="/icon-180.png"><link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@500;700&display=swap" rel="stylesheet">
<style>{CSS}</style></head><body>
<header class="bar"><a class="logo" href="/visit/"><img src="/logo.svg" alt="" width="34" height="34">WallyMap</a><nav aria-label="Sections"><a href="#eat">Eat &amp; drink</a><a href="#events">Events</a><a href="#do">Things to do</a><a href="#water">On the water</a><a href="#stay">Stay</a><a href="/guide/">All guides</a></nav><a class="btn sm" href="/">Open the 3D map</a></header>
<div class="hero">{hero}<div class="in"><div class="kick">Pocono lake country · Pennsylvania</div><h1>Lake Wallenpaupack</h1><p>Where to eat, what's on and what to do around the lake, with new ideas every time you look.</p><div class="cta"><a class="btn" href="#picks">Give me ideas</a><a class="btn ghost" href="/">Open the 3D map</a></div></div><span class="pc" id="hcr">Photo: {credit(HERO[0])}</span></div>
<main>
<div class="picks" id="picks"><div class="hd"><h2>Three ideas for today</h2><button class="btn sm" id="more" type="button">Show me three more</button></div><div class="grid" id="pk" aria-live="polite"></div></div>
{sec('eat', 'Eat &amp; drink', 'Tables worth the drive', 'A different handful each visit. The full guide lists every restaurant, bar, cafe and brewery around the lake, sorted by type and town.', 'sEat', '/guide/restaurants.html', 'All restaurants', [('/guide/restaurants.html', 'Restaurants and bars'), ('/guide/dock-and-dine.html', 'Arrive by boat'), ('/guide/waterfront-dining.html', 'By the water'), ('/guide/beer-wine-trail.html', 'Beer and wine trail')])}
<section id="events"><div class="kick">What's on</div><div class="sh"><h2>Coming up at the lake</h2><a class="btn sm ghost" href="/guide/events.html">All events</a></div><p class="lead">The next dated events on the map's list, soonest first.</p><div class="strip" id="sEv"></div></section>
{sec('do', 'Things to do', 'Fill a day', 'Museums, farms, nature reserves, music and more. Reshuffled every visit.', 'sDo', '/guide/things-to-do.html', 'All things to do', [('/guide/winter.html', 'Winter: ice fishing, snowmobiling, skiing'), ('/guide/things-to-do.html', 'Things to do'), ('/guide/hiking-and-outdoors.html', 'Hiking and outdoors'), ('/guide/fishing.html', 'Fishing'), ('/guide/history.html', 'History'), ('/guide/towns.html', 'Towns')])}
{'<section id="ideas"><div class="kick">Not sure where to start?</div><h2>An outing, already put together</h2><p class="lead">Pick the kind of day and get a short plan.</p><div class="plan">' + ''.join(f'<button type="button">{e(p["short"])}</button>' for p in plans) + '</div><div class="planbox" id="planbox"></div></section>' if plans else ''}
{sec('water', 'On the water', 'Get out on the lake', 'Boat tours, rentals, marinas and public launches.', 'sWater', '/guide/boat-rentals.html', 'Boat rentals and tours', [('/guide/boat-rentals.html', 'Boat rentals and tours'), ('/guide/marinas.html', 'Marinas'), ('/guide/public-access.html', 'Public beaches and launches'), ('/guide/boating-rules.html', 'Boating rules')])}
{sec('stay', 'Stay', 'Somewhere to wake up', 'Inns, lodges, cabins, motels and campgrounds near the water.', 'sStay', '/guide/places-to-stay.html', 'All places to stay', [('/guide/places-to-stay.html', 'Places to stay'), ('/guide/communities.html', 'Lake communities')])}
<div class="band"><img src="/img/lacawac.jpg" alt="" loading="lazy"><div><h2>See it all on one map</h2><p>Every place on this page is a pin on a 3D map of the whole lake, with marinas, launches, trails and towns.</p><a class="btn" href="/">Open the 3D map</a></div></div>
<footer><p>WallyMap is an independent guide to Lake Wallenpaupack, not affiliated with the places shown. Details can be out of date: check with the place before you go.</p>
<p>Place photos are shown from each place's own website and belong to them; the credit on each photo names the site. Owners can ask for a change or removal at any time through the <a href="/?business">business page</a>.</p>
<p>Lake photographs: {credits}.</p><p><a href="/advertise/">Advertise: visitor figures and options</a> · <a href="/?business">List or correct your business</a> · <a href="/guide/">All guides</a> · <a href="https://www.facebook.com/wallymap" rel="noopener">Facebook</a> · <a href="https://www.instagram.com/wallymapcom/" rel="noopener">Instagram</a> · Page built {TODAY}.</p></footer>
</main>
<aside class="pop" id="pop" aria-label="Sponsored message"><button class="x" type="button" aria-label="Close">×</button><span class="lb">Sponsored</span><b></b><p></p><a class="btn sm" href="#">Learn more</a></aside>
<script type="application/json" id="vd">{DATA}</script><script>{JS}</script>
<!-- Cloudflare Web Analytics: page views only, no cookies --><script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{{"token": "671646e84d3f4599956f46f296fa6530"}}'></script></body></html>"""
    import os; os.makedirs('../docs/visit', exist_ok=True); open('../docs/visit/index.html', 'w').write(doc)
    print('visit page', len(doc) // 1024, 'KB;', n)
if __name__ == '__main__': build()
