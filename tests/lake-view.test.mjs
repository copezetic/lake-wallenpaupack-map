import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {lakeFrame,lakeMaterials} from '../docs/lake-view.js';
const data=JSON.parse(readFileSync(new URL('../docs/lake-data.json',import.meta.url)));
const shore=data.water.find(w=>w.n==='Lake Wallenpaupack').o;
for(const [label,width,height,top,bottom] of [
  ['desktop with guide',940,757,215,88],['desktop full',1440,757,215,88],
  ['tablet with guide',588,768,250,88],['phone portrait',390,844,238,111],
  ['small phone',320,667,246,111],['wide monitor',2048,1080,215,88]
]){
  test('opening camera fits every Lake Wallenpaupack bank on '+label,()=>{
    const {x,z,pol,az,d}=lakeFrame(shore,width,height,top,bottom);
    assert.ok(d>11500&&d<64000);
    const f=height/(2*Math.tan(16*Math.PI/180));
    for(const [u,v] of shore){
      const across=(u-x)*Math.cos(az)-(v-z)*Math.sin(az);
      const toward=(u-x)*Math.sin(az)+(v-z)*Math.cos(az);
      const scale=f/(d-toward*Math.sin(pol));
      const px=width/2+scale*across,py=height/2+scale*toward*Math.cos(pol);
      assert.ok(px>width*.09&&px<width*.91);
      assert.ok(py>=top-.01&&py<=height-bottom+.01);
    }
  });
}
test('lite map skips forest texture and shading',()=>{
  const lite=lakeMaterials({MeshBasicMaterial:class{constructor({map}){this.map=map;}}},true);
  const m=lite.material('overview');
  assert.equal(m.map,'overview');
  assert.equal(m.onBeforeCompile,undefined);
});
