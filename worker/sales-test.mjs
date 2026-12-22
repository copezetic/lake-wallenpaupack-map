import {miles,listing,collect,checkBudget,leadPhoto,addPhotos} from './sales-core.js';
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
const page=(firm,code='PW263702',img='https://cdn.listingphotos.sierrastatic.com/large/v1/509/509_PW263702_01.jpg')=>
  '<meta property="og:url" content="https://www.geldermangroup.com/property-search/detail/509/'+code+'/73-lakeshore-dr/" /><meta property="og:image" content="'+img+'" /> Listing courtesy of '+firm+' - Hawley';
assert.deepEqual(leadPhoto(page('Iron Valley R E Innovate'),'PW-263702'),{src:'https://cdn.listingphotos.sierrastatic.com/large/v1/509/509_PW263702_01.jpg',
  page:'https://www.geldermangroup.com/property-search/detail/509/PW263702/73-lakeshore-dr/'});
assert.equal(leadPhoto(page('Another Office'),'PW-263702'),null);
assert.equal(leadPhoto(page('Iron Valley R E Innovate'),'PW-111111'),null);
assert.equal(leadPhoto(page('Iron Valley R E Innovate','PW263702','https://elsewhere.example/509_PW263702_01.jpg'),'PW-263702'),null);
assert.equal(leadPhoto(page('Iron Valley R E Innovate'),'22-290'),null);
const homes=[{firm:'Iron Valley R E Innovate',mls:'PW-263702',photo:{src:'stale'}},{firm:'Iron Valley R E Innovate',mls:'PW-200000'},
  {firm:'Iron Valley RE Elevate Pocono LLC',mls:'PW-263333'},{firm:'Chant Hawley',mls:'PW-263702'}];
let asked=0;
assert.equal(await addPhotos(homes,async url=>{asked++;if(url.includes('PW200000'))throw Error('down');return new Response(page(url.includes('PW263333')?'Iron Valley R E Tri-State':'Iron Valley R E Innovate'));},0),1);
assert.equal(asked,3);
assert(homes[0].photo.page&&!homes[1].photo&&!homes[2].photo&&!homes[3].photo);
console.log('PASS shoreline, fields, pagination, duplicate trigger, failed API call, cap, renewal, permitted lead photos');
