import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {parseHours,openNow} from '../docs/hours.js';
const read=f=>readFile(new URL('../docs/'+f,import.meta.url),'utf8');

test('open now respects local time, overnight hours, exceptions and unknown schedules',t=>{
  t.mock.timers.enable({apis:['Date'],now:Date.parse('2026-12-19T06:15:00Z')});
  const place={facts:[['Hours','Fr 20:00-02:00; Sa off']]};
  assert.equal(openNow(place).open,true);
  assert.equal(openNow({...place,closures:[{from:'2026-12-19',until:'2026-12-20',text:'Closed'}]}).open,false);
  assert.equal(openNow({...place,checked:'2026-01-01'}),null);
  assert.equal(openNow({}),null);
  assert.equal(parseHours('winter by appointment'),null);
  assert.equal(parseHours('Mo 12:99-14:00'),null);
  assert.equal(openNow({facts:[['Hours','24/7']]}).open,true);
});

test('opening status shortens a shift for special closures in lake time', t => {
  t.mock.timers.enable({apis:['Date'],now:Date.parse('2026-12-24T16:45:00Z')});
  const holiday = {from:'2026-12-24T12:00:00-05:00',until:'2026-12-27T00:00:00-05:00',text:'Closed for Christmas'};
  const place = {facts:[['Hours','Mo-Su 09:30-17:00']],closures:[holiday]};
  assert.equal(openNow(place).text,'Open now · until 12 pm');
  assert.equal(openNow({...place,facts:[['Hours','24/7']]}).text,'Open now · until 12 pm');
  assert.equal(openNow({...place,facts:[['Hours','Th 13:00-17:00']]}).text,'Closed now');
  t.mock.timers.setTime(Date.parse('2026-12-24T17:00:00Z'));
  assert.deepEqual(openNow(place),{open:false,text:holiday.text});
  t.mock.timers.setTime(Date.parse('2026-12-27T16:00:00Z'));
  assert.equal(openNow(place).text,'Open now · until 5 pm');
  const overnight = {facts:[['Hours','Su 20:00-02:00']],closures:[{from:'2026-12-28T06:30:00Z',until:'2026-12-28T08:00:00Z',text:'Closed'}]};
  for (const instant of ['2026-12-28T04:30:00Z','2026-12-28T05:15:00Z']) {
    t.mock.timers.setTime(Date.parse(instant));
    assert.equal(openNow(overnight).text,'Open now · until 1:30 am');
  }
});

test('each profile has a unique canonical URL, map, breadcrumb, badge, embed and sitemap entry',async()=>{
  const {slugs,places}=JSON.parse(await read('profiles.json'));
  const sitemap=await read('sitemap.xml');
  assert.deepEqual(slugs,JSON.parse(await read('place/index.json')));
  assert.equal(new Set(Object.values(slugs)).size,Object.keys(slugs).length);
  const titles=new Set();
  for(const [id,key] of Object.entries(slugs)){
    const url='https://wallymap.com/place/'+key+'.html';
    const page=await read('place/'+key+'.html');
    const [entry,trail]=JSON.parse(page.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1]);
    const title=page.match(/<title>([^<]+)<\/title>/)[1];
    assert.doesNotMatch(title,/\d+\.\d{4}, -\d+\.\d{4}/,key);
    assert.ok(!titles.has(title),title);
    titles.add(title);
    assert.equal(entry.url,url);
    assert.equal(trail.itemListElement.at(-1).item,url);
    assert.ok(Number.isFinite(entry.geo.latitude)&&Number.isFinite(entry.geo.longitude),key);
    if(entry.address)assert.equal(entry.address['@type'],'PostalAddress');
    if(entry.sameAs)assert.match(entry.sameAs,/^https?:\/\//);
    assert.ok(page.includes('rel="canonical" href="'+url+'"')&&sitemap.includes('<loc>'+url+'</loc>'),key);
    assert.ok(page.includes('?embed&amp;amp;p='+id)&&page.includes('href="/?p='+id+'"'),key);
    assert.match(await read('badges/'+key+'.svg'),/<title>Find /);
  }
  for(const place of places){
    assert.ok(slugs[place.id]&&place.sources.length&&dictAddress(place));
  }
  function dictAddress(place){return Object.fromEntries(place.facts).Address;}
});

test('venue links resolve and replaced pages point to canonical listings',async()=>{
  const {pageAliases}=JSON.parse(await read('place-details.json'));
  const index=JSON.parse(await read('place/index.json')), sitemap=await read('sitemap.xml');
  for(const [old,id] of Object.entries(pageAliases)){
    assert.ok(!sitemap.includes('/place/'+old+'.html'));
    assert.ok((await read('place/'+old+'.html')).includes('url=/place/'+index[id]+'.html'));
  }
  for(const [,path] of sitemap.matchAll(/<loc>https:\/\/wallymap.com\/(event\/[^<]+)<\/loc>/g)){
    const page=await read(path);
    for(const [,slug] of page.matchAll(/class="venue">[^<]*<a href="\/place\/([^"]+).html"/g)){
      assert.ok(Object.values(index).includes(slug),slug);
    }
  }
});

test('all shared and saved pin links resolve to a single active location',async()=>{
  const {applyPlaceDetails,cleanTrip,parseTrip}=await import('../docs/discovery.js');
  const data=JSON.parse(await read('lake-data.json'));
  const details=JSON.parse(await read('place-details.json'));
  const {slugs,places}=JSON.parse(await read('profiles.json'));
  const pins=new Map(data.pois.map(p=>[p.id,p]));
  for(const p of places)pins.set(p.id,p);
  data.pois=[...pins.values()];
  const redirects=applyPlaceDetails(data,details);
  const current=new Map(data.pois.map(p=>[p.id,p]));
  const ids=new Set(current.keys());
  // A saved dock view must open the active marina and use its reviewed website.
  const {parks}=JSON.parse(await read('parks.json'));
  for(const view of parks.filter(v=>v.water && v.aerial)){
    const marina=current.get(view.poi);
    assert.ok(marina,view.id);
    assert.equal(view.url,marina.url||'',view.id);
  }
  for(const [old,target] of Object.entries(redirects)){
    assert.ok(!ids.has(old)&&ids.has(target),old);
    const trip={title:'Lake weekend',stops:[old,target]};
    assert.deepEqual(cleanTrip(trip,ids,redirects).stops,[target]);
    assert.deepEqual(parseTrip(JSON.stringify(trip),ids,redirects).stops,[target]);
  }
  for(const [id,slug] of Object.entries(slugs)){
    const p=current.get(id);
    assert.ok(p,slug);
    const page=await read('place/'+slug+'.html');
    const [entity]=JSON.parse(page.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1]);
    assert.equal(entity.name,p.name);
    assert.equal(entity.geo.latitude,p.dlat);
    assert.equal(entity.geo.longitude,p.dlon);
    assert.ok(Math.abs(p.x-(p.dlon-data.meta.lon0)*data.meta.kx)<1,slug);
    assert.ok(Math.abs(p.z+(p.dlat-data.meta.lat0)*data.meta.kz)<1,slug);
  }
});

test('retired businesses do not appear in search, map, or sitemap',async()=>{
  const {applyPlaceDetails}=await import('../docs/discovery.js');
  const data=JSON.parse(await read('lake-data.json')), details=JSON.parse(await read('place-details.json'));
  applyPlaceDetails(data,details);
  const search=await read('search.json'),sitemap=await read('sitemap.xml');
  const tracked=await read('sitemap-businesses-2026-12-16.xml');
  const slugs=JSON.parse(await read('place/index.json'));
  for(const [loc] of tracked.matchAll(/<loc>[^<]+<\/loc>/g)) assert.ok(sitemap.includes(loc),loc);
  for(const [id,old] of Object.entries(details.retired)){
    if(!old.keepPin){
      assert.ok(!data.pois.some(p=>p.id===id));
      assert.ok(!search.includes(id));
    }
    if(old.slug){
      const path='place/'+old.slug+'.html';
      assert.ok(!sitemap.includes('/'+path)&&!search.includes('/'+path),path);
      const page=await read(path);
      assert.ok(page.includes('content="noindex"'),path);
      if(old.currentAtAddress){
        const current=slugs[old.currentAtAddress];
        assert.ok(current && page.includes('href="/place/'+current+'.html"'),path);
      }
    }
  }
});
