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
