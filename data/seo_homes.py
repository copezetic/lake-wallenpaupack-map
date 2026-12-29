# run inside build_seo.py, after seo_market.py: "Homes for sale around Lake Wallenpaupack" (guide/homes-for-sale.html).
# Daily listings load separately from the agent queue and ZIP summaries.
#  1. links to each lake ZIP code's own search on the big listing sites (a link, nothing copied), beside the month's counts from market.json
#  2. shows homes that the listing agent or brokerage sent in themselves (../docs/listings.json):
#       free entries  : "free": true with by / firm / phone, t, town, optional price, note, url, open, until. A line on this page only.
#       subscriber    : "ag": a code in agents.json. Also a pin on the map (docs/extras.js).
#  3. a form: the home goes to the homes service's queue and shows (here and, if paid, lit up on the map) once approved by hand.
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
_PR = {p['n']: p for p in json.load(open('../docs/pricing.json'))['products']}
_LIT = _PR['Lit-up house']
_PF = json.load(open('../docs/pricing.json')).get('founding') or {}
def _offer(n, k=2):
    p = _PR[n]
    return (f'<div><b>${p["price"]:,} a year</b><span><strong>{e(n)}</strong>' + (f', {e(p["per"])}' if p.get('per') else '') + '. '
            + '. '.join(e(x) for x in p['points'][:k]) + '.</span></div>')
_hmore = ('<h2 id="agents-more">More for agents</h2><p>Two ways to be the agent people around the lake see first. Both are marked Sponsored.</p>'
          '<div class="st hx">' + _offer('Real estate agent package', 3) + _offer('Community Real Estate Expert') + '</div>'
          + '<p>' + (f'<b>{e(_PF["title"])}:</b> {e(_PF["text"])} ' if _PF.get('text') else '')
          + '<a href="/advertise/">See every option and price →</a> or write to <a href="mailto:info@wallymap.com?subject=' + urllib.parse.quote('WallyMap for agents') + '">info@wallymap.com</a>.</p>')
HOMES_API = 'https://wallymap-homes.dewitt-bf3.workers.dev/'      # worker/homes-worker.js: takes the form, serves approved homes
_hbody = _AGCSS + f'''<style>{TB}td:last-child{{white-space:nowrap}}td a,.hl a{{color:var(--acc)}}.hl{{list-style:none;padding:0;margin:10px 0;display:grid;grid-template-columns:repeat(auto-fill,minmax(290px,1fr));gap:10px}}
.hl li{{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:12px 15px}}.hl b{{font-size:17px;line-height:1.25}}.hl li>b{{display:block}}.hl span{{display:block;font-size:14.5px;color:var(--mut);margin-top:3px}}
.hl .pz{{font:600 20px var(--serif,Georgia),serif;color:var(--ink)}}.hl .oh{{margin:5px 0 0;font-size:14.5px}}.hl .oh b{{display:inline;font-size:14.5px;color:var(--sun)}}.hl .spn{{display:inline;font:400 12px system-ui;color:var(--mut);border:1px solid var(--line);border-radius:99px;padding:1px 8px;margin-left:4px;vertical-align:2px}}
.hx b{{font-size:22px}}.hf{{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:12px 14px;background:var(--card);border:1px solid var(--line);border-radius:16px;padding:16px;margin:12px 0}}
.hf label{{display:block;font-size:14.5px;color:var(--mut)}}.hf .w{{grid-column:1/-1}}.hf input:not([type=checkbox]),.hf textarea{{display:block;width:100%;box-sizing:border-box;margin-top:4px;font:16px system-ui;padding:9px 11px;border:1px solid var(--line);border-radius:10px;background:var(--bg,transparent);color:var(--ink)}}
.hf .ck{{color:var(--ink);font-size:15.5px;display:flex;gap:9px;align-items:flex-start}}.hf .ck input{{margin-top:4px;flex:none;width:18px;height:18px}}.hf .hp{{position:absolute;left:-9999px}}.hf button{{border:0;cursor:pointer;font:inherit;font-weight:700}}#hfm.ok{{color:var(--acc)}}#hfm.er{{color:#e0705a}}</style>

<div id="lake-sale-guide"><a href="/?homes">Browse homes and land on the map</a></div>
<script type="module" src="/lake-sales.js?v=7"></script>
<p class="fine">Choose <b>View listing photos</b> to open the brokerage gallery or filter by <b>3D tours</b> to walk through a home. Optional area views are available in map details. Source: <a href="https://pasda.psu.edu/uci/FullMetadataDisplay.aspx?file=NAIP2024.xml">USDA NAIP 2024 via PASDA</a>. Verify parcel boundaries and availability with the listing agent.</p>
<h2>Broader searches by ZIP code</h2>
<p>These are the eight ZIP codes around the lake. Each link opens that ZIP code's current homes for sale on the listing site itself.</p>
<div class="tw"><table><thead><tr><th>ZIP code</th><th>Homes for sale, {MN}</th><th>Median asking price</th><th>See them on</th></tr></thead>{_zt}</table></div>
<p class="fine">These external searches cover entire ZIP codes. WallyMap is independent of both sites. The counts and prices are <a href="{e(MK['source_url'])}" rel="nofollow noopener">{e(MK['source'])}</a> figures for {MN}, so the number you see today will differ. <a href="/guide/real-estate.html">All the market figures →</a></p>
<h2 id="sent">Homes sent in by their agents</h2>
{('<ul class="hl">' + ''.join(_hli(l) for l in sorted(_HL, key=lambda l: l["t"])) + '</ul><p class="fine">Each home here was sent in by its listing agent or brokerage, named on the card. Details are theirs: confirm everything with them. In alphabetical order.</p>') if _HL
  else '<div class="agi" id="hnone"><b>None yet.</b> This is where homes appear when the agent selling them sends them in. Agents: it is free, and the details are just below.</div>'}
<h2 id="agents-add">Agents: add a home</h2>
<p><b>Already listed?</b> <a href="mailto:info@wallymap.com?subject=WallyMap%20listing%20photo">Send a cover photo</a> with the address, MLS number and photographer credit. Please confirm we can show it on WallyMap while your listing is active.</p>
<p>If you are the listing agent, or you are sending it for the listing brokerage, add your home here. Each one is checked against your own listing page before it appears, usually within a day. Homes need to be in one of the eight ZIP codes around the lake listed above: {', '.join(sorted(z['zip'] for z in MK['zips']))}.</p>
<div class="st hx"><div><b>Free</b><span>A card on this page: address, price, your line or two, open houses, and your name, brokerage and phone. Up for 60 days.</span></div>
<div><b>Lit up on the map</b><span>The house itself glows on the 3D map with a For sale flag, so buyers see which cove it sits in and what is nearby. ${_LIT['price']} for each home {e(_LIT['per'])}, or included in the agent package. Marked Sponsored.</span></div></div>
<form id="hf" class="hf" novalidate onsubmit="return false">
<label>Address of the home<input name="t" required maxlength="90" autocomplete="off" placeholder="12 Maple Lane"></label>
<label>Town<input name="town" required maxlength="40" placeholder="Hawley"></label>
<label>ZIP code<input name="zip" required maxlength="5" inputmode="numeric" pattern="[0-9]{{5}}" placeholder="18428"></label>
<label>Asking price<input name="price" maxlength="24" inputmode="numeric" placeholder="$399,000"></label>
<label class="w">One or two lines about it<textarea name="note" maxlength="220" rows="2"></textarea></label>
<label class="w">Link to the listing on your own or your brokerage's website (required: we check every home against it)<input name="url" type="url" required pattern="https://.+" maxlength="300" placeholder="https://"></label>
<label>Open house date<input name="od" type="date"></label>
<label>Open house time<input name="ot" maxlength="30" placeholder="1–3 pm"></label>
<label>Your name<input name="by" required maxlength="70" autocomplete="name"></label>
<label>Brokerage<input name="firm" required maxlength="90" autocomplete="organization"></label>
<label>Phone, shown on the card<input name="phone" type="tel" maxlength="24" autocomplete="tel"></label>
<label>Email, never shown<input name="email" type="email" required maxlength="120" autocomplete="email"></label>
<label class="hp" aria-hidden="true">Website<input name="website" tabindex="-1" autocomplete="off"></label>
<label class="w ck"><input type="checkbox" name="want" value="map"> Also light the house up on the 3D map. ${_LIT['price']} for each home {e(_LIT['per'])}, or included in the <a href="#agents-more">real estate agent package</a>. We confirm by email first, and nothing is charged until you say yes.</label>
<label class="w ck"><input type="checkbox" name="listing" required> I am the listing agent for this home, or I am sending it for the listing brokerage.</label>
<div class="w"><button class="btn" type="submit">Send the home</button> <span id="hfm" role="status"></span></div>
</form>
<p class="fine">Only the listing agent or brokerage may send a home, and nothing is ever copied from a listing website. Your email is used only to reply to you. Prefer email? <a href="{e(_hmail)}">Send it to info@wallymap.com</a>.</p>
{_hmore}
<script>(()=>{{const API='{HOMES_API}',E=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}}[c]));
const T=new Intl.DateTimeFormat('en-CA',{{timeZone:'America/New_York'}}).format(new Date()),D=d=>new Date(d+'T12:00:00').toLocaleDateString('en-US',{{weekday:'short',month:'short',day:'numeric'}});
fetch(API).then(r=>r.json()).then(j=>{{const L=(j.listings||[]).filter(l=>!(l.until&&l.until<T));if(!L.length)return;
let ul=document.querySelector('ul.hl');const no=document.getElementById('hnone');if(no)no.remove();
if(!ul){{ul=document.createElement('ul');ul.className='hl';document.getElementById('sent').after(ul);
ul.insertAdjacentHTML('afterend','<p class="fine">Each home here was sent in by its listing agent or brokerage, named on the card. Details are theirs: confirm everything with them. Homes lit up on the map are paid placements, marked Sponsored.</p>');}}
L.sort((a,b)=>(a.plan==='map'?0:1)-(b.plan==='map'?0:1)||a.t.localeCompare(b.t));
for(const l of L){{const tel=(l.phone||'').replace(/\\D/g,''),u=/^https:\\/\\//.test(l.url||'')?l.url:'';
ul.insertAdjacentHTML('beforeend','<li><b>'+E(l.t)+(l.plan==='map'?' <span class="spn">Sponsored</span>':'')+'</b><span>'+E(l.town)+'</span>'+(l.price?'<span class="pz">'+E(l.price)+'</span>':'')+(l.note?'<span>'+E(l.note)+'</span>':'')
+(l.open||[]).filter(o=>o.d>=T).map(o=>'<p class="oh"><b>Open house</b> '+E(D(o.d))+(o.time?' · '+E(o.time):'')+'</p>').join('')
+'<span>Listed by '+E([l.by,l.firm].filter(Boolean).join(', '))+(tel?' · <a href="tel:'+tel+'">'+E(l.phone)+'</a>':'')+'</span><span>'
+[u?'<a href="'+E(u)+'" rel="nofollow noopener">The agent’s listing page</a>':'',l.lat!=null?'<a href="/?hs='+encodeURIComponent(l.id)+'">'+(l.plan==='map'?'See the house on the 3D map':'See it on the map')+'</a>':''].filter(Boolean).join(' · ')+'</span></li>');}}}}).catch(()=>{{}});
const f=document.getElementById('hf'),m=document.getElementById('hfm');f.addEventListener('submit',async ev=>{{ev.preventDefault();const v=Object.fromEntries(new FormData(f));
const b={{t:v.t,town:v.town,zip:v.zip,price:v.price,note:v.note,url:v.url,by:v.by,firm:v.firm,phone:v.phone,email:v.email,website:v.website,want:v.want==='map'?'map':'free',listing:f.listing.checked,open:v.od?[{{d:v.od,time:v.ot||''}}]:[]}};
const bt=f.querySelector('button');bt.disabled=true;m.textContent='Sending…';m.className='';
try{{const r=await fetch(API+'submit',{{method:'POST',headers:{{'Content-Type':'text/plain'}},body:JSON.stringify(b)}}),j=await r.json();
if(r.ok){{f.reset();m.innerHTML='Thank you. We will check it against your listing page and reply by email, usually within a day. While you are here: <a href="#agents-more">more ways for agents to be seen on WallyMap</a>.';m.className='ok';}}else{{m.textContent=j.error||'That did not go through.';m.className='er';}}}}
catch(e){{m.textContent='Could not reach the service. Please email info@wallymap.com instead.';m.className='er';}}bt.disabled=false;}});}})()</script>
<h2>Compare where a home sits</h2>
<p><a href="/guide/communities.html">Every lake community, on the map →</a><br><a href="/guide/real-estate.html#agents">Real estate agents around the lake →</a><br><a href="/guide/real-estate.html">Asking prices and days on market, month by month →</a></p>'''
guide('homes-for-sale', 'Homes for sale around Lake Wallenpaupack', f'Explore homes and land within five miles of Lake Wallenpaupack. Filter by community, asking price, bedrooms and distance to the shoreline.', _hbody, mapq='?homes', mapw='Open listing map',
      top=lambda _:estate_hero('lake-mist', 'Lake Wallenpaupack', 'Homes & land for sale',
          'Explore listings within five miles of the shoreline.',
          [('/?homes','View on map'),('/guide/real-estate.html','Market trends')]))
