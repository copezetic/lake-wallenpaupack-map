// Shared explicit offline download and cache status.
export function installOffline({openSheet, panel, esc}) {
  const query=new URLSearchParams(location.search);
  if ('serviceWorker' in navigator && !query.has('tour')) navigator.serviceWorker.register('./sw.js').catch(()=>{});
  let offlineState={text:'Not downloaded yet.',done:0,total:0}, downloading=false;
  let connection=document.getElementById('connection');
  if(!connection){
    connection=document.createElement('div');
    connection.id='connection';
    connection.setAttribute('role','status');
    connection.style.cssText='position:fixed;bottom:6px;left:5%;max-width:90%;z-index:9;background:var(--card);color:var(--ink);padding:5px 10px;border-radius:10px;font-size:13px;pointer-events:none';
    document.body.appendChild(connection);
  }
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
  if(query.has('offline')) offlineSheet();
  return offlineSheet;
}
