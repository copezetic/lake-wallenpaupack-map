"""WallyMap fishing access planner and a reader for PFBC Table 2."""
from html import escape as e
from discover import masthead

FISH = '/guide/what-fish-are-in-lake-wallenpaupack.html'
LAKE = 'https://www.pa.gov/agencies/fishandboat/about-us/pfbc-lakes/lake-wallenpaupack'
DOCKS = 'https://www.pa.gov/agencies/fishandboat/newsroom/public-boat-docks-to-be-removed-mangan-cove-lake-wallenpaupack-sep2026'
LOAN = 'https://www.poconomountains.com/plan-your-vacation/explore-our-area/lake-wallenpaupack/'
FISHING = 'https://www.pa.gov/content/dam/copapwp-pagov/en/fishandboat/documents/education/activitiesandeducationportal/popularsportfishes.pdf'
STRIPER = 'https://www.dnr.sc.gov/fish/species/stripedbass.html'

# PFBC Lake Wallenpaupack report, April 2021. Only variable-mesh nets, never pool with Table 3.
CATCH = [
    ('Walleye', 189, 'Try a jig near gravel or rock as the light fades. Let it reach bottom, lift it briefly, then let it settle again.'),
    ('Yellow perch', 128, 'Start a small piece of worm close to bottom. Raise it a little between casts to see whether the fish are feeding higher.'),
    ('Smallmouth bass', 28, 'Look for a seam between weeds and stone. Bring a small crankbait along that edge so it stays over the change in cover.'),
    ('Chain pickerel', 21, 'Pickerel and northern pike appear in separate rows of the survey. Check the identification and rules for each before keeping a fish.'),
    ('Striped bass', 13, 'Stripers feed on smaller fish. Watch for schools of baitfish and try a lure with a similar silhouette. The survey counted hybrids separately.'),
    ('Black crappie', 6, 'If you can see a fallen tree in the water, work a small jig under a float just outside the branches.'),
    ('Bluegill', 4, 'Start with a small hook, a bit of worm and a float along a weedy edge. Shorten the line below the float if the hook keeps picking up weeds.'),
    ('Largemouth bass', 1, 'Work a soft plastic worm along a patch of vegetation. Pause where the edge opens into a pocket of clear water.'),
]


def species_header(title, description):
    links = '<a href="#survey">Compare eight species ↓</a> · <a href="/guide/fishing.html">Fishing access map →</a>'
    return ('<div class="discover"><nav class="crumb"><a href="/guide/">Guides</a> / '
            '<a href="/guide/fishing.html">Fishing</a> / Species</nav>'
            + masthead('WallyMap · Angler’s guide', title, description, links) + '</div>')


def survey(data, photo, atlas):
    report = next(s['url'] for s in data['sources'] if 'biologist' in s['n'])
    rows = ''.join(f"""<details id="fish-{name.lower().replace(' ', '-')}">
<summary><span>{e(name)}</span><span class="catch-bar"><i style="width:{count/189:.2%}"></i></span>
<b>{count}</b></summary><p>{e(note)}</p></details>""" for name, count, note in CATCH)
    stops = [
        ('spinnler-point', 'The report illustrates a brown trout and a walleye from experimental nets near this point. This is the type of gear used for the counts here.'),
        (('boat-launch-2670938738', 'Wilsonville'), 'A separate large-mesh net near the campground caught striped bass and channel catfish. Those catches appear in Table 3, outside this chart.'),
        (('boat-launch-1594865050', 'Mangan Cove'), 'The survey lists this public access area for anglers. Its pin identifies the launch, not a sampling site.'),
    ]
    area = atlas(dict(map_title='Places in the 2021 report', stops=stops), 'survey-map')
    figure = photo('spinnler-point', FISH[1:])
    return f"""<div class="discover survey-layout"><section id="survey"><p class="kick">Field notes · April 5–9, 2021</p>
<h2>What turned up in ten nets?</h2>
<p>Pennsylvania biologists counted 419 fish in ten experimental gill nets at Lake Wallenpaupack. Walleye and yellow perch accounted for 317 of them. The season, locations and net mesh shaped the catch. These counts describe that survey alone and cannot predict today’s bite.</p>
<p>Choose a species for a fishing tip. The bars compare eight selected species. Counts exclude the four nets with larger, fixed mesh.</p>
<div class="survey-label">Species <span>Fish counted</span></div>{rows}
<p class="fine">Counts from <a href="{e(report)}#page=4">PFBC Table 2</a>. Fishing notes draw on <a href="{FISHING}">Pennsylvania sportfish guidance</a> and <a href="{STRIPER}">striped bass feeding habits</a>.</p>
<p><a class="btn" href="/guide/fishing.html">Find a place to fish →</a></p></section>
<div class="survey-places">{area}
<p>These are general landmarks. The report names areas near two catches, without giving precise positions. A survey location gives no permission to fish from private land.</p>
{figure}</div></div>"""


def fishing_guide(page, data, photo, atlas, sections, sources, site):
    path = 'guide/fishing.html'
    pools = {s['title']:s['items'] for s in data['sections']}
    launch = {i['n']:i for i in pools['Where to launch']}
    shops = {i['n']:i for i in pools['Tackle and guides']}
    mangan = (launch['Mangan Cove access']['poi'], 'Mangan Cove')
    ironwood = ('ironwood-point-recreation-area-campground-1236537363', 'Ironwood Point')
    # Points identify the access properties. No invented positions for individual piers.
    groups = [
        ('shore', 'From shore', 'Two piers and a shoreline walk', 'mangan-cove',
         'For a pier, compare Mangan Cove at the Hawley end with Ironwood Point farther south. For a bank, start at Tafton. Check posted hours and seasonal access before leaving.',
         [(mangan, 'PFBC lists an accessible pier at this Route 590 access area. Check pier conditions separately from the seasonal boat docks.'),
          (('lm-tafton-dike','Tafton Dike'), 'Shore fishing near Routes 6 and 507. Leave room behind you for people walking the dike.'),
          (ironwood, 'PFBC lists an accessible fishing pier here. This pin marks the recreation area. Ask the operator about the route to the pier and day access.')]),
        ('launch', 'By boat', 'Five lake launches', 'ironwood-point',
         'Mangan Cove is the free public launch. Brookfield’s four launches charge a fee, waived for campers. Check water level, ramp access and dock status separately.',
         [(mangan, 'Off Route 590 near Route 6. The ramp and the seasonal courtesy docks are separate facilities.'),
          ((launch['Wilsonville Recreation Area']['poi'], 'Wilsonville'), 'Near Hawley on Ammon Drive. Check with the campground for seasonal launch hours.'),
          (('ov-fffccd88-413','Caffrey'), 'Lakeville access on Lakeshore Drive. This pin identifies the recreation area.'),
          (ironwood, 'Approach from Burns Hill Road in Greentown. Check in with the recreation area before launching.'),
          ((launch['Ledgedale Recreation Area']['poi'], 'Ledgedale'), 'The launch on Ledgedale Road serves the narrow creek end of the reservoir.')]),
        ('gear', 'Get gear', 'Borrow or buy in Hawley', 'lake-shore',
         'Trying fishing for the first time? Start at the visitors center. Check availability before making the trip and ask when the equipment needs to be returned.',
         [(('lake-wallenpaupack-visitor-center-199030220', 'Lake visitors center'), 'The loan program includes a rod, reel and tackle box. Bring your driver’s license for the loan form. Ask what bait to bring.'),
          *[((shops[name]['poi'], name), note) for name, note in [
              ('Wallenpaupack Sports Shop', 'For a lake outing, call to check bait and tackle availability before heading to the ramp.'),
              ('Housefly Fishing', 'A fly shop in Hawley. Ask about flies and leaders if you plan to fish a nearby stream.')]]]),
    ]
    desc = 'Compare Lake Wallenpaupack fishing piers, bank access, five boat launches and tackle loans on an interactive map. Explore the local fish survey.'
    links = f'<a href="{FISH}#survey">Explore fish by species →</a> · <a href="#reference">Rules &amp; guides ↓</a>'
    modes, panels, search = [], [], []
    for key, label, title, image, intro, stops in groups:
        modes.append(f'<a href="#{key}">{label}</a>')
        search.append((title, 'Lake Wallenpaupack fishing', '/'+path+'#'+key, 1,
                       label+' fishing '+ ' '.join(place[1] for place,note in stops)+' '+intro))
        stoplist = ''.join(f'<a href="#map-{key}" data-stop="{i}"><b>{i+1}</b>{e(name)}</a>'
                           for i, ((pid,name),note) in enumerate(stops))
        figure = photo(image, path if key=='shore' else None)
        more = (f'<a href="{LOAN}">Loan program details ↗</a>' if key=='gear' else
                f'<a href="{LAKE}">PFBC access information ↗</a>')
        panels.append(f"""<section class="trip" id="{key}" aria-label="{label}">
<div class="trip-info"><h2>{e(title)}</h2><p>{e(intro)}</p>
<div class="stop-list">{stoplist}</div><p>{more}</p></div>
{atlas(dict(stops=stops, map_title=label+' · access map'), 'map-'+key)}
{figure}</section>""")
    search.append(('Lake Wallenpaupack fish survey', 'Fishing by species', FISH+'#survey', 1,
                   'striper hybrid panfish '+ ' '.join(name for name,_,_ in CATCH)))
    rules = ''.join(f'<details><summary>{e(group["title"])}</summary>'
                    + sections({'sections':[dict(group,title='')]}).replace('<h2></h2>', '') + '</details>'
                    for group in data['sections'])
    body = f"""<div class="discover angler">
<nav class="crumb"><a href="/guide/">Guides</a> / <a href="/guide/discover-the-lake.html">Discover the Lake</a> / Fishing</nav>
{masthead('WallyMap · Angler’s guide','Fishing Lake Wallenpaupack', 'Choose a place to see it on the map and check access before you go.', links)}
<nav class="methods" aria-label="Plan a fishing trip">{''.join(modes)}</nav>
{''.join(panels)}
<p class="dock-note"><b>Mangan Cove · winter 2026–27</b> The Commission scheduled boat dock removal for September 2026. It expects the docks back in late March 2027 if water levels and weather allow. <a href="{DOCKS}">Read the dock notice</a>.</p>
<div id="reference"><h2>Fishing reference</h2>
<p>Check the <a href="{e(data['sources'][1]['url'])}">current Pennsylvania fishing regulations</a> before your trip. Access pins mark facilities. They do not predict catches or grant permission to cross private property.</p>
{rules}<p class="fine">{e(data['fine'])}</p>{sources(data)}</div>
<nav class="next-story"><a href="{FISH}#survey">Species and survey results →</a>
<a href="/guide/ice-fishing-on-lake-wallenpaupack.html">Ice fishing guide →</a></nav></div>"""
    ld = {'@context':'https://schema.org','@type':'WebPage','name':'Fishing Lake Wallenpaupack',
          'url':site+'/'+path,'description':desc,'image':site+'/img/areas/mangan-cove.jpg'}
    page(path, 'Lake Wallenpaupack fishing map | Piers, launches and tackle · WallyMap', desc, body, ld, kick='', mapb=('?fishing','Fishing in 3D'))
    return desc, search
