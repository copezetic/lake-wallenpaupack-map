"""Short addresses for social posts -> ../docs/<slug>/index.html.

A post shows wallymap.com/<slug>. That page is counted as a page view (so each
post has its own number in the traffic report) and then forwards to the real
page. Modelled on /hello/, the rental card's address. Source: short_links.json.
"""
import html
import json
import re
from pathlib import Path

ROOT = Path('../docs')
MARK = '<!-- short address for a social post: counted here, then forwarded. Made by data/build_short_links.py -->'
BEACON = re.search(r'<!-- Cloudflare Web Analytics.*?</script>', (ROOT / 'hello/index.html').read_text(), re.S).group(0)

links = json.load(open('short_links.json'))['links']
seen = set()
for link in links:
    slug, to, label = link['slug'], link['to'], link['label']
    if not re.fullmatch(r'[a-z0-9]{2,16}', slug) or slug in seen:  # letters and digits only, easy to type
        raise ValueError(f'Bad or repeated short address: {slug}')
    seen.add(slug)
    if not re.fullmatch(r'/[a-z0-9/._-]+\.html', to) or not (ROOT / to[1:]).is_file():
        raise ValueError(f'Short address {slug} points to a page that does not exist: {to}')
    page = ROOT / slug / 'index.html'
    if (ROOT / (slug + '.html')).exists():
        raise ValueError(f'Short address {slug} is already answered by {slug}.html')
    if page.parent.exists() and not (page.is_file() and MARK in page.read_text()):
        raise ValueError(f'Short address {slug} would overwrite an existing section of the site')
    page.parent.mkdir(exist_ok=True)
    page.write_text(f'''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Opening {html.escape(label)} · WallyMap</title><link rel="canonical" href="https://wallymap.com{to}">
<meta http-equiv="refresh" content="1;url={to}"><link rel="icon" href="/favicon.ico" sizes="any">
<style>body{{font:18px Georgia,serif;background:#fcf8ee;color:#0c352e;display:grid;place-items:center;min-height:90vh;margin:0}}a{{color:#b73c09}}</style></head>
<body><p>Opening {html.escape(label)}… <a href="{to}">Tap here</a> if it does not open.</p>
{MARK}
<script>setTimeout(()=>location.replace('{to}'),350)</script>
{BEACON}
</body></html>
''')
# A slug dropped from the list stops being generated; remove its page.
for page in ROOT.glob('*/index.html'):
    if page.parent.name not in seen and MARK in page.read_text():
        page.unlink()
        page.parent.rmdir()
print('Short addresses:', ', '.join(sorted(seen)))
