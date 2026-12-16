// A shared link picked up the first word of a caption. Only ever redirect
// to this fixed local page, preserving attribution and the intended section.
if(/^\/guide\/this-weekend\.htmlWhat(?:%20.*)?\/?$/i.test(location.pathname)){
  location.replace('/guide/this-weekend.html'+location.search+location.hash);
}else{
  document.addEventListener('DOMContentLoaded',async()=>{
    const terms=location.pathname.split('/').filter(Boolean).pop()?.toLowerCase().replace(/\.html.*$/,'').split(/[^a-z0-9]+/).filter(t=>t.length>2);
    if(!terms?.length)return;
    try{
      const rows=await (await fetch('/search.json')).json();
      const hits=rows.filter(r=>/^\/(place|guide|event|town)\//.test(r[2])).map(([title,kind,path])=>({
        title,kind,path,score:terms.filter(t=>title.toLowerCase().includes(t)).length
      })).filter(r=>r.score).sort((a,b)=>b.score-a.score).slice(0,4);
      if(!hits.length)return;
      const title=document.createElement('h2'),list=document.createElement('ul');
      title.textContent='Looking for one of these?';list.className='l';
      for(const hit of hits){
        const li=document.createElement('li'),a=document.createElement('a');
        a.href=hit.path;a.textContent=hit.title+' · '+hit.kind;
        li.append(a);list.append(li);
      }
      document.getElementById('matches').append(title,list);
    }catch{} // The static guide links still work offline.
  });
}
