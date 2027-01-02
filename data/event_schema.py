"""Editorial event details shared by the regional and WallyMap page builders."""
import html
from urllib.parse import urlsplit, urljoin

# First-party calendars only. Never attribute a tourism directory as presenter.
HOSTS = {
 'wallyicefest.com':'Wally Ice Fest', 'theatreworks.us':'TheatreWorks New Milford',
 'saranaclakeartworks.org':'Saranac Lake ArtWorks', 'slfl.org':'Saranac Lake Free Library',
 'lakeplacidlibrary.org':'Lake Placid Public Library','adirondackartistsguild.com':'Adirondack Artists Guild',
 'lakeplacidsinfonietta.org':'Lake Placid Sinfonietta','lakeplacidarts.org':'Lake Placid Center for the Arts',
 'brookfieldtheatre.org':'Brookfield Theatre for the Arts','jccinsherman.org':'JCC in Sherman',
 'brookfieldlibrary.org':'Brookfield Library','newmilford.libcal.com':'New Milford Public Library',
 'danburyconcert.org':'Danbury Concert Association','mtarboretum.org':'Mountain Top Arboretum',
 'catskillmtn.org':'Catskill Mountain Foundation','huntermtn.com':'Hunter Mountain',
 'windhammountainclub.com':'Windham Mountain Club','lacawac.org':'Lacawac Sanctuary',
 'thecooperageproject.org':'The Cooperage Project','threehammerswinery.com':'Three Hammers Winery',
 'thesettlersinn.com':'The Settlers Inn','mths.org':'Mountain Top Historical Society',
}
ACTS = {'Dinner & Music with DeadGrass':'DeadGrass', "Michele Urban's Big Snow Music Show":'Michele Urban',
 'Piano Man: The Story of Billy Joel':'John Tuohy','Monique Marvez Is No Joke':'Monique Marvez',
 'The Corvettes':'The Corvettes','Tramps Like Us':'Tramps Like Us','WCSU Orchestra':'WCSU Orchestra',
 'Bobby Rush Revue':'Bobby Rush','Quinto Elemento by Flamenco Vivo Carlota Santana':'Flamenco Vivo Carlota Santana',
 'Nordic Crescent Moon Party':'Sometimes Jeff','Supper Club Unplugged':'Erin McClelland',
 "Valentine's Day Dinner at Glass":'Ben Yates'}

def enrich(ld, e, image=None):
    esc = lambda s: html.escape(str(s), quote=True)
    title = e['n']
    url = e.get('url') or ''
    host = (urlsplit(url).hostname or '').lower()
    key = host.removeprefix('www.')
    org = HOSTS.get(key)
    home = 'https://' + host + '/'
    if key == 'wcsu.edu' and '/svpca/event/' in url:
        org, home = 'Visual & Performing Arts Center at WCSU', 'https://www.wcsu.edu/svpa/'
    if url == 'https://www.lakeplacid.com/adkwinterpride':
        org, home = 'Adirondack Winter Pride', url
    name = e.get('organizer') or org
    lines = []
    if name:
        ld['organizer'] = {'@type':'Organization','name':name}
        link = e.get('organizerUrl') or (home if name == org else '')
        if link.startswith('https://'):
            ld['organizer']['url'] = link
            lines.append(f'Organizer · <a href="{esc(link)}">{esc(name)}</a>')
        elif not e.get('organizer'):
            lines.append('Organizer · ' + esc(name))
    if image:
        ld['image'] = urljoin(ld.get('url',''),image)
    if e.get('scheduled') is not False:
        ld.setdefault('eventStatus','https://schema.org/EventScheduled')
    act = e.get('performer') or ACTS.get(title)
    if act and act not in title + (e.get('note') or '') and not e.get('performer'):
        act = None
    tickets, rates = '', []
    if key == 'wcsu.edu' and title.startswith('Tapestry: A Voice Area') and e['d0']=='2027-02-07':
        act = 'WCSU voice students'
        tickets = 'https://www.eventbrite.com/e/tapestry-a-voice-area-celebration-of-heritage-through-art-song-tickets-2007063893133'
        rates = [('Advance',10),('At the door',15)]
    if key == 'theatreworks.us' and title.startswith('The Road to Damascus') and e['d0']=='2027-04-29':
        act = 'TheatreWorks New Milford'
        tickets = 'https://ci.ovationtix.com/35926/production/1297831'
        rates = [('Regular',30),('Student or military with ID',25)]
    if act:
        typ = 'Person' if act in ('Michele Urban','John Tuohy','Monique Marvez','Bobby Rush','Erin McClelland','Ben Yates') else 'PerformingGroup'
        ld['performer'] = {'@type':typ,'name':act}
        lines.append('Featuring · '+esc(act))
    if e.get('free'):
        ld['isAccessibleForFree'] = True
        if url.startswith('https://'):
            rates, tickets = [('Free admission',0)], url
    if rates:
        ld['offers'] = [{'@type':'Offer','name':label,'price':price,'priceCurrency':'USD','url':tickets}
                        for label,price in rates if label!='At the door']
        if not e.get('free'):
            lines.append(f'<a href="{esc(tickets)}">Tickets</a> · '+' · '.join(f'{label} ${price}' for label,price in rates))
    return ''.join('<p>'+x+'</p>' for x in lines)
