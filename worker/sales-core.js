import geo from './shore.json' with {type:'json'};

const categories = new Set(['Single Family','Condo','Townhouse','Manufactured','Multi-Family','Apartment','Land']);
const short = (s,n=100) => typeof s === 'string' ? s.replace(/[\u0000-\u001f<>]/g,' ').trim().slice(0,n) : '';
const num = v => Number.isFinite(v) && v>=0 ? v : null;
const segments = geo.rings.flatMap(r=>r.map(([a,b],i)=>{
  const [x,y] = r[(i+1)%r.length], dx=x-a, dy=y-b;
  return [a,b,dx,dy,dx*dx+dy*dy];
}).filter(seg=>seg[4]));
export function miles(lat,lon) {
  const x=(lon-geo.lon0)*geo.kx, y=(geo.lat0-lat)*geo.kz;
  let best=Infinity;
  for (const [a,b,dx,dy,norm] of segments) {
    const u=x-a, v=y-b, t=Math.min(1,Math.max(0,(u*dx+v*dy)/norm));
    best=Math.min(best,(u-t*dx)**2+(v-t*dy)**2);
  }
  return Math.sqrt(best)/1609.344;
}

// Whitelist public listing facts. No contact lists, owner records, histories or raw payloads.
export function listing(r) {
  if(!r?.id || r.status!=='Active' || !Number.isFinite(r.latitude) || !Number.isFinite(r.longitude)
      || Math.hypot((r.longitude-geo.lon0)*geo.kx,(geo.lat0-r.latitude)*geo.kz)>12*1609.344)
    throw Error('Invalid sale location, ID or status');
  const d=miles(r.latitude,r.longitude);
  if(d>5)return null;
  const addr=short(r.formattedAddress,160), t=short(r.addressLine1) || addr.split(',')[0];
  if(!addr || !t || !short(r.id,180))throw Error('Missing address or ID');
  return {id:short(r.id,180),addr,t,town:short(r.city),zip:short(r.zipCode,5),lat:r.latitude,lon:r.longitude,
    mi:Math.ceil(d*10000)/10000,type:categories.has(r.propertyType)?r.propertyType:'Other',
    price:num(r.price),beds:num(r.bedrooms),baths:num(r.bathrooms),sqft:num(r.squareFootage),
    lot:num(r.lotSize),by:short(r.listingAgent?.name),firm:short(r.listingOffice?.name),
    mls:short(String(r.mlsNumber||''),50),listed:short(r.listedDate,10)};
}

// Single durable ledger, including unsuccessful attempts. 39 per rolling 32 days.
export function checkBudget(history,now,page) {
  const calls=history.filter(t=>t>=now-32*86400000);
  const cycle=t=>Math.floor((t-11.25*3600000)/86400000);
  if(calls.length>=39 || calls.filter(t=>cycle(t)===cycle(now)).length!==page ||
     !Number.isInteger(page) || page<0 || page>=3)throw Error('Request budget or duplicate run');
  return [...calls,now];
}

export async function collect(key,reserve,send=fetch) {
  if(!key)throw Error('Missing secret');
  const found=new Set(), listings=[];
  let total=Infinity;
  for(let page=0;found.size<total;page++){
    if(page>=3)throw Error('Too many pages');
    await reserve(page);
    const qs=new URLSearchParams({latitude:geo.lat0,longitude:geo.lon0,radius:11,status:'Active',
      limit:500,offset:found.size,includeTotalCount:'true'});
    const res=await send('https://api.rentcast.io/v1/listings/sale?'+qs,{
      headers:{'X-Api-Key':key,Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(35000)});
    if(!res.ok)throw Error('Sale service '+res.status);
    const count=Number(res.headers.get('X-Total-Count')), rows=await res.json();
    if(!Number.isInteger(count)||count<1||count>1500||(page && count!==total)||
       !Array.isArray(rows)||rows.length!==Math.min(500,count-found.size))throw Error('Incomplete sale response');
    total=count;
    for(const row of rows){
      const item=listing(row);
      if(found.has(row.id))throw Error('Duplicate in page set');
      found.add(row.id);
      if(item)listings.push(item);
    }
  }
  if(!listings.length)throw Error('No sale listings');
  return listings;
}

// Lead photos, only for a brokerage that has agreed to it in writing: Iron Valley
// Real Estate Innovate (Rachel Thompson for Bridget Gelderman, 2026-12-22). The photo
// is read from the brokerage's own public listing page, which must itself name that
// office as the listing office. Any doubt means no photo. A listing that leaves the
// feed takes its photo with it, so nothing is kept by hand.
// The feed names some of its offices differently, so the brokerage's own page decides.
const photoFirm=/^Iron Valley\b/i;
const photoMls=/^PW-\d{4,8}$/;
const photoRoot='https://www.geldermangroup.com/property-search/detail/509/';
export function leadPhoto(html,mls){
  if(typeof html!=='string'||!photoMls.test(mls))return null;
  const code=mls.replace('-','');
  const meta=name=>(html.match(new RegExp('<meta[^>]+property="og:'+name+'"[^>]+content="([^"]+)"'))||[])[1]||'';
  const src=meta('image'), page=meta('url');
  if(!/courtesy of Iron Valley R ?E Innovate\b/i.test(html))return null;
  if(!new RegExp('^https://cdn\\.listingphotos\\.sierrastatic\\.com/[a-z]+/v\\d+/509/509_'+code+'_\\d+\\.jpg$').test(src))return null;
  if(!page.startsWith(photoRoot+code+'/')||!/^[\w:/.?=&%-]+$/.test(page)||page.length>300)return null;
  return {src,page};
}
export async function addPhotos(listings,send=fetch,wait=1500,seen={}){
  let found=0;
  for(const h of listings.filter(h=>photoFirm.test(h.firm||'')&&photoMls.test(h.mls||'')).slice(0,80)){
    delete h.photo;
    try{
      const res=await send(photoRoot+h.mls.replace('-','')+'/',{headers:{'User-Agent':'listing-photo-reader/1.0',Accept:'text/html'},
        signal:AbortSignal.timeout(20000)});
      const photo=res.ok?leadPhoto(await res.text(),h.mls):null;
      const key=photo?'photo':res.ok?'page without a usable photo':'status '+res.status;
      seen[key]=(seen[key]||0)+1;
      if(photo){h.photo=photo;found++;}
    }catch(e){seen[e.name||'error']=(seen[e.name||'error']||0)+1;}
    if(wait)await new Promise(done=>setTimeout(done,wait));
  }
  return found;
}
