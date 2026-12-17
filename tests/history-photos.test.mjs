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

test('archive photographs have captions, sources and offline files, and each landmark has imagery', async () => {
  const {archive} = await json('../data/history_photos');
  const {landmarks} = await json('history');
  const guide = await read('guide/history.html');
  const files = new Set((await json('offline-manifest')).files);
  assert.match(await read('visit/index.html'),/href="\/guide\/history.html#archive"/);
  assert.equal(guide.match(/class="archive-open"/g).length,archive.length);
  assert.ok(guide.includes('href="/?old"') && files.has('history.css') && files.has('history.js'));
  for(const photo of archive) {
    const path = 'img/history/'+photo.id+'.jpg';
    assert.ok(files.has(path) && guide.includes('href="/'+path+'"'),path);
    assert.ok(photo.alt && photo.caption && photo.date && guide.includes('href="'+photo.source+'"'),path);
    const img = await readFile(new URL('../docs/'+path,import.meta.url));
    assert.equal(img.readUInt16BE(0),0xffd8);
  }
  for (const r of landmarks) {
    const item = guide.split('id="f-'+(r.poi || r.id)+'"')[1].split('</li>')[0];
    assert.match(item,/<img [^>]*src="(https:\/\/|\/img\/history\/)/);
    assert.match(item,/class="cr">Photo: .+?<\/span>/);
  }
});
