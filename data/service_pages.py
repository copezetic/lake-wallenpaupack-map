"""Directory-only providers have a listed address, which may not be a storefront.
Use the public directory coordinates without creating permanent visitor pins.
Executed by build_seo.py after the map profile URLs are allocated.
"""
import unicodedata
service_photos = json.load(open('service_photos.json'))['photos']
service_search = []
service_paths = {}
service_index = {}
def service_key(it):
    return (it['n'],it['a'],it.get('t',''))

def service_slug(text):
    ascii_name=unicodedata.normalize('NFKD',text).encode('ascii','ignore').decode()
    return re.sub('[^a-z0-9]+','-',ascii_name.lower()).strip('-')

def directory_profiles():
    known = {p['name']:p for p in PAGED if name_counts[p['name'].casefold()]==1}
    known.update(service_pages)
    known['L H Reed & Sons Inc']=BY['ov-b33775bc-9aa']
    providers=[(group['t'],it) for group in J('services')['groups']
               if group['t']!='Emergency services' for it in group['items']]
    providers += [('Real estate office',it) for it in J('realtors')['items'] if it['k']=='office']
    keys=set()
    records=[]
    for kind,it in providers:
        office=kind=='Real estate office'
        name=it['n']
        addr=' '.join(it['a'].split())
        street,_,city=addr.rpartition(', ')
        if office: street,city=addr,it['t']
        if not city: city=addr
        main=known.get(name)
        key=service_key(it)
        if main:
            path='/place/'+slugs[main['id']]+'.html'
        else:
            base=service_slug(name+' '+city)
            if base in keys: base+='-'+service_slug(street)
            if base in keys: raise ValueError('Ambiguous provider '+base)
            keys.add(base)
            path='/service/'+base+'.html'
            records.append((it,kind,city,street,path))
        service_paths[key]=path
        service_index['|'.join(key)]=path
        service_search.append((name,kind+' · '+city,path,2,addr))
    for it,kind,city,street,path in records:
        office=kind=='Real estate office'
        name=it['n']
        region = 'NY' if city == 'Narrowsburg' else 'PA'
        address=', '.join(v for v in (street,city,region) if v)
        link='/guide/real-estate.html#agents' if office else '/guide/utilities-and-services.html#'+service_slug(kind)
        url=SITE+path
        ph=service_photos.get(path)
        if ph and ph['name']!=name: raise ValueError('Service photo mismatch: '+path)
        phone=re.sub('[^0-9]','',it.get('ph',''))[-10:]
        number=f'{phone[:3]}-{phone[3:6]}-{phone[6:]}' if len(phone)==10 else ''
        web=it.get('url','')
        p=_pp(path,name,kind,it['lat'],it['lon'])
        near=sorted(PAGED,key=lambda q:math.hypot(q['x']-p['x'],q['z']-p['z']))
        same=sorted((q for q in records if q[1]==kind and q[4]!=path),
                    key=lambda q:math.hypot((it['lon']-q[0]['lon'])*M['kx'],(it['lat']-q[0]['lat'])*M['kz']))[:4]
        rows=''.join(f'<a class="line" href="{h}"><span>{e(r["n"])}<small>{e(t)} · {e(a)}</small></span></a>' for r,_,t,a,h in same)
        dest=f'{it["lat"]},{it["lon"]}'
        actions=f'<a href="tel:{phone}">Call {number}</a>' if number else ''
        if web: actions+=f'<a href="{e(web)}" rel="noopener nofollow">Website ↗</a>'
        other=''.join(f'<a class="line" href="/place/{slugs[q["id"]]}.html"><i class="art {q["cat"]}" aria-hidden="true"></i><span>{e(q["name"])}<small>{e(q["kind"])} · {miles(q,p)}</small></span></a>' for q in near[:4])
        mapurl=('/?market=offices' if office else '/?services='+service_slug(kind))+'&provider='+path.split('/')[-1][:-5]
        body=f"""<article class="profile provider"><div class="intro">
<div class="eyebrow"><i class="art {'homes' if office else 'shops'}" aria-hidden="true"></i><span><a href="{link}">{e(kind)}</a> / {e(city)}, {region}</span></div>
<h1>{e(name)}</h1><p class="address">{e(address)}</p>
<div class="actions">{actions}</div>
<p class="notice">Confirm appointments and service area before traveling. The listed address may be a private office.</p>
<a href="{e(mapurl)}">Show on WallyMap ↗</a></div>
{portrait(ph,name)}<a class="locator" href="https://www.google.com/maps/search/?api=1&amp;query={dest}">{locator(p,near)}<strong>View location ↗</strong></a>
<section class="facts"><h2>More in this category</h2>{rows}<a href="{link}">See the directory →</a></section>
<section class="nearby"><h2>Nearby places</h2><small>Straight-line distances from the listed location</small><div class="related">{other}</div></section>
<p class="fine">From WallyMap’s public directory and Overture Maps. Map © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>. Listings are independent of sponsorship. Credentials and availability have not been verified. <a href="mailto:info@wallymap.com?subject={urllib.parse.quote('Listing correction '+name)}">Correct this listing</a></p></article>"""
        entity={'@context':'https://schema.org','@type':('RealEstateAgent' if office else 'LocalBusiness') if street else 'Place',
                '@id':url+'#place','url':url,'name':name,'geo':{'@type':'GeoCoordinates','latitude':it['lat'],'longitude':it['lon']},
                'address':{'@type':'PostalAddress','addressLocality':city,'addressRegion':region,'addressCountry':'US'}}
        if street: entity['address']['streetAddress']=street
        if ph: entity['image']=ph['src']
        if web: entity['sameAs']=web
        if number: entity['telephone']=number
        desc=f'{name} · {kind} · {address}. '+(f'Call {number}. ' if number else '')+'View the location and compare nearby providers on WallyMap.'
        page(path[1:],f'{name} – {street or city}, {city+", " if street else ""}{region} | WallyMap',desc,body,entity,kick='',mapb=(mapurl[1:],'3D map'))
directory_profiles()

# Retain old inbound links when a branch moves or duplicate office records merge.
# Serve a short redirect page, never a second indexable business listing.
if 'service/randolph-t-borden-pc-hawley.html' not in URLS:
    retired['service/randolph-t-borden-pc-hawley.html'] = dict(
        name='Randolph T. Borden, PC',
        reason='We could not confirm current contact details for this office. It has been removed from the active directory pending verification.')

provider_aliases = {
    'howell-and-howell-attorneys-at-law-honesdale': 'howell-moran-pllc-honesdale',
    'northern-pa-legal-svc-honesdale': 'north-penn-legal-services-honesdale',
    'new-wave-custom-woodwkg-white-mills': 'new-wave-woodworking-white-mills',
    'koberlein-environmental-services-wre-honesdale': 'koberlein-environmental-services-honesdale',
    'century-21-select-group-hawley': 'century-21-select-group-lake-ariel',
    'century-21-select-group-salem-twp': 'century-21-select-group-lake-ariel',
    'keller-williams-real-estate-palmyra-twp': 'keller-williams-real-estate-hawley',
    'hemlock-realty-group-lords-valley': 'iron-valley-real-estate-innovate-lords-valley',
    'pocono-real-estate-greentown': 'berkshire-hathaway-homeservices-pocono-real-estate-hawley',
}
provider_redirects = set()
for old, target in provider_aliases.items():
    source, dest = f'service/{old}.html', f'/service/{target}.html'
    if source in URLS or dest not in service_index.values():
        raise ValueError(f'Invalid provider alias {source} to {dest}')
    provider_redirects.add(source)
    service_index['alias:'+old] = dest
    with open('../docs/'+source,'w') as output:
        output.write(f'<!doctype html><html lang="en"><meta charset="utf-8"><title>Directory update | WallyMap</title>'
                     f'<link rel="canonical" href="{SITE}{dest}"><meta http-equiv="refresh" content="0; url={dest}">'
                     f'<p><a href="{dest}">View the current listing</a></p></html>')

with open('../docs/service-index.json','w') as out:
    json.dump(service_index,out,separators=(',',':'),ensure_ascii=False)
