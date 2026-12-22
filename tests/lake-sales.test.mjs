import test from 'node:test';
import assert from 'node:assert/strict';
import {filtered} from '../docs/lake-sales.js';
const a={addr:'1 Main St, Testville',town:'Testville',zip:'18428',mls:'AB12',type:'Single Family',beds:3,price:450000,mi:1,listed:'2026-10-01'};
const b={...a,addr:'2 Main St, Testville',mls:'CD34',type:'Land',beds:null,price:45000,mi:2,listed:'2026-11-14'};
const c={...a,addr:'3 Main St, Testville',mls:'EF56',type:'Condo',beds:1,price:300000,mi:4.5,listed:'2026-10-05'};
const rows=[b,c,a];
test('shoreline limits include their boundary',()=>{
  assert.deepEqual(filtered(rows,{range:'2'}),[a,b]);
  assert.deepEqual(filtered(rows,{range:'1'}),[a]);
});
test('price, beds, property type and search work together',()=>{
  assert.deepEqual(filtered(rows,{min:'450000',max:'450000',beds:'3',kind:'homes',q:'ab12'}),[a]);
  assert.deepEqual(filtered(rows,{kind:'Land'}),[b]);
  assert.deepEqual(filtered(rows,{kind:'homes',q:'18428'}),[a,c]);
  assert.deepEqual(filtered(rows,{beds:'4'}),[]);
  assert.deepEqual(filtered(rows,{q:'2 MAIN'}),[b]);
});
test('sorting never mutates the unfiltered feed',()=>{
  assert.deepEqual(filtered(rows,{order:'new'}),[b,c,a]);
  assert.deepEqual(filtered(rows,{order:'high'}),[a,c,b]);
  assert.deepEqual(filtered(rows,{order:'low'}),[b,c,a]);
  assert.deepEqual(rows,[b,c,a]);
});
