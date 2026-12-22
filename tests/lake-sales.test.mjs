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

import {saleMedia} from '../docs/lake-sales.js';
import {readFileSync} from 'node:fs';
test('only an exact, current MLS and listing ID pair unlocks a photo or tour',()=>{
  const h={...a,id:'p1'};
  const idx={AB12:{id:'p1',tour:'abcdef12345',gallery:'https://www.chantre.com/sales/detail/1/listing',photos:[{src:'/img/sale-photos/house.webp',alt:'Porch',credit:'Agent'}]}};
  const result=saleMedia(h,idx);
  assert.equal(result.photos.length,1);
  assert.equal(result.tour,'abcdef12345');
  assert.deepEqual(saleMedia({...h,id:'p2'},idx),{});
  assert.deepEqual(saleMedia({...h,mls:'ZZ12'},idx),{});
  assert.deepEqual(saleMedia(h,{}),{});
  assert.deepEqual(saleMedia(h,{AB12:{id:'p1',tour:'untrusted',gallery:'javascript:alert(1)',photos:[{src:'https://invalid.com/sample.jpg'}]}}),{gallery:'',tour:'',photos:[]});
});
test('photo and tour filters combine with existing property filters',()=>{
  const images=[{...a,gallery:'link'},b,{...c,gallery:'link',tour:'tour-id'}];
  assert.deepEqual(filtered(images,{media:'gallery'}),[images[0],images[2]]);
  assert.deepEqual(filtered(images,{media:'tour'}),[images[2]]);
  assert.deepEqual(filtered(images,{media:'gallery',beds:'2'}),[images[0]]);
});
test('brokerage gallery destinations match their MLS numbers',()=>{
  const entries=JSON.parse(readFileSync(new URL('../docs/sale-media.json',import.meta.url)));
  for(const [mls,m] of Object.entries(entries)){
    const result=saleMedia({mls,id:m.id},entries);
    assert(result.gallery || result.photos.length>0 || result.tour);
    if(m.gallery)assert(result.gallery.toLowerCase().replaceAll('-','').includes(mls.toLowerCase().replaceAll('-','')));
    if(m.tour)assert.equal(result.tour,m.tour);
  }
});
