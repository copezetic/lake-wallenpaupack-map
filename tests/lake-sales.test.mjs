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
    const zip=m.id.match(/-PA-(\d{5})$/)?.[1];
    const result=saleMedia({mls,id:m.id,zip},entries);
    if(m.brokerPage){
      assert.equal(m.brokerPage.mls,mls);
      assert.equal(m.brokerPage.zip,zip);
      const destination=m.brokerPage.detailsOnly?result.brokerDetails:result.gallery;
      if(m.brokerPage.detailsOnly)assert(!result.gallery);
      assert.equal(new URL(destination).pathname,m.brokerPage.path);
      assert.equal(new URL(destination).protocol,'https:');
    }
    assert(result.gallery || result.brokerDetails || result.photos.length>0 || result.tour);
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
  assert.equal(brokerPhoto({...h,firm:'Iron Valley RE Elevate Pocono LLC'},index(photo)),null);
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

import {saleParams, fullAddress, listingContact} from '../docs/lake-sales.js';
test('the guide and map share only active listing filters, with encoded search text',()=>{
  const values={kind:'homes',community:'the-hideout',range:'5',order:'photos',beds:'3',q:'  Mill & 6 #2 ',utm_campaign:'ignore',sale:'one'};
  assert.equal(saleParams(values),'kind=homes&beds=3&q=Mill+%26+6+%232&community=the-hideout');
  assert.equal(saleParams({order:'photos',range:5,q:' '}),'');
});
test('route, unit and lot titles keep the original listing and photo IDs',()=>{
  const h={...a,id:'original',t:'930 Route',town:'Greentown',zip:'18426',addr:'930 Route, 390 Unit 19C201, Greentown, PA 18426'};
  assert.equal(fullAddress(h).t,'930 Route 390, Unit 19C201');
  assert.equal(fullAddress(h).id,'original');
  assert.equal(h.t,'930 Route');
  assert.equal(fullAddress({...h,t:'Oak Dr',addr:'Oak Dr, Lot 15, Greentown, PA 18426'}).t,'Oak Dr, Lot 15');
  assert.equal(fullAddress({...h,town:'Select One',addr:'930 Route, 390, Select One, PA 18426'}).addr,'930 Route 390, PA 18426');
  assert.equal(fullAddress({...h,addr:'A different street, Greentown, PA 18426'}).t,'930 Route');
  assert.equal(fullAddress(b),b);
});
test('MLS punctuation, agent names and community searches work without ZIP false positives',()=>{
  const item={...a,mls:'PW-18436',by:'Terry Test',area:{name:'The Hideout'}};
  for(const q of ['pw18436','Terry','The Hideout','18428'])assert.deepEqual(filtered([item],{q}),[item]);
  assert.deepEqual(filtered([item],{q:'18436'}),[]);
  assert.deepEqual(filtered([item],{media:'cover'}),[]);
  assert.deepEqual(filtered([{...item,photos:[{}]},item],{media:'cover'}).length,1);
});
test('the incorrect Summit Woods and Route 390 locations are scoped to exact feed records',()=>{
  const summit={mls:'26-6340',id:'58-Summit-Woods-Rd,-Roaring-Brook-Township,-PA-18444',lat:41.386081,lon:-75.271539};
  const cabin={mls:'PM-145947',id:'914-Pennsylvania,---390,-Greentown,-PA-18426',lat:41.336116,lon:-75.247429};
  assert.deepEqual(lakeInventory([summit,cabin]),[{...cabin,lat:41.328432,lon:-75.205033,mi:3.8237,estimatedPin:true}]);
  for(const change of [{mls:'new'},{id:'other'},{lat:41.42}]){
    const input=[{...summit,...change},{...cabin,...change}];
    assert.deepEqual(lakeInventory(input),input);
  }
});
test('a listing phone link requires one matching name, firm and valid phone number',()=>{
  const h={by:'Terry Test',firm:'Iron Valley R E Innovate'};
  const r={k:'agent',n:'Terry Test',f:'Iron Valley Real Estate Innovate',ph:'+15705550121'};
  assert.equal(listingContact(h,[r]),r);
  for(const v of [[r,r],[{...r,ph:'123'}],[{...r,k:'office'}],[{...r,f:'Iron Valley Other'}],[{...r,n:'Terry T.'}],[]])
    assert.equal(listingContact(h,v),null);
});

test('broker galleries are scoped to the confirmed MLS, property ID and ZIP',()=>{
  const h={mls:'PM-100234',id:'lot',zip:'18428'};
  const link={mls:h.mls,zip:h.zip,path:'/pa/hawley-pike-county/test-road/pid_12345678/'};
  const check=(brokerPage,home=h)=>saleMedia(home,{[h.mls]:{id:h.id,brokerPage}}).gallery;
  assert.equal(check(link),'https://www.coldwellbankerhomes.com'+link.path);
  for(const patch of [{mls:'PM-100235'},{zip:'18436'},{path:'//other.example'},{path:link.path+'?next=bad'}])
    assert.equal(check({...link,...patch}),'');
  assert(!check(link,{...h,id:'other'}));
  assert(!check(link,{...h,zip:'18436'}));
  const gallery='https://www.poconoshousehunting.com/property-search/detail/334/PM-100234/lot-hawley-pa-18428/';
  const lookup=url=>saleMedia(h,{[h.mls]:{id:h.id,gallery:url}}).gallery;
  assert.equal(lookup(gallery),gallery);
  assert.equal(lookup(gallery.replace('100234','100235')),'');
  assert.equal(lookup(gallery.replace('18428','18426')),'');
});

test('Lords Valley photos require a credited source, one matching agent, MLS and property address',()=>{
  const credit='Iron Valley Real Estate Innovate';
  const h={id:'19-Polaris-Way,-Lake-Ariel,-PA-18436',addr:'19 Polaris Way, Lake Ariel, PA 18436',
    mls:'PW-261442',zip:'18436',by:'Michele Talbot',firm:'Iron Valley RE Elevate Pocono LLC'};
  const agent={n:h.by,k:'agent',f:credit,t:'Lords Valley',ph:'+15705550101'};
  const photo={src:'https://cdn.listingphotos.sierrastatic.com/large/v1792457607/509/509_PW261442_01.jpg',
    page:'https://www.geldermangroup.com/property-search/detail/509/PW261442/19-polaris-way-lake-ariel-pa-18436/'};
  const index={updated:new Date().toISOString(),credit,photos:{[h.mls]:photo}};
  const match=brokerPhoto(h,index,[agent]);
  assert.equal(match.href,photo.page);
  assert.equal(match.credit,'Photo: Michele Talbot · '+credit);
  for(const changes of [{by:'Other Agent'},{firm:'Iron Valley Tri-State'},{zip:'18431'},{id:42},{id:h.id.replace('19','21')}]){
    assert.equal(brokerPhoto({...h,...changes},index,[agent]),null);
  }
  for(const directory of [null,[],[agent,agent],[{...agent,f:'Other office'}],[{...agent,t:'Hawley'}],[{...agent,ph:''}]]){
    assert.equal(brokerPhoto(h,index,directory),null);
  }
  for(const changes of [{credit:'Iron Valley'},{updated:null},{updated:new Date(Date.now()+86400000).toISOString()},
    {photos:{[h.mls]:{...photo,page:photo.page.replace('261442','261443')}}}]){
    assert.equal(brokerPhoto(h,{...index,...changes},[agent]),null);
  }
});

import {photoRequest} from '../docs/lake-sales.js';
test('agent photo requests identify one property and leave permission unchecked',()=>{
  const addr='1 Hill & Dale #2, Hawley, PA 18428';
  const url=new URL(photoRequest({addr,mls:'PW-123456'}));
  assert.equal(url.protocol,'mailto:');
  assert.equal(url.pathname,'info@wallymap.com');
  for(const key of ['subject','body']){
    assert.ok(url.searchParams.get(key).includes(addr));
    assert.match(url.searchParams.get(key),/PW-123456/);
  }
  assert.match(url.searchParams.get('body'),/\[ \] I have the right.*while it is active/);
});

import {chantPhoto} from '../docs/lake-sales.js';
test('a Chant lead photo needs a matching Chant office, the firm page, the matching MLS number and a fresh file',()=>{
  const src='https://img-v2.gtsstatic.net/reno/imagereader.aspx?imageurl=https%3A%2F%2Fcdn-gabe.mlsgrid.com%2Fimages%2FPWB20250108175608030203000000%2F2a9fd20c-8b86-4cf2-b214-c4652a5e417b.jpeg&w=800&idlistings=581-l-585-pw-250033';
  const photo={src,page:'https://www.chantre.com/sales/detail/581-l-585-pw-250033/101-rainbow-trout-terrace-rhinheimer-development-greentown-pa-18426'};
  const index=(p=photo)=>({updated:new Date().toISOString(),credit:'Davis R. Chant Realtors',photos:{'PW-250033':p}});
  const h={mls:'PW-250033',firm:'Chant Hawley',by:'Agent Name',addr:'101 Rainbow Trout Ter, Greentown, PA 18426'};
  const lead=chantPhoto(h,index());
  assert.equal(lead.href,photo.page);
  assert.equal(lead.credit,'Photo: Agent Name · Davis R. Chant Realtors');
  for(const changes of [{firm:'Davis R Chant Realtors Honesdale'},{firm:'Iron Valley R E Innovate'},{mls:'PW-250034'},{by:''},{by:'  '},{firm:'Chant Hawley Partners'}])
    assert.equal(chantPhoto({...h,...changes},index()),null);
  for(const p of [{...photo,src:'https://elsewhere.example/a.jpg'},{...photo,src:src.replace('250033','250034')},
    {...photo,page:'https://www.chantre.com/sales/detail/581-l-585-pw-250034/x'},{...photo,page:photo.page+'"><script>'},{...photo,page:photo.page+'/../../other'}])
    assert.equal(chantPhoto(h,index(p)),null);
  assert.equal(chantPhoto(h,{...index(),updated:new Date(Date.now()-11*86400000).toISOString()}),null);
  assert.equal(chantPhoto(h,{...index(),credit:'Someone else'}),null);
  assert.equal(chantPhoto(h,null),null);
});
const chantFirms={'584':'Davis R Chant Realtors Milford','585':'Chant Hawley','588':'Davis R Chant Realtors Honesdale'};
test('Chant office and MLS must agree across the feed, photo and detail link, including older listings',()=>{
  for(const [office,firm] of Object.entries(chantFirms)){
    for(const mls of ['22-290','22-3153','PW-263598']){
      const id='581-l-'+office+'-'+mls.toLowerCase();
      const h={mls,firm,by:'Agent',addr:'Lake Ariel'};
      const p={src:'https://img-v2.gtsstatic.net/reno/imagereader.aspx?imageurl=https%3A%2F%2Fcdn-gabe.mlsgrid.com%2Fimages%2FPWB20261014132458460830000000%2Fe38a8f13-e9fb-4c7c-98f3-598f7d5f3786.jpeg&w=800&idlistings='+id,
        page:'https://www.chantre.com/sales/detail/'+id+'/lake-ariel'};
      const index={credit:'Davis R. Chant Realtors',updated:new Date().toISOString(),photos:{[mls]:p}};
      assert.equal(chantPhoto(h,index).href,p.page);
      for(const other of Object.values(chantFirms).filter(f=>f!==firm))
        assert.equal(chantPhoto({...h,firm:other},index),null);
      p.src=p.src.replace(id,'581-l-999-'+mls.toLowerCase());
      assert.equal(chantPhoto(h,index),null);
    }
  }
});
test('the published Chant photo file passes the same checks the page applies',()=>{
  const index=JSON.parse(readFileSync(new URL('../docs/sale-photos-chant.json',import.meta.url)));
  assert.equal(index.credit,'Davis R. Chant Realtors');
  assert(!Number.isNaN(Date.parse(index.updated)));
  for(const [mls,p] of Object.entries(index.photos)){
    assert.deepEqual(Object.keys(p).sort(),['page','src']);
    const firm=chantFirms[p.page.match(/581-l-([0-9]+)-/)?.[1]];
    assert(chantPhoto({mls,firm,by:'x',addr:'x'},{...index,updated:new Date().toISOString()}),mls);
  }
});
