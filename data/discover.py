"""Static story pages. Keep pictures and place links available even without the map script."""
import json
from html import escape as e
from PIL import Image
from lake_stories import STORIES as ARCHIVE, SOURCES, PINS
from field_notes import FEATURES, WINTER, BEFORE, DUES, DINING, ISLANDS, THEN, CHOOSE, FACTS
from datetime import date

# Use stable story order so a season change never renumbers the collection.
STORIES = FEATURES + ARCHIVE
SEASON = {12:'Winter', 1:'Winter', 2:'Winter', 3:'Spring', 4:'Spring', 5:'Spring',
          6:'Summer', 7:'Summer', 8:'Summer', 9:'Fall', 10:'Fall', 11:'Fall'}[date.today().month]
LEADS = {'Winter': (WINTER, BEFORE, DUES), 'Spring': (CHOOSE, THEN, DINING),
         'Summer': (DINING, ISLANDS, 'lake-wallenpaupack-sunset-spots'),
         'Fall': (THEN, FACTS, 'hidden-coves-lake-wallenpaupack')}
COMMONS = {
 'silkmill': ('Hawley_PA_Silk_MIll_1.jpg', 'Rows of tall windows at the Hawley Silk Mill', 'Smallbones', 'CC0'),
 'cocoon': ('Cocoon_Hawley_Silk_Mill_PA.jpg', 'The low stone building in front of the Hawley Silk Mill', 'Smallbones', 'CC0'),
 'dam-november': ('Lake_Wallenpaupack_Dam_from_PA_590,_Nov._2026.jpg', 'Wallenpaupack Dam from Route 590, November 2026', 'Mr. Matté', 'CC BY-SA 4.0')
}

def season_links():
    group = LEADS[SEASON]
    labels = {s['slug']:s['title'] for s in STORIES}
    return f'<h2>{SEASON} reads</h2><p class="snl">' + ''.join(f'<a href="/guide/{k}.html">{e(labels[k])}</a>' for k in group) + '</p>'

def air_compare():
    return """<section class="rephoto"><h2>Slide between 2008 and 2024</h2>
<p>Look for changes along the roads and water at Spinnler Point. Drag the divider to compare the same area in two USDA surveys. Tree cover, shadows and the waterline can change with the season.</p>
<div class="pair"><img src="/img/communities/spinnler-point.jpg" alt="Spinnler Point in 2024" loading="lazy">
<img src="/img/communities/spinnler-point-2008.jpg" alt="Spinnler Point in 2008" loading="lazy">
<b>2008</b><b>2024</b></div><label hidden>Reveal the 2008 aerial <input type="range" value="50" min="0" max="100"></label>
<small>USDA FSA via PASDA · <a href="https://pasda.psu.edu/uci/DataSummary.aspx?dataset=119">2008</a> and <a href="https://www.pasda.psu.edu/uci/FullMetadataDisplay.aspx?file=NAIP2024.xml">2024</a> · <a href="/community/spinnler-point.html">See the neighborhood</a></small></section>"""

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
        if key in COMMONS:
            filename, alt, author, licence = COMMONS[key]
            src, caption = '/img/' + key + '.jpg', alt
            source = 'https://commons.wikimedia.org/wiki/File:' + filename
            credit = author + ' · ' + licence
        elif key.startswith('community:'):
            name = key.split(':')[1]
            src = '/img/communities/' + name.lower().replace(' ', '-') + '.jpg'
            alt = caption = name + ' area from above'
            source = 'https://www.pasda.psu.edu/uci/FullMetadataDisplay.aspx?file=NAIP2024.xml'
            credit = 'USDA FSA NAIP 2024 via PASDA'
        elif key in old:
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
        if key == 'dam-november':
            label += ' · <a href="https://creativecommons.org/licenses/by-sa/4.0/">License</a> · resized' + (' and cropped' if thumbnail else '')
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
        elif key.startswith('community:'):
            title = key.split(':')[1]
            record = next(t for t in data['towns'] if t['n'] == title)
            href = '/?c=' + title.lower().replace(' ', '-')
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
        if href.startswith('/?c='):
            details = f'<a href="/community/{href[4:]}.html">Neighborhood guide</a>'
        elif pid in slugs:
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
        if story['slug'] == THEN:
            sections = air_compare() + sections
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
<nav class="next-story"><a href="/{HUB}">All stories</a><a href="/guide/{nxt['slug']}.html">Next · {e(nxt['title'])} →</a></nav></article>"""
        ld = {'@context':'https://schema.org', '@type':'Article', 'headline':title, 'description':deck,
              'url':site+'/'+path, 'image':covers[path][0], 'author':{'@type':'Organization','name':'WallyMap','url':site+'/'},
              'datePublished':'2026-12-18' if story in FEATURES else '2026-12-17', 'isPartOf':{'@type':'CollectionPage','url':site+'/'+HUB}}
        suffix = ' | WallyMap' if 'Wallenpaupack' in title else ' | Lake Wallenpaupack · WallyMap'
        page(path, title + suffix, deck, body, ld, kick='')

    desc = f'{len(STORIES)} photo stories and interactive maps. Explore the old valley, compare community fees and plan a day on the shore of Lake Wallenpaupack.'
    order = list(LEADS[SEASON]) + [s['slug'] for s in STORIES if s['slug'] not in LEADS[SEASON]]
    cards = [cards[next(i for i,s in enumerate(STORIES) if s['slug']==key)] for key in order]
    entries = [dict(next(x for x in entries if x['url'].endswith('/'+key+'.html')),position=i+1) for i,key in enumerate(order)]
    banner = photo({'Winter':'lake-dawn','Spring':'lake-mist','Summer':'lake-shore','Fall':'lake-dusk'}[SEASON], HUB)
    body = f"""<div class="discover">
<nav class="crumb"><a href="/guide/">Guides</a> / Discover the Lake</nav>
{masthead('WallyMap · Lake journal', 'Discover the Lake', desc, '<a href="#stories">Browse the collection ↓</a>')}
<div class="panorama">{banner}</div>
<p class="fish-link"><a href="/guide/fishing.html">Fishing guide</a> · <a href="/guide/weekend-report.html">Get the Weekend Report</a> · <a href="/guide/share-wallymap.html">Share the map</a></p>
<h2>{SEASON} picks</h2>
<div id="stories">{''.join(cards[:3])}</div><h2>More from the lake</h2><div class="more-stories">{''.join(cards[3:])}</div></div>"""
    ld = {'@context':'https://schema.org','@type':'ItemList','name':'Discover the Lake','itemListElement':entries}
    page(HUB, 'Discover the Lake | Lake Wallenpaupack stories and maps · WallyMap', desc, body, ld, kick='')
    return search, desc
