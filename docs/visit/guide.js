const V=JSON.parse(document.getElementById('vd').textContent),P=V.pool,$=s=>document.querySelector(s),esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const still=matchMedia('(prefers-reduced-motion:reduce)').matches,Q=new URLSearchParams(location.search);
const shuf=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
const lakeDay=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/New_York'}).format(new Date());
const TD=lakeDay();
if(TD>'2027-01-31')$('#restaurantMonth')?.remove();else $('#restaurantMonth')?.removeAttribute('hidden');
setInterval(()=>{if(TD!==lakeDay())location.reload()},15000);
const MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const pic=i=>i?`<img loading="lazy" referrerpolicy="no-referrer" alt="" src="${esc(i)}" onerror="const c=this.closest('.cd').querySelector('.ft span');if(c)c.textContent='';this.remove()">`:'';
function card(o,tag){return `<article class="cd"><div class="im">${pic(o.i)}</div><div class="bd">${tag?`<span class="tag">${tag}</span>`:''}<h3><a href="${esc(o.h)}">${esc(o.n)}</a></h3><div class="mt">${esc([o.k,o.t].filter(Boolean).join(' · '))}</div>${o.s?`<div class="mt">Serves ${esc(o.s)}</div>`:''}<div class="ft"><span>Photo: ${esc(o.c)}</span><a href="${esc(o.m)}" aria-label="${esc(o.n)} on the 3D map">On the map</a></div></div></article>`}
function when(v){const a=new Date(v.d0+'T12:00'),b=v.d1?new Date(v.d1+'T12:00'):null;let s=DAY[a.getDay()]+', '+MON[a.getMonth()]+' '+a.getDate();if(b)s+=(b.getMonth()==a.getMonth()?'–':' – '+MON[b.getMonth()]+' ')+b.getDate();return s+(v.time?' · '+v.time:'')}
const DAY=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'],plus=(d,n)=>{const x=new Date(d+'T12:00');x.setDate(x.getDate()+n);return new Date(x-x.getTimezoneOffset()*6e4).toISOString().slice(0,10)};
// an event opens its own page here; one with no page of its own goes to the organiser
function evCard(v,tag){const on=v.d0<TD&&v.d1,d=on?TD:v.d0,a=new Date(d+'T12:00'),m=V.ev[v.n]||['','',''],out=!m[0]&&v.url,near=d==TD?'Today':d==plus(TD,1)?'Tomorrow':'';return `<article class="cd"><div class="im">${m[1]?`<img loading="lazy" referrerpolicy="no-referrer" alt="" src="${esc(m[1])}" onerror="eventPhotoFallback(this)">`:''}<span class="dt">${MON[a.getMonth()]}<b>${a.getDate()}</b></span></div><div class="bd">${tag||near?`<span class="tag">${tag||near}</span>`:''}<h3><a href="${esc(m[0]||v.url||'/guide/events.html')}"${out?' rel="nofollow noopener"':''}>${esc(v.n)}</a></h3><div class="mt">${esc(when(v))}</div><div class="mt">${esc(v.where||'')}</div>${m[1]?`<div class="ft"><span>Photo: ${esc(m[2])}</span></div>`:''}</div></article>`}
// inside the map's guide panel: map links talk to the map, everything else opens as a full page
if(Q.has('embed')&&parent!==window){document.body.classList.add('emb');document.addEventListener('click',ev=>{const a=ev.target.closest('a[href]');if(!a)return;const h=a.getAttribute('href');
  if(h[0]=='#')return;if(h=='/'){ev.preventDefault();parent.postMessage({wm:'min'},location.origin);return}
  if(h.startsWith('/?p=')){ev.preventDefault();parent.postMessage({wm:'place',id:decodeURIComponent(h.slice(4))},location.origin);return}
  a.target='_top'});
  document.querySelectorAll('a[href="/"]').forEach(a=>a.textContent='Show the whole map')}
// Only request another full-width photo when selected. Keep its credit in sync.
const photos = [...document.querySelectorAll('.hero > img')];
const controls = [...document.querySelectorAll('.photos button')];
let requested = 0;
controls.forEach((button, i) => {
  button.onclick = async () => {
    requested = i;
    const photo = photos[i];
    if (!photo.hasAttribute('src')) photo.src = photo.dataset.src;
    try { await photo.decode(); }
    catch { if (!photo.classList.contains('on')) photo.removeAttribute('src'); return; }
    if (requested !== i) return;
    photos.forEach((p, j) => {
      p.classList.toggle('on', i === j);
      controls[j].setAttribute('aria-pressed', String(i === j));
    });
    $('#hcr').textContent = photo.dataset.c;
    $('#hcr').href = button.dataset.credit;
  };
});
const compact = matchMedia('(max-width:465px)');
const promptText = $('#sh').placeholder;
function resizeSearch() {
  $('#sh').placeholder = compact.matches ? 'Search places or towns' : promptText;
}
compact.addEventListener('change', resizeSearch);
resizeSearch();
$('.hero form').addEventListener('submit', event => {
  if ($('#sh').value.trim().length < 2 || $('.hero .sr').hidden) {
    event.preventDefault();
    event.stopImmediatePropagation();
    $('#sh').focus();
  }
});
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
Promise.all([fetch('/events.json').then(r=>r.json()),fetch('/music.json').then(r=>r.json()).catch(()=>({gigs:[]}))]).then(([j,mu])=>{
  const t=TD;
  for(const g of mu.gigs){
    if(j.events.some(e=>e.d0===g.d&&(e.n===g.act||e.note?.includes(g.act))))continue;
    const n=(g.what?.startsWith('Fireside Live')?'Fireside Live · ':'')+g.act+' at '+g.venue;
    V.ev[n]=['',...(V.ev[g.act]||['','/img/lake-mist.jpg','Lake Wallenpaupack']).slice(1)];
    j.events.push({...g,n,d0:g.d});
  }
  const st=v=>v.d0<t?t:v.d0,len=v=>v.d1?(new Date(v.d1)-new Date(v.d0))/864e5:0,EV=j.events.map(v=>v.dates?{...v,d0:v.dates.find(d=>d>=t),d1:null}:v).filter(v=>v.d0&&(v.d1||v.d0)>=t).sort((a,b)=>(len(a)>9)-(len(b)>9)||(st(a)<st(b)?-1:st(a)>st(b)?1:0));
  const sun=plus(t,(7-new Date(t+'T12:00').getDay())%7),wk=EV.filter(v=>st(v)<=sun).length;qv=shuf(EV.slice(0,10));
  const el=$('#sEv');if(EV.length){el.innerHTML=EV.slice(0,8).map(v=>evCard(v)).join('');if (EV.length > 4) {
    const expand = $('#expand');
    expand.hidden = false;
    expand.onclick = () => {
      const open = el.classList.toggle('all');
      expand.setAttribute('aria-expanded', String(open));
      expand.textContent = open ? 'Fewer events' : 'More events';
      if (!open) expand.scrollIntoView({ block:'nearest' });
    };
  }
  if(wk>1)$('#evn').textContent=wk+' events from today through Sunday, then more in the calendar.';deal()}
  else el.innerHTML='<p class="lead">No dated events are listed right now. The events guide has the yearly ones.</p>'}).catch(()=>{$('#sEv').innerHTML='<p class="lead">The events list could not be loaded. <a href="/guide/events.html">Open the events guide.</a></p>'});
// Reveal the section index when the illustrated navigation scrolls away.
const jump = $('.jump');
const links = [...jump.querySelectorAll('a')];
const sections = links.map(a => $(a.hash));
let current = -1;
function markSection() {
  const edge = $('.bar').offsetHeight;
  jump.classList.toggle('shown', $('#find').getBoundingClientRect().bottom <= edge + jump.offsetHeight);
  let active = -1;
  sections.forEach((section, i) => {
    if (section && section.getBoundingClientRect().top <= edge + jump.offsetHeight + 8) active = i;
  });
  if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) active = sections.length - 1;
  if (active === current) return;
  current = active;
  links.forEach((a, i) => {
    a.classList.toggle('on', i === active);
    if (i === active) {
      a.setAttribute('aria-current', 'location');
      a.parentNode.scrollLeft = a.offsetLeft - a.parentNode.offsetLeft - 50;
    } else a.removeAttribute('aria-current');
  });
}
new ResizeObserver(() => {
  document.documentElement.style.setProperty('--jt', $('.bar').offsetHeight + 'px');
  markSection();
}).observe($('.bar'));
addEventListener('scroll', markSection, { passive: true });
markSection();
// outing ideas
const pb=$('#planbox'),pbs=[...document.querySelectorAll('.plan button')];
function planStop(s){
  const image=s.image?`<figure><a href="${esc(s.h)}" tabindex="-1" aria-hidden="true"><img loading="lazy" decoding="async" referrerpolicy="no-referrer" src="${esc(s.image)}" alt="" onerror="this.closest('figure').remove()"></a>
    <figcaption><a href="${esc(s.source)}" rel="nofollow noopener">Photo · ${esc(s.credit)}</a></figcaption></figure>`:'';
  return `<li><div class="stop">${image}<div><a href="${esc(s.h)}"><b>${esc(s.n)}</b></a><small>${esc(s.note)}</small></div></div></li>`;
}
function plan(i){
  const p=V.plans[i];
  pbs.forEach((b,j)=>b.setAttribute('aria-pressed',j==i));
  pb.innerHTML=`<h3>${esc(p.title)}</h3><p>${esc(p.intro)}</p>${p.guide?`<p><a href="${esc(p.guide)}">View photos and interactive map →</a></p>`:''}<ol>${p.stops.map(planStop).join('')}</ol><p class="mt" style="color:var(--mut);font-size:14px;margin:12px 0 0">${esc(V.fine)}</p>`;
}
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
