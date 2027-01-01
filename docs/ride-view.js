// Close-up route rendering. All distances are map metres, including the exaggerated relief.
// No map tiles, third-party models or scenery downloads are needed beyond the normal lake map.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const mix=(a,b,f)=>a+f*(b-a);
const ease=x=>x*x*(3-2*x);
const maxStep=3;
const seedRandom=n=>()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296);

// Sample the visible surface along both shoulders. A short upper envelope bridges
// sharp DEM creases, so the rider and road follow the same continuous deck.
export function buildLane(r,ground){
  const rail=r.kind==='train'||(r.kind==='bike'&&!r.trail), water=r.kind==='boat';
  const width=r.trail?2:rail?3.3:5.6;
  const nodes=[], count=Math.ceil(r.L/maxStep),step=r.L/count;
  const points=Array.from({length:count+1},(_,i)=>r.at(i===count?r.L:i*step));
  // Round sharp corners in the survey polyline, preserving both endpoints.
  const smooth=(i,values)=>{
    const radius=Math.min(4,i,count-i);
    let sum=0,weight=0;
    for(let j=-radius;j<=radius;j++){
      const w=radius+1-Math.abs(j);sum+=values[i+j]*w;weight+=w;
    }
    return sum/weight;
  };
  const xs=points.map(q=>q[0]),zs=points.map(q=>q[1]);
  const centers=points.map((q,i)=>[smooth(i,xs),smooth(i,zs)]);
  for(let i=0;i<=count;i++){
    const [x,z]=centers[i],[ax,az]=centers[Math.max(0,i-2)],[bx,bz]=centers[Math.min(count,i+2)];
    const length=Math.hypot(bx-ax,bz-az)||1;
    const dx=(bx-ax)/length,dz=(bz-az)/length;
    let y=ground(x,z);
    if(!water)for(const w of [-width,width])y=Math.max(y,ground(x-w*dz,z+w*dx));
    nodes.push({x,z,dx,dz,y:y+(water?0:rail ? .62:.24)});
  }
  for(let i=0;i<nodes.length;i++){
    const p=nodes[i];
    p.deck=p.y;
    for(let k=-6;k<=6;k++){
      const q=nodes[clamp(i+k,0,count)];
      p.deck=Math.max(p.deck,q.y-.016*k*k*step*step);
    }
  }
  const heights=nodes.map(p=>p.deck);
  nodes.forEach((p,i)=>p.deck=Math.max(p.y,smooth(i,heights)));
  function at(s){
    s=clamp(s,0,r.L);
    const i=Math.min(count-1,Math.floor(s/step)), a=nodes[i],b=nodes[i+1];
    const f=(s-i*step)/(i===count-1?r.L-i*step:step);
    return {x:mix(a.x,b.x,f),z:mix(a.z,b.z,f),y:mix(a.deck,b.deck,f),dx:mix(a.dx,b.dx,f),dz:mix(a.dz,b.dz,f)};
  }
  return {trail:r.trail,nodes,at,width,rail,water,step};
}
function canvas(w,h){
  const el=document.createElement('canvas');el.width=w;el.height=h;
  return el.getContext('2d');
}
function texture(T,g,repeat=false){
  const t=new T.CanvasTexture(g.canvas);t.colorSpace=T.SRGBColorSpace;
  if(repeat)t.wrapS=t.wrapT=T.RepeatWrapping;
  t.anisotropy=4;return t;
}
function surface(T,rail,trail){
  const g=canvas(512,1024),rand=seedRandom(933), image=g.createImageData(512,1024);
  for(let i=0;i<image.data.length;i+=4){
    const x=i/4%512,y=Math.floor(i/2048);
    const shade=8*Math.sin(x*.04+Math.sin(y*.00614)*2)+6*Math.cos(x*.11);
    const b=rail?87+rand()*69:86+rand()*27+shade;
    image.data.set([b+3,b,b+(rail?-12:2),255],i);
  }
  g.putImageData(image,0,0);
  if(trail){
    g.fillStyle='#b69b6e99';g.fillRect(0,0,512,1024);
    for(let i=0;i<9000;i++){g.fillStyle=i%2?'#77593777':'#cfbd9877';g.fillRect(rand()*512,rand()*1024,rand()*5,rand()*5);}
  }else if(rail){
    for(let i=0;i<19000;i++){
      const l=rand()*6+2;g.fillStyle=['#534841','#928679','#72695c','#a49785','#bcb39f'][i%5];
      g.fillRect(rand()*512,rand()*1024,l,l*.67);
    }
    for(let y=25;y<1024;y+=64){
      g.fillStyle='#403731';g.fillRect(56,y+3,400,30);
      g.fillStyle=rand()>.5?'#745340':'#63493a';g.fillRect(56,y,400,28);
      for(let i=0;i<30;i++){g.fillStyle=rand()>.5?'#211c183d':'#b79d7644';g.fillRect(56+rand()*230,y+rand()*27,rand()*169,1.4);}
      for(const x of [116,396]){g.fillStyle='#393332';g.fillRect(x-17,y-1,34,28);g.fillStyle='#c2ab92';g.fillRect(x-13,y+9,5,6);g.fillRect(x+9,y+9,5,6);}
    }
  }else{
    for(const x of [58,448,246,261]){
      g.fillStyle=x>100&&x<400?'#ebbd51':'#e0dfd5';g.fillRect(x,0,6,1024);
    }
    for(let i=0;i<26;i++){
      let x=rand()*512,y=rand()*1024;g.strokeStyle='#2c272850';g.beginPath();g.moveTo(x,y);
      for(let j=0;j<10;j++)g.lineTo(x+=rand()*9-4,y+=rand()*10);
      g.stroke();
    }
  }
  for(let i=0;i<2700;i++){
    const x=rand()**2*49;g.fillStyle=rand()>.5?'#bfaf92ad':'#66533870';
    g.fillRect(i%2?x:511-x,rand()*1024,rand()*6,rand()*7);
  }
  return texture(T,g,true);
}
function ribbon(T,lane,ground){
  const group=new T.Group(),{nodes,width,rail,step}=lane;
  function strip(profile,material){
    const xyz=[],uv=[],idx=[],colors=[],n=profile.length;
    for(let i=0;i<nodes.length;i++){
      const p=nodes[i];
      for(let j=0;j<n;j++){
        const [w,dy,u,k]=profile[j],x=p.x-w*p.dz,z=p.z+w*p.dx;
        xyz.push(x,dy==null?ground(x,z)-.35:p.deck+dy,z);
        uv.push(u,i*step/(rail?13.6:22.4));
        const shade=(.89+.09*Math.sin(i*.53+w*.27)+.04*Math.sin(i*.12))*k;
        colors.push(shade,shade,shade);
        const a=i*n+j;
        if(i&&j)idx.push(a-n-1,a-n,a,a-n-1,a,a-1);
      }
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.setIndex(idx);
    const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({...material,side:T.DoubleSide,vertexColors:true}));
    mesh.userData.stride=6*(n-1);group.add(mesh);
  }
  strip([[-width-2,null,.22,.46],[-width,0,0,1],[width,0,1,1],[width+2,null,.78,.46]],{map:surface(T,rail,lane.trail)});
  if(rail)for(const w of [-1.8,1.8])strip([[w-.09,0,0,.26],[w-.09,.18,0,1],[w+.09,.18,1,1],[w+.09,0,1,.32]],{color:0xd6d2c6});
  // Only draw the track near the rider, including enough behind for a backward glance.
  group.userData.move=s=>{
    const i=Math.max(0,Math.floor(s/step)-310),end=Math.min(nodes.length-1,i+850);
    for(const m of group.children)m.geometry.setDrawRange(i*m.userData.stride,(end-i)*m.userData.stride);
  };
  return group;
}

// Cockpit parts share a single statically shaded buffer. Local forward is -Z.
function cockpit(T,kind){
  const group=new T.Group(), vertices=[],colors=[], normal=new T.Vector3(),light=new T.Vector3(-.36,.81,.46).normalize();
  function part(geo,color,x=0,y=0,z=0,rx=0,ry=0,rz=0){
    geo.rotateX(rx);geo.rotateY(ry);geo.rotateZ(rz);geo.translate(x,y,z);
    const tint=new T.Color(color),pos=geo.attributes.position;
    for(let k=0;k<(geo.index?.count||pos.count);k++){
      const i=geo.index?geo.index.getX(k):k;
      normal.fromBufferAttribute(geo.attributes.normal,i);
      const v=.32+.79*Math.max(0,normal.dot(light)),shine=.105*Math.pow(Math.max(0,normal.y*.46+normal.z*.882),18);
      vertices.push(pos.getX(i),pos.getY(i),pos.getZ(i));
      colors.push(tint.r*v+shine,tint.g*v+shine,tint.b*v+shine);
    }
    geo.dispose();
  }
  const box=(col,x,y,z,w,h,d,rx=0)=>part(new T.BoxGeometry(w,h,d),col,x,y,z,rx);
  const oval=(col,x,y,z,w,h,d,rz=0)=>part(new T.SphereGeometry(1,16,10).scale(w,h,d),col,x,y,z,0,0,rz);
  const rod=(col,rad,points)=>part(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),16,rad,10,false),col);
  const rim=(col,x,y,z,r,t,rx=0)=>part(new T.TorusGeometry(r,t,8,40),col,x,y,z,rx);
  const alloy='#a1b0b5', rubber='#20262a', copper='#da8038',navy='#214554',trim='#5d7176';
  let display;
  if(kind==='bike'){
    const bar=[[0,-.362,-.914],[.22,-.354,-.907],[.32,-.392,-.88],[.57,-.403,-.827]];
    rod(alloy,.022,[...bar.slice(1).reverse().map(([x,y,z])=>[-x,y,z]),...bar]);
    rod(navy,.054,[[0,-.82,-.69],[0,-.615,-.82],[0,-.42,-.94]]);
    for(const s of [-1,1]){
      rod(rubber,.007,[[s*.373,-.378,-.914],[s*.22,-.35,-1.13],[s*-.14,-.5,-1.12],[0,-.68,-1.01]]);
      rod(trim,.009,[[s*.34,-.38,-.88],[s*.39,-.369,-.95],[s*.53,-.386,-.96]]);
      for(const [x,r,len,col] of [[.466,.036,.21,rubber],[.569,.038,.015,copper],[.356,.038,.026,trim],[.31,.031,.022,rubber]]){
        part(new T.CylinderGeometry(r,r,len,16),col,s*x,-.399,-.853,0,-s*.19,Math.PI/2);
      }
      for(let i=0;i<5;i++)part(new T.CylinderGeometry(.037,.037,.004,14),'#354047',s*(.52+.009*i),-.403,-.84+i*.0018,0,-s*.19,Math.PI/2);
      // Sleeves taper into the glove cuffs. Four knuckles and a separate curled thumb per hand.
      rod('#29525c',.072,[[s*.626,-.64,-.39],[s*.543,-.53,-.595],[s*.47,-.433,-.75]]);
      rod('#152d38',.067,[[s*.504,-.486,-.66],[s*.483,-.46,-.71],[s*.467,-.438,-.762]]);
      rod(copper,.067,[[s*.504,-.487,-.66],[s*.501,-.484,-.664],[s*.499,-.48,-.67]]);
      oval('#473530',s*.459,-.398,-.806,.078,.065,.111,-s*.38);
      for(let i=0;i<4;i++){
        const x=.403+i*.034;
        oval('#513c32',s*x,-.38+.005*i,-.864,.022,.046,.057,-s*.19);
        rod('#a97e57',.0016,[[s*x,-.339+i*.005,-.872],[s*x,-.332+i*.005,-.84],[s*(x+.008),-.345+i*.004,-.794]]);
      }
      oval('#392c29',s*.398,-.414,-.792,.031,.029,.064,s*.57);
    }
    oval('#b68b46',-.227,-.314,-.904,.044,.029,.044);
    oval('#f7ce7f',-.228,-.285,-.904,.01,.005,.01);
    box(rubber,0,-.354,-.88,.222,.151,.084,-.59);
    box('#526268',0,-.339,-.85,.19,.127,.008,-.59);
    const g=canvas(256,168),tex=texture(T,g);
    display=new T.Mesh(new T.PlaneGeometry(.182,.119),new T.MeshBasicMaterial({map:tex}));
    display.position.set(0,-.334,-.841);display.rotation.x=-.59;group.add(display);
    let old;
    group.userData.speed=mph=>{
      if(old===mph)return;old=mph;
      g.fillStyle='#0b2126';g.fillRect(0,0,256,168);
      g.fillStyle='#e2ffed';g.textAlign='center';g.font='700 96px system-ui';g.fillText(mph,102,105);
      g.font='600 24px system-ui';g.fillText('mph',205,103);
      for(let i=0;i<17;i++){g.fillStyle=i<Math.min(17,mph/2)?'#efae53':'#234349';g.fillRect(19+13*i,128,9,12);}
      tex.needsUpdate=true;
    };
  }else if(kind==='canoe'){
    for(const side of [-1,1]){
      rod('#b84227',.085,[[side*.76,-.72,-.9],[side*.58,-.65,-1.9],[side*.32,-.55,-2.9],[0,-.43,-3.65]]);
      rod('#ebc488',.032,[[side*.76,-.64,-.9],[side*.58,-.57,-1.9],[side*.32,-.47,-2.9],[0,-.35,-3.65]]);
      for(let i=1;i<=12;i++){
        const z=i*.22,w=.78*(1-z/2.82);
        rod('#98422b',.13,[[side*w,-.69+z*.09,-.9-z],[0,-1.12+z*.15,-.9-z]]);
      }
    }
    box('#dbaf70',0,-.67,-1.53,1.36,.07,.18);
  }else if(kind==='boat'){
    // V-shaped teak foredeck with two stainless bow rails.
    for(let i=0;i<17;i++){
      const w=1.38-Math.abs(i-8)*.118;
      box(i%2?'#ac6d3b':'#b87942',(i-8)*.12,-.92,-1.46-w/2,.115,.045,w);
    }
    for(const s of [-1,1]){
      rod('#f7eee0',.085,[[s*.99,-.872,-1.5],[s*.9,-.866,-2],[s*.52,-.83,-2.58],[0,-.795,-2.92]]);
      rod(alloy,.017,[[s*.97,-.68,-1.565],[s*.865,-.58,-2.06],[s*.52,-.566,-2.615],[0,-.55,-2.92]]);
      for(const [x,z] of [[.865,-2.06],[.52,-2.615]])rod(alloy,.017,[[s*x,-.85,z],[s*x,-.7,z],[s*x,-.57,z]]);
      oval(s>0?'#2f9c80':'#bc4027',s*.08,-.715,-2.9,.07,.04,.05);
    }
    box(navy,0,-.885,-1.54,2,.16,.22);
  }else if(kind==='train'){
    box('#833421',0,-1.64,-2.5,1.94,1.5,2.18);
    box('#25363c',0,-.88,-2.5,2,.09,2.18);
    for(const s of [-1,1]){
      box('#cd9949',s*.89,-.826,-2.5,.055,.028,2.15);
      rod('#dbac52',.025,[[s*1.28,-1.23,-2],[s*1.28,-.65,-3.4],[s*.91,-.65,-3.62]]);
      box(trim,s*1.32,-.34,-1.41,.079,2,.15);
    }
    part(new T.CylinderGeometry(.12,.142,.26,16),rubber,0,-.72,-3);
    part(new T.CylinderGeometry(.156,.14,.05,16),trim,0,-.58,-3);
  }else{
    oval('#b25338',0,-.85,-1.65,1.36,.135,.92);
    box('#283338',0,-.61,-.9,2.56,.37,.45);
    box(trim,0,-.425,-.912,2.4,.015,.33);
    rim(rubber,-.125,-.384,-.528,.198,.022,-.34);
    oval('#313f46',-.125,-.38,-.51,.09,.065,.06);
    for(const s of [-1,1])rod(trim,.015,[[-.125,-.38,-.51],[-.125+s*.1,-.348,-.53],[-.125+s*.184,-.328,-.545]]);
    for(let i=0;i<3;i++)rim(alloy,-.125+(i-1)*.107,-.395,-.706,.051,.005);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  group.add(new T.Mesh(geometry,new T.MeshBasicMaterial({vertexColors:true})));
  return group;
}

// Crossed canopies use the map's existing instances and seasonal colours. Individual
// sprays of leaves and branches are painted once, not drawn individually per frame.
function canopy(T,pine,winter){
  const g=canvas(512,640),rand=seedRandom(pine?36:153),positions=[],uv=[];
  const twig=(x,y,u,v,w,c)=>{
    g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.lineWidth=w;g.strokeStyle=c;g.stroke();
  };
  const leaves=(x,y,w,h,tone,n)=>{
    for(let j=0;j<n;j++){
      const a=rand()*6.283,r=Math.sqrt(rand()),dx=w*r*Math.sin(a),dy=h*r*Math.cos(a);
      const v=clamp(Math.floor(tone+rand()*62-dy/h*33-dx/w*23),40,255);
      g.fillStyle='rgb('+v+','+v+','+v+')';
      g.beginPath();g.ellipse(x+dx,y+dy,2+rand()*4,1.5+rand()*2,a,0,6.29);g.fill();
    }
  };
  g.lineCap='round';
  for(let i=0;i<14;i++)twig(244+i*1.8,640,256,86,3,i%3?'#72594b':'#9c8163');
  if(pine){
    for(let i=0;i<110;i++){
      const y=460-i*3.8,x=256+Math.sin(i*2.4)*(.45+rand()*.55)*y*.47;
      twig(256,y,x,y+17,5,'#62564b');
      for(let j=0;j<9;j++)leaves(mix(256,x,j/8),y+16*j/8-rand()*21,13+y/30,18,95+rand()*60+i*.45,79);
    }
    leaves(256,57,17,45,207,420);
  }else{
    for(let j=0;j<28;j++){
      const a=j*2.4,r=Math.sqrt(rand()),x=256+Math.sin(a)*171*r,y=228+Math.cos(a)*139*r;
      twig(256,476-j*5,x,y,7,'#795f4a');
      for(let k=0;k<9;k++){
        const u=x+rand()*90-45,v=y+rand()*70-45;
        twig(x,y,u,v,2.2,'#766452');
        if(!winter)leaves(u,v,38,31,99+(300-y)*.33+rand()*45,201);
      }
    }
  }
  for(let j=0;j<2;j++){
    const a=j*Math.PI/2,dx=1.27*Math.cos(a),dz=1.27*Math.sin(a);
    for(const [u,v] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){
      positions.push((2*u-1)*dx,v*3.65-.57,(2*u-1)*dz);uv.push(u,v);
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  const material=new T.MeshBasicMaterial({map:texture(T,g),side:T.DoubleSide,alphaTest:.31});
  return {geometry,material};
}
function siding(T){
  const g=canvas(256,256);
  g.fillStyle='#d2be98';g.fillRect(0,0,256,256);
  for(let i=0;i<256;i+=12){g.fillStyle='#84765e';g.fillRect(0,i,256,2);g.fillStyle='#f6e4c5';g.fillRect(0,i+2,256,2);}
  g.fillStyle='#3a4441';g.fillRect(44,42,168,125);
  g.fillStyle='#f9f4e7';g.fillRect(77,36,102,135);
  const pane=g.createLinearGradient(0,40,0,160);pane.addColorStop(0,'#7e9baa');pane.addColorStop(.55,'#364a50');pane.addColorStop(1,'#192c35');
  g.fillStyle=pane;g.fillRect(84,44,88,118);
  g.fillStyle='#f1e6cd';g.fillRect(126,44,4,118);g.fillRect(84,100,88,5);g.fillRect(68,167,120,6);
  return new T.MeshBasicMaterial({map:texture(T,g,true),vertexColors:true,side:T.DoubleSide});
}
function skyDome(T){
  const g=canvas(1536,512),rand=seedRandom(821);
  const grad=g.createLinearGradient(0,0,0,300);
  grad.addColorStop(0,'#438acd');grad.addColorStop(.47,'#80b8e1');grad.addColorStop(.86,'#d3e1df');grad.addColorStop(1,'#e3e9db');
  g.fillStyle=grad;g.fillRect(0,0,1536,512);
  for(let i=0;i<37;i++){
    const x=rand()*1536,y=132+rand()*109,r=(249-y)*.28;
    for(let k=0;k<22;k++){
      const dx=(rand()-.5)*r*5,dy=rand()*r*.7;
      for(const shift of [-1536,0,1536]){
        const u=x+dx+shift,v=y+dy;
        const p=g.createRadialGradient(u,v,0,u,v,r);
        p.addColorStop(0,'rgba(255,252,244,.42)');p.addColorStop(1,'rgba(255,255,245,0)');
        g.fillStyle=p;g.fillRect(u-r,v-r,2*r,2*r);
      }
    }
  }
  const sky=new T.Mesh(new T.SphereGeometry(1,48,24),new T.MeshBasicMaterial({side:T.BackSide,map:texture(T,g),fog:false,depthWrite:false}));
  sky.renderOrder=-10;return sky;
}

// North-up map with the entire ride trace, lake water, nearby roads and a live heading.
function locator(D,r,lane,el){
  const bg=canvas(960,960),v=el.getContext('2d'),m=D.meta;
  const scale=960/Math.max(m.xmax-m.xmin,m.zmax-m.zmin);
  const X=x=>(x-m.xmin)*scale,Z=z=>(z-m.zmin)*scale;
  function path(pts){pts.forEach(([x,z],i)=>i?bg.lineTo(X(x),Z(z)):bg.moveTo(X(x),Z(z)));}
  bg.fillStyle='#223c3c';bg.fillRect(0,0,960,960);
  bg.fillStyle='#5d9faf';
  for(const w of D.water){bg.beginPath();path(w.o);w.h.forEach(path);bg.fill('evenodd');}
  bg.lineCap='round';bg.strokeStyle='#76908a';bg.lineWidth=.7;
  for(const road of D.roads){bg.beginPath();path(road.p);bg.stroke();}
  bg.strokeStyle='#ffc078';bg.lineWidth=1.85;bg.beginPath();
  for(const p of lane.nodes)bg.lineTo(X(p.x),Z(p.z));bg.stroke();
  let last=-Infinity;
  return (s,p,yaw,now)=>{
    if(now-last<100)return;
    last=now;const span=r.kind==='boat'?129:76;
    v.fillStyle='#223c3c';v.fillRect(0,0,224,224);
    v.drawImage(bg.canvas,X(p.x)-span/2,Z(p.z)-span/2,span,span,0,0,224,224);
    v.save();v.translate(112,112);v.rotate(-yaw);
    v.fillStyle='white';v.strokeStyle='#16303b';v.lineWidth=4;v.beginPath();
    v.moveTo(0,-23);v.lineTo(16,16);v.lineTo(0,10);v.lineTo(-16,16);v.closePath();v.stroke();v.fill();v.restore();
    v.font='bold 22px system-ui';v.fillStyle='white';v.textAlign='center';v.strokeText('N',112,31);v.fillText('N',112,31);
  };
}


// Cast soft, directional tree shadows into one small mask per nearby map tile.
// The main map's paint and the road network stay untouched.
function groundDetail(T,t,time){
  const side=t.group?1024:2,g=canvas(side,side),sx=side/(t.x1-t.x0),sz=side/(t.z1-t.z0);
  g.fillStyle='#fff';g.fillRect(0,0,side,side);
  g.fillStyle='#0007';
  for(const m of t.group?.children||[]){
    if(m.userData.rideTree==null)continue;
    const a=m.instanceMatrix.array;
    for(let j=0;j<m.count;j++){
      const i=j*16,x=(a[i+12]-t.x0)*sx,z=(a[i+14]-t.z0)*sz,w=a[i+5]*sx;
      g.beginPath();g.ellipse(x+w*.68,z-w*.46,1.86*w,w*.8,-.61,0,6.283);g.fill();
    }
  }
  for(const b of t.blds||[]){
    g.beginPath();for(const [x,z] of b.p)g.lineTo((x-t.x0+4)*sx,(z-t.z0-3)*sz);g.fill();
  }
  const mask=new T.CanvasTexture(g.canvas);
  const base=t.mesh.material,material=base.clone();
  material.onBeforeCompile=shader=>{
    shader.uniforms.shadeMask={value:mask};
    shader.uniforms.lakeTime=time;
    shader.vertexShader='varying vec2 groundXZ;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ngroundXZ=position.xz;');
    shader.fragmentShader=`varying vec2 groundXZ;
      uniform sampler2D shadeMask;
      uniform float lakeTime;
      float rawHash(vec2 p){
        vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float mottled(vec2 p){
        vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(rawHash(i),rawHash(i+vec2(1,0)),f.x),mix(rawHash(i+vec2(0,1)),rawHash(i+1.),f.x),f.y);
      }
    `+shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      vec2 q=groundXZ;
      vec3 lawn=diffuseColor.rgb;
      if(lawn.b>lawn.r*1.48 && lawn.b>lawn.g*1.07){
        float ripple=mottled(q*vec2(.61,3.9)+vec2(.2,lakeTime*.63))*.6
                    +mottled(q*vec2(.23,1.35)-vec2(lakeTime*.18,lakeTime*.47))*.4;
        vec3 water=mix(vec3(.026,.126,.184),vec3(.22,.45,.54),ripple);
        water+=smoothstep(.73,.9,ripple)*.55;
        diffuseColor.rgb=mix(water,lawn,smoothstep(16.,200.,vFogDepth));
      }else{
        float grass=.52+.47*mottled(q*.19)+.3*mottled(q*1.7);
        float fine=1.-smoothstep(7.,60.,vFogDepth);
        grass+=fine*(mottled(q*16.)-.5)*.47;
        if(lawn.r>.71 && lawn.g>.61 && lawn.b<.70)lawn=mix(lawn,vec3(.24,.234,.19),.78);
        diffuseColor.rgb=lawn*vec3(.78,.85,.78)*grass*texture2D(shadeMask,vMapUv).r;
      }
    `);
  };
  // The shader uses fog depth in both linear and exponential fog modes.
  t.mesh.material=material;
  return ()=>{
    base.map=material.map;t.mesh.material=base;mask.dispose();material.dispose();
  };
}

function verge(T, lane, ground, winter){
  const {nodes,rail,width,step}=lane;
  // Refill a bounded buffer of grasses and reflectors every 120 m.
  const pos=new T.BufferAttribute(new Float32Array(224*132*3),3).setUsage(T.DynamicDrawUsage);
  const col=new T.BufferAttribute(new Float32Array(pos.array.length),3).setUsage(T.DynamicDrawUsage);
  let index=0, last=-1;
  function triangle(a,b,c,color,shade){
    for(const p of [a,b,c])pos.setXYZ(index++,p[0],p[1],p[2]);
    let i=index-3;for(const k of [.66,.83,1.22])col.setXYZ(i++,color.r*k*shade,color.g*k*shade,color.b*k*shade);
  }
  const reed=new T.Color(winter?'#baae88':'#8d9349'),dry=new T.Color(winter?'#eee6cf':'#b7a161');
  const post=new T.Color('#dad4bd'),reflect=new T.Color('#ff9a2b');
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',pos);geo.setAttribute('color',col);
  const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));
  mesh.frustumCulled=false;
  mesh.userData.move=s=>{
    const bucket=Math.floor(s/(step*40));
    if(bucket===last)return;
    last=bucket;index=0;
    for(let i=Math.max(0,bucket*40-70);i<Math.min(nodes.length,bucket*40+154);i++){
      const rand=seedRandom(i*113+1430);
      const p=nodes[i];
      for(const sign of [-1,1]){
        for(let j=0;j<6;j++){
          const w=sign*(width-.17+rand()*.32), d=rand()*2-.8;
          const x=p.x-w*p.dz+d*p.dx,z=p.z+w*p.dx+d*p.dz;
          const y=p.deck-.15,h=(rail ? .22:.11)+rand()*.34;
          const color=rand()>.5?reed:dry;
          for(let k=-1;k<=1;k++){
            const offset=k*.13;
            triangle([x-.06,y,z-.05],[x+.07,y,z+.06],[x+offset,y+h,z+rand()*.18],color,.7+rand()*.4);
          }
        }
        if(!rail&&i%17===0){
          const w=sign*(width+.8),x=p.x-w*p.dz,z=p.z+w*p.dx,y=ground(x,z);
          const top=Math.max(p.deck,y)+1.05;
          for(const [lo,hi,color] of [[y-.2,top-.18,post],[top-.18,top,reflect]]){
            const a=[x-p.dz*.09,lo,z+p.dx*.09],b=[x+p.dz*.09,lo,z-p.dx*.09];
            const c=[a[0],hi,a[2]],d=[b[0],hi,b[2]];
            triangle(a,b,c,color,1);triangle(b,c,d,color,1);
          }
        }
      }
    }
    geo.setDrawRange(0,index);pos.needsUpdate=col.needsUpdate=true;
  };
  return mesh;
}

const cache=new WeakMap();
export function makeRideView(c,ride,ground,skin){
  const {THREE:T,camera,scene,controls,D,sky,tiles}=c, r=ride.r;
  const lane=buildLane(r,ground), still=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const speed=r.regional&&r.kind!=='car'?r.speed:{bike:5.8,train:12.5,boat:11,car:17.9}[r.kind];
  const label=r.regional ? r.n : {bike:'Rail bike',train:'Stourbridge Line',boat:'Lake Wallenpaupack',car:'Route '+r.id}[r.kind];
  const startTown={bike:'Hawley',train:'Honesdale',boat:'The dam',car:r.id==='6'?'Hawley':'Route 6'}[r.kind];
  const endTown={bike:'Lackawaxen River',train:'Hawley',boat:'Ledgedale',car:r.id==='6'?'Honesdale':'Greentown'}[r.kind];
  const hud=document.createElement('aside');hud.id='rideHUD';
  hud.innerHTML='<canvas width="224" height="224" aria-hidden="true"></canvas><div><b></b><span></span><small></small></div><strong></strong>';
  hud.querySelector('b').textContent=label;
  hud.querySelector('span').textContent=r.regional ? r.sub : startTown+' → '+endTown;
  const speedEl=hud.querySelector('strong'),miles=hud.querySelector('small');
  document.body.append(hud);document.body.classList.add('scenic');
  const credit=document.createElement('a');credit.href='https://www.openstreetmap.org/copyright';
  credit.target='_blank';credit.rel='noopener';credit.textContent='© OpenStreetMap contributors · USGS';hud.append(credit);
  const locate=locator(D,r,lane,hud.querySelector('canvas'));
  const assets=cache.get(scene)||{sky:skyDome(T),pine:canopy(T,true),leaf:canopy(T,false,false),siding:siding(T),seats:{}};
  cache.set(scene,assets);
  const winter=c.season()==='winter';
  if(winter&&!assets.bare)assets.bare=canopy(T,false,true);
  const model=r.canoe?'canoe':r.kind;
  const seat=assets.seats[model] ||= cockpit(T,model);
  const cycle=r.kind==='car'?(assets.seats.bike ||= cockpit(T,'bike')):null;
  const deck=lane.water?null:ribbon(T,lane,ground);
  const edge=lane.water?null:verge(T,lane,ground,winter);
  const detail=new Map(),time={value:0};
  // The dam and gorge have separate fine terrain above the main grid.
  const patches=c.groundMeshes.slice(1).map(mesh=>groundDetail(T,{mesh,x0:0,x1:1,z0:0,z1:1},time));
  const world=new T.Group();
  world.add(assets.sky,seat);if(cycle)world.add(cycle);if(deck)world.add(deck,edge);
  const oldFog=scene.fog,oldFar=c.farMat?.visible,showWater=skin?.visible;
  const fog=new T.FogExp2(0xdbe5df,lane.water ? .00072:.00135);
  const effectTiles=new Map();
  // Draw only visible terrain tiles for the moving lake surface. The full lake shader
  // normally processes the complete terrain grid regardless of camera direction.
  if(skin)skin.visible=false;
  if(c.farMat)c.farMat.visible=false;
  scene.add(world);scene.fog=fog;
  const shaded=new WeakSet();
  function dress(){
    for(const t of tiles){
      const active=detail.get(t);
      if(active&&active.group!==t.group){active.dispose();detail.delete(t);}
      if(t.group&&!shaded.has(t.group)){
        detail.set(t,{group:t.group,dispose:groundDetail(T,t,time)});
        shaded.add(t.group);
        for(const m of t.group.children){
          const type=m.userData.rideTree;
          if(type==null&&!m.userData.rideHouse)continue;
          m.userData.normalLook={material:m.material,geometry:m.geometry};
          if(type!=null){
            const tree=type===0?assets.pine:winter?assets.bare:assets.leaf;
            m.material=tree.material;m.geometry=tree.geometry;
          }else m.material=assets.siding;
        }
      }
      if(!showWater)continue;
      const x=camera.position.x,z=camera.position.z;
      const near=Math.max(t.x0-x,x-t.x1,t.z0-z,z-t.z1)<(lane.water?2100:700);
      if(near&&!effectTiles.has(t)){
        const fx=new T.Mesh(t.mesh.geometry,skin.material);fx.renderOrder=1;
        world.add(fx);effectTiles.set(t,fx);
      }
      if(!near&&effectTiles.has(t)){world.remove(effectTiles.get(t));effectTiles.delete(t);}
    }
  }
  const setView=mode=>{
    ride.view=mode;ride.yaw=0;ride.pitch=0;ride.first=true;ride.gyro=null;
    seat.visible=mode==='seat';if(cycle)cycle.visible=mode==='cycle';
    camera.fov=mode==='follow'?52:68;camera.near=mode==='follow'?2:.115;camera.far=lane.water?5100:2850;camera.updateProjectionMatrix();
  };
  let intro=still||ride.paused||ride.view==='follow'?0:2.65,age=0,stamp=-Infinity,oldText='';
  setView(ride.view);
  function update(dt){
    const {s,view}=ride;
    const cycling=view==='cycle'||r.kind==='bike';
    const velocity=view==='cycle'?6.2:speed;
    if(!ride.paused)age+=dt;
    intro=ride.paused?0:Math.max(0,intro-dt);
    const lift=ease(intro/2.65);
    const p=lane.at(s),a=lane.at(s-6),b=lane.at(s+12);
    const yaw=Math.atan2(a.x-b.x,a.z-b.z);
    const turn=clamp(a.dx*b.dz-a.dz*b.dx,-.55,.55);
    const lean=still||!cycling?0:turn*.12;
    const grade=clamp(Math.atan2(b.y-a.y,Math.hypot(b.x-a.x,b.z-a.z)),-.34,.34);
    const head=view!=='follow';
    const h=cycling?2.65:lane.water?2.35:lane.rail?5.7:2.18;
    const right=r.kind==='car'?(cycling?3.35:1.74):0;
    const bob=still?0:(lane.water ? .048:cycling ? .014:.006)*Math.sin(s*(lane.water ? .29:1.1));
    if(head){
      const x=p.x-right*p.dz,z=p.z+right*p.dx;
      const y=Math.max(p.y+h+bob,ground(x,z)+h*.83);
      const height=130*lift;
      camera.position.set(x-p.dx*height*.72,y+height,z-p.dz*height*.72);
      camera.rotation.set(grade-.102+ride.pitch-.64*lift,yaw-ride.yaw,-lean,'YXZ');
      // The bars stay attached to the vehicle when the rider turns their head.
      const active=view==='cycle'?cycle:seat;
      active.visible=lift<.006;
      active.position.set(x,y-bob*.68,z);
      active.rotation.set(grade-.102,yaw-turn*.065,still?0:-lean*1.25+Math.sin(s*.46)*(cycling ? .009:.003),'YXZ');
      const narrow=clamp((1.05-camera.aspect)/.61,0,1);
      // Move the instrument cluster away on narrow screens to keep the dial readable.
      active.translateZ(-.31*narrow);active.translateY(-.14*narrow);
      active.scale.x=1-.36*narrow;
      active.scale.y=1-.19*narrow;
      active.userData.speed?.(ride.paused?0:Math.round(velocity*2.23694));
    }
    const far=lane.at(s+285);
    controls.target.set(far.x,far.y,far.z);
    assets.sky.position.copy(camera.position);assets.sky.scale.setScalar(camera.far*.92);
    const dk=sky.dark();
    fog.color.set(0xdbe5df).lerp(targetColor,dk*.6);
    assets.sky.material.color.set(0xffffff).lerp(targetColor,dk*.6);
    time.value=showWater?age:0;deck?.userData.move(s);edge?.userData.move(s);dress();
    const now=performance.now();
    if(now-stamp>100){
      stamp=now;locate(s,p,yaw,now);
      const value=ride.paused?'Paused':Math.round(velocity*2.23694)+' mph';
      if(value!==oldText){speedEl.textContent=value;oldText=value;}
      const text=(s/1609.34).toFixed(1)+' of '+(r.L/1609.34).toFixed(1)+' mi';
      if(text!==miles.textContent)miles.textContent=text;
      const slider=document.getElementById('rdSeek');
      if(slider&&!slider.matches(':active')){
        slider.value=s;slider.setAttribute('aria-valuetext',text);
      }
    }
  }
  const targetColor=new T.Color('#697e9c');
  return {
    update,
    speed:()=>ride.view==='cycle'?6.2:speed,
    change(mode){intro=0;setView(mode);},
    destroy(){
      scene.remove(world);scene.fog=oldFog;
      for(const entry of detail.values())entry.dispose();
      for(const restore of patches)restore();
      if(edge){edge.geometry.dispose();edge.material.dispose();}
      if(c.farMat)c.farMat.visible=oldFar;
      if(skin)skin.visible=showWater;
      for(const t of tiles)if(t.group)for(const m of t.group.children){
        const normal=m.userData.normalLook;if(!normal)continue;
        m.geometry=normal.geometry;m.material=normal.material;delete m.userData.normalLook;
      }
      if(deck)for(const m of deck.children){m.geometry.dispose();m.material.map?.dispose();m.material.dispose();}
      world.clear();hud.remove();document.body.classList.remove('scenic');
    }
  };
}
