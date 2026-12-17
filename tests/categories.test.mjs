import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {applyPlaceDetails, searchEntries} from '../docs/discovery.js';

const read = file => readFile(new URL('../docs/'+file,import.meta.url),'utf8');
const json = async file => JSON.parse(await read(file+'.json'));
const data = await json('lake-data'), profiles = await json('profiles');
const pins = new Map(data.pois.map(p=>[p.id,p]));
for(const p of profiles.places) pins.set(p.id,p);
data.pois = [...pins.values()];
applyPlaceDetails(data,await json('place-details'));
const entries = data.pois.map(p=>({n:p.name,p}));
const ids = query => searchEntries(entries,query).map(e=>e.p.id).sort();
const guide = file => read('guide/'+file+'.html');
const cards = html => [...html.matchAll(/class="fc" id="f-([^"]+)"/g)].map(m=>m[1]).sort();
async function group(file,key) {
  const body=(await guide(file)).split('<section class="fs" data-g="'+key+'">')[1];
  assert.ok(body,key);
  return cards(body.split('</section>')[0]);
}

test('the campground guide, quick answer and searches agree on lodging',async()=>{
  const camp=await group('places-to-stay','camping'), programs=await group('things-to-do','camps');
  assert.deepEqual(camp,ids('campgrounds'));
  assert.deepEqual(camp,cards(await guide('campgrounds-near-lake-wallenpaupack')));
  assert.ok(programs.includes('ov-f87ae7cf-c14'));
  assert.ok(programs.every(i=>!ids('lodging').includes(i)));
  assert.ok(camp.every(i=>pins.get(i).cat==='stay'));
  assert.ok((await group('places-to-stay','hotels')).includes('ov-b892634a-b5d'));
  assert.ok((await group('things-to-do','winter')).includes('ov-5f74f989-211'));
  assert.ok(!ids('hotels').includes('ov-5f74f989-211'));
  assert.ok(!ids('lodging').includes('ov-c85ef4f5-c06'));
});
test('marinas, boat rentals and launch searches are distinct',()=>{
  assert.ok(ids('marinas').length && ids('boat ramps').length);
  assert.ok(ids('marinas').every(id=>pins.get(id).kind==='Marina'));
  assert.ok(ids('boat launches').every(id=>pins.get(id).kind==='Boat launch'));
  assert.ok(ids('boat rentals').includes('ov-854f97f3-c65'));
  assert.ok(!ids('boat rentals').some(id=>ids('marina').includes(id)));
});
test('restaurant and local shop filters reflect what the businesses do',async()=>{
  for(const [file,key,id] of [
    ['restaurants','breweries-wineries','wallenpaupack-brewing-company-979366351'],
    ['restaurants','breweries-wineries','wood-winery-244777418'],
    ['restaurants','asian','ov-c219e454-45d'],
    ['restaurants','quick','arthur-ave-italian-deli-13507245407'],
    ['restaurants','italian-pizza','ov-c818a082-fb7'],
    ['restaurants','sweets','ov-607b2a10-0e2'],
    ['local-businesses','gifts','st-tikhon-s-bookstore-cafe-1377088844'],
    ['local-businesses','auto-travel','ov-cbb59134-aa0'],
    ['local-businesses','beauty','valley-barber-shop-7836352325'],
    ['local-businesses','services','ov-26806b24-5b7'],
    ['local-businesses','health-care','lords-valley-village-pharmacy-7836352341']
  ]) assert.ok((await group(file,key)).includes(id),id+' in '+key);
});
test('emergency, walk-in and pharmacy listings use the right locations',async()=>{
  const groups=(await json('services')).groups, get=t=>groups.find(g=>g.t===t).items;
  const er=get('Emergency services'), hospital=er.find(p=>p.n==='Wayne Memorial Hospital');
  assert.equal(hospital.a,'601 Park Street, Honesdale');
  assert.ok(!er.some(p=>/fire tower|anesthesia|prevention center|walk-in|urgent care/i.test(p.n)));
  const es=(await json('essentials')).groups.find(g=>g.t==='Hospital and walk-in care').items;
  assert.deepEqual(es.filter(p=>!p.er),get('Walk-in care'));
  assert.ok(es.some(p=>p.er && p.a===hospital.a && p.lat===hospital.lat && p.lon===hospital.lon));
  assert.ok(ids('pharmacies').includes('lords-valley-village-pharmacy-7836352341'));
  assert.ok(!ids('pharmacies').includes('ov-8d834f22-358'));
});
test('service corrections are reflected in the directory and fuel lists',async()=>{
  const groups=(await json('services')).groups, find=n=>groups.find(g=>g.items.some(i=>i.n===n)).t;
  assert.equal(find('Camp Cayuga'),'Summer camps');
  assert.equal(find('Halo Hauling'),'Trash and recycling');
  assert.equal(find('Pocono Fuels'),'Propane and heating fuel');
  assert.ok(!(await json('gas')).stations.some(p=>p.n==='Pocono Fuels'));
  assert.ok(!(await json('essentials')).groups.find(g=>g.t==='Gas').items.some(p=>p.n==='Pocono Fuels'));
});

test('old duplicate links redirect and no generic Shop labels remain',async()=>{
  assert.ok(!data.pois.some(p=>['Shop','Shopping'].includes(p.kind)));
  assert.equal(data.redirects['ov-c1cb8b30-cfd'],'ov-909530ea-f4a');
  assert.equal(data.redirects['smitty-s-744356795'],'gulf-7223154188');
  const gas=await json('gas');
  assert.ok(gas.docks.some(d=>d.n==='Caffrey Fuel Dock'));
  assert.ok(!gas.stations.some(d=>d.n==='Caffrey Fuel Dock'));
  assert.ok((await group('marinas','boat-services')).includes('24-7-innovations-7815303245'));
});

test('updated storefronts keep searchable former names and a single active pin',async()=>{
  const mavis='jack-williams-tire-and-auto-service-center-444467948';
  assert.deepEqual(ids('jack williams'),[mavis]);
  assert.deepEqual(ids('mavis discount tire'),[mavis]);
  assert.deepEqual(ids('rodgers care care'),ids('roger’s car care'));
  assert.equal(ids('paulie’s hot dogs').length,1);
  const target='northeast-firearms-14028889888';
  assert.deepEqual(ids('northeast firearms'),[target]);
  assert.equal(data.redirects['ov-db8b4ca5-924'],target);
  assert.equal(new Map(pins.get(target).facts).get('Address'),'670 West Park Street, Honesdale');
  assert.match(await read('place/northeast-firearms-honesdale-2.html'),/url=\/place\/northeast-firearms-honesdale\.html/);
});

test('unverified visitor destinations stay out of active pages and sitemaps',async()=>{
  const sitemaps=await read('sitemap.xml')+await read('sitemap-businesses-2026-12-16.xml');
  const active=new Set(Object.values(profiles.slugs));
  const retired=['big-bear-camp','yoga-international','gordons-mountain-getaway','midvalcre',
    'grodacks-landing','lakeside-country-cottages-and-boat-slip-rentals'];
  for (const slug of [...retired,'northeast-firearms-honesdale-2']) {
    assert.ok(!active.has(slug),slug);
    assert.ok(!sitemaps.includes('/place/'+slug+'.html'),slug);
    if(retired.includes(slug)) assert.match(await read('place/'+slug+'.html'),/name="robots" content="noindex"/);
  }
  assert.ok(!ids('campgrounds').includes('ov-ff58fbf6-eba'));
  assert.deepEqual(ids('lakeside cabins'),['ov-e92776c6-d30']);
});

test('guide cards show cautions before a visitor opens a listing',async()=>{
  for(const [file,id] of [['places-to-stay','ov-ee334860-b60'],['groceries-beer-and-liquor','grandma-goldsack-s-7840331058'],
                          ['local-businesses','lords-valley-village-pharmacy-7836352341']]){
    const card=(await guide(file)).split('id="f-'+id+'"')[1]?.split('</li>')[0];
    assert.ok(card?.includes(pins.get(id).notice),id);
  }
});
