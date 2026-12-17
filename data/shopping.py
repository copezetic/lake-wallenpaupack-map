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
        address = dict(p['facts'])['Address']
        addresses.append(address + ', PA')
        stops.append(((pid, name), note))
        photo = photos.get(pid)
        thumb = ''
        if photo:
            thumb = (f'<div class="store-photo"><img loading="lazy" referrerpolicy="no-referrer" '
                     f'src="{e(photo["src"])}" alt="" onerror="this.parentNode.remove()">'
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
    links = f'<a href="/?plan=antiques">Open trail in 3D</a> · <a href="{e(directions)}">Driving directions ↗</a>'
    header = masthead('WallyMap · Shopping', 'The antique trail from Hawley to Honesdale', plan['intro'], links)
    map_html = atlas(dict(map_title='Five stops along Route 6', stops=stops), 'trail-map', regional=True)
    return f"""<div class="discover shopping">
<nav class="crumb"><a href="/guide/things-to-do.html">Things to do</a> / <a href="/guide/things-to-do.html#shopping">Shopping</a> / Antique trail</nav>
{header}
<div class="trip">{map_html}<div class="trail-stops">
<h2>Start in Hawley</h2><ol>{''.join(rows[:3])}</ol>
<h2>Continue to Honesdale</h2><ol start="4">{''.join(rows[3:])}</ol></div></div>
<p class="trail-note">This five-stop outing is a WallyMap suggestion. For the regional mix of galleries, makers and antique shops, see the <a href="{ARTISAN}">PA Route 6 Artisan Trail itinerary</a>.</p>
</div>"""
