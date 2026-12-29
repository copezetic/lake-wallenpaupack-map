import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {applyPlaceDetails} from '../docs/discovery.js';

const read=path=>readFileSync(new URL('../docs/'+path,import.meta.url),'utf8');
const data=path=>JSON.parse(read(path+'.json'));
const services=data('services').groups.flatMap(g=>g.items);
test('compromised website links stay out of service data and generated listings',()=>{
  const bad=/lordsvalleytowing\.com|daviddulayhomes\.com/i;
  for(const f of ['services.json','guide/utilities-and-services.html','service/lords-valley-towing-lords-valley.html','service/david-dulay-homes-honesdale.html'])
    assert.doesNotMatch(read(f),bad);
  assert.match(services.find(r=>r.n==='Lords Valley Towing').url,/^https:\/\/www\.lordsvalleytowing\.net\//);
});
test('emergency contacts and walk-in visits stay distinct across the map and guide',()=>{
  assert.equal(services.find(r=>r.n==='PA State Police Honesdale Barracks').ph,'+15702537126');
  const clinics=data('services').groups.find(g=>g.t==='Walk-in care').items;
  assert.deepEqual(data('essentials').groups[0].items.slice(1),clinics);
  for(const c of clinics)assert.match(c.url,/wmchc\.net\/locations\//);
});
test('office moves keep inbound links and leave a single canonical destination',()=>{
  const sitemap=read('sitemap.xml');
  for(const old of ['howell-and-howell-attorneys-at-law-honesdale','northern-pa-legal-svc-honesdale','century-21-select-group-hawley','century-21-select-group-salem-twp','hemlock-realty-group-lords-valley','pocono-real-estate-greentown','keller-williams-real-estate-palmyra-twp','new-wave-custom-woodwkg-white-mills']){
    const path='service/'+old+'.html',html=read(path);
    const dest=html.match(/content="0; url=\/(service\/[^"]+)"/)?.[1];
    assert.ok(dest&&html.includes('https://wallymap.com/'+dest));
    assert.ok(!sitemap.includes('/'+path)&&sitemap.includes('/'+dest));
    assert.ok(read(dest).includes('application/ld+json'));
    assert.equal(data('service-index')['alias:'+old],'/'+dest);
  }
});
test('moved and former venues resolve consistently across the directory and map',()=>{
  const lake=data('lake-data'),details=data('place-details');
  const redirects=applyPlaceDetails(lake,details);
  assert.equal(redirects['ov-0cacbc3b-091'],'ov-371b63c6-169');
  assert.ok(!lake.pois.some(r=>r.id==='ov-0cacbc3b-091'||r.id==='blooming-grove-tavern-7851765157'));
  assert.match(read('place/harmony-presents.html'),/url=\/place\/harmony-in-the-woods.html/);
  assert.match(read('place/blooming-grove-tavern.html'),/noindex/);
  assert.doesNotMatch(read('sitemap.xml'),/blooming-grove-tavern|harmony-presents/);
});

test('directory links omit parked domains and distinguish legal aid reception from intake',()=>{
  const lake=data('lake-data');
  applyPlaceDetails(lake,data('place-details'));
  const adDomains=/\b(stourbridgebistro|wayneonhill|pennylanecandies|dellwoodacres|paupackpowersports|roxannepuchalski|timelytreasures|seelyvillefireco|pearenterprisesinc|walkerwalker|bordenlawfirm)\.com|claussconstruction\.net/;
  for(const row of [...lake.pois,...services])assert.doesNotMatch(row.url||'',adDomains);
  assert.equal(services.find(r=>r.n==='North Penn Legal Services').ph,'+18775157465');
  assert.doesNotMatch(read('sitemap.xml'),/randolph-t-borden-pc-hawley/);
  assert.match(read('service/randolph-t-borden-pc-hawley.html'),/noindex/);
  const seasonal=lake.pois.find(p=>p.id==='ov-bf677977-314');
  assert(!new Map(seasonal.facts).has('Hours'));
});
