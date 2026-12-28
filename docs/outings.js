// The dated guide and the map use the same build. Old shared links must never land on a different gig.
export async function showOutings(key, {panel, esc, openSheet, items, addLabel, frameOn, frameEvents, controls, D}) {
  const guide = '<a href="/guide/this-weekend.html">Weekend guide →</a>';
  const today = new Intl.DateTimeFormat('sv-SE',{timeZone:'America/New_York'}).format(new Date());
  let data;
  try {
    data = await (await fetch('/outings.json', {cache:'no-cache'})).json();
    if(today>data.end){
      const weeks = await (await fetch('/rolling-weekends.json',{cache:'no-cache'})).json();
      data = Object.values(weeks).find(w=>w.end>=today) || data;
    }
  } catch {
    openSheet('Weekend guide', 'Events unavailable', '<p>Check your connection and try again.</p>'+guide);
    return;
  }
  if (panel.classList.contains('open')) return;
  const points = data.events.filter(e => Number.isFinite(e.x) && Number.isFinite(e.z));
  const selected = points.find(e=>e.key===key);
  if (today > data.end || !points.length || (key !== 'all' && !selected)) {
    openSheet('Weekend guide', 'This event map is unavailable', '<p>See the latest dates and locations in the guide.</p>'+guide);
    return;
  }
  // One overview marker for venues within a short distance; show each exact pin on selection.
  const sites=[];
  for (const e of points) {
    let site=sites.find(s=>Math.hypot(s.x-e.x,s.z-e.z)<5200);
    if (!site) {site={x:e.x,z:e.z,n:sites.length+1,events:[]};sites.push(site);}
    e.site=site;
    site.events.push(e);
  }
  const markers=[];
  function clear() {
    for (const it of markers) { it.el.remove(); items.splice(items.indexOf(it),1); }
    markers.length=0;
    controls.maxDistance=64000;
    document.body.classList.remove('wk-overview');
  }
  function pin(e, overview=false) {
    const b=document.createElement('button');
    b.className='lb wk-pin';
    b.textContent=e.site.n;
    b.setAttribute('aria-label',e.site.events.map(x=>x.name).join(', '));
    b.onclick=()=>{
      if (!overview || e.site.events.length===1) return show(e);
      for (const row of panel.querySelectorAll('.wk-row')) row.hidden=!e.site.events.some(x=>x.key===row.dataset.event);
      panel.querySelector('#wk-reset').hidden=false;
      panel.scrollTop=0;
    };
    const it=addLabel(b,e.x,e.z,6,'center');
    it.ring=true;
    markers.push(it);
  }
  function show(e) {
    document.dispatchEvent(new Event('wm-outing'));
    clear();
    const near=D.pois.filter(p=>p.cat==='food').map(p=>[p,Math.hypot(p.x-e.x,p.z-e.z)])
      .filter(([,d])=>d<10000).sort((a,b)=>a[1]-b[1]).slice(0,3);
    openSheet(esc(e.day)+' · '+esc(e.time), esc(e.name),
      '<div class="wk-sheet"><p>'+esc(e.where)+'</p>'+
      (e.note?'<p>'+esc(e.note)+'</p>':'')+
      '<div class="acts">'+(e.url?'<a class="btn pri" rel="noopener" target="_blank" href="'+esc(e.url)+'">Event details ↗</a>':'')+
      '<button class="btn" id="wk-all">All locations</button></div>'+
      (near.length?'<div class="sec">Nearby food &amp; drink · straight line</div><div class="plist">'+near.map(([p,d])=>
      '<button data-poi="'+esc(p.id)+'">'+esc(p.name)+' · '+(d/1609.34).toFixed(1)+' mi</button>').join('')+'</div>':'')+guide+'</div>');
    panel.querySelector('#wk-all').onclick=all;
    pin(e);
    frameOn([e]);
  }
  function all() {
    clear();
    document.body.classList.add('wk-overview');
    const missing=data.events.length-points.length;
    openSheet('This weekend', esc(data.dates)+' events',
      '<div class="wk-sheet"><button class="btn" id="wk-reset" hidden>Show all events</button>'+guide+'<p class="source-note">Tap a number to see events in that area.</p>'+(missing?'<p class="source-note">Events without a verified pin have address links in the guide.</p>':'')+
      points.map(e=>'<button class="wk-row" data-event="'+e.key+'"><b>'+e.site.n+'</b><span>'+esc(e.name)+'<small>'+esc(e.day)+' · '+esc(e.time)+'</small></span></button>').join('')+'</div>');
    panel.querySelector('#wk-reset').onclick=all;
    for (const site of sites) pin(site.events[0],true);
    for (const b of panel.querySelectorAll('[data-event]')) b.onclick=()=>show(points.find(e=>e.key===b.dataset.event));
    frameEvents(points);
  }
  selected ? show(selected) : all();
  const mo=new MutationObserver(()=>{
    if (!panel.classList.contains('open') || !panel.querySelector('.wk-sheet')) { clear(); mo.disconnect(); }
  });
  mo.observe(panel,{attributes:true,attributeFilter:['class'],childList:true});
}
