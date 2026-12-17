import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {applyPlaceDetails, searchEntries} from '../docs/discovery.js';

const read = path => readFile(new URL('../docs/'+path, import.meta.url),'utf8');
const json = async file => JSON.parse(await read(file+'.json'));
const data = await json('lake-data'), profiles = await json('profiles');
const pins = new Map([...data.pois, ...profiles.places].map(p => [p.id,p]));
data.pois = [...pins.values()];
applyPlaceDetails(data,await json('place-details'));
const entries = data.pois.map(p => ({n:p.name,p}));
const guide = 'guide/groceries-beer-and-liquor.html';
const html = await read(guide), nav = (await json('nav')).menu.find(m=>m.k==='stock');
const cards = html => [...html.matchAll(/class="fc" id="f-([^"]+)"/g)].map(m=>m[1]).sort();

for(const [kind, slug, query, terms] of [
  ['Grocery store','grocery-stores','groceries',['groceries','grocery stores','supermarket']],
  ['Convenience store','convenience-stores','convenience',['convenience stores','minimart']]
]){
  test(kind+' filters agree across map, guide and search',async()=>{
    const ids=data.pois.filter(p=>p.kind===kind).map(p=>p.id).sort();
    assert.ok(ids.length);
    for(const term of terms) assert.deepEqual(searchEntries(entries,term).map(e=>e.p.id).sort(),ids,term);
    const link='/'+guide+'#'+slug;
    assert.ok(nav.items.some(([,href])=>href===link));
    const section=html.split('<section class="fs" data-g="'+slug+'">')[1].split('</section>')[0];
    assert.deepEqual(cards(section),ids);
    const answer=await read('guide/'+slug+'-near-lake-wallenpaupack.html');
    assert.deepEqual(cards(answer),ids);
    assert.ok(answer.includes('href="/?'+query+'"'));
    for(const id of ids) assert.ok((await read('place/'+profiles.slugs[id]+'.html')).includes('href="'+link+'"'),id);
  });
}

test('quick stops, specialty stores and retired listings stay out of full grocery results',async()=>{
  assert.equal(pins.get('ov-48f3cbfe-f04').kind,'Convenience store');
  assert.equal(pins.get('ov-3df7f938-84c').kind,'Convenience store');
  assert.equal(pins.get('ov-08c49a8e-520').kind,'Specialty foods store');
  assert.equal(pins.get('ov-2ac6c73b-9e7').kind,'Grocery store');
  assert.equal(data.pois.some(p=>p.id==='ov-f72662e3-032'),false);
  assert.ok(!(await json('essentials')).groups.some(g=>g.t==='Groceries'));
  assert.doesNotMatch(await read('guide/grocery-stores-near-lake-wallenpaupack.html'),/open 24 hours/i);
  assert.doesNotMatch(await read('place/walmart-supercenter.html'),/24\/7|open 24 hours/i);
});
