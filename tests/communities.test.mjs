import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const read = path => readFile(new URL('../docs/'+path,import.meta.url),'utf8');

test('one guide card, photo pair and deep-linked page per distinct community', async () => {
  const {towns} = JSON.parse(await read('lake-data.json'));
  const names = new Set(towns.filter(t=>t.k==='community'||t.a).map(t=>t.n));
  const guide = await read('guide/communities.html');
  const {logos} = JSON.parse(await read('../data/community_photos.json'));
  assert.ok(Object.keys(logos).length>0);
  assert.equal(guide.match(/class="community-logo/g).length,Object.keys(logos).length);
  const sitemap = await read('sitemap.xml');
  const offline = new Set(JSON.parse(await read('offline-manifest.json')).files);
  assert.equal(guide.match(/id="f-c-/g).length,names.size);
  assert.match(guide,/data-g="inland"/);
  assert.match(guide,/href="\/\?open=communities"/);
  for (const name of names) {
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
    const url = 'community/'+slug+'.html';
    const image = 'img/communities/'+slug;
    const page = await read(url);
    assert.equal(guide.split('id="f-c-'+slug+'"').length-1,1,name);
    const card = guide.split('id="f-c-'+slug+'"')[1].split('</li>')[0];
    assert.ok(card.includes('href="/'+url+'"'),name);
    if (logos[name]) {
      const {src,page} = logos[name];
      assert.ok(src.startsWith('https://') && card.includes('src="'+src+'"'),name);
      assert.ok(card.includes('href="'+page+'"') && card.includes('src="/'+image+'-sm.jpg"'),name);
      assert.match(card,/class="community-logo[^"]*"[^>]*onerror="this.remove\(\)"/);
    } else {
      assert.ok(card.includes('src="/'+image+'-sm.jpg"'),name);
    }
    assert.ok(sitemap.includes('/'+url+'</loc>'),name);
    assert.ok(page.includes('href="/?c='+slug+'"') && page.includes('id="public-access"'),name);
    assert.ok(page.includes('src="/'+image+'.jpg"') && page.includes('USDA FSA NAIP 2024 via PASDA'),name);
    const ld = JSON.parse(page.match(/<script type="application\/ld\+json">(.+?)<\/script>/)[1]);
    assert.equal(ld.name,name);
    assert.equal(ld.image,'https://wallymap.com/'+image+'.jpg');
    assert.ok(page.includes('property="og:image" content="'+ld.image+'"'),name);
    for(const ext of ['-sm.jpg','.jpg']) assert.ok(offline.has(image+ext),name);
  }
});
