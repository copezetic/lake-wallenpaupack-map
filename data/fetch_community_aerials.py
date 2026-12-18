"""Fetch public 2008 and 2024 USDA FSA NAIP imagery via PASDA at two display sizes.
Run only to refresh missing files. Coordinates are map anchors, not boundaries.
Each request is a geographic export, with no image edits or labels applied.
"""
import json, re, time
from pathlib import Path
from urllib.request import Request, urlopen
from concurrent.futures import ThreadPoolExecutor

DOCS = Path(__file__).resolve().parents[1] / 'docs'
OUT = DOCS/'img/communities'
SERVICE = 'https://imagery.pasda.psu.edu/arcgis/rest/services/pasda/NAIP2024/MapServer/export'
# Offsets in metres east and north from each anchor, then width in metres.
VIEWS = {
    'new-salem':(100, 20, 920),
    'big-woods-two':(80, 70, 1120),
    'beechwood-cove':(0, 135, 930),
    'the-forest-lake-club':(-430, 60, 1600),
    'rustic-acres-mobile-home-community':(-262, -40, 510),
    'sterling-shores':(-45, 305, 830),
    'bear-ridge-2':(100,140,910), 'bear-ridge-estates':(-150,-255,920),
    'blue-heron-development':(-100, 55, 1220), 'hunters-ridge':(60,110,1300),
    'indian-rocks':(-60, -150, 1170), 'lake-wallenpaupack-estates':(-140,100,1630),
    'boulder-point':(-50,120,1160), 'rockledge':(-115,0,1050),
    'tanglwood-lakes':(1250, 900, 2350), 'tanglwood-north':(-80,-170,1450),
    'the-escape':(-80, 580, 2600), 'the-hideout':(-485, -590, 2960),
    'wallenpaupack-lake-estates':(270, 285, 1660), 'woodlyn-shores':(-50,220,1550),
}

def sites():
    d=json.loads((DOCS/'lake-data.json').read_text())
    m=d['meta']
    seen=set()
    for t in d['towns']:
        if t.get('k')!='community' and not t.get('a'): continue
        slug=re.sub('[^a-z0-9]+','-',t['n'].lower()).strip('-')
        if slug in seen: continue
        seen.add(slug)
        x,y,width=VIEWS.get(slug,(0,0,1060))
        lat=m['lat0']+(y-t['z'])/m['kz']
        lon=m['lon0']+(x+t['x'])/m['kx']
        dx=width/2/m['kx']
        dy=width*9/32/m['kz']
        yield slug,','.join(f'{v:.7f}' for v in [lon-dx,lat-dy,lon+dx,lat+dy])

def fetch(job):
    slug,box,w,year=job
    service=SERVICE if year==2024 else SERVICE.replace('NAIP2024','NAIP2008_WEB')
    path=OUT/(slug+('-2008' if year==2008 else '-sm' if w==352 else '')+'.jpg')
    if path.exists():return
    url=f'{service}?bbox={box}&bboxSR=4326&imageSR=3857&size={w},{w*9//16}&format=jpg&f=image'
    try:
        with urlopen(Request(url,headers={'User-Agent':'WallyMap community guide/1.0'}),timeout=85) as response:
            data=response.read()
        if not data.startswith(b'\xff\xd8') or not data.endswith(b'\xff\xd9'):raise ValueError('Invalid JPEG')
        path.write_bytes(data)
        print(path.name,len(data),flush=True)
    except Exception as exc:
        print('FAILED',path.name,exc,flush=True)
        return path.name
    finally:time.sleep(.6)

if __name__=='__main__':
    OUT.mkdir(parents=True,exist_ok=True)
    with ThreadPoolExecutor(4) as pool:
        missing=list(filter(None,pool.map(fetch,((s,b,w,year) for year,w in [(2024,352),(2024,896),(2008,896)] for s,b in sites()))))
    if missing:raise SystemExit(f'Missing {missing}')
