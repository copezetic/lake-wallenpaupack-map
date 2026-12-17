"""Apply the same corrections as discovery.js before generating HTML."""
import re

def curated(D, DETAILS):
    excluded = set(DETAILS.get('redirects', {})) | {k for k,r in DETAILS.get('retired', {}).items() if not r.get('keepPin')}
    POIS = [p for p in D['pois'] if p['id'] not in excluded]
    for extra in DETAILS.get('additional', []):
        if any(p['id']==extra['id'] for p in POIS): raise ValueError('Duplicate ID '+extra['id'])
        POIS.append(extra.copy())
    for p in POIS:
        if p.get('url') and re.match(r'^[\w.-]+\.[a-z]+(?:/|$)',p['url'],re.I):
            p['url']='https://'+p['url']
        detail = DETAILS.get('places', {}).get(p['id'], {})
        facts = dict(p.get('facts', []))
        for k, v in detail.get('facts', {}).items():
            if v is None: facts.pop(k, None)
            else: facts[k] = v
        if 'dlat' in detail or 'dlon' in detail or 'x' not in p:
            lat,lon = detail.get('dlat',p['dlat']),detail.get('dlon',p['dlon'])
            m = D['meta']
            p['x'] = round((lon-m['lon0'])*m['kx'], 1)
            p['z'] = round(-(lat-m['lat0'])*m['kz'], 1)
        p.update(detail); p['facts'] = list(facts.items())
    return POIS


def road_stations():
    """Shared by the gas guide and Essentials. Place redirects resolve duplicate
    records without dropping different businesses on the same block."""
    import json
    from pathlib import Path
    docs = Path(__file__).resolve().parent.parent / 'docs'
    points = curated(json.loads((docs / 'lake-data.json').read_text()),
                     json.loads((docs / 'place-details.json').read_text()))
    def has_pumps(p):
        facts = dict(p.get('facts', []))
        if re.search(r'Pueblo|Grand Junction', facts.get('Address', ''), re.I):
            return False
        return (p['kind'] in ('Gas station', 'Fuel') or
                (p['kind'] == 'Convenience store' and bool(facts.get('Fuel'))))
    return sorted(filter(has_pumps, points), key=lambda p: (p['name'].casefold(), p['id']))
