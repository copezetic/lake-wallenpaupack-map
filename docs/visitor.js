import {openNow} from './hours.js';
import {cleanTrip, parseTrip, searchEntries} from './discovery.js?v=6';
export function initVisitor(c) {
  const {D,CATS,hooks,panel,esc,openSheet,openPlace,flyTo,say,share,pinEls,getOrigin,hidden,setSearchIds,LITE} = c;
  const ids = new Set(D.pois.map(p=>p.id)), byId = new Map(D.pois.map(p=>[p.id,p]));
  const Q = new URLSearchParams(location.search), key = 'wallymap-weekend-v1';
  let trip = {title:'My lake weekend',stops:[]}, shared = parseTrip(Q.get('trip'), ids,D.redirects), searchText='', category='', sort='relevance', mapFilter=false, collectionBack=null;
  try { trip = cleanTrip(JSON.parse(localStorage.getItem(key)),ids,D.redirects); } catch {}
  function persist() { try { localStorage.setItem(key,JSON.stringify(trip)); return true; } catch { say('Browser storage is unavailable. Use Share to keep your trip link.'); return false; } }
  function marks(){ for(const [id,el] of pinEls) el.classList.toggle('trip-pin',trip.stops.includes(id)); }
  const menu = document.getElementById('nav');
  const M = (id, label, body) => `<details id="${id}Menu"><summary>${label}</summary><div class="navmenu">${body}</div></details>`, T = t => `<span class="menu-title">${t}</span>`, R = id => `<div class="navrow" id="${id}"></div>`;
  // the menus follow what a visitor is trying to do; the same six headings as the guide pages (data/sitenav.py), then the map's own controls
  menu.innerHTML = M('eat', 'Eat & drink', T('Show places to eat on the map') + R('eatItems') + T('Open the full list') + R('eatLinks')) +
    M('do', 'Things to do', T('Show things to do on the map') + `<div class="navrow" id="doItems"><button class="chip" id="myWeekend">My weekend</button></div>` + T('Open the full list') + R('doLinks')) +
    M('water', 'On the water', T('Show boats, beaches and fishing on the map') + R('waterItems') + T('Open the full list') + R('waterLinks')) +
    M('stay', 'Stay', T('Show places to stay on the map') + R('stayItems') + T('Open the full list') + R('stayLinks')) +
    M('stock', 'Stock up', T('Show shops, gas and help on the map') + R('stockItems') + T('Open the full list') + R('stockLinks')) +
    '<div class="estate-nav"><a id="saleShortcut" href="/?homes" aria-label="Real estate — homes and land for sale"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 11 12 3l10 8M5 10v10h5v-6h4v6h5V10"/></svg><span>Real estate</span></a>' +
    M('homes', '<span aria-hidden="true">⌄</span><span class="estate-sr">More real estate links</span>', T('Show homes and agents on the map') + R('homesItems') + T('Open the full list') + R('homesLinks')) + '</div>' +
    M('experience', 'Map', T('Show on the map') + R('catItems') + T('Find and browse') + R('exploreItems') + T('Right now at the lake') + R('conditionItems') + T('Map settings') + R('experienceItems'));
  const G = id => document.getElementById(id), groups = {cats:G('catItems'),explore:G('exploreItems'),eat:G('eatItems'),do:G('doItems'),water:G('waterItems'),stay:G('stayItems'),stock:G('stockItems'),homes:G('homesItems'),conditions:G('conditionItems'),experience:G('experienceItems')};
  const closeMenus = () => menu.querySelectorAll('details').forEach(d=>d.open=false);
  G('saleShortcut').onclick=e=>{
    if(!hooks.market||e.metaKey||e.ctrlKey||e.altKey||e.shiftKey)return;
    e.preventDefault();closeMenus();
    if(document.body.classList.contains('vg-open'))G('vgMin')?.click();
    hooks.leaveCommunity();hooks.resetView();hooks.market();
  };
  menu.querySelectorAll('details').forEach(d=>d.addEventListener('toggle',()=>{ if(d.open) menu.querySelectorAll('details').forEach(o=>{if(o!==d)o.open=false;}); }));
  document.addEventListener('pointerdown',e=>{if(!menu.contains(e.target))closeMenus();});
  document.addEventListener('keydown',e=>{if(e.key==='Escape')closeMenus();});
  // On a phone the ideas sheet covers the lower screen, where a menu choice shows its list: put the sheet away first.
  menu.addEventListener('click',e=>{if(document.body.classList.contains('vg-open')&&e.target.closest('button.chip'))document.getElementById('vgMin')?.click();},true);
  function button(text,group,fn){const b=document.createElement('button');b.className='chip';b.textContent=text;b.onclick=()=>{closeMenus();fn();};groups[group].append(b);return b;}
  // The primary button switches panels without navigating. The optional directory
  // link is a shortcut to a full page for this particular collection.
  const categoryGuide = {
    food:['Restaurants','restaurants'], nature:['Activities','things-to-do'],
    water:['Lake access','public-access'], stay:['Lodging','places-to-stay'],
    shops:['Businesses','local-businesses'], everyday:['Essentials','utilities-and-services'],
    community:['Communities','communities']
  };
  const directoryLink = (a,guide) => {
    const [name,slug] = guide || ['All guides','index'];
    a.href='/guide/'+slug+(slug.includes('.html')?'':'.html');
    a.textContent=name+' ↗';
    a.setAttribute('aria-label',name+' — open full guide page');
  };
  hooks.listGuide = guide => {
    if(!guide && !panel.querySelector('.plist,.clist,.map-choice,.wk-sheet,.ev,[data-poi],[data-g],[data-town],[data-plan],[data-tag],[data-outing],#placeResults,#tripMap'))return;
    if(document.body.classList.contains('vg-open'))G('vgMin').click();
    const bar=document.createElement('div'), close=panel.querySelector('.x');
    bar.className='list-tools';
    bar.innerHTML='<button class="list-guide" type="button" aria-controls="vg"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M12 6C9 4 6 4 2 4v15c4 0 7 0 10 2 3-2 6-2 10-2V4c-4 0-7 0-10 2v15"/></svg>Visitor guide</button><a class="list-page"></a>';
    bar.querySelector('button').onclick=()=>G('bVisit').click();
    const topics = [
      ['[data-ev],[data-mk]','Events','events'], ['[data-gig]','Live music','live-music-near-lake-wallenpaupack'],
      ['[data-town]','Towns','towns'], ['[data-com]','Communities','communities'],
      ['[data-gas]','Gas prices','gas-prices'], ['[data-outing]','Wine trail','beer-wine-trail'],
      ['.wk-sheet','Weekend','this-weekend'], ['[data-plan]','Activities','things-to-do']
    ];
    directoryLink(bar.querySelector('a'),guide || topics.find(([selector])=>panel.querySelector(selector))?.slice(1));
    close.before(bar);
    bar.append(close);
  };
  const catChips=new Map();
  const clearCollection=()=>{hooks.endLayer?.();resetList();mapFilter=false;collectionBack=null;setSearchIds(null);pinEls.forEach(el=>el.classList.remove('collection-pin'));};
  function setCats(only){
    for(const k of Object.keys(CATS)) only&&k!==only ? hidden.add(k) : hidden.delete(k);
    catChips.forEach((b,k)=>b.setAttribute('aria-pressed',String(!hidden.has(k))));
    document.body.classList.toggle('onecat',!!only); hooks.homesOff?.();
    for(const p of D.pois) pinEls.get(p.id)?.classList.toggle('off',hidden.has(p.cat));
    hooks.categoryChanged?.();
  }
  // Only one kind of place on the map, framed: a whole category, or a named set of places (a guide page's list).
  const BACK=' Choose All places in the Map menu to bring the rest back.';
  // One category also opens its list of names, so nobody has to tap unnamed dots to find out what they are.
  function catSheet(k){
    setSearchIds(null);
    const loc=c.hasLocation(), o=getOrigin(), ps=D.pois.filter(p=>p.cat===k).map(p=>({p,d:Math.hypot(p.x-o[0],p.z-o[1])}));
    ps.sort(loc?(a,b)=>a.d-b.d:(a,b)=>a.p.name.localeCompare(b.p.name)); mapFilter=true; collectionBack=()=>catSheet(k);
    openSheet('On the map',`${CATS[k].label} · ${ps.length}`,`<p>${loc?'Nearest to you first.':'Listed A to Z.'} Tap a name to go to it on the map.</p><input id="catFind" type="search" aria-label="Narrow this list" placeholder="Narrow the list: pizza, Hawley…" style="width:100%;box-sizing:border-box"><div class="acts"><button class="btn" id="catAll">Show all places</button></div><div class="plist cat">${ps.map(e=>`<button data-poi="${esc(e.p.id)}">${esc(e.p.name)}<small>${esc([e.p.kind,town(e.p),loc?(e.d/1609.34).toFixed(1)+' mi':''].filter(Boolean).join(' · '))}</small></button>`).join('')}</div>`,categoryGuide[k]);
    panel.querySelector('#catAll').onclick=()=>{c.closePanel();showAll();};
    panel.querySelector('#catFind').oninput=e=>{const q=e.target.value.trim().toLowerCase();const shown=new Set();
      panel.querySelectorAll('.plist.cat button').forEach(b=>{b.hidden=!!q&&!b.textContent.toLowerCase().includes(q);if(!b.hidden)shown.add(b.dataset.poi);});
      setSearchIds(q?shown:null);if(shown.size)hooks.frame([...shown].map(id=>byId.get(id)));};
  }
  function showCat(k){ if(!CATS[k])return; hooks.leaveCommunity(); clearCollection(); setCats(k); c.closePanel?.(); catSheet(k); hooks.frame?.(D.pois.filter(p=>p.cat===k)); }
  function showPins(ids){ const ps=ids.map(id=>D.pois.find(p=>p.id===id)).filter(Boolean); if(!ps.length)return; setCats(null); hooks.showCollection(ps.map(p=>p.id),null); c.closePanel?.(); hooks.frame?.(ps); say('Showing '+ps.length+(ps.length===1?' place.':' places.')+BACK); }
  function showAll(){ hooks.leaveCommunity(); c.closePanel(); clearCollection(); setCats(null); hooks.frame?.(null); say('Showing every kind of place.'); }
  function move(b){
    if(b.dataset.grouped) return; b.dataset.grouped='true';
    const label=b.textContent.trim(); const group = b.dataset.menu || (/^(Traffic|Weather|\d+°|Conditions|Forecast)/.test(label)|| b.title==='Weather at the lake' ? 'conditions' : /^(Ride|Sound|Time & season|About)$/.test(label) ? 'experience'
      : b.id==='bEvents'||/^(Live music|Day plans|Shopping$|Antique trail|Route 6 Artisan Trail|Trails|History|Towns|Take the tour)/.test(label) ? 'do' : /^Beer & wine trail/.test(label) ? 'eat' : b.id==='bFish'||/^(Boating|Public access|Fishing)/.test(label) ? 'water' : b.id==='bComs' ? 'stay'
      : /^(Grocery stores|Convenience stores|Farm & specialty|Beer, wine|Gas prices|Utilities|Essentials|Getting here)/.test(label) ? 'stock' : /^(Market|Homes for sale|Open houses)/.test(label) ? 'homes'
      : !b.classList.contains('sky')&&b.hasAttribute('aria-pressed') ? 'cats' : 'explore');
    b.classList.replace('hbtn','chip'); if(label==='Market') b.textContent='Real estate market'; if(b.id==='bEvents') b.textContent='Events calendar';
    if(b.id==='bInfo') groups.experience.append(b); else groups[group].append(b);
    if(group==='cats'){ const k=Object.keys(CATS).find(k=>CATS[k].label===label); if(k){ catChips.set(k,b);      // one category at a time: choosing one shows only its pins; choosing it again brings them all back
      b.onclick=()=>{ closeMenus(); hidden.size===Object.keys(CATS).length-1&&!hidden.has(k)?showAll():showCat(k); }; } }
    b.addEventListener('click',()=>{if(!b.hasAttribute('aria-pressed'))closeMenus();});
  }
  // The sheet that owns the data also owns its markers and camera.
  // Never reframe a delayed click based on the English button text.
  hooks.resetView=()=>{clearCollection();setCats(null);};
  menu.addEventListener('click',e=>{
    const b=e.target.closest('button.chip');
    if(!b || groups.cats.contains(b) || groups.experience.contains(b) || groups.conditions.contains(b))return;
    hooks.navigation=(hooks.navigation||0)+1;
    hooks.leaveCommunity();
    if(b.dataset.homesToggle && !hooks.market && !document.body.classList.contains('map-layer'))return;
    hooks.resetView();
  },true);
  fetch('nav.json').then(r=>r.ok?r.json():null).then(g=>{ if(!g)return;
    for(const m of g.menu){const box=document.getElementById(m.k+'Links'); if(!box)continue;
      for(const [title,href] of m.items){const a=document.createElement('a');a.className='chip';a.href=href;a.textContent=title==='Real estate market'?'Market history and trends':title;box.append(a);}}
  }).catch(()=>{});
  ['bFish','bEvents','bComs','bInfo'].forEach(id=>move(document.getElementById(id)));
  const chips=document.getElementById('chips');
  const drain=()=>[...chips.children].forEach(move); drain(); new MutationObserver(drain).observe(chips,{childList:true});
  { const first=(text,group,fn)=>groups[group].prepend(button(text,group,fn));
    first('All places','cats',showAll);
    first('Restaurants and bars on the map','eat',()=>showCat('food'));
    first('Things to do on the map','do',()=>showCat('nature'));
    first('Marinas, beaches and launches on the map','water',()=>showCat('water'));
    first('Places to stay on the map','stay',()=>showCat('stay'));
    first('Shops and services on the map','stock',()=>showCat('shops')); }
  { // links from the guide pages: ?show=food (one category), ?pins=id,id (that page's places), ?open=fishing (one of the map's own views)
    const P=new URLSearchParams(location.search);
    if(P.get('show')) setTimeout(()=>showCat(P.get('show')),900);
    else if(P.get('pins')) setTimeout(()=>showPins(P.get('pins').split(',').map(id=>D.redirects[id]||id)),900);
    if(P.get('open')==='communities' && !P.has('c')) setTimeout(()=>G('bComs').click(), 0);
    else if(P.get('open') && !P.has('c')){ const w=P.get('open').toLowerCase(); let n=0; const t=setInterval(()=>{ const m=[...menu.querySelectorAll('button.chip')].filter(b=>!b.hidden&&b.textContent.trim().toLowerCase().startsWith(w)), b=m.find(b=>!b.id)||(n>12?m[0]:null); if(b||++n>40)clearInterval(t); if(b)b.click(); },300); }      // chips arrive as their data loads; one without an id is the working view, so wait a little for it
  }
  button('Browse places','explore',()=>listSheet());
  button('Show all map pins','explore',showAll);
  hooks.showCollection=(placeIds,back)=>{
    hooks.resetView();
    const selected=new Set(placeIds.map(id=>D.redirects[id]||id).filter(id=>ids.has(id)));
    mapFilter=true;collectionBack=back;setSearchIds(selected);
    pinEls.forEach((el,id)=>el.classList.toggle('collection-pin',selected.has(id)));
    if(selected.size)hooks.frame([...selected].map(id=>byId.get(id)));
  };
  button('Save for offline','experience',offlineSheet);
  button(LITE?'Use full detail':'Use lightweight mode','experience',()=>{const q=new URLSearchParams(location.search);q.set('lite',LITE?'0':'1');try{localStorage.setItem('wally-lite',LITE?'0':'1');}catch{}location.search=q.toString();});
  const weekend=document.getElementById('myWeekend');weekend.onclick=()=>{closeMenus();tripSheet();};
  function updateCount(){weekend.textContent=trip.stops.length?`My weekend · ${trip.stops.length}`:'My weekend';marks();}
  function savePlace(id){if(trip.stops.includes(id)){trip.stops=trip.stops.filter(x=>x!==id);persist();updateCount();return false;}if(trip.stops.length>=30){say('Your weekend holds up to 30 places. Remove one before adding another.');return false;}trip.stops.push(id);persist();updateCount();return true;}
  function addStops(stops){const before=trip.stops.length;trip=cleanTrip({...trip,stops:[...trip.stops,...stops]},ids);persist();updateCount();say(`${trip.stops.length-before} places added to your weekend.${trip.stops.length===30?' Maximum 30 places.':''}`);}
  hooks.addStops=addStops;
  hooks.place = p => {
    const actsAll=panel.querySelectorAll('.acts'), acts=actsAll[actsAll.length-1]; const b=document.createElement('button');b.className='btn';b.id='savePlace';b.textContent=trip.stops.includes(p.id)?'Saved · remove':'Save to weekend';b.setAttribute('aria-pressed',String(trip.stops.includes(p.id)));acts.append(b);b.onclick=()=>{savePlace(p.id);b.textContent=trip.stops.includes(p.id)?'Saved · remove':'Save to weekend';b.setAttribute('aria-pressed',String(trip.stops.includes(p.id)));};
    const detail=document.createElement('div');detail.className='source-note';
    detail.innerHTML = p.sources?.length ? `${p.checked ? 'Details checked '+esc(p.checked)+' against ' : 'Source: '}${p.sources.map(s=>`<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.name || 'source')}</a>`).join(', ')}. ${esc(p.checkedNote || 'Hours and seasonal access can change.')}` : 'Public map data; details have not been individually checked.';
    if(p.notice){const n=document.createElement('p');n.className='notice';n.textContent=p.notice;panel.querySelector('h2').after(n);}
    acts.before(detail);
    if(p.profile){const profile=document.createElement('a');profile.className='btn';profile.href=p.profile;profile.textContent='Full listing';acts.prepend(profile);}
    if(p.gallery){const a=document.createElement('a');a.className='btn';a.textContent='Official photo gallery';a.href=p.gallery;a.target='_blank';a.rel='noopener';acts.append(a);}
    const phone=(p.facts||[]).find(f=>f[0]==='Phone')?.[1];if(phone&&!panel.querySelector('a[href^="tel:"]')){const a=document.createElement('a');a.className='btn';a.textContent='Call';a.href='tel:'+phone.replace(/[^+0-9]/g,'');acts.append(a);}
    const report=document.createElement('button');report.className='lnk';report.textContent='Report a problem';report.id='reportProblem';report.onclick=()=>reportSheet(p);panel.append(report);
    if(mapFilter){const back=document.createElement('button');back.className='btn';back.textContent=collectionBack?'Back to list':'Back to results';back.onclick=()=>collectionBack?collectionBack():listSheet(searchText);acts.append(back);}
  };
  function reportSheet(p){openSheet('Help improve the map',`Report: ${p.name}`,`<form id="reportForm"><label for="reportKind">What needs fixing?</label><select id="reportKind"><option>Wrong location</option><option>Closed or moved</option><option>Incorrect hours</option><option>Access or docking</option><option>Other</option></select><p><label for="reportNote">Details</label><textarea id="reportNote" rows="4" required maxlength="1800" style="width:100%"></textarea></p><button class="btn pri" type="submit">Open email to send</button><p class="fine">Opens your email app addressed to info@wallymap.com. Review and send it there. Nothing is submitted automatically.</p><a href="mailto:info@wallymap.com">info@wallymap.com</a></form>`);panel.querySelector('form').onsubmit=e=>{e.preventDefault();const note=panel.querySelector('#reportNote').value.trim();if(!note)return;location.href=`mailto:info@wallymap.com?subject=${encodeURIComponent('WallyMap correction: '+p.name)}&body=${encodeURIComponent(panel.querySelector('#reportKind').value+'\n'+note+'\n\nhttps://wallymap.com/?p='+encodeURIComponent(p.id))}`;};}
  const distance = (p,origin) => origin ? `${(Math.hypot(p.x-origin[0],p.z-origin[1])/1609.34).toFixed(1)} mi` : '';
  const town = p => (p.facts || []).find(f=>f[0]==='Address')?.[1]?.split(',').slice(1).at(-1)?.trim() || '';
  hooks.searchDetail = p => [p.kind,town(p),distance(p,getOrigin())].filter(Boolean).join(' · ');
  const listButton=document.createElement('button');
  listButton.className='navbtn';listButton.id='placesList';listButton.textContent='List';
  listButton.onclick=()=>{closeMenus();listSheet();};
  menu.prepend(listButton);
  let onlyOpen=false, near=null, listOrigin=null, browsing=false;
  function listLabel(count){
    listButton.textContent=count==null?'List':'List · '+count;
    G('browseMap').textContent=count==null?'Browse places':'List · '+count;
  }
  function resetList(){
    browsing=false; onlyOpen=false; near=null; listOrigin=null; searchText=''; category=''; sort='relevance';
    listLabel(null);
  }
  hooks.searchList=query=>listSheet(query);
  function listSheet(query=searchText){
    if(!browsing && !hidden.size) clearCollection();
    if(document.body.classList.contains('vg-open'))G('vgMin')?.click();
    if(!browsing){
      listOrigin=getOrigin();
      if(hidden.size){category=Object.keys(CATS).find(k=>!hidden.has(k))||'';setCats(null);}
    }
    browsing=true;mapFilter=true;collectionBack=()=>listSheet();
    searchText=query;
    openSheet('Explore','Places', '<form id="listSearch"><input id="listQuery" type="search" aria-label="Name, food, activity or town" placeholder="Pizza, trails, Hawley…" value="'+esc(query)+'"><button class="btn" type="submit">Search</button></form>'+
      '<div class="browse-controls"><button id="nearMe">Near me</button><button id="onlyOpen">Open now</button><button id="showMap">Map ↗</button></div>'+
      '<div class="browse-order"><select id="listCategory" aria-label="Category"><option value="">All categories</option>'+
      Object.entries(CATS).filter(([k])=>!hidden.has(k)).map(([k,v])=>'<option value="'+k+'">'+esc(v.label)+'</option>').join('')+
      '</select><select id="listSort" aria-label="Sort results"><option value="relevance">Best match</option><option value="distance">Distance</option><option value="name">Name</option></select>'+
      '<button id="clearMapFilter">Reset</button></div><small id="listInfo" role="status"></small><div id="placeResults"></div>');
    const input=G('listQuery'),results=G('placeResults'),info=G('listInfo'),locate=G('nearMe');
    G('listCategory').value=category;G('listSort').value=sort;
    let entries=[],origin,shown,timer;
    function appendRows(){
      const chunk=entries.slice(shown,shown+50);
      shown+=chunk.length;
      for(const {p,status} of chunk){
        const row=document.createElement('div');
        row.className='visitor-row';
        const sub=[p.kind,town(p),distance(p,origin),status?.open?status.text:''].filter(Boolean).join(' · ');
        row.innerHTML='<h3><button data-poi="'+esc(p.id)+'">'+esc(p.name)+'</button></h3><small>'+esc(sub)+'</small>'+(p.notice?'<small>'+esc(p.notice)+'</small>':'');
        row.querySelector('button').onclick=()=>openPlace(p);
        results.append(row);
      }
      if(shown<entries.length){
        const more=document.createElement('button');more.className='btn';more.textContent='Show more places';
        more.onclick=()=>{more.remove();appendRows();};results.append(more);
      }
    }
    function update(){
      clearTimeout(timer);
      if(!input.isConnected)return;
      searchText=input.value.trim();origin=near||listOrigin;
      entries=searchEntries(D.pois.map(p=>({n:p.name,p})),searchText,{cats:CATS,origin,hidden})
        .filter(e=>!category||e.p.cat===category).map(e=>({...e,status:openNow(e.p)}))
        .filter(e=>!onlyOpen||e.status?.open);
      if(sort==='name')entries.sort((a,b)=>a.n.localeCompare(b.n));
      if(sort==='distance')entries.sort((a,b)=>a.distance-b.distance);
      const matches=new Set(entries.map(e=>e.p.id));
      directoryLink(panel.querySelector('.list-page'),categoryGuide[category]);
      const filtered=!!(searchText||category||onlyOpen);
      setSearchIds(filtered?matches:null);
      pinEls.forEach((el,id)=>el.classList.toggle('collection-pin',filtered&&matches.has(id)));
      listLabel(filtered?matches.size:null);
      locate.setAttribute('aria-pressed',String(!!near));
      G('onlyOpen').setAttribute('aria-pressed',String(onlyOpen));
      G('showMap').disabled=!entries.length;
      info.textContent=entries.length+' places · straight-line miles from '+(near||c.hasLocation()?'your location':'map center')+'.'+(onlyOpen?' Only places with known hours. Check holiday hours.':'');
      results.replaceChildren();shown=0;appendRows();
      if(!entries.length)results.textContent='No matches. Try a different search or reset filters.';
    }
    G('listSearch').onsubmit=e=>{e.preventDefault();input.blur();update();};
    input.onsearch=update;
    input.oninput=()=>{
      clearTimeout(timer);
      timer=setTimeout(()=>{if(input.isConnected&&browsing)update();},220);
    };
    G('listCategory').onchange=e=>{category=e.target.value;update();};
    G('listSort').onchange=e=>{sort=e.target.value;update();};
    G('onlyOpen').onclick=()=>{onlyOpen=!onlyOpen;update();};
    G('showMap').onclick=()=>{
      update();if(!entries.length)return;
      c.closePanel();
      if(near)hooks.frame(entries.slice(0,8).map(e=>e.p));
      else if(searchText||category||onlyOpen)hooks.frame(entries.map(e=>e.p));
    };
    G('clearMapFilter').onclick=()=>{clearCollection();setCats(null);listSheet('');};
    locate.onclick=()=>{
      const use=point=>{near=point;sort=near?'distance':'relevance';G('listSort').value=sort;update();};
      if(near)return use(null);
      if(c.hasLocation())return use(getOrigin());
      const fail=msg=>{locate.disabled=false;info.textContent=msg+' Search by town instead.';};
      if(!navigator.geolocation)return fail('Location unavailable.');
      locate.disabled=true;info.textContent='Finding your location on this device…';
      navigator.geolocation.getCurrentPosition(({coords})=>{
        if(!locate.isConnected||!panel.classList.contains('open')||!browsing)return;
        locate.disabled=false;
        const {latitude:lat,longitude:lon}=coords,m=D.meta;
        if(lat<m.S||lat>m.N||lon<m.W||lon>m.E)return fail('Outside the lake map.');
        use([(lon-m.lon0)*m.kx,-(lat-m.lat0)*m.kz]);
      },err=>fail(err.code===1?'Location access denied.':'Location unavailable.'),{timeout:8500,maximumAge:0});
    };
    update();
  }
  hooks.categoryChanged=()=>{if(browsing&&panel.classList.contains('open')&&G('listSearch'))listSheet();};

  function tripSheet(useShared=false){
    const t=useShared&&shared?shared:trip;
    openSheet(useShared?'Shared collection':'Saved on this device',t.title,`${useShared?'<p>Preview this shared weekend. Your saved places have not changed.</p><button class="btn pri" id="importTrip">Add these places to my weekend</button>':`<label for="tripTitle">Weekend name</label><input class="trip-title" id="tripTitle" maxlength="80" value="${esc(t.title)}">`}<p class="source-note">${t.stops.length}/30 places. No account needed. A shared link contains the title and places in this collection.</p>${t.stops.map((id,i)=>{const p=byId.get(id);return `<div class="visitor-row"><h3><button data-poi="${esc(id)}">${i+1}. ${esc(p.name)}</button></h3><small>${esc(town(p))}</small>${useShared?'':`<div class="acts"><button class="btn" data-up="${i}" ${i===0?'disabled':''} aria-label="Move ${esc(p.name)} up">↑</button><button class="btn" data-down="${i}" ${i===t.stops.length-1?'disabled':''} aria-label="Move ${esc(p.name)} down">↓</button><button class="btn" data-remove="${esc(id)}">Remove</button></div>`}</div>`;}).join('')||'<p>Open a place and choose “Save to weekend”, or start with a day plan or the beer & wine trail.</p>'}<div class="acts"><button class="btn" id="tripShare" ${t.stops.length?'':'disabled'}>Share weekend</button><button class="btn" id="tripMap" ${t.stops.length?'':'disabled'}>Show these places</button><button class="btn" id="tripBrowse">Browse places</button></div>`);
    const title=panel.querySelector('#tripTitle');if(title)title.onchange=()=>{trip.title=title.value.trim()||'My lake weekend';persist();};
    panel.querySelector('#tripShare').onclick=()=>share(t.title,'?trip='+encodeURIComponent(JSON.stringify(t)));
    panel.querySelector('#tripMap').onclick=()=>{hooks.showCollection(t.stops,()=>tripSheet(useShared));const ps=t.stops.map(id=>byId.get(id)),x=ps.reduce((s,p)=>s+p.x,0)/ps.length,z=ps.reduce((s,p)=>s+p.z,0)/ps.length;flyTo(x,z,Math.max(2500,...ps.map(p=>Math.hypot(p.x-x,p.z-z)*3)));say('Showing this weekend’s places. Browse places to reset.');};
    panel.querySelector('#tripBrowse').onclick=()=>listSheet('');
    panel.querySelector('#importTrip')?.addEventListener('click',()=>{addStops(t.stops);tripSheet();});
    panel.querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>{trip.stops=trip.stops.filter(id=>id!==b.dataset.remove);persist();updateCount();tripSheet();});
    panel.querySelectorAll('[data-up],[data-down]').forEach(b=>b.onclick=()=>{const i=+(b.dataset.up??b.dataset.down),j=i+(b.hasAttribute('data-up')?-1:1);[trip.stops[i],trip.stops[j]]=[trip.stops[j],trip.stops[i]];persist();tripSheet();});
  }
  let offlineState={text:'Not downloaded yet.',done:0,total:0}, downloading=false;
  const connection=document.getElementById('connection');
  function network(){document.body.classList.toggle('is-offline',!navigator.onLine);connection.hidden=navigator.onLine;connection.textContent='Offline · showing saved map data. Weather, traffic and river conditions cannot refresh.';}network();addEventListener('online',network);addEventListener('offline',network);
  function paintOffline(){const s=panel.querySelector('#offlineStatus');if(s)s.textContent=offlineState.text;const p=panel.querySelector('#offlineProgress');if(p){p.max=offlineState.total||1;p.value=offlineState.done;}const b=panel.querySelector('#offlineStart');if(b)b.disabled=downloading;}
  async function workerMessage(type){const registration=await Promise.race([navigator.serviceWorker.ready,new Promise((_,reject)=>setTimeout(()=>reject(new Error('Offline service is unavailable. Reload this page and try again.')),10000))]);const worker=registration.active;return new Promise((resolve,reject)=>{const channel=new MessageChannel();const timer=setTimeout(()=>reject(new Error('The download service did not respond. Reload and try again.')),15000);channel.port1.onmessage=e=>{clearTimeout(timer);resolve(e.data);};worker.postMessage({type},[channel.port2]);});}
  async function offlineSheet(){
    openSheet('Weak signal', 'Save for offline', `<p>Download the map, all building tiles, place details and guides before leaving Wi-Fi. Your saved weekend stays on this device.</p><p class="source-note">Live weather, traffic, river readings, external websites and external photos require a connection. Browser storage can be cleared by your device.</p><p id="offlineStatus" role="status">${esc(offlineState.text)}</p><progress id="offlineProgress" value="${offlineState.done}" max="${offlineState.total||1}"></progress><div class="acts"><button class="btn pri" id="offlineStart">${downloading?'Downloading…':'Download / update map'}</button></div><p class="fine">Keep this page open until “Ready offline” appears. An interrupted or incomplete download can be retried.</p>`);
    panel.querySelector('#offlineStart').onclick=downloadOffline;paintOffline();
    if(!('serviceWorker' in navigator)){offlineState.text='Offline saving is not supported in this browser. Try Safari or Chrome.';paintOffline();panel.querySelector('#offlineStart').disabled=true;return;}
    try {const status=await workerMessage('OFFLINE_STATUS');if(!downloading){if(status.complete){offlineState.done=status.total;offlineState.total=status.total;}offlineState.text=status.complete?`Ready offline · saved ${new Date(status.savedAt).toLocaleString()} · ${(status.bytes/1048576).toFixed(1)} MB. Update while online for current details.`:'No complete download yet.';paintOffline();}}catch(e){offlineState.text=e.message;paintOffline();}
  }
  async function downloadOffline(){if(downloading)return;if(!navigator.onLine){offlineState.text='Connect to the internet to download the map.';paintOffline();return;}downloading=true;offlineState={text:'Starting download…',done:0,total:0};paintOffline();try{const r=await workerMessage('DOWNLOAD_OFFLINE');if(r.error)throw new Error(r.error);}catch(e){downloading=false;offlineState.text=e.message;paintOffline();}}
  navigator.serviceWorker?.addEventListener('message',e=>{if(e.data.type!=='OFFLINE_PROGRESS')return;const d=e.data;offlineState={done:d.done,total:d.total,text:d.error?`Download incomplete: ${d.error}. Retry when connected.`:d.complete?`Ready offline · ${d.total} files saved. External conditions still need internet.`:`Downloading ${d.done} of ${d.total} files…`};if(d.complete||d.error)downloading=false;paintOffline();});
  updateCount(); if(shared)tripSheet(true);if(Q.has('weekend'))tripSheet();if(Q.has('offline'))offlineSheet();
  // Phone: the place panel and the ideas guide are bottom sheets with three heights. Swipe up for a full page, down for a
  // title strip; the small handle steps between them. Classes: none = half height, .full, .mini.
  {const mq=matchMedia('(max-width:760px)'),st=document.createElement('style');
   st.textContent=`#panel .grab,#vg .grab{display:none}
@media(max-width:760px){#panel{transition:transform .35s cubic-bezier(.2,.8,.2,1),max-height .28s ease,min-height .28s ease}
#panel .grab,#vg .grab{all:unset;display:block;box-sizing:border-box;width:120px;position:relative;cursor:grab;touch-action:none;-webkit-tap-highlight-color:transparent}
#panel .grab{height:28px;margin:-16px auto 2px}
#panel .grab::before,#vg .grab::before{content:"";position:absolute;left:38px;right:38px;top:10px;height:5px;border-radius:3px;background:var(--ink-soft);opacity:.45}
#panel.route .grab{display:none}
#panel.full{max-height:100dvh;min-height:100dvh;z-index:60;padding-top:calc(18px + env(safe-area-inset-top))}
#panel.mini{max-height:98px;overflow:hidden}
#vg{transition:transform .45s ease,height .28s ease}
#vg .vh{position:relative;touch-action:none;padding-top:14px}
#vg .vh button.grab{position:absolute;left:50%;top:0;margin-left:-60px;height:16px;padding:0;border:0;border-radius:0;background:none;box-shadow:none}
#vg .grab::before{top:5px;height:4px}
#vg.full{height:100dvh;border-radius:0;z-index:60}
#vg.full .vh{padding-top:calc(14px + env(safe-area-inset-top))}
#vg.full .grab{top:env(safe-area-inset-top)}
#vg.mini{height:var(--bar,58px)}
body.vg-mini #compass{bottom:calc(66px + var(--lift,0px))}body.vg-mini #locate{bottom:calc(120px + var(--lift,0px))}body.vg-mini #zoom{bottom:calc(176px + var(--lift,0px))}}`;
   document.head.append(st);
   const sheet=(el,o)=>{
     const state=()=>el.classList.contains('full')?'full':el.classList.contains('mini')?'mini':'half';
     const set=s=>{if(s===state())return;el.classList.toggle('full',s==='full');el.classList.toggle('mini',s==='mini');o.changed?.(s);
       el.querySelector('.grab')?.setAttribute('aria-label',s==='full'?'Make this smaller':'Make this full page');};
     const step=d=>{const a=['mini','half','full'],n=a[a.indexOf(state())+d];if(n)set(n);};
     const handle=()=>{const b=document.createElement('button');b.className='grab';b.type='button';b.setAttribute('aria-label','Make this full page');b.onclick=e=>{e.stopPropagation();set(state()==='half'?'full':'half');};return b;};
     // target: where the finger lands. always(e): a drag there always resizes; elsewhere only when it could not be a scroll.
     const bind=(target,always,top)=>{let t0=null;
       target.addEventListener('touchstart',e=>{t0=null;if(!mq.matches||e.touches.length!==1||!o.live())return;
         const t=e.touches[0];t0={x:t.clientX,y:t.clientY,top:top(),always:always(e),on:false,dy:0};},{passive:true});
       target.addEventListener('touchmove',e=>{if(!t0)return;const t=e.touches[0],dx=t.clientX-t0.x,dy=t.clientY-t0.y;
         if(!t0.on){if(Math.abs(dy)<8&&Math.abs(dx)<8)return;const s=state(),up=dy<0;
           if(Math.abs(dx)>Math.abs(dy)||!(t0.always||s==='mini'||(s==='half'&&up)||(!up&&t0.top<=0))){t0=null;return;}   // otherwise an ordinary scroll
           t0.on=true;}
         if(e.cancelable)e.preventDefault();t0.dy=dy;},{passive:false});
       target.addEventListener('touchend',()=>{if(t0&&t0.on&&Math.abs(t0.dy)>36)step(t0.dy<0?1:-1);t0=null;});
       target.addEventListener('touchcancel',()=>{t0=null;});};
     return {state,set,step,handle,bind};
   };
   // the place panel
   {const live=()=>mq.matches&&panel.classList.contains('open')&&!panel.classList.contains('route');
    const sh=sheet(panel,{live,changed:s=>{if(s!=='full')panel.scrollTop=0;}});
    const ensure=()=>{
      if(!live()){sh.set('half');return;}
      if(panel.querySelector(':scope>.grab'))return;
      panel.prepend(sh.handle());
      // fresh content: a place card is shown beside its pin, so never leave it covering the map or folded away
      if(sh.state()==='mini'||panel.querySelector('#reportProblem'))sh.set('half');
    };
    new MutationObserver(ensure).observe(panel,{attributes:true,attributeFilter:['class'],childList:true});mq.addEventListener('change',ensure);ensure();
    panel.addEventListener('click',e=>{if(sh.state()==='mini'&&!e.target.closest('.grab,.x,.list-tools')){e.preventDefault();e.stopPropagation();sh.set('half');}},true);
    sh.bind(panel,e=>!!e.target.closest('.grab'),()=>panel.scrollTop);}
   // the ideas guide: the bar always resizes; inside the guide page a swipe resizes only when it is not a scroll
   {const vg=document.getElementById('vg'),bar=vg?.querySelector('.vh'),fr=document.getElementById('vgFrame');
    if(vg&&bar&&fr){
      const live=()=>mq.matches&&document.body.classList.contains('vg-open');
      const sh=sheet(vg,{live,changed:s=>{if(s==='mini')vg.style.setProperty('--bar',bar.offsetHeight+'px');document.body.classList.toggle('vg-mini',s==='mini');}});
      hooks.expandGuide=()=>{if(live())sh.set('full');};
      bar.prepend(sh.handle());
      new MutationObserver(()=>{if(!live())sh.set('half');}).observe(document.body,{attributes:true,attributeFilter:['class']});mq.addEventListener('change',()=>{if(!live())sh.set('half');});
      bar.addEventListener('click',e=>{if(sh.state()==='mini'&&!e.target.closest('button,a'))sh.set('half');});
      sh.bind(bar,()=>true,()=>0);
      const inside=()=>{try{const d=fr.contentDocument,w=fr.contentWindow;if(d&&w){
        d.addEventListener('keydown',ev=>{if(ev.key==='Escape' && !ev.defaultPrevented)hooks.resumeList?.();});
        sh.bind(d,()=>false,()=>w.scrollY||d.scrollingElement?.scrollTop||0);
        // reading on down the guide at half height also takes it full screen, however the scroll was made
        w.addEventListener('scroll',()=>{if(live()&&sh.state()==='half'&&(w.scrollY||0)>24)sh.set('full');},{passive:true});}}catch{}};
      fr.addEventListener('load',inside);if(fr.src)inside();
    }}
  }
  return {tripSheet};
}
