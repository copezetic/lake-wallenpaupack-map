import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {applyPlaceDetails} from '../docs/discovery.js';
const read=path=>readFile(new URL('../docs/'+path,import.meta.url),'utf8');
const json=async name=>JSON.parse(await read(name+'.json'));
const trailPath='guide/antique-shops-near-lake-wallenpaupack.html';
const shoppingPath='guide/things-to-do.html';
const plans=await json('plans');
const trail=plans.plans.find(p=>p.id==='antiques');
const shopping=[...trail.stops,...plans.shopping];
test('shopping and antique trail appear in Things to do on the map, in the guides and in search',async()=>{
 const menu=(await json('nav')).menu.find(m=>m.k==='do'),search=await json('search');
 const page=await read(shoppingPath), visit=await read('visit/index.html');
 for(const [name,href] of [['Shopping','/'+shoppingPath+'#shopping'],['Antique trail','/'+trailPath]]){
   assert.ok(menu.items.some(([t,h])=>t===name&&h===href));
   assert.ok(search.some(([t,,h])=>t===name&&h===href));
   for(const html of [page,visit,await read('place/hawley-antique-exchange.html')])assert.ok(html.includes('href="'+href+'">'+name+'</a>'));
   assert.ok(visit.split('id="do"')[1].split('</section>')[0].includes('href="'+href+'"'));
 }
 const group=page.split('class="fs" data-g="shopping"')[1].split('</section>')[0];
 const places=await json('lake-data'), details=await json('place-details');
 applyPlaceDetails(places,details);
 assert.equal(new Set(shopping.map(s=>s.poi)).size,10);
 for(const {poi} of shopping){
   assert.ok(places.pois.some(p=>p.id===poi));
   assert.ok(details.places[poi].sources.length);
   assert.ok(group.includes('id="f-'+poi+'"'));
   assert.equal(page.split('id="f-'+poi+'"').length,2);
 }
 assert.ok(group.includes('href="/?shopping"'));
});
test('the numbered antique trail, day plan and driving directions use the same five stops',async()=>{
 const html=await read(trailPath),slugs=await json('place/index');
 const links=[...html.matchAll(/class="find-stop" data-stop="(\d+)".*?href="\/\?p=([^"]+)"/g)];
 const pins=[...html.matchAll(/<li data-x="[^"]+" data-z="[^"]+">.*?href="\/\?p=([^"]+)"/g)];
 assert.equal(links.length,5);
 assert.deepEqual(links.map(m=>m[2]),trail.stops.map(s=>s.poi));
 assert.deepEqual(pins.map(m=>m[1]),trail.stops.map(s=>s.poi));
 const params=new URL(html.match(/href="(https:\/\/www.google.com\/maps\/dir\/[^"]+)"/)[1].replaceAll('&amp;','&')).searchParams;
 const addresses=[params.get('origin'),...params.get('waypoints').split('|'),params.get('destination')];
 assert.equal(addresses.length,5);
 for(const [i,s] of trail.stops.entries()){
   assert.equal(+links[i][1],i);
   const path='place/'+slugs[s.poi]+'.html';
   assert.ok(html.includes('href="/'+path+'"'));
   assert.ok((await read(path)).includes(addresses[i].slice(0,-4)),path);
 }
 assert.ok(html.includes('href="/?plan=antiques"'));
 assert.ok(html.includes('paroute6.com/artisan-trail/itineraries/pocono-mountains/'));
 const {files}=await json('offline-manifest');
 for(const asset of ['shopping.js','shopping-map.svg','shopping.css','plans.json']) assert.ok(files.includes(asset));
});

test('the local Route 6 Artisan Trail has six illustrated map stops and five driving destinations',async()=>{
 const path='guide/route-6-artisan-trail.html';
 const html=await read(path),slugs=await json('place/index');
 const ids=plans.plans.find(p=>p.id==='artisan').stops.map(s=>s.poi);
 assert.equal(new Set(ids).size,6);
 assert.deepEqual([...html.matchAll(/class="find-stop" data-stop="\d+".*?href="\/\?p=([^"]+)"/g)].map(m=>m[1]),ids);
 assert.deepEqual([...html.matchAll(/<li data-x="[^"]+" data-z="[^"]+">.*?href="\/\?p=([^"]+)"/g)].map(m=>m[1]),ids);
 assert.equal((html.match(/class="store-photo"><img [^>]*alt="[^"]+"[^>]*><a href="https:[^>]*>Photo · /g)||[]).length,6);
 for(const id of ids) assert.ok(html.includes('href="/place/'+slugs[id]+'.html"'),id);
 const params=new URL(html.match(/href="(https:\/\/www.google.com\/maps\/dir\/[^"]+)"/)[1].replaceAll('&amp;','&')).searchParams;
 const drive=[params.get('origin'),...params.get('waypoints').split('|'),params.get('destination')];
 assert.equal(drive.length,5);
 assert.equal(drive.filter(a=>a.includes('Silk Mill')).length,1);
 assert.match(drive[2],/55 Suydam Drive/);
 assert.match(drive[4],/959 Main Street/);
 assert.ok(html.includes('href="/?plan=artisan"'));
 for(const file of [shoppingPath,trailPath,'visit/index.html','nav.json','search.json','sitemap.xml','offline-manifest.json']){
   assert.ok((await read(file)).includes(path),file);
 }
});
