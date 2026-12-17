"""Static story pages. Keep pictures and place links available even without the map script."""
import json
from html import escape as e
from PIL import Image
from lake_stories import STORIES, SOURCES, PINS

HUB = 'guide/discover-the-lake.html'
SCENES = {
    'lake-shore': 'Docks beneath the trees along Lake Wallenpaupack',
    'lake-dusk': 'Evening light reflected in the water beside a wooded point',
    'lake-dawn': 'The lake at daybreak through bare branches',
    'lake-mist': 'A wooded shoreline reflected in the morning mist',
}


def write_map(data, path, regional=False):
    # Include the island rings and full shoreline. The smaller guide thumbnails omit both.
    def nearby(points):
        if regional:
            return any(-3600 < x < 9900 and -19500 < z < -1900 for x, z in points)
        return any(-8500 < x < 14500 and -7600 < z < 10000 for x, z in points)
    water = ''.join(path(ring, 1, True) for w in data['water'] if nearby(w['o'])
                    for ring in [w['o'], *w.get('h', [])])
    roads = {'street': [], 'main': []}
    for r in data['roads']:
        if nearby(r['p']):
            roads['street' if r['k']=='street' else 'main'].append(path(r['p'], 2))
    output = 'shopping-map' if regional else 'discover-map'
    with open(f'../docs/{output}.svg', 'w') as f:
        f.write('<svg xmlns="http://www.w3.org/2000/svg"><defs>')
        for key, lines in roads.items():
            f.write(f'<path id="{key}" fill="none" vector-effect="non-scaling-stroke" d="{"".join(lines)}"/>')
        lake = max(data['water'], key=lambda w: len(w['o']))
        f.write(f'<path id="outline" d="{path(lake["o"], 3, True)}"/>')
        f.write(f'<path id="lk" fill-rule="evenodd" d="{water}"/></defs></svg>')


def guide_components(covers, data, places, history, areas, credits, archive, slugs, site, path_fn):
    write_map(data, path_fn)
    write_map(data, path_fn, regional=True)
    meta = data['meta']
    old = {item['id']: item for item in archive}
    water = {a['id']: a for a in areas['areas']}
    landmarks = {a['id']: a for a in history['landmarks']}
    with open('../docs/historic.json') as f:
        bounds = json.load(f)

    def photo(key, cover=None, thumbnail=False):
        if key in old:
            a = old[key]
            src, alt = f'/img/history/{key}.jpg', a['alt']
            caption, source, credit = a['title'] + ' · ' + a['date'], a['source'], 'Public domain · Wikimedia Commons'
        elif key in water:
            src = f'/img/areas/{key}.jpg'
            alt = caption = water[key]['n'] + ' from above'
            source, credit = 'https://www.usgs.gov/programs/national-geospatial-program/national-map', 'USDA, 2022 · brightened'
        else:
            a = credits[key]
            src, alt = f'/img/{key}.jpg', SCENES[key]
            caption, source = alt, a['source']
            credit = a['artist'].split(' from ')[0] + ' · ' + a['licence']
        with Image.open('../docs' + src) as im:
            w, h = im.size
        if cover:
            covers[cover] = (site + src, w, h)
        load = 'fetchpriority="high"' if cover else 'loading="lazy"'
        img = f'<img src="{src}" width="{w}" height="{h}" alt="{e(alt)}" {load}>'
        label = f'<a href="{e(source)}">{e(credit)}</a>'
        if key in SCENES:
            licence = a['licence']
            url = 'https://creativecommons.org/licenses/by/' + licence.split()[-1] + '/'
            label = (f'<a href="{e(source)}">{e(a["title"].removesuffix(".jpg"))}</a> · '
                     f'{e(a["artist"].split(" from ")[0])} · <a href="{url}">{e(licence)}</a> · '
                     + ('cropped for preview' if thumbnail else 'web edition'))
        if thumbnail:
            return img, label
        return (f'<figure><a href="{src}" aria-label="Full photograph · {e(alt)}">{img}</a>'
                f'<figcaption>{e(caption)} · {label}</figcaption></figure>')

    def xy(lon, lat):
        return round((lon-meta['lon0'])*meta['kx']), round((meta['lat0']-lat)*meta['kz'])

    left, top = xy(bounds['W'], bounds['N'])
    right, bottom = xy(bounds['E'], bounds['S'])

    def stop(key, note):
        if isinstance(key, tuple) or key in PINS:
            pid, title = key if isinstance(key, tuple) else PINS[key]
            record, href = places[pid], '/?p=' + pid
        elif key == 'kimbles':
            record = next(i for era in history['eras'] for i in era['items'] if i['y'] == 'June 1926')
            title, href = 'Kimbles power station', '/guide/history.html#era-1'
        else:
            if key in water:
                record, href = water[key], '/?area=' + key
            else:
                record, href = landmarks[key], '/?history=' + key
            title = record['n']
            if key in landmarks and 'poi' in record:
                record = places[record['poi']]
        x, z = (record['x'], record['z']) if 'x' in record else xy(record['lon'], record['lat'])
        details = ''
        pid = record.get('id')
        if pid in slugs:
            details = f'<a href="/place/{slugs[pid]}.html">Place details</a>'
        action = 'Open timeline' if key == 'kimbles' else 'Open in 3D'
        return (f'<li data-x="{round(x)}" data-z="{round(z)}"><strong>{e(title)}</strong>'
                f'<p>{e(note)}</p><div><a href="{href}">{action} ↗</a>{details}</div></li>')

    def atlas(story, ident="story-map", regional=False):
        layer = 'shopping-map' if regional else 'discover-map'
        compare = '' if regional else '''<div class="compare"><label><input type="checkbox"> Historic map</label><span>USGS · 1928 &amp; 1935</span></div>
<label class="fade" hidden>Today <input type="range" min="0" max="100" value="80" aria-label="Historic map opacity"> Historic</label>
'''
        stops = ''.join(stop(k, n) for k, n in story['stops'])
        return f"""<aside class="atlas" id="{ident}" aria-labelledby="{ident}-heading">
<h2 id="{ident}-heading">{e(story['map_title'])}</h2>
<div class="map-tools" hidden>
<div class="canvas" role="group" aria-label="Interactive map. Choose a numbered pin or use the list below.">
<svg aria-hidden="true" preserveAspectRatio="none">
<use href="/{layer}.svg#street" stroke="#c4c9b7" stroke-width="0.85"/>
<use href="/{layer}.svg#main" stroke="#b8ac90" stroke-width="1.6"/>
<use href="/{layer}.svg#lk" fill="#6cabb8" fill-rule="evenodd"/>
<image x="{left}" y="{top}" width="{right-left}" height="{bottom-top}" preserveAspectRatio="none"/>
</svg>
<span class="north" aria-hidden="true">↑ N</span>
<div class="zoom"><button aria-label="Zoom in">+</button><button aria-label="Zoom out">−</button><button>Overview</button></div>
<span class="distance"></span>
</div>
{compare}<div class="chooser"><button aria-label="Previous stop">‹</button><select aria-label="Choose a map stop"></select><button aria-label="Next stop">›</button></div>
</div>
<ol aria-live="polite">{stops}</ol>
<small>Approximate locations · For orientation only<br><a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a> · <a href="{SOURCES['maps'][1]}">USGS maps</a> · USGS 3DEP</small>
</aside>"""

    return photo, atlas


def masthead(topic, title, deck, links):
    return f"""<header class="journal">
<div class="journal-rule"><svg aria-hidden="true" viewBox="-5800 -3800 12800 11200"><use href="/discover-map.svg#outline"/></svg></div>
<div class="kick">{e(topic)}</div><h1>{e(title)}</h1><p>{e(deck)}</p>{links}</header>"""


def build_discover(page, covers, site, photo, atlas):
    cards, search, entries = [], [], []
    for i, story in enumerate(STORIES):
        title, deck, topic = story['title'], story['deck'], story['topic']
        path = 'guide/' + story['slug'] + '.html'
        lead = photo(story['photo'], path)
        img, credit = photo(story['photo'], thumbnail=True)
        eyebrow = f'<div class="kick">{i+1:02} / {len(STORIES):02} · {e(topic)}</div>'
        cards.append(f'<div><a href="/{path}">{img}{eyebrow}<h2>{e(title)}</h2><p>{e(deck)}</p></a><small>{credit}</small></div>')
        entries.append({'@type':'ListItem', 'position':i+1, 'name':title, 'url':site+'/'+path})
        search.append((title, 'Discover the Lake', '/'+path, 1, topic+' '+deck))
        sections = ''.join(f'<section><h2>{e(heading)}</h2><p>{e(p1)}</p><p>{e(p2)}</p>{photo(key) if key else ""}</section>'
                           for heading, p1, p2, key in story['sections'])
        sources = ''.join(f'<li><a href="{e(SOURCES[s][1])}">{e(SOURCES[s][0])}</a></li>' for s in story['sources'])
        slug, label, fragment = story['related']
        nxt = STORIES[(i+1) % len(STORIES)]
        links = (f'<a href="#story-map">{len(story["stops"])} map stops ↓</a> · '
                 '<a href="#story-text">Read the story ↓</a>')
        body = f"""<article class="discover">
<nav class="crumb"><a href="/guide/">Guides</a> / <a href="/{HUB}">Discover the Lake</a></nav>
{masthead(f'Lake journal · {i+1:02} / {len(STORIES):02} · {topic}', title, deck, links)}
<div class="story-layout">{atlas(story)}<div id="read">{lead}<div id="story-text">{sections}</div>
<p><a class="btn" href="/guide/{slug}.html{fragment}">{e(label)} →</a></p>
<div class="references"><h2>Sources</h2><ul>{sources}</ul></div></div></div>
<nav class="next-story"><a href="/{HUB}">All eight stories</a><a href="/guide/{nxt['slug']}.html">Next · {e(nxt['title'])} →</a></nav></article>"""
        ld = {'@context':'https://schema.org', '@type':'Article', 'headline':title, 'description':deck,
              'url':site+'/'+path, 'image':covers[path][0], 'author':{'@type':'Organization','name':'WallyMap','url':site+'/'},
              'datePublished':'2026-12-17', 'isPartOf':{'@type':'CollectionPage','url':site+'/'+HUB}}
        suffix = ' | WallyMap' if 'Wallenpaupack' in title else ' | Lake Wallenpaupack · WallyMap'
        page(path, title + suffix, deck, body, ld, kick='')

    desc = 'Eight illustrated stories and interactive maps of Lake Wallenpaupack, from the lost village of Wilsonville to the best places to catch the sunset.'
    banner = photo('lake-dawn', HUB)
    body = f"""<div class="discover">
<nav class="crumb"><a href="/guide/">Guides</a> / Discover the Lake</nav>
{masthead('WallyMap · Lake journal', 'Discover the Lake', desc, '<a href="#stories">Browse the collection ↓</a>')}
<div class="panorama">{banner}</div>
<p class="fish-link"><a href="/guide/fishing.html">Going fishing? Find a pier, launch or tackle shop →</a></p>
<div id="stories">{''.join(cards)}</div></div>"""
    ld = {'@context':'https://schema.org','@type':'ItemList','name':'Discover the Lake','itemListElement':entries}
    page(HUB, 'Discover the Lake | Lake Wallenpaupack stories and maps · WallyMap', desc, body, ld, kick='')
    return search, desc
