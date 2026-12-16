"""Build the reviewed directory subset and a compact map-to-profile index.
Executed from build_seo after the existing URLs have been allocated."""
directory = json.load(open('directory.json'))
services = {it['n']: it for group in J('services')['groups'] for it in group['items']}
pins = {p['id']: p for p in POIS}
additions, service_pages = [], {}
for item in directory:
    pid = item['id']
    if pid in slugs: raise ValueError(f'Duplicate listing {pid}')
    if item.get('service'):
        service = services[item['service']]
        lat, lon = service['lat'], service['lon']
        digits = re.sub(r'\D', '', service['ph'])[-10:]
        p = pins.get(pid, {'id':pid})
        if pid not in pins: POIS.append(p)
        p.update(name=service['n'], cat='shops', dlat=lat, dlon=lon,
                 x=round((lon-M['lon0'])*M['kx'],1), z=round(-(lat-M['lat0'])*M['kz'],1),
                 facts=[['Address', ' '.join(service['a'].split())], ['Phone', f'{digits[:3]}-{digits[3:6]}-{digits[6:]}']])
        service_pages[service['n']] = p
    else:
        p = pins[pid]
    facts = dict(p['facts'])
    for field in ('address','phone','hours'):
        if field in item: facts[field.title()] = item[field]
    p.update({k:item[k] for k in ('name','kind','url','checked','closures','zip','notice') if k in item})
    p.update(facts=list(facts.items()), sources=[{'name':item.get('source','Official website'),'url':item['url']}])
    assert facts.get('Address') and p['url'].startswith('https://') and p['cat']=='shops'
    additions.append(p)
    PAGED.append(p)
    slug(p)
# Public pins are already in lake-data. Only send overrides to the map a second time.
for p in sorted(POIS,key=lambda q:q['id']):
    if p['cat']!='shops' or p['id'] in slugs: continue
    p.setdefault('facts',[])
    PAGED.append(p)
    slug(p)
PAGED.sort(key=lambda p:p['name'].casefold())
assert len(PAGED)==len(slugs)==len(set(slugs.values()))
with open('place_urls.json','w') as registry:
    json.dump({**published,**slugs},registry,indent=2,sort_keys=True)
    registry.write(chr(10))
with open('../docs/profiles.json','w') as out:
    json.dump({'slugs':slugs,'places':additions+[pins[p['id']] for p in DETAILS.get('additional',[])]},out,ensure_ascii=False,separators=(',',':'))
