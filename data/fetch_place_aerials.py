"""Fetch unedited USDA NAIP 2024 area views from PASDA, using public map anchors.
Run after build_seo.py. Only fetch missing exports, then rebuild SEO and offline files.
The photo is context, never a storefront photo, business logo or property boundary.
"""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request, urlopen
import json, math, time

ROOT = Path(__file__).resolve().parents[1] / 'docs'
OUT = ROOT / 'img' / 'place-areas'
SERVICE = 'https://imagery.pasda.psu.edu/arcgis/rest/services/pasda/NAIP2024/MapServer/export'
def read(name):
    return json.loads((ROOT / (name+'.json')).read_text())

def targets():
    # Directory and service overrides are present only in the generated profiles.
    pins = {p['id']:p for p in read('lake-data')['pois'] + read('profiles')['places']}
    updates = read('place-details')['places']
    slugs = read('place/index')
    approved = json.loads(Path(__file__).with_name('place_areas.json').read_text())
    for pid, raw in pins.items():
        p = {**raw, **updates.get(pid,{})}
        if pid not in slugs or pid not in approved: continue
        lat, lon = p['dlat'], p['dlon']
        if approved[pid] != [lat,lon]: raise ValueError('Review moved pin '+pid)
        if not (41.2 < lat < 41.8 and -75.6 < lon < -74.98): raise ValueError(pid)
        # Wider context for marinas, parks, farms and lodging, closer for storefronts.
        width = 520 if p['cat'] in ('nature','stay','water') else 255
        dx = width / (2 * 111320 * math.cos(math.radians(lat)))
        dy = width * 9 / (32 * 111320)
        bbox = ','.join(f'{v:.7f}' for v in (lon-dx,lat-dy,lon+dx,lat+dy))
        params = dict(bbox=bbox,bboxSR=4326,imageSR=3857,size='512,288',format='jpg',f='image')
        yield slugs[pid], SERVICE + '?' + urlencode(params, safe=',')

def fetch(job):
    slug, url = job
    out = OUT / (slug + '.jpg')
    if out.exists(): return
    for attempt in range(3):
        try:
            req = Request(url, headers={'User-Agent':'WallyMap area guide/1.0 (+https://wallymap.com)'})
            with urlopen(req, timeout=45) as response: data = response.read()
            if not data.startswith(b'\xff\xd8') or not data.endswith(b'\xff\xd9'): raise ValueError('Invalid JPEG')
            out.write_bytes(data)
            return
        except (ValueError, OSError) as ex:
            if attempt==2 or getattr(ex,'code',0) in (401,403,429):
                print(slug, ex, flush=True)
                return
            time.sleep(3*(attempt+1))

if __name__ == '__main__':
    OUT.mkdir(exist_ok=True, parents=True)
    with ThreadPoolExecutor(3) as pool:
        for i,_ in enumerate(pool.map(fetch,targets()),1):
            if i%40==0: print('Checked', i, flush=True)
