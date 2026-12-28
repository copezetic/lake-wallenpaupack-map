"""Build the guide and its map from the same dated cards. Never guess a venue's coordinates."""
import hashlib
import html
import json
import re
from urllib.parse import quote


def minutes(label):
    # Use a shared suffix in "2–5 pm" but keep 11–2 pm on the morning side of noon.
    label = label.lower().replace("noon", "12 pm").replace("midnight", "12 am")
    match = re.search(r'\b(1[0-2]|[1-9])(?::([0-5]\d))?\s*(am|pm)?(?:\s*(?:–|-|to)\s*(\d+)(?::\d+)?\s*(am|pm))?', label)
    if not match:
        return 1440
    hour, mins, period, end, shared = match.groups()
    if not (period or shared):
        return 1440
    hour = int(hour) % 12
    pm = period == 'pm' if period else (shared == 'pm' and hour <= int(end) % 12)
    return (hour + 12 * pm) * 60 + int(mins or 0)


def build(days, groups, continuous, dates, card, hero, future=None):
    esc = html.escape
    tabs, sections, entries = [], [], []
    for day, cards in [(d, groups[d]) for d in days] + [(None, continuous)]:
        if not cards:
            continue
        slug = day.strftime('%a').lower() if day else 'all-days'
        title = day.strftime('%A, %B %-d') if day else 'All weekend'
        if day:
            tabs.append(f'<a href="#{slug}">{day.strftime("%a %-d")}</a>')
        rows = []
        for c in cards:
            raw = c['kind'].split(' · ', 1)[-1].strip()
            if not raw or re.match(r'^[A-Za-z]+,? \w+ .*20\d\d$', raw):
                raw = 'See schedule'
            # Multi-day events can give a different start time on each day.
            if day and re.search(r'\b(?:Fri|Sat|Sun)\b', raw):
                raw = next((s.strip() for s in raw.split(',') if s.strip().startswith(day.strftime('%a'))), raw)
            rows.append((minutes(raw), raw, c))
        blocks = []
        for _, time, c in sorted(rows, key=lambda r: r[0]):
            name, address = c['name'], c.get('sub', '')
            key = hashlib.sha256('|'.join([day.isoformat() if day else days[0].isoformat(), name, time, address]).encode()).hexdigest()[:16]
            located = c['x'] is not None and c['z'] is not None
            url = '/?outing=' + key if located else ('https://www.google.com/maps/search/?api=1&query=' + quote(address + ', PA') if address else '')
            entries.append(dict(key=key, day=title, time=time, name=name, where=address, x=c['x'], z=c['z'],
                                url=c.get('url'), note=c.get('note', ''), map=url))
            details = f'<details><summary>More info</summary><p>{esc(c["note"])}</p></details>' if c.get('note') else ''
            block = card(dict(c, id='wk-'+key, kind=time, note='', maph=url, urlw='Details ↗'), extra=details)
            blocks.append(block.replace('class="cr">Photo: ', 'class="cr">').replace('>3D map</a>', '>View on map</a>' if located else '>Find address ↗</a>'))
        sections.append(f'<section class="wk-day" id="{slug}"><h2>{title}</h2><ul class="fg">{"".join(blocks)}</ul></section>')
    data=dict(dates=dates, end=days[-1].isoformat(), events=entries)
    if future is None:
        with open('../docs/outings.json', 'w') as out:
            json.dump(data, out, ensure_ascii=False, indent=2)
    else:
        future[data['end']]=data
    count = len({c['id'] for c in continuous + [c for cs in groups.values() for c in cs]})
    if any(c['x'] is not None for c in entries):
        tabs.append('<a class="wk-map" href="/?outing=all">Map all</a>')
    head = hero('lake-mist', 'Lake Wallenpaupack', 'This weekend', f'{dates}  ·  {count} event' + ('' if count == 1 else 's'), '')
    result = ('<div id="wk">' + head + '<nav aria-label="Weekend dates">' + ''.join(tabs) + '</nav>'
            + '<a class="wk-sub" href="#weekly">Get next weekend’s picks by email ↓</a>'
            + ''.join(sections) + '</div>')

    if future is not None:
        data['html']=result
    return result
