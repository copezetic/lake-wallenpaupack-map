"""Preview images for places other than restaurants (things to do, on the water, places to stay), found the same way as
build_food_photos.py: the picture each place's own site nominates, shown from their address with credit, never copied.
Usage: build_place_photos.py fetch <tmpdir>   (writes place_photos_found.json for review; place_photos.json is the reviewed set)"""
import json, sys, datetime, collections, concurrent.futures as cf
from build_food_photos import one
if __name__ == '__main__':
    tmp = sys.argv[2]
    P = [p for p in json.load(open('../docs/lake-data.json'))['pois'] if p['cat'] in ('nature', 'water', 'stay') and p.get('url')]
    with cf.ThreadPoolExecutor(12) as ex: R = dict(ex.map(lambda p: one(p, tmp), P))
    for p in P:
        if 'src' in R[p['id']]: R[p['id']]['cat'] = p['cat']; R[p['id']]['kind'] = p.get('kind', '')
    json.dump({'checked': str(datetime.date.today()), 'found': R}, open('place_photos_found.json', 'w'), indent=1)
    print(len(P), 'sites', sum(1 for v in R.values() if 'src' in v), 'images')
    print(collections.Counter(v.get('skip', 'ok').split(':')[0].split(' ')[0] for v in R.values()))
