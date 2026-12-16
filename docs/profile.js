import {openNow,parseHours,clock} from './hours.js';
import {cleanTrip} from './discovery.js?v=2';

const root=document.querySelector('.profile'), id=root.dataset.id;
const find=selector=>root.querySelector(selector);
const feedback=msg=>find('#feedback').textContent=msg;
const hours=find('.hours'), agenda=find('#upcoming');
let expanded=false;
if(agenda)find('#moreDates').onclick=()=>{expanded=true;refresh();};
function refresh(){
  if(hours){
    const {hours:raw,checked,closures}=hours.dataset;
    const status=openNow({checked,closures:JSON.parse(closures),facts:[['Hours',raw]]});
    hours.querySelector('b').textContent=status?.text || 'Opening hours';
    hours.querySelector('b').classList.toggle('open',!!status?.open);
    const week=parseHours(raw);
    if(week) hours.querySelector('p').textContent=[1,2,3,4,5,6,0].map(i=>{
      const day=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'][i];
      const spans=(week[i]||[]).map(([a,b])=>b-a>=1440?'24 hours':clock(a)+' – '+clock(b));
      return day+'   ·   '+(spans.join(', ')||'Closed');
    }).join('\n');
  }
  if(agenda){
    const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/New_York'}).format(new Date());
    for(const row of agenda.querySelectorAll('[data-end]')) if(row.dataset.end<today) row.remove();
    const dates=[...agenda.querySelectorAll('[data-end]')];
    dates.forEach((row,i)=>row.hidden=!expanded&&i>=4);
    find('#moreDates').hidden=expanded||dates.length<=4;
    agenda.hidden=!dates.length;
  }
}
refresh();
if(hours||agenda) setInterval(refresh,60000);

const key='wallymap-weekend-v1',save=find('#save');
function readTrip(){
  const raw=JSON.parse(localStorage.getItem(key));
  const redirects=JSON.parse(root.dataset.previousIds||'[]');
  const stops=Array.isArray(raw?.stops)?raw.stops.map(k=>redirects.includes(k)?id:k):[];
  return cleanTrip({...raw,stops},new Set(stops));
}
function paint(){
  try{
    const saved=readTrip().stops.includes(id);
    save.textContent=saved?'Saved · remove':'Save to weekend';
    save.setAttribute('aria-pressed',String(saved));
    find('.savebar a').hidden=!saved;
  }catch{save.disabled=true;feedback('Saving needs browser storage. You can still share this page.');}
}
save.onclick=()=>{
  try{
    const trip=readTrip();
    if(trip.stops.includes(id)) trip.stops=trip.stops.filter(x=>x!==id);
    else if(trip.stops.length>=30) return feedback('Your weekend has 30 stops. Remove one to save another.');
    else trip.stops.push(id);
    localStorage.setItem(key,JSON.stringify(trip));paint();feedback('');
  }catch{feedback('Couldn’t save on this device. Try sharing the link.');}
};
addEventListener('storage',paint);addEventListener('pageshow',paint);
paint();find('.savebar').hidden=false;
find('#share').onclick=async()=>{
  const url=document.querySelector('link[rel=canonical]').href;
  try{
    if(navigator.share) await navigator.share({title:document.title,url});
    else {await navigator.clipboard.writeText(url); feedback('Link copied.');}
  }catch(err){if(err.name!=='AbortError') feedback(url);}
};
for(const button of root.querySelectorAll('[data-copy]')) button.onclick=async()=>{
  const field=button.previousElementSibling.querySelector('textarea');
  const label=button.textContent;
  try{await navigator.clipboard.writeText(field.value);button.textContent='Copied';}
  catch{field.focus();field.select();button.textContent='Selected · copy manually';}
  setTimeout(()=>button.textContent=label,2500);
};
