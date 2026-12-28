import {miles,listing,collect,checkBudget} from './sales-core.js';
import assert from 'node:assert/strict';
import geo from './shore.json' with {type:'json'};
const [x,y]=geo.rings[0].reduce((a,b)=>a[0]>b[0]?a:b);
const row=(i,d=0)=>({id:String(i),latitude:geo.lat0-y/geo.kz,longitude:geo.lon0+(x+d*1609.344)/geo.kx,
  formattedAddress:'Sample '+i+', PA',status:'Active',propertyType:'Land',listingAgent:{name:'Test',email:'hidden'}});
assert(miles(row(0).latitude,row(0).longitude)<.001);
assert.equal(listing(row(1,5.01)),null);
assert.equal(listing(row(1,4.99)).type,'Land');
assert.throws(()=>listing({...row(1),latitude:null}));
const data=(n=501)=>async url=>{
  const p=new URL(url).searchParams;
  assert.equal(p.get('status'),'Active');
  const offset=Number(p.get('offset'));
  return Response.json(Array.from({length:Math.min(n-offset,500)},(_,i)=>row(i+offset)),{headers:{'X-Total-Count':String(n)}});
};
const day=86400000, now=Date.now();
let history=[];
const reserve=async page=>{history=checkBudget(history,now,page);};
const results=await collect('test',reserve,data());
assert.equal(results.length,501);
assert(!JSON.stringify(results).includes('hidden'));
await assert.rejects(collect('test',reserve,data()));
assert.equal(history.length,2);
await assert.rejects(collect('test',async()=>{},async()=>new Response('',{status:500})));
assert.throws(()=>checkBudget(Array(39).fill(now),now+day,0));
assert.equal(checkBudget(Array(39).fill(now),now+33*day,0).length,1);
console.log('PASS shoreline, fields, pagination, duplicate trigger, failed API call, cap, renewal');

// Position check: a pin moves only when the Census match is exact and the feed's point has no street of that name nearby.
const {checkPositions,street}=await import('./positions.js');
assert.deepEqual(street('145 Maple Ridge Dr'),{words:['Maple','Ridge'],abbr:'dr',key:'mapleridge drive'});
assert.equal(street('Lot 4 Route 507'),null);
const home=(i,t,lat,lon)=>({id:'h'+i,mls:'M'+i,t,town:'Hawley',zip:'18428',lat,lon,mi:miles(lat,lon)});
const feed=[home(0,'22 Highland Ln',41.508446,-75.184389),home(1,'7 Pine Ln',41.424931,-75.353464),
  home(2,'145 Maple Ridge Dr',41.429893,-75.227829),home(3,'9 Shore Rd',41.43,-75.23),home(4,'Lot 4 Route 507',41.43,-75.23)];
const censusRows=[[0,'Exact','22 HIGHLAND LN, HAWLEY, PA, 18428','-75.310802,41.457189'],
  [1,'Exact','7 PINE LN, HAWLEY, PA, 18428','-75.492465,41.422459'],
  [2,'Exact','145 MAPLE RIDGE DR, HAWLEY, PA, 18428','-75.066538,41.318217'],
  [3,'Non_Exact','9 SHORE DR, HAWLEY, PA, 18428','-75.4,41.3']]
  .map(([i,kind,a,p])=>`"${i}","in","Match","${kind}","${a}","${p}","1","L"`).join('\n')+'\n"4","in","No_Match"\n';
const way=(name,lat,lon)=>({tags:{name},geometry:[{lat,lon},{lat:lat+.001,lon:lon+.001}]});
const osm={elements:[way('Highland Lane',41.4572,-75.3108),way('Pine Lane',41.4249,-75.3535),way('Pine Lane',41.4225,-75.4925),
  way('Maple Ridge Drive',41.3182,-75.0665)]};
const services=(streetsOk=true)=>async url=>url.includes('census')?new Response(censusRows):
  streetsOk?Response.json(osm):new Response('',{status:504});
const quiet=()=>{};
const checked=await checkPositions(feed,services(),quiet);
assert.deepEqual(checked.map(h=>h.id),['h0','h1','h3','h4']);          // Maple Ridge is beyond five miles
assert.equal(checked[0].lat,41.457189);                                 // Highland Ln moved to the only street of that name
assert(Math.abs(checked[0].mi-miles(41.457189,-75.310802))<.001);
assert.deepEqual(checked.slice(1),[feed[1],feed[3],feed[4]]);           // a street in two places, a loose match and no match stay put
assert.deepEqual(await checkPositions(feed,services(false),quiet),feed);                       // street lookup down
assert.deepEqual(await checkPositions(feed,async()=>new Response('',{status:500}),quiet),feed); // geocoder down
console.log('PASS position check');
