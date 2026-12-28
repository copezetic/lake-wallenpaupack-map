// A second opinion on where each listing sits. The listing feed sometimes pins an address on the
// wrong street of the same ZIP code (145 Maple Ridge Dr, 2026-12-23: shown by the lake, really in
// Hemlock Farms). After each refresh every address is looked up with the U.S. Census Bureau's
// public geocoder, and a pin is moved only when all of these hold:
//   - the Census match is exact and in the same ZIP code,
//   - it is more than a mile from the feed's point,
//   - OpenStreetMap has no street of that name within a mile of the feed's point, and
//   - OpenStreetMap has a street of that name within a quarter mile of the Census point.
// Streets that exist in two places (Pine Ln, Water View Dr) therefore stay as the feed has them.
// A moved listing's distance to shore is worked out again and it is dropped if beyond five miles.
// If either service fails, or far too many pins would move, nothing is changed. Nothing is by hand.
import geo from './shore.json' with {type:'json'};
import {miles} from './sales-core.js';

const UA='listing-checker/1.0 (generic client)', MILE=1609.344;
const CENSUS='https://geocoding.geo.census.gov/geocoder/locations/addressbatch';
const OVERPASS=['https://overpass-api.de/api/interpreter','https://overpass.kumi.systems/api/interpreter'];
const BOX='41.00,-75.80,41.90,-74.70';
const SUFFIX={dr:'Drive',ln:'Lane',rd:'Road',ct:'Court',st:'Street',ave:'Avenue',cir:'Circle',way:'Way',
  ter:'Terrace',pl:'Place',trl:'Trail',blvd:'Boulevard',path:'Path',loop:'Loop',run:'Run'};
const FULL=Object.fromEntries(Object.entries(SUFFIX).map(([a,f])=>[f.toLowerCase(),a]));
const metres=(a,b)=>Math.hypot((a.lon-b.lon)*geo.kx,(a.lat-b.lat)*geo.kz);

// "145 Maple Ridge Dr" -> {words:['Maple','Ridge'], abbr:'dr', key:'mapleridge drive'}; anything unusual -> null
export function street(t){
  const m=/^\d+\s+([A-Za-z]+(?: [A-Za-z]+){0,3})\s+([A-Za-z]+)\.?$/.exec(String(t||'').trim());
  if(!m)return null;
  const s=m[2].toLowerCase(), abbr=SUFFIX[s]?s:FULL[s];
  if(!abbr)return null;
  const words=m[1].split(' ');
  return {words,abbr,key:words.join('').toLowerCase()+' '+SUFFIX[abbr].toLowerCase()};
}
const nameKey=n=>{
  const w=String(n||'').replace(/\./g,'').trim().split(/\s+/), s=(w.pop()||'').toLowerCase();
  return w.join('').toLowerCase()+' '+(SUFFIX[s]||SUFFIX[FULL[s]]||s).toLowerCase();
};
function toStreet(p,ways){
  let best=Infinity;
  for(const g of ways)for(let i=0;i<g.length;i++){
    const a=g[i], b=g[i+1]||a;
    const ax=(a.lon-p.lon)*geo.kx, ay=(a.lat-p.lat)*geo.kz, dx=(b.lon-a.lon)*geo.kx, dy=(b.lat-a.lat)*geo.kz;
    const n=dx*dx+dy*dy, t=n?Math.min(1,Math.max(0,-(ax*dx+ay*dy)/n)):0;
    best=Math.min(best,Math.hypot(ax+t*dx,ay+t*dy));
  }
  return best;
}
async function census(listings,send){
  const csv=listings.map((h,i)=>[i,h.t,h.town,'PA',h.zip].map(v=>'"'+String(v??'').replace(/"/g,'')+'"').join(',')).join('\n');
  const body=new FormData();
  body.append('addressFile',new Blob([csv],{type:'text/csv'}),'addresses.csv');
  body.append('benchmark','Public_AR_Current');
  const res=await send(CENSUS,{method:'POST',body,headers:{'User-Agent':UA},redirect:'error',signal:AbortSignal.timeout(120000)});
  if(!res.ok)throw Error('Geocoder '+res.status);
  const found=new Map();
  for(const line of (await res.text()).split('\n')){
    const f=[...line.matchAll(/"([^"]*)"/g)].map(m=>m[1]);
    if(f[2]!=='Match'||f[3]!=='Exact')continue;
    const i=Number(f[0]), [lon,lat]=(f[5]||'').split(',').map(Number), h=listings[i];
    if(!h||!Number.isFinite(lat)||!Number.isFinite(lon)||lat<41||lat>41.9||lon<-75.8||lon>-74.7)continue;
    if(!new RegExp(', PA, '+h.zip+'$').test(f[4]||''))continue;
    found.set(i,{lat,lon});
  }
  if(found.size<listings.length/4)throw Error('Geocoder matched too few');
  return found;
}
async function streets(list,send){
  const parts=[...new Map(list.map(s=>[s.key,s])).values()].map(s=>
    'way["highway"]["name"~"^'+s.words.join(' ?')+' ('+SUFFIX[s.abbr]+'|'+s.abbr+')\\\\.?$",i]('+BOX+');').join('');
  const q='[out:json][timeout:50];('+parts+');out tags geom;';
  let last;
  for(const url of OVERPASS)try{
    const res=await send(url,{method:'POST',body:new URLSearchParams({data:q}),headers:{'User-Agent':UA},
      redirect:'error',signal:AbortSignal.timeout(70000)});
    if(!res.ok)throw Error('Street lookup '+res.status);
    const by=new Map();
    for(const e of (await res.json()).elements){
      if(!Array.isArray(e.geometry)||!e.geometry.length)continue;
      const k=nameKey(e.tags?.name);
      by.set(k,[...(by.get(k)||[]),e.geometry]);
    }
    return by;
  }catch(e){last=e;}
  throw last;
}
export async function checkPositions(listings,send=fetch,log=console.log){
  try{
    const found=await census(listings,send), moved=[];
    for(const [i,p] of found){
      const h=listings[i], s=street(h.t);
      if(s&&metres(h,p)>MILE)moved.push({i,p,s});
    }
    if(!moved.length)return listings;
    if(moved.length>Math.max(10,listings.length/10))throw Error('Too many pins disagree ('+moved.length+')');
    const by=await streets(moved.map(m=>m.s),send), fix=new Map();
    for(const {i,p,s} of moved){
      const ways=by.get(s.key)||[];
      if(ways.length&&toStreet(listings[i],ways)>MILE&&toStreet(p,ways)<MILE/4)fix.set(i,p);
    }
    const out=listings.flatMap((h,i)=>{
      const p=fix.get(i);
      if(!p)return [h];
      const d=miles(p.lat,p.lon);
      log('Position check:',h.mls||h.id,d>5?'is beyond five miles, left out':'pin moved');
      return d>5?[]:[{...h,lat:+p.lat.toFixed(6),lon:+p.lon.toFixed(6),mi:Math.ceil(d*10000)/10000}];
    });
    if(!out.length)throw Error('Nothing left');
    return out;
  }catch(e){
    log('Position check skipped:',e.message);
    return listings;
  }
}
