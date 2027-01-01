// Use a region's verified place categories. A launch is not necessarily public.
const themes=[
  ['history','History & museums',p=>/historic|museum|monument|heritage center/i.test(p.kind)],
  ['antiques','Antiques & vintage',p=>p.cat==='shops' && /antique|vintage|consignment/i.test(p.kind+' '+p.name)],
  ['art','Galleries & studios',p=>/art gallery|artist studio|arts center|craft gallery/i.test(p.kind)],
  ['tasting','Breweries & wineries',p=>/brewery|winery|vineyard|distillery|brewpub/i.test(p.kind)],
  ['launches','Boat launches & marinas',p=>p.cat==='water' && /launch|boat ramp|marina/i.test(p.kind)],
  ['fishing','Fishing shops & tackle',p=>/fishing shop|fishing store|tackle|fly shop/i.test(p.kind+' '+p.name)]
];
export function collections(pois){
  return themes.map(([id,name,match])=>({id,name,places:pois.filter(match)})).filter(g=>g.places.length);
}

export function installCollections({D,openSheet,openPlace,esc,panel,hooks,pinEls,add,save,reset}){
  const groups=collections(D.pois);
  if(!groups.length)return;
  const q=new URLSearchParams(location.search);
  function sheet(group){
    const list=group.places;
    reset();
    openSheet('Local collections',group.name,
      '<button class="btn" data-all>All collections</button>'+
      (group.id==='launches'?'<p>Check access, fees and hours with the operator before visiting.</p>':'')+
      '<div class="plist">'+list.map((p,i)=>`<button data-entry="${i}">${esc(p.name)}<small>${esc(p.kind)}</small></button>`).join('')+'</div>');
    for(const p of list)pinEls.get(p.id)?.classList.add('sel');
    hooks.frame(list);
    panel.querySelector('[data-all]').onclick=all;
    panel.querySelectorAll('[data-entry]').forEach(b=>b.onclick=()=>{
      const p=list[+b.dataset.entry];
      const offset=panel.scrollTop;
      openPlace(p);
      const back=document.createElement('button');
      back.className='btn'; back.textContent='← '+group.name;
      back.onclick=()=>{sheet(group);panel.scrollTop=offset};
      panel.querySelector('h2')?.after(back);
    });
  }
  function all(){
    openSheet('Things to do','Local collections','<div class="plist">'+groups.map((g,i)=>
      `<button data-group="${i}">${esc(g.name)}<small>${g.places.length} ${g.places.length===1?'place':'places'}</small></button>`).join('')+'</div>');
    panel.querySelectorAll('[data-group]').forEach(b=>b.onclick=()=>sheet(groups[+b.dataset.group]));
  }
  add('Local collections',all);
  if(q.has('collection')) {
    const g=groups.find(x=>x.id===q.get('collection'));
    if(g)sheet(g);else all();
  }
}
