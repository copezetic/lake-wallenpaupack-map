import {windows,hoursOf,travel} from './schedule.js';
const types = [
  ['water','On the water',p => p.cat==='water' && (/rental|tour|paddl/i.test(p.kind) || /beach/i.test(p.kind) && /public|state park|town beach/i.test(p.name))],
  ['culture','Arts & history',p => /museum|historic|gallery|theat|sculpture|arts|carousel/i.test(p.kind)],
  ['outdoors','Parks & views',p => p.cat==='nature' && /park|waterfall|gorge|preserve|reserve|arboretum|picnic|refuge|garden/i.test(p.kind) && !/amusement/i.test(p.kind)],
  ['sights','Attractions',p => p.cat==='nature' && /olympic|amusement|attraction|zoo|gondola|arcade|skating|coaster/i.test(p.kind)],
  ['food','Food & coffee',p => p.cat==='food'],
  ['shops','Shopping',p => p.cat==='shops' && /gift|antique|book|sporting|outdoor|specialty|craft|market|clothing|shopping|second hand/i.test(p.kind)]
];
export const topics = pois => types.filter(([, ,match])=>pois.some(match)).map(([id,name])=>({id,name}));
const distance = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);
const valid = p => Number.isFinite(p?.x) && Number.isFinite(p.z);
const minutes = p => /trail|hiking|ski resort|ski area|golf course/i.test(p.kind) ? 180 :
  /rental|gorge|tour|amusement/i.test(p.kind) ? 90 :
  /coffee|café|bakery|viewpoint|ice cream/i.test(p.kind) || p.cat==='shops' ? 30 : 60;

export function candidates(data, saved){
  const byId = new Map(data.pois.map(p=>[p.id,p]));
  const picked = new Map();
  for (const s of saved){
    if (s.date) continue;
    const water = s.lake && data.region.explore?.waters?.find(w=>w.name===s.lake);
    const place = water ? water.places.map(id=>byId.get(id)).find(valid) : byId.get(s.id);
    if (valid(place)) picked.set(place.id,water ? water.name : 'Saved');
  }
  return [...new Set([...picked.keys()].map(id=>byId.get(id)).concat(data.pois.filter(valid)))].map(p=>({
    p, saved:picked.get(p.id), topic:types.find(([, ,match])=>match(p))?.[0], visit:minutes(p)
  }));
}

// Give saved choices first refusal, then vary categories and keep successive stops close.
export function buildDay(pool,{budget,hour=10,interests,start,includeSaved,onlySaved,skip=[],date,strict,events=[],route,warnings=[]}){
  let here = start || {x:0,z:0}, elapsed = 0;
  const base=hour*60, rows=[], seen=new Set(), used=new Set(skip);
  const agenda=[];
  let previous=here, free=0;
  for(const e of [...events].sort((a,b)=>a.slot.start-b.slot.start)){
    const offset=e.slot.start-base, end=e.slot.end-base;
    if(offset<0||end>budget){
      warnings.push(e.name+' falls outside your time window.'); continue;
    }
    if(free+travel(previous,e.p,route).gap>offset){
      warnings.push(e.name+' conflicts with another stop or needs more travel time.'); continue;
    }
    agenda.push({event:e,p:e.p,offset,visit:end-offset});
    previous=e.p; free=end;
  }
  if(includeSaved && pool.some(r=>r.saved && /viewpoint|trailhead|hiking|climbing/i.test(r.p.kind))) warnings.push('Plan trail and viewpoint visits separately. Check access and hiking time.');
  const places=pool.filter(r=>!/viewpoint|trailhead|hiking|climbing/i.test(r.p.kind)).map(item=>({...item,ranges:windows(hoursOf(item.p),date)}));
  for (const next of [...agenda,null]){
    const limit=next?.offset??budget;
    while(rows.filter(r=>!r.event).length<7 && limit-elapsed>=30){
      const ranked=[];
      for(const item of places){
        const {p,topic,visit,ranges}=item;
        const saved=includeSaved && item.saved;
        if(used.has(p.id)||elapsed+visit>limit||(!includeSaved&&item.saved)) continue;
        if(!saved && (onlySaved||!interests.includes(topic)||/private|members only|school|\b[A-Z]{2}HS\b/i.test(p.name))) continue;
        if(!saved && topic==='food' && interests.length>1 && (rows.at(-1)?.topic==='food'||(seen.has(topic)&&budget<=240))) continue;
        if(!saved && rows.some(r=>r.p&&(r.p.name===p.name||distance(r.p,p)<25))) continue;
        if(strict&&!ranges || ranges&&!ranges.some(([a,b])=>Math.max(base+elapsed,a)+visit<=Math.min(b,base+limit))) continue;
        const early=base+elapsed<660;
        if(!saved && early && /bar\b|brewery|pub|tavern/i.test(p.kind)) continue;
        const foodFit=topic!=='food'?0:/quick bite|fast food/i.test(p.kind)?-2:
          early && /coffee|café|breakfast|bakery/i.test(p.kind)?2:0;
        const score=foodFit+(topic==='food'&&rows.length===1?1.8:0)+(saved?1000:0)+(!seen.has(topic)?6:0)+
          (p.major?1.5:0)+(p.url?0.7:0)+(ranges?2:0)-(here?distance(here,p)/850:0);
        ranked.push({item,score,saved});
      }
      let best;
      for(const {item,saved} of ranked.sort((a,b)=>b.score-a.score)){
        const {p,visit,ranges}=item;
        const leg=travel(here,p,route), offset=elapsed+leg.gap;
        if(offset+visit>limit) continue;
        if(ranges&&!ranges.some(([a,b])=>base+offset>=a&&base+offset+visit<=b)) continue;
        if(next&&offset+visit+travel(p,next.p,route).gap>limit) continue;
        best={...item,saved,offset,leg,gap:leg.gap,from:here,checked:!!ranges};
        break;
      }
      if(!best) break;
      rows.push(best); used.add(best.p.id); seen.add(best.topic);
      elapsed=best.offset+best.visit; here=best.p;
    }
    if(next){
      rows.push({...next,leg:travel(here,next.p,route),from:here});
      elapsed=next.offset+next.visit; here=next.p;
    }
  }
  return rows;
}
