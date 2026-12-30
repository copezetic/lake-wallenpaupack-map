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
         ph='+15706899965', url='https://wmchc.net/locations/hamlin-walk-in-care/'),
    dict(n='Lake Region Walk-in Care', a='273 Grandview Avenue, Honesdale', lat=41.55367, lon=-75.23597,
         ph='+15703904545', url='https://wmchc.net/locations/lake-region-walk-in-care/'),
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

# 2026-12-29. Only suppress the exact stale URL. If Overture supplies a
# replacement later it should pass through without altering the local listing.
# First group failed DNS twice. Others returned unrelated content or 404s.
STALE_SERVICE_URLS = {
    # Active domain registrations displaying ads or parked-domain notices.
    'https://claussconstruction.net',
    'http://www.pearenterprisesinc.com',
    'http://www.seelyvillefireco.com',
    'http://www.walkerwalker.com',
    'https://bordenlawfirm.com',
    'http://billpykus2802849-411538-sml-1.hibustudio.com/',
    'http://butlersdisposal.webs.com',
    'http://gouldsboroc52534396-372865.hibustudio.com/',
    'http://nepalockpa.com',
    'http://stacystier1landscaping.com/',
    'http://www.1stimpressionlandscape.com/',
    'http://www.burleinlaw.net',
    'http://www.countrymanhomeimprovementsllc.com/',
    'http://www.electricfortress.com',
    'http://www.fenstermacherandsons.com/',
    'http://www.grassrootslawnandlandscaping.net/',
    'http://www.plvfc.com',
    'http://www.stephenwargoflooring.com',
    'http://www.terrusoconstruction.webs.com',
    'http://www.topnepapainters.com',
    'https://abssepticdumpster.com',
    'https://cherryridgeequipmentsalesandservice.com/',
    'https://majestictileandflooring.com/',
    'https://remarkableplumbingheating.com/',
    'https://www.ahumadastowing.com/#!',
    'https://www.sralklaw.com/',
    'https://www.daviddulayhomes.com',
    'https://www.adamscable.com/',
    'https://polachecks.com',
    'http://www.sunrisewindowcleaning.com',
    'http://www.grotonfire.org',
    'http://chevron.com',
    'https://wlg-electric.business.site/',
    'http://www.mckayenterprises.com/',
    # Wrong city, unrelated referral networks or failed third-party directories.
    'http://www.jimbondplumbingheating.com/',
    # Chrome and the link checker both reported certificate errors.
    'https://www.dakanbuilds.com',
    'https://jmlpoconoslandscaping.com',
    'http://www.kinzingerhvacinc.com',
    'http://carbondaleveterinaryhospital1.placeweb.site',
    'http://yourlocalbusinessreviews.com/Lake-Ariel-PA/Portanova-s-Snow-Plowing-and-Lawn-Care-3820.html',
}
TROOP_R = 'https://www.pa.gov/agencies/psp/contact-psp/psp-troop-directory/troop-r'
# Routine office contacts. The emergency instructions remain separate.
# Carbondale Township's new address was matched by the Census geocoder.
SERVICE_CORRECTIONS = {
    # https://waynecountypalawyers.com/mary-moran-esq/ and the firm's contact page
    ('Howell and Howell Attorneys At Law', '109 9th St, Honesdale'): dict(
        n='Howell Moran, PLLC', a='109 Ninth Street, Honesdale', url='https://www.moranlawnepa.com/'),
    # The Wayne County office lists the local number separately from intake.
    ('Northern Pa Legal Svc', '925 Court St, Honesdale'): dict(
        n='North Penn Legal Services', ph='+18775157465', a='925 Court Street, Honesdale',
        url='https://www.nplspa.org/who-we-are/locations/honesdale-office.html'),
    ('Ridgeview Lawncare', 'Honesdale'): dict(
        ph='+15702907563', url='https://ridgeviewlawncare.com/contact/'),
    ('Walker and Walker', '364 Hamlin Hwy, Salem Twp'): dict(
        url='https://www.padisciplinaryboard.org/for-the-public/find-attorney/attorney-detail/65485'),
    ('Jamie Walsh Heating & Cooling', '58 Wayne St, Carbondale'): dict(
        url='https://www.jamiewalshplumbing.com/'),
    # https://www.bbb.org/us/pa/hawley/profile/home-builders/clauss-construction-llc-0241-235963373
    ('Clauss Construction Llc', '2591 Route 6 Ste 201, Hawley'): dict(ph='+15702261355'),
    # The firm's published Wayne County address is in the 1114 plaza.
    # https://dlplaw.com/tag/wayne-county-attorney/ . Use the main contact line.
    ('Dougherty Leventhal & Price', '25 Intervale Rd, Honesdale'): dict(
        a='1114 Texas Palmyra Highway, Honesdale', lat=41.55188, lon=-75.21867,
        ph='+15702255357', url='https://dlplaw.com/'),
    ('Gregory & Associates Pc', '307 Erie St, Honesdale'): dict(
        ph='+15702519960', url='https://www.padisciplinaryboard.org/for-the-public/find-attorney/attorney-detail/322692'),
    ('Law Offices Of Jeffrey S. Treat', '926 Court St, Honesdale'): dict(
        a='1018 Church Street, Honesdale', lat=41.575099, lon=-75.256006, ph='+15702531209',
        url='https://www.padisciplinaryboard.org/for-the-public/find-attorney/attorney-detail/37069'),
    ('R J Walker Co.', '2214 Route 6, Hawley'): dict(url='https://www.rjwalker.com/locations/'),
    # https://members.waynepikebia.com/members/member/dakan-enterprises-inc-honesdale-199889
    ('Dakan Enterprises', '3355 Lake Ariel Hwy, Honesdale'): dict(ph='+15702539010'),
    ('Pocono Fuels', '2203 Rte 6, Hawley'): dict(url='https://poconofuels.com/'),
    ('The Hideout Property Owners Association', '440 Stock Farm Rd, Lake Ariel'): dict(
        ph='+15706984100', url='https://www.hideoutassoc.com/Mobile/Contact_Us'),
    ('Farley & Weed, LLC', '2523 US-6, Hawley'): dict(url='https://www.farleyandbernathylaw.com/contact-us/'),
    ('New Wave Custom Woodwkg', '8 Riverside Dr, White Mills'): dict(
        n='New Wave Woodworking', lat=41.523974, lon=-75.204377, a='18 Riverside Drive, White Mills', ph='+15702518218',
        url='https://newwavewoodworking.com/site/contact-us/'),
    ('State Police', '14 Collan Park, Honesdale'): dict(
        n='PA State Police Honesdale Barracks', ph='+15702537126', url=TROOP_R),
    ('PA State Police Blooming Grove Barracks', '434 PA-402, Blooming Grove Twp'): dict(
        a='434 Route 402, Hawley', ph='+15702265718', url=TROOP_R),
    ('Carbondale Township Police Department', '729 Morse Ave, Carbondale'): dict(
        a='2 Meredith Street, Childs', ph='+15702816100', lat=41.55265, lon=-75.52878,
        url='https://carbondaletwp.com/police/'),
    ('Honesdale Police Department', '962 Main St, Honesdale'): dict(
        url='https://honesdaleborough.com/departments-and-services/police-department/'),
    ('Lords Valley Towing', '500 Pennsylvania 739, Lords Valley'): dict(
        url='https://www.lordsvalleytowing.net/visit-us', ph='+15707757391'),
    # The '- Wre' suffix is a data artefact, not part of the name.
    ('Koberlein Environmental Services - Wre', '188 Beach Lake Hwy, Honesdale'): dict(
        n='Koberlein Environmental Services'),
    ('Roadside Bistro', '1026 Main St, Newfoundland'): dict(
        ph='570-878-5043', url='https://www.bistroroadside.com/about/'),
}


def review_contacts(groups):
    # Waymart Milling is a feed store. The linked Wayco quarry is a separate
    # business. Keep this listing out of excavation and paving searches.
    for group in list(groups):
        if group['t'] != 'Excavation and paving':
            continue
        for it in list(group['items']):
            if it['n'] == 'Waymart Milling Company' and it.get('a') == '11 Railroad Ln, Waymart':
                group['items'].remove(it)
                if it.get('url') == 'https://www.waycoinc.com':
                    it.pop('url')
                target = next((g for g in groups if g['t']=='Farm and feed supplies'), None)
                if target is None:
                    target = dict(t='Farm and feed supplies', items=[])
                    groups.append(target)
                target['items'].append(it)
    for group in groups:
        # No current contact or successor verified for this specific record.
        # A future verified replacement at the same address can pass through.
        group['items'] = [it for it in group['items'] if not (
            it['n']=='Randolph T. Borden, Pc' and it.get('a')=='2543 Route 6 Ste 2, Hawley'
            and not it.get('ph') and it.get('url','') in ('','https://bordenlawfirm.com'))]
        for item in group['items']:
            if item.get('url') in STALE_SERVICE_URLS:
                item.pop('url')
            item.update(SERVICE_CORRECTIONS.get((item['n'], item.get('a')), {}))
        group['items'].sort(key=lambda it: it['n'].lower())
