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
  const media={gallery,tour,photos};
  if(/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(item.zillowTour||''))
    media.walkthrough='https://www.zillow.com/view-imx/'+item.zillowTour+'?initialViewType=pano';
  // Hand-checked area labels from matching broker links, scoped to this MLS + address.
  const source=item.areaSource||gallery;
  if(item.areaName&&/^https:\/\/www\.chantre\.com\/sales\/detail\//.test(source)){
    media.areaName=item.areaName;
    media.areaSource=source;
  }
  return media;
}
// Lead photos for Iron Valley Real Estate Innovate listings, which the brokerage agreed
// to in writing (2026-12-22). A scheduled job reads each main photo from the brokerage's
// own listing page into sale-photos.json; nothing is edited by hand. A photo shows only
// while its listing is in the live feed, and not at all if the file has gone stale.
export function brokerPhoto(h,index){
  const code=String(h?.mls||'').replace('-',''), p=index?.photos?.[h?.mls];
  if(!p||!(Date.now()-Date.parse(index.updated)<10*86400000))return null;
  if(!/^Iron Valley\b/i.test(h.firm||'')||!/^PW\d{4,8}$/.test(code))return null;
  if(!new RegExp('^https://cdn\\.listingphotos\\.sierrastatic\\.com/[a-z]+/v\\d+/509/509_'+code+'_\\d+\\.jpg$').test(p.src))return null;
  if(typeof p.page!=='string'||!p.page.startsWith('https://www.geldermangroup.com/property-search/detail/509/'+code+'/')||!/^[\w:/.?=&%-]+$/.test(p.page))return null;
  return {src:p.src,href:p.page,alt:'Listing photo of '+h.addr,credit:'Photo: '+[h.by,'Iron Valley Real Estate Innovate'].filter(Boolean).join(' · ')};
}
// Match the map's even-odd fill, including holes and disconnected sections.
// A label without an outline, or a pin in two outlines, is not a match.
const areaSlug=n=>n.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
function contains(area,x,z){
  if(x<area.left||x>area.right||z<area.top||z>area.bottom)return false;
  let inside=false;
  for(const ring of area.rings)for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const [ax,az]=ring[i], [bx,bz]=ring[j];
    if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)inside=!inside;
  }
  return inside;
}
export function assignCommunities(listings,{towns,meta:m}){
  const index=new Map();
  for(const {n,a,src} of towns){
    if(!a?.length)continue;
    const slug=areaSlug(n);
    const area=index.get(slug)||{slug,name:n,src,rings:[],left:Infinity,right:-Infinity,top:Infinity,bottom:-Infinity};
    area.rings.push(...a);
    for(const ring of a)for(const [x,z] of ring){
      area.left=Math.min(area.left,x);area.right=Math.max(area.right,x);
      area.top=Math.min(area.top,z);area.bottom=Math.max(area.bottom,z);
    }
    index.set(slug,area);
  }
  const shapes=[...index.values()];
  for(const h of listings){
    const matches=Number.isFinite(h.lon)&&Number.isFinite(h.lat)
      ?shapes.filter(a=>contains(a,(h.lon-m.lon0)*m.kx,(m.lat0-h.lat)*m.kz)):[];
    h.area=matches.length===1?matches[0]:null;
    if(!h.areaName)continue;
    // A mismatched Census area may indicate a misplaced pin. Don't guess.
    if(matches.some(a=>a.src==='census'&&a.name!==h.areaName)){
      h.area=null;
      continue;
    }
    const slug=areaSlug(h.areaName);
    if(!index.has(slug))index.set(slug,{slug,name:h.areaName,src:'broker'});
    h.area={slug,name:h.areaName,src:'broker',guide:index.get(slug).src!=='broker'};
  }
  return [...index.values()].sort((a,b)=>a.name.localeCompare(b.name));
}
const other={slug:'unmatched',name:'No clear match'};
export function breakdown(rows,areas){
  const counts=new Map([...areas,other].map(({slug,name})=>[slug,{slug,name,homes:0,land:0}]));
  for(const h of rows)counts.get(h.area?.slug||other.slug)[h.type==='Land'?'land':'homes']++;
  return [...counts.values()];
}
function compare(counts){
  const active=counts.filter(c=>c.homes+c.land);
  const places=active.filter(c=>c.slug!==other.slug).sort((a,b)=>b.homes-a.homes||b.land-a.land);
  if(active.at(-1)?.slug===other.slug)places.push(active.at(-1));
  return `<div class="sale-stats"><div><span>Community</span><span>Homes</span><span>Land</span></div>
    ${places.map(c=>`<button type="button" data-area="${esc(c.slug)}" aria-label="${esc(c.name)}, ${c.homes} homes, ${c.land} land listings"><span>${esc(c.name)}</span><span>${c.homes}</span><span>${c.land}</span></button>`).join('')||'<p>No listings match these filters.</p>'}</div>`;
}
const areaNote='Areas come from brokerage links, Census boundaries or estimated street outlines. Confirm HOA membership with the agent.';
const originLabel=a=>a.src==='broker'?'Broker link':a.src==='census'?'Census area':'Estimated area';
const profile=a=>a.src==='broker'&&!a.guide?esc(a.name):`<a href="/community/${esc(a.slug)}.html">${esc(a.name)} guide →</a>`;
const communityParam=slug=>slug?'&community='+encodeURIComponent(slug):'';

// Pike County GIS parcel 120.01-03-66, Blooming Grove Township (Hemlock Farms).
// Apply the verified parcel point to this MLS + listing ID on every load, so a
// provider refresh cannot reintroduce the wrong pin or shoreline distance.
const mapleRidgeParcel={lat:41.318217,lon:-75.066538,mi:9.6694};
export function lakeInventory(rows){
  return rows.flatMap(h=>{
    if(h.mls!=="PW-260886" || h.id!=="145-Maple-Ridge-Dr,-Hawley,-PA-18428")return [h];
    const corrected={...h,...mapleRidgeParcel};
    return corrected.mi<=5?[corrected]:[];
  });
}

let cached;
async function inventory(geometry){
  if(cached && Date.now()-cached.at<300000)return cached.data;
  const [shapes,res,index,leads]=await Promise.all([
    geometry||fetch('/sale-communities.json',{signal:AbortSignal.timeout(4000)}).then(r=>r.ok?r.json():null).catch(()=>null),
    fetch(endpoint,{signal:AbortSignal.timeout(12000)}),
    fetch('/sale-media.json',{cache:'no-cache',signal:AbortSignal.timeout(4000)}).then(r=>r.ok?r.json():{}).catch(()=>({})),
    fetch('/sale-photos.json',{cache:'no-cache',signal:AbortSignal.timeout(4000)}).then(r=>r.ok?r.json():null).catch(()=>null)
  ]);
  if(!res.ok)throw Error('Unavailable');
  const data=await res.json();
  if(!data.listings?.length || !(Date.now()-Date.parse(data.updated)<72*3600000))throw Error('Stale');
  data.listings=lakeInventory(data.listings);
  for(const h of data.listings){
    Object.assign(h,saleMedia(h,index));
    const lead=brokerPhoto(h,leads);
    if(lead){h.photos=[lead,...(h.photos||[])];h.gallery=lead.href;}
  }
  data.areas=shapes?assignCommunities(data.listings,shapes):null;
  if(data.areas?.length)cached={data,at:Date.now()};
  return data;
}
const inCommunity=(h,slug)=>!slug||(h.area?.slug||other.slug)===slug;
const hasTour=h=>h.tour||h.walkthrough;
const photoRank=h=>h.photos?.length||h.tour?0:h.walkthrough?1:h.gallery?2:3;
export function filtered(rows,f){
  return rows.filter(h=>inCommunity(h,f.community) &&
    (!f.kind||(f.kind==='Land'?h.type==='Land':h.type!=='Land')) &&
    (!f.media || (f.media==='tour'?hasTour(h):photoRank(h)<3)) &&
    (!f.min || h.price>=+f.min) && (!f.max || (h.price && h.price<=+f.max)) &&
    (!f.beds || h.beds>=+f.beds) && (!f.range || h.mi<=+f.range) &&
    (!f.q || [h.addr,h.town,h.zip,h.mls,h.firm,h.by,h.area?.name].join(' ').toLowerCase().includes(f.q.trim().toLowerCase())))
    .sort((a,b)=> f.order==='low'?(a.price||Infinity)-(b.price||Infinity):f.order==='high'?b.price-a.price:
      f.order==='new'?b.listed.localeCompare(a.listed):f.order==='photos'?photoRank(a)-photoRank(b)||a.mi-b.mi:a.mi-b.mi);
}
function aerial(h){
  const width=h.type==='Land'?360:220,dx=width/(222640*Math.cos(h.lat*Math.PI/180)),dy=width*9/(32*111320);
  const bbox=[h.lon-dx,h.lat-dy,h.lon+dx,h.lat+dy].map(v=>v.toFixed(7)).join(',');
  return 'https://imagery.pasda.psu.edu/arcgis/rest/services/pasda/NAIP2024/MapServer/export?bbox='+bbox+'&bboxSR=4326&imageSR=3857&size=512,288&format=jpg&f=image';
}
const areaPhoto=h=>`<figure class="sale-area"><img loading="lazy" decoding="async" width="512" height="288" referrerpolicy="no-referrer" src="${esc(aerial(h))}" alt="Aerial view of the area around ${esc(h.t)}"><figcaption>Area view · USDA 2024</figcaption></figure>`;
const still=(p,linked)=>{
  const img=`<img src="${esc(p.src)}" loading="lazy" decoding="async" width="512" height="288" alt="${esc(p.alt)}"${p.href?` onerror="this.closest('figure').remove()"`:''}>`;
  return `<figure class="sale-area">${linked===true&&p.href?`<a href="${esc(p.href)}" target="_blank" rel="noopener noreferrer" aria-label="${esc(p.alt)} (opens brokerage website)">${img}</a>`:img}<figcaption>${esc(p.credit)}</figcaption></figure>`;
};
const showcase=h=>'https://my.matterport.com/show/?m='+h.tour;
const galleryButton=h=>h.gallery?`<a class="sale-gallery" href="${esc(h.gallery)}" target="_blank" rel="noopener noreferrer" aria-label="Listing photos for ${esc(h.addr)} (opens brokerage website)">View listing photos ↗</a>`:'';
const tourFrame=h=>h.walkthrough&&!h.tour?`<a class="sale-tour-link" href="${esc(h.walkthrough)}" target="_blank" rel="noopener noreferrer">Open Zillow 3D Home tour ↗</a>`:`<div class="sale-tour"><iframe loading="lazy" title="3D walk-through of ${esc(h.t)}" allowfullscreen allow="fullscreen; xr-spatial-tracking" referrerpolicy="strict-origin-when-cross-origin" src="${showcase(h)}&amp;play=0"></iframe><a href="${showcase(h)}" target="_blank" rel="noopener">Open 3D tour in a new tab ↗</a></div>`;
const photoRequest=h=>'mailto:info@wallymap.com?subject='+encodeURIComponent('Listing photos · '+h.mls+' · '+h.addr)+'&body='+encodeURIComponent('Property: '+h.addr+'\nMLS: '+h.mls+'\nAgent and brokerage: \nPhoto credit: \n\nPlease attach the photos you have permission to share. Confirm your rights to authorize WallyMap to display them while this listing is active.');
const listingPage=h=>'https://www.zillow.com/homes/'+encodeURIComponent(h.addr)+'_rb/';
const norm=s=>String(s).toLowerCase().replace(/\b(road|drive|lane|court|avenue|street|circle|trail|boulevard|place|way)\b/g,k=>({road:'rd',drive:'dr',lane:'ln',court:'ct',avenue:'ave',street:'st',circle:'cir',trail:'trl',boulevard:'blvd',place:'pl',way:'way'})[k]).replace(/[^0-9a-z]/g,'');
function detail(h,agents){
  const agent=agents.find(a=>/^https:\/\//.test(a.url)&&norm(a.t)===norm(h.t)&&norm(a.town)===norm(h.town));
  return `<button class="sale-back" type="button">← Back to results</button>
  ${hasTour(h)?tourFrame(h):''}
  ${h.photos?.length?h.photos.map(p=>still(p,true)).join(''):''}
  ${galleryButton(h)}
  <div class="sale-detail"><strong>${dollars(h.price)}</strong><h3>${esc(h.addr)}</h3>
  ${h.area?`<p>${profile(h.area)} · ${h.area.src==='broker'?`<a href="${esc(h.areaSource)}" target="_blank" rel="noopener">Broker link ↗</a>`:originLabel(h.area)}<br>Confirm HOA membership with the agent.</p>`:''}
  <p>${esc(facts(h))}</p><p>${distance(h)} from shore in a straight line. Check lake access with the listing agent.</p>
  <p>${esc([h.by,h.firm].filter(Boolean).join(' · '))}${h.mls?'<br>MLS #'+esc(h.mls):''}</p>
  <div class="acts">${agent&&agent.url!==h.gallery?`<a class="btn pri" target="_blank" rel="noopener" href="${esc(agent.url)}">Agent’s listing ↗</a>`:''}
  ${h.gallery?'':`<a class="btn" href="${esc(listingPage(h))}" target="_blank" rel="noopener noreferrer">Search Zillow for photos ↗</a>`}
  <a class="btn" href="https://www.google.com/maps/@?api=1&amp;map_action=pano&amp;viewpoint=${h.lat},${h.lon}" target="_blank" rel="noopener noreferrer">Nearby Street View ↗</a>
  <a class="btn" href="https://www.google.com/maps/search/?api=1&amp;query=${h.lat},${h.lon}" target="_blank" rel="noopener">Location ↗</a>
  <button class="btn" type="button" data-share-sale>Share</button></div>
  <details data-aerial><summary>See the surrounding area</summary></details>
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
${select('order','Sort by',[['photos','Photos first'],['near','Nearest shore'],['low','Lowest price'],['high','Highest price'],['new','Newest']])}
</form>`;
function card(h,i,map,community){
  const tag=map?'button':'a', action=map?`type="button" data-row="${i}"`:`href="${esc(link(h)+communityParam(community))}"`;
  const player=!map&&hasTour(h)?tourFrame(h):'';
  const media=h.photos?.length?still(h.photos[0]):'';
  const label=hasTour(h)?'3D tour':h.photos?.length?'Photos':'';
  const row=`<${tag} class="sale-row" ${action}>${media}<span class="sale-desc">
    <span class="sale-cost ${pinColor(h)}">${dollars(h.price)}</span> <span class="sale-mi">${distance(h)} to shore</span>
    <b>${esc(h.t)}</b><span>${esc(h.town)} PA ${esc(h.zip)}</span>
    ${h.area?`<span class="sale-neighborhood">${esc(h.area.name)} · ${originLabel(h.area)}</span>`:''}
    <span>${esc(facts(h))}</span>${label&&(map||h.tour)?`<span class="sale-badge">${label}</span>`:''}${map?'':'<span class="sale-open">See details on map →</span>'}
    </span></${tag}>`;
  if(map)return `<div class="sale-map-card">${row}${galleryButton(h)}</div>`;
  return `<article class="sale-card">${player}${row}${galleryButton(h)||`<a class="sale-gallery alt" href="${esc(listingPage(h))}" target="_blank" rel="noopener noreferrer">Search for photos ↗</a>`}</article>`;
}
export async function mount(root,map){
  root.classList.add('lake-sales');
  root.innerHTML='<p role="status">Finding homes and land near the lake…</p>';
  let data;
  try{data=await inventory(map?.geometry);}catch{
    root.innerHTML='<p>Daily listings are unavailable. You can still browse agent listings and ZIP searches.</p><button class="btn" data-retry>Try again</button>';
    root.querySelector('[data-retry]').onclick=()=>mount(root,map);
    return;
  }
  if(!root.isConnected)return;
  const {listings,updated,areas}=data;
  const size=map?24:12;
  let page=0, group=null, rows=[], prevScroll=0;
  const stale=Date.now()-Date.parse(updated)>36*3600000;
  root.innerHTML=`<section data-results>
    <div class="sale-head"><span role="status" data-tally></span><button type="button" class="sale-back" data-reset>Reset filters</button></div>
    <div data-area-warning role="status"></div>
    <div class="sale-location">
      ${select('community','Community',[['','All communities & other areas']])}
      <details class="sale-compare"><summary>Compare homes &amp; land by community</summary>
        <p>Counts reflect your other filters. Choose a row to see its listings. ${areaNote}</p>
        <div data-compare></div>
      </details>
      <div data-area-info></div>
    </div>
    <details class="sale-options" ${!map||innerWidth>760?'open':''}><summary>Search, filter &amp; sort</summary>${form}</details><div data-group></div>
    <div class="sale-info">${map?'Tap a count to explore nearby listings. ':''}RentCast · ${stale?'Refresh delayed · last checked':'Updated'} ${date(updated)} ET. Distance to shore does not guarantee access.</div>
    <div class="sale-list"></div><div class="sale-pages"></div></section>
    <section data-detail hidden></section>`;
  const find=q=>root.querySelector(q), filters=find('form'), results=find('[data-results]'), info=find('[data-detail]');
  const choice=find('[name=community]'), requested=map?map.community:new URLSearchParams(location.search).get('community');
  const known=areas?.find(a=>a.slug===requested);
  // Keep empty communities reachable from their own guide without cluttering the picker.
  const active=new Set(listings.map(h=>h.area?.slug));
  const options=areas?.filter(a=>active.has(a.slug)||a===known);
  const warning=find('[data-area-warning]');
  if(areas?.length){
    for(const {slug,name} of [...options,other])choice.add(new Option(name,slug));
    if(known||requested===other.slug)choice.value=requested;
  }else{
    find('.sale-location').hidden=true;
    warning.textContent='Community outlines are unavailable. Reload to try again.';
  }
  if(requested&&choice.value!==requested){
    warning.textContent=areas?.length?'This community has no mapped outline.':'Community outlines are unavailable. Reload to try again.';
    choice.add(new Option('Community unavailable','missing'));
    choice.value='missing';
  }
  function updateLocation(f,counts){
    const area=areas?.find(a=>a.slug===f.community);
    const suffix=communityParam(f.community);
    if(counts){
      counts.forEach(({name,homes,land},i)=>{
        choice.options[i+1].text=name+' ('+(homes+land)+')';
      });
      find('[data-compare]').innerHTML=compare(counts);
      const text=f.community===other.slug?'Includes pins with missing, overlapping or conflicting areas.':
        area?profile(area)+' · Confirm HOA details with the agent.':'';
      find('[data-area-info]').innerHTML=text;
    }
    if(!map){
      document.querySelectorAll('a[href="/?homes"], a[href^="/?homes&community="]').forEach(a=>a.href='/?homes'+suffix);
    }else{
      for(const guide of map.panel.querySelectorAll('[data-sale-guide],a.list-page'))
        guide.href='/guide/homes-for-sale.html'+(suffix?'?'+suffix.slice(1):'');
    }
  }
  function syncLocation(){
    const url=new URL(location.href);
    if(map){
      if(!url.searchParams.has('homes'))return;
      url.searchParams.delete('sale');
    }
    if(choice.value)url.searchParams.set('community',choice.value);
    else url.searchParams.delete('community');
    history.replaceState(history.state,'',url);
  }
  if(!listings.some(hasTour))filters.elements.media.querySelector('option[value="tour"]').remove();
  if(!listings.some(h=>photoRank(h)<3))filters.elements.media.parentElement.hidden=true;
  if(!map){
    if(location.hash==='#tours'&&listings.some(hasTour))filters.elements.media.value='tour';
    if(location.hash==='#photos'&&listings.some(h=>h.gallery))filters.elements.media.value='gallery';
  }
  const top=()=>map?map.panel.scrollTop=0:root.scrollIntoView({block:'start'});
  root.addEventListener('error',e=>{if(e.target.tagName==='IMG')e.target.closest('figure')?.remove();},true);
  const display=h=>{
    if(!results.hidden)prevScroll=map.panel.scrollTop;
    results.hidden=true;info.hidden=false;
    info.innerHTML=detail(h,map.agents);
    find('[data-aerial]').ontoggle=e=>{
      const box=e.currentTarget;
      if(box.open&&!box.querySelector('figure'))box.insertAdjacentHTML('beforeend',areaPhoto(h));
    };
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
    const matches=filtered(listings,f);
    f.community=choice.value;
    updateLocation(f,areas?.length?breakdown(matches,options):null);
    rows=matches.filter(h=>(!group||group.has(h))&&inCommunity(h,f.community));
    find('[data-tally]').textContent=rows.length+' '+(rows.length===1?'listing':'listings');
    find('[data-group]').innerHTML=group?'<button class="sale-back" data-ungroup>← All matching listings</button>':'';
    const applied=[f.q?.trim(),f.media==='tour'?'3D tours':f.media?'Photo links':'',f.kind==='homes'?'Homes':f.kind,f.range!=='5'?f.range+' mi':'',f.min?'From '+small(+f.min):'',f.max?'Up to '+small(+f.max):'',f.beds?f.beds+'+ bd':''].filter(Boolean);
    find('.sale-options summary').textContent=applied.length?'Filters · '+applied.join(' · '):'Search, filter & sort';
    const pages=Math.ceil(rows.length/size);
    const start=page*size;
    find('.sale-list').innerHTML=rows.slice(start,start+size).map((h,i)=>card(h,start+i,map,f.community)).join('')||
      (f.community?'<p>No matching listings in this area. Try another community or reset the filters.</p>':'<p>No listings match. Try a wider price range or reset the filters.</p>');
    find('.sale-pages').innerHTML=pages>1?`<button type="button" class="btn" data-page="-1" ${page?'':'disabled'}>Previous</button> ${page+1} / ${pages} <button type="button" class="btn" data-page="1" ${page+1<pages?'':'disabled'}>Next</button>`:'';
    map?.pins(rows,display,zoom,false);
  }
  function changeArea(value){
    choice.value=value;
    choice.querySelector('option[value="missing"]')?.remove();
    if(areas?.length)warning.textContent='';
    find('.sale-compare').open=false;
    group=null;page=0;syncLocation();draw();
  }
  choice.onchange=()=>changeArea(choice.value);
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
    if(b.dataset.area){changeArea(b.dataset.area);choice.focus({preventScroll:true});top();return;}
    if(b.hasAttribute('data-row'))return display(rows[+b.dataset.row]);
    if(b.hasAttribute('data-reset')){
      filters.reset();
      if(!map&&['#photos','#tours'].includes(location.hash))history.replaceState(null,'',location.pathname+location.search);
      changeArea('');top();return;
    }
    if(b.dataset.page){page+=+b.dataset.page;if(map&&innerWidth<=760)find('.sale-options').open=false;}
    else {group=null;page=0;}
    draw();top();
  };
  draw();
  if(!map && (filters.elements.media.value||requested))top();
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
