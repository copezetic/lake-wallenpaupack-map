"""The visitor brochure at /visit/: restaurants, events and things to do first, with rotating suggestions and a small pop-up
sponsor space. Everything shown is already on the map: place names, kinds and towns from lake-data.json, events read live from
events.json, outing ideas from plans.json. Place pictures are shown from each place's own website (food_photos.json and
place_photos.json, reviewed one by one) with credit; the wide lake photographs in docs/img are openly licensed (credits.json).
Run after build_seo.py (it reads docs/place/index.json for page addresses)."""
import re, json, html, re, datetime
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
for pid in PH:
    if pid in BY and pid in SL and BY[pid]['cat'] != 'shops': POOL['do' if _sz(BY[pid]) == 'w' else {'food': 'eat', 'nature': 'do', 'water': 'water', 'stay': 'stay'}[BY[pid]['cat']]].append(item(pid))
plans = []
for pl in PLANS['plans'] if PLANS.get('approved') else []:
    st = [{'n': BY[s['poi']]['name'], 'h': f'/place/{SL[s["poi"]]}.html', 'note': s.get('note', '')} for s in pl['stops'] if s['poi'] in BY and s['poi'] in SL]
    if st: plans.append({'id': pl['id'], 'short': pl['short'], 'title': pl['title'], 'intro': pl['intro'], 'stops': st, **({'z': 's'} if pl.get('season') == 'warm' else {'z': 'w'} if pl.get('season') == 'cold' else {})})
import os
_sl = lambda n: re.sub(r'[^a-z0-9]+', '-', n.lower()).strip('-')
_EPH = json.load(open('event_photos.json'))['photos']
EVS = {}                                            # event name -> [its page, picture, credit]
for n_ in {v['n'] for v in json.load(open('../docs/events.json'))['events']} | set(_EPH):
    h_ = f'/event/{_sl(n_)}.html'; p_ = _EPH.get(n_, {}); EVS[n_] = [h_ if os.path.exists('../docs' + h_) else '', p_.get('src', ''), p_.get('credit', '')]
DATA = json.dumps({'ev': EVS, 'pool': POOL, 'plans': plans, 'fine': PLANS.get('fine', '')}, separators=(',', ':')).replace('</', '<\\/')
credit = lambda k: f'{e(CR[k]["artist"].split(" from ")[0])}, {e(CR[k]["licence"])}'
import sitenav, weekly
HERO = ['lake-dawn', 'lake-shore', 'lake-mist', 'lake-dusk']
CSS = """
:root{--paper:#f6f0e2;--card:#fffdf7;--ink:#1e2f3a;--mut:#5d6b73;--lake:#1f4a5f;--deep:#12303f;--sun:#c9562c;--pine:#3f6b4f;--line:#e0d6c0;--shadow:0 10px 30px rgba(30,47,58,.14)}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){--paper:#10202a;--card:#182c38;--ink:#f1eadb;--mut:#a9b7bd;--lake:#7fc0d6;--deep:#0b1920;--sun:#f08a5d;--pine:#8fc7a1;--line:#2b4250;--shadow:0 10px 30px rgba(0,0,0,.45)}}
:root[data-theme="dark"]{--paper:#10202a;--card:#182c38;--ink:#f1eadb;--mut:#a9b7bd;--lake:#7fc0d6;--deep:#0b1920;--sun:#f08a5d;--pine:#8fc7a1;--line:#2b4250;--shadow:0 10px 30px rgba(0,0,0,.45)}
*{box-sizing:border-box}html{scroll-behavior:smooth;scroll-padding-top:112px}
body{margin:0;background:var(--paper);color:var(--ink);font:400 17px/1.5 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;overflow-x:hidden}
h1,h2,h3,.serif{font-family:'Cormorant Garamond',Georgia,serif;font-weight:700;line-height:1.05;margin:0}
a{color:inherit}
.bar{position:sticky;top:0;z-index:20;background:color-mix(in srgb,var(--paper) 92%,transparent);backdrop-filter:blur(8px);border-bottom:1px solid var(--line);display:flex;align-items:center;gap:14px;padding:8px 16px}
.bar .logo img{vertical-align:-8px;margin-right:8px}.bar .logo{font:700 24px 'Cormorant Garamond',Georgia,serif;text-decoration:none;white-space:nowrap}
.btn{display:inline-block;background:var(--sun);color:#fff;text-decoration:none;font-weight:700;padding:11px 18px;border-radius:99px;border:0;cursor:pointer;font-size:16px;white-space:nowrap}
.btn.ghost{background:transparent;color:inherit;border:2px solid currentColor}.btn.sm{padding:7px 13px;font-size:14px}
.hero{position:relative;min-height:430px;display:flex;align-items:flex-end;color:#fff;background:#12303f;z-index:12}
.hero img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0;transition:opacity 1.6s}.hero img.on{opacity:1}
.hero:after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(10,25,33,.2) 10%,rgba(10,25,33,.8))}
.hero .in{position:relative;z-index:2;padding:40px 16px 34px;max-width:1120px;margin:0 auto;width:100%}
.hero .ss{margin:0;max-width:560px;flex:none}.hero .ss input{font-size:18px;padding:14px 20px;border:0;box-shadow:0 8px 26px rgba(0,0,0,.35);background:#fffdf7;color:#1e2f3a}.hero .ss input::placeholder{color:#5d6b73;opacity:1}.hero .sr{position:absolute;left:0;right:0;top:calc(100% + 8px);width:auto;max-height:46vh;margin:0;color:var(--ink);text-align:left;box-shadow:var(--shadow)}
.kick{font-size:13px;letter-spacing:.2em;text-transform:uppercase;font-weight:700;color:var(--sun)}.hero .kick{color:#ffd9b8}
.hero h1{font-size:clamp(42px,7vw,76px);text-wrap:balance}.hero .in>p{font-size:clamp(17px,2.2vw,21px);max-width:34em;margin:8px 0 18px}
.hero .pc{position:absolute;right:10px;bottom:6px;z-index:1;font-size:11px;opacity:.8}@media(max-width:700px){.hero{min-height:300px}.hero .in{padding:28px 16px 30px}}
main{max-width:1120px;margin:0 auto;padding:0 16px}
section{padding:38px 0 6px}section.wl{padding:0}section>h2{font-size:clamp(31px,4.4vw,44px)}section>.lead{color:var(--mut);margin:6px 0 18px;max-width:40em}
.jump{position:sticky;top:var(--jt,51px);z-index:10;background:color-mix(in srgb,var(--paper) 94%,transparent);backdrop-filter:blur(8px);border-bottom:1px solid var(--line)}
.jump div{max-width:1120px;margin:0 auto;padding:8px 12px;display:flex;gap:4px;overflow-x:auto;scrollbar-width:none}.jump div::-webkit-scrollbar{display:none}
.jump a{flex:none;text-decoration:none;font-weight:650;font-size:15px;padding:7px 13px;border-radius:99px;color:var(--mut)}.jump a:hover{color:var(--ink)}.jump a.on{background:var(--lake);color:var(--paper)}
.strip{display:grid;gap:16px;grid-template-columns:repeat(4,1fr)}.strip.three{grid-template-columns:repeat(3,1fr)}@media(max-width:980px){.strip,.strip.three{grid-template-columns:repeat(2,1fr)}}
.cd{position:relative;background:var(--card);border:1px solid var(--line);border-radius:16px;overflow:hidden;display:flex;flex-direction:column}.cd:hover{border-color:var(--sun)}
.cd .im{position:relative;aspect-ratio:3/2;background:linear-gradient(140deg,#12303f,#1f4a5f 60%,#3f6b4f)}.cd .im img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.cd .dt{position:absolute;left:10px;top:10px;background:#fffdf7;color:#1e2f3a;border-radius:10px;padding:5px 10px 6px;text-align:center;font:700 11.5px/1.15 system-ui;text-transform:uppercase;letter-spacing:.06em;box-shadow:0 3px 10px rgba(0,0,0,.3)}.cd .dt b{display:block;font-size:23px;line-height:1;letter-spacing:0}
.cd .tag{font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--sun)}
.cd .bd{padding:12px 14px 12px;display:flex;flex-direction:column;gap:3px;flex:1;min-width:0}.cd h3{font-size:23px}.cd h3 a{text-decoration:none}.cd h3 a:after{content:"";position:absolute;inset:0}.cd h3 a:focus-visible{outline:none}.cd:focus-within{outline:2px solid var(--sun);outline-offset:2px}
.cd .mt{color:var(--mut);font-size:14.5px;line-height:1.35}.cd .ft{margin-top:auto;padding-top:7px;display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:11.5px;color:var(--mut)}.cd .ft span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cd .ft a{position:relative;z-index:1;flex:none;font-size:14px;font-weight:700;color:var(--lake);text-decoration:none;padding:5px 0 5px 10px}.cd .ft a:hover{text-decoration:underline}
@media(max-width:620px){#sEv .cd:nth-child(n+6),#sEat .cd:nth-child(n+4),#sDo .cd:nth-child(n+4),#sWater .cd:nth-child(n+4),#sStay .cd:nth-child(n+4){display:none}#events .sh h2{flex:1 0 100%}section{padding-top:30px}section>.tiles{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;margin:14px -16px 0;padding:0 16px}section>.tiles::-webkit-scrollbar{display:none}section>.tiles a{flex:none}#need>.tiles{flex-wrap:wrap}.strip,.strip.three{grid-template-columns:1fr;gap:10px}.cd{flex-direction:row}.cd .im{flex:0 0 112px;aspect-ratio:auto;min-height:112px}.cd h3{font-size:21px}.cd .bd{padding:10px 12px 8px}.cd .dt{left:8px;top:8px}}
.biz{border-top:1px solid var(--line);margin-top:38px;padding-top:20px;color:var(--mut);font-size:15.5px}.biz a{color:var(--ink);font-weight:650}
.tiles{display:flex;flex-wrap:wrap;gap:8px;margin:16px 0 0}.tiles a{background:var(--card);border:1px solid var(--line);border-radius:99px;padding:9px 15px;text-decoration:none;font-weight:600;font-size:15px}.tiles a:hover{border-color:var(--sun);color:var(--sun)}
.sh{display:flex;align-items:end;gap:12px;flex-wrap:wrap}.sh h2{flex:1;font-size:clamp(31px,4.4vw,44px)}
.plan{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px}.plan button{background:var(--card);border:1px solid var(--line);color:inherit;border-radius:99px;padding:9px 16px;font:600 15px system-ui;cursor:pointer}.plan button[aria-pressed=true]{background:var(--lake);color:var(--paper);border-color:var(--lake)}
.planbox{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:18px 20px}.planbox h3{font-size:30px}.planbox ol{margin:10px 0 0;padding-left:22px}.planbox li{margin:7px 0}.planbox small{display:block;color:var(--mut)}
.band{position:relative;margin:54px 0 0;color:#fff;border-radius:22px;overflow:hidden;min-height:300px;display:flex;align-items:center;background:#12303f}
.band img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.band:after{content:"";position:absolute;inset:0;background:rgba(10,25,33,.55)}
.band div{position:relative;z-index:1;padding:30px 24px;max-width:36em}.band h2{font-size:clamp(34px,5vw,54px)}.band p{margin:8px 0 16px}
footer{color:var(--mut);font-size:13.5px;padding:34px 0 90px}footer a{color:inherit}
.pop{position:fixed;right:14px;bottom:14px;z-index:40;width:min(340px,calc(100vw - 28px));background:var(--card);color:var(--ink);border:1px solid var(--line);border-radius:16px;box-shadow:var(--shadow);padding:14px 40px 14px 16px;transform:translateY(calc(100% + 110px));visibility:hidden;transition:transform .5s,visibility .5s}
.pop.on{transform:none;visibility:visible}.pop .lb{font-size:11px;letter-spacing:.16em;text-transform:uppercase;font-weight:700;color:var(--sun)}.pop b{display:block;font:700 23px/1.1 'Cormorant Garamond',Georgia,serif;margin:3px 0}.pop p{margin:0 0 8px;font-size:14.5px}
.pop .x{position:absolute;right:6px;top:6px;width:32px;height:32px;border:0;background:none;color:inherit;font-size:22px;cursor:pointer;border-radius:99px}.pop .x:hover{background:var(--line)}
@media(max-width:700px){.bar .btn{display:none}}
.emb .bar,.emb .band{display:none}.emb{--jt:0px}.emb .wl{margin-top:18px}.emb .hero{min-height:230px}.emb .hero h1{font-size:40px}.emb .hero .in{padding-top:24px}.emb footer{padding-bottom:70px}
@media (prefers-reduced-motion:reduce){*{transition:none!important;scroll-behavior:auto!important}}
"""
JS = r"""
const V=JSON.parse(document.getElementById('vd').textContent),P=V.pool,$=s=>document.querySelector(s),esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const still=matchMedia('(prefers-reduced-motion:reduce)').matches,Q=new URLSearchParams(location.search);
const shuf=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
const TD=new Date(Date.now()-new Date().getTimezoneOffset()*6e4).toISOString().slice(0,10);
const MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const pic=(i,c)=>i?`<img loading="lazy" referrerpolicy="no-referrer" alt="" src="${esc(i)}" onerror="const c=this.closest('.cd').querySelector('.ft span');if(c)c.textContent='';this.remove()">`:'';
function card(o,tag){return `<article class="cd"><div class="im">${pic(o.i)}</div><div class="bd">${tag?`<span class="tag">${tag}</span>`:''}<h3><a href="${esc(o.h)}">${esc(o.n)}</a></h3><div class="mt">${esc([o.k,o.t].filter(Boolean).join(' · '))}</div>${o.s?`<div class="mt">Serves ${esc(o.s)}</div>`:''}<div class="ft"><span>Photo: ${esc(o.c)}</span><a href="${esc(o.m)}" aria-label="${esc(o.n)} on the 3D map">On the map</a></div></div></article>`}
function when(v){const a=new Date(v.d0+'T12:00'),b=v.d1?new Date(v.d1+'T12:00'):null;let s=MON[a.getMonth()]+' '+a.getDate();if(b)s+=(b.getMonth()==a.getMonth()?'–':' – '+MON[b.getMonth()]+' ')+b.getDate();return s+(v.time?' · '+v.time:'')}
const DAY=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'],plus=(d,n)=>{const x=new Date(d+'T12:00');x.setDate(x.getDate()+n);return new Date(x-x.getTimezoneOffset()*6e4).toISOString().slice(0,10)};
// an event opens its own page here; one with no page of its own goes to the organiser
function evCard(v,tag){const on=v.d0<TD&&v.d1,d=on?TD:v.d0,a=new Date(d+'T12:00'),m=V.ev[v.n]||['','',''],out=!m[0]&&v.url,near=d==TD?'Today':d==plus(TD,1)?'Tomorrow':'';return `<article class="cd"><div class="im">${pic(m[1])}<span class="dt">${DAY[a.getDay()]}<b>${a.getDate()}</b>${MON[a.getMonth()]}</span></div><div class="bd">${tag||near?`<span class="tag">${tag||near}</span>`:''}<h3><a href="${esc(m[0]||v.url||'/guide/events.html')}"${out?' rel="nofollow noopener"':''}>${esc(v.n)}</a></h3><div class="mt">${esc(when(v))}</div><div class="mt">${esc(v.where||'')}</div>${m[1]?`<div class="ft"><span>Photo: ${esc(m[2])}</span></div>`:''}</div></article>`}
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
// three ideas: somewhere to eat, something to do, something coming up; they change only when asked
let qe=shuf(P.eat),qd=shuf(P.do.concat(P.water)),qv=[];const pk=$('#pk');
const next=q=>{const o=q.shift();q.push(o);return o};
function deal(){pk.innerHTML=[card(next(qe),'Eat here'),card(next(qd),'Do this'),qv.length?evCard(next(qv),'Go to this'):card(next(qd),'Or this')].join('')}
deal();$('#more').onclick=deal;
// events come straight from the map's own list, so this stays current between page builds
fetch('/events.json').then(r=>r.json()).then(j=>{const t=new Date(Date.now()-new Date().getTimezoneOffset()*6e4).toISOString().slice(0,10);
  const st=v=>v.d0<t?t:v.d0,len=v=>v.d1?(new Date(v.d1)-new Date(v.d0))/864e5:0,EV=j.events.filter(v=>v.d0&&(v.d1||v.d0)>=t).sort((a,b)=>(len(a)>9)-(len(b)>9)||(st(a)<st(b)?-1:st(a)>st(b)?1:0));
  const sun=plus(t,(7-new Date(t+'T12:00').getDay())%7),wk=EV.filter(v=>st(v)<=sun).length;qv=shuf(EV.slice(0,10));
  const el=$('#sEv');if(EV.length){el.innerHTML=EV.slice(0,8).map(v=>evCard(v)).join('');if(wk>1)$('#evn').textContent=wk+' events from today through Sunday, then more in the calendar.';deal()}
  else el.innerHTML='<p class="lead">No dated events are listed right now. The events guide has the yearly ones.</p>'}).catch(()=>{$('#sEv').innerHTML='<p class="lead">The events list could not be loaded. <a href="/guide/events.html">Open the events guide.</a></p>'});
// the bar of sections: marks the one on screen and keeps its button in view
{const b=$('.bar');if(b&&b.offsetHeight)document.documentElement.style.setProperty('--jt',b.offsetHeight+'px');
 const J=[...document.querySelectorAll('.jump a')],S=J.map(a=>$(a.getAttribute('href'))),row=$('.jump div');let was=-1;
 const mark=()=>{let k=-1;S.forEach((x,i)=>{if(x&&x.getBoundingClientRect().top<170)k=i});if(innerHeight+scrollY>document.body.scrollHeight-4)k=S.length-1;if(k==was)return;was=k;J.forEach((a,i)=>{a.classList.toggle('on',i==k);if(i==k){a.setAttribute('aria-current','true');row.scrollLeft=a.offsetLeft-row.offsetLeft-60}else a.removeAttribute('aria-current')})};
 addEventListener('scroll',mark,{passive:true});mark()}
// outing ideas
const pb=$('#planbox'),pbs=[...document.querySelectorAll('.plan button')];
function plan(i){const p=V.plans[i];pbs.forEach((b,j)=>b.setAttribute('aria-pressed',j==i));pb.innerHTML=`<h3>${esc(p.title)}</h3><p>${esc(p.intro)}</p><ol>${p.stops.map(s=>`<li><a href="${esc(s.h)}"><b>${esc(s.n)}</b></a><small>${esc(s.note)}</small></li>`).join('')}</ol><p class="mt" style="color:var(--mut);font-size:14px;margin:12px 0 0">${esc(V.fine)}</p>`}
pbs.forEach((b,i)=>{b.onclick=()=>plan(i);if(!inS(V.plans[i]))b.hidden=true});{const ok=V.plans.map((p,i)=>i).filter(i=>inS(V.plans[i]));if(ok.length)plan(ok[Math.random()*ok.length|0]);else{const s=$('#ideas');if(s)s.hidden=true}}
// pop-up sponsor space: paid messages from popups.json, always labelled; with none running, nothing pops up
const pop=$('#pop');let seen=false;try{seen=sessionStorage.getItem('wm-pop')=='1'}catch{}
function show(list,i){const a=list[i%list.length];pop.querySelector('.lb').textContent=a.house?'WallyMap':'Sponsored';pop.querySelector('b').textContent=a.title;pop.querySelector('p').textContent=a.text;
  const l=pop.querySelector('a');l.textContent=a.cta||'Learn more';l.href=a.url;l.rel=a.house?'':'sponsored noopener';pop.classList.add('on');
  if(list.length<2)setTimeout(()=>{if(pop.matches(':hover,:focus-within'))return;pop.classList.remove('on');if(a.house)try{sessionStorage.setItem('wm-pop','1')}catch{}},8000);   // a lone message slides away again after 8 seconds
  if(list.length>1&&!still)setTimeout(()=>{if(!pop.classList.contains('on'))return;pop.classList.remove('on');setTimeout(()=>show(list,i+1),700)},12000)}
pop.querySelector('.x').onclick=()=>{pop.classList.remove('on');pop.dataset.off=1;try{sessionStorage.setItem('wm-pop','1')}catch{}};
fetch('/popups.json').then(r=>r.json()).then(j=>{const t=new Date().toISOString().slice(0,10),demo=Q.has('demo');
  let a=(j.popups||[]).filter(p=>p.title&&p.url&&(!p.until||p.until>=t)&&(!p.from||p.from<=t)&&(demo?true:!p.demo));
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
    chips = lambda key: tiles([(h, l) for l, h, _ in next(m for m in sitenav.MENU if m[0] == key)[4] if not re.match('All (rest|things|places)', l)])
    sec = lambda sid, h2, lead, gid, more, mt, key: f'<section id="{sid}"><div class="sh"><h2>{h2}</h2><a class="btn sm ghost" href="{more}">{mt}</a></div><p class="lead">{lead}</p><div class="strip" id="{gid}"></div>{chips(key)}</section>'
    jump = '<nav class="jump" aria-label="On this page"><div>' + ''.join(f'<a href="#{i}">{t}</a>' for i, t in [('events', 'What’s on'), ('picks', 'Ideas'), ('eat', 'Eat'), ('do', 'Things to do'), ('water', 'On the water'), ('stay', 'Stay'), ('need', 'Shops &amp; help')]) + '</div></nav>'
    desc = 'Planning a visit to Lake Wallenpaupack? Where to eat, what is on and things to do, with fresh suggestions every time you look and the whole lake on a 3D map.'
    credits = ' · '.join(f'<a href="{e(v["source"])}" rel="noopener">{e(v["title"].rsplit(".", 1)[0])}</a> by {e(v["artist"])} ({e(v["licence"])})' for v in CR.values())
    doc = f"""<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Visit Lake Wallenpaupack: Where to Eat, Events and Things to Do | WallyMap</title><meta name="description" content="{e(desc)}"><link rel="canonical" href="https://wallymap.com/visit/">
<meta property="og:title" content="Visit Lake Wallenpaupack"><meta property="og:description" content="{e(desc)}"><meta property="og:image" content="https://wallymap.com/img/lake-dawn.jpg"><meta property="og:url" content="https://wallymap.com/visit/"><meta property="og:site_name" content="WallyMap"><meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.ico" sizes="any"><link rel="icon" type="image/png" sizes="96x96" href="/favicon-96.png"><link rel="icon" type="image/svg+xml" href="/logo.svg"><link rel="apple-touch-icon" href="/icon-180.png"><link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@500;700&display=swap" rel="stylesheet">
<style>{CSS}{sitenav.CSS}</style>{weekly.STYLES}{weekly.SCRIPT}</head><body>
{sitenav.header('/visit/', ' sm')}<script>{sitenav.JS}</script>
<div class="hero">{hero}<div class="in"><div class="kick">Pocono lake country · Pennsylvania</div><h1>Lake Wallenpaupack</h1><p>Where to eat, what’s on and what to do around the lake.</p>{sitenav.search('h', 'Search a place, a town or “pizza”')}</div><span class="pc" id="hcr">Photo: {credit(HERO[0])}</span></div>
{jump}
<main>
{sitenav.tiles()}
<section id="events"><div class="sh"><h2>What’s on</h2><a class="btn sm ghost" href="/guide/this-weekend.html">This weekend</a><a class="btn sm ghost" href="/guide/events.html">Events calendar</a></div><p class="lead" id="evn">The next events around the lake, soonest first.</p><div class="strip" id="sEv"></div></section>
{weekly.FORM}
<section id="picks"><div class="sh"><h2>Not sure? Three ideas</h2><button class="btn sm" id="more" type="button">Show three more</button></div><p class="lead">Somewhere to eat, something to do and something to go to.</p><div class="strip three" id="pk" aria-live="polite"></div></section>
{sec('eat', 'Where to eat', 'A few to start with, different each visit. The full list is sorted by type and town.', 'sEat', '/guide/restaurants.html', 'All restaurants', 'eat')}
{sec('do', 'Things to do', 'Museums, farms, trails, music and more.', 'sDo', '/guide/things-to-do.html', 'All things to do', 'do')}
{'<section id="ideas"><h2>A ready-made outing</h2><p class="lead">Pick the kind of day and get a short plan.</p><div class="plan">' + ''.join(f'<button type="button">{e(p["short"])}</button>' for p in plans) + '</div><div class="planbox" id="planbox"></div></section>' if plans else ''}
{sec('water', 'On the water', 'Boat rentals, marinas, beaches and launches.', 'sWater', '/guide/boat-rentals.html', 'Boat rentals and tours', 'water')}
{sec('stay', 'Places to stay', 'Inns, lodges, cabins and campgrounds near the lake.', 'sStay', '/guide/places-to-stay.html', 'All places to stay', 'stay')}
<section id="need"><h2>Shops &amp; help</h2><p class="lead">Groceries, gas, a pharmacy, or someone to fix the sink.</p>{chips('stock')}</section>
<div class="band"><img src="/img/lacawac.jpg" alt="" loading="lazy"><div><h2>See it all on one map</h2><p>Every place on this page is a pin on a 3D map of the whole lake, with marinas, launches, trails and towns.</p><a class="btn" href="/">Open the 3D map</a></div></div>
<p class="biz">Run a business at the lake? <a href="/?business">Add or correct your listing</a> for free, or <a href="/advertise/">see the advertising options</a>.</p>
<footer><p>WallyMap is an independent guide to Lake Wallenpaupack, not affiliated with the places shown. Details can be out of date: check with the place before you go.</p>
<p>Place photos are shown from each place's own website and belong to them; the credit on each photo names the site. Owners can ask for a change or removal at any time through the <a href="/?business">business page</a>.</p>
<p>Lake photographs: {credits}.</p><p><a href="/guide/">All guides</a> · <a href="https://www.facebook.com/wallymap" rel="noopener">Facebook</a> · <a href="https://www.instagram.com/wallymapcom/" rel="noopener">Instagram</a> · Page built {TODAY}.</p></footer>
</main>
<aside class="pop" id="pop" aria-label="Sponsored message"><button class="x" type="button" aria-label="Close">×</button><span class="lb">Sponsored</span><b></b><p></p><a class="btn sm" href="#">Learn more</a></aside>
<script type="application/json" id="vd">{DATA}</script><script>{JS}</script>
<!-- Cloudflare Web Analytics: page views only, no cookies --><script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{{"token": "671646e84d3f4599956f46f296fa6530"}}'></script></body></html>"""
    import os; os.makedirs('../docs/visit', exist_ok=True); open('../docs/visit/index.html', 'w').write(doc)
    print('visit page', len(doc) // 1024, 'KB;', n)
if __name__ == '__main__': build()
