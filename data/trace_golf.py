"""Golf courses from public aerial photography (PASDA layer NAIP2022WEB, leaf-off): the mown grass is the only bright green on
the picture and the bunkers the only white inside it. Used because the mapped course outlines are rough shapes that take in woods,
houses or a whole neighbourhood. Writes golf_fairways.json {osm way id: {'fair': rings, 'sand': rings}} (rings of [lat, lon]) that
build.py uses in place of the mapped outline, and aerial/golf-<way>_check.jpg to check by eye (magenta grass, cyan sand)."""
import json, os, math, urllib.request, numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi
from shapely.geometry import box, MultiPolygon, Polygon, Point
from shapely.ops import unary_union
from shapely.prepared import prep
SVC = 'https://imagery.pasda.psu.edu/arcgis/rest/services/pasda/NAIP2022WEB/MapServer/export'
# pad: metres beyond the mapped outline where grass still counts (holes the outline misses); drop: [lat, lon] of things that are not course
SITES = [{'way': 1570479105, 'pad': 60, 'north': 41.3763, 'drop': [(41.3748, -75.2318)]},          # Paupack Hills: airstrip to the north, a stand of pines
         {'way': 689050736, 'pad': 330, 'bright': 0.95, 'dropf': [(.27, .16), (.23, .25), (.6, .13), (.76, .14), (.04, .34), (.27, .88)]},   # dropf: the resort's sports fields and lawns, as fractions of the photo
         #                                                      # Woodloch Springs: holes west and south of the outline
         {'way': 432624706, 'pad': 0}, {'way': 785127806, 'pad': 0}, {'way': 1549780615, 'pad': 0, 'dropf': [(.35, .91)]}, {'way': 206819338, 'pad': 0}]
from shapely.geometry import shape
from shapely.strtree import STRtree
ROOFS = [shape(json.loads(l)['geometry']) for l in open('buildings.geojsonl')]; RT = STRtree(ROOFS)      # white roofs on a lawn look like bunkers
osm = json.load(open('osm_water.json'))['elements']; N = {e['id']: e for e in osm if e['type'] == 'node'}; WAY = {e['id']: e for e in osm if e['type'] == 'way'}
def poly_of(mask, m, grow, shrink, simp, H):
    boxes = []
    for y in range(H):
        d = np.diff(np.concatenate(([0], mask[y].view(np.int8), [0]))); st = np.where(d == 1)[0]; en = np.where(d == -1)[0]
        boxes += [box(x0, y, x1, y + 1) for x0, x1 in zip(st, en)]
    u = unary_union(boxes).buffer(grow / m).buffer(-shrink / m).simplify(simp / m) if boxes else Polygon()
    return [q for q in (u.geoms if isinstance(u, MultiPolygon) else [u]) if not q.is_empty]
out = {}
for s in SITES:
    pts = [(N[n]['lon'], N[n]['lat']) for n in WAY[s['way']]['nodes']]; lat0 = pts[0][1]
    kx, kz = 111320 * math.cos(math.radians(lat0)), 110574; pad = s['pad'] + 40
    lo, la = [p[0] for p in pts], [p[1] for p in pts]; bb = (min(lo) - pad / kx, min(la) - pad / kz, max(lo) + pad / kx, max(la) + pad / kz)
    wm, hm = (bb[2] - bb[0]) * kx, (bb[3] - bb[1]) * kz; sc = min(1.25, 2400 / max(wm, hm)); W, H = int(wm * sc), int(hm * sc); m = 1 / sc
    f = f"aerial/golf-{s['way']}-t.jpg"
    if not os.path.exists(f):
        u = f"{SVC}?bbox={bb[0]},{bb[1]},{bb[2]},{bb[3]}&bboxSR=4326&imageSR=4326&size={W},{H}&format=jpg&f=image"
        open(f, 'wb').write(urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'lake-map-build/1.0'}), timeout=180).read())
    im = Image.open(f).convert('RGB'); a = np.asarray(im).astype(np.float32); r, g, b = a[..., 0], a[..., 1], a[..., 2]
    px = lambda lon, lat: ((lon - bb[0]) / (bb[2] - bb[0]) * W, (bb[3] - lat) / (bb[3] - bb[1]) * H)
    ll = lambda x, y: [round(bb[3] - y / H * (bb[3] - bb[1]), 6), round(bb[0] + x / W * (bb[2] - bb[0]), 6)]
    lim = Image.new('1', (W, H)); ImageDraw.Draw(lim).polygon([px(*p) for p in pts], fill=1); lim = np.asarray(lim)
    if s['pad']: lim = ndi.binary_dilation(lim, iterations=int(s['pad'] / m))
    if s.get('north'): lim = lim & (np.arange(H)[:, None] > px(bb[0], s['north'])[1])
    med = float(np.median(g))                                          # the photo tiles differ in exposure, so the tests scale with it
    grass = (g > r + 4) & (g - b > 0.34 * g) & (g > s.get('bright', 0.81) * med)       # bright mown green; pines are dark, the woods in April are brown
    sandp = (np.minimum(np.minimum(r, g), b) > min(205, 0.85 * np.percentile(g, 99))) & (a.max(2) - a.min(2) < 45)          # white sand
    raw = grass & lim
    grass = ndi.binary_closing(grass, iterations=int(6 / m)); grass = ndi.binary_opening(grass, iterations=int(4 / m)) & lim
    lab, n = ndi.label(grass); sz = ndi.sum(grass, lab, range(1, n + 1))
    grass = np.isin(lab, [i + 1 for i, q in enumerate(sz) if q * m * m > 1500])
    fair = [q for q in poly_of(grass, m, 14, 6, 4, H) if not any(q.distance(Point(px(d[1], d[0]))) < 30 / m for d in s.get('drop', []))
            and not any(q.distance(Point(fx * W, fy * H)) < 20 / m for fx, fy in s.get('dropf', []))]
    U = prep(unary_union(fair)) if fair else None
    # bunkers: white patches the size of a bunker with grass nearly all the way round (roofs and car parks have not)
    sd = ndi.binary_opening(sandp, iterations=max(1, int(1.2 / m))); lab, n = ndi.label(sd); sand = np.zeros_like(sd)
    for i, sl in enumerate(ndi.find_objects(lab)):
        comp = lab[sl] == i + 1; area = comp.sum() * m * m
        if not 25 <= area <= 1200 or comp.mean() < 0.3: continue        # bunker-sized and compact: cart paths are long and thin
        y0, x0 = max(0, sl[0].start - 8), max(0, sl[1].start - 8); win = (slice(y0, sl[0].stop + 8), slice(x0, sl[1].stop + 8))
        c2 = lab[win] == i + 1; ring = ndi.binary_dilation(c2, iterations=int(5 / m)) & ~ndi.binary_dilation(c2, iterations=1)
        if ring.sum() and (raw[win] & ring).sum() / ring.sum() > 0.35: sand[win] |= c2
    sandP = [q for q in poly_of(sand, m, 1.5, 0.5, 1, H) if U and U.intersects(q.buffer(10 / m))]
    geo = lambda q: Polygon([(bb[0] + x / W * (bb[2] - bb[0]), bb[3] - y / H * (bb[3] - bb[1])) for x, y in q.exterior.coords])
    sandP = [q for q in sandP if not any(ROOFS[i].intersects(geo(q)) for i in RT.query(geo(q)))]
    ring = lambda c: [ll(x, y) for x, y in c.coords]                     # a fairway piece is its outer ring, then any woods it encloses
    out[str(s['way'])] = {'fair': [[ring(q.exterior)] + [ring(i) for i in q.interiors if Polygon(i).area * m * m > 1500] for q in fair], 'sand': [ring(q.exterior) for q in sandP]}
    ov = im.copy(); d = ImageDraw.Draw(ov)
    for q in fair:
        d.line(list(q.exterior.coords), fill=(255, 0, 255), width=3)
        for i in q.interiors:
            if Polygon(i).area * m * m > 1500: d.line(list(i.coords), fill=(255, 140, 0), width=3)
    for q in sandP: d.line(list(q.exterior.coords), fill=(0, 255, 255), width=2)
    d.line([px(*p) for p in pts], fill=(255, 255, 0), width=1)
    ov.save(f"aerial/golf-{s['way']}_check.jpg", quality=85); ov.thumbnail((1100, 1100)); ov.save(os.environ.get('TMPDIR', '/tmp') + f"/c{s['way']}.jpg", quality=78)
    print(s['way'], WAY[s['way']]['tags'].get('name'), '|', len(fair), 'pieces', round(sum(q.area for q in fair) * m * m / 4047), 'acres |', len(sandP), 'bunkers', f'{m:.2f} m/px')
json.dump(out, open('golf_fairways.json', 'w'))
