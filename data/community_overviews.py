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

def _snapshot(t, slug, info, towns):
    access = nearest(t, ACC)[0]
    public = f'{access["name"]} · {mi(t, access):.1f} mi'
    dues = info.get('dues', 'Current dues unverified')
    size = info.get('size', 'No verified count')
    features = info.get('features', 'Private amenities unverified')
    values = [' · '.join(towns), size, features, dues, public]
    # Keep search by mailing town useful when another town is physically closer.
    aliases = [town for town in TOWNS_ if town in info['lead']]
    _comparisons[slug] = dict(name=t['n'], values=values, towns=aliases, published=info.get('published', False))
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
<dl>{rows}</dl>{notes}{cite}
<p class="fine">{_miles_note} {_rates_note}</p></section>"""

def _comparison():
    data = json.dumps(_comparisons, ensure_ascii=False, separators=(',', ':')).replace('<', r'\u003c')
    options = ''.join(f'<option value="{slug}">{e(v["name"])}</option>' for slug,v in _comparisons.items())
    rows = ''.join(f'<tr><th colspan="2">{e(label)}</th></tr><tr><td></td><td></td></tr>' for label in _fields)
    return f"""<details id="compare" hidden>
<summary>Compare two communities</summary>
<div class="area-pickers"><label>First community<select>{options}</select></label><label>Second community<select>{options}</select></label></div>
<table aria-label="Community comparison" aria-live="polite"><thead><tr><th scope="col"><a></a></th><th scope="col"><a></a></th></tr></thead>
<tbody>{rows}</tbody></table><p class="fine">{_miles_note} {_rates_note} Select a community name above for fee details and sources.</p></details>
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
      box.querySelectorAll('tbody td:nth-child('+(i+1)+')').forEach((td,j)=>td.textContent=row.values[j]);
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
    slides = [
        (p['src'], p['alt'], f'<a href="{e(p["page"])}" rel="nofollow noopener">{e(p["credit"])}</a>')
        for p in photos
    ]
    slides.append((src+'.jpg', 'Area view', _NAIP))
    figures, thumbs = [], []
    for i, (url, caption, credit) in enumerate(slides):
        aerial = i == len(photos)
        alt = f'Aerial view of the area around {name}, Pennsylvania' if aerial else caption+' · '+name
        # Never show an association credit on the USDA aerial.
        figures.append(f"""<figure><img src="{e(url)}" width="896" height="504" referrerpolicy="no-referrer" decoding="async" alt="{e(alt)}">
<figcaption>{e(caption)} · {credit}</figcaption></figure>""")
        thumb = src+'-sm.jpg' if aerial else url
        thumbs.append(f'<button type="button" aria-label="{e(caption)}"><img referrerpolicy="no-referrer" src="{e(thumb)}" alt=""></button>')
    if not photos:
        return figures[0]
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
