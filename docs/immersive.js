/* Lake Wallenpaupack map — being in it: rides (boat, road, train), sound, moving water and cloud shadows, lights at night,
   the time and season dial, the dam and a few landmark buildings.
   Routes come from rides.json (built by data/build_rides.py from the map's own data and OpenStreetMap). Sounds are made in the
   browser; nothing is recorded or downloaded. © 2026 DeWitt Hutchins. All rights reserved. */
export async function initImmersive(c){
  const {THREE, scene, camera, controls, canvas, D, M, Y, terrain, tiles, flyTo, panel, openSheet, esc, chips, say, sky, setSeason} = c;
  const Q = new URLSearchParams(location.search), TOUR = Q.has('tour');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const toXZ = (lat, lon) => [(lon - M.lon0) * M.kx, -(lat - M.lat0) * M.kz];
  const RD = await fetch('rides.json', {cache: 'no-cache'}).then(r => r.ok ? r.json() : {}).catch(() => ({}));
  const store = {get: k => { try { return localStorage.getItem(k); } catch(e){ return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch(e){} }};
  const css = document.createElement('style');
  css.textContent = `body.riding header .tools,body.riding #chips,body.riding #zoom,body.riding #locate,body.riding #compass,body.riding #hint,body.riding #credit .long,body.riding #panel,body.riding #vgTab{display:none!important}
body.riding #labels .pin.minor,body.riding #labels .lb.town.com{display:none}
#rideBar{position:fixed;left:50%;bottom:max(18px,env(safe-area-inset-bottom));transform:translateX(-50%);z-index:9;display:none;align-items:center;gap:8px;flex-wrap:wrap;justify-content:center;width:min(680px,calc(100vw - 24px));box-sizing:border-box;
  background:var(--card);border:1px solid rgba(141,154,151,.45);border-radius:22px;padding:10px 14px;box-shadow:0 8px 28px rgba(0,0,0,.16)}
body.riding #rideBar{display:flex}
#rideBar b{font:600 18px var(--serif);margin:0 6px 0 2px}#rideBar small{font:700 10.5px var(--sc);letter-spacing:.13em;color:var(--ink-soft);min-width:74px}
#rideBar button{font:700 11px var(--sc);letter-spacing:.13em;color:var(--ink);background:none;border:1px solid var(--ink);padding:9px 12px;border-radius:16px;min-height:40px;cursor:pointer}
#rideBar button[aria-pressed="true"],#rideBar button.pri{background:var(--ink);color:var(--card)}
#panel .rides button{display:block;width:100%;text-align:left;font:600 19px var(--serif);background:none;border:0;border-bottom:1px solid rgba(141,154,151,.55);padding:16px 12px;border-radius:12px;cursor:pointer;color:var(--ink)}
#panel .rides button:hover,#panel .rides button:focus-visible{background:rgba(141,154,151,.14)}
#panel .rides button small{display:block;font:500 14.5px var(--serif);color:var(--ink-soft)}
#panel .seg{display:flex;gap:6px;flex-wrap:wrap;margin:4px 0 10px}#panel .seg button{font:700 11.5px var(--sc);letter-spacing:.13em;padding:7px 11px 6px;border:1px solid var(--ink);background:none;color:var(--ink);cursor:pointer}
#panel .seg button[aria-pressed="true"]{background:var(--ink);color:var(--card)}`;
  document.head.appendChild(css);
  const rideStyle=document.createElement('link');rideStyle.rel='stylesheet';rideStyle.href=new URL('./ride-view.css?v=2',import.meta.url).href;
  const addChip = (label, fn) => { const b = document.createElement('button'); b.className = 'chip sky'; b.textContent = label; b.onclick = fn; chips.insertBefore(b, chips.querySelector('.chip:not(.sky)')); return b; };
  const mat = new Map(), M3 = col => mat.get(col) || mat.set(col, new THREE.MeshBasicMaterial({color: col})).get(col);
  const bx = (w, h, d, col, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), M3(col)); m.position.set(x, y, z); return m; };

  /* ---------- routes ---------- */
  const route = (ll, n, id, kind) => { const p = ll.map(q => toXZ(q[0], q[1])), cum = [0]; for (let i = 1; i < p.length; i++) cum.push(cum[i-1] + Math.hypot(p[i][0] - p[i-1][0], p[i][1] - p[i-1][1]));
    let k = 1; const L = cum[cum.length - 1];
    const at = s => { s = Math.max(0, Math.min(L, s)); while (k>1 && cum[k-1] > s) k--; while (k < p.length - 1 && cum[k] < s) k++; const f = (s - cum[k-1]) / (cum[k] - cum[k-1] || 1); return [p[k-1][0] + (p[k][0] - p[k-1][0]) * f, p[k-1][1] + (p[k][1] - p[k-1][1]) * f]; };
    return {id, n, kind, L, at}; };
  const ROUTES = [], findRoute = id => ROUTES.find(r => r.id === id) || SPOTS.find(r => r.id === id);
  for(const w of RD.waters || []){
    const canoe=w.mode==='Canoe';
    ROUTES.push({...route(w.p,w.n,w.id,'boat'),regional:true,canoe,water:w,
      sub:canoe?'Canoe paddle':'Boat cruise',speed:canoe?2.4:8});
  }
  if(RD.trail) ROUTES.push({...route(RD.trail.p,RD.trail.n,'trail','bike'),regional:true,trail:true,sub:'Cycle the former railway',speed:5.8});
  if (RD.boat) ROUTES.push({...route(RD.boat.p, RD.boat.n, 'boat', 'boat'), sub: 'From the dam to Ledgedale', speed: 60});
  for (const d of RD.drives || []) ROUTES.push({...route(d.p, d.n, d.id, 'car'), regional:d.regional, sub: d.sub || (d.id === '507' ? 'Drive or bike to Greentown' : 'Drive or bike by the river'), speed: 55});
  let railFull = null;
  if (RD.rail){ const full = route(RD.rail.p, RD.rail.n, 'train', 'train'), depot = D.pois.find(p => p.id === 'ov-3549c7a4-e87') || D.towns.find(t => t.n === 'Hawley');
    railFull = full; D.railLine = RD.rail.p.map(q => toXZ(q[0],q[1])); c.refreshRailTiles?.();
    let sh = full.L; if (depot){ let bd = 1e9; for (let q = 0; q <= full.L; q += 20){ const [x, z] = full.at(q), d = Math.hypot(x - depot.x, z - depot.z); if (d < bd){ bd = d; sh = q; } } }
    const part = (a, b) => ({railOffset: a, L: b - a, at: q => full.at(a + Math.max(0, Math.min(b - a, q)))});                // the track is one line from Honesdale east past Hawley; the train and the rail bikes each use their own stretch
    if(RD.rail.regional)ROUTES.push({...part(0,full.L),id:'train',n:RD.rail.n,regional:true,kind:'train',sub:'Virtual freight train · no passenger service',speed:12.5});
    else ROUTES.push({...part(0, sh), id: 'train', n: 'The Stourbridge Line', kind: 'train', sub: 'Train from Honesdale to Hawley', speed: 42});
    const out = Math.min(full.L - sh, 8047); if (!RD.rail.regional && out > 1500) ROUTES.push({...part(sh, sh + out), id: 'railbike', n: 'Lackawaxen rail bike', kind: 'bike', sub: 'Pedal east from Hawley depot', speed: 15}); }
  const miles = m => (m / 1609.34).toFixed(1) + ' mi';
  /* fishing: the boat sits at a spot on the lake's centreline and you cast from it. A game, with the lake's real species. */
  const boatR = ROUTES.find(r => r.id === 'boat');
  const SPOTS = RD.boat && boatR ? [['fish-dam', 'Near the dam', .06], ['fish-mid', 'The middle of the lake', .46], ['fish-up', 'The upper lake, toward Ledgedale', .86]].map(([id, n, f]) => ({...boatR, id, n: 'Fishing · ' + n, spot: n, fixed: boatR.L * f})) : [];
  const FISH = [['Yellow perch', 6, 12, 22, '#c9a43a'], ['Bluegill', 5, 9, 20, '#5c7a8a'], ['Smallmouth bass', 10, 18, 16, '#7a6a3a'], ['Largemouth bass', 11, 19, 10, '#5a6b3a'], ['Rock bass', 6, 10, 8, '#6b5a3a'], ['Chain pickerel', 14, 24, 7, '#6f8a4a'],
    ['Black crappie', 8, 13, 6, '#8d8a84'], ['Walleye', 14, 24, 5, '#a08a4a'], ['Channel catfish', 14, 26, 3, '#5a5a66'], ['Striped bass', 20, 36, 2, '#9aa3ad'], ['Brown trout', 12, 20, 1, '#a0703a'], ['Northern pike', 20, 34, 1, '#5c7a4f']];
  const species=new Map([...FISH,['Rainbow trout',10,22,1,'#bc8094'],['Lake trout',14,30,1,'#52625d'],
    ['Brown bullhead',8,15,1,'#724b32'],['Pumpkinseed',5,9,1,'#db9336']].map(f=>[f[0],f]));
  for(const r of ROUTES.filter(r=>r.water)){
    const catchList=r.water.fish.map(n=>species.get(n)).filter(Boolean);
    if(!catchList.length)continue;
    for(const [fraction,label] of r.water.spots){
      const spot=r.n+(label?' · '+label:'');
      SPOTS.push({...r,id:'fish-'+r.id+(label?'-'+label:''),n:'Fishing · '+spot,spot,catchList,fixed:r.L*fraction});
    }
  }
  const pickFish = () => {
    const local=ride.r.catchList;
    if(local)return local[Math.floor(Math.random()*local.length)];
    let t = Math.random() * FISH.reduce((a, f) => a + f[3], 0); for (const f of FISH){ t -= f[3]; if (t <= 0) return f; } return FISH[0]; };

  /* ---------- the things you ride ---------- */
  // Low-poly silhouettes with baked face shading: one opaque draw per vehicle.
  // Parts are merged once on first use; no lights, textures or per-frame geometry.
  const vehicleMaterial = new THREE.MeshBasicMaterial({vertexColors: true});
  function finishModel(parts){
    const positions = [], colors = [], light = new THREE.Vector3(-.4, 1, .6).normalize();
    for (const part of parts){
      part.updateMatrix(); const source = part.geometry;
      const geo = source.index ? source.toNonIndexed() : source.clone(); geo.applyMatrix4(part.matrix);
      const p = geo.attributes.position, n = geo.attributes.normal, color = part.material.color;
      for (let i = 0; i < p.count; i++){
        positions.push(p.getX(i), p.getY(i), p.getZ(i));
        const shade = .72 + .28 * Math.max(0, n.getX(i)*light.x + n.getY(i)*light.y + n.getZ(i)*light.z);
        colors.push(color.r*shade, color.g*shade, color.b*shade);
      }
      geo.dispose(); source.dispose();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3)); geo.computeBoundingSphere();
    const g = new THREE.Group(); g.add(new THREE.Mesh(geo, vehicleMaterial)); return g;
  }
  function profile(points, depth, col, z = 0){
    const shape = new THREE.Shape(); points.forEach(([x,y],i) => i ? shape.lineTo(x,y) : shape.moveTo(x,y)); shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, {depth, bevelEnabled:false, steps:1, curveSegments:4});
    geo.translate(0,0,z-depth/2); return new THREE.Mesh(geo,M3(col));
  }
  function wheel(x,z,r=.78){
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r,r,.42,12),M3('#22303a'));
    m.rotation.x = Math.PI/2; m.position.set(x,r,z); return m;
  }
  function boatModel(){
    // A tapered plan-view hull with a pointed bow, open cockpit and low windscreen.
    const outline = [[-4.6,-1.5],[1.6,-1.6],[4,-1.1],[6,0],[4,1.1],[1.6,1.6],[-4.6,1.5]];
    const hull = profile(outline,1.25,'#f4f1ea'); hull.rotation.x=Math.PI/2; hull.position.y=1;
    const deck = profile(outline.map(([x,z])=>[x*.98,z*.98]),.2,'#8a3b30'); deck.rotation.x=Math.PI/2; deck.position.y=1.7;
    const parts=[hull,deck,bx(4.4,.2,2.2,'#263b43',-.8,1.83),bx(1.4,.65,1.8,'#e6d8bc',-2,2),
      profile([[.7,1.8],[1.5,2.8],[2,2.8],[2.4,1.8]],2.4,'#9abcc3'),bx(1,1.2,.9,'#2f3d46',-4.8,1.1)];
    const g=finishModel(parts);
    const wakeGeo=new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute([-4.5,.12,0,-13,.12,2.3,-13,.12,-2.3],3));
    g.add(new THREE.Mesh(wakeGeo,new THREE.MeshBasicMaterial({color:'#f4f8f8',transparent:true,opacity:.32,depthWrite:false,side:THREE.DoubleSide})));
    g.scale.setScalar(1.7); return g;
  }
  function carModel(){
    const parts=[profile([[-4.3,1],[-4.3,1.7],[-3.5,2.05],[2.6,2.05],[4.3,1.6],[4.3,1]],3.5,'#8f4939'),
      profile([[-2.9,2],[-1.9,3.2],[.9,3.2],[2.3,2]],3,'#9abcc3'),bx(2.8,.18,3.1,'#8f4939',-.5,3.25),
      bx(.2,1.15,3.1,'#8f4939',-.5,2.6),bx(.14,.4,2.8,'#e9d8ab',4.32,1.5),bx(.14,.35,2.8,'#a83e2e',-4.32,1.5)];
    for (const x of [-2.7,2.7]) for(const z of [-1.8,1.8]) parts.push(wheel(x,z));
    return finishModel(parts);
  }
  function carriage(col,loco){
    const parts=[];
    if(loco){
      parts.push(profile([[-7.5,1.5],[-7.5,4.8],[5.8,4.8],[7.6,3.8],[7.6,1.5]],3.4,'#32464c'),
        profile([[-7.4,4],[-7.4,6.5],[-6.8,6.9],[-3.1,6.9],[-2.6,6.5],[-2.6,4]],3.6,'#8f4939'),
        bx(3.5,1.2,3.68,'#9abcc3',-5,5.9),bx(15,.35,3.5,'#d5b26c',0,2.2));
    } else {
      parts.push(profile([[-8.5,1.5],[-8.5,5.5],[-8,6.2],[-7.5,6.45],[7.5,6.45],[8,6.2],[8.5,5.5],[8.5,1.5]],3.4,col),bx(17,.22,3.5,'#d5b26c',0,3));
      for(const x of [-6,-3,0,3,6]) parts.push(bx(1.9,1.3,3.44,'#a3c0c3',x,4.6));
    }
    for(const x of [-5.8,-4.2,4.2,5.8]) for(const z of [-1.8,1.8]) parts.push(wheel(x,z,.8));
    return finishModel(parts);
  }
  function bikeModel(){
    const parts=[bx(6.4,.3,3.6,'#617477',0,1.1),bx(.2,1.4,3.4,'#c2622d',2.9,1.8)];
    for(const x of [-2.2,2.2]) for(const z of [-1.8,1.8]) parts.push(wheel(x,z));
    for(const [z,col] of [[.95,'#3f7f8c'],[-.95,'#e0a52c']]){
      parts.push(bx(1.2,.4,1.1,'#8a3b30',-.9,1.6,z),profile([[-1.7,1.8],[-1.5,3.25],[-.9,3.3],[-.5,2.1]],.85,col,z),bx(1.9,.35,.45,col,-.1,2,z));
      const head=new THREE.Mesh(new THREE.SphereGeometry(.43,8,6),M3('#e2c9a8'));head.position.set(-1.1,3.8,z);parts.push(head);
    }
    return finishModel(parts);
  }
  function canoeModel(){
    const shape=[[-5,0],[-3,-.85],[0,-1],[3,-.85],[5,0],[3,.85],[0,1],[-3,.85]];
    const hull=profile(shape,.85,'#bc4a2b'),inside=profile(shape.map(([x,z])=>[x*.91,z*.85]),.1,'#643d26');
    hull.rotation.x=inside.rotation.x=Math.PI/2;hull.position.y=.8;inside.position.y=.87;
    return finishModel([hull,inside,...[-2,0,2].map(x=>bx(.45,.16,1.8,'#d9b481',x,.96))]);
  }
  function trailBike(){
    const parts=[];
    for(const x of [-1.25,1.25]){
      const tire=new THREE.Mesh(new THREE.TorusGeometry(.72,.09,8,22),M3('#253236'));
      tire.position.set(x,.78,0);parts.push(tire);
    }
    const tube=(x,y,u,v,color,w=.12)=>{
      const bar=bx(Math.hypot(u-x,v-y),w,w,color,(u+x)/2,(v+y)/2,0);
      bar.rotation.z=Math.atan2(v-y,u-x);parts.push(bar);
    };
    for(const [x,y,u,v] of [[-1.25,.78,-.2,.78],[-1.25,.78,-.6,1.82],[-.2,.78,-.6,1.82],[-.2,.78,.94,1.75],[-.6,1.82,.94,1.75],[1.25,.78,.87,2.14]])tube(x,y,u,v,'#c6652c');
    parts.push(bx(.15,.13,1.2,'#22303a',.87,2.14));
    tube(-.6,1.92,.16,2.98,'#206875',.63);
    const helmet=new THREE.Mesh(new THREE.SphereGeometry(.36,12,8),M3('#edb144'));
    helmet.position.set(.34,3.43,0);parts.push(helmet);
    tube(.2,2.91,.87,2.14,'#be9276',.21);
    tube(-.6,1.92,.1,1.54,'#243744',.31);tube(.1,1.54,-.24,.77,'#243744',.23);
    return finishModel(parts);
  }
  const vehicle=r=>veh(r.trail?'trail':r.canoe?'canoe':r.kind);
  const VEH = {};
  const veh = kind => { if (!VEH[kind]){ const g = new THREE.Group(); g.visible = false;
      if (kind === 'train'){ g.userData.cars = [carriage('', true), carriage('#3f5a4a'), carriage('#3f5a4a'), carriage('#7a3b2e')]; g.userData.cars.forEach(o => g.add(o)); }
      else g.add(kind === 'trail' ? trailBike() : kind === 'canoe' ? canoeModel() : kind === 'boat' ? boatModel() : kind === 'bike' ? bikeModel() : carModel());
      scene.add(g); VEH[kind] = g; } return VEH[kind]; };
  const hd = (r, s) => { const a = r.at(s - 4), b = r.at(s + 4); return Math.atan2(-(b[1] - a[1]), b[0] - a[0]); };
  /* Visible track uses exactly the same centreline as both rail rides.
     A bounded, reusable window costs three instanced draws, not one mesh per tie. */
  const TRACK_HALF_GAUGE = 1.8, TRACK_TOP = .72;
  // Sample the rendered triangles, not the finer DEM: otherwise rails sink into
  // the coarser visible terrain. Patch meshes use the same grid diagonal.
  const groundGrids = (c.groundMeshes || terrain.children.slice(0,1)).map(mesh => {
    const p=mesh.geometry.attributes.position; let nx=1;
    while(nx<p.count && Math.abs(p.getZ(nx)-p.getZ(0))<.01)nx++;
    return {p,nx,nz:p.count/nx,x0:p.getX(0),z0:p.getZ(0),x1:p.getX(nx-1),z1:p.getZ(p.count-1)};
  });
  function groundY(x,z){
    let top=-Infinity;
    for(const g of groundGrids){
      if(x<g.x0||x>g.x1||z<g.z0||z>g.z1)continue;
      const u=(x-g.x0)/(g.x1-g.x0)*(g.nx-1),v=(z-g.z0)/(g.z1-g.z0)*(g.nz-1);
      const i=Math.min(g.nx-2,Math.floor(u)),j=Math.min(g.nz-2,Math.floor(v)),fx=u-i,fz=v-j,k=j*g.nx+i;
      const a=g.p.getY(k),b=g.p.getY(k+1),d=g.p.getY(k+g.nx),e=g.p.getY(k+g.nx+1);
      top=Math.max(top,fx+fz<=1?a+(b-a)*fx+(d-a)*fz:e+(d-e)*(1-fx)+(b-e)*(1-fz));
    }
    return Number.isFinite(top)?top:Y(x,z);
  }
  function railGround(s){
    const sample=q=>{const [x,z]=railFull.at(q),h=hd(railFull,q),dx=Math.sin(h)*2.9,dz=Math.cos(h)*2.9;
      return Math.max(groundY(x,z),groundY(x+dx,z+dz),groundY(x-dx,z-dz));};
    const q=Math.floor(s/4)*4, f=(s-q)/4;
    return sample(q)*(1-f)+sample(q+4)*f;
  }
  let track = null, trackBucket = -1;
  function showTrack(s){
    if (!railFull) return;
    if (!track){
      const make = (name, color, count) => { const m = new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1), M3(color), count);
        m.name = name; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; return m; };
      track = new THREE.Group(); track.name = 'Railroad track';
      track.add(make('Ballast', '#8b8270', 400), make('Railroad ties', '#55483a', 640), make('Steel rails', '#b9b9ae', 800)); scene.add(track);
    }
    track.visible = true;
    const bucket = Math.floor(s / 80); if (bucket === trackBucket) return; trackBucket = bucket;
    const start = Math.max(0, bucket*80 - 240), end = Math.min(railFull.L, start + 1600);
    const [bed,ties,rails] = track.children, dummy = new THREE.Object3D(); let nb=0, nt=0, nr=0;
    const put = (mesh,i,x,y,z,length,height,width,heading,pitch=0) => {
      dummy.position.set(x,y,z); dummy.rotation.set(0,heading,pitch,'YXZ'); dummy.scale.set(length,height,width); dummy.updateMatrix(); mesh.setMatrixAt(i,dummy.matrix);
    };
    for(let q=start;q<end;q+=4){
      const a=railFull.at(q), b=railFull.at(Math.min(q+4,end)), dx=b[0]-a[0], dz=b[1]-a[1], len=Math.hypot(dx,dz);
      if(len<.001)continue;
      const ya=railGround(q), yb=railGround(Math.min(q+4,end)), x=(a[0]+b[0])/2, z=(a[1]+b[1])/2, y=(ya+yb)/2;
      const heading=Math.atan2(-dz,dx), pitch=Math.atan2(yb-ya,len), length=Math.hypot(len,yb-ya)+.06;
      put(bed,nb++,x,y+.12,z,length,.24,5.8,heading,pitch);
      for(const side of [-1,1]) put(rails,nr++,x+dz/len*TRACK_HALF_GAUGE*side,y+.56,z-dx/len*TRACK_HALF_GAUGE*side,length,.32,.18,heading,pitch);
    }
    for(let q=Math.ceil(start/2.5)*2.5;q<end;q+=2.5){
      const [x,z]=railFull.at(q);put(ties,nt++,x,railGround(q)+.31,z,.48,.18,4.7,hd(railFull,q));
    }
    for(const [mesh,count] of [[bed,nb],[ties,nt],[rails,nr]]){mesh.count=count;mesh.instanceMatrix.needsUpdate=true;}
  }
  function railPose(o,r,s){
    const [x,z]=r.at(s), a=r.at(s-4), b=r.at(s+4);
    const absolute=r.railOffset+s; o.position.set(x,railGround(absolute)+TRACK_TOP,z);
    o.rotation.set(0,hd(r,s),Math.atan2(railGround(absolute+4)-railGround(absolute-4),Math.hypot(b[0]-a[0],b[1]-a[1])),'YXZ');
  }
  const setTrain = (r, s) => { const g = veh('train'); g.userData.cars.forEach((o, i) => { const q = s - i * 20; railPose(o,r,q); }); };
  const setVeh = (r, s) => { if (r.kind === 'train') return setTrain(r, s); const g = vehicle(r); if(r.kind === 'bike' && !r.trail){ railPose(g,r,s); return; } const [x, z] = r.at(s); g.position.set(x, Y(x, z) + (r.kind === 'boat' ? .6 : r.trail ? .24 : r.kind === 'bike' ? .9 : .5), z); g.rotation.y = hd(r, s); };
  /* the train keeps running on its own when nobody is riding it */
  const rail = ROUTES.find(r => r.kind === 'train'); let railS = rail ? rail.L * .3 : 0, railDir = 1;

  /* ---------- riding ---------- */
  const bar = document.createElement('div'); bar.id = 'rideBar'; document.body.appendChild(bar);
  let ride = null, last = 0;
  const viewName = (r,v)=>v==='follow'?'Follow':v==='cycle'?'Bike':({car:'Drive',boat:'Bow',bike:'Rider',train:'Cab'})[r.kind];
  function switchView(v){
    ride.scenery.change(v);vehicle(ride.r).visible = v==='follow';drawBar();
  }
  const cam = new THREE.Vector3(), look = new THREE.Vector3(), tmp = new THREE.Vector3();
  function drawBar(){ if (!ride) return; const r = ride.r;
    if (ride.fish){ const f = ride.fish;
      bar.innerHTML = `<b>${esc(r.n)}</b><small style="min-width:0">${f.n ? f.n + ' caught' : ''}</small><span style="font:500 16px var(--serif);flex-basis:100%;text-align:center">${esc(f.msg)}</span>
        <button id="fCast" class="pri">${f.st === 'bite' ? 'Reel in!' : f.st === 'wait' ? 'Waiting…' : 'Cast'}</button><button id="rdLook" aria-pressed="${!!ride.gyro}">Tilt to look</button><button id="rdEnd">End</button>`;
      bar.querySelector('#fCast').onclick = () => { if (f.st === 'idle'){ f.st = 'wait'; f.t = 3 + Math.random() * 7; f.msg = 'Line out. Watch the float.'; }
        else if (f.st === 'bite'){ const k = pickFish(), len = k[1] + Math.random() * (k[2] - k[1]); f.n++; f.st = 'land'; f.t = 1.6; f.col = k[4]; f.msg = `${k[0]}, about ${len.toFixed(1)} inches. Back it goes.`; if (!f.best || len > f.best[1]) f.best = [k[0], len]; }
        else if (f.st === 'wait'){ f.st = 'idle'; f.msg = 'Reeled in early. Cast again.'; }
        drawBar(); };
    } else {
    const views=r.kind==='car'?['seat','cycle','follow']:['seat','follow'];
    const viewButtons=views.map(v=>`<button data-view="${v}" aria-pressed="${ride.view===v}">${viewName(r,v)}</button>`).join('');
    const nav=ride.scenery?`<input type="range" aria-label="Ride position" id="rdSeek" min="0" max="${r.L}" value="${ride.s}" step="1">${viewButtons}`:`<b>${esc(r.n)}</b><small id="rdProg"></small>`;
    bar.innerHTML = nav+`<button id="rdPause" aria-pressed="${ride.paused}">${ride.paused ? 'Go' : 'Pause'}</button>` +
      [1, 2, 4].map(m => `<button data-m="${m}" aria-pressed="${ride.mult === m}">${m}×</button>`).join('') + `<button id="rdLook" aria-pressed="${!!ride.gyro}">Tilt to look</button><button id="rdEnd" class="pri">End</button>`;
    bar.querySelector('#rdPause').onclick = () => { ride.paused = !ride.paused; drawBar(); };
    bar.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>switchView(b.dataset.view));
    const seek=bar.querySelector('#rdSeek');
    if(seek)seek.oninput=()=>{ride.s=Math.min(+seek.value,r.L-.1);ride.first=true;};
    }
    bar.querySelectorAll('button[data-m]').forEach(b => b.onclick = () => { ride.mult = +b.dataset.m; drawBar(); });
    bar.querySelector('#rdEnd').onclick = () => endRide();
    bar.querySelector('#rdLook').onclick = async () => { if (ride.gyro){ ride.gyro = null; drawBar(); return; }
      try { if (typeof DeviceOrientationEvent === 'undefined') throw 0; if (DeviceOrientationEvent.requestPermission && (await DeviceOrientationEvent.requestPermission()) !== 'granted') throw 0; ride.gyro = {a0: null, b0: null}; say('Turn or tilt your phone to look around.'); }
      catch(e){ say('This device does not share its motion. Drag to look around.'); } drawBar(); };
  }
  addEventListener('deviceorientation', e => { if (!ride || !ride.gyro || e.alpha == null) return; const g = ride.gyro; if (g.a0 == null){ g.a0 = e.alpha; g.b0 = e.beta; }
    let da = e.alpha - g.a0; if (da > 180) da -= 360; if (da < -180) da += 360; ride.yaw = da * Math.PI / 180; ride.pitch = Math.max(-.5, Math.min(.6, (e.beta - g.b0) * Math.PI / 180 * .8)); });
  { let dn = null; canvas.addEventListener('pointerdown', e => { if (ride) dn = [e.clientX, e.clientY, ride.yaw, ride.pitch]; });
    addEventListener('pointermove', e => { if (!ride || !dn || ride.gyro) return; ride.yaw = dn[2] + (e.clientX - dn[0]) * .006; ride.pitch = Math.max(-.5, Math.min(.6, dn[3] + (e.clientY - dn[1]) * .004)); });
    addEventListener('pointerup', () => dn = null);
    addEventListener('pointercancel', () => dn = null);
    canvas.addEventListener('dblclick',()=>{if(ride){ride.yaw=ride.pitch=0;if(ride.gyro)ride.gyro.a0=null;}}); }
  function startRide(id, from){ const r = findRoute(id); if (!r) return; if (from == null) from = r.fixed != null ? r.fixed : r.kind === 'train' ? 90 : 0; if (ride) endRide(true);
    if (VEH.train) VEH.train.visible = false;
    c.stopFly(); panel.classList.remove('open');
    ride = {r, s: from, mult: 1, paused: false, yaw: 0, pitch: 0, fov: camera.fov, near: camera.near, far: camera.far, first: true, fish: r.fixed != null ? {st: 'idle', t: 0, n: 0, msg: 'Cast your line.', best: null} : null};
    camera.fov = 50; camera.near = 4; camera.far = 70000; camera.updateProjectionMatrix(); controls.enabled = false;
    document.body.classList.add('riding'); vehicle(r).visible = true; drawBar(); audio.sync();
    if(!ride.fish){
      if(!rideStyle.isConnected)document.head.append(rideStyle);
      const current=ride;
      current.view=Q.get('view')==='follow'?'follow':r.kind==='car'&&Q.get('view')==='bike'?'cycle':'seat';
      // Keep the normal map and the fishing game free of close-up assets.
      import('./ride-view.js?v=4').then(({makeRideView})=>{
        if(ride!==current)return;
        ride.scenery=makeRideView(c,ride,groundY,skin);
        vehicle(r).visible=ride.view==='follow';drawBar();
      }).catch(e=>console.warn('Using classic ride view',e));
    }
  }
  function endRide(quiet){ if (!ride) return; const r = ride.r, [x, z] = r.at(ride.s);
    ride.scenery?.destroy();
    camera.fov = ride.fov; camera.near = ride.near; camera.far = ride.far; camera.updateProjectionMatrix(); controls.enabled = true;
    if (ride.fish && ride.fish.n) say(`${ride.fish.n} caught and released. Biggest: ${ride.fish.best[0]}, ${ride.fish.best[1].toFixed(1)} in.`);
    tackle.visible = false; document.body.classList.remove('riding'); if (r.kind !== 'train') vehicle(r).visible = false; ride = null; audio.sync();
    if (!quiet){ controls.target.set(x, Y(x, z), z); camera.position.set(x + 500, Y(x, z) + 1500, z + 1600); flyTo(x, z, 3000); } }
  addEventListener('keydown', e => { if(!ride)return;
    if(e.key==='Escape')endRide();
    else if(e.code==='Space'&&!e.repeat&&!e.target.closest('button,input')&&!ride.fish){
      e.preventDefault();ride.paused=!ride.paused;drawBar();
    } });
  const DIST = {boat: [48, 15], car: [40, 14], train: [112, 30], bike: [30, 11]};
  function rideFrame(dt){ const r = ride.r;
    if (!ride.paused && !ride.fish) ride.s += (ride.scenery?.speed()??r.speed) * ride.mult * dt;
    if (ride.fish) fishFrame(dt);
    if (ride.s >= r.L){ ride.s = r.L; say('End of the line.'); return endRide(); }
    if(ride.scenery&&ride.view!=='follow')return ride.scenery.update(dt);
    setVeh(r, ride.s);
    const [x, z] = r.at(ride.s), h = hd(r, ride.s) , [back, up] = DIST[r.kind], a = h + Math.PI + ride.yaw, y0 = r.railOffset != null ? railGround(r.railOffset+ride.s) : Y(x, z);
    tmp.set(x + Math.cos(a) * back, 0, z - Math.sin(a) * back); tmp.y = Math.max(y0 + up + ride.pitch * 40, Y(tmp.x, tmp.z) + 7);
    if (ride.first){ cam.copy(tmp); ride.first = false; } else cam.lerp(tmp, Math.min(1, dt * 3.2));
    const ahead = r.at(ride.s + 90); look.set(ahead[0] + (ride.yaw ? (x - ahead[0]) * Math.min(1, Math.abs(ride.yaw) / 1.2) : 0), y0 + 5 - ride.pitch * 30, ahead[1] + (ride.yaw ? (z - ahead[1]) * Math.min(1, Math.abs(ride.yaw) / 1.2) : 0));
    const far = r.at(ride.s + 520); controls.target.set(far[0], Y(far[0], far[1]), far[1]);         // the map dresses the ground ahead of you
    camera.position.copy(cam); camera.lookAt(look);
    ride.scenery?.update(dt);
    if (ride.fish || ride.scenery) return; const pr = bar.querySelector('#rdProg'); if (pr) pr.textContent = `${miles(ride.s)} of ${miles(r.L)}`;
  }
  /* the float, the line and the fish that comes up */
  const tackle = new THREE.Group(); tackle.visible = false; scene.add(tackle);
  const floatM = new THREE.Group(); floatM.add(new THREE.Mesh(new THREE.SphereGeometry(.9, 10, 8), M3('#d8402c')), bx(.25, 1.6, .25, '#f4f1ea', 0, 1.1, 0)); tackle.add(floatM);
  const lineG = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0], 3)), lineM = new THREE.Line(lineG, new THREE.LineBasicMaterial({color: '#22303a'})); lineM.frustumCulled = false; tackle.add(lineM);
  const fishM = new THREE.Group(); const fb = bx(3.4, 1.1, .5, '#7a6a3a'), ft = bx(.9, 1.3, .2, '#7a6a3a', -2, 0, 0); fishM.add(fb, ft); fishM.visible = false; tackle.add(fishM);
  function fishFrame(dt){ const f = ride.fish, r = ride.r, [x, z] = r.at(ride.s), h = hd(r, ride.s), wy = Y(x, z) + .6, fx = x + Math.cos(h) * 30, fz = z - Math.sin(h) * 30, now = performance.now() / 1000;
    tackle.visible = f.st !== 'idle'; fishM.visible = f.st === 'land';
    let dip = Math.sin(now * 2.2) * .12;
    if (f.st === 'wait'){ f.t -= dt; if (f.t <= 0){ f.st = 'bite'; f.t = 2.2; f.msg = 'A bite!'; drawBar(); } }
    else if (f.st === 'bite'){ dip = -1.1 + Math.sin(now * 18) * .25; f.t -= dt; if (f.t <= 0){ f.st = 'idle'; f.msg = 'It got away. Cast again.'; drawBar(); } }
    else if (f.st === 'land'){ f.t -= dt; const k = 1 - Math.max(0, f.t) / 1.6; fb.material = ft.material = M3(f.col); fishM.position.set(fx + (x - fx) * k, wy + Math.sin(k * Math.PI) * 9, fz + (z - fz) * k); fishM.rotation.set(0, h + Math.PI, Math.sin(k * 9) * .5);
      if (f.t <= 0){ f.st = 'idle'; f.msg += ' Cast again.'; drawBar(); } }
    floatM.position.set(fx, wy + .3 + dip, fz); const P = lineG.attributes.position; P.setXYZ(0, x + Math.cos(h) * 6, wy + 5.5, z - Math.sin(h) * 6); P.setXYZ(1, fx, wy + 1.4 + dip, fz); P.needsUpdate = true; }
  function fishingSheet(){
    openSheet('Catch and release','Go fishing',`<p>Choose a spot, then cast. When the float dips, tap Reel in!</p>
      <div class="rides">${SPOTS.map(r=>`<button data-r="${esc(r.id)}">${esc(r.spot)}<small>${esc(r.water.fish.join(' · '))}</small></button>`).join('')}</div>
      <p class="fine">This game uses local species. Fish sizes, odds and spots are simulated. Check access and regulations before fishing outdoors.</p>
      <button class="btn" id="allTours">All rides and sources</button>`);
    panel.querySelectorAll('[data-r]').forEach(b=>b.onclick=()=>startRide(b.dataset.r));
    panel.querySelector('#allTours').onclick=rideSheet;
  }
  function rideSheet(){
    openSheet('Virtual tours', 'Ride the map', `<p>Drag to look around. Tap Follow for an aerial view.</p>
      <div class="rides">${[...ROUTES].sort((a,b)=>(b.kind==='bike')-(a.kind==='bike')).map(r => `<button data-r="${esc(r.id)}" class="ride-option">${esc(r.n)}<small>${esc(r.sub)} · ${miles(r.L)}</small></button>`).join('')}</div>
      ${SPOTS.length ? `<div class="sec">Go fishing</div><div class="rides">${SPOTS.map(r => `<button data-r="${esc(r.id)}">${esc(r.spot)}<small>Cast a line · catch and release</small></button>`).join('')}</div>
      <p class="fine">${RD.waters?'This is a catch-and-release game. Species come from state fisheries records. Sizes, locations and odds are simulated.':'Fishing here is a game. The fish are the species the Fish and Boat Commission lists for the lake, but the sizes and your luck are made up, and everything goes back. Real seasons and limits are under Fishing.'}</p>` : ''}
      ${RD.waters ? `<p class="fine">Virtual routes only. Do not use for navigation or access. Check current conditions, permissions and regulations before visiting.</p>
      <details><summary>Local species and route sources</summary>${RD.waters.map(w=>`<p><a target="_blank" rel="noopener" href="${esc(w.source)}">${esc(w.n)}</a> · ${esc(w.fish.join(', '))}</p>`).join('')}
      ${[RD.trail,RD.rail].filter(Boolean).map(t=>`<a href="${esc(t.source)}" target="_blank" rel="noopener">${esc(t.n)} · ${t.regional?'Federal Railroad Administration':'Trail information'}</a>`).join('')}
      <p>Water and trail geometry © OpenStreetMap contributors. Routes show selected sections.</p></details>` : ''}
      ${RD.rail && !RD.rail.regional ? `<p class="fine">The rail bikes are a real outing: Pennsylvania Rail Bike runs them from Hawley depot, Memorial Day weekend to Halloween, about five miles out along the river and back. The turnaround here is placed at five miles, as their site describes it.</p>` : ''}
      <p class="fine">This is a virtual tour. Speeds are simulated and scenery is illustrative. Follow posted rules on the water, roads and railroad. ${RD.boat?'The boat route ignores buoys and no-wake areas.':''}</p>`);
    panel.querySelectorAll('button[data-r]').forEach(b => b.onclick = () => startRide(b.dataset.r));
  }
  if (ROUTES.length){
    const menuRide=addChip('Ride',rideSheet);
    if(RD.waters && SPOTS.length){
      addChip('Fishing game',fishingSheet);
      if(Q.has('fish')) fishingSheet();
    }
    if(Q.has('rides')) rideSheet();
    const shortcut=document.getElementById('rideShortcut');
    if(shortcut){
      shortcut.hidden=false;
      // Follow the same path as Map → Ride, including dismissal of the guide.
      shortcut.onclick=e=>{
        menuRide.click();
        if(!e.detail)panel.querySelector('button[data-r]')?.focus({preventScroll:true});
      };
    }
  }

  /* ---------- moving water and cloud shadows: a second skin over the ground that sparkles on the lakes and drifts shade across the hills ---------- */
  let skin = null, skinOn = store.get('lake-water') !== 'off' && !still;
  function makeSkin(){
    const XS = M.xmax - M.xmin, ZS = M.zmax - M.zmin, W = c.small ? 768 : 1280, cv = document.createElement('canvas'); cv.width = W; cv.height = Math.round(W * ZS / XS);
    const g = cv.getContext('2d'), S = W / XS; g.fillStyle = '#000'; g.fillRect(0, 0, cv.width, cv.height); g.fillStyle = '#fff';
    for (const w of D.water){ g.beginPath(); for (const r of [w.o, ...w.h]){ r.forEach((p, i) => i ? g.lineTo((p[0] - M.xmin) * S, (p[1] - M.zmin) * S) : g.moveTo((p[0] - M.xmin) * S, (p[1] - M.zmin) * S)); g.closePath(); } g.fill('evenodd'); }
    const mask = new THREE.CanvasTexture(cv); mask.minFilter = THREE.LinearFilter; mask.generateMipmaps = false;
    const material = new THREE.ShaderMaterial({transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1.5, polygonOffsetUnits: -1.5,
      uniforms: {mask: {value: mask}, t: {value: 0}, dark: {value: 0}, ice: {value: 0}, near: {value: 1}, cloud: {value: .5}, size: {value: new THREE.Vector2(XS, ZS)}},
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: `precision highp float; varying vec2 vUv; uniform sampler2D mask; uniform float t, dark, ice, near, cloud; uniform vec2 size;
        float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y); }
        void main(){ vec2 w = vec2(vUv.x, 1. - vUv.y) * size;
          float cl = noise(w / 2700. + vec2(t * .011, t * .006)) * .62 + noise(w / 880. + vec2(t * .02, -t * .008)) * .38;
          float sh = smoothstep(.5, .76, cl) * .2 * cloud * (1. - dark);
          vec3 col = vec3(.08, .1, .16); float a = sh;
          if (texture2D(mask, vUv).r > .5 && ice < .5){
            float r1 = noise(w / 2.6 + vec2(t * 1.1, t * .6)) * noise(w / 8. - vec2(t * .4, t * .7));
            float r2 = noise(w / 60. + vec2(t * .16, t * .1)) * noise(w / 150. - vec2(t * .05, t * .09));
            float sp = smoothstep(.44, .62, r1) * near * .8 + smoothstep(.4, .54, r2) * (1. - near) * .6;
            sp *= (1. - dark * .82) * (1. - sh * 2.2);
            col = mix(col, vec3(1., .99, .95), clamp(sp * 1.6, 0., 1.)); a = max(a * (1. - sp), sp * mix(.095,.38,near));
          }
          if (a < .004) discard; gl_FragColor = vec4(col, a); }`});
    // Reuse the land tiles' positions and bounds. Offscreen terrain no longer
    // incurs a second draw for the water and cloud overlay.
    const surface=new THREE.Group();
    for(const tile of terrain.children){
      const patch=new THREE.Mesh(tile.geometry,material);
      patch.renderOrder=1;surface.add(patch);
    }
    scene.add(surface);
    return {material,get visible(){return surface.visible;},set visible(v){surface.visible=v;}};
  }

  /* ---------- lights at night: glowing points on the houses near you once it is dark (coloured strings in winter).
     They are part of the 3D scene, so they move with the houses and are hidden by trees and hills like everything else. ---------- */
  const glow = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 32; const g = cv.getContext('2d'), gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.45, 'rgba(255,255,255,.85)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(cv); })();
  const lightMat = new THREE.PointsMaterial({size: 5 * Math.min(2, devicePixelRatio || 1), sizeAttenuation: false, map: glow, transparent: true, depthWrite: false, vertexColors: true, opacity: 0});
  const lightGrp = new THREE.Group(); lightGrp.visible = false; scene.add(lightGrp); const lit = new Map();
  const WARM = [1, .86, .52], XMAS = [[1, .86, .52], [.95, .3, .25], [.4, .8, .45], [1, .86, .52], [.45, .65, 1]];
  /* night itself is drawn in the scene too (it used to be a tinted sheet laid over the picture, which would have dulled the lights): the whole view is darkened, then the lights are drawn on top of that */
  const nightEl = document.getElementById('night'), pageBg = new THREE.Color(getComputedStyle(document.body).backgroundColor), NIGHT = new THREE.Color('#101a3a'), WHITE = new THREE.Color('#ffffff');
  const dusk = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({uniforms: {tint: {value: new THREE.Color('#ffffff')}}, depthTest: false, depthWrite: false, transparent: true, blending: THREE.MultiplyBlending,
    vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'uniform vec3 tint; void main(){ gl_FragColor = vec4(tint, 1.); }'}));
  dusk.frustumCulled = false; dusk.renderOrder = 5; dusk.visible = false; scene.add(dusk);
  function drawLights(dk){
    const op = nightEl ? parseFloat(nightEl.style.opacity) || 0 : 0;
    if (nightEl && op > 0){ nightEl.style.visibility = 'hidden'; scene.background = pageBg; dusk.visible = true; dusk.material.uniforms.tint.value.copy(WHITE).lerp(NIGHT, op*(1-.55*THREE.MathUtils.smoothstep(c.getCamD(),4500,17000))); }
    else { if (nightEl) nightEl.style.visibility = ''; scene.background = null; dusk.visible = false; }
    const A = dk < .3 ? 0 : Math.min(1, (dk - .3) / .4)*(1-THREE.MathUtils.smoothstep(c.getCamD(),2300,5600)); lightMat.opacity = A * .9; lightGrp.visible = A > 0; if (!A) return;
    const winter = c.season() === 'winter';
    for (const [t, pts] of lit) if (t.state !== 2 || pts.userData.blds !== t.blds || pts.userData.winter !== winter){ lightGrp.remove(pts); pts.geometry.dispose(); lit.delete(t); }
    for (const t of tiles){ if (t.state !== 2 || !t.blds || lit.has(t)) continue; const pos = [], col = []; let n = 0;
      t.blds.forEach((b, i) => { const p = b.p; if (i % 5 === 0 || p.length < 3) return; let cx = 0, cz = 0, lo = Infinity; for (const q of p){ cx += q[0] / p.length; cz += q[1] / p.length; lo = Math.min(lo, Y(q[0], q[1])); }
        for (const k of [0, Math.floor(p.length / 2)]){ const q = p[k], dx = q[0] - cx, dz = q[1] - cz, d = Math.hypot(dx, dz) || 1, cc = winter ? XMAS[(n++) % XMAS.length] : WARM;
          pos.push(q[0] + dx / d * 1.1, lo + 3.4, q[1] + dz / d * 1.1); col.push(cc[0], cc[1], cc[2]); } });
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      const pts = new THREE.Points(geo, lightMat); pts.renderOrder = 6; pts.userData = {blds: t.blds, winter}; lightGrp.add(pts); lit.set(t, pts); }
  }

  /* ---------- sound, made here: water, wind, rain, an engine, a train, and a loon at dusk ---------- */
  const audio = (() => { let ctx = null, on = false, N = {}, loonAt = 0;
    const noiseBuf = () => { const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; };
    function build(){ ctx = new (window.AudioContext || window.webkitAudioContext)(); const buf = noiseBuf(), master = ctx.createGain(); master.gain.value = .55; master.connect(ctx.destination);
      const src = (type, f, q) => { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q || .7; const g = ctx.createGain(); g.gain.value = 0; s.connect(fl).connect(g).connect(master); s.start(); return {g, fl}; };
      N.water = src('bandpass', 520, .6); N.wind = src('lowpass', 380, .5); N.rain = src('highpass', 2600, .5); N.road = src('lowpass', 170, .6); N.chuff = src('bandpass', 900, 1.2);
      const lfo = ctx.createOscillator(), lg2 = ctx.createGain(); lfo.frequency.value = .23; lg2.gain.value = .035; lfo.connect(lg2).connect(N.water.g.gain); lfo.start();
      const o = ctx.createOscillator(), og = ctx.createGain(), of = ctx.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.value = 58; of.type = 'lowpass'; of.frequency.value = 260; og.gain.value = 0; o.connect(of).connect(og).connect(master); o.start(); N.motor = {g: og, o};
      const cl = ctx.createOscillator(), cg = ctx.createGain(); cl.type = 'square'; cl.frequency.value = 3.1; cg.gain.value = 0; cl.connect(cg).connect(N.chuff.g.gain); cl.start(); N.chuffLfo = cg; N.master = master; }
    function loon(){ const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain(), vib = ctx.createOscillator(), vg = ctx.createGain(); o.type = 'sine';
      o.frequency.setValueAtTime(560, t); o.frequency.exponentialRampToValueAtTime(880, t + .5); o.frequency.setValueAtTime(880, t + 1.1); o.frequency.exponentialRampToValueAtTime(700, t + 1.9);
      vib.frequency.value = 7; vg.gain.value = 9; vib.connect(vg).connect(o.frequency); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.11, t + .25); g.gain.setValueAtTime(.11, t + 1.2); g.gain.linearRampToValueAtTime(0, t + 2);
      o.connect(g).connect(N.master); o.start(t); vib.start(t); o.stop(t + 2.1); vib.stop(t + 2.1); }
    const set = (n, v) => n.g.gain.setTargetAtTime(v, ctx.currentTime, .6);
    return { on: () => on,
      async toggle(){ if (!on){ if (!ctx) build(); await ctx.resume(); on = true; } else { on = false; await ctx.suspend(); } this.sync(); return on; },
      sync(){ if (chipS) { chipS.textContent = on ? 'Sound on' : 'Sound'; chipS.classList.toggle('fx', on); } },
      frame(now, camD, dk){ if (!on || !ctx) return; const k = Math.max(0, Math.min(1, 1 - camD / 9000)), W = sky.W || {}, wet = W.kind === 'rain' || W.kind === 'storm', kind = ride && ride.r.kind, moving = ride && !ride.paused;
        set(N.water, kind === 'car' || kind === 'train' ? .01 : .02 + .07 * k); set(N.wind, .03 + .05 * (1 - k) + (W.wind > 15 ? .04 : 0)); set(N.rain, wet ? .09 : 0);
        N.motor.g.gain.setTargetAtTime(kind === 'boat' && !ride.r.canoe && moving ? .1 : 0, ctx.currentTime, .4); N.motor.o.frequency.setTargetAtTime(52 + (ride ? ride.mult * 9 : 0), ctx.currentTime, .5);
        set(N.road, kind === 'car' && moving ? .22 : kind === 'train' && moving ? .14 : kind === 'bike' && moving ? .07 : 0); N.chuffLfo.gain.setTargetAtTime(kind === 'train' && moving ? .1 : 0, ctx.currentTime, .3);
        if (dk > .25 && dk < .95 && !wet && c.season() !== 'winter' && now > loonAt){ if (loonAt) loon(); loonAt = now + 22000 + Math.random() * 30000; } } }; })();
  let chipS = null; if (window.AudioContext || window.webkitAudioContext) chipS = addChip('Sound', () => audio.toggle().then(on => say(on ? 'Sound on. Made in your browser; nothing is recorded.' : 'Sound off.')));

  /* ---------- the time and season dial ---------- */
  const hourText = h => { const m = Math.round(h * 60), hh = Math.floor(m / 60) % 24, mm = m % 60; return `${hh % 12 || 12}:${String(mm).padStart(2, '0')} ${hh < 12 ? 'am' : 'pm'}`; };
  function timeSheet(){
    const hand = sky.handHour(), nowH = sky.lakeDate().h, sn = c.season();
    openSheet('Light and weather', 'Time and season', `<label style="display:block;font:700 11px var(--sc);letter-spacing:.13em">Time of day · <span id="tHr">${hand == null ? 'now' : hourText(hand)}</span>
        <input id="tDial" type="range" min="0" max="24" step="0.25" value="${hand == null ? nowH.toFixed(2) : hand}" style="display:block;width:100%;margin-top:6px"></label>
      <div class="seg" style="margin-top:8px"><button id="tNow" aria-pressed="${hand == null}">Now</button><button data-h="6.5">Sunrise</button><button data-h="12">Noon</button><button data-h="19.5">Dusk</button><button data-h="22.5">Night</button></div>
      <div class="sec">Season</div><div class="seg">${[['summer', 'Summer'], ['fall', 'Fall colour'], ['winter', 'Winter']].map(([k, l]) => `<button data-s="${k}" aria-pressed="${sn === k}">${l}</button>`).join('')}</div>
      <div class="sec">Effects</div><div class="seg"><button id="tWater" aria-pressed="${skinOn}">Moving water and cloud shadows</button><button id="tFw">Play the fireworks</button></div>
      <p class="fine">The dial changes the light on the map only; the weather shown is still today's. Winter and fall are a look, not a forecast: the lake does not freeze on a schedule. Lights come on in the houses near you after dark.</p>`);
    const dial = panel.querySelector('#tDial'), lab = panel.querySelector('#tHr'), setH = h => { sky.setClock(h); lab.textContent = h == null ? 'now' : hourText(h); panel.querySelector('#tNow').setAttribute('aria-pressed', String(h == null)); if (h != null) dial.value = h; };
    dial.oninput = () => setH(+dial.value); panel.querySelector('#tNow').onclick = () => { setH(null); dial.value = sky.lakeDate().h; };
    panel.querySelectorAll('button[data-h]').forEach(b => b.onclick = () => setH(+b.dataset.h));
    panel.querySelectorAll('button[data-s]').forEach(b => b.onclick = () => { say('Repainting…'); setTimeout(() => { setSeason(b.dataset.s); if (skin) skin.material.uniforms.ice.value = b.dataset.s === 'winter' ? 1 : 0; timeSheet(); }, 30); });
    panel.querySelector('#tWater').onclick = () => { skinOn = !skinOn; store.set('lake-water', skinOn ? 'on' : 'off'); if (skin) skin.visible = skinOn; timeSheet(); };
    panel.querySelector('#tFw').onclick = () => { setH(22.5); c.closePanel(); sky.startFireworks(); };
  }
  addChip('Time & season', timeSheet);
  if (Q.has('clock')) timeSheet();

  /* ---------- the dam, and a few landmark buildings at their real mapped height ---------- */
  if (RD.dam && RD.dam.length > 1){ const g = new THREE.Group(), p = RD.dam.map(q => toXZ(q[0], q[1])), lake = D.water.filter(w => w.n === 'Lake Wallenpaupack').sort((a, b) => b.o.length - a.o.length)[0];
    const top = (lake ? Y(lake.o[0][0], lake.o[0][1]) : Math.max(...p.map(q => Y(q[0], q[1])))) + 9;
    for (let i = 1; i < p.length; i++){ const a = p[i-1], b = p[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]), lo = Math.min(Y(a[0], a[1]), Y(b[0], b[1])) - 30, m = bx(L + 6, top - lo, 13, '#cfcabb', (a[0] + b[0]) / 2, (top + lo) / 2, (a[1] + b[1]) / 2);
      m.rotation.y = Math.atan2(-(b[1] - a[1]), b[0] - a[0]); g.add(m); const cap = bx(L + 6, 1.2, 15, '#e9e4d8', (a[0] + b[0]) / 2, top + .6, (a[1] + b[1]) / 2); cap.rotation.y = m.rotation.y; g.add(cap); }
    scene.add(g); }
  const MARKS = D.region ? [] : [['ov-f4d7c836-9d6', '#8c98a3', 26], ['ledges-hotel-417768323', '#a39a8c', 20], ['ov-791a4246-4db', '#b08d6e', 14], ['hawley-public-library-417449244', '#b5653e', 12], ['the-settlers-inn-417762893', '#8a6a52', 14]];
  (async () => { const XS = M.xmax - M.xmin, ZS = M.zmax - M.zmin;
    for (const [id, col, fallback] of MARKS){ const p = D.pois.find(p => p.id === id); if (!p) continue;
      const i = Math.min(M.ntx - 1, Math.floor((p.x - M.xmin) / XS * M.ntx)), j = Math.min(M.ntz - 1, Math.floor((p.z - M.zmin) / ZS * M.ntz));
      let blds = []; try { blds = await (await fetch(`tiles/b_${i}_${j}.json`)).json(); } catch(e){ continue; }
      let best = null, bd = 70; for (const b of blds){ if (b.p.length < 3) continue; const cx = b.p.reduce((a, q) => a + q[0], 0) / b.p.length, cz = b.p.reduce((a, q) => a + q[1], 0) / b.p.length, d = Math.hypot(cx - p.x, cz - p.z); if (d < bd){ bd = d; best = b; } }
      if (!best) continue; const sh = new THREE.Shape(best.p.map(q => new THREE.Vector2(q[0], -q[1]))), h = Math.max(best.h > 6 ? best.h * 1.5 : 0, fallback);
      let lo = Infinity; for (const q of best.p) lo = Math.min(lo, Y(q[0], q[1]));
      const body = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, {depth: h + 6, bevelEnabled: false}).rotateX(-Math.PI / 2), M3(col)); body.position.y = lo - 6; scene.add(body);
      const roof = new THREE.Mesh(new THREE.ShapeGeometry(sh).rotateX(-Math.PI / 2), M3('#4a4038')); roof.position.y = lo + h + .15; scene.add(roof); } })();

  if (Q.has('ride')) setTimeout(() => startRide(Q.get('ride')), 1500);
  if (Q.has('season')) setTimeout(() => { setSeason(Q.get('season')); if (skin) skin.material.uniforms.ice.value = Q.get('season') === 'winter' ? 1 : 0; }, 600);
  if (Q.has('hour')) sky.setClock(+Q.get('hour'));
  if (skinOn && !TOUR) try { skin = makeSkin(); } catch(e){ console.warn(e); }
  if (TOUR && skinOn) try { skin = makeSkin(); } catch(e){}

  return { riding: () => !!ride,
    update(now){ const dt = Math.min(.1, (now - last) / 1000 || 0); last = now; const camD = c.getCamD(), dk = sky.dark();
      if (track) track.visible = false;
      if (ride){ rideFrame(dt); if(ride && !ride.scenery && ride.r.railOffset != null) showTrack(ride.r.railOffset+ride.s); }
      else if (rail){ const show = camD < 9000; veh('train').visible = show; if (show){ railS += railDir * 26 * dt; if (railS > rail.L - 90){ railS = rail.L - 90; railDir = -1; } if (railS < 90){ railS = 90; railDir = 1; } setTrain(rail, railS); showTrack(railS); } }
      if (skin && (skin.visible || ride?.scenery)){ const u = skin.material.uniforms; u.t.value = now / 1000; u.dark.value = dk; u.near.value = Math.max(0, Math.min(1, 1.25 - camD / 9000)); u.cloud.value = .35 + .65 * ((sky.W && sky.W.cover) || 0); }
      drawLights(dk); audio.frame(now, camD, dk); } };
}
