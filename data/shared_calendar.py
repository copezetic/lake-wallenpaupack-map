"""One dated listing per booking. Keep artist searches and the original organizer link."""
import json


RESTAURANT = 'Restaurant Month in Hawley & Honesdale'
MAP = '/guide/restaurant-month.html'
def title(g):
    prefix='Fireside Live · ' if g.get('what','').startswith('Fireside Live') else ''
    return prefix + g['act'] + ' at ' + g['venue']

def booking(g, events):
    for x in events:
        if x.get('d0') != g['d']: continue
        if g['act'].casefold()==x['n'].casefold(): return x
        if g['act'].casefold() in x.get('note','').casefold() and g['venue'].split(' – ')[0] in x.get('where',''): return x
    return None

def merge(data,music):
    rows=[dict(x) for x in data['events']]
    for g in music['gigs']:
        x=booking(g,rows)
        if x:
            x['artist']=g['act']
            x['venue']=g['venue']
        else:
            rows.append(dict(n=title(g),d0=g['d'],time=g.get('time',''),where=g.get('where',''),
                             lat=g.get('lat'),lon=g.get('lon'),note=g.get('what',''),url=g.get('url',''),
                             artist=g['act'],venue=g['venue'],gig=True))
    return rows

def photo(g,photos,venues):
    return photos.get(g['act']) or venues.get(g['venue'])

def export(rows, photos, venues):
    for x in rows:
        if x.get('gig'):
            ph=photo(dict(act=x['artist'],venue=x['venue']),photos,venues)
            if ph:photos[x['n']]=dict(ph,event=True)
    needed={r['n'] for r in rows if not r.get('gig')} | {r['artist'] for r in rows if r.get('artist')}
    needed.update(g['act'] for g in json.load(open('../docs/music.json')).get('weekly',[]))
    needed.update(m['n'] for m in json.load(open('../docs/events.json')).get('markets',[]))
    with open('../docs/calendar.json','w') as out:
        json.dump({'pictures':{k:[v['src'],v['credit']] for k,v in photos.items() if k in needed}},
                  out,ensure_ascii=False,indent=1)
