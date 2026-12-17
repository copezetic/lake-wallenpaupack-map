"""Gas prices panel: docs/gas.json.

  build_gas.py          rebuild from what is on disk
  build_gas.py fetch    first download this week's regional averages from the U.S. Energy Information Administration

Station prices are NOT scraped from anywhere (GasBuddy and the like forbid it). The regional average is federal, public-domain
data. A price for one station only appears if somebody reported it: add it to gas_prices.json by hand, with the date and who said so.
"""
import json, sys, os, datetime, urllib.request
SER = {'regular': 'EMM_EPMR_PTE_R1Y_DPG', 'diesel': 'EMD_EPD2D_PTE_R1Y_DPG'}          # Central Atlantic (PADD 1B): NY, NJ, PA, DE, MD, DC
os.makedirs('market', exist_ok=True)
if 'fetch' in sys.argv:
    for k, s in SER.items():
        rq = urllib.request.Request(f'https://www.eia.gov/dnav/pet/hist_xls/{s}w.xls', headers={'User-Agent': 'Mozilla/5.0'})
        open(f'market/eia_{k}.xls', 'wb').write(urllib.request.urlopen(rq, timeout=60).read())
import xlrd
avg = {}
for k in SER:
    b = xlrd.open_workbook(f'market/eia_{k}.xls'); s = b.sheet_by_index(1)
    rows = [(xlrd.xldate_as_datetime(s.cell_value(r, 0), b.datemode).date(), s.cell_value(r, 1)) for r in range(3, s.nrows) if s.cell_value(r, 1) != '']
    d, v = rows[-1]; yr = min(rows, key=lambda x: abs((x[0] - (d - datetime.timedelta(days=364))).days))
    avg[k] = {'price': round(v, 3), 'week': d.isoformat(), 'lastWeek': round(rows[-2][1], 3), 'yearAgo': round(yr[1], 3)}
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
json.dump(out, open('../docs/gas.json', 'w'), indent=1)
print(len(out['stations']), 'stations', len(docks), 'fuel docks', avg)
