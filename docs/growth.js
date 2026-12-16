// Only coarse sources and fixed action names go to analytics. No URLs, email, typed text or stable visitor ID.
(() => {
  const params = new URLSearchParams(location.search);
  const allowed = new Set(['facebook','instagram','google','email','rental','agent','business','qr','direct','other']);
  let source = (params.get('utm_source') || params.get('src') || '').toLowerCase();
  if (!source && params.has('ag')) source='agent';
  if (!source && (params.has('host')||params.has('stay'))) source='rental';
  let host = '';
  try { host = new URL(document.referrer).hostname; } catch {}
  const same = host === location.hostname;
  if (!allowed.has(source)) source = /(^|\.)(facebook\.com|fb\.com)$/.test(host)?'facebook':
    /(^|\.)instagram\.com$/.test(host)?'instagram':/(^|\.)google\.com$/.test(host)?'google':host && !same?'other':'';
  let skip = navigator.webdriver || !/^(www\.)?wallymap\.com$/.test(location.hostname) || window.top !== window || params.has('embed');
  let entry = !!source;
  try {
    if (params.has('notrack')) localStorage.setItem('wm_me','1');
    if (params.has('track')) localStorage.removeItem('wm_me');
    skip ||= localStorage.getItem('wm_me')==='1';
    const prev = JSON.parse(sessionStorage.getItem('wm-source') || 'null');
    if (prev && (!source || source===prev.source) && allowed.has(prev.source) && Date.now()-prev.ts<1800000) {
      source=prev.source;
      entry=false;
    }
    else entry=true;
    if (window.top===window) sessionStorage.setItem('wm-source', JSON.stringify({source:source||'direct',ts:Date.now()}));
  } catch { entry=!same; }
  source ||= 'direct';
  const api='https://wallymap-activity.dewitt-bf3.workers.dev';
  const send = action => {
    if (skip) return;
    const body=JSON.stringify({source, action});
    try { if (!navigator.sendBeacon(api+'/growth',body)) fetch(api+'/growth',{method:'POST',body,keepalive:true}).catch(()=>{}); } catch {}
  };
  const path=location.pathname;
  if(entry) send('entry');
  if(path==='/' || path==='/index.html') send('map');
  if(path.includes('/this-weekend.html')) send('weekend');
  if(path.startsWith('/place/')) send('place_page');
  if(path.startsWith('/advertise')) send('advertise');
  document.addEventListener('wm-place',()=>send('place'));
  document.addEventListener('wm-outing',()=>send('event_open'));
  document.addEventListener('click', e=>{
    const a=e.target.closest('a[href]');
    if(!a || !e.isTrusted) return;
    if(a.origin===location.origin) {
      if(new URL(a.href).searchParams.has('outing')) send('event_map');
    } else if(a.protocol==='tel:') send('phone');
    else if(a.protocol==='mailto:') send(path.startsWith('/advertise')?'ad_contact':'email_click');
    else if(/^https?:$/.test(a.protocol) && !a.closest('.pc,footer,.fine')) send('outbound');
  },true);
  const dates=[...document.querySelectorAll('#wk nav a[href^="#"]')];
  function highlight() {
    const chosen=dates.find(a=>a.hash===location.hash)||dates[0];
    for(const a of dates) if(a===chosen) a.setAttribute('aria-current','date'); else a.removeAttribute('aria-current');
  }
  if(dates.length){ highlight(); addEventListener('hashchange',highlight); }
  const form=document.querySelector('#weekly form');
  if(!form) return;
  form.addEventListener('submit',async e=>{
    e.preventDefault();
    const btn=form.querySelector('button'), status=form.querySelector('[role=status]');
    if(btn.disabled) return;
    btn.disabled=true; status.textContent='Signing up…';
    try {
      const data=new URLSearchParams(new FormData(form));
      data.set('source',source);
      const response=await fetch(form.action,{method:'POST',body:data,signal:AbortSignal.timeout(15000)});
      if(response.status===429) {status.textContent='Please wait a little before trying again.';return;}
      if(response.status===400) {status.textContent='Please check your email address.';return;}
      if(!response.ok) throw Error();
      form.reset();
      status.textContent='You’re on the list. Watch for This Weekend at Wally on Thursdays.';
    } catch { status.textContent='Couldn’t save your email. Please try again when you’re online.'; }
    finally {btn.disabled=false;}
  });
})();
