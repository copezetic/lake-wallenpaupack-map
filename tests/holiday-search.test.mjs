import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
const read = path => readFileSync(new URL('../docs/'+path,import.meta.url), 'utf8');
const urls = path => [...read(path).matchAll(/<loc>https:\/\/wallymap\.com\/([^<]*)<\/loc>/g)].map(m=>m[1]);
const submitted = urls('sitemap.xml');

test('The guide directory uses the submitted URL without a meta redirect', () => {
  const html = read('guide/index.html');
  assert.ok(submitted.includes('guide/'));
  assert.match(html, /rel="canonical" href="https:\/\/wallymap.com\/guide\/"/);
  assert.doesNotMatch(html, /http-equiv="refresh"/i);
});

test('Both 2026 holiday guides link to relevant events and have working internal destinations', t => {
  const christmas = 'guide/christmas-at-lake-wallenpaupack.html';
  const nye = 'guide/new-years-eve-at-lake-wallenpaupack.html';
  const calendar = read('guide/events.html');
  if (!calendar.includes('Christmas week in Hawley')) return t.skip('outside the December 2026 campaign');
  for (const [path, event] of [[christmas,'event/santa-christmas-tree-express-from-honesdale.html'],[nye,'event/new-year-s-eve-bash.html']]) {
    const doc = read(path);
    assert.ok(submitted.includes(path));
    assert.ok(doc.includes('rel="canonical" href="https://wallymap.com/'+path+'"'));
    assert.ok(doc.includes('href="/'+event+'"'));
    assert.ok(read(event).includes('href="/'+path+'"'));
    assert.ok(doc.includes('id="weekly"'));
    assert.doesNotMatch(doc, /Next: Breakfast with Santa|content="noindex"/);
    for (const [,target] of doc.matchAll(/href="\/(?!\/)([^"?#]+\.html)(?:[?#][^"]*)?"/g))
      assert.ok(existsSync(new URL('../docs/'+target,import.meta.url)), target);
    for (const [,id] of doc.matchAll(/href="#([^"]+)"/g))
      assert.ok(doc.includes('id="'+id+'"'), id);
  }
  assert.ok(read(christmas).includes('href="/'+nye+'"'));
  assert.ok(read(nye).includes('The Waterfront at Silver Birches'));
});
