import {enabled} from './features.js';
import {installMeasure,decodeRoute} from './measure.js';
import {statusNow,hoursOf,windows} from './schedule.js';

export function nearShore(p,rings){
  for(const ring of rings){
    for(let i=0,j=ring.length-1;i<ring.length;j=i++){
      const [x,z]=ring[j],[u,v]=ring[i];
      if(p.x<Math.min(x,u)-92||p.x>Math.max(x,u)+92||p.z<Math.min(z,v)-92||p.z>Math.max(z,v)+92)continue;
      const dx=u-x,dz=v-z,t=Math.max(0,Math.min(1,((p.x-x)*dx+(p.z-z)*dz)/(dx*dx+dz*dz||1)));
      if(Math.hypot(x+t*dx-p.x,z+t*dz-p.z)<=91.44)return true;
    }
  }
  return false;
}
export function buildIndex(D,data){
  const perPlace=new Map(),names=new Set(data.lakes.map(l=>l[0]));
  const rings=D.water.filter(w=>names.has(w.n)).flatMap(w=>[w.o,...(w.h||[])]);
  function tag(id,labels,url){
    if(!id||!labels)return;
    if(!perPlace.has(id))perPlace.set(id,new Map());
    const tags=perPlace.get(id);
    for(const t of labels.split('|'))tags.set(t,url||tags.get(t)||'');
  }
  for(const p of D.pois){
    for(const t of p.listing?.features||[])tag(p.id,t);
    if(nearShore(p,rings))tag(p.id,'Near water');
    if(p.cat==='food'&&hoursOf(p)&&!data.nativeHours){
      // Any regular day open to 11 pm or later. This does not promise kitchen hours.
      if(Array.from({length:7},(_,i)=>'2026-12-'+(21+i)).some(day=>windows(hoursOf(p),day)?.some(([,end])=>end>=1380)))tag(p.id,'Open late');
    }
    if(p.photo)tag(p.id,'Photo');
    if(p.facts?.some(([k,v])=>k==='Hours'&&v))tag(p.id,'Hours listed');
  }
  for(const [id,t,url] of data.tags)tag(id,t,url);
  for(const lake of data.lakes)for(const [,,url,id,t] of lake[3])tag(id,t,url);
  return D.pois.map(p=>({p,tags:perPlace.get(p.id)||new Map()}));
}
export function matchRows(rows,cat,selected){
  return rows.filter(({p,tags})=>(!cat||p.cat===cat)&&selected.every(t=>tags.has(t)));
}
const aliases={dog:'Dog friendly',kid:'Family friendly',late:'Open late',lake:'Near water',boat:'Arrive by boat',open:'Open now'};
export function installField(c){
  if(!enabled(c.slug,'fieldGuide'))return;
  const {hooks,D,M,slug,panel,esc,openSheet,openPlace,flyTo,pinEls,share}=c;
  const measure=installMeasure(c),q=new URLSearchParams(location.search);
  const css=document.createElement('style');
  css.textContent=`#panel .ewBar{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0}
  #panel .ewBar button,#panel .ewBar select,#panel .ewLink{font:600 14px/1.25 system-ui;color:var(--ink,#193e37);border:1px solid #81978b99;border-radius:20px;background:transparent;padding:8px 12px;cursor:pointer;text-decoration:none;max-width:100%}
  #panel .ewBar button[aria-pressed=true]{background:#204c43;color:white;border-color:#84c4b3;box-shadow:inset 0 0 0 1px #84c4b3}
  #panel .ewBar button:hover{border-color:currentColor}#panel .ewBar button[aria-pressed=true]::before{content:"✓ "}
  #panel .ewCard{padding:13px 0;border-bottom:1px solid #78958855}
  #panel .ewCard p{margin:5px 0;font-size:16px;line-height:1.38}
  #panel .ewCard a{display:inline-block;margin:5px 10px 0 0;font-size:14px;text-decoration:underline}
  #panel .ewCard button{border:0;padding:0;text-align:left;background:none;color:inherit;font:600 18px/1.25 var(--serif,serif);cursor:pointer}
  #panel .ewCard button:hover{text-decoration:underline}
  #panel .ewCard small{display:block;margin-top:4px;font-size:14px}
  #panel .ewCard strong{font-size:18px}#panel .ewBar select{border-radius:8px;background:white;color:#163730!important;color-scheme:light}
  body.ew-filter .ewExcluded{display:none!important}`;
  document.head.append(css);
  let pending,index,filtered=false;
  const load=()=>pending??=fetch('field-guide.json',{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error();return r.json()}).catch(()=>{pending=null;c.say('Guide unavailable. Please retry.');return null});
  const byId=new Map(D.pois.map(p=>[p.id,p]));
  const link=(url,label)=>/^https:\/\//.test(url)?`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)} ↗</a>`:'';
  const buttons=(key,fn)=>panel.querySelectorAll('[data-'+key+']').forEach(b=>b.onclick=()=>fn(b.dataset[key]));
  const stop=()=>{document.body.classList.remove('ew-filter');filtered=false;for(const el of pinEls.values())el.classList.remove('ewExcluded')};
  new MutationObserver(()=>{if(filtered&&(!panel.classList.contains('open')||!panel.querySelector('#ewFind')))stop()}).observe(panel,{childList:true,attributes:true,attributeFilter:['class']});
  function place(p,back){
    const y=panel.scrollTop;
    openPlace(p);
    const b=document.createElement('button');b.className='btn';b.textContent='← Back to results';
    b.onclick=async()=>{await back();panel.scrollTop=y};
    panel.querySelector('h2')?.after(b);
  }
  async function find(cat='',selected=[]){
    const data=await load();if(!data)return;
    hooks.resetView?.();hooks.showCats?.(null);
    index??=buildIndex(D,data);
    for(const {p,tags} of index){
      const status=c.openNow?c.openNow(p):statusNow(p,D.region?.tz);
      if(status?.open)tags.set('Open now','');else tags.delete('Open now');
    }
    const categories=[['','All places'],['food','Eat & drink'],['stay','Stay'],['nature','Outdoors & sights'],['water','On the water'],['shops','Shops'],['everyday','Everyday']];
    if(!categories.some(([k])=>k===cat&&index.some(({p})=>p.cat===k)))cat='';
    const available=new Set(['Open now']);
    for(const {tags} of matchRows(index,cat,[]))for(const k of tags.keys())available.add(k);
    selected=[...new Set(selected.filter(t=>available.has(t)||t==='Arrive by boat'||t==='Dog friendly'||t==='Family friendly'||t==='Open late'))].slice(0,30);
    for(const t of selected)available.add(t);
    const order=[...selected,'Open now','Near water','Arrive by boat','Waterfront dining','Outdoor seating','Pet friendly','Family friendly','Rainy day','Public launch'];
    const options=[...new Set([...order.filter(t=>available.has(t)),...[...available].sort()])];
    const top=Math.max(6,selected.length);
    const chip=(t,i)=>`<button data-facet="${i}" aria-pressed="${selected.includes(t)}">${esc(t)}</button>`;
    const rows=matchRows(index,cat,selected).sort((a,b)=>a.p.name.localeCompare(b.p.name));
    openSheet('Explore the map','Find by',`<div id="ewFind"><div class="ewBar"><select aria-label="Place type">${categories.filter(([k])=>!k||index.some(({p})=>p.cat===k)).map(([k,t])=>`<option value="${k}" ${cat===k?'selected':''}>${t}</option>`).join('')}</select><button id="ewReset">Reset</button><button id="ewSend">Share</button></div>
      <div class="ewBar">${options.slice(0,top).map(chip).join('')}${options.length>top?`<button id="ewMore">+ ${options.length-top} more filters</button><div hidden id="ewExtra"><div class="ewBar">${options.slice(top).map((t,i)=>chip(t,i+top)).join('')}</div></div>`:''}</div>
      <p class="fine">Matches every selection. Open now uses listed hours only. Confirm seasonal and room restrictions.${selected.includes('Open late')&&!data.nativeHours?' Open late means until at least 11 pm on some listed days. Kitchen hours may differ.':''}${selected.includes('Near water')?' Near water means within 300 feet of a mapped guide shoreline. It does not establish public access or docking.':''}</p>
      <div class="sec">${rows.length} ${rows.length===1?'place':'places'}</div><div id="ewRows"></div></div>`);
    panel.querySelector('select').onchange=e=>find(e.target.value,[]);
    const moreFilters=panel.querySelector('#ewMore');
    if(moreFilters)moreFilters.onclick=()=>{panel.querySelector('#ewExtra').hidden=false;moreFilters.remove()};
    panel.querySelector('#ewReset').onclick=()=>find();
    panel.querySelector('#ewSend').onclick=()=>share('Find by','?'+new URLSearchParams([['find',''],['type',cat],...selected.map(t=>['tag',t])]));
    buttons('facet',i=>{const t=options[i];find(cat,selected.includes(t)?selected.filter(k=>k!==t):[...selected,t])});
    const out=panel.querySelector('#ewRows');
    if(!rows.length)out.textContent='No matches. Remove a filter or reset the list.';
    function more(start){
      out.querySelector('.btn')?.remove();
      out.insertAdjacentHTML('beforeend',rows.slice(start,start+30).map(({p,tags},i)=>{
        const urls=[...new Set([...tags.values()].filter(Boolean))];
        return `<div class="ewCard"><button data-hit="${start+i}">${esc(p.name)}<small>${esc([p.kind,...tags.keys()].filter(Boolean).join(' · '))}</small></button>${urls.map(url=>link(url,'Source')).join('')}</div>`;
      }).join(''));
      buttons('hit',i=>place(rows[i].p,()=>find(cat,selected)));
      if(rows.length>start+30){const b=document.createElement('button');b.className='btn';b.textContent='Show more';b.onclick=()=>more(start+30);out.append(b)}
    }
    more(0);
    const ids=new Set(rows.map(o=>o.p.id));
    filtered=true;document.body.classList.add('ew-filter');
    pinEls.forEach((el,id)=>el.classList.toggle('ewExcluded',!ids.has(id)));
    if(rows.length&&(cat||selected.length))hooks.frame(rows.map(o=>o.p));
  }
  async function water(name){
    const data=await load();if(!data)return;
    const lake=data.lakes.find(l=>l[0]===name)||data.lakes[0];
    if(!lake)return c.say('No lake guide here yet.');
    const [title,subtitle,id,entries,fish]=lake;
    const shape=D.water.find(w=>w.n===title);
    const pins=entries.map(row=>byId.get(row[3])).filter(Boolean);
    hooks.resetView?.();hooks.showCats?.(null);
    openSheet('Water guide',title,`<div class="ewBar"><select aria-label="Choose a lake">${data.lakes.map(([n])=>`<option ${n===title?'selected':''}>${esc(n)}</option>`).join('')}</select><button id="ewPlan">Measure</button><button id="ewLakeShare">Share</button></div>
      <strong>${esc(subtitle)}</strong>
      <p class="fine">Check official notices, seasonal openings, permits and fees before you go. A map pin alone does not establish public access.</p>
      ${entries.map(([t,n,url,poi,,lat,lon],i)=>`<div class="ewCard"><strong>${esc(t)}</strong><p>${esc(n)}</p>${byId.has(poi)||lat&&lon?`<button data-jump="${i}">Show on map ↗</button> · `:''}${link(url,'Source')}</div>`).join('')}
      <div class="ewCard"><strong>Fishing & stocking</strong>${fish?`<p>${esc(fish.fish.join(' · '))}</p>${link(fish.source,'Species record')}`:''}
      ${data.links.map(([label,url])=>link(url,label)).join('')}</div>
      <div class="ewBar">${id?`<a class="ewLink" href="?ride=${encodeURIComponent(id)}">Virtual ride</a>`:''}
      ${slug==='wallenpaupack'?'<a class="ewLink" href="?boating">Boating rules</a><a class="ewLink" href="?fishing">Fishing guide</a>':fish?'<a class="ewLink" href="?fish">Fishing game</a>':''}</div>`);
    panel.querySelector('select').onchange=e=>water(e.target.value);
    panel.querySelector('#ewPlan').onclick=()=>measure(null,'Paddle');
    panel.querySelector('#ewLakeShare').onclick=()=>share(title,'?waterguide='+encodeURIComponent(title));
    buttons('jump',i=>{const [,,,poi,,lat,lon]=entries[i];if(byId.has(poi))place(byId.get(poi),()=>water(title));else flyTo((lon-M.lon0)*M.kx,(M.lat0-lat)*M.kz,1400)});
    if(shape)hooks.frame(shape.o.map(([x,z])=>({x,z})));else if(pins.length)hooks.frame(pins);
  }
  hooks.field={food:()=>find('food'),measure:()=>measure(),water:()=>water(),find:()=>find()};
  const raw=q.get('measure');
  if(q.has('measure'))setTimeout(()=>{const route=decodeRoute(raw,M,slug);measure(route);if(raw&&!route)c.say('Invalid route for this map.')},850);
  else if(q.has('find'))setTimeout(()=>find(q.get('type')||'',[...q.getAll('tag'),aliases[q.get('find')]]),850);
  else if(q.has('waterguide'))setTimeout(()=>water(q.get('waterguide')),850);
}
