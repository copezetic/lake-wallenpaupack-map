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
  for(const [file,id] of [['places-to-stay','ov-ee334860-b60'],['local-businesses','growers-1218350828'],
                          ['local-businesses','lords-valley-village-pharmacy-7836352341']]){
    const card=(await guide(file)).split('id="f-'+id+'"')[1]?.split('</li>')[0];
    assert.ok(card?.includes(pins.get(id).notice),id);
  }
});

test('bakery directions use the storefront while unverified availability keeps a caution',async()=>{
  const page=await read('place/grandma-goldsacks.html');
  assert.match(page,/110 Hemlock Farms Road, Lords Valley/);
  assert.match(page,/google.com\/maps\/dir/);
  assert.doesNotMatch(page,/1007 Hemlock|different street numbers/);
  for(const slug of ['pocono-pines-motor-inn','growers','lords-valley-village-pharmacy']){
    const page=await read('place/'+slug+'.html');
    assert.match(page,/class="notice"/);
    assert.doesNotMatch(page,/google.com\/maps\/dir/);
  }
});

test('gas guide and Essentials use the same active stations, including close neighbors',async()=>{
  const {stations}=await json('gas');
  const active=new Map(data.pois.map(p=>[p.id,p]));
  const ids=stations.map(p=>p.poi);
  assert.equal(new Set(ids).size,ids.length);
  assert.deepEqual(await group('gas-prices','stations'),ids.slice().sort());
  const essentials=(await json('essentials')).groups.find(g=>g.t==='Gas').items;
  assert.deepEqual(essentials.map(it=>[it.n,it.a||'']),stations.map(it=>[it.n,it.a]));
  for(const id of ids){
    const pin=active.get(id);
    assert.ok(pin,id);
    assert.ok(['Fuel','Gas station'].includes(pin.kind) ||
      (pin.kind==='Convenience store' && new Map(pin.facts).get('Fuel')),id);
  }
  for(const address of ['1404 Route 507, Greentown','1414 Route 507, Greentown',
                         '1140 Main Street, Honesdale','1210 North Main Street, Honesdale',
                         '403 Belmont Street, Waymart','637 Roosevelt Hwy, Waymart']){
    assert.equal(stations.filter(s=>s.a===address).length,1,address);
  }
  assert.deepEqual(essentials.map(p=>[p.lat,p.lon]),ids.map(id=>[active.get(id).dlat,active.get(id).dlon]));
});

test('Onvo Lakewood has one pin for fuel and store searches and receives former links',async()=>{
  const stop='lakewood-84-truck-stop-7815303217';
  for(const query of ['exxon greentown','liberty petroleum','onvo lakewood']) assert.deepEqual(ids(query),[stop]);
  assert.ok(ids('convenience stores').includes(stop));
  for(const id of ['exxon-7815303216','ov-7b221a82-692','ov-ec4b9b2d-420'])assert.equal(data.redirects[id],stop);
  assert.match((await guide('gas-prices')).split('id="f-'+stop+'"')[1].split('</li>')[0],/Exxon gas station/);
  for(const id of ['ov-7a7cc8e4-de7','shelly-s-444463290','ov-0721f4fb-eeb','white-rock-cafe-4512117841'])
    assert.ok(!data.pois.some(p=>p.id===id),id);
});

test('public food, lodging and shopping pins have an address, phone or website',()=>{
  for(const p of data.pois.filter(p=>['food','stay','shops'].includes(p.cat))){
    const facts=new Map(p.facts);
    assert.ok(facts.get('Address')||facts.get('Phone')||p.url,p.id);
  }
});

test('Windward Lodge has booking information without directions to an approximate pin',async()=>{
  const id='ov-04e490b6-b6c';
  const html=await read('place/windward-lodge.html');
  assert.equal(pins.get(id).noDirections,true);
  assert.ok((await group('places-to-stay','cabins')).includes(id));
  assert.match(html,/Windward Lodge – Hawley, PA/);
  assert.match(html,/evolve\.com\/vacation-rentals\/us\/pa\/hawley\/554881">Check availability/);
  assert.doesNotMatch(html,/google.com\/maps\/dir/);
  for(const term of ['rockfish lodge','wurtz resort','gregory ameo','a and j roadside grill'])
    assert.deepEqual(ids(term),[]);
});

test('Narrowsburg stays in New York in the guide, visible address and structured data',async()=>{
  const html=await read('place/landers-river-campground.html');
  const [entity]=JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1]);
  assert.equal(entity.address.addressRegion,'NY');
  assert.equal(entity.address.addressLocality,'Narrowsburg');
  assert.ok(html.includes('69 De Mauro Lane, Narrowsburg, NY 12764'));
  assert.doesNotMatch(html,/Narrowsburg, PA/);
  assert.ok((await guide('places-to-stay')).includes('Narrowsburg, NY'));
});

test('former campground and fuel markers resolve once, and both Hawley gift shops appear',async()=>{
  const matches=ids('wilson campground');
  assert.ok(matches.includes('ov-8baf5cca-3bc')&&!matches.includes('wilson-campground-7802210334'));
  assert.equal(data.redirects['wilson-campground-7802210334'],'ov-8baf5cca-3bc');
  assert.equal(data.redirects['sunoco-7837509258'],'mirabito-7837509259');
  const shops=await group('local-businesses','gifts');
  for(const id of ['ov-bdc170c5-d19','ov-5214c41e-f7a']) assert.ok(shops.includes(id));
});
