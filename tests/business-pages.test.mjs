import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {applyPlaceDetails,markerPosition} from '../docs/discovery.js';

const read=name=>readFile(new URL('../docs/'+name,import.meta.url),'utf8');
const json=async name=>JSON.parse(await read(name+'.json'));

test('active food, lodging, shop and service pins have permanent pages',async()=>{
  const data=await json('lake-data'), details=await json('place-details');
  const {places,slugs}=await json('profiles');
  const pins=new Map(data.pois.map(p=>[p.id,p]));
  for(const p of places)pins.set(p.id,p);
  data.pois=[...pins.values()];
  applyPlaceDetails(data,details);
  const registry=JSON.parse(await readFile(new URL('../data/place_urls.json',import.meta.url)));
  for(const p of data.pois){
    if(['shops','stay','food'].includes(p.cat)||(p.kind==='Marina'&&p.name!=='Marina')||['Golf course','Boat service','Boat dealer'].includes(p.kind)){
      assert.ok(slugs[p.id],p.name);
      assert.equal(slugs[p.id],registry[p.id]);
    }
  }
});

test('directory offices and service firms resolve to searchable static profiles',async()=>{
  const index=await json('service-index');
  const services=(await json('services')).groups.filter(g=>g.t!=='Emergency services').flatMap(g=>g.items);
  const offices=(await json('realtors')).items.filter(r=>r.k==='office');
  const search=new Set((await json('search')).map(r=>r[2]));
  const sitemap=await read('sitemap.xml');
  const trades=await read('guide/utilities-and-services.html'),realty=await read('guide/real-estate.html');
  for(const r of [...services,...offices]){
    const path=index[[r.n,r.a,r.t||''].join('|')];
    assert.ok(search.has(path),r.n);
    assert.ok((r.k==='office'?realty:trades).includes('href="'+path+'"'),r.n);
    const page=await read(path.slice(1)), url='https://wallymap.com'+path;
    assert.ok(sitemap.includes('<loc>'+url+'</loc>'),url);
    assert.ok(page.includes('rel="canonical" href="'+url+'"')&&!page.includes('noindex'),url);
    if(path.startsWith('/service/')){
      const entity=JSON.parse(page.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1]);
      assert.equal(entity.url,url);
      assert.equal(entity.name,r.n);
      assert.equal(entity.geo.latitude,r.lat);
      assert.equal(entity.geo.longitude,r.lon);
    }
  }
});

test('adjacent numbered markers remain separately tappable above the mobile sheet',()=>{
  const used=[];
  for(let i=0;i<12;i++){
    const [x,y]=markerPosition(148,344,used,[21,173,369,331]);
    assert.ok(x>=21&&x<=369&&y>=173&&y<=331);
    assert.ok(used.every(([a,b])=>Math.hypot(x-a,y-b)>=32));
    used.push([x,y]);
  }
});
