import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, existsSync} from 'node:fs';

const {links} = JSON.parse(readFileSync(new URL('../data/short_links.json', import.meta.url)));

test('every short address forwards to a page that exists and stays out of search', () => {
  assert.ok(links.length > 0);
  for (const {slug, to} of links) {
    const page = readFileSync(new URL(`../docs/${slug}/index.html`, import.meta.url), 'utf8');
    assert.ok(existsSync(new URL(`../docs${to}`, import.meta.url)), `${slug} -> ${to}`);
    assert.ok(page.includes(`location.replace('${to}')`), slug);
    assert.ok(page.includes('content="noindex"'), slug);
    assert.ok(page.includes('cloudflareinsights.com/beacon'), slug);
  }
  const sitemap = readFileSync(new URL('../docs/sitemap.xml', import.meta.url), 'utf8');
  for (const {slug} of links) assert.ok(!sitemap.includes(`wallymap.com/${slug}/`), slug);
});
