const speeds={Walk:3,Hike:2,Bike:10,Paddle:3,Motorboat:15};
export function stats(points,height,mph){
  let distance=0,up=0,down=0;
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],len=Math.hypot(b.x-a.x,b.z-a.z);
    const n=Math.max(1,Math.ceil(len/30));
    distance+=len;
    let prev=height(a.x,a.z);
    for(let j=1;j<=n;j++){
      const h=height(a.x+(b.x-a.x)*j/n,a.z+(b.z-a.z)*j/n);
      if(h>prev)up+=h-prev;else down+=prev-h;
      prev=h;
    }
  }
  return {distance,up,down,minutes:distance/1609.344/mph*60};
}
export function encodeRoute(pts,mode,speed,slug){
  return [slug,mode,speed,...pts.map(p=>Math.round(p.x)+','+Math.round(p.z))].join('~');
}
export function decodeRoute(raw,M,slug){
  if(typeof raw!=='string'||raw.length>2200)return;
  const [region,mode,s,...pairs]=raw.split('~');
  if(region!==slug||!Object.hasOwn(speeds,mode)||!(+s>=0.5&&+s<=60)||pairs.length<2||pairs.length>100)return;
  const pts=[];
  for(const pair of pairs){
    if(!/^-?\d+,-?\d+$/.test(pair))return;
    const [x,z]=pair.split(',').map(Number);
    if(x<M.xmin||x>M.xmax||z<M.zmin||z>M.zmax)return;
    pts.push({x,z});
  }
  return {pts,mode,speed:+s};
}
export function installMeasure({THREE,scene,terrain,camera,canvas,height,Y,panel,openSheet,closePanel,esc,say,share,M,slug,hooks}){
  let pts=[],mode='Walk',speed=3,down,active=false;
  const key='ew-measure-v1-'+slug, ray=new THREE.Raycaster(), group=new THREE.Group();
  scene.add(group);
  const style=document.createElement('style');
  style.textContent=`body.ew-measure canvas{cursor:crosshair}body.ew-measure .lb,body.ew-measure .pin{pointer-events:none!important}
  #ewMeasure select,#ewMeasure input{font:inherit;padding:6px;color:#163730!important;color-scheme:light;border-radius:7px;border:1px solid #97a6a5;background:#fff}
  #ewMeasure .acts{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0}
  #ewResult{font-size:17px;line-height:1.5;margin:8px 0}#ewResult strong{font-size:24px}
  @media(max-width:720px){body.ew-measure #panel{max-height:46dvh}}`;
  document.head.append(style);
  function clear(){
    for(const o of [...group.children]){group.remove(o);o.geometry.dispose();o.material.dispose()}
  }
  function end(){
    active=false;down=null;clear();document.body.classList.remove('ew-measure');
  }
  new MutationObserver(()=>{if(active&&(!panel.classList.contains('open')||!panel.querySelector('#ewMeasure')))end()})
    .observe(panel,{childList:true,attributes:true,attributeFilter:['class']});
  function update(){
    clear();
    const vertices=pts.map(p=>new THREE.Vector3(p.x,Y(p.x,p.z)+3,p.z));
    if(pts.length){
      const geo=()=>new THREE.BufferGeometry().setFromPoints(vertices);
      for(const [size,color] of [[13,0xffffff],[9,0xb23520]]){
        const dots=new THREE.Points(geo(),new THREE.PointsMaterial({size,color,sizeAttenuation:false,depthTest:false,transparent:true}));
        dots.renderOrder=1000-size;group.add(dots);
      }
      const line=new THREE.Line(geo(),new THREE.LineBasicMaterial({color:0xbc351d,depthTest:false,transparent:true}));
      line.renderOrder=980;group.add(line);
    }
    const result=panel.querySelector('#ewResult');
    const {distance:d,up,down:loss,minutes}=stats(pts,height,speed);
    const ft=m=>Math.round(m*3.28084).toLocaleString('en-US')+' ft';
    result.innerHTML=pts.length<2?(pts.length?'Tap the next point.':'Tap the map to start. Drag to move the view.') :
      `<strong>${d<160?ft(d):(d/1609.344).toFixed(2)+' mi'}</strong> · about ${Math.max(1,Math.round(minutes))} min<br>${pts.length} points${['Motorboat','Paddle'].includes(mode)?'':' · ↑ '+ft(up)+' · ↓ '+ft(loss)}`;
    for(const b of panel.querySelectorAll('[data-pair]'))b.disabled=pts.length<2||!d;
    for(const b of panel.querySelectorAll('[data-point]'))b.disabled=!pts.length;
  }
  function saved(){
    try{return JSON.parse(localStorage.getItem(key)||'[]').filter(o=>typeof o.name==='string'&&decodeRoute(o.route,M,slug))}catch{return []}
  }
  function store(rows){try{localStorage.setItem(key,JSON.stringify(rows));return true}catch{say('Storage unavailable. Share the route instead.');return false}}
  function start(route,selected){
    if(route){pts=route.pts;mode=route.mode;speed=route.speed;hooks.frame(pts)}
    else{pts=[];mode=Object.hasOwn(speeds,selected)?selected:'Walk';speed=speeds[mode]}
    active=true;document.body.classList.add('ew-measure');
    const rows=saved();
    openSheet('Map tools','Measure a trip',`<div id="ewMeasure">
      <div class="acts"><select aria-label="Activity">${Object.keys(speeds).map(k=>`<option ${k===mode?'selected':''}>${k}</option>`).join('')}</select>
      <label><input style="width:70px" aria-label="Speed" type="number" min=".5" max="60" step=".5" value="${speed}"> mph</label></div>
      <div id="ewResult" aria-live="polite"></div>
      <div class="acts"><button class="btn" data-point id="ewUndo">Undo</button><button class="btn" data-point id="ewClear">Clear</button>
      <button class="btn pri" data-pair id="ewSave">Save</button><button class="btn" data-pair id="ewShare">Share</button><button class="btn" id="ewDone">Done</button></div>
      <p class="fine">Straight segments between taps. Time assumes a steady speed. Terrain estimates can miss steep sections. No checks for land, hazards, access or speed limits. For planning only.</p>
      <div id="ewSaved"></div></div>`);
    const get=id=>panel.querySelector('#ew'+id);
    const input=get('Measure').querySelector('input'),select=get('Measure').querySelector('select');
    select.onchange=()=>{mode=select.value;input.value=speed=speeds[mode];update()};
    input.oninput=()=>{if(+input.value>=.5&&+input.value<=60){speed=+input.value;update()}};
    input.onchange=()=>input.value=speed;
    get('Undo').onclick=()=>{pts.pop();update()};
    get('Clear').onclick=()=>{pts=[];update()};
    get('Done').onclick=()=>{end();closePanel()};
    const pack=()=>encodeRoute(pts,mode,speed,slug);
    get('Share').onclick=()=>share('Measured '+mode.toLowerCase()+' route','?measure='+encodeURIComponent(pack()));
    function list(){
      get('Saved').innerHTML=rows.length?'<div class="sec">Saved on this device</div>'+rows.map((o,i)=>`<div class="acts"><button class="btn" data-load="${i}">${esc(o.name)}</button><button class="btn" data-del="${i}" aria-label="Remove ${esc(o.name)}">Remove</button></div>`).join(''):'';
      get('Saved').querySelectorAll('[data-load]').forEach(b=>b.onclick=()=>start(decodeRoute(rows[b.dataset.load].route,M,slug)));
      get('Saved').querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>{const next=rows.filter((_,i)=>i!==+b.dataset.del);if(store(next)){rows.splice(+b.dataset.del,1);list()}});
    }
    get('Save').onclick=()=>{
      if(rows.some(o=>o.route===pack()))return say('Already saved.');
      const o={name:mode+' · '+get('Result').querySelector('strong').textContent+' · '+new Date().toLocaleDateString(),route:pack()};
      if(store([o,...rows])){rows.unshift(o);list();say('Route saved on this device.')}
    };
    list();update();
  }
  canvas.addEventListener('pointerdown',e=>{down=active&&e.isPrimary&&e.button===0?e:null});
  canvas.addEventListener('pointercancel',()=>down=null);
  canvas.addEventListener('pointerup',e=>{
    const a=down;down=null;
    if(!active||!panel.querySelector('#ewMeasure')||!a||a.pointerId!==e.pointerId||Math.hypot(e.clientX-a.clientX,e.clientY-a.clientY)>6)return;
    if(pts.length>=100)return say('Maximum 100 points.');
    const r=canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2),camera);
    const hit=ray.intersectObject(terrain,true)[0];if(!hit)return;
    const x=Math.round(hit.point.x),z=Math.round(hit.point.z);
    if(x<M.xmin||x>M.xmax||z<M.zmin||z>M.zmax)return say('Choose a point inside the map.');
    if(pts.at(-1)?.x!==x||pts.at(-1)?.z!==z)pts.push({x,z});
    update();
  });
  canvas.addEventListener('click',e=>{if(active)e.stopImmediatePropagation()},true);
  return start;
}
