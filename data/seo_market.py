# run inside build_seo.py: the real estate market guide, from ../docs/market.json
MK = J('market'); MN = datetime.date(int(MK['month'][:4]), int(MK['month'][4:]), 1).strftime('%B %Y')
usd = lambda v: '—' if v is None else f'${v:,.0f}'; pct = lambda v: '' if v is None else f' ({v * 100:+.0f}% vs a year ago)'; n0 = lambda v: '—' if v is None else f'{v:,.0f}'
def mrow(x, lab): return f'<tr><th><a href="/guide/homes-for-sale.html?q={x["zip"]}">{e(lab)}</a></th><td>{usd(x["price"])}</td><td>{n0(x["active"])}</td><td>{n0(x["days"])}</td><td>{usd(x["ppsf"])}</td></tr>'
TB = 'table{border-collapse:collapse;width:100%;margin:10px 0;font-size:16px}th,td{text-align:right;padding:6px 8px;border-bottom:1px solid var(--line)}th:first-child,td:first-child,tr th{text-align:left}thead th{color:var(--mut);font-weight:500;font-size:14px}.tw{overflow-x:auto}'
head = '<thead><tr><th>Town and ZIP</th><th>Median asking price</th><th>Homes for sale</th><th>Median days listed</th><th>Asking $ / sq ft</th></tr></thead>'
cty = ''.join(f'<h3 style="font-size:26px;margin:.8em 0 0">{e(c["n"])}</h3><div class="st"><div><b>{usd(c["price"])}</b><span>Median asking price</span><em>{pct(c["price_yy"]).strip(" ()")}</em></div><div><b>{n0(c["active"])}</b><span>Homes for sale</span><em>{pct(c["active_yy"]).strip(" ()")}</em></div><div><b>{n0(c["days"])}</b><span>Median days listed</span></div><div><b>{c["reduced_share"] * 100:.0f}%</b><span>Listings with a price cut in the month</span></div></div>' for c in MK['counties'])
hist = ''
for k, hs in MK['history'].items():
    hist += f'<h3>{e(k)} · {MN.split()[0]} since {hs[0]["y"]}</h3><div class="tw"><table><thead><tr><th>Year</th><th>Median asking price</th><th>Homes for sale</th><th>Median days listed</th></tr></thead>' + ''.join(f'<tr><th>{h["y"]}</th><td>{usd(h["price"])}</td><td>{n0(h["active"])}</td><td>{n0(h["days"])}</td></tr>' for h in hs) + '</table></div>'
def market_graph(history):
    # Same calendar month, common price scale. Keep the original data tables
    # below the chart for readers who want the complete series or have JS off.
    names = list(history)
    years = [h['y'] for h in history[names[0]]]
    if (len(names) != 2 or len(years) < 2 or years != list(range(years[0], years[-1]+1))
            or any([h['y'] for h in rows] != years or any(not h['price'] for h in rows)
                   for rows in history.values())):
        return ''
    high = math.ceil(max(h['price'] for rows in history.values() for h in rows) / 100000) * 100000
    month = MN.split()[0]
    def x(i): return 48 + 456 * i / (len(years)-1)
    def y(price): return 175 - 156 * price / high
    grid = ''.join(f'<path d="M48 {y(n):.2f}h456"/><text x="40" y="{y(n)+5:.2f}" text-anchor="end">{("$"+str(n//1000)+"k") if n else "$0"}</text>'
                   for n in range(0,high+1,100000))
    lines, legend = '', ''
    for k,(name,rows) in enumerate(history.items()):
        points = ' '.join(f'{x(i):.2f},{y(h["price"]):.2f}' for i,h in enumerate(rows))
        lines += f'<polyline class="series-{k}" points="{points}"/>'
        legend += f'<span class="series-{k}">{e(name)}<b>{usd(rows[-1]["price"])}</b></span>'
    labels = ''.join(f'<text x="{x(i):.2f}" y="199" text-anchor="middle">{year}</text>'
                     for i,year in enumerate(years) if i%2==0 or i==len(years)-1)
    return f'''<section class="estate-graph" aria-labelledby="trend-title">
<h3 id="trend-title">Median asking prices each {month}</h3>
<div class="trend-values"><strong>{years[-1]}</strong>{legend}</div>
<svg aria-hidden="true" viewBox="-12 0 548 209">{grid}{labels}{lines}<line x1="504" x2="504" y1="8" y2="175"/></svg>
<label hidden>Explore by year<input type="range" aria-label="Compare {month} asking prices by year" min="{years[0]}" max="{years[-1]}" value="{years[-1]}" step="1"></label>
</section>'''

def estate_hero(image, label, heading, intro, links):
    actions = ''.join(f'<a class="btn{" ghost" if i else ""}" href="{e(url)}">{e(text)}</a>'
                      for i,(url,text) in enumerate(links))
    return hero(image, label, heading, intro, actions).replace('class="hero"','class="hero estate"',1)

body = f'''<style>{TB}</style>
<nav class="estate-jumps" aria-label="Market sections"><a href="#prices">ZIP prices</a><a href="#agents">Find an agent</a><a href="/guide/communities.html">Compare communities →</a></nav>
<h2>{MN} at a glance</h2>
<p>These are asking prices for all of Pike and Wayne counties. Waterfront homes are only part of the market.</p>{cty}
{market_graph(MK['history'])}
<details class="estate-trends"><summary>View yearly prices, inventory and days listed</summary>{hist}</details>
<h2 id="prices">Around the lake, by ZIP code</h2>
<p>Choose a ZIP code to see current listings within five miles of shore. The table covers the entire ZIP in {MN}.</p>
<div class="tw estate-zip"><table>{head}{''.join(mrow(z, f"{z['n']} ({z['zip']})") for z in MK['zips'])}</table></div>
<p class="fine">ZIP codes with only a handful of listings can swing widely from month to month.</p>

{agents_section()}
<h2>A second-home market</h2><div class="st">{''.join(f'<div><b>{s["share"]:.1f}%</b><span>{e(s["n"])}: housing units kept for seasonal or occasional use</span></div>' for s in MK['seasonal'])}</div>
<p class="fine">Listing figures from <a href="{e(MK['source_url'])}" rel="nofollow noopener">{e(MK['source'])}</a>, residential listings data for {MN}. Asking prices cover whole counties and ZIP codes. Final sale prices may differ. Seasonal housing shares come from U.S. Census Bureau American Community Survey 5-year estimates. This information is for general reference.</p>'''
guide('real-estate', 'Lake Wallenpaupack real estate market',
      f'Compare {MN} asking prices, inventory and days on market around Lake Wallenpaupack. Search the local agent and brokerage directory.',
      body, mapq='?market=zips', mapw='Map ZIP prices',
      top=lambda _:estate_hero('lake-dusk', f'Market report · {MN}', 'Lake Wallenpaupack real estate',
          'Compare asking prices, explore communities and find a local agent.',
          [('/guide/homes-for-sale.html','Browse listings'),('/?market=zips','Map ZIP prices')]))
