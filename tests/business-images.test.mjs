import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const read=path=>readFile(new URL('../'+path,import.meta.url),'utf8');
const json=async path=>JSON.parse(await read(path+'.json'));
const slugs=await json('docs/place/index');
const photos=await json('docs/photos');

test('reviewed business logos agree across listing pages, map panels and search markup',async()=>{
 const {logos}=await json('data/business_logos');
 const pins=await json('docs/business-logos');
 assert.deepEqual(Object.keys(pins).sort(),Object.keys(logos).sort());
 for(const [id,{src,page,dark}] of Object.entries(logos)){
   assert.ok(slugs[id],id);
   assert.equal(new URL(src).protocol,'https:');
   assert.equal(new URL(page).protocol,'https:');
   assert.notEqual(photos[id]?.[0],src);
   assert.deepEqual(pins[id],[src,page,!!dark]);
   const html=await read('docs/place/'+slugs[id]+'.html');
   const brand=html.match(/<a class="brand".*?<\/a>/)?.[0].replaceAll('&amp;','&');
   assert.ok(brand?.includes('href="'+page+'"') && brand.includes('src="'+src+'"'),id);
   assert.ok(brand.includes('onerror="this.remove()"') && brand.includes('referrerpolicy="no-referrer"'));
   assert.ok(html.includes('"logo": "'+src+'"'),id);
 }
 assert.ok((await json('docs/offline-manifest')).files.includes('business-logos.json'));
});

test('all current shopping picks and day plan stops have credited pictures',async()=>{
 const {plans,shopping}=await json('docs/plans');
 for(const {poi} of [...shopping,...plans.flatMap(p=>p.stops)]){
   const [src,source,credit]=photos[poi]??[];
   assert.ok(src && source && credit,poi);
   assert.ok(slugs[poi],poi);
 }
 const visitor=await read('docs/visit/index.html');
 const published=JSON.parse(visitor.match(/<script type="application\/json" id="vd">(.*?)<\/script>/)[1]);
 for(const plan of published.plans){
   const stops=plans.find(p=>p.id===plan.id).stops;
   assert.equal(stops.length,plan.stops.length);
   plan.stops.forEach(({image,source,credit},i)=>{
     const s=stops[i];
     assert.deepEqual([image,source,credit],[s.photo||photos[s.poi][0],...photos[s.poi].slice(1)]);
   });
 }
});

test('aerial previews are tied to reviewed pins and kept out of business photos and schema',async()=>{
 const approved=await json('data/place_areas');
 const {ids,source}=await json('docs/place-areas');
 const offline=new Set((await json('docs/offline-manifest')).files);
 const poi=[...(await json('docs/lake-data')).pois,...(await json('docs/profiles')).places];
 const pins=new Map(poi.map(p=>[p.id,p]));
 const details=(await json('docs/place-details')).places;
 assert.ok(offline.has('place-areas.json'));
 assert.equal(new Set(ids).size,ids.length);
 for(const id of ids){
   const pin={...pins.get(id),...details[id]};
   assert.deepEqual(approved[id],[pin.dlat,pin.dlon],id);
   assert.ok(slugs[id] && !photos[id],id);
   const path='img/place-areas/'+slugs[id]+'.jpg';
   assert.ok(offline.has(path),path);
   const html=await read('docs/place/'+slugs[id]+'.html');
   assert.ok(html.includes('class="portrait area-portrait"><img src="/'+path+'"'),id);
   assert.ok(html.includes('href="'+source+'">Area view · USDA FSA NAIP 2024 via PASDA'),id);
   assert.equal(html.split('/img/place-areas/').length,2,'Unexpected extra image reference for '+id);
 }
 for(const id of Object.keys(approved)){
   if(slugs[id] && !photos[id]) assert.ok(ids.includes(id),'Missing preview, check for moved pin '+id);
 }
});

test('photo invitations identify the correct location, including names with ampersands',async()=>{
 const {contact}=await json('docs/business');
 const areas=new Set((await json('docs/place-areas')).ids);
 const logos=await json('docs/business-logos');
 const offline=new Set((await json('docs/offline-manifest')).files);
 for(const [id,slug] of Object.entries(slugs)){
   const page=await read('docs/place/'+slug+'.html');
   const mark=logos[id]?.[0];
   if(mark?.startsWith('https://wallymap.com/')){
     assert.ok(offline.has(new URL(mark).pathname.slice(1)),id);
   }
   if(!page.includes('class="send-images"')) continue;
   assert.ok(areas.has(id) && !photos[id] && !mark,slug);
   const email=new URL(page.match(/class="send-images".*?href="(mailto:[^"]+)"/)[1].replaceAll('&amp;','&'));
   assert.equal(email.pathname,contact.email);
   const title=page.match(/<h1>(.*?)<\/h1>/)[1].replaceAll('&amp;','&').replaceAll('&#x27;',"'").replaceAll('&quot;','"');
   assert.ok(email.searchParams.get('subject').endsWith(title),slug);
   assert.ok(email.searchParams.get('body').includes('https://wallymap.com/place/'+slug+'.html'),slug);
   assert.ok(email.searchParams.get('body').includes('Permission to display'),slug);
 }
});
