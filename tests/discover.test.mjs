import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile, stat} from 'node:fs/promises';

const file = path => new URL('../docs/' + path, import.meta.url);
const read = path => readFile(file(path), 'utf8');
const json = async name => JSON.parse(await read(name + '.json'));
const hub = 'guide/discover-the-lake.html';
const schema = html => JSON.parse(html.match(/<script type="application\/ld\+json">(.+?)<\/script>/s)[1]);
const index = await read(hub);
const urls = schema(index).itemListElement.map(entry => entry.url);
const paths = urls.map(url => new URL(url).pathname.slice(1));

test('all sixteen illustrated stories are reachable, searchable, indexable and packaged offline', async () => {
  assert.equal(new Set(paths).size, 16);
  for (const source of ['guide/index.html','guide/history.html','visit/index.html','nav.json']) {
    assert.ok((await read(source)).includes('/' + hub), source);
  }
  const {files} = await json('offline-manifest'), search = await json('search'), sitemap = await read('sitemap.xml');
  for (const asset of ['discover.js','discover.css','discover-map.svg','historic.jpg']) assert.ok(files.includes(asset),asset);
  for (const path of [hub,...paths]) {
    const html = await read(path), url = 'https://wallymap.com/' + path;
    assert.ok(index.includes('href="/' + path + '"') || path === hub);
    assert.ok(sitemap.includes('<loc>'+url+'</loc>') && files.includes(path),path);
    assert.ok(search.some(row=>row[2]==='/'+path),path);
    assert.ok(html.includes('rel="canonical" href="'+url+'"'));
    assert.doesNotMatch(html,/noindex/i);
    assert.equal(html.match(/<h1>/g).length,1);
    const photos = [...html.matchAll(/<img src="\/(img\/[^"]+\.jpg)"[^>]*alt="[^"]+"/g)].map(m=>m[1]);
    assert.ok(new Set(photos).size>=2,path);
    for (const src of photos) assert.ok(files.includes(src) && (await stat(file(src))).size>1000,src);
    if (path===hub) continue;
    const article = schema(html);
    assert.equal(article['@type'],'Article');
    assert.equal(article.url,url);
    assert.equal(article.image,'https://wallymap.com/'+photos[0]);
    assert.ok(html.includes('property="og:image" content="'+article.image+'"'));
    for (const [,target,fragment] of html.matchAll(/href="\/(guide\/[^"#]+\.html|place\/[^"#]+\.html)(?:#([^"]+))?"/g)) {
      const page = await read(target);
      if (fragment) assert.ok(page.includes('id="'+fragment+'"'), target+'#'+fragment);
    }
  }
});

test('each story has distinct stops with permanent links to the mapped places or timeline', async () => {
  const ids = {
    c: (await json('lake-data')).towns.filter(t=>t.k==='community'||t.a).map(t=>t.n.toLowerCase().replaceAll(' ','-')),
    area: (await json('lake-areas')).areas.map(a=>a.id),
    history: (await json('history')).landmarks.map(l=>l.id),
    p: (await json('lake-data')).pois.map(p=>p.id)
  };
  for (const path of paths) {
    const html = await read(path);
    const atlas = html.match(/<aside class="atlas"[\s\S]*?<\/aside>/)[0];
    assert.ok(html.includes('src="/discover.js"') && atlas.includes('/discover-map.svg#lk'));
    assert.ok(atlas.includes('Historic map opacity'));
    const stops = [...atlas.matchAll(/<li data-x="(-?\d+)" data-z="(-?\d+)">.*?href="([^"]+)"/g)];
    assert.ok(stops.length>=3,path);
    assert.equal(new Set(stops.map(m=>m[1]+','+m[2])).size,stops.length,path);
    for (const [,,,href] of stops) {
      if (href==='/guide/history.html#era-1') continue;
      const [key,id] = href.slice(2).split('=');
      assert.ok(ids[key].includes(id),href);
    }
  }
});

test('community comparisons, sharing tools and seasonal newsletter are connected', async () => {
  const compare = await read('guide/lake-wallenpaupack-then-and-now.html');
  assert.match(compare,/spinnler-point-2008\.jpg/);
  assert.match(compare,/Reveal the 2008 aerial/);
  assert.match(await read('guide/communities.html'),/<title>Lake Wallenpaupack Communities Compared/);
  const kit = await read('guide/share-wallymap.html');
  assert.match(kit,/explore-lake\.svg/);
  assert.match(kit,/partners\.js/);
  const report = await read('guide/weekend-report.html');
  const weekend = await read('guide/this-weekend.html');
  for(const [,anchor] of report.matchAll(/this-weekend\.html#(f-wk-[\w-]+)/g)) {
    assert.ok(weekend.includes('id="'+anchor+'"'),anchor);
  }
  for(const doc of [report,index,...await Promise.all(paths.map(read))]){
    assert.equal(doc.split('id="weekly-email"').length,2);
    assert.match(doc,/workers\.dev\/subscribe/);
  }
  for(const path of ['guide/weekend-report.html','guide/share-wallymap.html']){
    assert.ok((await read('visit/index.html')).includes('/'+path));
    assert.ok((await json('search')).some(r=>r[2]==='/'+path));
    assert.ok((await read('sitemap.xml')).includes('https://wallymap.com/'+path+'<'));
  }
})
