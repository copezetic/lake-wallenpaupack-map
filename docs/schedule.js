// All wall-clock minutes are local to the selected destination.
export function localDay(tz,now=new Date()){
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:tz||'America/New_York',year:'numeric',month:'2-digit',day:'2-digit',hourCycle:'h23',hour:'2-digit',minute:'2-digit'}).formatToParts(now).map(x=>[x.type,x.value]));
  return {date:[parts.year,parts.month,parts.day].join('-'),minute:+parts.hour*60 + +parts.minute};
}
const norm = t => String(t||'').toLowerCase().replace(/[–—]/g,'-').replace(/\bnoon\b/g,'12 pm').replace(/\bmidnight\b/g,'12 am').replace(/\s+/g,' ').trim();
function minute(text){
  const m = text.trim().match(/^(\d{1,2})(?::([0-5]\d))?\s*(am|pm)?$/);
  if (!m) return null;
  const h=+m[1];
  if (m[3] ? h<1||h>12 : !m[2]||h>23) return null;
  return (m[3] ? h%12+(m[3]==='pm'?12:0) : h)*60 + +(m[2]||0);
}
export function span(text,single=false){
  const [a,b,...rest]=norm(text).split(/\s*-\s*/);
  if (rest.length) return null;
  let start=minute(a);
  if (!b) return single && start!=null ? {start,end:start+60,estimated:true} : null;
  let end=minute(b);
  if (end==null) return null;
  if (!/[ap]m$/.test(a) && /[ap]m$/.test(b)){
    start=minute(a+b.slice(-2));
    if (start!=null && start>end && start>=720) start-=720;
  }
  if (start==null || start===end) return null;
  return {start,end:end<start?end+1440:end};
}
const days=['sun','mon','tue','wed','thu','fri','sat'];
export function windows(raw,date){
  let t=norm(raw);
  if (!date || !t) return null;
  if (/^(open 24 hours|24\/7)$/.test(t)) return [[0,1440]];
  t=t.replace(/\b(su|mo|tu|we|th|fr|sa)\b/g,s=>days.find(d=>d.startsWith(s))).replace(/ · closed sundays$/,'; sun closed');
  if (/^\d/.test(t)) t='daily '+t;
  const day=new Date(date+'T12:00Z').getUTCDay(), ranges=[];
  let covered=false;
  for (const rule of t.split(/;\s*|(?<=am|pm|closed),\s*(?=[a-z])/)){
    const match=rule.trim().match(/^([a-z, -]+?) (closed|off|\d.*)$/);
    if (!match) return null;
    const active=new Set();
    for (const part of match[1].split(/,\s*/)){
      if (part==='daily'){days.forEach((_,i)=>active.add(i));continue;}
      const [a,b=a,...other]=part.split('-');
      if (!days.includes(a)||!days.includes(b)||other.length) return null;
      for(let i=days.indexOf(a);;i=(i+1)%7){active.add(i);if(i===days.indexOf(b)) break;}
    }
    if (active.has(day)) covered=true;
    if (/^(closed|off)$/.test(match[2])) continue;
    for(const period of match[2].split(/,\s*/)){
      const s=span(period);
      if(!s) return null;
      if(active.has(day)) ranges.push([s.start,s.end]);
      if(active.has((day+6)%7)&&s.end>1440) ranges.push([0,s.end-1440]);
    }
  }
  return covered||ranges.length ? ranges : [];
}
export const hoursOf=p=>p.facts?.find(([k])=>k==='Hours')?.[1];
export function statusNow(p,tz){
  const {date,minute}=localDay(tz);
  const ranges=windows(hoursOf(p),date);
  if(!ranges) return null;
  const open=ranges.some(([a,b])=>a<=minute&&minute<b);
  return {open,text:open?'Open now by listed hours':'Closed now by listed hours'};
}

// Road paths are computed on demand by the viewer. Only small leg summaries are persisted.
export function travel(a,b,route){
  if(!a||!b) return {gap:30,label:'Unmapped venue · 30 min buffer'};
  const straight=Math.hypot(a.x-b.x,a.z-b.z);
  if(straight<35) return {gap:0,label:'Same area'};
  const road=route?.(a,b);
  if(road){
    const drive=Math.max(1,Math.ceil(road.minutes));
    return {gap:drive+10,label:(road.metres<160 ? Math.round(road.metres*3.28084)+' ft' : (road.metres/1609.344).toFixed(1)+' mi')+' · ~'+drive+' min drive + 10 min buffer',road:true};
  }
  const gap=10+5*Math.ceil(straight/2000);
  return {gap,label:'Road route unavailable · '+gap+' min estimated from map distance'};
}
export function eventChoices(events,saved,date,meta){
  const choices=new Map();
  for (const e of [...events,...saved]){
    if (!e.date||date<e.date||date>(e.end||e.date)) continue;
    const old=choices.get(e.id);
    const mapped=Number.isFinite(e.lat)&&Number.isFinite(e.lon);
    const p=mapped?{x:(e.lon-meta.lon0)*meta.kx,z:(meta.lat0-e.lat)*meta.kz,name:e.name,id:e.id}:old?.p;
    choices.set(e.id,{...e,p,slot:span(e.time,true),saved:saved.some(s=>s.id===e.id)});
  }
  return [...choices.values()].sort((a,b)=>(a.slot?.start??1440)-(b.slot?.start??1440));
}
