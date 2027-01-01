// The visitor data feed contains only approved, in-date placements.
let offers=[];
export function installOffers(items){
 offers=items.filter(x=>x.kind==='sponsor').map(x=>x.value);
}
export function showOffer(panel,slot,target=''){
 if(!offers.length)return;
 const day=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/New_York'}).format(new Date());
 const ad=offers.find(v=>v.slot===slot&&v.target===target&&v.end>=day);
 if(!ad||!/^https:\/\//i.test(ad.link))return;
 const title=panel.querySelector('h2');if(!title)return;
 const box=document.createElement('aside');
 box.style.cssText='border:1px solid #a0ac9b77;background:#79957412;padding:12px 14px;border-radius:12px;margin:12px 0;line-height:1.45;overflow-wrap:anywhere';
 const tag=document.createElement('div'),copy=document.createElement('div'),a=document.createElement('a');
 tag.style.cssText='font-size:11px;font-weight:700;letter-spacing:1px';
 tag.textContent='SPONSORED · '+ad.advertiser;
 copy.textContent=ad.message;copy.style.margin='5px 0';
 a.textContent='Visit website ↗';a.href=ad.link;a.target='_blank';a.rel='sponsored noopener noreferrer';
 box.append(tag,copy,a);title.after(box);
 const emit=kind=>document.dispatchEvent(new CustomEvent('ew-offer',{detail:{id:ad.id,kind}}));
 let viewed=false,timer;
 const count=()=>{if(!viewed&&box.isConnected&&!document.hidden){viewed=true;emit('view')}};
 a.addEventListener('click',e=>{if(e.isTrusted){count();emit('click')}});
 if(!window.IntersectionObserver)return;
 const io=new IntersectionObserver(([entry])=>{
  clearTimeout(timer);
  if(!viewed&&entry.intersectionRatio>=0.5)timer=setTimeout(count,1000);
 },{threshold:[0.5]});
 io.observe(box);
 const mo=new MutationObserver(()=>{if(!box.isConnected){clearTimeout(timer);io.disconnect();mo.disconnect()}});
 mo.observe(panel,{childList:true});
}
