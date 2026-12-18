"""A self-guided shopping trip using the same stop order as WallyMap day plans."""
from html import escape as e
from urllib.parse import urlencode
from discover import masthead

ARTISAN = 'https://paroute6.com/artisan-trail/itineraries/pocono-mountains/'


def trail_opening(plan, places, slugs, atlas, photos):
    stops, addresses, rows = [], [], []
    for i, item in enumerate(plan['stops']):
        pid, note = item['poi'], item['note']
        p = places[pid]
        name = p['name']
        address = item.get('address') or dict(p['facts'])['Address']
        if not addresses or addresses[-1] != address + ', PA':
            addresses.append(address + ', PA')
        stops.append(((pid, name), note))
        photo = photos.get(pid)
        thumb = ''
        if photo:
            thumb = (f'<div class="store-photo"><img loading="lazy" referrerpolicy="no-referrer" '
                     f'src="{e(item.get("photo", photo["src"]))}" alt="{e(item.get("alt", ""))}" onerror="this.parentNode.remove()">'
                     f'<a href="{e(photo["page"])}" rel="noopener">Photo · {e(photo["credit"])}</a></div>')
        else:
            thumb = (f'<div class="store-photo"><svg class="shop-location" aria-hidden="true" '
                     f'viewBox="{p["x"]-400} {p["z"]-350} 800 700">'
                     '<use href="/shopping-map.svg#street" stroke="#9da799"/>'
                     '<use href="/shopping-map.svg#main" stroke="#c88953" stroke-width="2"/>'
                     '<use href="/shopping-map.svg#lk" fill="#73a9ba"/>'
                     f'<circle cx="{p["x"]}" cy="{p["z"]}" r="54" fill="#b73c09" stroke="white" stroke-width="16"/></svg>'
                     f'<a href="/?p={pid}">View on map</a></div>')
        rows.append(f"""<li>{thumb}<div><h3><a href="/place/{slugs[pid]}.html">{e(name)}</a></h3>
<small>{e(address)}</small><p>{e(note)}</p>
<a class="find-stop" data-stop="{i}" href="#trail-map">Show stop {i+1}</a> · <a href="/?p={pid}">Open in 3D ↗</a></div></li>""")
    directions = 'https://www.google.com/maps/dir/?' + urlencode({
        'api':1, 'travelmode':'driving', 'origin':addresses[0],
        'waypoints':'|'.join(addresses[1:-1]), 'destination':addresses[-1]})
    links = f'<a href="/?plan={plan["id"]}">Open trail in 3D</a> · <a href="{e(directions)}">Driving directions ↗</a>'
    if plan['id'] == 'artisan':
        return artisan_opening(plan, atlas, stops, rows, links)
    header = masthead('WallyMap · Shopping', 'The antique trail from Hawley to Honesdale', plan['intro'], links)
    map_html = atlas(dict(map_title='Five stops along Route 6', stops=stops), 'trail-map', regional=True)
    return f"""<div class="discover shopping">
<nav class="crumb"><a href="/guide/things-to-do.html">Things to do</a> / <a href="/guide/things-to-do.html#shopping">Shopping</a> / Antique trail</nav>
{header}
<div class="trip">{map_html}<div class="trail-stops">
<h2>Start in Hawley</h2><ol>{''.join(rows[:3])}</ol>
<h2>Continue to Honesdale</h2><ol start="4">{''.join(rows[3:])}</ol></div></div>
<p class="trail-note">This five-stop outing is a WallyMap suggestion. Explore the <a href="/guide/route-6-artisan-trail.html">Route 6 Artisan Trail map</a> or see the regional <a href="{ARTISAN}">PA Route 6 Artisan Trail itinerary</a>.</p>
</div>"""


def artisan_opening(plan, atlas, stops, rows, links):
    header = masthead('WallyMap · Hawley to Honesdale', 'PA Route 6 Artisan Trail', plan['intro'], links)
    map_html = atlas(dict(map_title='Six stops along Route 6', stops=stops), 'trail-map', regional=True)
    return f"""<div class="discover shopping artisan">
<nav class="crumb"><a href="/guide/things-to-do.html">Things to do</a> / <a href="/guide/things-to-do.html#shopping">Shopping</a> / Route 6 Artisan Trail</nav>
{header}
<div class="trip">{map_html}<div class="trail-stops">
<h2>Hawley</h2><ol>{''.join(rows[:3])}</ol>
<h2>White Mills</h2><ol start="4">{rows[3]}</ol>
<p><a href="https://dorflinger.org/dorflinger-suydam/visit-dorflinger/">Museum dates and sanctuary hours ↗</a></p>
<h2>Honesdale</h2><ol start="5">{''.join(rows[4:])}</ol>
</div></div>
<p class="trail-note">WallyMap picked this local drive from the <a href="https://paroute6.com/wp-content/uploads/2026/04/PA-Rt-6-Artisan-Trail-Map-2026_5-final.pdf">2026 PA Route 6 Alliance trail map (PDF)</a>. Check each venue’s hours before setting out. The <a href="https://theartfactoryofwhitemills.com/">Art Factory of White Mills</a> on the printed map has closed.</p>
<p>More time for vintage finds? <a href="/guide/antique-shops-near-lake-wallenpaupack.html">Follow WallyMap’s antique trail →</a></p>
</div>"""


def artisan_guide(page, plan, places, slugs, atlas, photos, site):
    title = 'PA Route 6 Artisan Trail Map | Hawley, White Mills & Honesdale'
    desc = 'Explore six PA Route 6 Artisan Trail stops near Lake Wallenpaupack with photos, an interactive map and driving directions from Hawley to Honesdale.'
    items = [{'@type':'ListItem', 'position':i, 'name':places[s['poi']]['name'],
              'url':f"{site}/place/{slugs[s['poi']]}.html"} for i, s in enumerate(plan['stops'], 1)]
    page('guide/route-6-artisan-trail.html', title, desc, trail_opening(plan, places, slugs, atlas, photos),
         {'@context':'https://schema.org','@type':'ItemList','name':plan['title'],'itemListElement':items},
         kick='', mapb=('?plan=artisan','Trail in 3D'))
    return desc
