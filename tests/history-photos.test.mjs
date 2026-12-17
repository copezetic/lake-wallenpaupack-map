import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const read = file => readFile(new URL('../docs/'+file,import.meta.url),'utf8');
const json = async file => JSON.parse(await read(file+'.json'));

test('each guide landmark and state marker has its own map destination', async () => {
  const {landmarks} = await json('history');
  const {markers} = await json('markers');
  const {pois} = await json('lake-data');
  const guide = await read('guide/history.html');
  assert.match(await read('visit/index.html'),/href="\/guide\/history.html#landmarks"/);
  assert.match(guide,/id="landmarks"[\s\S]+id="timeline"[\s\S]+id="markers"/);
  const ids = new Set();
  for (const r of [...landmarks,...markers]) {
    assert.match(r.id,/^[a-z0-9-]+$/);
    assert.ok(!ids.has(r.id),r.id);
    ids.add(r.id);
    assert.equal(r.id.startsWith('marker-'),markers.includes(r));
    if (landmarks.includes(r)) assert.ok(r.note && r.source.startsWith('https://'));
    if (r.poi) assert.ok(pois.some(p=>p.id===r.poi),r.n);
    else assert.ok(Number.isFinite(r.lat) && Number.isFinite(r.lon),r.n);
    assert.equal(guide.split('href="/?history='+r.id+'"').length-1,3,r.n);
  }
});

test('provider photos include a visible credit, failure fallback and structured image', async () => {
  const {photos} = await json('../data/service_photos');
  const paths = new Set(Object.values(await json('service-index')));
  for (const [path,photo] of Object.entries(photos)) {
    assert.ok(paths.has(path),path);
    const html = await read(path.slice(1));
    const portrait = html.match(/<figure class="portrait">.*?<\/figure>/)?.[0].replaceAll('&amp;','&');
    assert.ok(portrait?.includes('src="'+photo.src+'"'),path);
    assert.ok(portrait.includes('href="'+photo.page+'"') && portrait.includes('Photo: '+photo.credit));
    assert.match(portrait,/onerror="this.parentNode.remove\(\)"/);
    assert.ok(html.includes('"image"') && html.includes(photo.src),path);
  }
});
