"""Gas prices panel: docs/gas.json.

  build_gas.py          rebuild from what is on disk
  build_gas.py fetch    first download this week's regional averages from the U.S. Energy Information Administration

Station prices are NOT scraped from anywhere (GasBuddy and the like forbid it). The regional average is federal, public-domain
data. A price for one station only appears if somebody reported it: add it to gas_prices.json by hand, with the date and who said so.
"""
import json, sys, os, datetime
from pathlib import Path
from fuel_series import atomic, load
avg = load('fetch' in sys.argv, datetime.date.today())
from curation import road_stations
keep = road_stations()
addr = lambda p: dict(p.get('facts', [])).get('Address', '')
PR = {r['poi']: r for r in json.load(open('gas_prices.json'))} if os.path.exists('gas_prices.json') else {}
BO = json.load(open('../docs/boating.json'))
docks = [dict(poi=i['poi'], n=i['n'], url=i.get('url')) for s in BO['sections'] if s['title'] == 'Fuel on the water' for i in s['items']]
API = open('gas_api.txt').read().strip() if os.path.exists('gas_api.txt') else ''      # the price-report service, once it is deployed (worker/)
out = {'api': API, 'updated': datetime.date.today().isoformat(), 'avg': avg, 'area': 'Central Atlantic states',
       'source': {'n': 'U.S. Energy Information Administration, weekly retail prices', 'u': 'https://www.eia.gov/petroleum/gasdiesel/'},
       'stations': [dict(poi=p['id'], n=p['name'], a=addr(p), **({'price': PR[p['id']]} if p['id'] in PR else {})) for p in keep],
       'docks': [dict(d, **({'price': PR[d['poi']]} if d['poi'] in PR else {})) for d in docks]}
atomic(Path('../docs/gas.json'), json.dumps(out, indent=1).encode())
print(len(out['stations']), 'stations', len(docks), 'fuel docks', avg)
