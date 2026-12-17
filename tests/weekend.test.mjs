import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read = name => readFileSync(new URL('../docs/'+name,import.meta.url),'utf8');
const html = read('guide/this-weekend.html'), data=JSON.parse(read('outings.json'));
test('weekend cards have unique, resolvable map links or address lookups',()=>{
  const ids=new Set();
  for(const e of data.events){
    assert(!ids.has(e.key)); ids.add(e.key);
    assert(html.includes('id="f-wk-'+e.key+'"'));
    if(e.x!=null){
      assert(Number.isFinite(e.x)&&Number.isFinite(e.z));
      assert.equal(e.map,'/?outing='+e.key);
      assert(html.includes('href="'+e.map+'"'));
    }else if(e.where) assert(e.map.startsWith('https://www.google.com/maps/search/'));
  }
});
test('weekend and visitor pages offer signup and channel tracking',()=>{
  for(const file of ['guide/this-weekend.html','guide/events.html','visit/index.html']){
    const page=read(file);
    assert.equal(page.split('id="weekly-email"').length,2);
    assert(page.includes('method="post"')); assert(page.includes('/growth.js'));
  }
});
test('weekend, music and events cards have credited pictures',()=>{
  for(const file of ['guide/this-weekend.html','guide/live-music-near-lake-wallenpaupack.html','guide/events.html']){
    const page=read(file);
    const cards=page.match(/<li class="fc"[^>]*>[\s\S]*?<\/li>/g) || [];
    if(file==='guide/this-weekend.html') assert.equal(cards.length,data.events.length);
    for(const card of cards) {
      assert.match(card,/<img [^>]*src="(?:https:\/\/|\/img\/)[^"]+"/);
      assert.match(card,/<span class="cr">[^<]+<\/span>/);
      if(card.includes('eventPhotoFallback(this)')) assert(page.includes('function eventPhotoFallback(img)'));
    }
  }
});
