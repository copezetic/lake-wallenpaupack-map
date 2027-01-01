import {parseTrip} from './discovery.js?v=7';
import {statusNow,localDay,eventChoices,hoursOf} from './schedule.js';
import {topics, candidates, buildDay} from './planner.js?v=4';
import {filters, townOf, destination, readStops, eventStop, mailDraft} from './directory.js';

export function initExplore({weekendAdapter, D, R, hooks, panel, pinEls, items, openSheet, openPlace, closePanel, esc, flyTo, say, share}){
  const {facebook, email, waters = []} = R.explore || {};
  const byId = new Map(D.pois.map(p => [p.id,p]));
  const one = s => panel.querySelector(s);
  const key = 'ew-weekend-v1:' + R.slug;
  let store;
  try { store = localStorage; } catch {}
  let stops = readStops(store, key);
  const has = id => stops.some(s => s.id === id);
  const label = () => 'My weekend' + (stops.length ? ' · ' + stops.length : '');
  function save(){
    try { store.setItem(key, JSON.stringify(stops)); }
    catch { say('Storage unavailable. This list will last until you reload.'); }
    document.querySelectorAll('[data-trip-count]').forEach(el => el.textContent = label());
  }
  function change(stop){
    if (has(stop.id)) stops = stops.filter(s => s.id !== stop.id);
    else stops.push(stop);
    save();
  }
  function saveButton(stop){
    const b = document.createElement('button');
    b.className = 'ew-save';
    const update = () => {
      b.textContent = has(stop.id) ? '✓ Saved to My weekend' : '+ Save to My weekend';
      b.setAttribute('aria-pressed', String(has(stop.id)));
      b.setAttribute('aria-label', b.textContent + ' · ' + stop.name);
    };
    update();
    b.onclick = () => { change(stop); update(); };
    return b;
  }
  hooks.calendarStops = list => panel.querySelectorAll('[data-trip-event]').forEach(el => {
    const event = list[+el.dataset.tripEvent];
    if (event?.d || event?.d0) el.append(saveButton({...eventStop(event),lat:event.lat,lon:event.lon}));
  });

  const link = url => /^https?:\/\//i.test(url || '') ? esc(url) : '';
  const facebookUrl = facebook && 'https://www.facebook.com/' + encodeURIComponent(facebook) + '/';
  if (facebookUrl){
    const credit = document.getElementById('credit'), a = document.createElement('a');
    a.href = facebookUrl; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'Facebook';
    credit.querySelector('br')?.before(' · ', a);
  }
  if (email){
    const a = document.createElement('a');
    a.href = 'mailto:' + email; a.textContent = email;
    document.querySelector('#credit br')?.before(' · ',a);
  }
  async function copy(text, button){
    try { await navigator.clipboard.writeText(text); button.textContent = 'Copied'; }
    catch {
      const area = document.createElement('textarea');
      area.value = text; area.readOnly = true; area.setAttribute('aria-label','Copy this text');
      button.after(area); area.select();
    }
  }
  function suggest(p){
    const title = p ? 'Suggest a correction' : 'Suggest a business';
    openSheet(R.name, title, `<form class="ew-form">
      <label>Business or place<input required maxlength="120" name="place" value="${esc(p?.name || '')}"></label>
      <label>${p ? 'What needs changing?' : 'Town, address and what visitors will find'}<textarea required maxlength="800" name="notes"></textarea></label>
      <label>Source or website (optional)<input type="url" name="url" placeholder="https://"></label>
      <button class="btn pri">Prepare message</button></form>
      <p class="fine">Use public business details only. You’ll review the message before sending it.</p>`);
    one('form').onsubmit = e => {
      e.preventDefault();
      const f = new FormData(e.target);
      const text = [title + ' · ' + R.name, f.get('place'), f.get('notes'), f.get('url'),
        p && location.origin + location.pathname + '?p=' + encodeURIComponent(p.id)].filter(Boolean).join('\n');
      openSheet(R.name, title, `<p>${email ? 'Send your draft to ' + esc(email) + ' using your email app.' : facebook ? 'Copy this message, then paste it into a message to the Page.' : 'Copy or share this draft with the map editor.'} Nothing has been sent.</p>
        <textarea class="ew-draft" aria-label="Message">${esc(text)}</textarea>
        <div class="acts">${email ? '<button class="btn pri" data-email>Open email app</button>' : ''}<button class="btn" data-copy>Copy message</button>
        ${facebook ? `<a class="btn" href="https://m.me/${encodeURIComponent(facebook)}" target="_blank" rel="noopener">Open Messenger ↗</a>` : '<button class="btn" data-send>Share draft</button>'}</div>`);
      one('[data-copy]').onclick = e => copy(one('textarea').value,e.currentTarget);
      if (email) one('[data-email]').onclick = () => {
        location.href = mailDraft(email, title + ' · ' + R.name, one('textarea').value);
      };
      const send = one('[data-send]');
      if (send) send.onclick = () => {
        const text = one('textarea').value;
        if (navigator.share) navigator.share({text}).catch(()=>{});
        else location.href = mailDraft('', title + ' · ' + R.name, text);
      };
    };
  }
  const showStop = (p, back) => {
    const scroll = panel.scrollTop;
    openPlace(p);
    const b = document.createElement('button');
    b.className = 'ew-text'; b.textContent = '← Back to list';
    b.onclick = () => { back(); panel.scrollTop = scroll; };
    const tools = one('.ew-tools');
    if (tools) tools.prepend(b); else panel.querySelector('h2')?.after(b);
  };
  const dayKey = 'ew-day-v1:' + R.slug;
  const options = topics(D.pois);
  const towns = [...(D.towns || [])].filter(t=>Number.isFinite(t.x)&&Number.isFinite(t.z)).sort((a,b)=>a.n.localeCompare(b.n));
  const today=localDay(R.tz);
  const nextHour=Math.max(10,Math.ceil(today.minute/60));
  const tomorrow=new Date(Date.parse(today.date+'T00:00:00Z')+86400000).toISOString().slice(0,10);
  const prefs = {date:nextHour>20?tomorrow:today.date,budget:240, hour:nextHour>20?10:nextHour, interests:options.filter(t=>t.id!=='shops' && (t.id!=='water'||[5,6,7,8].includes(new Date().getMonth()))).map(t=>t.id), origin:'auto', mode:'mix'};
  let savedDay;
  try {
    const old = JSON.parse(store.getItem(dayKey));
    if (old?.rows?.length && Number.isInteger(old.hour) && old.rows.every(r=>(r.event || byId.has(r.id)) && Number.isFinite(r.offset) && Number.isFinite(r.visit)))
      savedDay = {...old, rows:old.rows.map(r=>({...r,p:r.event?r.event.p:byId.get(r.id)}))};
  } catch {}
  const clock = m => (Math.floor(m/60)%12 || 12) + ':' + String(m%60).padStart(2,'0') + (m%1440>=720?' pm':' am');
  const timeRange = (hour,r) => clock(hour*60+r.offset)+' – '+clock(hour*60+r.offset+r.visit);
  function planner(){
    if (weekendAdapter) stops = weekendAdapter.read();

    const pool = candidates(D,stops);
    const saved = pool.filter(r=>r.saved);
    if (!saved.length) prefs.mode='mix';
    const origin = saved.length ? saved[0].p : towns.find(t=>t.n===R.name);
    const select = (name,title,items) => `<label>${title}<select name="${name}">${items.map(([v,label])=>
      `<option value="${v}" ${prefs[name]===v?'selected':''}>${esc(label)}</option>`).join('')}</select></label>`;
    openSheet(R.name,'Plan my day',`<form class="ew-filters day-form">
      ${savedDay?'<button class="ew-text" type="button" data-last>View my saved day →</button>':''}
      <label>Visit date<input name="date" type="date" required min="${today.date}" value="${prefs.date}"></label>
      <div class="day-pair">${select('hour','Start time',Array.from({length:14},(_,i)=>[7+i,clock((7+i)*60)]))}
        ${select('budget','Time available',[2,3,4,6,8].map(h=>[h*60,h+' hours']))}</div>
      ${select('origin','Start near',[['auto',origin?.name || origin?.n || 'Map center'],...towns.map((t,i)=>[String(i),t.n])])}
      ${saved.length?select('mode','My weekend',[['mix','Saved places first + new ideas'],['only','Only saved places'],['new','Only new ideas']]):''}
      <fieldset><legend>Interests for new ideas</legend>${options.map(t=>`<label><input name="interest" type="checkbox" value="${t.id}" ${prefs.interests.includes(t.id)?'checked':''}><span>${esc(t.name)}</span></label>`).join('')}</fieldset>
      <label class="day-strict"><input type="checkbox" name="strict" ${prefs.strict?'checked':''}> Only places with matching listed hours</label>
      <fieldset data-agenda></fieldset>
      <p role="alert" hidden></p>
      <button class="btn pri" type="submit">Build my itinerary →</button>
      <small>${stops.some(s=>s.lake)?'Saved lakes use a nearby listing when available. ':''} Times are estimates. Check hours, seasonal access and travel before leaving.</small>
      </form>`);
    const form = one('.day-form');
    if (savedDay) one('[data-last]').onclick = () => preview(savedDay);
    let choices=[];
    const hhmm=m=>m==null||m>=1440?'':String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
    function refresh(){
      const date=form.elements.date.value;
      const calendar=(hooks.planEvents?.()||[]).map(e=>({...eventStop(e),lat:e.lat,lon:e.lon}));
      choices=eventChoices(calendar,stops.filter(s=>s.date),date,D.meta);
      one('[data-agenda]').innerHTML=choices.length?'<legend>Schedule around events</legend>'+choices.map((e,i)=>{
        const checked=prefs.selected?.date===date ? prefs.selected.ids.includes(e.id) : e.saved;
        return `<div class="day-event"><label><input type="checkbox" name="fixed" value="${i}" ${checked?'checked':''}> ${e.saved?'★ ':''}${esc(e.name)}</label>
        <small>${esc([e.time||'Confirm time',e.where].filter(Boolean).join(' · '))}</small>
        <div class="day-times"><div class="day-pair"><label>Starts<input type="time" value="${hhmm(e.slot?.start)}"></label>
        <label>Ends<input type="time" value="${hhmm(e.slot?.end)}"></label></div>
        <small>${e.slot?.estimated?'One hour reserved. Confirm the end time. ':''}${!e.p?'Unmapped venue. Allow extra travel time. ':''}
        ${link(e.url)?`<a href="${link(e.url)}" target="_blank" rel="noopener">Check details ↗</a>`:''}</small></div></div>`;
      }).join(''):'<small>No dated events listed for this day.</small>';
      for(const row of form.querySelectorAll('.day-event')){
        const [check,from,to]=row.querySelectorAll('input');
        const previous=prefs.selected?.date===date && prefs.selected.times[choices[check.value].id];
        if(previous){from.value=hhmm(previous.start);to.value=hhmm(previous.end);}
        const active=()=>{from.disabled=to.disabled=!check.checked;from.required=to.required=check.checked;};
        active();check.onchange=active;
      }
    }
    form.elements.date.onchange=refresh;
    refresh();
    hooks.updateAgenda=()=>{
      if(!form.isConnected) return;
      const edited=[...form.querySelectorAll('.day-event')].map(row=>{
        const [check,a,b]=row.querySelectorAll('input');
        return {id:choices[check.value].id,checked:check.checked,a:a.value,b:b.value};
      });
      refresh();
      for(const row of form.querySelectorAll('.day-event')){
        const [check,a,b]=row.querySelectorAll('input');
        const prev=edited.find(e=>e.id===choices[check.value].id);
        if(prev){check.checked=prev.checked; check.onchange(); a.value=prev.a; b.value=prev.b;}
      }
    };
    const sync = () => form.querySelector('fieldset').disabled = form.elements.mode?.value==='only';
    form.onchange = sync; sync();
    form.onsubmit = e => {
      e.preventDefault();
      const f = new FormData(form);
      const events=[], warnings=[];
      const error=msg=>{const el=form.querySelector('[role=alert]');el.hidden=false;el.textContent=msg;};
      if(+f.get('hour')*60 + +f.get('budget')>1440) return error('Choose an earlier start or a shorter visit to finish by midnight.');
      for (const index of f.getAll('fixed')){
        const e=choices[index];
        const [start,end]=[...form.querySelectorAll('.day-event')[index].querySelectorAll('[type=time]')].map(el=>el.valueAsNumber/60000);
        if(!(end>start)) return error('Choose an end time after the start for '+e.name+'.');
        events.push({...e,slot:{start,end}});
      }
      events.sort((a,b)=>a.slot.start-b.slot.start);
      prefs.selected={date:f.get('date'),ids:events.map(e=>e.id),times:Object.fromEntries(events.map(e=>[e.id,e.slot]))};
      Object.assign(prefs,{strict:f.has('strict'),date:f.get('date'),hour:+f.get('hour'),budget:+f.get('budget'),origin:f.get('origin'),mode:f.get('mode')||'mix'});
      if (prefs.mode!=='only') prefs.interests=f.getAll('interest');
      const start = prefs.origin==='auto' ? origin : towns[prefs.origin];
      const run = skip => {
        warnings.length=0;
        const now=localDay(R.tz);
        if(prefs.date===now.date && prefs.hour*60<now.minute) warnings.push('Your chosen start time has already passed.');
        const rows = buildDay(pool,{...prefs,start,events,warnings,route:hooks.road,includeSaved:prefs.mode!=='new',onlySaved:prefs.mode==='only',skip});
        preview({hour:prefs.hour,date:prefs.date,warnings,rows,near:start?.name||start?.n||'Map center',budget:prefs.budget,
          omitted:prefs.mode==='new'?0:Math.max(0,stops.filter(s=>!s.date).length-rows.filter(r=>r.saved).length)},run,skip);
      };
      run([]);
    };
  }
  function preview(day,run,skip=[]){
    const {hour,rows,near,budget,omitted} = day;
    const last = rows.at(-1);
    const summary = last ? clock(hour*60)+' – '+clock(hour*60+last.offset+last.visit)+' · '+rows.length+' '+(rows.length===1?'stop':'stops') : 'No stops fit';
    const caution = 'Road previews use estimated speeds and may miss one-way streets or closures. Check Google Maps for current directions and traffic. Hours may change for holidays or seasons. Return trip excluded.';
    const coords=p=>[(p.dlat??(D.meta.lat0-p.z/D.meta.kz)).toFixed(6),(p.dlon??(D.meta.lon0+p.x/D.meta.kx)).toFixed(6)].join(',');
    const legText=r=>r.leg?.label||'Earlier plan · rebuild to check roads';
    const hoursText=r=>r.event?r.event.where||'Event':r.checked&&hoursOf(r.p)?'Fits listed hours · '+hoursOf(r.p):'Hours unconfirmed';
    function entry(r,i){
      const event=r.event;
      return `<div class="ew-stop"><b>${i+1}</b><div>
        <small>${esc(legText(r))}</small><div class="ew-controls">
        ${r.leg?.road?`<button data-road="${i}">Trace road</button>`:''}
        ${r.p?`<a target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=${coords(r.p)}${r.from?'&origin='+coords(r.from):''}">Google Maps ↗</a>`:''}</div>
        <small>${timeRange(hour,r)}${event?' · Fixed event':''}</small>
        ${event?`<b>${esc(event.name)}</b>${link(event.url)?`<a href="${link(event.url)}" target="_blank" rel="noopener">Event details ↗</a>`:''}`:
          `<button class="ew-text" data-visit="${i}">${esc(r.p.name)}</button>
          <small>${esc([r.saved,r.p.kind,townOf(r.p)].filter(Boolean).join(' · '))}</small>`}
        <small>${esc(hoursText(r))}</small>
        ${run&&!event?'<button class="ew-text" data-skip="'+i+'">Skip & rebuild</button>':''}</div></div>`;
    }
    hooks.showCats(null);
    openSheet(R.name,run?'Your day':'My saved day',`<div data-day>
      <div class="day-note"><b>${summary}</b><br>${esc(day.date||'Saved before date planning')}<br>From ${esc(near)} · ${budget/60} hours available</div>
      ${(day.warnings||[]).map(msg=>`<p role="alert">${esc(msg)}</p>`).join('')}
      <div class="ew-tools"><button class="ew-text" data-edit>Change preferences</button>
      ${skip.length?'<button class="ew-text" data-reset-day>Restore stops</button>':''}</div>
      ${last ? `<div class="acts">${run?'<button class="btn pri" data-keep>'+(savedDay?'Replace saved day':'Save day')+'</button>':''}
        <button class="btn" data-day-copy>Copy day</button><button class="btn" data-week>My weekend</button></div>`:
        '<p>Try more time, another starting area or more interests.</p>'}
      ${rows.map(entry).join('')}
      ${omitted?'<p>'+omitted+' saved '+(omitted===1?'selection left':'selections left')+' out of this day. Your weekend list is unchanged.</p>':''}
      <p class="fine">${caution}</p></div>`);
    one('[data-edit]').onclick = planner;
    if (skip.length) one('[data-reset-day]').onclick = ()=>run([]);
    if (!last) return;
    panel.querySelectorAll('[data-road]').forEach(b=>b.onclick=()=>{
      const r=rows[b.dataset.road];hooks.road(r.from,r.p,true);
    });
    for (const r of rows) if (r.p) pinEls.get(r.p.id)?.classList.add('sel');
    hooks.frame(rows.map(r=>r.p).filter(Boolean));
    one('[data-week]').onclick = weekendAdapter?.open || trip;
    panel.querySelectorAll('[data-visit]').forEach(b=>b.onclick=()=>showStop(rows[b.dataset.visit].p,()=>preview(day,run,skip)));
    panel.querySelectorAll('[data-skip]').forEach(b=>b.onclick=()=>run([...skip,rows[b.dataset.skip].p.id]));
    if (run) one('[data-keep]').onclick = () => {
      savedDay = day;
      let stored = false;
      try {
        store.setItem(dayKey,JSON.stringify({...day,rows:rows.map(({p,offset,visit,saved,event,leg,from,checked})=>({id:p?.id,offset,visit,saved,event,leg,from:from&&{x:from.x,z:from.z},checked}))}));
        stored=true;
      } catch {}
      preview(day);
      one('.day-note').append(document.createElement('br'),stored?'Saved on this browser in My weekend.':'Storage unavailable. Copy this day before leaving.');
    };
    one('[data-day-copy]').onclick = e => copy([R.name+' · '+(day.date||'')+' · '+summary+' · From '+near,...(day.warnings||[]),...rows.map(r=>
      legText(r)+'\n'+timeRange(hour,r)+' · '+(r.event?.name||r.p.name)+'\n'+hoursText(r)+'\n'+(r.event?r.event.url||'':location.origin+location.pathname+'?p='+encodeURIComponent(r.p.id))),caution].join('\n\n'),e.currentTarget);
  }
  // A destination with its own saved list can use the same planner without
  // replacing the existing directory, storage format or sharing links.
  if (weekendAdapter) return {
    planner,
    saved: () => savedDay && (() => preview(savedDay))
  };
  function trip(){
    const placeIds=stops.filter(s=>byId.has(s.id)).map(s=>s.id);
    const waterFor = s => waters.find(w => w.name === s.lake);
    const when = s => [s.date, s.end && s.end !== s.date ? 'to ' + s.end : '', s.time, s.where].filter(Boolean).join(' ');
    openSheet(R.name, 'My weekend', `<div class="acts"><button class="btn pri" data-plan>Plan my day →</button>
      ${savedDay?'<button class="btn" data-last>View saved day</button>':''}</div><p>${stops.length ? 'Reorder your stops below. Saved on this browser for this map.' : 'Save places, events and live music here. Your plan stays in this browser.'}</p>
      ${stops.map((s,i) => `<div class="ew-stop">
        <b>${i+1}.</b><div>${waterFor(s) || byId.has(s.id) ? `<button class="ew-text" data-stop="${i}">${esc(s.name)}</button>` :
          link(s.url) ? `<a href="${link(s.url)}" target="_blank" rel="noopener">${esc(s.name)} ↗</a>` : esc(s.name)}
        <small>${esc(s.date ? when(s) : waterFor(s) ? waterFor(s).tag : byId.has(s.id) ? townOf(byId.get(s.id)) : 'Listing no longer on the map')}</small>
        <div class="ew-controls">${i ? '<button data-move="-1">↑ Earlier</button>' : ''}${i < stops.length-1 ? '<button data-move="1">↓ Later</button>' : ''}<button data-remove>Remove</button></div></div></div>`).join('')}
      <div class="acts">${stops.length ? '<button class="btn pri" data-copy>Copy itinerary</button>' : ''}
        ${placeIds.length && placeIds.length<=30 ? '<button class="btn" data-share-places>Share saved places ('+placeIds.length+')</button>':''}
        <button class="btn" data-browse>Find places</button>
        ${hooks.sheets.weekend ? '<button class="btn" data-events>This weekend</button>' : ''}</div>`);
    if(one('[data-share-places]'))one('[data-share-places]').onclick=()=>share(R.name+' · Saved places',
      '?trip='+encodeURIComponent(JSON.stringify({title:R.name+' weekend',stops:placeIds})));
    one('[data-plan]').onclick = planner;
    if (savedDay) one('[data-last]').onclick = () => preview(savedDay);
    panel.querySelectorAll('.ew-stop').forEach((el,i) => {
      el.onclick = e => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.hasAttribute('data-stop') && waterFor(stops[i])) return lake(waterFor(stops[i]));
        if (b.hasAttribute('data-stop')) return showStop(byId.get(stops[i].id), trip);
        const y = panel.scrollTop;
        const [s] = stops.splice(i,1);
        if (b.dataset.move) stops.splice(i + Number(b.dataset.move),0,s);
        save(); trip(); panel.scrollTop = y;
      };
    });
    if (one('[data-copy]')) one('[data-copy]').onclick = e => copy(R.name + ' · My weekend\n' +
      stops.map((s,i) => [String(i+1)+'. '+s.name, when(s), s.date ? (link(s.url) ? s.url : '') :
        location.origin + location.pathname + (s.lake ? '?lake=' + encodeURIComponent(s.lake) : '?p=' + encodeURIComponent(s.id))].filter(Boolean).join('\n')).join('\n\n'),e.currentTarget);
    one('[data-browse]').onclick = () => hooks.showCats(['food']);
    if (one('[data-events]')) one('[data-events]').onclick = hooks.sheets.weekend;
  }
  hooks.decoratePlace = p => {
    const tools = document.createElement('div'); tools.className = 'ew-tools';
    tools.innerHTML = '<button class="ew-text" data-trip-count></button>';
    tools.firstChild.textContent = label(); tools.firstChild.onclick = trip;
    tools.prepend(saveButton({id:p.id,name:p.name}));
    one('h2').after(tools);
    const phone = p.facts?.find(([k])=> k==='Phone')?.[1];
    if (phone && String(phone).replace(/\D/g,'').length >= 7){
      const call = document.createElement('a'); call.className = 'btn';
      call.href = 'tel:' + String(phone).replace(/[^+\d]/g,''); call.textContent = 'Call';
      one('.acts').prepend(call);
    }
    const info = p.listing;
    if (info){
      const badges = document.createElement('div');
      badges.className = 'ew-features';
      for (const feature of info.features || []){
        const tag = document.createElement('span');
        tag.textContent = feature;
        badges.append(tag);
      }
      if (badges.childElementCount) (one('dl') || one('.acts')).before(badges);
      const source = document.createElement('p');
      source.className = 'fine';
      source.innerHTML = 'Additional details from ' + info.sources.map(s=>s==='Business website' && link(info.source)
        ? `<a href="${link(info.source)}" target="_blank" rel="noopener">Business website</a> (checked ${esc(info.checked)})` : esc(s)).join(' · ');
      panel.append(source);
    }
    const edit = document.createElement('button'); edit.className = 'ew-text ew-edit';
    edit.textContent = 'Suggest a correction'; edit.onclick = () => suggest(p); panel.append(edit);
  };

  const titles = {food:'Eat & drink', stay:'Where to stay', shops:'Shopping', everyday:'Stock up', nature:'Parks & sights', water:'On the water'};
  const choices = kinds => filters(D.pois, kinds);
  function placeRows(list, back){
    const rows = one('[data-results]');
    const detail = p => {
      const now = statusNow(p,R.tz);
      return [now ? (now.open?'Open by listed hours':'Closed by listed hours') : '', ...(p.listing?.features||[]).slice(0,2)].filter(Boolean).join(' · ');
    };
    rows.innerHTML = list.map((p,i) => `<button data-row="${i}">
      ${link(p.photo) ? `<img alt="" loading="lazy" referrerpolicy="no-referrer" src="${link(p.photo)}">` : ''}
      <span>${esc(p.name)}<small>${esc([p.kind,townOf(p)].filter(Boolean).join(' · '))}</small><small>${esc(detail(p))}</small></span>
      <span aria-hidden="true">›</span></button>`).join('');
    rows.querySelectorAll('img').forEach(im => im.onerror = () => im.remove());
    rows.querySelectorAll('button').forEach((b,i) => b.onclick = () => showStop(list[i],back));
    if (rows.querySelector('img')) rows.insertAdjacentHTML('beforeend','<p class="fine">Open a place for photo credits.</p>');
  }
  const allPins = () => {
    for (const el of pinEls.values()) el.classList.remove('off');
    for (const it of items) if (it.originalRange !== undefined) it.maxD = it.originalRange;
  };
  function setPins(list){
    const ids = new Set(list.map(p => p.id));
    for (const [id,el] of pinEls) el.classList.toggle('off',!ids.has(id));
    for (const it of items) if (it.poi) {
      if (it.originalRange === undefined) it.originalRange = it.maxD;
      it.maxD = ids.has(it.poi.id) ? 0 : it.originalRange;
    }
  }
  function browse(kinds, type=0, town='', feature=''){
    const groups = choices(kinds), group = groups[type] || groups[0];
    const order = R.list_towns || [];
    const rank = t => !t ? 1e5 : order.includes(t) ? order.indexOf(t) : 100;
    const towns = [...new Set(group.places.map(townOf).filter(Boolean))].sort((a,b) => rank(a)-rank(b) || a.localeCompare(b));
    const local = group.places.filter(p=>!town || townOf(p)===town);
    const matches = new Map([
      ['Open now by listed hours',p=>statusNow(p,R.tz)?.open],
      ['Hours listed',p=>!!hoursOf(p)],
      ['Phone listed',p=>p.facts?.some(([k])=>k==='Phone')],
      ['Photo available',p=>!!p.photo]
    ]);
    const tags = new Set(local.flatMap(p=>p.listing?.features||[]));
    for(const tag of [...tags].sort()) matches.set(tag,p=>p.listing?.features?.includes(tag));
    const available = [...matches.keys()].filter(k=>local.some(matches.get(k)));
    if (!available.includes(feature)) feature='';
    const list = local.filter(p=>!feature||matches.get(feature)(p)).sort((a,b) =>
      rank(townOf(a))-rank(townOf(b)) || townOf(a).localeCompare(townOf(b)) || a.name.localeCompare(b.name));
    const title = kinds.length > 1 ? 'Shops & services' : titles[kinds[0]] || 'Places';
    openSheet(R.name,title,`<div class="ew-filters">
      <select aria-label="Category">${groups.map((g,i) => `<option value="${i}" ${group === g ? 'selected' : ''}>${esc(i ? g.label : 'All categories')} (${g.places.length})</option>`).join('')}</select>
      ${available.length?`<select aria-label="Listing details" data-feature><option value="">All details & amenities</option>${available.map(k=>`<option ${feature===k?'selected':''}>${esc(k)}</option>`).join('')}</select>`:''}
      ${towns.length ? `<select aria-label="Town"><option value="">All towns</option>${towns.map(t=>`<option ${town === t ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>` : ''}</div>
      <div class="ew-tools"><b aria-live="polite">${list.length} ${list.length===1?'place':'places'}</b><button class="ew-text" data-reset>Show all pins</button></div>
      ${kinds.includes('water') && waters.length ? '<button class="ew-text" data-lakes>Explore by lake →</button>' : ''}
      <div data-results class="plist cats ew-rows"></div>`);
    const category = one('[aria-label="Category"]'), location = one('[aria-label="Town"]');
    const filter = one('[data-feature]');
    if (filter) filter.onchange = () => browse(kinds,type,town,filter.value);
    category.onchange = () => browse(kinds,+category.value);
    if (location) location.onchange = () => browse(kinds,type,location.value,feature);
    one('[data-reset]').onclick = () => hooks.showCats(null);
    if (one('[data-lakes]')) one('[data-lakes]').onclick = lakes;
    setPins(list);
    if (list.length) hooks.frame(list);
    placeRows(list, () => browse(kinds,type,town,feature));
  }
  function lakes(){
    hooks.showCats(null);
    openSheet(R.name, 'Explore by lake', `<p>Choose a lake to see it on the map and check access details.</p>
      <div class="ew-rows">${waters.map(w => `<button><span>${esc(w.name)}<small>${esc(w.tag)}</small></span><span aria-hidden="true">›</span></button>`).join('')}</div>`);
    panel.querySelectorAll('.ew-rows button').forEach((b,i) => b.onclick = () => lake(waters[i]));
  }
  function lake(w){
    hooks.showCats(null);
    const {places,view} = destination(w,D);
    if (view) flyTo(...view);
    openSheet(w.tag,w.name,`<button class="ew-text" data-back>← All lakes</button>
      ${w.image ? `<figure class="ew-lake"><img src="${esc(w.image)}" alt="Morning mist over ${esc(w.name)}"><figcaption><a href="${link(w.source)}" target="_blank" rel="noopener">${esc(w.credit)}</a></figcaption></figure>` : ''}
      <div class="ew-tools"><button class="ew-text" data-trip-count>My weekend</button></div>
      <p>${esc(w.note)}</p><a href="${link(w.url)}" target="_blank" rel="noopener">Local access guide ↗</a>
      <div data-results class="ew-rows"></div>
      <p class="fine">Check seasonal access and current conditions before leaving. Map pins do not establish public access.</p>
      <div class="acts"><button class="btn" data-water>All water activities</button><button class="btn" data-share-lake>Share lake</button></div>`);
    one('.ew-tools').prepend(saveButton({id:'lake:'+w.name, name:w.name, lake:w.name}));
    one('[data-trip-count]').onclick = trip;
    one('[data-trip-count]').textContent = label();
    one('[data-back]').onclick = lakes;
    one('[data-share-lake]').onclick = () => share(w.name,'?lake='+encodeURIComponent(w.name));
    one('[data-water]').onclick = () => hooks.showCats(['water']);
    for (const p of places) pinEls.get(p.id)?.classList.add("sel");
    placeRows(places,()=>lake(w));
  }
  function zipSheet(){
    const mk = hooks.market;
    const date = mk.month ? String(mk.month).replace(/^(....)(..)/,'$1-$2') : '';
    openSheet('Housing market · '+date,'Asking prices by ZIP',`<p>Median asking price and active listings.</p>
      ${mk.zips.map(z=>`<p><strong>${esc(z.n)} · ${esc(z.zip)}</strong><br>${z.price == null ? 'No median' : '$'+Math.round(z.price).toLocaleString('en-US')} · ${esc(z.active ?? '—')} listed</p>`).join('')}
      <p class="fine">${esc(mk.source || '')}</p><button class="ew-text">Full housing market →</button>`);
    one('.ew-text').onclick = hooks.sheets.market;
  }
  Object.assign(hooks,{planner,zipSheet,browse,choices,trip,tripLabel:label,suggest,lakes,lake,waters,facebookUrl,allPins});
  const qs = new URLSearchParams(location.search);
  const requested = waters.find(w=>w.name===qs.get('lake'));
  function tour(story, i){
    const stop = story.stops[i], p = byId.get(stop.poi);
    const path = '?story=' + story.id + '&stop=' + (i+1);
    const article = 'discover/' + story.id + '/';
    hooks.showCats(null);
    openSheet(story.title, stop.name, `<div data-story>
      <b>Stop ${i+1} of ${story.stops.length} · ${esc(p.name)}</b>
      <p>${esc(stop.note)}</p>
      <div class="ew-tools">
        ${i ? '<button class="btn" data-prev>← Previous</button>' : ''}
        ${i+1 < story.stops.length ? '<button class="btn pri" data-next>Next stop →</button>' : '<a class="btn pri" href="discover/">More stories →</a>'}
        <button class="btn" data-place>Place details</button>
      </div>
      <div class="ew-tools" data-actions><a href="${article}">Full story</a>
        <button class="ew-text" data-share>Share stop</button></div></div>`);
    pinEls.get(p.id)?.classList.add('sel');
    flyTo(p.x,p.z,1600);
    history.replaceState(null,'',path);
    one('[data-actions]').prepend(saveButton({id:p.id,name:p.name}));
    if (i) one('[data-prev]').onclick = () => tour(story,i-1);
    if (one('[data-next]')) one('[data-next]').onclick = () => tour(story,i+1);
    one('[data-place]').onclick = () => showStop(p,()=>tour(story,i));
    one('[data-share]').onclick = () => share(story.title,path);
  }
  const sharedTrip=parseTrip(qs.get('trip'),new Set(byId.keys()));
  if(sharedTrip?.stops.length) {
    const places=sharedTrip.stops.map(id=>byId.get(id));
    openSheet('Shared places',sharedTrip.title,'<p>Your saved weekend stays unchanged until you add these places.</p>'+
      '<button class="btn pri" data-import>Add to My weekend</button><div class="plist">'+
      places.map((p,i)=>`<button data-pick="${i}">${esc(p.name)}</button>`).join('')+'</div>');
    hooks.frame(places);
    one('[data-import]').onclick=()=>{
      for(const p of places)if(!has(p.id))stops.push({id:p.id,name:p.name});
      save();trip();
    };
    panel.querySelectorAll('[data-pick]').forEach(b=>b.onclick=()=>openPlace(places[+b.dataset.pick]));
  }
  else if (R.discover && qs.has('story')) {
    Promise.all([fetch('discover/stories.json').then(r=>r.json()),new Promise(resolve=>setTimeout(resolve,700))])
      .then(([stories])=>{
        const story = stories.find(s=>s.id===qs.get('story'));
        if (!story || story.stops.some(s=>!byId.has(s.poi))) throw Error('Missing story');
        const i = Number(qs.get('stop'))-1;
        tour(story,Number.isInteger(i) && story.stops[i] ? i : 0);
      }).catch(()=>openSheet(R.name,R.discover,'<a href="discover/">Browse available stories →</a>'));
  }
  else if (requested) setTimeout(()=>lake(requested),700);
  else if (qs.has('lakes') && waters.length) lakes();
  else if (qs.has('planner')) setTimeout(planner,700);
  else if (qs.has('saved')) setTimeout(trip,700);
}
