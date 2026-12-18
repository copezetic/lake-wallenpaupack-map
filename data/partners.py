"""Public partner resources and preview of this week's guide."""
from html import escape as e
from discover import season_links, SEASON

def resources(page, hero, outings):
    partner = 'guide/share-wallymap.html'
    report = 'guide/weekend-report.html'
    desc = 'Add a free interactive Lake Wallenpaupack map, badge or visitor link to a rental welcome book, community site or local business page.'
    body = hero('lake-dusk','For local partners','Share the lake map',desc,'')
    body += '''<section class="resources" id="share-kit"><div><h2>Make a link for your visitors</h2>
<label>Where will you share it?<select id="audience"><option value="rental">Rental or hotel</option>
<option value="agent">Real estate office</option><option value="business">Business, marina or association</option>
<option value="other">Travel blog or tourism guide</option></select></label>
<label>What should open?<select id="destination"><option value="/">Interactive lake map</option>
<option value="/guide/this-weekend.html">This weekend</option>
<option value="/guide/communities.html">Communities and HOA fees</option>
<option value="/guide/discover-the-lake.html">Seasonal stories</option>
<option value="/guide/weekend-report.html">Newsletter signup</option></select></label>
<label>Format<select id="format"><option value="link">Link for email or a welcome book</option>
<option value="badge">Website badge</option><option value="frame">Interactive 3D map</option></select></label>
<p id="share-help">Paste the link into a guest email or digital welcome book.</p>
<label>Copy this to your site<textarea readonly rows="4">https://wallymap.com/?utm_source=rental</textarea></label>
<button type="button" class="btn" id="copy-code">Copy link</button> <span role="status"></span></div>
<div><h2>Preview</h2><div id="sample"><a href="/"><img width="248" height="72" alt="Explore Lake Wallenpaupack with WallyMap" src="/explore-lake.svg"></a></div>
<p class="fine">Free to use. For a map centered on a specific business, open its WallyMap listing and use the sharing tools there.</p>
<p class="fine">We count visits by partner type. No names or guest details are added to your link.</p></div></section>'''
    page(partner,'Free Lake Wallenpaupack map widget and badges | WallyMap',desc,body,kick='')
    desc = 'Get five local events and a seasonal lake story on Thursdays. Plan a weekend around Hawley with dates, venues and a map in one free email.'
    image = {'Winter':'lake-dawn','Spring':'lake-mist','Summer':'lake-shore','Fall':'lake-dusk'}[SEASON]
    body = hero(image,'This Weekend at Wally','The WallyMap Weekend Report',desc,'<a class="btn" href="#weekly">Get the free email ↓</a>')
    body += '<h2>From the weekend guide · '+e(outings['dates'])+'</h2><ol class="sample-picks">'
    picks = []
    for day, quota in [('Fri',1),('Sat',2),('Sun',2),('',5)]:
        for event in outings['events']:
            if not quota or len(picks)==5: break
            if event['day'].startswith(day) and not any(p['name']==event['name'] or p['where']==event['where'] for p in picks):
                picks.append(event)
                quota -= 1
    for event in sorted(picks,key=outings['events'].index):
        body += f"""<li><small>{e(event['day'])} · {e(event['time'])}</small>
<a href="/guide/this-weekend.html#f-wk-{e(event['key'])}">{e(event['name'])}</a>{e(event['where'])}</li>"""
    body += '</ol><p><a href="/guide/this-weekend.html">Weekend calendar and map →</a></p>' + season_links()
    page(report,'Lake Wallenpaupack Weekend Report | Free WallyMap newsletter',desc,body,kick='')
    return [('Share the map','Partner tools','/'+partner,1,'badge widget rental embed visitor welcome book'),
            ('WallyMap Weekend Report','Newsletter','/'+report,1,'subscribe email events Thursday')]
