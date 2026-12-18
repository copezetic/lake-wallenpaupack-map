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

test('comparison, public access and referenced fees match static profiles', async () => {
  const guide = await read('guide/communities.html');
  const areas = JSON.parse(guide.match(/id="area-data">(.+?)<\/script>/)[1]);
  const {profiles, sources} = JSON.parse(await read('../data/community_overviews.json'));
  assert.equal(Object.keys(areas).length, Object.keys(profiles).length);
  for (const [slug,{name,values,published}] of Object.entries(areas)) {
    const item = profiles[name];
    const page = await read('community/'+slug+'.html');
    assert.match(values[0], /[\d.]+ mi · .+ [\d.]+ mi/);
    assert.match(values[4], /[\d.]+ mi$/);
    assert.ok(page.includes('?compare='+slug+'#compare'), name);
    assert.ok(page.includes('class="area-overview"'), name);
    for (const key of item.sources || []) assert.ok(page.includes(sources[key][1]), name);
    assert.equal(published, values[3].includes('$'));
    if (published) {
      assert.ok(item.sources.length > 0, name);
      assert.ok(page.includes(values[3]), name);
    }
  }
  assert.match(areas['the-hideout'].values[3], /\$2,330/);
  assert.doesNotMatch(await read('community/the-hideout.html'), /\$1,900/);
  assert.equal(areas['lake-wallenpaupack-estates'].published, false);
  assert.match(areas['wallenpaupack-lake-estates'].values[3], /\$2,463.80/);
  assert.match(areas['the-escape'].values[3], /\$2,150/);
});

test('featured communities have photos, descriptions and galleries with aerial fallback', async () => {
  const {featured,galleries} = JSON.parse(await read('../data/community_photos.json'));
  const guide = await read('guide/communities.html');
  const section = guide.slice(guide.indexOf('class="area-highlights"'),guide.indexOf('id="directory"'));
  assert.equal(section.match(/class="area-pick"/g).length,Object.keys(featured).length);
  assert.ok(section.indexOf('The Hideout') >= 0);
  assert.ok(guide.indexOf('id="f-c-wallenpaupack-lake-estates"') < guide.indexOf('id="f-c-beechwood-cove"'));
  for (const [name,photos] of Object.entries(galleries)) {
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g,'-');
    const page = await read('community/'+slug+'.html');
    assert.equal(page.match(/<button type="button" aria-label="[^"]+"><img referrerpolicy=/g).length,photos.length+2);
    assert.equal(new Set(photos.map(p=>p.src)).size,photos.length);
    assert.ok(page.includes('/img/communities/'+slug+'.jpg'));
    for(const p of photos) {
      assert.ok(p.alt && p.credit && p.src.startsWith('https://') && p.page.startsWith('https://'),name);
      assert.ok(page.includes(p.src.replaceAll('&','&amp;')) && page.includes(p.page.replaceAll('&','&amp;')),name);
    }
    if (featured[name]) {
      assert.ok(section.includes('/community/'+slug+'.html') && section.includes(featured[name][2]),name);
      assert.ok(section.includes(photos[0].src.replaceAll('&','&amp;')),name);
    }
  }
});

test('area history, nearby photos and property-specific examples are clearly identified',async()=>{
  const {galleries,nearby} = JSON.parse(await read('../data/community_photos.json'));
  const offline = new Set(JSON.parse(await read('offline-manifest.json')).files);
  const {profiles} = JSON.parse(await read('../data/community_overviews.json'));
  const guide = await read('guide/communities.html');
  const areas = JSON.parse(guide.match(/id="area-data">(.+?)<\/script>/)[1]);
  for (const [slug,{name,example,published}] of Object.entries(areas)){
    const page = await read('community/'+slug+'.html');
    const own = galleries[name]||[], local = nearby[name]||[];
    const figures = page.split('class="area-images"')[1].split('class="area-thumbs"')[0];
    assert.equal(figures.match(/<figure/g).length,own.length+local.length+2,name);
    assert.ok(offline.has('img/communities/'+slug+'-2008.jpg'),name);
    assert.ok(figures.includes('2008 aerial view') && figures.includes('2024 aerial view'));
    assert.ok(figures.includes('/img/communities/'+slug+'-2008.jpg'));
    for(const image of local) {
      assert.ok(image.near && image.near.endsWith(' mi') && image.credit);
      assert.ok(figures.includes('Nearby · '+image.near.replaceAll('&','&amp;').replaceAll("'","&#x27;")),name);
    }
    const examples = profiles[name].examples || [];
    assert.equal(Boolean(example),examples.length>0);
    if(example) {
      assert.equal(published,false);
      assert.ok(page.includes('class="fee-sample"'));
      for(const x of examples){
        assert.ok(page.includes(x.url) && example.includes(x.amount.toLocaleString('en-US')));
        if(x.rent) assert.match(example,/month lot rent/);
      }
    }
  }
});
