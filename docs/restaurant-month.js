(() => {
  if(new Intl.DateTimeFormat('sv-SE',{timeZone:'America/New_York'}).format(new Date())>'2027-01-31')
    document.querySelector('.rmhero small').textContent='January 2027 archive · These offers have ended';
  const map=document.querySelector('#rmmap'), roads=map.querySelector('svg');
  const lines=document.querySelector('#rmleaders'), info=document.querySelector('#rmselected');
  const tabs=[...document.querySelectorAll('#meals nav button')];
  const items=[...document.querySelectorAll('.meal')].map((card,i)=>{
    const pin=document.createElement('button'), name=card.querySelector('h2').textContent;
    pin.type='button'; pin.textContent=i+1; pin.dataset.town=card.dataset.town;
    pin.title=name; pin.setAttribute('aria-label',(i+1)+' '+name); pin.setAttribute('aria-controls',card.id);
    map.append(pin);
    return {card,pin,name,x:+card.dataset.x,y:+card.dataset.y};
  });
  function select(item){
    for(const it of items){
      it.pin.setAttribute('aria-pressed',item===it);
      it.card.classList.toggle('selected',item===it);
    }
    const link=document.createElement('a'), details=document.createElement('span');
    link.href='#'+item.card.id;
    link.textContent=item.pin.textContent+'. '+item.name+' ↗';
    details.textContent=item.card.querySelector('strong').textContent+' · '+item.card.querySelector('.rmaddr').textContent;
    info.replaceChildren(link,details);
  }
  for(const it of items){
    it.pin.onclick=()=>{select(it);it.card.scrollIntoView({block:'nearest'})};
    it.card.querySelector('button').onclick=()=>{select(it);map.scrollIntoView({block:'center'});it.pin.focus({preventScroll:true})};
  }
  function draw(){
    const active=items.filter(it=>!it.card.hidden);
    const w=map.clientWidth,h=map.clientHeight;
    const xs=active.map(it=>it.x), ys=active.map(it=>it.y);
    const cx=(Math.min(...xs)+Math.max(...xs))/2, cy=(Math.min(...ys)+Math.max(...ys))/2;
    const scale=Math.max(1,(Math.max(...xs)-Math.min(...xs))/(w-104),(Math.max(...ys)-Math.min(...ys))/(h-128));
    roads.setAttribute('viewBox',[cx-w*scale/2,cy-h*scale/2,w*scale,h*scale].join(' '));
    // Keep each actual address dot in place and fan out nearby labels.
    const used=[];lines.replaceChildren();
    for(const it of active){
      const x=w/2+(it.x-cx)/scale,y=h/2+(it.y-cy)/scale;
      let a=x,b=y;
      for(let j=0;j<3500;j++){
        const angle=j*2.4,r=6*Math.sqrt(j);
        a=x+r*Math.cos(angle); b=y+r*Math.sin(angle);
        if(a>20&&a<w-20&&b>20&&b<h-20&&used.every(([u,v])=>Math.hypot(u-a,v-b)>34))break;
      }
      used.push([a,b]);it.pin.style.left=a+'px';it.pin.style.top=b+'px';
      for(const [tag,attr] of [['line',{x1:x,y1:y,x2:a,y2:b,stroke:'#174439'}],['circle',{cx:x,cy:y,r:3,fill:'#174439'}]]){
        const el=document.createElementNS('http://www.w3.org/2000/svg',tag);
        for(const key in attr)el.setAttribute(key,attr[key]);lines.append(el);
      }
    }
  }
  function filter(tab){
    for(const t of tabs)t.setAttribute('aria-pressed',t===tab);
    for(const {pin,card} of items)pin.hidden=card.hidden=!!tab.dataset.town&&tab.dataset.town!==card.dataset.town;
    draw();select(items.find(it=>!it.card.hidden));
  }
  for(const tab of tabs)tab.onclick=()=>filter(tab);
  filter(tabs[0]);new ResizeObserver(draw).observe(map);
})();
