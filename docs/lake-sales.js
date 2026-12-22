const endpoint='https://wallymap-sales.dewitt-bf3.workers.dev/sales';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const dollars=n=>n?'$'+n.toLocaleString('en-US'):'Ask for price';
const small=n=>n>=1e6?'$'+ +(n/1e6).toFixed(2)+'M':n>=1000?'$'+ +(n/1000).toFixed(1)+'k':dollars(n);
const distance=h=>h.mi<.1?'Under 0.1 mi':h.mi.toFixed(1)+' mi';
const pinColor=h=>h.type==='Land'?'lot':h.price<350000?'low':h.price<750000?'mid':'high';
const facts=h=>[h.type,h.beds!=null?h.beds+' bd':'',h.baths!=null?h.baths+' ba':'',h.sqft?h.sqft.toLocaleString('en-US')+' ft²':'',h.lot?+(h.lot/43560).toFixed(2)+' ac':''].filter(Boolean).join(' · ');
const link=h=>'/?homes&sale='+encodeURIComponent(h.id);
const date=d=>new Date(d).toLocaleString('en-US',{timeZone:'America/New_York',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
// An address may be relisted under a different MLS number. Never carry old
// pictures or gallery links across listings, even at the same street address.
export function saleMedia(h,index){
  const item=index?.[h.mls];
  if(!item || !h.mls || !h.id || item.id!==h.id)return {};
  const gallery=/^https:\/\/www\.(geldermangroup\.com\/property-search\/detail|chantre\.com\/sales\/detail)\//.test(item.gallery)?item.gallery:'';
  const tour=/^[a-zA-Z0-9]{11}$/.test(item.tour||'')?item.tour:'';
  const photos=(Array.isArray(item.photos)?item.photos:[]).filter(p=>
    /^\/img\/sale-photos\/[a-z0-9-]+\.(jpg|webp)$/i.test(p?.src)&&p.credit&&p.alt);
  return {gallery,tour,photos};
}
let cached;
async function inventory(){
  if(cached && Date.now()-cached.at<300000)return cached.data;
  const [res,index]=await Promise.all([
    fetch(endpoint,{signal:AbortSignal.timeout(12000)}),
    fetch('/sale-media.json',{cache:'no-cache',signal:AbortSignal.timeout(4000)}).then(r=>r.ok?r.json():{}).catch(()=>({}))
  ]);
  if(!res.ok)throw Error('Unavailable');
  const data=await res.json();
  if(!data.listings?.length || !(Date.now()-Date.parse(data.updated)<72*3600000))throw Error('Stale');
  for(const h of data.listings)Object.assign(h,saleMedia(h,index));
  cached={data,at:Date.now()};
  return data;
}
export function filtered(rows,f){
  return rows.filter(h=>(!f.kind||(f.kind==='Land'?h.type==='Land':h.type!=='Land')) &&
    (!f.media || (f.media==='tour'?h.tour:h.gallery||h.photos?.length||h.tour)) &&
    (!f.min || h.price>=+f.min) && (!f.max || (h.price && h.price<=+f.max)) &&
    (!f.beds || h.beds>=+f.beds) && (!f.range || h.mi<=+f.range) &&
    (!f.q || [h.addr,h.town,h.zip,h.mls,h.firm,h.by].join(' ').toLowerCase().includes(f.q.trim().toLowerCase())))
    .sort((a,b)=> f.order==='low'?(a.price||Infinity)-(b.price||Infinity):f.order==='high'?b.price-a.price:
      f.order==='new'?b.listed.localeCompare(a.listed):a.mi-b.mi);
}
function aerial(h){
  const width=h.type==='Land'?360:220,dx=width/(222640*Math.cos(h.lat*Math.PI/180)),dy=width*9/(32*111320);
  const bbox=[h.lon-dx,h.lat-dy,h.lon+dx,h.lat+dy].map(v=>v.toFixed(7)).join(',');
  return 'https://imagery.pasda.psu.edu/arcgis/rest/services/pasda/NAIP2024/MapServer/export?bbox='+bbox+'&bboxSR=4326&imageSR=3857&size=512,288&format=jpg&f=image';
}
const areaPhoto=h=>`<figure class="sale-area"><img loading="lazy" decoding="async" width="512" height="288" referrerpolicy="no-referrer" src="${esc(aerial(h))}" alt="Aerial view of the area around ${esc(h.t)}"><figcaption>Area view · USDA 2024</figcaption></figure>`;
const still=p=>`<figure class="sale-area"><img src="${esc(p.src)}" loading="lazy" decoding="async" width="512" height="288" alt="${esc(p.alt)}"><figcaption>${esc(p.credit)}</figcaption></figure>`;
const showcase=h=>'https://my.matterport.com/show/?m='+h.tour;
const galleryButton=h=>h.gallery?`<a class="sale-gallery" href="${esc(h.gallery)}" target="_blank" rel="noopener noreferrer" aria-label="Listing photos for ${esc(h.addr)} (opens brokerage website)">Listing photos ↗</a>`:'';
const tourFrame=h=>`<div class="sale-tour"><iframe loading="lazy" title="3D walk-through of ${esc(h.t)}" allowfullscreen allow="fullscreen; xr-spatial-tracking" referrerpolicy="strict-origin-when-cross-origin" src="${showcase(h)}&amp;play=0"></iframe><a href="${showcase(h)}" target="_blank" rel="noopener">Open 3D tour in a new tab ↗</a></div>`;
const photoRequest=h=>'mailto:info@wallymap.com?subject='+encodeURIComponent('Listing photos · '+h.mls+' · '+h.addr)+'&body='+encodeURIComponent('Property: '+h.addr+'\nMLS: '+h.mls+'\nAgent and brokerage: \nPhoto credit: \n\nPlease attach the photos you have permission to share. Confirm your rights to authorize WallyMap to display them while this listing is active.');
const listingPage=h=>'https://www.zillow.com/homes/'+encodeURIComponent(h.addr)+'_rb/';
const norm=s=>String(s).toLowerCase().replace(/\b(road|drive|lane|court|avenue|street|circle|trail|boulevard|place|way)\b/g,k=>({road:'rd',drive:'dr',lane:'ln',court:'ct',avenue:'ave',street:'st',circle:'cir',trail:'trl',boulevard:'blvd',place:'pl',way:'way'})[k]).replace(/[^0-9a-z]/g,'');
function detail(h,agents){
  const agent=agents.find(a=>/^https:\/\//.test(a.url)&&norm(a.t)===norm(h.t)&&norm(a.town)===norm(h.town));
  return `<button class="sale-back" type="button">← Back to results</button>
  ${h.tour?tourFrame(h):''}
  ${h.photos?.length?h.photos.map(still).join(''):h.tour?'':areaPhoto(h)}
  ${galleryButton(h)}
  <div class="sale-detail"><strong>${dollars(h.price)}</strong><h3>${esc(h.addr)}</h3>
  <p>${esc(facts(h))}</p><p>${distance(h)} from shore in a straight line. Check lake access with the listing agent.</p>
  <p>${esc([h.by,h.firm].filter(Boolean).join(' · '))}${h.mls?'<br>MLS #'+esc(h.mls):''}</p>
  <div class="acts">${agent&&agent.url!==h.gallery?`<a class="btn pri" target="_blank" rel="noopener" href="${esc(agent.url)}">Agent’s listing ↗</a>`:''}
  ${h.gallery?'':`<a class="btn" href="${esc(listingPage(h))}" target="_blank" rel="noopener noreferrer">Search Zillow for photos ↗</a>`}
  <a class="btn" href="https://www.google.com/maps/@?api=1&amp;map_action=pano&amp;viewpoint=${h.lat},${h.lon}" target="_blank" rel="noopener noreferrer">Nearby Street View ↗</a>
  <a class="btn" href="https://www.google.com/maps/search/?api=1&amp;query=${h.lat},${h.lon}" target="_blank" rel="noopener">Location ↗</a>
  <button class="btn" type="button" data-share-sale>Share</button></div>
  ${h.tour||h.photos?.length?`<details><summary>See the surrounding area</summary>${areaPhoto(h)}</details>`:''}
  <p class="fine">Street View opens the nearest available panorama and may show another address. The <a href="https://pasda.psu.edu/uci/FullMetadataDisplay.aspx?file=NAIP2024.xml">2024 USDA aerial</a> shows the vicinity of the listing pin. Buildings and boundaries may differ. Confirm availability, price and location with the listing agent.</p>
  <a class="fine" href="${esc(photoRequest(h))}">Listing agent? Submit photos or a correction</a></div>`;
}

const select=(name,label,options)=>`<label>${label}<select name="${name}">${options.map(([v,t])=>`<option value="${v}">${t}</option>`).join('')}</select></label>`;
const limits=[100,150,200,250,300,350,400,450,500,600,700,750,800,900,1000,1500,2000,3000].map(n=>[n*1000,small(n*1000)]);
const form=`<form class="sale-filters">
<label class="sale-search">Find a listing<input type="search" name="q" placeholder="Street, town, ZIP or MLS #" autocomplete="off"></label>
${select('media','Photos & tours',[['','All listings'],['gallery','Photo links'],['tour','3D tours']])}
${select('kind','Property',[['','Homes + land'],['homes','Homes'],['Land','Land']])}
${select('range','From shore',[['5','Within 5 mi'],['2','Within 2 mi'],['1','Within 1 mi'],['.5','Within ½ mi']])}
${select('min','Min price',[['','No min'],...limits])}
${select('max','Max price',[['','No max'],...limits])}
${select('beds','Bedrooms',[['','Any'],...[1,2,3,4,5].map(n=>[n,n+'+'])])}
${select('order','Sort by',[['near','Nearest shore'],['low','Lowest price'],['high','Highest price'],['new','Newest']])}
</form>`;
function card(h,i,map,previewTour){
  const tag=map?'button':'a', action=map?`type="button" data-row="${i}"`:`href="${esc(link(h))}"`;
  const player=!map&&previewTour&&h.tour?tourFrame(h):'';
  const media=player?'':h.photos?.length?still(h.photos[0]):areaPhoto(h);
  const label=h.tour?'3D tour':h.photos?.length?'Photos':h.gallery?'Photo link':'';
  const row=`<${tag} class="sale-row" ${action}>${map?'':media}<span class="sale-desc">
    <span class="sale-cost ${pinColor(h)}">${dollars(h.price)}</span> <span class="sale-mi">${distance(h)} to shore</span>
    <b>${esc(h.t)}</b><span>${esc(h.town)} PA ${esc(h.zip)}</span>
    <span>${esc(facts(h))}</span>${label&&(map||h.tour)?`<span class="sale-badge">${label}</span>`:''}${map?'':'<span class="sale-open">See details on map →</span>'}
    </span></${tag}>`;
  if(map)return row;
  return `<article class="sale-card">${player}${row}${galleryButton(h)||`<a class="sale-gallery alt" href="${esc(listingPage(h))}" target="_blank" rel="noopener noreferrer">Search for photos ↗</a>`}</article>`;
}
export async function mount(root,map){
  root.classList.add('lake-sales');
  root.innerHTML='<p role="status">Finding homes and land near the lake…</p>';
  let data;
  try{data=await inventory();}catch{
    root.innerHTML='<p>Daily listings are unavailable. You can still browse agent listings and ZIP searches.</p><button class="btn" data-retry>Try again</button>';
    root.querySelector('[data-retry]').onclick=()=>mount(root,map);
    return;
  }
  if(!root.isConnected)return;
  const {listings,updated}=data;
  const size=map?24:12;
  let page=0, group=null, rows=[], prevScroll=0;
  const stale=Date.now()-Date.parse(updated)>36*3600000;
  root.innerHTML=`<section data-results>
    <div class="sale-head"><span role="status" data-tally></span><button type="button" class="sale-back" data-reset>Reset filters</button></div>
    <details class="sale-options" ${!map||innerWidth>760?'open':''}><summary>Search, filter &amp; sort</summary>${form}</details><div data-group></div>
    <div class="sale-info">${map?'Tap a count to explore nearby listings. ':''}RentCast · ${stale?'Refresh delayed · last checked':'Updated'} ${date(updated)} ET. Distance to shore does not guarantee access.</div>
    <div class="sale-list"></div><div class="sale-pages"></div></section>
    <section data-detail hidden></section>`;
  const find=q=>root.querySelector(q), filters=find('form'), results=find('[data-results]'), info=find('[data-detail]');
  if(!listings.some(h=>h.tour))filters.elements.media.querySelector('option[value="tour"]').remove();
  if(!listings.some(h=>h.gallery||h.tour||h.photos?.length))filters.elements.media.parentElement.hidden=true;
  if(!map){
    if(location.hash==='#tours'&&listings.some(h=>h.tour))filters.elements.media.value='tour';
    if(location.hash==='#photos'&&listings.some(h=>h.gallery))filters.elements.media.value='gallery';
  }
  const top=()=>map?map.panel.scrollTop=0:root.scrollIntoView({block:'start'});
  root.addEventListener('error',e=>{if(e.target.tagName==='IMG')e.target.closest('figure')?.remove();},true);
  const display=h=>{
    if(!results.hidden)prevScroll=map.panel.scrollTop;
    results.hidden=true;info.hidden=false;
    info.innerHTML=detail(h,map.agents);
    find('[data-share-sale]').onclick=()=>map.share(h.addr,link(h).slice(1));
    find('[data-detail] .sale-back').onclick=()=>{
      info.hidden=true;info.innerHTML='';results.hidden=false;draw();
      map.panel.scrollTop=prevScroll;
    };
    map.pins([h],display,zoom,true);
    top();
  };
  function zoom(set){
    group=new Set(set);page=0;
    if(innerWidth<=760)find('.sale-options').open=false;
    draw();top();
  }
  function draw(){
    const f=Object.fromEntries(new FormData(filters));
    rows=filtered(group?[...group]:listings,f);
    find('[data-tally]').textContent=rows.length+' '+(rows.length===1?'listing':'listings');
    find('[data-group]').innerHTML=group?'<button class="sale-back" data-ungroup>← All matching listings</button>':'';
    const applied=[f.q?.trim(),f.media==='tour'?'3D tours':f.media?'Photo links':'',f.kind==='homes'?'Homes':f.kind,f.range!=='5'?f.range+' mi':'',f.min?'From '+small(+f.min):'',f.max?'Up to '+small(+f.max):'',f.beds?f.beds+'+ bd':''].filter(Boolean);
    find('.sale-options summary').textContent=applied.length?'Filters · '+applied.join(' · '):'Search, filter & sort';
    const pages=Math.ceil(rows.length/size);
    const start=page*size;
    find('.sale-list').innerHTML=rows.slice(start,start+size).map((h,i)=>card(h,start+i,map,f.media==='tour')).join('')||
      '<p>No listings match. Try a wider price range or reset the filters.</p>';
    find('.sale-pages').innerHTML=pages>1?`<button type="button" class="btn" data-page="-1" ${page?'':'disabled'}>Previous</button> ${page+1} / ${pages} <button type="button" class="btn" data-page="1" ${page+1<pages?'':'disabled'}>Next</button>`:'';
    map?.pins(rows,display,zoom,false);
  }
  filters.onsubmit=e=>e.preventDefault();
  filters.oninput=e=>{
    if(!map&&e.target.name==='media'){
      const dest={gallery:'#photos',tour:'#tours'}[e.target.value]||'';
      history.replaceState(null,'',location.pathname+location.search+dest);
    }
    if(e.target.name==='kind' && filters.elements.kind.value==='Land')filters.elements.beds.value='';
    if(e.target.name==='beds'&&filters.elements.beds.value && filters.elements.kind.value==='Land')filters.elements.kind.value='homes';
    group=null;page=0;draw();
  };
  results.onclick=e=>{
    const b=e.target.closest('button');
    if(!b)return;
    if(b.hasAttribute('data-row'))return display(rows[+b.dataset.row]);
    if(b.hasAttribute('data-reset')){
      filters.reset();
      if(!map&&['#photos','#tours'].includes(location.hash))history.replaceState(null,'',location.pathname+location.search);
    }
    if(b.dataset.page){page+=+b.dataset.page;if(map&&innerWidth<=760)find('.sale-options').open=false;}
    else {group=null;page=0;}
    draw();top();
  };
  draw();
  if(!map && filters.elements.media.value)top();
  if(map?.requested){
    const hit=listings.find(h=>h.id===map.requested);
    if(hit)display(hit);
    else find('.sale-head').insertAdjacentHTML('beforebegin','<p>This listing is no longer available. See current properties below.</p>');
  }
}

// Reproject only while the camera is moving. Cluster in screen pixels so pins
// open into smaller groups when zooming, without shifting property coordinates.
export function salePins(c){
  const {hooks,controls,camera,D,THREE,canvas,Y}=c, m=D.meta;
  const wrap=document.createElement('div');
  document.getElementById('labels').append(wrap);
  const oldMax=controls.maxDistance;
  let last='', markers=[], selected, zoom, single;
  hooks.showCollection?.([],null);
  document.body.classList.add('map-layer');
  hooks.paintSales=()=>{
    const w=canvas.clientWidth,h=canvas.clientHeight;
    const stamp=[w,h,...camera.matrixWorldInverse.elements,...camera.projectionMatrix.elements].join(',');
    if(stamp===last)return;
    last=stamp;
    const clusters=[], v=new THREE.Vector3();
    for(const pt of markers){
      v.copy(pt.v).project(camera);
      if(v.z>1||v.z< -1||Math.abs(v.x)>1||Math.abs(v.y)>1)continue;
      const x=(v.x+1)*w/2,y=(1-v.y)*h/2;
      const near=clusters.find(g=>Math.abs(g.x-x)<64 && Math.abs(g.y-y)<34);
      if(near)near.rows.push(pt.h);
      else clusters.push({x,y,rows:[pt.h]});
    }
    let i=0;
    for(const {x,y,rows} of clusters){
      let b=wrap.children[i++];
      if(!b){
        b=document.createElement('button'); b.type='button';wrap.append(b);
        b.onclick=e=>{e.stopPropagation();const list=b.sales;if(list.length>1)zoom(list);else selected(list[0]);};
      }
      const h=rows[0],many=rows.length>1;
      b.sales=rows;
      const label=many?String(rows.length):small(h.price);
      if(b.textContent!==label)b.textContent=label;
      b.className='lb sale-pin '+(many?'group':pinColor(h))+(single?' chosen':'');
      b.title=many?rows.length+' listings · show group':dollars(h.price)+' · '+h.addr;
      b.setAttribute('aria-label',b.title);
      b.style.transform=`translate(${Math.round(x)}px,${Math.round(y)}px) translate(-50%,-50%)`;
    }
    while(wrap.children.length>i)wrap.lastChild.remove();
  };
  hooks.endLayer=()=>{
    delete hooks.endLayer; delete hooks.paintSales;wrap.remove();
    controls.maxDistance=oldMax; camera.zoom=1;camera.clearViewOffset();camera.updateProjectionMatrix();
    document.body.classList.remove('map-layer');hooks.resetView?.();
  };
  return (rows,onSelect,onGroup,focus)=>{
    last='';selected=onSelect;zoom=onGroup;single=focus;
    markers=rows.map(h=>{
      const x=(h.lon-m.lon0)*m.kx,z=(m.lat0-h.lat)*m.kz;
      return {h,x,z,v:new THREE.Vector3(x,Y(x,z)+6,z)};
    });
    if(markers.length)hooks.frameEvents(markers,true);
  };
}
if(typeof document!=='undefined'){
  const guide=document.querySelector('#lake-sale-guide');
  if(guide)mount(guide);
}
