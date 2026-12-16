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

test('each profile has a unique canonical URL, map, breadcrumb, badge, embed and sitemap entry',async()=>{
  const {slugs,places}=JSON.parse(await read('profiles.json'));
  const sitemap=await read('sitemap.xml');
  assert.deepEqual(slugs,JSON.parse(await read('place/index.json')));
  assert.equal(new Set(Object.values(slugs)).size,Object.keys(slugs).length);
  for(const [id,key] of Object.entries(slugs)){
    const url='https://wallymap.com/place/'+key+'.html';
    const page=await read('place/'+key+'.html');
    const [entry,trail]=JSON.parse(page.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1]);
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
