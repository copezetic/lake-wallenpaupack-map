import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const read = path => readFile(new URL('../docs/'+path,import.meta.url),'utf8');
const fishing = await read('guide/fishing.html');
const species = await read('guide/what-fish-are-in-lake-wallenpaupack.html');
const search = JSON.parse(await read('search.json'));

test('fishing modes match the map, plain place links and searchable heading targets', async () => {
  const {pois} = JSON.parse(await read('lake-data.json'));
  const ids = new Set(pois.map(p=>p.id));
  for(const [key,count] of [['shore',3],['launch',5],['gear',3]]) {
    const panel = fishing.split('class="trip" id="'+key+'"')[1].split('</section>')[0];
    const stops = [...panel.matchAll(/data-stop="(\d+)"><b>\d+<\/b>([^<]+)/g)];
    const pins = [...panel.matchAll(/<li data-x="(-?\d+)" data-z="(-?\d+)"><strong>([^<]+)<\/strong>.*?href="\/\?p=([^"]+)"/g)];
    assert.equal(stops.length,count);
    assert.equal(pins.length,count);
    for (const [,i,label] of stops) {
      assert.equal(pins[i][3],label);
      assert.ok(ids.has(pins[i][4]),label);
    }
    assert.ok(search.some(r=>r[2]==='/guide/fishing.html#'+key));
  }
  assert.ok((await read('fishing.js')).includes('/guide/fishing.html'));
  assert.ok(JSON.parse(await read('offline-manifest.json')).files.includes('angler.css'));
});

test('species guide distinguishes experimental net counts from other catches', () => {
  assert.match(species,/2021 report/);
  assert.match(species,/Table 3, outside this chart/);
  assert.match(species,/biologist-reports\/4-5x04-21-lakewallenpaupack.pdf#page=4/);
  const counts = Object.fromEntries([...species.matchAll(/<summary><span>([^<]+)<\/span><span class="catch-bar">.*?\s*<b>(\d+)<\/b>/g)].map(m=>[m[1],+m[2]]));
  assert.deepEqual(counts,{'Walleye':189,'Yellow perch':128,'Smallmouth bass':28,'Chain pickerel':21,'Striped bass':13,'Black crappie':6,'Bluegill':4,'Largemouth bass':1});
  assert.ok(search.some(r=>r[2]==='/guide/what-fish-are-in-lake-wallenpaupack.html#survey'));
});

test('journal and angler features retain the lake outline, photo credits and licensed source links', async () => {
  const hub = await read('guide/discover-the-lake.html');
  const pages = [...hub.matchAll(/<div><a href="\/(guide\/[^"]+\.html)"><img/g)].map(m=>m[1]);
  assert.equal(pages.length,16);
  for(const page of [hub,fishing,species,...await Promise.all(pages.map(read))]) {
    assert.ok(page.includes('/discover-map.svg#outline'));
    assert.equal(page.match(/<h1>/g).length,1);
    for(const [,figure] of page.matchAll(/<figure>(.*?)<\/figure>/gs)){
      assert.match(figure,/<figcaption>.*?href="https:/s);
      if(figure.includes('/img/lake-')) assert.match(figure,/creativecommons.org\/licenses\/by\/[23]\.0\//);
    }
  }
});
