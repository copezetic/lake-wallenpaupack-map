// Evaluate dates in Pike and Wayne counties even for visitors planning from another zone.
(() => {
  const format = new Intl.DateTimeFormat('sv-SE',{timeZone:'America/New_York'});
  const day = () => format.format(new Date());
  const initial=day();
  function refresh(){
    const today=day();
    for(const card of document.querySelectorAll('.fc[data-end]')){
      const past=card.dataset.end<today;
      card.dataset.past=past?'1':'';
      if(past)card.hidden=true;
    }
    if(document.querySelector('#fch')){
      for(const b of document.querySelectorAll('#fch button[data-g]')){
        const key=b.dataset.g;
        const count=[...document.querySelectorAll('.fc')].filter(c=>!c.dataset.past&&window.calendarMatches(c,key,today)).length;
        b.hidden=!count;
        b.lastChild.textContent=b.lastChild.textContent.replace(/· \d+$/,'· '+count);
        if(!count&&b.getAttribute('aria-pressed')==='true')document.querySelector('#fch button[data-g=""]').click();
      }
      document.querySelector('#fq').dispatchEvent(new Event('input'));
    }
    document.querySelectorAll('[data-event-end]').forEach(el=>el.hidden=el.dataset.eventEnd<today);
    const old=document.querySelector('#twold');
    const next=document.querySelector('#next-dates');
    if((old&&today>old.dataset.end)||(next&&today>next.dataset.until)){
      const target=next||document.querySelector('#wk');
      target.hidden=true;
      if(old)old.style.display='none';
      if(next)document.querySelector('.hero')?.setAttribute('hidden','');
      fetch('/rolling-weekends.json',{cache:'no-cache'}).then(r=>r.json()).then(weeks=>{
        const week=Object.values(weeks).filter(w=>w.end>=today)[next?1:0];
        if(!week)throw new Error('Calendar needs a refresh');
        const content=document.createElement('template');
        content.innerHTML=week.html;
        if(next){
          content.content.querySelector('h1').textContent='Next weekend';
          content.content.querySelectorAll('a[href^="/?outing="]').forEach(a=>a.remove());
        }
        target.replaceWith(content.content);
        document.title=(next?'Next':'This')+' weekend at Lake Wallenpaupack, '+week.dates+' | WallyMap';
      }).catch(()=>location.replace('/guide/events.html'));
    }
  }
  window.calendarMatches=(c,key,today=initial)=>{
    if(!key)return true;
    const {start,end}=c.dataset;
    if(key==='on-now')return !!start&&start<=today&&end>=today&&(!c.dataset.dates||c.dataset.dates.split(',').includes(today));
    if(key==='music')return c.dataset.music==='1';
    if(key.startsWith('m20')&&start)return start.slice(0,7)<=key.slice(1)&&end.slice(0,7)>=key.slice(1);
    return c.dataset.g===key;
  };
  function rollover(){if(day()!==initial)location.reload()}
  document.addEventListener('DOMContentLoaded',refresh);
  document.addEventListener('visibilitychange',rollover);
  window.addEventListener('pageshow',rollover);
  // Local midnight is always at a whole UTC hour, including across DST.
  const boundary=()=>{rollover();setTimeout(boundary,3600000-Date.now()%3600000+100)};
  boundary();
})();
