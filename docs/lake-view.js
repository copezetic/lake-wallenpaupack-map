// Fit the actual shoreline in the unobstructed area, including perspective on
// the near shore. Coordinates are relative to the centre of the visible map.
export function lakeFrame(ring, width, height, top, bottom, fov=32){
  const aspect=width/height;
  const az=Math.max(-.78,Math.min(.42,(aspect-1.14)*.99));
  const pol=aspect<.8 ? .69 : .87;
  const ca=Math.cos(az),sa=Math.sin(az),cp=Math.cos(pol),sp=Math.sin(pol);
  const focal=.5*height/Math.tan(fov*Math.PI/360);
  const side=.405*width/focal;
  const edge=py=>(py-height/2)/(cp*focal+sp*(py-height/2));
  const y0=edge(Math.min(.40*height,top)),y1=edge(Math.max(.63*height,height-bottom));
  let lo=Infinity,hi=-Infinity,left=Infinity,right=-Infinity;
  for(const [x,z] of ring){
    const u=x*ca-z*sa,v=x*sa+z*ca;
    lo=Math.min(lo,v); hi=Math.max(hi,v);
    left=Math.min(left,u-side*v*sp);right=Math.max(right,u+side*v*sp);
  }
  // First satisfy vertical limits, then widen for the closest banks as necessary.
  const depth=(right-left)/(2*side);
  const d=Math.max((hi-lo)/(y1-y0),(depth-lo*sp)/(1-y0*sp));
  const center=Math.max(hi-d*y1, Math.min(lo-d*y0,Math.max((hi+lo-d*(y0+y1))/2,(depth-d)/sp)));
  const across=(left+right)/2;
  return {x:across*ca+center*sa,z:center*ca-across*sa,az,pol,d};
}

// A fixed seamless texture keeps groups of trees, sunlit crowns and ripples
// anchored to the map. One small texture is shared by every ground tile.
function woodland(T){
  const n=512,data=new Uint8Array(n*n*4);
  let seed=819;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const grid=Float32Array.from({length:n*n},rand);
  function noise(x,y,size){
    const k=size-1;
    x*=size/n;y*=size/n;
    const i=x|0,j=y|0,u=x-i,v=y-j;
    const a=u*u*(3-2*u),b=v*v*(3-2*v);
    const r=j*size,t=((j+1)&k)*size,h=(i+1)&k;
    return (grid[r+i]*(1-a)+grid[r+h]*a)*(1-b)+(grid[t+i]*(1-a)+grid[t+h]*a)*b;
  }
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const j=(y*n+x)*4;
    data[j]=255*(.48*noise(x,y,8)+.32*noise(x,y,16)+.2*noise(x,y,32));
    data[j+1]=255*(.5*noise(x,y,64)+.33*noise(x,y,128)+.17*rand());
    data[j+2]=255*rand();

  }
  // Pack overlapping, sunlit tree crowns in the spare channel. The highest
  // branch wins where two crowns meet, including across the texture seam.
  const heights=new Float32Array(n*n);
  for(let k=0;k<5300;k++){
    const x=rand()*n,y=rand()*n,r=2.4+rand()*5,h=rand()*.65;
    for(let j=Math.floor(y-r);j<=y+r;j++)for(let i=Math.floor(x-r);i<=x+r;i++){
      const u=(i-x)/r,v=(j-y)/r,t=1-u*u-v*v;
      if(t<=0)continue;
      const pos=(j&(n-1))*n+(i&(n-1)),z=Math.sqrt(t);
      const top=h+z+grid[pos]*.18;
      if(top<=heights[pos])continue;
      heights[pos]=top;
      data[pos*4+3]=Math.min(255,35+138*Math.max(0,.71*z-.5*(u+v))+h*62+grid[pos]*35);
    }
  }
  const texture=new T.DataTexture(data,n,n);
  texture.wrapS=texture.wrapT=T.RepeatWrapping;
  texture.magFilter=T.LinearFilter;
  texture.minFilter=T.LinearMipmapLinearFilter;
  texture.generateMipmaps=true;
  texture.needsUpdate=true;
  return texture;
}

export function lakeMaterials(T,lite){
  const distance={value:26000},season={value:0},groves={value:lite?null:woodland(T)};
  function shade(shader){
    Object.assign(shader.uniforms,{groves,viewRange:distance,leafSeason:season});
    shader.vertexShader='varying vec3 land;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nland=position;');
    shader.fragmentShader='varying vec3 land;\nuniform sampler2D groves;\nuniform float viewRange,leafSeason;\n'+
      shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      float high=smoothstep(3100.,9800.,viewRange);
      if(high>0.){
        vec3 base=diffuseColor.rgb;
        vec2 p=land.xz;
        vec4 n=texture2D(groves,p/6240.);
        vec4 fine=texture2D(groves,p/2530.+.34);
        float stands=n.r*.69+fine.r*.31;
        float sun=clamp((base.g-.18)*2.68,.34,1.67);
        vec3 result=base;
        if(base.b>base.r*1.25 && base.b>base.g*1.06){
          float glint=texture2D(groves,p*vec2(.00006,.00033)).g;
          float bank=smoothstep(.32,.60,base.g);
          result=mix(vec3(.014,.139,.233),vec3(.031,.394,.405),bank);
          result+=vec3(.015,.073,.09)*(n.r+glint-.95);
        }else if(base.b<.55 && base.g>base.b*1.32){
          float slope=smoothstep(.27,.68,stands+.08*(n.g-.5)+.16*(fine.g-.5));
          float crown=mix(fine.a,n.a,smoothstep(7000.,23400.,viewRange));
          float tops=.25+1.32*crown+.58*(n.g-.5)+.4*(fine.g-.5)+.22*(n.b-.5);
          vec3 pine=vec3(.024,.092,.066),oak=vec3(.14,.265,.09);
          if(leafSeason==1.){
            pine=vec3(.027,.116,.073);
            oak=mix(vec3(.37,.082,.018),vec3(.71,.363,.052),smoothstep(.29,.66,fine.r));
          }
          vec3 trees=mix(pine,oak,slope)*tops;
          vec3 grass=vec3(.284,.371,.139)*(.82+.36*fine.g);
          float clearing=1.-smoothstep(.18,.35,stands);
          float road=smoothstep(.295,.485,base.b);
          result=mix(mix(trees,grass,clearing)*sun,base*.82,road);
        }else if(leafSeason==2. && base.b>.52 && base.b<base.g){
          result=base*vec3(.83,.91,.96)*(.58+.64*n.a+.12*n.g);
        }
        float haze=smoothstep(.84,1.44,length(cameraPosition-land)/viewRange);
        result=mix(result,vec3(.51,.66,.74),haze*.25);
        diffuseColor.rgb=mix(base,result,high);
      }
    `);
  }
  return {
    material(map){
      const m=new T.MeshBasicMaterial({map});
      if(!lite)m.onBeforeCompile=shade;
      return m;
    },
    update(d,s){distance.value=d;season.value=s==='winter'?2:s==='fall'?1:0;}
  };
}
