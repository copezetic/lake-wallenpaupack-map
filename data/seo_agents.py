# run inside build_seo.py, before seo_market.py and seo_more.py: the paid agent spots on the static pages.
#  - "Agents around the lake" on the real estate page: agents in ../docs/agents.json with "page": true
#  - "Community Real Estate Expert" on a community page: the agent whose "communities" list names that community
# Only current subscriptions show (until >= today); the demo agent shows only when the address has ?demo (via a small script).
# An open spot shows a short invitation instead. Every paid spot is marked Sponsored.
_TODAY = datetime.date.today().isoformat()
_AG = {k: v for k, v in (J('agents').get('agents') or {}).items()}
_LIVE = {k: a for k, a in _AG.items() if k != 'demo' and not (a.get('until') and a['until'] < _TODAY)}
_AGCSS = ('<style>.agc{display:grid;grid-template-columns:auto 1fr;gap:14px;align-items:center;background:var(--card);border:1px solid var(--line);border-left:4px solid var(--sun);'
          'border-radius:14px;padding:12px 16px;margin:10px 0}.agc img{width:76px;height:76px;border-radius:50%;object-fit:cover}.agc .nm{font:700 22px/1.1 var(--serif,Georgia),serif}'
          '.agc .k{font-size:13px;letter-spacing:.08em;text-transform:uppercase;color:var(--sun);font-weight:700}.agc .sp{font-size:12px;color:var(--mut);border:1px solid var(--line);border-radius:99px;padding:1px 8px;margin-left:6px;vertical-align:2px}'
          '.agc p{margin:3px 0}.agc a{color:var(--acc)}.agi{background:var(--card);border:1px dashed var(--line);border-radius:14px;padding:12px 16px;margin:10px 0;color:var(--mut)}.agi b{color:var(--ink)}</style>')

def _agcard(a, kick, coms=None):
    ph = f'<img src="{e(a["photo"])}" alt="{e(a["name"])}">' if a.get('photo') else '<span></span>'
    ct = ' · '.join(x for x in (
        e(a['phone']) if a.get('phone') else '',
        f'<a href="mailto:{e(a["email"])}">{e(a["email"])}</a>' if a.get('email') else '',
        f'<a href="{e(a["url"])}" rel="noopener sponsored">Website</a>' if a.get('url') else '') if x)
    return (f'<div class="agc">{ph}<div><div class="k">{e(kick)}<span class="sp">Sponsored</span></div><div class="nm">{e(a["name"])}</div>'
            + (f'<p>{e(a["firm"])}</p>' if a.get('firm') else '') + (f'<p>{e(a["blurb"])}</p>' if a.get('blurb') else '')
            + (f'<p>Community Real Estate Expert for {e(", ".join(coms))}</p>' if coms else '') + (f'<p>{ct}</p>' if ct else '') + '</div></div>')

def _agdemo(html):
    """The demo agent's card, shown only when the page address has ?demo."""
    return (f'<template id="agdemo">{html}</template><script>(()=>{{if(!new URLSearchParams(location.search).has("demo"))return;const t=document.getElementById("agdemo"),'
            f'o=document.getElementById("agopen");if(o)o.replaceWith(t.content.cloneNode(true));else t.after(t.content.cloneNode(true));}})()</script>')

def agents_section():
    """For the real estate page."""
    ps = sorted((a for a in _LIVE.values() if a.get('page')), key=lambda a: a['name'])
    cards = ''.join(_agcard(a, 'Real estate agent', a.get('communities')) for a in ps)
    inv = ('<div class="agi" id="agopen"><b>Are you an agent who sells around the lake?</b> Be featured at the top of this list, give buyers a link for every listing that shows what is nearby, '
           'and claim a lake community as its Community Real Estate Expert. <a href="/advertise/">See what agents get →</a></div>')
    d = _AG.get('demo')
    # the free list: every agent and office in the public map data, in alphabetical order, under the paid spots
    R = (J('realtors') if os.path.exists('../docs/realtors.json') else {}).get('items', [])
    tel = lambda p: (lambda g: f'({g[-10:-7]}) {g[-7:-4]}-{g[-4:]}')(re.sub(r'\D', '', p))
    _office_link = lambda r: (f'<a href="{service_paths[service_key(r)]}">{e(r["n"])}</a>' if r.get('k')=='office' else e(r['n']))
    _li = lambda r: ('<li><b>' + _office_link(r) + '</b>' + (f'<span class="fm">{e(r["f"])}</span>' if r.get('f') else ('<span>Brokerage not confirmed</span>' if r.get('k') == 'agent' else ''))
                     + '<span>' + e(', '.join(x for x in (r.get('a'), r.get('t')) if x)) + '</span><span>'
                     + ' · '.join(x for x in ((f'<a href="tel:{e(r["ph"])}">{tel(r["ph"])}</a>' if r.get('ph') else ''), (f'<a href="{e(r["url"])}" rel="nofollow noopener">Website</a>' if r.get('url') else '')) if x) + '</span></li>')
    _ag = [r for r in R if r.get('k') == 'agent']; _of = [r for r in R if r.get('k') != 'agent']
    def group(title, kind, contacts):
        return (f'<h3 style="margin:1em 0 .3em;font-size:25px">{title} · <span>{len(contacts)}</span></h3>'
                f'<ul class="agl" data-type="{kind}">' + ''.join(map(_li, contacts)) + '</ul>')
    free = ('''<p>Find an agent by name, brokerage or office town. <a href="/?market=offices">See offices on the map →</a></p>
            <form class="office-filter" hidden role="search" aria-label="Find an agent or brokerage">
              <label>Search the directory<input name="who" type="search" placeholder="Name, brokerage, town or phone" autocomplete="off"></label>
              <label>Show<select name="roleType"><option value="">Agents and offices</option><option value="agent">Agents and teams</option><option value="office">Offices</option></select></label>
              <button type="reset">Clear</button>
            </form><div role="status" class="agent-count"></div>'''
            + group('Agents and teams','agent',_ag) + group('Brokerages and offices','office',_of)
            + f'<p class="fine">Public directory from Overture Maps and brokerage websites, updated {e(J("realtors")["updated"])}. Confirm affiliations and contact details directly. WallyMap does not verify licensing or endorse agents. <a href="mailto:info@wallymap.com?subject=Real%20estate%20directory">Add or correct a listing</a>.</p>') if R else ''
    return (_AGCSS + '<style>.agl{list-style:none;padding:0;margin:10px 0;display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,280px),1fr));gap:10px}.agl li{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:11px 14px}.agl b{display:block;font-size:16.5px;line-height:1.25}.agl span{display:block;font-size:14.5px;color:var(--mut);margin-top:2px}.agl a{color:var(--acc)}.agl .fm{color:var(--ink);font-weight:600}</style>'
            + '<h2 id="agents">Real estate agents around the lake</h2>' + cards + (inv if not ps else f'<p class="fine">Agents shown first are subscribers, marked Sponsored. <a href="/advertise/">Be featured here →</a></p>')
            + (_agdemo(_agcard(d, 'Real estate agent', ['Sample community'])) if d and not ps else '') + free)

def expert_section(name):
    """For a community page: its Community Real Estate Expert, or an open spot."""
    a = next((a for a in _LIVE.values() if name in (a.get('communities') or [])), None)
    if a:
        return _AGCSS + '<h2>Community Real Estate Expert</h2>' + _agcard(a, 'Community Real Estate Expert') + '<p class="fine">A paid listing. It does not suggest any tie to the community or its association.</p>'
    d = _AG.get('demo')
    return (_AGCSS + '<h2>Community Real Estate Expert</h2><div class="agi" id="agopen"><b>This spot is open.</b> One real estate agent can be named the expert for ' + e(name)
            + ', shown here to buyers comparing communities. <a href="/advertise/">Claim it →</a></div>' + (_agdemo(_agcard(d, 'Community Real Estate Expert')) if d else ''))
