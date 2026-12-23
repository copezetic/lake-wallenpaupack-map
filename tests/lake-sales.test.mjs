import test from 'node:test';
import assert from 'node:assert/strict';
import {filtered,lakeInventory} from '../docs/lake-sales.js';
const a={addr:'1 Main St, Testville',town:'Testville',zip:'18428',mls:'AB12',type:'Single Family',beds:3,price:450000,mi:1,listed:'2026-10-01'};
const b={...a,addr:'2 Main St, Testville',mls:'CD34',type:'Land',beds:null,price:45000,mi:2,listed:'2026-11-14'};
const c={...a,addr:'3 Main St, Testville',mls:'EF56',type:'Condo',beds:1,price:300000,mi:4.5,listed:'2026-10-05'};
const rows=[b,c,a];
test("the verified Maple Ridge parcel is outside the five-mile sale area",()=>{
  const misplaced={...b,mls:"PW-260886",id:"145-Maple-Ridge-Dr,-Hawley,-PA-18428",
    lat:41.429893,lon:-75.227829,mi:.0455};
  const relisted={...misplaced,mls:"PW-999999"};
  const other={...misplaced,id:"another-id"};
  for(const feed of [[a,misplaced,b,relisted,other],[a,{...misplaced,mi:.04},b,relisted,other]]){
    assert.deepEqual(lakeInventory(feed),[a,b,relisted,other]);
  }
  assert.equal(misplaced.mi,.0455);
});
test('shoreline limits include their boundary',()=>{
  assert.deepEqual(filtered(rows,{range:'2'}),[a,b]);
  assert.deepEqual(filtered(rows,{range:'1'}),[a]);
});
test('price, beds, property type and search work together',()=>{
  assert.deepEqual(filtered(rows,{min:'450000',max:'450000',beds:'3',kind:'homes',q:'ab12'}),[a]);
  assert.deepEqual(filtered(rows,{kind:'Land'}),[b]);
  assert.deepEqual(filtered(rows,{kind:'homes',q:'18428'}),[a,c]);
  assert.deepEqual(filtered(rows,{beds:'4'}),[]);
  assert.deepEqual(filtered(rows,{q:'2 MAIN'}),[b]);
});
test('sorting never mutates the unfiltered feed',()=>{
  assert.deepEqual(filtered(rows,{order:'new'}),[b,c,a]);
  assert.deepEqual(filtered(rows,{order:'high'}),[a,c,b]);
  assert.deepEqual(filtered(rows,{order:'low'}),[b,c,a]);
  assert.deepEqual(rows,[b,c,a]);
});

import {saleMedia} from '../docs/lake-sales.js';
import {readFileSync} from 'node:fs';
test('only an exact, current MLS and listing ID pair unlocks a photo or tour',()=>{
  const h={...a,id:'p1'};
  const idx={AB12:{id:'p1',tour:'abcdef12345',gallery:'https://www.chantre.com/sales/detail/1/listing',photos:[{src:'/img/sale-photos/house.webp',alt:'Porch',credit:'Agent'}]}};
  const result=saleMedia(h,idx);
  assert.equal(result.photos.length,1);
  assert.equal(result.tour,'abcdef12345');
  assert.deepEqual(saleMedia({...h,id:'p2'},idx),{});
  assert.deepEqual(saleMedia({...h,mls:'ZZ12'},idx),{});
  assert.deepEqual(saleMedia(h,{}),{});
  assert.deepEqual(saleMedia(h,{AB12:{id:'p1',tour:'untrusted',gallery:'javascript:alert(1)',photos:[{src:'https://invalid.com/sample.jpg'}]}}),{gallery:'',tour:'',photos:[]});
});
test('photo and tour filters combine with existing property filters',()=>{
  const images=[{...a,gallery:'link'},b,{...c,gallery:'link',tour:'tour-id'}];
  assert.deepEqual(filtered(images,{media:'gallery'}),[images[0],images[2]]);
  assert.deepEqual(filtered(images,{media:'tour'}),[images[2]]);
  assert.deepEqual(filtered(images,{media:'gallery',beds:'2'}),[images[0]]);
});
test('brokerage gallery destinations match their MLS numbers',()=>{
  const entries=JSON.parse(readFileSync(new URL('../docs/sale-media.json',import.meta.url)));
  for(const [mls,m] of Object.entries(entries)){
    const result=saleMedia({mls,id:m.id},entries);
    assert(result.gallery || result.photos.length>0 || result.tour);
    if(m.gallery)assert(result.gallery.toLowerCase().replaceAll('-','').includes(mls.toLowerCase().replaceAll('-','')));
    if(m.tour)assert.equal(result.tour,m.tour);
  }
});

import {assignCommunities,breakdown} from '../docs/lake-sales.js';
const square=(x,z,w)=>[[x,z],[x+w,z],[x+w,z+w],[x,z+w]];
const shapeData={
  meta:{lon0:0,lat0:0,kx:2,kz:2},
  towns:[{n:'Lake Club',a:[square(0,0,10),square(2,2,2)],src:'census'},
    {n:'Lake Club',a:[square(20,20,5)],src:'census'},
    {n:'Other',a:[square(8,8,5)],src:'streets'},{n:'Only a marker',x:40,z:40}]};
const pin=(x,z,base=a)=>({...base,lon:x/2,lat:-z/2});
test('community filters include detached sections and skip holes, conflicts and markers',()=>{
  const items=[pin(1,1),pin(3,3),pin(9,9),pin(21,21,b),pin(40,40),pin(11,11),{...a}];
  const areas=assignCommunities(items,shapeData);
  assert.deepEqual(areas.map(a=>a.name),['Lake Club','Other']);
  assert.deepEqual(filtered(items,{community:'lake-club'}),[items[0],items[3]]);
  assert.deepEqual(filtered(items,{community:'lake-club',kind:'homes',beds:3}),[items[0]]);
  assert.deepEqual(filtered(items,{community:'unmatched'}),[items[1],items[2],items[4],items[6]]);
  assert.deepEqual(filtered(items,{community:'missing'}),[]);
  assert.deepEqual(breakdown(items,areas).map(r=>[r.homes,r.land]),[[1,1],[1,0],[4,0]]);
  assert.equal(filtered(items,{q:'LAKE CLUB'}).length,2);
});
test('broker-provided locations and walkthroughs stay with the exact listing',()=>{
  const h={...pin(40,40),id:'one'};
  const idx={AB12:{id:'one',areaName:'Blue Lake',gallery:'https://www.chantre.com/sales/detail/1/test',zillowTour:'12345678-abcd-1234-abcd-0123456789ab'}};
  Object.assign(h,saleMedia(h,idx));
  const conflict={...h,...pin(1,1)};
  const areas=assignCommunities([h,conflict],shapeData);
  assert.equal(h.area.slug,'blue-lake');
  assert.equal(conflict.area,null);
  assert.equal(breakdown([h,conflict],areas).find(r=>r.slug==='blue-lake').homes,1);
  assert.deepEqual(filtered([a,h],{media:'tour'}),[h]);
  assert.deepEqual(filtered([a,h],{order:'photos'}),[h,a]);
  assert.deepEqual(saleMedia({...h,id:'different'},idx),{});
});
test('the lightweight guide matches the map and each mapped community links to its own listings',()=>{
  const doc=file=>readFileSync(new URL('../docs/'+file,import.meta.url),'utf8');
  const map=JSON.parse(doc('lake-data.json')), small=JSON.parse(doc('sale-communities.json'));
  assert.deepEqual(small.towns,map.towns.filter(t=>t.a?.length).map(({n,a,src})=>({n,a,src})));
  for(const key of ['lon0','lat0','kx','kz'])assert.equal(small.meta[key],map.meta[key]);
  for(const area of assignCommunities([],small))assert.ok(doc('community/'+area.slug+'.html').includes('homes-for-sale.html?community='+area.slug));
});

import {brokerPhoto} from '../docs/lake-sales.js';
test('a brokerage lead photo needs the permitted office, its own page, the matching MLS number and a fresh file',()=>{
  const photo={src:'https://cdn.listingphotos.sierrastatic.com/large/v1792785674/509/509_PW263702_01.jpg',
    page:'https://www.geldermangroup.com/property-search/detail/509/PW263702/73-lakeshore-dr-lakeville-pa-18438/'};
  const h={addr:'73 Lakeshore Dr, Lakeville, PA 18438',mls:'PW-263702',firm:'Iron Valley R E Innovate',by:'Agent Name'};
  const index=p=>({updated:new Date().toISOString(),photos:{'PW-263702':p}});
  const lead=brokerPhoto(h,index(photo));
  assert.equal(lead.href,photo.page);
  assert.equal(lead.credit,'Photo: Agent Name · Iron Valley Real Estate Innovate');
  assert.equal(brokerPhoto({...h,firm:'Chant Hawley'},index(photo)),null);
  assert.equal(brokerPhoto({...h,mls:'PW-263703'},index(photo)),null);
  assert.equal(brokerPhoto(h,index({...photo,src:'https://elsewhere.example/509_PW263702_01.jpg'})),null);
  assert.equal(brokerPhoto(h,index({...photo,page:'https://www.geldermangroup.com/property-search/detail/509/PW263702/"><script>'})),null);
  assert.equal(brokerPhoto(h,{...index(photo),updated:new Date(Date.now()-11*86400000).toISOString()}),null);
  assert.equal(brokerPhoto(h,null),null);
});
test('the published lead photo file only holds brokerage photo and page links keyed by MLS number',()=>{
  const {updated,photos}=JSON.parse(readFileSync(new URL('../docs/sale-photos.json',import.meta.url)));
  assert(!Number.isNaN(Date.parse(updated)));
  for(const [mls,p] of Object.entries(photos)){
    const code=mls.replace('-','');
    assert.match(p.src,new RegExp('^https://cdn\\.listingphotos\\.sierrastatic\\.com/[a-z]+/v\\d+/509/509_'+code+'_\\d+\\.jpg$'));
    assert(p.page.startsWith('https://www.geldermangroup.com/property-search/detail/509/'+code+'/'));
  }
});
