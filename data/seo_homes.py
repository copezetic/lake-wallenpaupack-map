# run inside build_seo.py, after seo_market.py: "Homes for sale around Lake Wallenpaupack" (guide/homes-for-sale.html).
# WallyMap holds no listing feed. The page does two honest things:
#  1. links to each lake ZIP code's own search on the big listing sites (a link, nothing copied), beside the month's counts from market.json
#  2. shows homes that the listing agent or brokerage sent in themselves (../docs/listings.json):
#       free entries  : "free": true with by / firm / phone, t, town, optional price, note, url, open, until. A line on this page only.
#       subscriber    : "ag": a code in agents.json. Also a pin on the map (docs/extras.js).
#     Nothing is ever read from a listing website. Entries past "until" drop off at the next build; demo entries never show here.
_HL = [l for l in (J('listings').get('listings') or []) if not l.get('demo') and not (l.get('until') and l['until'] < _TODAY)
       and (l.get('free') or l.get('ag') in _LIVE)]
HOMEZ = {z['n']: z['zip'] for z in MK['zips']}      # town name -> ZIP, for the links on town pages
_zl = lambda z: (f'<a href="https://www.zillow.com/homes/{z}_rb/" rel="nofollow noopener">Zillow</a> · '
                 f'<a href="https://www.realtor.com/realestateandhomes-search/{z}" rel="nofollow noopener">Realtor.com</a>')
_zt = ''.join(f'<tr id="z{z["zip"]}"><th>{e(z["n"])} <span style="font-weight:400;color:var(--mut)">{z["zip"]}</span></th><td>{n0(z["active"])}</td><td>{usd(z["price"])}</td><td>{_zl(z["zip"])}</td></tr>' for z in MK['zips'])
def _hopen(l):
    o = sorted((o for o in l.get('open') or [] if o['d'] >= _TODAY), key=lambda o: o['d'])
    return ''.join(f'<p class="oh"><b>Open house</b> {datetime.date.fromisoformat(x["d"]).strftime("%a, %b %-d")}{" · " + e(x["time"]) if x.get("time") else ""}</p>' for x in o)
def _hli(l):
    a = _LIVE.get(l.get('ag')) or {}
    by = ', '.join(x for x in (l.get('by') or a.get('name'), l.get('firm') or a.get('firm')) if x); ph = l.get('phone') or a.get('phone')
    return (f'<li><b>{e(l["t"])}</b>' + (f'<span>{e(l["town"])}</span>' if l.get('town') else '') + (f'<span class="pz">{e(l["price"])}</span>' if l.get('price') else '')
            + (f'<span>{e(l["note"])}</span>' if l.get('note') else '') + _hopen(l) + f'<span>Listed by {e(by)}' + (f' · <a href="tel:{e(re.sub(chr(92) + "D", "", ph))}">{e(ph)}</a>' if ph else '') + '</span><span>'
            + ' · '.join(x for x in ((f'<a href="{e(l["url"])}" rel="nofollow noopener">The agent\'s listing page</a>' if l.get('url') else ''),
                                     (f'<a href="/?home={l["lat"]},{l["lon"]}&amp;t={urllib.parse.quote(l["t"])}&amp;ag={e(l["ag"])}">See it on the 3D map</a>' if l.get('ag') and l.get('lat') is not None else '')) if x) + '</span></li>')
_hmail = ('mailto:info@wallymap.com?subject=' + urllib.parse.quote('Home for sale for WallyMap') + '&body=' + urllib.parse.quote(
    'Address or a label for the home:\nTown:\nAsking price:\nOne or two lines about it:\nLink to the listing on your own or your brokerage\'s website:\nOpen house dates and times, if any:\n\nYour name:\nBrokerage:\nPhone:\n\nI am the listing agent for this home, or I am sending it for the listing brokerage.\n'))
_hbody = _AGCSS + f'''<style>{TB}td:last-child{{white-space:nowrap}}td a,.hl a{{color:var(--acc)}}.hl{{list-style:none;padding:0;margin:10px 0;display:grid;grid-template-columns:repeat(auto-fill,minmax(290px,1fr));gap:10px}}
.hl li{{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:12px 15px}}.hl b{{font-size:17px;line-height:1.25}}.hl li>b{{display:block}}.hl span{{display:block;font-size:14.5px;color:var(--mut);margin-top:3px}}
.hl .pz{{font:600 20px var(--serif,Georgia),serif;color:var(--ink)}}.hl .oh{{margin:5px 0 0;font-size:14.5px}}.hl .oh b{{display:inline;font-size:14.5px;color:var(--sun)}}</style>
<h2>Search every home for sale, by ZIP code</h2>
<p>These are the eight ZIP codes around the lake. Each link opens that ZIP code's current homes for sale on the listing site itself, where the listings are complete and up to date.</p>
<div class="tw"><table><thead><tr><th>ZIP code</th><th>Homes for sale, {MN}</th><th>Median asking price</th><th>See them on</th></tr></thead>{_zt}</table></div>
<p class="fine">WallyMap does not hold or copy these listings and is not affiliated with either site. The counts and prices are <a href="{e(MK['source_url'])}" rel="nofollow noopener">{e(MK['source'])}</a> figures for {MN}, so the number you see today will differ. <a href="/guide/real-estate.html">All the market figures →</a></p>
<h2 id="sent">Homes sent in by their agents</h2>
{('<ul class="hl">' + ''.join(_hli(l) for l in sorted(_HL, key=lambda l: l["t"])) + '</ul><p class="fine">Each home here was sent in by its listing agent or brokerage, named on the card. Details are theirs: confirm everything with them. In alphabetical order.</p>') if _HL
  else '<div class="agi"><b>None yet.</b> This is where homes appear when the agent selling them sends them in. Agents: it is free, and the details are just below.</div>'}
<h2 id="agents-add">Agents: list a home here, free</h2>
<p>If you are the listing agent, or you are sending it for the listing brokerage, your home can be on this page at no charge.</p>
<ul><li>Send the address or a label, the town, the asking price, a line or two about it, and a link to the listing on your own or your brokerage's website.</li>
<li>Add open house dates and times and they show on the card until the day has passed.</li>
<li>The card names you and your brokerage, with your phone number.</li>
<li>It stays up for 60 days, or until you tell us it has sold. Send it again to keep it up.</li></ul>
<p><a class="btn" href="{e(_hmail)}">Email a home to info@wallymap.com</a> <a class="btn ghost" href="/advertise/">Pins on the 3D map and other paid options</a></p>
<p class="fine">Only the listing agent or brokerage may send a home, and nothing is ever copied from a listing website. A free card is a line on this page; a pin on the 3D map with what is nearby comes with an agent subscription and is marked Sponsored.</p>
<h2>Compare where a home sits</h2>
<p><a href="/guide/communities.html">Every lake community, on the map →</a><br><a href="/guide/real-estate.html#agents">Real estate agents around the lake →</a><br><a href="/guide/real-estate.html">Asking prices and days on market, month by month →</a></p>'''
guide('homes-for-sale', 'Homes for sale around Lake Wallenpaupack', f'Where to see every home for sale around Lake Wallenpaupack: a search link for each of the eight lake ZIP codes with {MN} counts and asking prices, plus homes sent in by their listing agents.', _hbody)
