// Only approved fields are overlaid. Keep editorial IDs stable for saved trips.
export const eventKey=e=>[e.d0||'',e.n||'',e.time||'',e.where||''].join('|');
export const identity=(day,name)=>day+' '+String(name).normalize('NFKD').toLowerCase().replace(/[^a-z0-9]/g,'');
export function placeEdits(data,items){
 const byId=new Map(items.filter(x=>x.kind==='place').map(x=>[x.ref,x.value]));
 for(const p of data.pois){
  const v=byId.get(p.id);if(!v)continue;
  p.name=v.name;p.url=v.url;
  if(v.note)p.facts=[...(p.facts||[]).filter(([k])=>k!=='Local update'),['Local update',v.note]];
 }
}
export function eventEdits(data,items){
 if(!data?.events)return;
 const edits=new Map(items.filter(x=>x.kind==='event').map(x=>[x.ref,x.value]));
 const seen=new Set();
 const rows=data.events.flatMap(e=>{
  const v=edits.get(eventKey(e));
  if(v?.hide)return [];
  if(v)e={...e,n:v.name,d0:v.start,d1:v.end||v.start,where:v.where,time:v.time,url:v.url,note:v.note};
  seen.add(identity(e.d0,e.n));return [e];
 });
 for(const {kind,value:v} of items){
  if(kind!=='new'||seen.has(identity(v.start,v.name)))continue;
  rows.push({n:v.name,d0:v.start,d1:v.end||v.start,where:v.where,time:v.time,url:v.url,note:v.note});
  seen.add(identity(v.start,v.name));
 }
 data.events=rows;
}
const pending=new Map();
export function published(slug){
 if(!pending.has(slug)){
  const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),2200);
  pending.set(slug,fetch('https://admin.elsewheremap.com/content/'+encodeURIComponent(slug),{cache:'no-store',credentials:'omit',signal:ctrl.signal})
   .then(r=>r.ok?r.json():[]).then(d=>Array.isArray(d)?d:[]).catch(()=>[]).finally(()=>clearTimeout(timer)));
 }
 return pending.get(slug);
}
