"""Place view helpers for build_seo. Map units are metres, with north up."""
from collections import defaultdict
from shapely.geometry import LineString, Polygon, box
from shapely.ops import clip_by_rect
from shapely.strtree import STRtree

# Match the venue that the organiser names. Nearby venues and event sponsors
# do not imply a location. Values are the stable profile URLs.
venues = {
    'Lake Region Fitness':'lake-region-fitness',
    'Log Tavern Brewing Co. - Tafton':'log-tavern-brewing-co-tafton',
    'Leunes’ Bar & Lounge':'leunes-tavern',
    'Palmyra Township Public Beach':'palmyra-township-public-beach',
    'Wayne County Public Library':'wayne-county-library-honesdale-branch',
    'Hamlin Community Library':'salem-public-library',
    'Newfoundland Area Public Library':'newfoundland-library',
    'Crazy Country Club':'crazy-country-club',
    'Drafts Bar & Grill':'drafts-bar-and-grill',
    'Honesdale Greenhouse and Flower Shop':'honesdale-greenhouse-and-flower-shop',
    'Kim & Andrew’s Farm Market':'kim-and-andrews-farm-market',
    'Palermo’s Pizza':'palermos-pizza-restaurant-and-bar',
    'The Alpine Wurst and Meat House':'the-alpine-wurst-and-meat-house',
    'Wallenpaupack Brewing Co.':'wallenpaupack-brewing-company',
    'Wallenpaupack Brewing Company':'wallenpaupack-brewing-company',
    'The Dock on Wallenpaupack':'the-dock',
    'The Settlers Inn':'the-settlers-inn',
    'Three Hammers Winery':'three-hammers-winery',
    'Runaway Train Brewery':'runaway-train-brewery-brewhouse-saloon',
    'Totem Pole Inn':'totem-pole-inn',
    'Glass – wine.bar.kitchen':'ledges-hotel',
    'The Pines at Woodloch':'the-pines-at-woodloch',
    'Silver Birches':'silver-birches',
    'The Waterfront at Silver Birches':'silver-birches',
    '1st Klas Marina':'1st-klas-marina',
    'The Cooperage':'the-cooperage-project',
    'The Cooperage Project':'the-cooperage-project',
    'Wayne County Fairgrounds':'wayne-county-fairgrounds',
    'GDS Fairgrounds':'greene-dreher-sterling-fair',
    'Lacawac Sanctuary':'lacawac-sanctuary',
    'Lacawac Sanctuary Visitor Center':'lacawac-sanctuary',
    'Chatlos Environmental Education Center, Lacawac Sanctuary':'lacawac-sanctuary',
    'D&H Canal Park at Lock 31':'delaware-and-hudson-canal-park',
    'Dorflinger-Suydam Wildlife Sanctuary':'dorflinger-suydam-wildlife-sanctuary',
    'Dorflinger Factory Museum':'dorflinger-factory-museum',
    'Wayne County Historical Society':'wayne-county-historical-society',
}
profile_by_slug = {slugs[p['id']]: p for p in PAGED}
assert set(venues.values()) <= profile_by_slug.keys()
def venue_slug(x):
    if x.get('venue'): return venues.get(x['venue'])
    where = x.get('where', '')
    return next((value for key,value in venues.items() if where == key or where.startswith(key+', ')), None)
def host_link(x):
    host = profile_by_slug.get(venue_slug(x))
    return f'<p class="venue">Venue · {plink(host["id"])} · Map and directions</p>' if host else ''

calendar = defaultdict(list)
for row in J('events')['events'] + J('music')['gigs']:
    key = venue_slug(row)
    start = row.get('d0') or row.get('d')
    end = row.get('d1') or start
    if not key or not start or end < TODAY: continue
    if 'act' in row:
        name, link, label = row['act'], row.get('url'), 'Live music' + (' · '+row['venue'] if key=='ledges-hotel' else '')
    else:
        name = row['n']
        link = '/event/'+re.sub(r'[^a-z0-9]+','-',name.lower()).strip('-')+'.html'
        label = ''
    if link: calendar[key].append((start, end, name, link, row.get('time',''), label))

def agenda(key):
    lines = ''
    for start,end,name,link,hours,label in sorted(calendar[key],key=lambda x:x[0])[:12]:
        date = datetime.date.fromisoformat(start)
        span = date.strftime('%b %-d')
        if end != start: span += ' – '+datetime.date.fromisoformat(end).strftime('%b %-d')
        detail = ' · '.join(filter(None,[span,hours,label]))
        lines += f'<a class="line" data-end="{end}" href="{e(link)}"><time datetime="{start}">{date:%a}<b>{date.day}</b></time><span>{e(name)}<small>{e(detail)}</small></span></a>'
    return f'<section id="upcoming"><h2>Coming up here</h2>{lines}<button hidden id="moreDates">More dates</button></section>' if lines else ''

# Clip and simplify before writing SVG. No tile server or client-side mapping
# library is required to show roads, water and the selected location.
def geom_index():
    shapes = []
    for w in D['water']:
        if len(w['o']) >= 3:
            shapes.append(('water',Polygon(w['o'],[h for h in w['h'] if len(h)>=3])))
    for r in D['roads']:
        if len(r['p']) >= 2:
            shapes.append(('road' if r['k'] in ('main','hwy') else 'path',LineString(r['p'])))
    return shapes, STRtree([g for _,g in shapes])
shapes, tree = geom_index()
def locator(p, nearby):
    def project(x,z): return round((x-p['x'])/14+195), round((z-p['z'])/14+102)
    def trace(g):
        if g.is_empty: return ''
        if hasattr(g,'geoms'): return ''.join(trace(q) for q in g.geoms)
        if g.geom_type == 'Polygon': return trace(g.exterior)+''.join(trace(q) for q in g.interiors)
        return 'M'+' '.join('%d,%d'%project(x,z) for x,z in g.coords)+('Z' if g.is_ring else '')
    bounds = (p['x']-2758,p['z']-1456,p['x']+2758,p['z']+1540)
    paths = defaultdict(list)
    for i in sorted(tree.query(box(*bounds))):
        kind,g = shapes[i]
        paths[kind].append(trace(clip_by_rect(g,*bounds).simplify(9,preserve_topology=False)))
    labels, occupied = [], [(170,46,220,113),(230,152,390,210)]
    for q in nearby:
        x,y = project(q['x'],q['z'])
        if not (12<x<378 and 24<y<196) or len(q['name'])>25: continue
        half = len(q['name'])*3.4
        tx = max(half+8,min(382-half,x))
        a,b,c,d = tx-half-3,y-23,tx+half+3,y+6
        if any(a<r and c>l and b<v and d>u for l,u,r,v in occupied): continue
        occupied.append((a,b,c,d))
        labels.append(f'<circle cx="{x}" cy="{y}" r="3.7"/><text x="{tx}" y="{y-9}">{e(q["name"])}</text>')
        if len(labels)==4: break
    return f'''<svg viewBox="0 0 390 210" role="img" aria-label="{e(p['name'])} on the local road map">
<rect width="390" height="210" fill="#e3e6d4"/><path d="{''.join(paths['path'])}" fill="none" stroke="#fffdf1" stroke-width="1.5"/>
<path d="{''.join(paths['water'])}" fill-rule="evenodd" fill="#83afbc" stroke="#5e98ac" stroke-width=".6"/>
<path id="roads" d="{''.join(paths['road'])}" fill="none"/><use href="#roads" stroke="#ceae78" stroke-width="4"/><use href="#roads" stroke="#fff7df" stroke-width="2.3"/>
<g font-family="Georgia,serif" font-size="12" text-anchor="middle" fill="#213e48" stroke="#f6f4e9" stroke-width="3" paint-order="stroke">{''.join(labels)}</g>
<circle cx="195" cy="102" r="13" fill="#ad4526" opacity=".15"/>
<path d="M195 102 Q179 85 179 75 A16 16 0 1 1 211 75 Q211 85 195 102" fill="#bd4924" stroke="white" stroke-width="2.5"/><circle cx="195" cy="75" r="5" fill="white"/></svg>'''

types = {'Pub':'BarOrPub','Bar':'BarOrPub','Brewpub':'Brewery','Cafe':'CafeOrCoffeeShop','Coffee shop':'CafeOrCoffeeShop',
         'Ice cream shop':'IceCreamShop','Fast food restaurant':'FastFoodRestaurant','Quick bite':'FastFoodRestaurant',
         'Bed and breakfast':'BedAndBreakfast','Golf course':'GolfCourse','Marina':'LocalBusiness','Art gallery':'ArtGallery',
         'Amusement park':'AmusementPark','Music venue':'MusicVenue','Grocery store':'GroceryStore','Pharmacy':'Pharmacy',
         'Florist':'Florist','Jewelry store':'JewelryStore','Bicycle shop':'BikeStore','Auto parts store':'AutoPartsStore',
         'Gas station':'GasStation','Travel agency':'TravelAgency','Furniture store':'FurnitureStore',
         'Hardware store':'HardwareStore','Self storage':'SelfStorage','Veterinary clinic':'VeterinaryCare',
         'Septic service':'HomeAndConstructionBusiness','Cleaning and restoration':'HomeAndConstructionBusiness',
         'History museum':'Museum','Nature reserve':'Park','Recreational vehicle dealer':'AutoDealer'}
types.update({'Title services':'LocalBusiness','Café':'CafeOrCoffeeShop','Bookstore':'BookStore',
    'Fuel':'GasStation','Clothing store':'ClothingStore','Pet store':'PetStore','Hardware':'HardwareStore',
    'Plumbing and heating':'HomeAndConstructionBusiness','Discount store':'Store','Real estate office':'RealEstateAgent',
    'Convenience store':'ConvenienceStore','Library':'Library','Post office':'PostOffice',
    'Department store':'DepartmentStore','Distribution center':'Place','Online retailer':'Place',
    'Shopping mall':'ShoppingCenter','Wine and spirits store':'LiquorStore','Sporting goods store':'SportingGoodsStore'})

def miles(a,b):
    meters=math.hypot(a['x']-b['x'],a['z']-b['z'])
    return f'{meters/1609.344:.1f} mi' if meters>=160 else 'Under 0.1 mi'

def schema_type(p):
    if not dict(p['facts']).get('Address') and p['cat'] in ('food','shops','stay'): return 'Place'
    kind = p['kind']
    if kind in types: return types[kind]
    if kind in ('Kitchen and bath showroom','Home improvement store'): return 'HomeGoodsStore'
    if kind in ('Bar and grill','Seasonal lakeside bar and grill','Tavern'): return 'BarOrPub'
    if kind in ('Bookstore and cafe','Bookstore and gift shop'): return 'BookStore'
    if kind in ('Auto repair service','Auto repair and towing service'): return 'AutoRepair'
    if kind in ('Salon and spa','Hair salon','Barber shop'): return 'HairSalon'
    if kind in ('Youth organization','Motorcycle club'): return 'Organization'
    if kind=='Equestrian campground': return 'Campground'
    if p['cat']=='shops' and re.search(r'(?i)service|contractor|publisher|storage|delivery|radio station|artist|grooming|boarding stable|tattoo studio',kind): return 'LocalBusiness'
    if kind in ('Hotel','Motel','Resort','Campground','Winery','Brewery','Museum','Park','Beach','Bakery'): return kind
    if 'restaurant' in kind.lower() or kind=='Diner': return 'Restaurant'
    return {'food':'FoodEstablishment','stay':'LodgingBusiness','shops':'Store'}.get(p['cat'],'Place')

def schedule(raw):
    if raw == '24/7': return ['Mo-Su 00:00-23:59']
    periods = []
    for rule in raw.split(';'):
        match = re.fullmatch(r'((?:(?:Mo|Tu|We|Th|Fr|Sa|Su)[,-]?)+)?\s*(off|closed|\d\d?:\d\d-\d\d?:\d\d(?:,\s*\d\d?:\d\d-\d\d?:\d\d)*)',rule.strip())
        if not match: return []
        if match[2] not in ('off','closed'):
            periods.extend((match[1] or 'Mo-Su')+' '+t.strip() for t in match[2].split(','))
    return periods

_image_contact = J('business').get('contact',{}).get('email')

def request_images(p, url):
    # Invite owners only on food and marine business listings without imagery.
    if (not _image_contact or p['id'] not in _AREA_VIEWS or p['id'] in _LOGOS
            or p.get('notice') or p['cat'] not in ('food','water') or p['kind']=='Beach'):
        return ''
    query = urllib.parse.urlencode({
        'subject': f"WallyMap photos and logo for {p['name']}",
        'body': f"{p['name']}\r\n{url}\r\n\r\nMy name and role — \r\nPhoto credit — \r\n"
                "Permission to display the attached files on WallyMap — "
    }, quote_via=urllib.parse.quote)
    return (f'<details class="send-images"><summary>Run this business? Share a photo or logo</summary>'
            '<p>Attach a recent landscape photo of this location or your official logo. '
            'Include your role, any photo credit and permission to display the files on WallyMap. '
            'We review each submission before publishing.</p>'
            f'<a href="mailto:{e(_image_contact)}?{e(query)}">Email {e(_image_contact)}</a></details>')

def owner(p,key,url):
    name = e(p['name'])
    mark = f'{SITE}/badges/{key}.svg'
    os.makedirs('../docs/badges',exist_ok=True)
    fit = ' textLength="240" lengthAdjust="spacingAndGlyphs"' if len(p['name'])>26 else ''
    caption = e(p['name'] if len(p['name'])<=33 else p['name'][:32].rstrip()+'…')
    with open(f'../docs/badges/{key}.svg','w') as out:
        out.write(f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 74" width="320" height="74" role="img">
<title>Find {name} on WallyMap</title><rect width="320" height="74" rx="14" fill="#173843"/>
<path d="M32 50Q16 33 16 27a16 16 0 1 1 32 0Q48 33 32 50" fill="#ed804c"/><circle cx="32" cy="27" r="6" fill="#fff9ec"/>
<path d="M12 55q5-4 10 0t10 0 10 0 10 0" fill="none" stroke="#9ed0de" stroke-width="3"/>
<text x="62" y="28" font-family="sans-serif" font-size="12" letter-spacing="1.6" fill="#f9bb92">FIND US ON WALLYMAP</text>
<text x="62" y="53" font-family="Georgia,serif" font-size="18" fill="#fff9ec"{fit}>{caption}</text></svg>''')
    badge = f'<a href="{url}" rel="nofollow"><img src="{mark}" alt="Find {name} on WallyMap" width="320" style="max-width:100%;height:auto"></a>'
    embed = f'<iframe title="{name} on WallyMap" src="{SITE}/?embed&amp;p={e(p["id"])}" width="100%" height="420" loading="lazy" style="border:0"></iframe>'
    def copy(title,code):
        return f'<label>{title}<textarea readonly rows="2">{e(code)}</textarea></label><button type="button" data-copy>Copy {title[0].lower()+title[1:]}</button>'
    return f'''<details class="owner"><summary>Add this location to your website</summary>
    <img src="/badges/{key}.svg" width="320" height="74" alt="Find {name} on WallyMap" loading="lazy">
    <a download href="/badges/{key}.svg">Download badge</a>
    {copy('Badge HTML',badge)}{copy('3D map embed',embed)}{copy('Listing link',url)}</details>'''

def portrait(ph,name):
    return f'''<figure class="portrait"><img src="{e(ph["src"])}" alt="{e(name)}" fetchpriority="high" referrerpolicy="no-referrer" onerror="this.parentNode.remove()"><a class="pc" href="{e(ph["page"])}" rel="nofollow noopener">Photo: {e(ph["credit"])}</a></figure>''' if ph else ''

def render_profile(p, rows, pk, ph, galh):
    key = slugs[p['id']]
    url = f'{SITE}/place/{key}.html'
    f = dict(p['facts'])
    name, city, kind = p['name'], _tw(p), p['kind']
    zipcode = '18428' if key=='wallenpaupack-brewing-company' else p.get('zip','')
    region = p.get('region', 'PA')
    location = f'{city}, {region}' if city else 'Lake Wallenpaupack'
    address = f.get('Address','')
    street = address.rsplit(',',1)[0] if city else address
    line = f'{street}, {location} {zipcode}'.strip() if street and city else address
    # A nearby town is a reference point, never a guessed mailing address.
    anchor=min((t for t in D['towns'] if t['k'] in ('town','hamlet')),key=lambda t:math.hypot(p['x']-t['x'],p['z']-t['z']))
    if not city: location='Near '+anchor['n']+', '+region
    branch_location=(street+', ' if name_counts[name.casefold()]>1 and street else '')+location
    pin = '/?p='+urllib.parse.quote(p['id'])
    guide_key = {'food':'restaurants','nature':'things-to-do','water':'public-access','stay':'places-to-stay','shops':'local-businesses'}[p['cat']]
    if kind in ('Marina','Boat dealer','Boat service'): guide_key='marinas'
    if 'boat rental' in kind.lower() or kind=='Boat tour': guide_key='boat-rentals'
    if kind=='Marine fuel dock': guide_key='gas-prices'
    category_url = '/guide/'+guide_key+'.html'
    if kind in ('Grocery store','Convenience store'):
        category_url = '/guide/groceries-beer-and-liquor.html#' + ('grocery-stores' if kind == 'Grocery store' else 'convenience-stores')
    if kind in ('Summer camp','Scout camp','Group camp','Camp and retreat center','Youth group campground'):
        category_url = '/guide/things-to-do.html#camps'
    elif kind in ('Private camping community','Private community'):
        category_url = '/guide/things-to-do.html#communities'
    elif kind in ('Campground','RV park','Equestrian campground'):
        category_url = '/guide/places-to-stay.html#camping'
    city_slug = re.sub('[^a-z0-9]+','-',city.lower())
    city_link = f'<a href="/town/{city_slug}.html">{e(location)}</a>' if city_slug in ('greentown','hamlin','hawley','honesdale','lake-ariel','lakeville','newfoundland','tafton') else e(location)
    dist = lambda q: math.hypot(q['x']-p['x'],q['z']-p['z'])
    near = sorted((q for q in PAGED if q!=p and q['name'].lower()!=name.lower()), key=dist)
    nearby = []
    for group in (('nature','water'),('food',),('stay','shops')):
        nearby.extend([q for q in near if q['cat'] in group and dist(q)<16093][:2])
    nearby = sorted(nearby+[q for q in near if q not in nearby][:max(0,4-len(nearby))],key=dist)
    if not p.get('blurb') and not pk:
        landmark=next((q for q in near if q.get('major') or q['cat'] in ('nature','water')),near[0])
        bearing=math.degrees(math.atan2(p['x']-landmark['x'],landmark['z']-p['z']))
        way=('north','northeast','east','southeast','south','southwest','west','northwest')[round(bearing/45)%8]
        how=f'{miles(p,landmark)} {way} of' if dist(landmark)>=160 else 'Less than 0.1 mi from'
        rows+=f'<dt>Map reference</dt><dd>{how} {plink(landmark["id"])} in a straight line</dd>'
        if not street: rows+=f'<dt>Location</dt><dd>Approximate pin near {e(anchor["n"])}. Confirm the address and public access before you go.</dd>'
    related = ''.join(f'<a class="line" href="/place/{slugs[q["id"]]}.html"><i class="art {q["cat"]}" aria-hidden="true"></i><span>{e(q["name"])}<small>{e(q["kind"])} · {miles(q,p)}</small></span></a>' for q in nearby)
    events = agenda(key)
    extra = ['Map']+(['Hours'] if f.get('Hours') else [])+(['Events'] if events else [])
    features = 'Map' if len(extra)==1 else ', '.join(extra[:-1])+' & '+extra[-1]
    title = f'{name} – {branch_location} | {features} | WallyMap'
    desc = f'{name} · {kind} at {line}.' if line else f'{name} · {kind} near {anchor["n"]}, PA.'
    # Without a street, identify the location by the nearest town. Keep GPS data in the map and schema.
    if not street and city:
        desc = f'{name} · {kind} in {location}. ' + p.get('notice', '')
    elif not street and p.get('notice'):
        desc = f'{name} near {anchor["n"]}, {region}. {p["notice"]}'
    has_directions = street and kind not in ('Online retailer','Distribution center') and not p.get('notice') and not p.get('noDirections')
    desc += (' Get directions, ' if has_directions else ' View the map, ')+('see hours, ' if f.get('Hours') else '')+('find events and ' if events else '')+'explore nearby stops on WallyMap.'
    desc = desc.replace('directions, explore','directions and explore').replace('hours, explore','hours and explore').replace('map, explore','map and explore')
    dest = f'{p["dlat"]},{p["dlon"]}'
    actions = f'<a href="https://www.google.com/maps/dir/?api=1&amp;destination={dest}">Directions</a>'
    if not has_directions: actions = ''
    if f.get('Phone'): actions += f'<a href="tel:{re.sub(r"[^+0-9]", "", f["Phone"])}">Call</a>'
    partner = next((s['name'] for s in p.get('sources',[]) if s['name'] in ('FedEx location','U-Haul')),None)
    if p.get('url'): actions += f'<a rel="noopener" href="{e(p["url"])}">{e(p.get("urlLabel") or partner or "Website")}</a>'
    hours = ''
    if f.get('Hours'):
        raw = e(f['Hours'])
        hours = f'''<details class="hours" data-hours="{raw}" data-checked="{e(p.get('checked',''))}" data-closures="{e(json.dumps(p.get('closures',[])))}"><summary><b>Opening hours</b><span>All hours ⌄</span></summary><p>{raw}</p><small>Local time. Confirm seasonal and holiday hours before visiting.</small></details>'''
    art = portrait(ph,name)
    if p['cat']=='food':
        if art:
            art = art.replace('this.parentNode.remove()', f"this.onerror=null;this.alt='';this.nextElementSibling.removeAttribute('href');this.nextElementSibling.textContent='Category illustration';this.src='{food_picture(p)}'")
        else:
            area = f' · <a href="{_AREA_VIEWS[p["id"]]}">Area view · USDA FSA 2024</a>' if p['id'] in _AREA_VIEWS else ''
            art = f'<figure class="portrait"><img src="{food_picture(p)}" alt=""><span class="pc">Category illustration{area}</span></figure>'
    if not art and p['id'] in _AREA_VIEWS:
        art = (f'<figure class="portrait area-portrait"><img src="{_AREA_VIEWS[p["id"]]}" '
               f'alt="Aerial view of the area around {e(name)} in 2024" width="512" height="288" '
               'onerror="this.parentNode.remove()">'
               f'<a class="pc" href="{_AREA_SOURCE}">Area view · USDA FSA NAIP 2024 via PASDA</a></figure>')
    mark = _LOGOS.get(p['id'])
    brand = (f'<a class="brand" href="{e(mark["page"])}" rel="nofollow noopener">{business_logo(p["id"], name, "eager")}</a>' if mark else '')
    park = ''.join(f'<p>{e(l)}</p>' for l in (pk or {}).get('lines', []))
    if pk: park += f'<a href="/?park={e(pk["id"])}">{e(pk.get("button","A closer look"))}</a>'
    fine = f'<p class="fine">Map data © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a> and Overture Maps. <a href="{pin}&amp;claim">Claim or correct this listing</a></p>'
    invite = request_images(p, url)
    if invite: fine = f'<div class="fine">{invite}{fine}</div>'
    body = f'''<article class="profile" data-id="{e(p['id'])}" data-previous-ids="{e(json.dumps([k for k,v in DETAILS['redirects'].items() if v==p['id']]))}">
<div class="intro">
<div class="eyebrow">{brand}<i aria-hidden="true" class="art {p['cat']}"></i><span>{city_link} &nbsp; / &nbsp; <a href="{category_url}">{e(kind)}</a></span></div>
<h1>{e(name)}</h1>{f'<p class="address">{e(line)}</p>' if line else ''}
{f'<p class="notice"><strong>{e(p["notice"])}</strong></p>' if p.get("notice") else ''}
<div class="actions">{actions}</div>{hours}
<div class="savebar" hidden><button id="save" aria-pressed="false">Save to weekend</button><button id="share">Share</button><a href="/?weekend" hidden>My weekend →</a></div>
<small role="status" id="feedback"></small>
</div>
{art}
<a class="locator" href="{pin}">{locator(p,near)}<strong>Open 3D map ↗</strong></a>
<div class="facts"><section><h2>Plan your visit</h2>
{f'<p>{e(p["blurb"])}</p>' if p.get('blurb') else ''}<dl>{rows}</dl>{park}{galh}</section>{events}</div>
<section class="nearby"><h2>Nearby</h2><small>Straight-line distances from {e(name)}</small><div class="related">{related}</div></section>
{fine}
{owner(p,key,url)}</article>'''
    place = {'@context':'https://schema.org','@type':schema_type(p),'@id':url+'#place','url':url,'name':name,'description':p.get('blurb') or desc,
             'geo':{'@type':'GeoCoordinates','latitude':p['dlat'],'longitude':p['dlon']},'hasMap':SITE+pin}
    if street:
        place['address'] = {'@type':'PostalAddress','streetAddress':street,'addressRegion':region,'addressCountry':'US'}
        if city: place['address']['addressLocality']=city
        if zipcode: place['address']['postalCode']=zipcode
    if f.get('Phone'): place['telephone']=f['Phone']
    if key=='wallenpaupack-brewing-company': place['@type']='Brewery'
    if p.get('url') and not partner: place['sameAs']=p['url']
    if mark: place['logo']=mark['src']
    if ph: place['image']=urllib.parse.urljoin(SITE+'/',ph['src'])
    periods = schedule(f.get('Hours',''))
    if periods: place['openingHours']=periods
    crumbs = {'@context':'https://schema.org','@type':'BreadcrumbList','itemListElement':[
        {'@type':'ListItem','position':i,'name':label,'item':href} for i,(label,href) in enumerate([('WallyMap',SITE+'/'),(PCAT[p['cat']],SITE+category_url),(name,url)],1)]}
    page(f'place/{key}.html',title,desc,body,[place,crumbs],'',mapb=(pin[1:],'3D map'))
