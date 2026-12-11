"""Second pass for pictures. build_food_photos.py takes only the one picture a site nominates for link previews, which is often a
logo. This reads the home page and up to three of the site's own pages (gallery, photos, menu, about, rooms), collects every
large landscape picture, and saves small thumbnails for a look by eye. Same rules as before: a picture is only ever shown from
the place's own website, credited and linked, never copied here; sites that refuse automated requests are skipped, never worked
around; no social pages. Nothing is added to the site by this script: picks go into the *_photos.json files after review.
Usage: build_more_photos.py fetch <tmpdir> [food|place|shops|events]   (writes more_photos_found.json)"""
import json, re, sys, os, io, html, hashlib, datetime, urllib.request, urllib.parse, concurrent.futures as cf
from PIL import Image
from build_food_photos import SKIP, UA
SKIP2 = re.compile(SKIP.pattern + r'|poconomountains\.|wikipedia\.|wikimedia\.|pplelectric|pplweb', re.I)
BAD = re.compile(r'logo|icon|sprite|badge|pixel|avatar|placeholder|loading|spinner|banner-ad|flyer|poster|coupon|menu[-_]?(page|pdf)|gift-?card|map\.|staff|team|headshot|award|tripadvisor|facebook|instagram|yelp|paypal|visa|mastercard', re.I)
MORE = re.compile(r'gallery|photos?\b|pictures|menu|about|rooms|accommodations|lodging|cabins|tour|visit|dining|food|the-?(farm|inn|shop|store)', re.I)
MINW = int(os.environ.get('MINW', 800))        # cards are about 400 px wide, so 560 is still sharp; lower it for a small site
MAXN = int(os.environ.get('MAXN', 4))            # how many pictures to keep per site
def get(u, n=900000):
    with urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=15) as r: return r.geturl(), r.read(n)
def imgs(t, base):
    out = []
    for tag in re.findall(r'<img[^>]+>', t, re.I):
        for a in ('data-src', 'data-lazy-src', 'data-original', 'src'):
            m = re.search(r'\s' + a + r'=["\']([^"\']+)', tag, re.I)
            if m and not m.group(1).startswith('data:'): out.append(m.group(1)); break
        m = re.search(r'\s(?:data-)?srcset=["\']([^"\']+)', tag, re.I)
        if m: out.append(m.group(1).split(',')[-1].strip().split(' ')[0])
    out += re.findall(r'background(?:-image)?\s*:\s*url\(["\']?([^"\')]+)', t, re.I)
    out += re.findall(r'<meta[^>]+(?:og:image|twitter:image)[^>]+content=["\']([^"\']+)', t, re.I)
    res, seen = [], set()
    for x in out:
        x = urllib.parse.urljoin(base, html.unescape(x).strip())
        if x.startswith('http://'): x = 'https://' + x[7:]
        if not x.startswith('https://') or not re.search(r'\.(jpe?g|webp|png)(\?|$|/)|wixstatic|squarespace-cdn|wsimg|cloudinary|imgix', x, re.I): continue
        if BAD.search(x.rsplit('/', 2)[-1] if 'wixstatic' not in x else '') or SKIP2.search(urllib.parse.urlparse(x).netloc): continue
        k = re.sub(r'[-_]\d+x\d+(?=\.)|\?.*$', '', x)
        if k not in seen: seen.add(k); res.append(x)
    return res
def one(key, name, u, tmp, avoid=()):
    if not u or SKIP2.search(u): return key, {'name': name, 'skip': 'social or excluded'}
    try:
        fin, body = get(u); t = body.decode('utf-8', 'replace')
        if SKIP2.search(fin): return key, {'name': name, 'skip': 'redirects to social'}
        host = urllib.parse.urlparse(fin).netloc
        pages = [(fin, t)]
        links = []
        for h, lab in re.findall(r'<a[^>]+href=["\']([^"\'#]+)["\'][^>]*>(.*?)</a>', t, re.I | re.S):
            full = urllib.parse.urljoin(fin, html.unescape(h))
            if urllib.parse.urlparse(full).netloc == host and MORE.search(h + ' ' + re.sub(r'<[^>]+>', '', lab)) and full not in links and full.rstrip('/') != fin.rstrip('/') and not re.search(r'\.(pdf|jpe?g|png)$', full, re.I): links.append(full)
        for l in links[:3]:
            try: f2, b2 = get(l); pages.append((f2, b2.decode('utf-8', 'replace')))
            except Exception: pass
        cands = []
        for pg, tx in pages:
            for x in imgs(tx, pg):
                if x not in [c[0] for c in cands] and x not in avoid: cands.append((x, pg))
        got = []; hashes = set()
        for src, pg in cands[:40]:
            if len(got) >= MAXN: break
            try: _, raw = get(src, 9000000); im = Image.open(io.BytesIO(raw)); w, h = im.size
            except Exception: continue
            if w < MINW or h < MINW * .56 or not (1.15 <= w / h <= 2.4): continue
            th = im.convert('RGB').resize((240, 150)); hsh = hashlib.md5(th.resize((16, 10)).tobytes()).hexdigest()
            if hsh in hashes: continue
            px = list(th.resize((24, 15)).getdata()); flat = sum(1 for p in px if max(p) - min(p) < 12 and (max(p) > 235 or max(p) < 25)) / len(px)
            if flat > .55: continue                                  # mostly white or black: a logo or text panel
            hashes.add(hsh); fn = f'{re.sub(r"[^A-Za-z0-9]+", "-", key)[:60]}-{len(got)}.jpg'; th.save(f'{tmp}/{fn}', quality=72)
            got.append({'src': src, 'page': pg, 'credit': re.sub(r'^www\.', '', host), 'w': w, 'h': h, 'thumb': fn})
        return key, ({'name': name, 'site': fin, 'cands': got} if got else {'name': name, 'skip': f'no large picture among {len(cands)}'})
    except Exception as x: return key, {'name': name, 'skip': f'{type(x).__name__}: {str(x)[:80]}'}
if __name__ == '__main__':
    tmp = sys.argv[2]; which = sys.argv[3] if len(sys.argv) > 3 else 'food'
    D = json.load(open('../docs/lake-data.json')); det = json.load(open('../docs/place-details.json')).get('places', {})
    fp = json.load(open('food_photos.json')); pp = json.load(open('place_photos.json')); ep = json.load(open('event_photos.json'))
    have = set(fp['photos']) | set(pp['photos']); old = {**json.load(open('food_photos_found.json'))['found'], **json.load(open('place_photos_found.json'))['found']}
    refused = {k for k, v in old.items() if v.get('skip', '').startswith('HTTPError')}      # said no last time: leave them be
    jobs = []
    if which == 'events':
        ev = json.load(open('../docs/events.json')); today = str(datetime.date.today()); seen = set()
        for x in ev['events'] + ev.get('markets', []):
            if x['n'] in ep['photos'] or not x.get('url') or (x.get('d1') or x.get('d0') or '9') < today or x['n'] in seen: continue
            seen.add(x['n']); jobs.append((x['n'], x['n'], x['url'], ()))
    else:
        cats = {'food': ('food',), 'place': ('nature', 'water', 'stay', 'community'), 'shops': ('shops',)}[which]
        for p in D['pois']:
            u = det.get(p['id'], {}).get('url') or p.get('url')
            if p['cat'] in cats and u and p.get('facts') and p['id'] not in have and p['id'] not in refused:
                jobs.append((p['id'], p['name'], u, (old.get(p['id'], {}).get('src'),)))
    with cf.ThreadPoolExecutor(10) as ex: R = dict(ex.map(lambda j: one(j[0], j[1], j[2], tmp, j[3]), jobs))
    out = f'more_photos_found_{which}.json'; json.dump({'checked': str(datetime.date.today()), 'found': R}, open(out, 'w'), indent=1)
    import collections
    print(len(jobs), 'sites', sum(1 for v in R.values() if 'cands' in v), 'with candidates', sum(len(v.get('cands', [])) for v in R.values()), 'thumbnails')
    print(collections.Counter(v.get('skip', 'ok').split(':')[0][:30] for v in R.values()).most_common(8))
