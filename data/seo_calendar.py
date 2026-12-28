# run inside seo_more.py, after the event data is loaded: calendar pages people search for by date rather than by event name.
#   guide/next-weekend.html                              the weekend after "this weekend"
#   guide/weekends-at-lake-wallenpaupack.html            the next eight weekends on one page
#   guide/lake-wallenpaupack-events-in-<month>.html      one page per month that has something listed
#   guide/<holiday>-at-lake-wallenpaupack.html           a holiday weekend, once it is within 60 days and has three things on
#   guide/live-music-at-<venue>.html                     a venue with three or more dated music nights ahead
# Everything comes from events.json and music.json, so the pages change whenever those files do. A page that had content on an
# earlier build and has none now is rewritten as a short pointer and left out of the sitemap, so an old link never lands on stale dates.
import weekend as _wkmod
_CALP = 'guide/'
_cal_made = set()
_cal_mslug = lambda d: 'lake-wallenpaupack-events-in-' + d.strftime('%B').lower()
_cal_rng = lambda a, b: a.strftime('%B %-d') + '–' + (b.strftime('%-d') if b.month == a.month else b.strftime('%B %-d'))
def _cal_span(x):
    a = _Dt(x['d0']); return a, (_Dt(x['d1']) if x.get('d1') else a)
def _cal_market_season(m, day):
    if day.isoformat() in m.get('skip',[]) or (_jd(day) != m['dow']) or (m.get('d1') and not (m.get('d0', '') <= day.isoformat() <= m['d1'])): return None
    return next((q for q in m['seasons'] if 'm0' not in q or (q['m0'] <= day.month <= q['m1'] if q['m0'] <= q['m1'] else day.month >= q['m0'] or day.month <= q['m1'])), None)
def _cal_weekly_on(g, day): return _jd(day) == g['dow'] and g.get('d0', '') <= day.isoformat() <= g.get('d1', '9') and day.isoformat() not in g.get('skip', [])
def _cal_day(day, pre):
    """Cards for everything listed on one date, earliest first."""
    iso = day.isoformat(); out = []
    for x in _EV['events']:
        if not x.get('d0'): continue
        a, b = _cal_span(x)
        if not a <= day <= b or (x.get('dates') and iso not in x['dates']): continue
        k = sl(x['n'])
        out.append(_pp(f'{pre}{iso}-e-{k}', x['n'], x.get('time') or 'See schedule', x.get('lat'), x.get('lon'), cat='nature', sub=x.get('where', ''), note=x.get('note', ''),
                       href='/' + _EVP[k] if k in _EVP else x.get('url', ''), maph=None, url=x.get('url'), urlw='Organiser’s page', badge='<span class="ico">🎟️</span>', ph=_EPH.get(x['n'])))
    for i, m in enumerate(_EV.get('markets', [])):
        se = _cal_market_season(m, day)
        if se: out.append(_pp(f'{pre}{iso}-m-{i}', m['n'], 'Market · ' + m['time'], se.get('lat'), se.get('lon'), cat='food', sub=se['where'], note=m.get('note', ''), href=m.get('url', ''), maph=None, url=m.get('url'), urlw='Organiser’s page', badge='<span class="ico">🧺</span>', ph=_EPH.get(m['n'])))
    for i, g in enumerate(_MU.get('gigs', [])):
        if g['d'] == iso and not cal.booking(g,_EV['events']): out.append(_pp(f'{pre}{iso}-g-{i}', f'{g["act"]} at {g["venue"]}', 'Live music · ' + g.get('time', ''), g.get('lat'), g.get('lon'), cat='food', sub=g.get('where', ''), note=g.get('what', ''), href=g.get('url', ''), maph=None, url=g.get('url'), urlw='Venue’s page', badge='<span class="ico">🎸</span>', ph=_EPH.get(g['act']) or _vph(g['venue'])))
    for i, g in enumerate(_MU.get('weekly', [])):
        if _cal_weekly_on(g, day): out.append(_pp(f'{pre}{iso}-w-{i}', f'{g["act"]} · {g["venue"]}', 'Weekly live music · ' + g.get('time', ''), g.get('lat'), g.get('lon'), cat='food', sub=g.get('where', ''), note=g.get('what', ''), href=g.get('url', ''), maph=None, url=g.get('url'), urlw='Venue’s page', badge='<span class="ico">🎸</span>', ph=_EPH.get(g['act']) or _vph(g['venue'])))
    return sorted(out, key=lambda c: _wkmod.minutes(c['kind'].split(' · ', 1)[-1]))
def _cal_cards(days, pre):
    h = ''; names = set()
    for d in days:
        cs = _cal_day(d, pre)
        if cs: h += f'<h2 id="{d.strftime("%a").lower()}-{d.day}">{d.strftime("%A, %B %-d")}</h2><ul class="fg">' + ''.join(_card(c) for c in cs) + '</ul>'
        names.update(c['name'] for c in cs)
    return h, len(names)
def _cal_rows(days, pre):
    rows = []
    for d in days:
        for c in _cal_day(d, pre):
            h = c.get('href') or ''; rel = ' rel="nofollow noopener"' if h.startswith('http') else ''
            nm = f'<a href="{e(h)}"{rel}>{e(c["name"])}</a>' if h else f'<b>{e(c["name"])}</b>'
            rows.append(f'<li>{nm}<small>{d.strftime("%a, %b %-d")} · {e(c["kind"])}' + (f' · {e(c["sub"])}' if c.get('sub') else '') + '</small></li>')
    return rows
_CAL_FINE = lambda: f'<p class="fine">Events and music come from the organisers’ and venues’ own pages, checked {e(_EV["updated"])}. WallyMap is not the organiser; dates, times and prices can change, so confirm before you go. Page refreshed {TODAY}.</p>'
def _cal_links(*skip):
    ls = [('this-weekend', 'This weekend'), ('next-weekend', 'Next weekend'), ('weekends-at-lake-wallenpaupack', 'Weekends ahead'), ('events', 'All events'), ('live-music-near-lake-wallenpaupack', 'Live music'), ('restaurants', 'Where to eat'), ('places-to-stay', 'Places to stay')]
    return '<p class="snl">' + ''.join(f'<a href="/guide/{s}.html">{t}</a>' for s, t in ls if s not in skip) + '</p>'
def _cal_guide(slug, title, desc, body, ptitle):
    guide(slug, title, desc, body, ptitle=ptitle); _cal_made.add(f'guide/{slug}.html')
# months that will get a page: decided before the event pages are written, so each event can link to its month
def _cal_month_items(first):
    nxt = (first.replace(day=28) + datetime.timedelta(days=4)).replace(day=1); last = nxt - datetime.timedelta(days=1)
    dated = sorted((x for x in _EV['events'] if x.get('d0') and (x.get('d1') or x['d0']) >= TODAY and _cal_span(x)[0] <= last and _cal_span(x)[1] >= first), key=lambda x: x['d0'])
    yearly = [x for x in _EV['events'] if not x.get('d0') and x.get('usual') and x.get('sort') and _Dt(x['sort']).month == first.month]
    gigs = sorted((g for g in _MU.get('gigs', []) if TODAY <= g['d'] and first.isoformat() <= g['d'] <= last.isoformat()), key=lambda g: g['d'])
    return dated, yearly, gigs, last
_cal_firsts = []
_d = _td.replace(day=1)
for _ in range(12):
    _cal_firsts.append(_d); _d = (_d.replace(day=28) + datetime.timedelta(days=4)).replace(day=1)
_CAL_MONTHS = {f.strftime('%Y-%m'): f for f in _cal_firsts if sum(map(len, _cal_month_items(f)[:3])) >= 3}    # fewer than three would be a thin page
def _cal_mlink(iso):
    f = _CAL_MONTHS.get(iso[:7]); return f'<a href="/guide/{_cal_mslug(f)}.html">More in {f.strftime("%B")} →</a>' if f else ''
def _nth_weekday(y, m, wd, n):
    d = datetime.date(y, m, 1); d += datetime.timedelta(days=(wd - d.weekday()) % 7); return d + datetime.timedelta(weeks=n - 1)
def _last_monday(y, m):
    d = datetime.date(y, m + 1, 1) - datetime.timedelta(days=1); return d - datetime.timedelta(days=d.weekday())
def _cal_holidays(y):
    long_wk = lambda mon: (mon - datetime.timedelta(days=3), mon)
    j4 = datetime.date(y, 7, 4)
    return [('mlk-weekend-at-lake-wallenpaupack', 'Martin Luther King Jr. weekend', *long_wk(_nth_weekday(y, 1, 0, 3))),
            ('presidents-day-weekend-at-lake-wallenpaupack', 'Presidents’ Day weekend', *long_wk(_nth_weekday(y, 2, 0, 3))),
            ('memorial-day-weekend-at-lake-wallenpaupack', 'Memorial Day weekend', *long_wk(_last_monday(y, 5))),
            ('fourth-of-july-at-lake-wallenpaupack', 'Fourth of July', j4 - datetime.timedelta(days=2), j4 + datetime.timedelta(days=1)),
            ('labor-day-weekend-at-lake-wallenpaupack', 'Labor Day weekend', *long_wk(_nth_weekday(y, 9, 0, 1))),
            ('columbus-day-weekend-at-lake-wallenpaupack', 'Columbus Day weekend', *long_wk(_nth_weekday(y, 10, 0, 2)))]
def _cal_build():
    span = lambda a, n: [a + datetime.timedelta(days=i) for i in range(n)]
    # ---- next weekend
    nf = _fri + datetime.timedelta(days=7); nd = span(nf, 3); nr = _cal_rng(nd[0], nd[-1])
    h, n = _cal_cards(nd, 'nw-')
    _cal_guide('next-weekend', f'Next weekend at Lake Wallenpaupack ({nr})',
               f'What is on around Lake Wallenpaupack next weekend, {nr}: events, markets and live music in Hawley, Honesdale and around the lake, each linked to the organiser.',
               f'<div id="next-dates" data-until="{_sun.isoformat()}">' + (h or '<p>Nothing dated is listed yet for next weekend. See <a href="/guide/events.html">all upcoming events</a>.</p>')
               + f'<p>{_cal_mlink(nd[0].isoformat())}</p></div>' + _cal_links('next-weekend') + _CAL_FINE(), f'Next weekend at Lake Wallenpaupack, {nr} | WallyMap')
    # ---- the weekends ahead, on one page
    body = ''; tot = 0
    for w in range(0, 8):
        ds = span(_fri + datetime.timedelta(days=7 * w), 3); rows = _cal_rows(ds, f'wa{w}-'); tot += len(rows)
        lab = 'This weekend · ' if w == 0 else 'Next weekend · ' if w == 1 else ''
        more = ' <a href="/guide/this-weekend.html">Full page →</a>' if w == 0 else ' <a href="/guide/next-weekend.html">Full page →</a>' if w == 1 else ''
        body += f'<h2 id="w{ds[0].isoformat()}">{lab}{_cal_rng(ds[0], ds[-1])}, {ds[-1].year}</h2>' + ('<ul class="l">' + ''.join(rows) + '</ul>' if rows else '<p>Nothing dated is listed yet.</p>') + (f'<p>{more}</p>' if more else '')
    _cal_guide('weekends-at-lake-wallenpaupack', 'Upcoming weekends at Lake Wallenpaupack',
               f'The next eight weekends around Lake Wallenpaupack, Friday to Sunday: {tot} dated events, markets and music nights in Hawley, Honesdale and around the lake.',
               body + _cal_links('weekends-at-lake-wallenpaupack') + _CAL_FINE(), 'Upcoming weekends at Lake Wallenpaupack: events by weekend | WallyMap')
    # ---- one page per month
    order = sorted(_CAL_MONTHS.values())
    for first in order:
        dated, yearly, gigs, last = _cal_month_items(first); mn = first.strftime('%B'); my = first.strftime('%B %Y')
        cards = []
        for i, x in enumerate(dated):
            a, b = _cal_span(x); day = f'{a.day}' if b == a else (f'{a.day}–{b.day}' if b.month == a.month else f'{a.day}+')
            k = sl(x['n']); c = _evc(x, f'{first.month}-{i}', f'<span class="dtb"><i>{a.strftime("%b")}</i><b>{day}</b><u>{a.strftime("%a") if b == a else "to " + b.strftime("%b %-d")}</u></span>', _when(x), ' · '.join(v for v in (x.get('time'), x.get('where')) if v))
            if k in _EVP: c['href'] = cal.MAP if x['n']==cal.RESTAURANT else '/' + _EVP[k]
            cards.append(c)
        ycards = [_evc(x, f'y{first.month}-{i}', f'<span class="dtb"><i>Usually</i><b>{first.strftime("%b")}</b><u>date to come</u></span>', 'Usually: ' + x['usual'], ' · '.join(v for v in (('Last held ' + x['last']) if x.get('last') else '', x.get('where')) if v)) for i, x in enumerate(yearly)]
        for c, x in zip(ycards, yearly):
            if sl(x['n']) in _EVP: c['href'] = '/' + _EVP[sl(x['n'])]
        mk = []
        for m in _EV.get('markets', []):
            days = [d for d in span(max(first, _td), (last - max(first, _td)).days + 1) if _cal_market_season(m, d)] if last >= _td else []
            if days: mk.append(f'<li>{(f"""<a href="{e(m["url"])}" rel="nofollow noopener">{e(m["n"])}</a>""" if m.get("url") else "<b>" + e(m["n"]) + "</b>")}<small>{_DOW[m["dow"]]}s · {e(m["time"])} · {e(_cal_market_season(m, days[0])["where"])}</small></li>')
        gl,wl=[],[]
        for i,g in enumerate(gigs):
            day=_Dt(g['d'])
            badge=f'<span class="dtb"><i>{day.strftime("%b")}</i><b>{day.day}</b><u>{day.strftime("%a")}</u></span>'
            gl.append(_card(_pp(f'gig-{i}',cal.title(g),'Live music · '+g.get('time',''),g.get('lat'),g.get('lon'),start=g['d'],end=g['d'],music=True,sub=g.get('where'),note=g.get('what'),href=g['url'],url=g['url'],urlw='Venue’s page',maph=None,badge=badge,ph=_EPH.get(g['act']) or _vph(g['venue']))))
        for i,g in enumerate(_MU.get('weekly',[])):
            if any(_cal_weekly_on(g, d) for d in span(max(first,_td),max((last-max(first,_td)).days+1,0))):
                wl.append(_card(_pp(f'weekly-{i}',cal.title(g),f'Every {_DOW[g["dow"]]} · '+g.get('time',''),sub=g.get('where'),href=g['url'],maph=None,ph=_EPH.get(g['act']) or _vph(g['venue']))))
        i = order.index(first); pn = ''.join(f'<a href="/guide/{_cal_mslug(o)}.html">{"← " if o < first else ""}{o.strftime("%B %Y")}{" →" if o > first else ""}</a>' for o in order[max(i - 1, 0):i] + order[i + 1:i + 2])
        parts = [f'{len(dated)} dated event' + ('' if len(dated) == 1 else 's')] * bool(dated) + [f'{len(gl)} music night' + ('' if len(gl) == 1 else 's')] * bool(gl) + [f'{len(yearly)} yearly event' + ('' if len(yearly) == 1 else 's') + ' usually held this month'] * bool(yearly)
        body = ((f'<h2 id="dated">Events in {e(my)}</h2><ul class="fg">' + ''.join(_card(c) for c in cards) + '</ul>') if cards else '')
        body += (f'<h2 id="yearly">Usually in {e(mn)}, date to come</h2><ul class="fg">' + ''.join(_card(c) for c in ycards) + '</ul>') if ycards else ''
        body += (f'<h2 id="music">Live music in {e(my)}</h2><ul class="fg">' + ''.join(gl + wl) + '</ul><p><a href="/guide/live-music-near-lake-wallenpaupack.html">All live music →</a></p>') if gl or wl else ''
        body += (f'<h2 id="markets">Farmers markets in {e(mn)}</h2><ul class="l">' + ''.join(mk) + '</ul>') if mk else ''
        _cal_guide(_cal_mslug(first), f'Lake Wallenpaupack events in {my}',
                   f'What is on around Lake Wallenpaupack in {my}: ' + ', '.join(parts) + ' in Hawley, Honesdale and around the lake, each linked to the organiser.',
                   (_RLINK if first.isoformat()=='2027-01-01' else '') + body + (f'<p class="snl">{pn}</p>' if pn else '') + _cal_links() + _CAL_FINE(), f'Lake Wallenpaupack events in {my}: what’s on in Hawley and Honesdale | WallyMap')
    # ---- holiday weekends, once close enough to have a real line-up
    for slug, name, a, b in sorted(_cal_holidays(_td.year) + _cal_holidays(_td.year + 1), key=lambda r: r[2]):
        if b < _td or a > _td + datetime.timedelta(days=60) or f'guide/{slug}.html' in _cal_made: continue
        ds = span(a, (b - a).days + 1); h, n = _cal_cards(ds, 'hd-')
        if n < 3: continue
        r = _cal_rng(a, b) + f', {b.year}'
        _cal_guide(slug, f'{name} at Lake Wallenpaupack, {b.year}',
                   f'{name} around Lake Wallenpaupack, {r}: {n} events, markets and music nights in Hawley, Honesdale and around the lake, day by day.',
                   h + f'<p>{_cal_mlink(a.isoformat())}</p>' + _cal_links() + _CAL_FINE(), f'{name} at Lake Wallenpaupack, {r}: things to do | WallyMap')
    # ---- a venue's music nights
    byv = {}
    for g in sorted(_MU.get('gigs', []), key=lambda g: g['d']):
        if g['d'] >= TODAY: byv.setdefault(g['venue'], []).append(g)
    for v, gs in byv.items():
        if len(gs) < 3: continue
        g0 = gs[0]
        rows = ''.join(f'<li><b>{_Dt(g["d"]).strftime("%A, %B %-d")}' + (f' · {e(g["time"])}' if g.get('time') else '') + f'</b> {e(g["act"])}<small>' + e(' '.join(t for t in (g.get('what', ''), g.get('cover', '')) if t)) + '</small></li>' for g in gs)
        _cal_guide('live-music-at-' + sl(v), f'Live music at {v}',
                   f'{len(gs)} upcoming music nights at {v}' + (f', {g0["where"]}' if g0.get('where') else '') + f': who is playing and when, from {_Dt(gs[0]["d"]).strftime("%B %-d")} to {_Dt(gs[-1]["d"]).strftime("%B %-d, %Y")}.',
                   '<h2>Upcoming dates</h2><ul class="l">' + rows + '</ul>' + host_link(g0)
                   + (f'<p><a href="{e(g0["url"])}" rel="nofollow noopener">The venue’s own calendar →</a></p>' if g0.get('url') else '') + _cal_links() + _CAL_FINE(), f'Live music at {v}: upcoming dates | WallyMap')
    # ---- a calendar page left over from an earlier build with nothing to show now
    for f in sorted(glob.glob('../docs/guide/lake-wallenpaupack-events-in-*.html') + glob.glob('../docs/guide/live-music-at-*.html') + [f'../docs/guide/{s}.html' for s, *_ in _cal_holidays(_td.year)]):
        p = f[len('../docs/'):]
        if p in _cal_made or not os.path.exists(f): continue
        t = re.search(r'<h1>(.*?)</h1>', open(f).read()); t = re.sub(r',? 20\d\d$', '', html.unescape(t.group(1))) if t else 'Lake Wallenpaupack calendar'
        page(p, f'{t} | WallyMap', 'Nothing is listed on this page right now.', f'<h1>{e(t)}</h1><p class="cx"><b>Nothing is listed here right now.</b> Dates are added as organisers publish them.</p>' + _cal_links(), kick='')
        URLS.remove(p)
    print(len(_cal_made), 'calendar pages')
