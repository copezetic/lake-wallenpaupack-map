"""January 2027. Source checked Dec 28 at the joint partnerships' offer page."""
import json
from urllib.parse import quote_plus
from html import escape as esc

SOURCE = 'https://www.poconomountains.com/hawley/events/restaurant-month/'
# Existing pin or approximate location, public name, address, highlight, terms.
OFFERS = [
 ('greshams-chop-house-5625538227',"Gresham’s Chop House","2495 Route 6","From $15.95","Sunday pasta from $15.95. On Tuesdays two regular entrées include two salads and a shared appetizer or dessert up to $15. Wednesday wings and drafts are $1 each."),
 ('ov-bcd85f9e-19c',"Crazy Country Club","215 Main Avenue","Half-price drinks","Wednesday and Thursday from 11 am to 9 pm. All drinks, including soda."),
 ('ov-9ff88f25-004',"Hopping Eagle Brewing Company","2420 Route 6","$10","Build a tasting around a beer flight."),
 ('ov-e237a30c-bd2',"The Dock on Wallenpaupack","205 Route 507","$30 for two","Cajun tortellini Alfredo with a garden or Caesar salad at lunch or dinner. Eat here or take it home."),
 ('ledges-hotel-417768323',"Glass at Ledges Hotel","119 Falls Avenue","$16","Compare three 3 oz pours from Spain, Italy and France at dinner."),
 ('the-settlers-inn-417762893',"The Settlers Inn","4 Main Avenue","$16","Turkey pot pie at dinner or during weekend lunch."),
 ('cocoon-coffeehouse-12386300565',"Cocoon Coffeehouse & Bakery","8 Silk Mill Drive","$9","A breakfast sandwich and a 12 oz latte. Breakfast or lunch, here or to go."),
 ('ov-d4b96986-da2',"Paupack Watering Hole","153 Welwood Avenue","$20","Choose Bolognese, vodka sauce or white wine Florentine pasta with a salad and dessert. Dine in."),
 ('ov-076ea188-77e',"Cora’s 1850 Bistro","525 Welwood Avenue","Chef’s picks","Ask about lunch and dinner specials, featured drinks and dessert."),
 ('ov-614c8a64-acd',"Queen of Cups Coffee & Vintage","318 Main Avenue","$9","Pair a tres leches latte with a Mexican hot chocolate brownie."),
 ('ov-5a93625c-c26',"Mount Pleasant Herbary","1139 Main Street","Tea included","Order an individual tea party tray for a pot of tea on the house. Ask about blending your own herbal tea. Dine in."),
 ('ov-dc0124b5-d86',"Elegante Restaurant","851 Main Street","Dessert included","Order an entrée on Friday or Saturday evening and dessert is on the house. Dine in."),
 ((41.57508,-75.25679),"The Foodery at Maude Alley","1023 Main Street","50¢","Hot chocolate on Saturdays from 10 am to 5 pm. Pin near the Main Street entrance."),
 ('bistro-1202-14028926808',"Hotel Wayne Bistro","1202 North Main Street","$27.95","A 12 oz New York strip at lunch or dinner, any day of the week. Dine in."),
 ('ov-d2a473e8-f96',"Scarfalloto’s Townhouse Diner","920 Main Street","$22.95","Pulled pork mac and cheese with onion rings, slaw, cornbread, rolls and soup or salad. Dine in or take out."),
 ('ov-605f9a86-6a4',"Laurel’s Hometown Cafe","526 Main Street","10% donated","The café will give ten percent of sales to local charities."),
 ('ov-8f32d0ca-240',"Moka Origins","952 Bethany Turnpike","Free tours","See how chocolate is made and try samples on Saturdays between 10 am and 2 pm."),
 ((41.54771,-75.21234),"Lena’s","16 Beach Lake Highway","Free hot drink","Mention Restaurant Month for coffee or hot chocolate on the house. Approximate pin.")
]

def render(by, meta, today):
    photos = json.load(open('restaurant_photos.json'))
    assert len(photos)==len(OFFERS)
    expired=today>'2027-01-31'
    cards=[]
    for i, ((pin, name, street, price, details), photo) in enumerate(zip(OFFERS, photos),1):
        town='Hawley' if i<=10 else 'Honesdale'
        address=f'{street}, {town}, PA'
        if isinstance(pin,str):
            x,z=by[pin]['x'],by[pin]['z']
        else:
            x,z=(pin[1]-meta['lon0'])*meta['kx'], (meta['lat0']-pin[0])*meta['kz']
        directions='https://www.google.com/maps/dir/?api=1&amp;destination='+quote_plus(address)
        lake=f'<a href="/?p={pin}">3D map</a>' if isinstance(pin,str) else ''
        cards.append(f"""<article id="meal-{i}" class="meal" data-x="{x:.1f}" data-y="{z:.1f}" data-town="{town}">
          <div class="pic ph"><img referrerpolicy="no-referrer" src="{esc(photo['src'])}" alt="{esc(photo.get('alt',name))}" loading="lazy" onerror="eventPhotoFallback(this)">
          <a class="cr" target="_blank" rel="noopener" href="{esc(photo['page'])}">{esc(photo['credit'])}</a></div>
          <div class="rmtext"><small>{i:02d} &nbsp; {town}</small><strong>{esc(price)}</strong><h2>{esc(name)}</h2>
          <p class="rmaddr">{esc(street)}</p><p>{esc(details)}</p>
          <div><button type="button" data-focus="{i}">Locate</button><a href="{directions}">Directions ↗</a>{lake}</div></div></article>""")
    ph=photos[7]
    status='January 2027 has ended. These offers are archived.' if expired else 'January 1–31, 2027'
    return f"""
    <section class="rmhero"><img src="{esc(ph['src'])}" referrerpolicy="no-referrer" alt="{esc(ph['alt'])}" onerror="eventPhotoFallback(this)">
    <div><small>{status}</small><h1>Restaurant Month</h1><p>From a 50¢ cocoa on Main Street to dinner for two by the lake. Find all 18 stops in Hawley and Honesdale.</p>
    <a href="#meals">Explore the map ↓</a></div><a class="cr" href="{esc(ph['page'])}">{esc(ph['credit'])}</a></section>
    <div id="meals"><nav aria-label="Filter offers"><button data-town="" aria-pressed="true">All 18</button><button data-town="Hawley" aria-pressed="false">Hawley · 10</button><button data-town="Honesdale" aria-pressed="false">Honesdale · 8</button></nav>
    <div class="rmgrid"><aside><div id="rmmap" aria-label="Restaurant locations">
    <svg aria-hidden="true" preserveAspectRatio="none"><use class="rd" href="/lake.svg#rd"/><use class="lk" href="/lake.svg#lk"/></svg><svg id="rmleaders" aria-hidden="true"></svg>
    </div><div id="rmselected" aria-live="polite">Select a number to see the offer.</div>
    <p>Confirm availability and hours before heading out. Some photos illustrate the special. <a href="{SOURCE}">Official offers ↗</a></p></aside>
    <div class="rmlist">{''.join(cards)}</div></div></div><script defer src="/restaurant-month.js"></script>"""
