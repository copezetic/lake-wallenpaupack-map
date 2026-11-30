"""Fairways of a golf course from public aerial photography (PASDA layer NAIP2022WEB, leaf-off): the mown grass is the only
bright green on the picture. Used where the mapped course outline is a rough shape taking in a whole neighbourhood.
Writes golf_fairways.json {osm way id: [[lat, lon] rings]} that build.py uses in place of the mapped outline, and a check picture."""
import json, os, urllib.request, numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi
from shapely.geometry import box, MultiPolygon
from shapely.ops import unary_union
SVC = 'https://imagery.pasda.psu.edu/arcgis/rest/services/pasda/NAIP2022WEB/MapServer/export'
SITES = [{'id': 'paupack-hills-golf', 'way': 1570479105, 'bbox': (-75.2495, 41.3600, -75.2240, 41.3792), 'size': (2130, 2134),
          'clip': (-75.2480, 41.3608, -75.2252, 41.3763),             # clip keeps the airstrip and marina lawns to the north out
          'drop': [(-75.2318, 41.3748)]}]                           # a stand of pines the colour test takes for grass
out = {}
for s in SITES:
    f = f"aerial/{s['id']}.jpg"; bb = s['bbox']; W, H = s['size']
    if not os.path.exists(f):
        u = f"{SVC}?bbox={bb[0]},{bb[1]},{bb[2]},{bb[3]}&bboxSR=4326&imageSR=4326&size={W},{H}&format=jpg&f=image"
        open(f, 'wb').write(urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'lake-map-build/1.0'}), timeout=120).read())
    im = Image.open(f).convert('RGB'); a = np.asarray(im).astype(np.float32); r, g, b = a[..., 0], a[..., 1], a[..., 2]
    m = (bb[3] - bb[1]) * 110574 / H                                   # metres per pixel
    grass = (g > r + 4) & (g > b + 22) & (g > 88)                     # bright mown green; pines are dark, lawns in April are brown
    grass = ndi.binary_closing(grass, iterations=int(6 / m)); grass = ndi.binary_opening(grass, iterations=int(4 / m))
    c = s['clip']; ys, xs = np.mgrid[0:H, 0:W]; lon = bb[0] + xs / W * (bb[2] - bb[0]); lat = bb[3] - ys / H * (bb[3] - bb[1])
    grass &= (lon > c[0]) & (lon < c[2]) & (lat > c[1]) & (lat < c[3])
    lab, n = ndi.label(grass); sz = ndi.sum(grass, lab, range(1, n + 1))
    grass = np.isin(lab, [i + 1 for i, q in enumerate(sz) if q * m * m > s.get('minA', 2500)])
    boxes = []
    for y in range(H):
        d = np.diff(np.concatenate(([0], grass[y].view(np.int8), [0]))); st = np.where(d == 1)[0]; en = np.where(d == -1)[0]
        boxes += [box(x0, y, x1, y + 1) for x0, x1 in zip(st, en)]
    u = unary_union(boxes).buffer(14 / m).buffer(-6 / m).simplify(4 / m)   # 8 m of rough round the mown grass; joins tee to fairway to green
    from shapely.geometry import Point
    px = lambda lo, la: Point((lo - bb[0]) / (bb[2] - bb[0]) * W, (bb[3] - la) / (bb[3] - bb[1]) * H)
    u = unary_union([q for q in (u.geoms if isinstance(u, MultiPolygon) else [u]) if not any(q.distance(px(*d)) < 30 / m for d in s.get('drop', []))])
    rings = [[[round(bb[3] - y / H * (bb[3] - bb[1]), 6), round(bb[0] + x / W * (bb[2] - bb[0]), 6)] for x, y in q.exterior.coords]
             for q in (u.geoms if isinstance(u, MultiPolygon) else [u])]
    out[str(s['way'])] = rings
    ov = im.copy(); d = ImageDraw.Draw(ov)
    for p in rings: d.line([((lo - bb[0]) / (bb[2] - bb[0]) * W, (bb[3] - la) / (bb[3] - bb[1]) * H) for la, lo in p], fill=(255, 0, 255), width=3)
    ov.save(f"aerial/{s['id']}_check.jpg", quality=85)
    print(s['id'], len(rings), 'pieces', sum(len(p) for p in rings), 'points', round(u.area * m * m / 4047), 'acres')
json.dump(out, open('golf_fairways.json', 'w'))
