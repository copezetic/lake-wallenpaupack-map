// Search the server-rendered directory. Keep sponsored placements outside the results.
const form=document.querySelector('.office-filter');
if(form){
  const normal=s=>s.toLowerCase().replace(/[^a-z0-9]/g,'');
  const lists=[...document.querySelectorAll('.agl')].map(list=>({
    list,heading:list.previousElementSibling,
    rows:[...list.children].map(row=>({row,text:normal(row.textContent)}))
  }));
  const count=document.querySelector('.agent-count');
  function filter(){
    const query=normal(form.elements.who.value),type=form.elements.roleType.value;
    let total=0;
    for(const {list,heading,rows} of lists){
      let visible=0;
      for(const {row,text} of rows){
        row.hidden=!!((type&&list.dataset.type!==type)||!text.includes(query));
        if(!row.hidden)visible++;
      }
      list.hidden=heading.hidden=visible===0;
      heading.querySelector('span').textContent=visible;
      total+=visible;
    }
    count.textContent=total?total+(total===1?' result':' results'):'No matches. Try a town, brokerage or last name.';
  }
  form.hidden=false;
  form.oninput=filter;
  form.onreset=()=>requestAnimationFrame(filter);
  form.onsubmit=e=>e.preventDefault();
  filter();
}

// Read the same prices as the accessible tables. Never fetch a second data set.
const chart=document.querySelector('.estate-graph');
if(chart){
  const control=chart.querySelector('input'),year=chart.querySelector('strong');
  const values=[...chart.querySelectorAll('b')],cursor=chart.querySelector('line');
  const svg=chart.querySelector('svg'),points=svg.querySelector('polyline').points;
  const tables=[...document.querySelectorAll('.estate-trends table')];
  const showYear=()=>{
    const i=control.valueAsNumber-Number(control.min);
    year.textContent=control.value;
    const summary=[control.value];
    values.forEach((b,k)=>{
      b.textContent=tables[k].rows[i+1].cells[1].textContent;
      summary.push(b.parentNode.firstChild.textContent+' '+b.textContent);
    });
    control.setAttribute('aria-valuetext',summary.join(', '));
    for(const a of ['x1','x2'])cursor.setAttribute(a,points.getItem(i).x);
  };
  control.oninput=showYear;
  svg.onclick=e=>{
    const x=svg.viewBox.baseVal.x+(e.clientX-svg.getBoundingClientRect().left)*svg.viewBox.baseVal.width/svg.getBoundingClientRect().width;
    control.value=Number(control.min)+Math.round((x-points.getItem(0).x)/(points.getItem(1).x-points.getItem(0).x));
    showYear();
  };
  control.parentNode.hidden=false;
  showYear();
}
