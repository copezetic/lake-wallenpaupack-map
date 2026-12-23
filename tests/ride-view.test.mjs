import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildLane} from '../docs/ride-view.js';

const load=name=>JSON.parse(readFileSync(new URL('../docs/'+name,import.meta.url)));
const {meta:m}=load('lake-data.json');
const {boat,drives,rail}=load('rides.json');
function route(data,kind){
  const points=data.p.map(([lat,lon])=>[(lon-m.lon0)*m.kx,(m.lat0-lat)*m.kz]);
  const d=[0];
  for(let i=1;i<points.length;i++)d.push(d[i-1]+Math.hypot(...points[i].map((v,j)=>v-points[i-1][j])));
  let k=1;
  return {L:d.at(-1),kind,points,at(s){
    while(k>1&&s<d[k-1])k--;
    while(k<d.length-1&&s>d[k])k++;
    return points[k-1].map((v,i)=>v+(points[k][i]-v)*(s-d[k-1])/(d[k]-d[k-1]||1));
  }};
}
for(const [src,kind] of [[boat,'boat'],[rail,'bike'],[rail,'train'],...drives.map(d=>[d,'car'])]){
  test('ride deck follows the mapped route for '+kind+' '+src.n,()=>{
    const r=route(src,kind);
    const terrain=(x,z)=>45+6*Math.cos(x/83)+4*Math.sin(z/39);
    const lane=buildLane(r,terrain);
    assert.equal(lane.rail,kind==='bike'||kind==='train');
    for(const [s,[x,z]] of [[-2,r.points[0]],[r.L+7,r.points.at(-1)]]){
      const p=lane.at(s);
      assert(Math.hypot(p.x-x,p.z-z)<1e-6);
    }
    for(const p of lane.nodes){
      assert(Number.isFinite(p.deck)&&Math.hypot(p.dx,p.dz)>.99);
      for(const w of lane.water?[0]:[-lane.width,0,lane.width])
        assert(p.deck>=terrain(p.x-w*p.dz,p.z+w*p.dx));
    }
    for(let s=0;s<r.L;s+=2.5){
      const p=lane.at(s),q=lane.at(s+1);
      assert(Math.hypot(p.x-q.x,p.z-q.z)<1.09);
      assert(Number.isFinite(p.y));
    }
  });
}
test('short rides, sharp corners and backward seeks stay finite',()=>{
  for(const L of [2,3,9,46.7]){
    const lane=buildLane({kind:'car',L,at:s=>[Math.min(5,s),Math.max(0,s-5)]},()=>1);
    for(const s of [L,L*.7,-10,0,L*2])assert(Object.values(lane.at(s)).every(Number.isFinite));
  }
});
