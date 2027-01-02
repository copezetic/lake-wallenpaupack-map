const endpoint='https://wallymap-sales.dewitt-bf3.workers.dev/sales';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const dollars=n=>n?'$'+n.toLocaleString('en-US'):'Ask for price';
const small=n=>n>=1e6?'$'+ +(n/1e6).toFixed(2)+'M':n>=1000?'$'+ +(n/1000).toFixed(1)+'k':dollars(n);
const distance=h=>h.mi<.1?'Under 0.1 mi':h.mi.toFixed(1)+' mi';
const pinColor=h=>h.type==='Land'?'lot':h.price<350000?'low':h.price<750000?'mid':'high';
const facts=h=>[h.type,h.beds!=null?h.beds+' bd':'',h.baths!=null?h.baths+' ba':'',h.sqft?h.sqft.toLocaleString('en-US')+' ft²':'',h.lot?+(h.lot/43560).toFixed(2)+' ac':''].filter(Boolean).join(' · ');
const link=h=>'/?homes&sale='+encodeURIComponent(h.id);
const date=d=>new Date(d).toLocaleString('en-US',{timeZone:'America/New_York',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
// Some brokerages key URLs by a property ID. Only use reviewed matches
// whose MLS and ZIP agree with this exact feed record and a permitted path.
function galleryLink(h,item){
  const url=item.gallery||'';
  if(/^https:\/\/www\.(geldermangroup\.com\/property-search\/detail|chantre\.com\/sales\/detail)\//.test(url))return url;
  const local=url.match(/^https:\/\/www\.poconoshousehunting\.com\/property-search\/detail\/334\/(PM-\d+)\/[a-z0-9-]+-pa-(\d{5})\/$/);
  if(local&&local[1]===h.mls&&local[2]===h.zip)return url;
  const reviewed=item.brokerPage;
  if(!reviewed||reviewed.mls!==h.mls||reviewed.zip!==h.zip||!/^184\d\d$/.test(h.zip))return '';
  const path=reviewed.path;
  if(/^\/(pa\/[a-z0-9-]+|philadelphia-central-pa)\/[a-z0-9-]+\/pid_[0-9]+\/$/.test(path))
    return 'https://www.coldwellbankerhomes.com'+path;
  if(/^\/pa\/[a-z0-9-]+\/[a-z0-9-]+\/lid-[a-zA-Z0-9]+$/.test(path))
    return 'https://www.coldwellbanker.com'+path;
  return '';
}
// An address may be relisted under a different MLS number. Never carry old
// pictures or gallery links across listings, even at the same street address.
export function saleMedia(h,index){
  const item=index?.[h.mls];
  if(!item || !h.mls || !h.id || item.id!==h.id)return {};
  const gallery=galleryLink(h,item);
  const tour=/^[a-zA-Z0-9]{11}$/.test(item.tour||'')?item.tour:'';
  const photos=(Array.isArray(item.photos)?item.photos:[]).filter(p=>
    /^\/img\/sale-photos\/[a-z0-9-]+\.(jpg|webp)$/i.test(p?.src)&&p.credit&&p.alt);
  const media={gallery,tour,photos};
  if(gallery&&item.brokerPage?.detailsOnly){
    media.brokerDetails=gallery;
    media.gallery='';
  }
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
const firmKey=s=>String(s||'').toLowerCase().replace(/real estate/g,'re').replace(/[^a-z0-9]/g,'');
export function listingContact(h,directory=[]){
  if(!Array.isArray(directory))return null;
  const match=directory.filter(r=>r?.k==='agent'&&r.n&&r.n===h.by&&r.f&&firmKey(r.f)===firmKey(h.firm));
  return match.length===1&&/^\+?1?\d{10}$/.test(match[0].ph)?match[0]:null;
}
// Lead photos for Iron Valley Real Estate Innovate listings, which the brokerage agreed
// to in writing (2026-12-22). A scheduled job reads each main photo from the brokerage's
// own listing page into sale-photos.json; nothing is edited by hand. A photo shows only
// while its listing is in the live feed, and not at all if the file has gone stale.
const innovate='Iron Valley Real Estate Innovate';
// The feed still calls the Lords Valley branch Elevate Pocono. The nightly
// reader only publishes photos credited to Innovate by the listing page.
// Require the office roster, exact address slug and MLS as independent checks.
function lordsValleyMatch(h,p,index,directory,code){
  if(index.credit!==innovate||typeof h.id!=='string'||!h.by)return false;
  const agent=listingContact({...h,firm:innovate},directory);
  if(agent?.t!=='Lords Valley')return false;
  const slug=h.id.toLowerCase().replace(/[^a-z0-9]+/g,'-');
  return slug.endsWith('-pa-'+h.zip)&&p.page==='https://www.geldermangroup.com/property-search/detail/509/'+code+'/'+slug+'/';
}
export function brokerPhoto(h,index,directory=[]){
  const code=String(h?.mls||'').replace('-',''), p=index?.photos?.[h?.mls];
  if(!p||!h.by||!/^PW-\d{4,8}$/.test(h.mls))return null;
  const age=Date.now()-Date.parse(index.updated);
  if(!(age>=-300000&&age<10*86400000))return null;
  const firm=firmKey(h.firm);
  if(firm!=='ironvalleyreinnovate'&&!(firm==='ironvalleyreelevatepoconollc'&&lordsValleyMatch(h,p,index,directory,code)))return null;
  if(!new RegExp('^https://cdn\\.listingphotos\\.sierrastatic\\.com/[a-z]+/v\\d+/509/509_'+code+'_\\d+\\.jpg$').test(p.src))return null;
  if(typeof p.page!=='string'||!p.page.startsWith('https://www.geldermangroup.com/property-search/detail/509/'+code+'/')||!/^[\w:/.?=&%-]+$/.test(p.page))return null;
  return {src:p.src,href:p.page,alt:'Listing photo of '+h.addr,credit:'Photo: '+h.by+' · '+innovate};
}
// Chant's site also carries other firms' listings. Require the listing office
// in the current feed to match the detail ID in both the photo and page URLs.
const chantOffices=new Map([
  ['chanthawley','585'],
  ['davisrchantrealtorshonesdale','588'],
  ['davisrchantrealtorsmilford','584']
]);
const chant='Davis R. Chant Realtors';
export function chantPhoto(h,index){
  const p=index?.photos?.[h?.mls];
  const office=chantOffices.get(firmKey(h?.firm));
  if(!office||!p||!h.by?.trim()||index.credit!==chant||!/^(?:PW-\d{4,8}|\d{2}-\d{1,8})$/.test(h.mls))return null;
  const age=Date.now()-Date.parse(index.updated);
  if(!(age>=-300000&&age<10*86400000))return null;
  const id='581-l-'+office+'-'+h.mls.toLowerCase();
  if(!new RegExp('^https://img-v2\\.gtsstatic\\.net/reno/imagereader\\.aspx\\?imageurl=https%3A%2F%2Fcdn-gabe\\.mlsgrid\\.com%2Fimages%2F[A-Za-z0-9]+%2F[a-f0-9-]+\\.jpe?g&w=800&idlistings='+id+'$').test(p.src))return null;
  const prefix='https://www.chantre.com/sales/detail/'+id+'/';
  if(typeof p.page!=='string'||!p.page.startsWith(prefix)||!/^[a-z0-9-]{3,200}$/.test(p.page.slice(prefix.length)))return null;
  return {src:p.src,href:p.page,alt:'Listing photo of '+h.addr,credit:'Photo: '+h.by+' · '+chant};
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
// Only carry the sale controls across views, never unrelated page parameters.
const defaults={kind:'',media:'',range:'5',min:'',max:'',beds:'',order:'photos',q:'',community:''};
export function saleParams(values){
  const params=new URLSearchParams();
  for(const [key,initial] of Object.entries(defaults)){
    const value=String(values[key]??'').trim();
    if(value&&value!==initial)params.set(key,value);
  }
  return params.toString();
}
const mapSuffix=f=>{const query=saleParams(f);return query?'&'+query:'';};

// The feed often puts the lot/unit or state route number on a second line.
// Keep matching by original ID and MLS, including for brokerage photo credits.
export function fullAddress(h){
  if(!h.addr||!h.t||!h.town||!h.zip)return h;
  const end=', '+h.town+', PA '+h.zip;
  let t=h.addr.endsWith(end)?h.addr.slice(0,-end.length):h.t;
  if(!t.startsWith(h.t))t=h.t;
  t=t.replace(/^(\d+ Route), (\d+)( Unit )?/i,(_,road,n,unit)=>road+' '+n+(unit?', Unit ':''));
  if(h.mls==='PM-145947'&&t==='914 Pennsylvania, # 390')t='914 Route 390';
  if(h.mls==='777768'&&t==='359 Wig, Lot Tink')t='Tink Wig, Lot 359';
  // A missing municipality is not proof of town or HOA membership.
  const town=/^select one$/i.test(h.town)?'':h.town;
  const city=town?town+', ':'';
  return {...h,t,town,addr:t+', '+city+'PA '+h.zip};
}


// Pike County GIS parcel 120.01-03-66, Blooming Grove Township (Hemlock Farms).
// Apply the verified parcel point to this MLS + listing ID on every load, so a
// provider refresh cannot reintroduce the wrong pin or shoreline distance.
const mapleRidgeParcel={lat:41.318217,lon:-75.066538,mi:9.6694};
export function lakeInventory(rows){
  return rows.flatMap(h=>{
    // MLS 26-6340 is in Summit Woods, Roaring Brook Twp, Lackawanna County.
    // Suppress only the erroneous 18436 pin. Never guess a parcel location.
    if(h.mls==='26-6340' && h.id==='58-Summit-Woods-Rd,-Roaring-Brook-Township,-PA-18444'
       && h.lat===41.386081 && h.lon===-75.271539)return [];
    // MLS PM-145947 is 914 Route 390. The feed placed it nearly two miles
    // off that road. Census address match 2026-12-29, within 15 m of OSM
    // PA 390. Distance recomputed with worker/sales-core.js miles().
    if(h.mls==='PM-145947' && h.id==='914-Pennsylvania,---390,-Greentown,-PA-18426'
       && h.lat===41.336116 && h.lon===-75.247429)
      return [{...h,lat:41.328432,lon:-75.205033,mi:3.8237,estimatedPin:true}];
    if(h.mls!=="PW-260886" || h.id!=="145-Maple-Ridge-Dr,-Hawley,-PA-18428")return [h];
    const corrected={...h,...mapleRidgeParcel};
    return corrected.mi<=5?[corrected]:[];
  });
}

let cached;
async function inventory(geometry,directory){
  if(cached && Date.now()-cached.at<300000)return cached.data;
  const [shapes,res,index,leads,agents,chantLeads]=await Promise.all([
    geometry||fetch('/sale-communities.json',{signal:AbortSignal.timeout(4000)}).then(r=>r.ok?r.json():null).catch(()=>null),
    fetch(endpoint,{signal:AbortSignal.timeout(12000)}),
    fetch('/sale-media.json',{cache:'no-cache',signal:AbortSignal.timeout(4000)}).then(r=>r.ok?r.json():{}).catch(()=>({})),
    fetch('/sale-photos.json',{cache:'no-cache',signal:AbortSignal.timeout(4000)}).then(r=>r.ok?r.json():null).catch(()=>null),
    directory||fetch('/realtors.json',{signal:AbortSignal.timeout(2500)}).then(r=>r.ok?r.json():null).then(d=>d?.items||[]).catch(()=>[])
,
    fetch('/sale-photos-chant.json',{cache:'no-cache',signal:AbortSignal.timeout(4000)}).then(r=>r.ok?r.json():null).catch(()=>null)
  ]);
  if(!res.ok)throw Error('Unavailable');
  const data=await res.json();
  if(!data.listings?.length || !(Date.now()-Date.parse(data.updated)<216*3600000))throw Error('Stale');
  data.listings=lakeInventory(data.listings).map(fullAddress);
  for(const h of data.listings){
    Object.assign(h,saleMedia(h,index));
    const lead=brokerPhoto(h,leads,agents);
    if(lead){
      h.firm=innovate;
      h.photos=[lead,...(h.photos||[])];
      h.gallery=lead.href;
    }
    const own=chantPhoto(h,chantLeads);
    if(own){
      h.photos=[own,...(h.photos||[])];
      h.gallery=own.href;
    }
  }
  data.meta=shapes?.meta;
  data.areas=shapes?assignCommunities(data.listings,shapes):null;
  if(data.areas?.length)cached={data,at:Date.now()};
  return data;
}
const inCommunity=(h,slug)=>!slug||(h.area?.slug||other.slug)===slug;
const hasTour=h=>h.tour||h.walkthrough;
const photoRank=h=>h.photos?.length?0:hasTour(h)?1:h.gallery?2:3;
const searchText=v=>String(v).toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const searchMatch=(h,q)=>{
  const query=searchText(q);
  if(!query)return true;
  if(/^184(26|28|31|36|38|45|51|64)$/.test(query))return String(h.zip)===query;
  const text=searchText([h.addr,h.town,h.zip,h.mls,h.firm,h.by,h.area?.name].join(' '));
  return text.includes(query)||!!h.mls&&searchText(h.mls).replaceAll(' ','').includes(query.replaceAll(' ',''));
};
export function filtered(rows,f){
  return rows.filter(h=>inCommunity(h,f.community) &&
    (!f.kind||(f.kind==='Land'?h.type==='Land':h.type!=='Land')) &&
    (!f.media || (f.media==='tour'?hasTour(h):f.media==='cover'?h.photos?.length:photoRank(h)<3)) &&
    (!f.min || h.price>=+f.min) && (!f.max || (h.price && h.price<=+f.max)) &&
    (!f.beds || h.beds>=+f.beds) && (!f.range || h.mi<=+f.range) &&
    (!f.q || searchMatch(h,f.q)))
    .sort((a,b)=> f.order==='low'?(a.price||Infinity)-(b.price||Infinity):f.order==='high'?b.price-a.price:
      f.order==='new'?(b.listed||'').localeCompare(a.listed||''):f.order==='photos'?photoRank(a)-photoRank(b)||a.mi-b.mi:a.mi-b.mi);
}
function aerial(h){
  const width=h.type==='Land'?360:220,dx=width/(222640*Math.cos(h.lat*Math.PI/180)),dy=width*9/(32*111320);
  const bbox=[h.lon-dx,h.lat-dy,h.lon+dx,h.lat+dy].map(v=>v.toFixed(7)).join(',');
  return 'https://imagery.pasda.psu.edu/arcgis/rest/services/pasda/NAIP2024/MapServer/export?bbox='+bbox+'&bboxSR=4326&imageSR=3857&size=512,288&format=jpg&f=image';
}
const areaPhoto=h=>`<figure class="sale-area"><img loading="lazy" decoding="async" width="512" height="288" referrerpolicy="no-referrer" src="${esc(aerial(h))}" alt="Aerial view of the area around ${esc(h.t)}"><figcaption>Area view · USDA 2024</figcaption></figure>`;
const still=(p,linked)=>{
  const img=`<img src="${esc(p.src)}" loading="lazy" decoding="async" width="512" height="288" alt="${esc(p.alt)}">`;
  return `<figure class="sale-area">${linked===true&&p.href?`<a href="${esc(p.href)}" target="_blank" rel="noopener noreferrer" aria-label="${esc(p.alt)} (opens brokerage website)">${img}</a>`:img}<figcaption>${esc(p.credit)}</figcaption></figure>`;
};
const showcase=h=>'https://my.matterport.com/show/?m='+h.tour;
const galleryButton=h=>h.gallery?`<a class="sale-gallery" href="${esc(h.gallery)}" target="_blank" rel="noopener noreferrer" aria-label="Listing photos for ${esc(h.addr)} (opens brokerage website)">View listing photos ↗</a>`:
  h.brokerDetails?`<a class="sale-gallery alt" href="${esc(h.brokerDetails)}" target="_blank" rel="noopener noreferrer" aria-label="Broker listing for ${esc(h.addr)} (opens brokerage website)">Broker listing ↗</a>`:'';
const tourFrame=h=>h.walkthrough&&!h.tour?`<a class="sale-tour-link" href="${esc(h.walkthrough)}" target="_blank" rel="noopener noreferrer">Open Zillow 3D Home tour ↗</a>`:`<div class="sale-tour"><iframe loading="lazy" title="3D walk-through of ${esc(h.t)}" allow="fullscreen; xr-spatial-tracking" referrerpolicy="strict-origin-when-cross-origin" src="${showcase(h)}&amp;play=0"></iframe><a href="${showcase(h)}" target="_blank" rel="noopener">Open 3D tour in a new tab ↗</a></div>`;
export const photoRequest=h=>'mailto:info@wallymap.com?subject='+encodeURIComponent('Listing photos · '+h.mls+' · '+h.addr)+'&body='+encodeURIComponent('Property: '+h.addr+'\nMLS: '+h.mls+'\nListing link: \nYour name and brokerage: \nPhoto credit: \n\nPlease attach one lead photo. If you are authorized to grant permission, confirm below.\n\n[ ] I have the right to authorize WallyMap to show this photo with credit and a link to our listing while it is active.');
const listingPage=h=>'https://www.zillow.com/homes/'+encodeURIComponent(h.addr)+'_rb/';
const norm=s=>String(s).toLowerCase().replace(/\b(road|drive|lane|court|avenue|street|circle|trail|boulevard|place|way)\b/g,k=>({road:'rd',drive:'dr',lane:'ln',court:'ct',avenue:'ave',street:'st',circle:'cir',trail:'trl',boulevard:'blvd',place:'pl',way:'way'})[k]).replace(/[^0-9a-z]/g,'');
function detail(h,agents,directory){
  const contact=listingContact(h,directory);
  const agent=agents.find(a=>/^https:\/\//.test(a.url)&&norm(a.t)===norm(h.t)&&norm(a.town)===norm(h.town));
  return `<button class="sale-back" type="button">← Back to results</button>
  ${hasTour(h)?tourFrame(h):''}
  ${h.photos?.length?h.photos.map(p=>still(p,true)).join(''):''}
  ${galleryButton(h)}
  <div class="sale-detail"><strong>${dollars(h.price)}</strong><h3>${esc(h.addr)}</h3>
  ${h.area?`<p>${profile(h.area)} · ${h.area.src==='broker'?`<a href="${esc(h.areaSource)}" target="_blank" rel="noopener">Broker link ↗</a>`:originLabel(h.area)}<br>Confirm HOA membership with the agent.</p>`:''}
  ${h.estimatedPin?'<p>Approximate street location from the U.S. Census geocoder. Confirm the property boundary with the agent.</p>':''}
  <p>${esc(facts(h))}</p><p>${distance(h)} from shore in a straight line. Check lake access with the listing agent.</p>
  <p>${esc([h.by,h.firm].filter(Boolean).join(' · '))}${h.mls?'<br>MLS #'+esc(h.mls):''}</p>
  <div class="acts">${contact?`<a class="btn pri" href="tel:${contact.ph}">Call ${esc(contact.n)}</a>`:''}
  ${agent&&agent.url!==h.gallery?`<a class="btn pri" target="_blank" rel="noopener" href="${esc(agent.url)}">Agent’s listing ↗</a>`:''}
  ${(h.gallery||h.brokerDetails)?'':`<a class="btn" href="${esc(listingPage(h))}" target="_blank" rel="noopener noreferrer">Search Zillow for photos ↗</a>`}
  <a class="btn" href="https://www.google.com/maps/@?api=1&amp;map_action=pano&amp;viewpoint=${h.lat},${h.lon}" target="_blank" rel="noopener noreferrer">Nearby Street View ↗</a>
  <a class="btn" href="https://www.google.com/maps/search/?api=1&amp;query=${h.lat},${h.lon}" target="_blank" rel="noopener">Location ↗</a>
  <button class="btn" type="button" data-share-sale>Share</button></div>
  <details data-aerial><summary>See the surrounding area</summary></details>
  <p class="fine">Street View opens the nearest available panorama and may show another address. The <a href="https://pasda.psu.edu/uci/FullMetadataDisplay.aspx?file=NAIP2024.xml">2024 USDA aerial</a> shows the vicinity of the listing pin. Buildings and boundaries may differ. Confirm availability, price and location with the listing agent.</p>
  <a class="fine" href="${esc(photoRequest(h))}">Listing agent? Send a photo or correction</a></div>`;
}

const select=(name,label,options)=>`<label>${label}<select name="${name}">${options.map(([v,t])=>`<option value="${v}">${t}</option>`).join('')}</select></label>`;
const limits=[100,150,200,250,300,350,400,450,500,600,700,750,800,900,1000,1500,2000,3000].map(n=>[n*1000,small(n*1000)]);
const form=`<form class="sale-filters">
<label class="sale-search">Find a listing<input type="search" name="q" maxlength="100" placeholder="Street, town, ZIP or MLS #" autocomplete="off"></label>
${select('media','Photos & tours',[['','All listings'],['cover','On-page photos'],['gallery','Photo links'],['tour','3D tours']])}
${select('kind','Property',[['','Homes + land'],['homes','Homes'],['Land','Land']])}
${select('range','From shore',[['5','Within 5 mi'],['2','Within 2 mi'],['1','Within 1 mi'],['.5','Within ½ mi']])}
${select('min','Min price',[['','No min'],...limits])}
${select('max','Max price',[['','No max'],...limits])}
${select('beds','Bedrooms',[['','Any'],...[1,2,3,4,5].map(n=>[n,n+'+'])])}
${select('order','Sort by',[['photos','Photos first'],['near','Nearest shore'],['low','Lowest price'],['high','Highest price'],['new','Newest']])}
</form>`;
// Reuse the same shoreline and local projection as the static community pages.
// This is an area locator, never a substitute photo of a particular property.
function locator(h,meta){
  if(!meta)return '';
  const x=Math.round((h.lon-meta.lon0)*meta.kx),y=Math.round((meta.lat0-h.lat)*meta.kz);
  const left=x-14500,top=y-8156;
  return `<span class="sale-locator" aria-hidden="true"><svg viewBox="${left} ${top} 29000 16312">
    <use href="/lake.svg#rd" fill="none" stroke="#bbcec0" stroke-width="75"/>
    <use href="/lake.svg#lk" fill="#4b8796" fill-rule="evenodd"/>
    <circle cx="${x}" cy="${y}" r="1350" fill="#fff" opacity=".52"/>
    <circle cx="${x}" cy="${y}" r="720" fill="#ad4316" stroke="white" stroke-width="245"/>
    </svg><span>Approximate location</span></span>`;
}
function card(h,i,map,suffix,meta){
  const tag=map?'button':'a', action=map?`type="button" data-row="${i}"`:`href="${esc(link(h)+suffix)}"`;
  // A photo opens the credited brokerage. Keep the map action separate.
  const cover=h.photos?.[0];
  const photoLink=cover?.href?still(cover,true):'';
  const media=cover?(photoLink?'':still(cover)):map?'':locator(h,meta);
  const area=h.area?`<span class="sale-neighborhood">${esc(h.area.name)} · ${h.area.src==='broker'?'Brokerage':originLabel(h.area)}</span>`:'';
  const row=`<${tag} class="sale-row" ${action}>${media}<span class="sale-desc">
    <span class="sale-figures"><span class="sale-cost ${pinColor(h)}">${dollars(h.price)}</span><span class="sale-mi">${distance(h)} to shore</span></span>
    <b>${esc(h.t)}</b><span>${esc(h.town?h.town+', ':'')}PA ${esc(h.zip)}</span>
    <span class="sale-facts">${esc(facts(h))}</span>${area}
    ${map&&hasTour(h)?'<span class="sale-badge">3D tour</span>':''}${map?'':'<span class="sale-open">See details on map →</span>'}
    </span></${tag}>`;
  if(map)return `<div class="sale-map-card">${photoLink}${row}${galleryButton(h)}</div>`;
  // Loading multiple WebGL viewers while scrolling makes the page expensive
  // on phones. Keep the embedded player in single-listing details only.
  const tour=hasTour(h)?`<a class="sale-tour-link" href="${esc(h.tour?showcase(h):h.walkthrough)}" target="_blank" rel="noopener noreferrer" aria-label="3D tour of ${esc(h.t)}">3D tour ↗</a>`:'';
  return `<article class="sale-card" data-result="${i}">${photoLink}${row}<div class="sale-actions">${galleryButton(h)||`<a class="sale-gallery alt" href="${esc(listingPage(h))}" target="_blank" rel="noopener noreferrer">Search Zillow ↗</a>`}${tour}</div></article>`;
}
export async function mount(root,map){
  root.classList.add('lake-sales');
  root.innerHTML='<p role="status">Finding homes and land near the lake…</p>';
  let data;
  try{data=await inventory(map?.geometry,map?.directory);}catch{
    root.innerHTML='<p>Daily listings are unavailable. You can still browse agent listings and ZIP searches.</p><button class="btn" data-retry>Try again</button>';
    root.querySelector('[data-retry]').onclick=()=>mount(root,map);
    return;
  }
  if(!root.isConnected)return;
  const {listings,updated,areas,meta}=data;
  const size=map?24:12;
  let page=0, group=null, rows=[], prevScroll=0;
  const stale=Date.now()-Date.parse(updated)>192*3600000;
  root.innerHTML=`<section data-results>
    ${map?'':`<div class="sale-kinds" role="group" aria-label="Property type">
      <button type="button" data-kind="">All <span></span></button>
      <button type="button" data-kind="homes">Homes <span></span></button>
      <button type="button" data-kind="Land">Land <span></span></button>
    </div>`}
    <div data-area-warning role="status"></div>
    <div class="sale-toolbar">
    <div class="sale-location">
      ${select('community','Community',[['','All areas']])}
      <details class="sale-compare"><summary>Compare homes &amp; land by community</summary>
        <p>Counts reflect your other filters. Choose a row to see its listings. ${areaNote}</p>
        <div data-compare></div>
      </details>
      <div data-area-info></div>
    </div>
    <details class="sale-options" ${map&&innerWidth>760?'open':''}><summary>Search, filter &amp; sort</summary>${form}</details>
    </div>
    ${map?'':'<div class="sale-active"></div>'}
    <div class="sale-head"><span role="status" data-tally></span>
      <button type="button" data-photos aria-pressed="false" hidden></button>
      <button type="button" class="sale-back" data-reset>Reset filters</button>${map?'':'<a data-view-map href="/?homes">View map →</a>'}</div>
    <div data-group></div>
    <div class="sale-info">${map?'Tap a count to explore nearby listings. ':''}RentCast · ${stale?'Refresh delayed · last checked':'Updated'} ${date(updated)} ET. Check price, availability and lake access with the agent.</div>
    <div class="sale-list"></div><div class="sale-pages"></div></section>
    <section data-detail hidden></section>`;
  const find=q=>root.querySelector(q), filters=find('form'), results=find('[data-results]'), info=find('[data-detail]');
  const params=new URLSearchParams(location.search);
  const choice=find('[name=community]'), requested=map?map.community:params.get('community');
  if(!map){
    // The guide keeps the text search and property type visible above the fold.
    const search=find('.sale-search');
    search.firstChild.textContent='Search';
    search.querySelector('input').setAttribute('form','sale-controls');
    filters.id='sale-controls';
    find('.sale-location').before(search);
    filters.elements.kind.parentElement.hidden=true;
  }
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
    const suffix=mapSuffix(f);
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
      document.querySelectorAll('.hero a[href^="/?homes"],.bar a[href^="/?homes"],[data-view-map]').forEach(a=>a.href='/?homes'+suffix);
    }else{
      for(const guide of map.panel.querySelectorAll('[data-sale-guide],a.list-page'))
        guide.href='/guide/homes-for-sale.html'+(suffix?'?'+suffix.slice(1):'');
    }
    return suffix;
  }
  function syncLocation(selected){
    const url=new URL(location.href);
    if(map&&!url.searchParams.has('homes'))return;
    const f=Object.fromEntries(new FormData(filters));
    f.community=choice.value;
    for(const key of Object.keys(defaults))url.searchParams.delete(key);
    for(const [k,v] of new URLSearchParams(saleParams(f)))url.searchParams.set(k,v);
    if(selected)url.searchParams.set('sale',selected.id);
    else url.searchParams.delete('sale');
    if(['#photos','#tours'].includes(url.hash))url.hash='';
    if(url.href!==location.href)history.replaceState(history.state,'',url);
  }
  if(!listings.some(h=>h.photos?.length))filters.elements.media.querySelector('option[value="cover"]').remove();
  if(!listings.some(hasTour))filters.elements.media.querySelector('option[value="tour"]').remove();
  if(!listings.some(h=>photoRank(h)<3))filters.elements.media.parentElement.hidden=true;
  if(!map){
    if(location.hash==='#tours'&&listings.some(hasTour))filters.elements.media.value='tour';
    if(location.hash==='#photos'&&listings.some(h=>h.gallery))filters.elements.media.value='gallery';
  }
  if(!map||params.has('homes')){
    for(const input of filters.elements){
      const value=params.get(input.name);
      if(value&&input.name==='q')input.value=value.slice(0,100);
      else if(value&&input.options&&Array.from(input.options).some(o=>o.value===value))input.value=value;
    }
    if(filters.elements.kind.value==='Land')filters.elements.beds.value='';
  }
  const top=()=>map?map.panel.scrollTop=0:root.scrollIntoView({block:'start'});
  root.addEventListener('error',e=>{
    if(e.target.tagName!=='IMG')return;
    const figure=e.target.closest('figure.sale-area');
    const card=figure?.closest('.sale-card');
    const h=card&&rows[card.dataset.result];
    if(h)card.querySelector('.sale-row').insertAdjacentHTML('afterbegin',locator(h,meta));
    figure?.remove();
  },true);
  const display=h=>{
    if(!results.hidden)prevScroll=map.panel.scrollTop;
    syncLocation(h);
    results.hidden=true;info.hidden=false;
    info.innerHTML=detail(h,map.agents,map.directory);
    find('[data-aerial]').ontoggle=e=>{
      const box=e.currentTarget;
      if(box.open&&!box.querySelector('figure'))box.insertAdjacentHTML('beforeend',areaPhoto(h));
    };
    find('[data-share-sale]').onclick=()=>map.share(h.addr,link(h).slice(1));
    find('[data-detail] .sale-back').onclick=()=>{
      info.hidden=true;info.innerHTML='';results.hidden=false;syncLocation();draw();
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
    const suffix=updateLocation(f,areas?.length?breakdown(matches,options):null);
    if(!map){
      const allKinds=f.kind?filtered(listings,{...f,kind:''}):matches.filter(h=>inCommunity(h,f.community));
      const land=allKinds.filter(h=>h.type==='Land').length;
      const counts={'':allKinds.length,homes:allKinds.length-land,Land:f.beds?filtered(listings,{...f,beds:'',kind:'Land'}).length:land};
      for(const b of root.querySelectorAll('[data-kind]')){
        b.setAttribute('aria-pressed',String(b.dataset.kind===f.kind));
        b.querySelector('span').textContent=counts[b.dataset.kind];
      }
    }
    rows=matches.filter(h=>(!group||group.has(h))&&inCommunity(h,f.community));
    find('[data-tally]').textContent=rows.length+' '+(rows.length===1?'listing':'listings');
    const photos=find('[data-photos]'),showPhotos=f.media==='cover';
    const withPhoto=rows.filter(r=>r.photos?.length).length;
    photos.hidden=!showPhotos&&(!withPhoto||!!f.media||withPhoto===rows.length);
    photos.setAttribute('aria-pressed',String(showPhotos));
    photos.textContent=showPhotos?'Photos only ×':withPhoto+' with photos';
    photos.setAttribute('aria-label',showPhotos?'Remove photos-only filter':'Show '+withPhoto+' listings with photos on WallyMap');
    find('[data-group]').innerHTML=group?'<button class="sale-back" data-ungroup>← All matching listings</button>':'';
    const applied=[map&&f.q?.trim(),f.media==='tour'?'3D tours':f.media==='cover'?'On-page photos':f.media?'Photo links':'',map&&(f.kind==='homes'?'Homes':f.kind),f.range!=='5'?f.range+' mi':'',f.min?'From '+small(+f.min):'',f.max?'Up to '+small(+f.max):'',f.beds?f.beds+'+ bd':'',f.order!=='photos'&&filters.elements.order.selectedOptions[0].text].filter(Boolean);
    find('.sale-options summary').textContent=map
      ? (applied.length?'Filters · '+applied.join(' · '):'Search, filter & sort')
      : (applied.length?'Filters ('+applied.length+')':'Filters & sort');
    if(!map)find('.sale-active').textContent=applied.join(' · ');
    find('[data-reset]').disabled=!group&&!suffix;
    const invalid=f.min&&f.max&&+f.min>+f.max;
    const pages=Math.ceil(rows.length/size);
    const start=page*size;
    find('.sale-list').innerHTML=rows.slice(start,start+size).map((h,i)=>card(h,start+i,map,suffix,meta)).join('')||
      (invalid?'<p>Minimum price is above maximum price. Change a price or reset the filters.</p>':f.community?'<p>No matching listings in this area. Try another community or reset the filters.</p>':'<p>No listings match. Try a wider price range or reset the filters.</p>');
    if(!map&&rows.length===1&&!rows[0].photos?.length){
      find('.sale-list').querySelector('article').insertAdjacentHTML('beforeend',
        `<a class="fine sale-submit" href="${esc(photoRequest(rows[0]))}">Listing agent? Add a photo for this property</a>`);
    }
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
  root.oninput=e=>{
    if(e.target.form!==filters)return;
    if(e.target.name==='kind' && filters.elements.kind.value==='Land')filters.elements.beds.value='';
    if(e.target.name==='beds'&&filters.elements.beds.value && filters.elements.kind.value==='Land')filters.elements.kind.value='homes';
    group=null;page=0;syncLocation();draw();
  };
  results.onclick=e=>{
    const b=e.target.closest('button');
    if(!b)return;
    if(b.hasAttribute('data-photos')){
      const media=filters.elements.media;
      media.value=media.value==='cover'?'':'cover';
      page=0;syncLocation();draw();return;
    }
    if(b.hasAttribute('data-kind')){
      filters.elements.kind.value=b.dataset.kind;
      if(b.dataset.kind==='Land')filters.elements.beds.value='';
      group=null;page=0;syncLocation();draw();return;
    }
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
  if(!map && (saleParams(Object.fromEntries(new FormData(filters)))||requested))top();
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
