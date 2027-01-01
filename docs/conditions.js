import {enabled} from './features.js';
import {sources,forecast,alerts,rivers,recent,forecastURL,alertURL,waterURL} from './conditions-config.js';

const stamp=iso=>new Date(iso).toLocaleString('en-US',{timeZone:'America/New_York',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
const clock=iso=>new Date(iso).toLocaleTimeString('en-US',{timeZone:'America/New_York',hour:'numeric'});
const providerURL=slug=>(['localhost','127.0.0.1'].includes(location.hostname)?location.origin:'https://elsewheremap.com')+'/api/conditions/'+slug;
export async function readings(slug,signal){
  const cfg=sources[slug];
  async function json(url){
    const res=await fetch(url,{cache:'no-store',signal:AbortSignal.any([signal,AbortSignal.timeout(8500)])});
    if(!res.ok)throw Error();
    return res.json();
  }
  let d={};
  try{
    const data=await json(providerURL(slug));
    if(recent(data.checked,10))d=data;
  }catch{}
  if(signal.aborted)throw Error();
  // If an upstream provider rejected an edge request, try the public API directly.
  const fallback=async (old,url,parse)=>{
    if(old)return old;
    try{return parse(await json(url))}catch{return null}
  };
  const [weather,warnings,water]=await Promise.all([
    Promise.all(cfg.forecasts.map(([,grid],i)=>fallback(d.weather?.[i],forecastURL(grid),raw=>forecast(raw)))),
    fallback(d.warnings,alertURL(cfg.point),raw=>alerts(raw)),
    fallback(d.water,waterURL(cfg.stations),raw=>rivers(raw,cfg.stations))]);
  return {...d,weather,warnings,water};
}

export function conditionsHTML(cfg,d,esc,now=Date.now()){
  const link=(name,url)=>`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(name)} ↗</a>`;
  const row=(name,body,source,meta)=>`<article><div class="lcLine"><strong>${esc(name)}</strong>${source||''}</div>${body}${meta?`<small>${esc(meta)}</small>`:''}</article>`;
  const group=(title,body)=>`<h3>${title}</h3>${body}`;
  const absent='<small>Current reading unavailable. Check the source.</small>';
  const metrics=pairs=>'<div class="lcStats">'+pairs.map(([k,v])=>`<span><b>${esc(v)}</b>${esc(k)}</span>`).join('')+'</div>';
  const point=cfg.point.join(',');
  const nws='https://forecast.weather.gov/MapClick.php?lat='+cfg.point[0]+'&lon='+cfg.point[1];
  const alertsData=d.warnings;
  const active=alertsData?.items?.filter(a=>Date.parse(a.expires)>now)||[];
  const ok=recent(alertsData?.at,30,now);
  const warning=row(ok?(active.length?'Weather alerts · '+active.length:'No active NWS alerts at map center'):'Alert status unavailable',
    ok?active.map(a=>`<p class="lcWarn">${esc(a.title)}<br>Expires ${stamp(a.expires)} ET</p>`).join(''):'',
    link('NWS',nws),ok?'Checked '+stamp(alertsData.at)+' ET':'Check official alerts before heading out.');
  const weather=cfg.forecasts.map(([name,grid],i)=>{
    const w=d.weather?.[i],hrs=w?.hours?.filter(h=>Date.parse(h.end)>now),h=hrs?.[0];
    const src=link('NWS','https://forecast.weather.gov/MapClick.php?'+new URLSearchParams({lat:cfg.locations?.[i]?.[0]??cfg.point[0],lon:cfg.locations?.[i]?.[1]??cfg.point[1]}));
    if(!h||Date.parse(h.start)>now||!recent(w.at,1440,now))return row(name,absent,src);
    const body=`<p class="lcTemp"><b>${h.temp}°${h.unit}</b> ${esc(h.summary)}</p>
      <div>Wind ${esc(h.dir)} ${esc(h.wind)}</div>`+
      (hrs.length>1?metrics(hrs.slice(1,5).map(v=>[clock(v.start),v.temp+'°'+v.unit])):'');
    return row(name,body,src,'Forecast issued '+stamp(w.at)+' ET');
  }).join('');
  const reports=cfg.reports.map(([type,name,url],i)=>{
    const r=d.reports?.[i],fresh=r&&recent(r.at,r.ttl,now);
    return row(name,fresh?metrics(r.stats):'<small>Open the operator’s report for current conditions.</small>',link('Report',url),
      fresh?'Reported '+stamp(r.at)+' ET'+(type==='lake'?'':' · Check operating hours'):'');
  }).join('');
  const gauges=cfg.stations.map(([id,name],i)=>{
    const values=d.water?.[i],pairs=[],times=[];
    let estimated=false;
    for(const [key,title,format] of [['00060','Flow',v=>v.toLocaleString('en-US')+' cfs'],['00065','Gauge height',v=>v.toFixed(2)+' ft'],['00010','Water temp',v=>(v*1.8+32).toFixed(1)+'°F']]){
      const v=values?.[key];
      if(!v||!recent(v.at,180,now)||!Number.isFinite(v.value))continue;
      pairs.push([title,format(v.value)]);times.push(v.at);estimated||=v.estimated;
    }
    return row(name,pairs.length?metrics(pairs):absent,link('USGS','https://waterdata.usgs.gov/monitoring-location/USGS-'+id+'/'),
      times.length?'Provisional'+(estimated?' · includes estimates':'')+' · '+[...new Set(times.map(stamp))].join(' / ')+' ET':'');
  }).join('');
  const traffic='https://www.google.com/maps/@?api=1&map_action=map&center='+encodeURIComponent(point)+'&zoom=11&layer=traffic';
  return warning+group('Hourly forecast',weather)+
    (reports?group(cfg.reports[0][0]==='lake'?'Lake level':'Snow, trails & lifts',reports):'')+
    group('Roads & local notices',`<div class="lcLinks">${link('Local traffic',traffic)}${link(...cfg.roads)}${cfg.notices.map(pair=>link(...pair)).join('')}</div>`+(cfg.note?`<p>${esc(cfg.note)}</p>`:''))+
    group('River gauges','<small>River readings only. Gauge height is relative to the station datum and does not show lake depth or ice safety.</small>'+gauges);
}

export function installConditions(c,slug,weatherSheet,views){
  if(!enabled(slug,'conditions'))return;
  const cfg=sources[slug];if(!cfg||!c.hooks)return;
  const {panel,openSheet,esc,hooks}=c;
  const style=document.createElement('style');
  style.textContent=`#lc{font:15px/1.42 system-ui;color:inherit}
  #lc .lcLine,#lc .lcLinks{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
  #lc .lcLine{justify-content:space-between;align-items:baseline}
  #lc button,#lc .lcLinks a{font:600 13px/1.3 system-ui;padding:9px 11px;border-radius:20px;color:inherit;background:none;border:1px solid #889e9788;text-decoration:none;cursor:pointer}
  #lc button:hover,#lc .lcLinks a:hover{border-color:currentColor}
  #lc button:disabled{opacity:.65}
  #lc article{border-bottom:1px solid #849e966e;padding:12px 0}
  #lc h3{margin:19px 0 6px;font:600 21px var(--serif,serif)}
  #lc strong{font-size:15px;flex:1}
  #lc .lcLine a{font-size:13px;text-decoration:underline}
  #lc p{font:inherit;margin:6px 0}
  #lc .lcTemp b{font-size:26px;vertical-align:middle;margin-right:6px}
  #lc small{display:block;font:13px/1.4 system-ui;opacity:.84;margin-top:5px}
  #lc .lcWarn{border-left:4px solid #db842c;padding-left:10px;font-weight:600}
  #lc .lcStats{display:flex;flex-wrap:wrap;gap:5px;margin:8px 0}
  #lc .lcStats span{background:#89a49d24;flex:1 1 auto;border-radius:9px;padding:8px 6px;text-align:center;font-size:12px}
  #lc .lcStats b{display:block;font-size:16px;white-space:nowrap}`;
  document.head.append(style);
  let cleanup=()=>{};
  function open(){
    cleanup();
    openSheet(cfg.name,'Live conditions',`<section id="lc"><div class="lcLinks">
      <button data-action="refresh">Refresh</button><button data-action="weather">Forecast</button>
      ${enabled(slug,'trafficEmbed')?'<button data-action="traffic" aria-expanded="false" aria-controls="lcTraffic">Live traffic</button>':''}
      ${views?'<button data-action="cams">Webcams</button>':''}
      ${hooks.traffic?'<button data-action="flow">Toggle traffic layer</button>':''}
      ${hooks.field?'<button data-action="guide">Water guide</button>':''}
      </div><div id="lcTraffic"></div><div id="lcNotice" hidden style="padding:12px;border-left:3px solid #b58c42;margin:10px 0;overflow-wrap:anywhere"></div><small id="lcStatus" role="status"></small><div id="lcBody"></div></section>`);
    const root=panel.querySelector('#lc'),status=root.querySelector('#lcStatus'),body=root.querySelector('#lcBody');
    const refresh=root.querySelector('[data-action="refresh"]');
    let request,timer;
    async function update(){
      if(!root.isConnected||!panel.classList.contains('open'))return cleanup();
      request?.abort();const ctrl=request=new AbortController();
      refresh.disabled=true;
      status.textContent='Checking local reports…';
      const notice=root.querySelector('#lcNotice');
      notice.hidden=true;
      if(navigator.onLine)fetch('https://admin.elsewheremap.com/public/'+encodeURIComponent(slug),{credentials:'omit',cache:'no-store',signal:ctrl.signal})
        .then(r=>r.ok?r.json():{}).then(n=>{
          if(!ctrl.signal.aborted&&n.message&&n.expires>Date.now()){
            notice.textContent='Local notice · '+n.message;
            notice.hidden=false;
          }
        }).catch(()=>{});
      let data={};
      if(navigator.onLine)try{data=await readings(slug,ctrl.signal)}catch{}
      if(ctrl.signal.aborted||!root.isConnected)return;
      body.innerHTML=conditionsHTML(cfg,data,esc);
      refresh.disabled=false;
      const any=data.weather?.some(Boolean)||data.reports?.some(Boolean)||data.warnings||data.water?.some(o=>Object.keys(o).length);
      status.textContent=!navigator.onLine?'Offline · reconnect to check live reports.':any?'Checked '+stamp(new Date())+' ET · refreshes every 5 min':'Live data unavailable. Use the official links below.';
    }
    function traffic(){
      const box=root.querySelector('#lcTraffic'),btn=root.querySelector('[data-action="traffic"]');
      const show=!box.childElementCount;
      btn.setAttribute('aria-expanded',String(show));
      btn.textContent=show?'Hide traffic':'Live traffic';
      if(!show)return box.replaceChildren();
      const [lat,lon]=cfg.point;
      box.innerHTML=`<iframe title="Waze traffic around ${esc(cfg.name)}" src="https://embed.waze.com/iframe?zoom=11&amp;lat=${lat}&amp;lon=${lon}" style="border:0;border-radius:12px;width:100%;height:min(48dvh,380px)" referrerpolicy="no-referrer"></iframe>
        <small>Waze live traffic · <a href="${cfg.roads[1]}" target="_blank" rel="noopener noreferrer">${cfg.roads[0]} road reports ↗</a></small>`;
    }
    const actions={traffic,refresh:update,weather:weatherSheet,cams:views,flow:()=>hooks.traffic?.(),guide:()=>hooks.field?.water()};
    root.querySelectorAll('button').forEach(b=>b.onclick=actions[b.dataset.action]);
    const observer=new MutationObserver(()=>{if(!root.isConnected||!panel.classList.contains('open'))cleanup()});
    observer.observe(panel,{childList:true,attributes:true,attributeFilter:['class']});
    const visible=()=>{if(!document.hidden)update()};
    timer=setInterval(visible,300000);
    window.addEventListener('offline',update);window.addEventListener('online',update);
    document.addEventListener('visibilitychange',visible);
    cleanup=()=>{observer.disconnect();clearInterval(timer);request?.abort();window.removeEventListener('offline',update);window.removeEventListener('online',update);document.removeEventListener('visibilitychange',visible)};
    update();
  }
  hooks.conditions=open;
  if(new URLSearchParams(location.search).has('conditions'))setTimeout(open,850);
}
