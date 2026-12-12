"""The terrain heights, packed small. The page used to get them inside lake-data.json as plain 16-bit numbers, which barely
compress and made up most of a 5.7 MB download. Here each height is stored as its difference from what its neighbours
predict (left + above - above-left), low bytes first and then high bytes, which the web server's gzip squeezes far better.

  ../docs/dem-full.json   every sample, for wide screens
  ../docs/dem-half.json   half the samples each way over the same ground, for phones

Each is {"w", "h", "d"}: d is base64 of w*h low bytes then w*h high bytes. index.html undoes it in unpackDem().
build.py calls write(); run this file on its own to repack from a lake-data.json that still carries 'dem'
(add --strip to then take 'dem' out of lake-data.json).
"""
import base64, json, os, sys
import numpy as np

def pack(a):
    a = np.asarray(a).astype(np.int32)
    p = np.zeros_like(a); p[:, 1:] += a[:, :-1]; p[1:, :] += a[:-1, :]; p[1:, 1:] -= a[:-1, :-1]
    b = ((a - p) & 0xFFFF).astype('<u2').tobytes()
    return {'w': int(a.shape[1]), 'h': int(a.shape[0]), 'd': base64.b64encode(b[0::2] + b[1::2]).decode()}

def unpack(f):
    n = f['w'] * f['h']; b = np.frombuffer(base64.b64decode(f['d']), dtype=np.uint8)
    r = (b[:n].astype(np.int64) | (b[n:].astype(np.int64) << 8)).reshape(f['h'], f['w'])
    return (np.cumsum(np.cumsum(r, axis=0), axis=1) & 0xFFFF).astype(np.int32)   # the predictor is a 2D running sum

def half(a):
    """Half the samples each way, covering exactly the same ground (first and last samples stay on the edges)."""
    a = np.asarray(a).astype(float); H, W = a.shape; h, w = H // 2, W // 2
    ys = np.linspace(0, H - 1, h); xs = np.linspace(0, W - 1, w)
    y0 = np.floor(ys).astype(int); x0 = np.floor(xs).astype(int); y1 = np.minimum(y0 + 1, H - 1); x1 = np.minimum(x0 + 1, W - 1)
    fy = (ys - y0)[:, None]; fx = (xs - x0)[None, :]
    o = (a[y0][:, x0] * (1 - fx) + a[y0][:, x1] * fx) * (1 - fy) + (a[y1][:, x0] * (1 - fx) + a[y1][:, x1] * fx) * fy
    return np.rint(o).astype(np.int32)

def write(dem_u16, site):
    """dem_u16: 2D array of heights in tenths of a metre above the lowest point."""
    for name, a in (('dem-full.json', dem_u16), ('dem-half.json', half(dem_u16))):
        f = pack(a); assert np.array_equal(unpack(f), np.asarray(a).astype(np.int32))
        dst = os.path.join(site, name); json.dump(f, open(dst, 'w'), separators=(',', ':'))
        print('wrote', name, f['w'], 'x', f['h'], os.path.getsize(dst) // 1024, 'KB')

if __name__ == '__main__':
    site = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'docs'); src = os.path.join(site, 'lake-data.json')
    raw = open(src).read(); D = json.loads(raw)
    if 'dem' not in D: sys.exit('lake-data.json carries no dem; run build.py instead')
    m = D['meta']; write(np.frombuffer(base64.b64decode(D['dem']), dtype='<u2').reshape(m['demH'], m['demW']), site)
    if '--strip' in sys.argv:
        i = raw.index('"dem":"'); j = raw.index('"', i + 7); assert raw[j + 1] == ','
        out = raw[:i] + raw[j + 2:]; assert {k: v for k, v in D.items() if k != 'dem'} == json.loads(out)
        open(src, 'w').write(out); print('lake-data.json without dem:', len(out) // 1024, 'KB')
