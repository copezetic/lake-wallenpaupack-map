"""Preview images for the restaurants guide. For each food place with a website of its own, reads that site's home page and takes
the picture the site itself nominates for link previews (og:image / twitter:image). The picture is never copied into this site:
the page shows it from the restaurant's own address, credited and linked to them, and falls back to the drawn map if it stops
loading. Sites that refuse automated requests are skipped, never worked around. No Facebook or other social pages.
Usage: build_food_photos.py fetch [tmpdir]   (writes food_photos_found.json; review, then food_photos.json is written by 'apply')"""
import json, re, sys, os, io, html, datetime, urllib.request, urllib.parse, concurrent.futures as cf
from PIL import Image
SKIP = re.compile(r'facebook\.|instagram\.|fb\.com|twitter\.|x\.com|yelp\.|tripadvisor\.|google\.|paupackhills\.|brookfield|safewaters|doordash|grubhub|toasttab|linktr\.ee', re.I)
UA = {'User-Agent': 'Mozilla/5.0 (compatible; WallyMap link preview; +https://wallymap.com)', 'Accept': 'text/html,image/*;q=0.9,*/*;q=0.5'}
def get(u, n=600000):
    with urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=15) as r: return r.geturl(), r.read(n)
def one(p, tmp):
    u = p['url']
    if SKIP.search(u): return p['id'], {'skip': 'social or excluded'}
    try:
        fin, body = get(u); t = body.decode('utf-8', 'replace')
        if SKIP.search(fin): return p['id'], {'skip': 'redirects to social'}
        m = None
        for prop in ('og:image:secure_url', 'og:image', 'twitter:image'):
            for tag in re.findall(r'<meta[^>]+>', t, re.I):
                if re.search(r'(property|name)=["\']' + prop + r'["\']', tag, re.I):
                    c = re.search(r'content=["\']([^"\']+)', tag, re.I)
                    if c: m = html.unescape(c.group(1)).strip(); break
            if m: break
        cands = [m] if m else []
        # no usable preview picture: fall back to the first large landscape picture on the home page itself
        cands += [html.unescape(x) for x in re.findall(r'<img[^>]+?(?:data-src|src)=["\']([^"\']+\.(?:jpe?g|webp|png)[^"\']*)', t, re.I) if not re.search(r'logo|icon|sprite|badge|pixel', x, re.I)][:10]
        why = 'no picture found'
        for i, c in enumerate(cands):
            src = urllib.parse.urljoin(fin, c)
            if src.startswith('http://'): src = 'https://' + src[7:]
            if not src.startswith('https://'): continue
            try: _, img = get(src, 8000000); im = Image.open(io.BytesIO(img)); w, h = im.size
            except Exception as x: why = f'picture would not load'; continue
            if w < (500 if (m and i == 0) else 800) or h < 300 or not (0.8 <= w / h <= 2.6): why = f'too small or odd shape {w}x{h}'; continue
            im.convert('RGB').resize((240, 150)).save(f'{tmp}/{p["id"]}.jpg', quality=70)
            return p['id'], {'src': src, 'page': fin, 'credit': re.sub(r'^www\.', '', urllib.parse.urlparse(fin).netloc), 'w': w, 'h': h, 'name': p['name'], 'from': 'preview' if (m and i == 0) else 'home page'}
        return p['id'], {'skip': why}
    except Exception as x: return p['id'], {'skip': f'{type(x).__name__}: {str(x)[:80]}'}
if __name__ == '__main__':
    tmp = sys.argv[2] if len(sys.argv) > 2 else '/tmp'
    P = [p for p in json.load(open('../docs/lake-data.json'))['pois'] if p['cat'] == 'food' and p.get('url')]
    with cf.ThreadPoolExecutor(12) as ex: R = dict(ex.map(lambda p: one(p, tmp), P))
    json.dump({'checked': str(datetime.date.today()), 'found': R}, open('food_photos_found.json', 'w'), indent=1)
    ok = [k for k, v in R.items() if 'src' in v]; print(len(P), 'sites', len(ok), 'images')
    import collections; print(collections.Counter(v.get('skip', 'ok').split(':')[0].split(' ')[0] for v in R.values()))
