# Executed by seo_more.py. Build both the searchable cards and comparison
# from the same facts used in the static community pages.
_OV = json.load(open('community_overviews.json'))
if set(_OV['profiles']) != {t['n'] for t in COMS_}:
    raise ValueError('Community overview names must match the map')
_refs.extend(dict(n=t['n'], x=(t['lon']-M['lon0'])*M['kx'], z=(M['lat0']-t['lat'])*M['kz']) for t in _OV['towns'])
_comparisons = {}
_fields = ['Nearby towns', 'Neighborhood size', 'Amenities & services', 'Association dues', 'Nearest public lake access']
_miles_note = 'Straight-line distances from map pins. Roads may take you around the lake.'
_rates_note = 'Confirm dues, special assessments and dock availability with the association. Unverified dues may still apply.'

def _example_amount(item):
    value = f'${item["amount"]:,}'
    return value + ('/month lot rent' if item.get('rent') else '/year')

def _example_summary(info):
    entries = info.get('examples', [])
    if not entries:
        return ''
    rates = ' and '.join(_example_amount(x) for x in entries)
    return f'{entries[0]["year"]} listing{"s" if len(entries)>1 else ""} · {rates}'

def _example_note(info):
    entries = info.get('examples', [])
    if not entries:
        return ''
    rows = ''.join(f'<li><a rel="nofollow noopener" href="{e(x["url"])}">{e(x["property"])}</a><b>{e(_example_amount(x))}</b></li>' for x in entries)
    heading = 'Monthly lot rent' if entries[0].get('rent') else 'Annual association fees'
    note = ('Check the lease for current rent and utility charges.' if entries[0].get('rent') else
            'Each amount comes from a property listing. Check with the association for your lot’s dues and any extra assessments.')
    return f'<aside class="fee-sample"><h3>{heading} · {entries[0]["year"]} listing{"s" if len(entries)>1 else ""}</h3><ul>{rows}</ul><p>{note}</p></aside>'

def _snapshot(t, slug, info, towns):
    access = nearest(t, ACC)[0]
    public = f'{access["name"]} · {mi(t, access):.1f} mi'
    dues = info.get('dues', 'Current dues unverified')
    size = info.get('size', 'No verified count')
    features = info.get('features', 'Private amenities unverified')
    values = [' · '.join(towns), size, features, dues, public]
    # Keep search by mailing town useful when another town is physically closer.
    aliases = [town for town in TOWNS_ if town in info['lead']]
    _comparisons[slug] = dict(name=t['n'], values=values, towns=aliases, published=info.get('published', False), example=_example_summary(info))
    town_links = []
    for town, label in zip(nearest(t, _refs, 2), towns):
        if town['n'] in TOWNS_:
            town_links.append(f'<a href="/town/{sl(town["n"])}.html">{e(label)}</a>')
        else:
            town_links.append(e(label))
    amenity = e(features) if info.get('features') else f'Private amenities unverified. <a href="#public-access">Public access nearby ↓</a>'
    cells = ['<br>'.join(town_links), e(size), amenity, e(dues)]
    rows = ''.join(f'<div><dt>{label}</dt><dd>{value}</dd></div>' for label,value in zip(_fields, cells))
    text = ' '.join(info.get(k, '') for k in ('cost', 'extra')).strip()
    notes = f'<p>{e(text)}</p>' if text else ''
    sources = ' · '.join(f'<a href="{e(url)}" rel="noopener">{e(title)}</a>'
                         for title,url in (_OV['sources'][k] for k in info.get('sources', [])))
    cite = f'<p class="fine">Sources checked {e(_OV["checked"])} · {sources}</p>' if sources else ''
    return f"""<section class="area-overview">
<div class="area-head"><h2>At a glance</h2><a href="/guide/communities.html?compare={slug}#compare">Compare with another community →</a></div>
<dl>{rows}</dl>{_example_note(info)}{notes}{cite}
<p class="fine">{_miles_note} {_rates_note}</p></section>"""

def _comparison():
    data = json.dumps(_comparisons, ensure_ascii=False, separators=(',', ':')).replace('<', r'\u003c')
    options = ''.join(f'<option value="{slug}">{e(v["name"])}</option>' for slug,v in _comparisons.items())
    rows = ''.join(f'<tr><th colspan="2">{e(label)}</th></tr><tr><td></td><td></td></tr>' for label in _fields)
    return f"""<details id="compare" hidden>
<summary>Compare two communities</summary>
<div class="area-pickers"><label>First community<select>{options}</select></label><label>Second community<select>{options}</select></label></div>
<table aria-label="Community comparison" aria-live="polite"><thead><tr><th scope="col"><a></a></th><th scope="col"><a></a></th></tr></thead>
<tbody>{rows}</tbody></table><p class="fine">{_miles_note} {_rates_note} Listing amounts apply to individual properties. Choose a community name for details and sources.</p></details>
<script type="application/json" id="area-data">{data}</script>""" + """
<script>(()=>{
  const box = document.querySelector('#compare');
  const areas = JSON.parse(document.querySelector('#area-data').textContent);
  const selects = [...box.querySelectorAll('select')];
  const query = new URLSearchParams(location.search);
  const first = query.get('compare'), second = query.get('with');
  const known = key => Object.prototype.hasOwnProperty.call(areas, key);
  selects[0].value = known(first) ? first : 'wallenpaupack-lake-estates';
  selects[1].value = known(second) && second !== selects[0].value ? second :
    selects[0].value === 'the-hideout' ? 'wallenpaupack-lake-estates' : 'the-hideout';
  function display() {
    selects.forEach((s,i)=>{
      for(const opt of s.options) opt.disabled = opt.value === selects[1-i].value;
      const row = areas[s.value], link = box.querySelectorAll('thead a')[i];
      link.textContent = row.name;
      link.href = '/community/' + s.value + '.html';
      box.querySelectorAll('tbody td:nth-child('+(i+1)+')').forEach((td,j)=>{
        td.textContent=row.values[j];
        if(j===3 && row.example){
          const detail=document.createElement('strong');
          detail.className='area-rate';
          detail.textContent=row.example;
          td.append(detail);
        }
      });
    });
  }
  display();
  box.hidden = false;
  if (known(first)) box.open = true;
  box.addEventListener('change',()=>{
    display();
    const url = new URL(location.href);
    url.searchParams.set('compare',selects[0].value);
    url.searchParams.set('with',selects[1].value);
    url.hash='compare';
    history.replaceState(null,'',url);
  });
})();</script>"""


def _featured_communities():
    cards = []
    for name, (area, scale, description) in _community_media['featured'].items():
        key = sl(name)
        ph = _galleries[name][0]
        cards.append(f"""<article class="area-pick">
<a href="/community/{key}.html">
<span class="pick-photo"><img src="/img/communities/{key}-sm.jpg" alt="">
<img referrerpolicy="no-referrer" decoding="async" src="{e(ph['src'])}" alt="{e(ph['alt'])}" onerror="this.remove()"></span>
<span class="pick-area">{e(area)}</span>
<h3>{e(name)}</h3><span class="pick-size">{e(scale)}</span>
<p>{e(description)}</p>
<span class="pick-link">View community <span aria-hidden="true">→</span></span></a>
<small><a href="{e(ph['page'])}" rel="nofollow noopener">Photo · {e(ph['credit'])}</a></small></article>""")
    return f"""<section class="area-highlights" aria-labelledby="pick-label">
<div class="area-head"><h2 id="pick-label">Featured communities</h2>
<a href="#directory">Browse all {len(COMS_)} ↓</a>
<div class="pick-controls" hidden><button type="button" aria-label="Previous featured community">←</button>
<span aria-live="polite"></span><button type="button" aria-label="Next featured community">→</button></div></div>
<div class="area-picks">{''.join(cards)}</div></section>
<div id="directory" class="area-head"><h2>All communities</h2></div>"""


def _area_photos(name, src):
    photos = _galleries.get(name, [])
    archive = '<a href="https://pasda.psu.edu/uci/DataSummary.aspx?dataset=119">USDA FSA NAIP 2008 via PASDA</a>'
    # Always start with a neighborhood image, even if only nearby images load.
    slides = photos + [
        dict(src=src+'.jpg', year=2024, credit=_NAIP),
        dict(src=src+'-2008.jpg', year=2008, credit=archive)
    ] + _community_media['nearby'].get(name, [])
    figures, thumbs = [], []
    for i, item in enumerate(slides):
        url = item['src']
        year = item.get('year')
        nearby = item.get('near')
        if year:
            caption = f'{year} aerial view'
            alt = f'{year} aerial view of the area around {name}, Pennsylvania'
            credit = item['credit']
        else:
            caption = 'Nearby · '+nearby if nearby else item['alt']
            alt = item['alt']+' · '+(nearby or name)
            credit = f'<a href="{e(item["page"])}" rel="nofollow noopener">{e(item["credit"])}</a>'
        kind = ' class="map-photo"' if name == 'Laurel Lane' and 'map' in alt.lower() else ''
        figures.append(f"""<figure{kind}><img src="{e(url)}" width="896" height="504" referrerpolicy="no-referrer" decoding="async" alt="{e(alt)}">
<figcaption>{e(caption)} · {credit}</figcaption></figure>""")
        thumb = src+'-sm.jpg' if year==2024 else url
        tag = f'<span>{year}</span>' if year else '<span>Nearby</span>' if nearby else ''
        thumbs.append(f'<button type="button" aria-label="{e(caption)}"><img referrerpolicy="no-referrer" src="{e(thumb)}" alt="">{tag}</button>')
    return f"""<section class="area-gallery" aria-label="{e(name)} photos">
<div class="area-images" aria-live="polite">{''.join(figures)}</div>
<div class="area-thumbs" hidden>{''.join(thumbs)}</div></section>""" + """
<script>(()=>{
  const gallery = document.querySelector('.area-gallery');
  const figures = [...gallery.querySelectorAll('figure')];
  const bar = gallery.querySelector('.area-thumbs');
  const buttons = [...bar.querySelectorAll('button')];
  function show(index) {
    figures.forEach((figure,i)=>{
      figure.hidden=i!==index;
      buttons[i].setAttribute('aria-pressed',i===index);
    });
  }
  show(0);
  bar.hidden=false;
  buttons.forEach((btn,i)=>{
    btn.onclick=()=>show(i);
    const img = figures[i].querySelector('img');
    function failed(){
      btn.hidden = true;
      if(!figures[i].hidden) show(buttons.findIndex(b=>!b.hidden));
      bar.hidden = buttons.filter(b=>!b.hidden).length<2;
    }
    img.addEventListener('error',failed,{once:true});
    if(img.complete && !img.naturalWidth) failed();
  });
  gallery.onkeydown=event=>{
    if(event.key!=='ArrowLeft' && event.key!=='ArrowRight') return;
    const available=buttons.filter(b=>!b.hidden);
    if(!available.includes(event.target))return;
    event.preventDefault();
    const n=available.length;
    const next=available[(available.indexOf(event.target)+(event.key==='ArrowLeft'?-1:1)+n)%n];
    next.focus();
    next.click();
  };
})();</script>"""
