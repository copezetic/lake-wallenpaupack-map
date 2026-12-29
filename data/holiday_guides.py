"""Dated editorial notes for the 2026 holidays. Times and prices are specific to this edition."""
from html import escape

CHRISTMAS = 'christmas-at-lake-wallenpaupack'
NEW_YEAR = 'new-years-eve-at-lake-wallenpaupack'
GUIDES = {CHRISTMAS, NEW_YEAR}
CHRISTMAS_PATH = f'/guide/{CHRISTMAS}.html'
NEW_YEAR_PATH = f'/guide/{NEW_YEAR}.html'
ENTRY_POINTS = {
    'guide/events.html', 'guide/this-weekend.html',
    'event/festival-of-lights-public-night.html', 'event/santa-christmas-tree-express.html',
    'event/santa-christmas-tree-express-from-honesdale.html', 'event/new-year-s-eve-bash.html',
    'event/new-year-s-eve-specials-at-the-dock.html', 'event/paupack-polar-plunge.html',
    'event/first-day-hike.html', 'event/pocono-winter-wonderland-express.html',
}


def calendar_row(today):
    """Links from the Events guide to the weekend, month and live-music pages, so they are one tap away."""
    import datetime, os
    first = datetime.date.fromisoformat(today).replace(day=1)
    links = [('this-weekend', 'This weekend'), ('next-weekend', 'Next weekend'), ('weekends-at-lake-wallenpaupack', 'Weekends ahead')]
    for _ in range(3):
        slug = 'lake-wallenpaupack-events-in-' + first.strftime('%B').lower()
        if os.path.exists(f'../docs/guide/{slug}.html'):
            links.append((slug, first.strftime('%B')))
        first = (first.replace(day=28) + datetime.timedelta(days=4)).replace(day=1)
    links.append(('live-music-near-lake-wallenpaupack', 'Live music'))
    return '<p class="snl">' + ''.join(f'<a href="/guide/{s}.html">{t}</a>' for s, t in links) + '</p>'


def guide_links(path, today):
    row = calendar_row(today) if path == 'guide/events.html' else ''
    if path not in ENTRY_POINTS or not '2026-12-20' <= today <= '2027-01-01':
        return row
    links = []
    if path == 'event/santa-christmas-tree-express.html' and today <= '2026-12-24':
        links.append('<a href="/event/santa-christmas-tree-express-from-honesdale.html">Christmas Eve train from Honesdale · 10 am and 1 pm</a>')
    if today <= '2026-12-30':
        links.append(f'<a href="{CHRISTMAS_PATH}">Christmas week in Hawley &amp; Honesdale</a>')
    links.append(f'<a href="{NEW_YEAR_PATH}">New Year’s Eve at Lake Wallenpaupack</a>')
    return '<p class="snl">' + ''.join(links) + '</p>' + row


def planner(slug, today):
    if slug not in GUIDES or not '2026-12-20' <= today <= '2027-01-01':
        return ''
    if slug == CHRISTMAS:
        return f"""
        <p class="snl"><a href="#dec24">Christmas Eve</a><a href="#dec26">Dec 26–30</a>
        <a href="{NEW_YEAR_PATH}">New Year’s Eve →</a></p>
        <h2 id="dec24">Christmas Eve in Honesdale and Hawley</h2>
        <p>For a train ride and lunch, start in Honesdale. The
        <a href="/event/santa-christmas-tree-express-from-honesdale.html">Santa Christmas Tree Express</a>
        leaves at <strong>10 am and 1 pm on Thursday, December 24</strong>. The round trip takes about two hours.
        Check the <a href="https://waynecountypa.net/event/2026/12/honesdale-santa-christmas-tree-express-1">departure dates</a>
        and reserve with the <a href="https://www.thestourbridgeline.net/">Stourbridge Line</a> before heading to the station.</p>
        <p>After the morning train, <a href="/event/christmas-eve-at-the-brewery.html">Wallenpaupack Brewing Company</a>
        in Hawley lists a short menu from noon to 5 pm. In Lakeville,
        <a href="/event/christmas-candlelight-services.html">Wallenpaupack Church</a> has a 6 pm candlelight service on both December 23 and 24.</p>
        <p class="fine">Planning for Friday, December 25? These Christmas Eve hours don’t apply on Christmas Day.
        Call the <a href="/guide/restaurants.html">restaurant</a> directly before making the trip.</p>
        <h2 id="dec26">Things to do between Christmas and New Year’s</h2>
        <p>The <a href="/event/pocono-winter-wonderland-express.html">Pocono Winter Wonderland Express</a>
        leaves Honesdale at 1 pm on select dates starting December 26. Allow 90 minutes for the ride and
        check the railroad’s calendar for your date. Two other departures from the same station are the
        <a href="/event/runaway-train-beer-tasting-experience.html">beer tasting train on December 26</a>
        and the <a href="/event/wine-cheese-experience.html">wine and cheese train on December 30</a>.</p>
        <p>Prefer to stay in town? Try <a href="/event/sunday-music-bingo-at-crazy-country-club.html">Sunday music bingo</a>
        at 3 pm in Hawley on December 27, or register for the
        <a href="/event/eric-mintel-investigates-paranormal-talk.html">free folklore talk</a>
        at Wayne County Public Library in Honesdale on December 29 at 5:30 pm.</p>"""
    offers = [
        ('The Dock', 'the-dock', '11:30 am–8 pm', 'Regular menu and holiday specials by the lake. A good fit for an early meal.',
         '/event/new-year-s-eve-specials-at-the-dock.html', 'Menu details'),
        ('Glass at Ledges Hotel', 'ledges-hotel', '5–10 pm', 'Five courses by the waterfall and a champagne toast. $125 per person plus tax.',
         'https://business.northernpoconoschamber.com/calendar/Details/new-year-s-eve-around-the-globe-1987901?sourceTypeId=Hub', 'Dinner details'),
        ('The Settlers Inn', 'the-settlers-inn', '5:30–10 pm', 'Dinner with live music by Dan Bradley. $125 per person plus tax and service.',
         'https://business.northernpoconoschamber.com/calendar/Details/new-year-s-eve-dinner-1987905?sourceTypeId=Hub', 'Dinner details'),
        ('The Waterfront at Silver Birches', 'silver-birches', '8:30 pm–1 am', 'Buffet, DJ, dancing and a champagne toast. $99 per person plus tax and service.',
         'https://business.northernpoconos.org/calendar/Details/new-year-s-eve-bash-1987907?sourceTypeId=Hub', 'Party details'),
    ]
    rows = ''.join(
        f'<li><div><strong>{hours}</strong> · <a href="/place/{place}.html">{name}</a>'
        f'<br>{desc} <a href="{escape(url)}">{label} →</a></div></li>'
        for name, place, hours, desc, url, label in offers)
    return f"""
        <p class="snl"><a href="#dinner">Dining &amp; prices</a><a href="#midnight">Midnight party</a>
        <a href="#jan1">New Year’s Day</a></p>
        <h2 id="dinner">Where to eat in Hawley on December 31</h2>
        <ul class="l">{rows}</ul>
        <p class="fine">Prices are per guest. Check seating times, fees and availability with the venue before booking.</p>
        <h2 id="midnight">Which party goes past midnight?</h2>
        <p>The <a href="/event/new-year-s-eve-bash.html">New Year’s Eve Bash at Silver Birches</a> runs until 1 am.
        The Dock shares the address at 205 Route 507 but serves a separate menu until 8 pm.
        For dancing and the countdown, look for tickets to The Waterfront.</p>
        <h2 id="jan1">New Year’s Day on the lake</h2>
        <p>Two events start at 11 am on Friday, January 1, 2027. Watch the
        <a href="/event/paupack-polar-plunge.html">Paupack Polar Plunge</a> at 1st Klas Marina in Tafton,
        or register ahead for the <a href="/event/first-day-hike.html">First Day Hike at Lacawac Sanctuary</a>
        in Lake Ariel.</p>"""
