"""Corrections to categories supplied by the service and essentials imports."""

# Addresses from Wayne Memorial, 2026-12-17. Keep emergency and walk-in care
# separate. Retain only locations with both a street address and a map point.
# https://www.wmh.org/emergency-department/
# https://www.wmh.org/urgent-care/
# https://www.wmh.org/our-primary-care-offices/
HOSPITAL = dict(n='Wayne Memorial Hospital', a='601 Park Street, Honesdale',
                lat=41.576041, lon=-75.260029, ph='+15702538100',
                url='https://www.wmh.org/emergency-department/')
WALK_IN = [
    dict(n='Hamlin Walk-in Care', a='543 Easton Turnpike, Hamlin', lat=41.40114, lon=-75.39848,
         url='https://www.wmh.org/urgent-care/'),
    dict(n='Lake Region Walk-in Care', a='273 Grandview Avenue, Honesdale', lat=41.55367, lon=-75.23597,
         ph='+15703904545', url='https://www.wmh.org/urgent-care/'),
]


def correct_services(groups):
    excluded = {'Dementia Prevention Center', 'Honesdale Anesthesia', 'High Knob Fire Tower',
                'Hamlin Urgent Care', 'Lake Region Urgent Care', 'Lake Region Walk-in Care',
                'Pike County Medical Center', 'Wayne Memorial Hospital'}
    result = {k: [] for k in groups}
    for name, items in groups.items():
        for it in items:
            if name == 'Emergency services' and it['n'] in excluded:
                continue
            category = name
            if it['n'] == 'Halo Hauling' and name == 'Septic, wells and water':
                category = 'Trash and recycling'
            if it['n'] == 'Camp Cayuga' and name == 'Builders, roofers and repairs':
                category = 'Summer camps'
                it = dict(it, url='https://www.campcayuga.com/')
            result.setdefault(category, []).append(it)
    result['Emergency services'].append(HOSPITAL.copy())
    result['Walk-in care'] = WALK_IN
    return result


def correct_essentials(groups):
    # Pharmacies now come from the same corrected place pins as the guide.
    groups = [g for g in groups if g['t'] not in ('Hospital and urgent care', 'Hospital and walk-in care', 'Pharmacy', 'Gas')]
    from curation import road_stations
    gas = []
    for p in road_stations():
        facts = dict(p['facts'])
        it = dict(n=p['name'], lat=p['dlat'], lon=p['dlon'])
        if facts.get('Address'): it['a'] = facts['Address']
        if facts.get('Phone'): it['ph'] = facts['Phone']
        if facts.get('Hours') == '24/7': it['h'] = 'Open 24 hours'
        gas.append(it)
    groups.insert(0, {'t': 'Gas', 'items': gas})
    return [{'t': 'Hospital and walk-in care',
             'items': [dict(HOSPITAL, er=True, h='Open 24 hours'), *WALK_IN]}, *groups]
