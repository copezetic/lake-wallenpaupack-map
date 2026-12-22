# run inside build_seo.py: the real estate market guide, from ../docs/market.json
MK = J('market'); MN = datetime.date(int(MK['month'][:4]), int(MK['month'][4:]), 1).strftime('%B %Y')
usd = lambda v: '—' if v is None else f'${v:,.0f}'; pct = lambda v: '' if v is None else f' ({v * 100:+.0f}% vs a year ago)'; n0 = lambda v: '—' if v is None else f'{v:,.0f}'
def mrow(x, lab): return f'<tr><th>{e(lab)}</th><td>{usd(x["price"])}</td><td>{n0(x["active"])}</td><td>{n0(x["days"])}</td><td>{usd(x["ppsf"])}</td></tr>'
TB = 'table{border-collapse:collapse;width:100%;margin:10px 0;font-size:16px}th,td{text-align:right;padding:6px 8px;border-bottom:1px solid var(--line)}th:first-child,td:first-child,tr th{text-align:left}thead th{color:var(--mut);font-weight:500;font-size:14px}.tw{overflow-x:auto}'
head = '<thead><tr><th></th><th>Median asking price</th><th>Homes for sale</th><th>Median days listed</th><th>Asking $ / sq ft</th></tr></thead>'
cty = ''.join(f'<h3 style="font-size:26px;margin:.8em 0 0">{e(c["n"])}</h3><div class="st"><div><b>{usd(c["price"])}</b><span>Median asking price</span><em>{pct(c["price_yy"]).strip(" ()")}</em></div><div><b>{n0(c["active"])}</b><span>Homes for sale</span><em>{pct(c["active_yy"]).strip(" ()")}</em></div><div><b>{n0(c["days"])}</b><span>Median days listed</span></div><div><b>{c["reduced_share"] * 100:.0f}%</b><span>Listings with a price cut in the month</span></div></div>' for c in MK['counties'])
hist = ''
for k, hs in MK['history'].items():
    hist += f'<h2>{e(k)}: each {MN.split()[0]} since {hs[0]["y"]}</h2><div class="tw"><table><thead><tr><th>Year</th><th>Median asking price</th><th>Homes for sale</th><th>Median days listed</th></tr></thead>' + ''.join(f'<tr><th>{h["y"]}</th><td>{usd(h["price"])}</td><td>{n0(h["active"])}</td><td>{n0(h["days"])}</td></tr>' for h in hs) + '</table></div>'
body = f'''<style>{TB}</style><p><a class="btn" href="/guide/homes-for-sale.html">Browse homes &amp; land for sale →</a> <a class="btn ghost" href="/?homes">Open listing map</a></p><h2>{MN} at a glance</h2>{cty}
<h2>Around the lake, by ZIP code</h2><div class="tw"><table>{head}{''.join(mrow(z, f"{z['n']} ({z['zip']})") for z in MK['zips'])}</table></div>
<p class="fine">ZIP codes with only a handful of listings swing widely from month to month.</p>{hist}
{agents_section()}
<h2>A second-home market</h2><div class="st">{''.join(f'<div><b>{s["share"]:.1f}%</b><span>{e(s["n"])}: housing units kept for seasonal or occasional use</span></div>' for s in MK['seasonal'])}</div>
<p class="fine">Listing figures: <a href="{e(MK['source_url'])}" rel="nofollow noopener">{e(MK['source'])}</a>, residential listings data for {MN}. They describe homes listed for sale (asking prices), not recorded sale prices, and cover whole counties and ZIP codes, not just lakefront. Seasonal housing shares: U.S. Census Bureau, American Community Survey 5-year estimates. General information only, not an appraisal or advice.</p>'''
guide('real-estate', 'Lake Wallenpaupack real estate market', f'Housing market statistics for the Lake Wallenpaupack area in {MN}: asking prices, homes for sale and days on market for Pike and Wayne counties and the ZIP codes around the lake.', body, mapq='?market', mapw='See the market on the map')
