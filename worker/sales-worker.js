import { DurableObject } from 'cloudflare:workers';
import { checkBudget } from './sales-core.js';

export class LakeSales extends DurableObject {
  reserve(page){
    return this.ctx.storage.transaction(async tx=>{
      const calls=checkBudget((await tx.get('daily-calls'))||[],Date.now(),page);
      await tx.put('daily-calls',calls);
      return calls.length;
    });
  }
  async publish(listings){
    const s=this.ctx.storage;
    const previous=await s.get('size');
    if(!Array.isArray(listings)||!listings.length||listings.length>1500||
      listings.length<(previous||0)*.5||new Set(listings.map(h=>h.id)).size!==listings.length||
      listings.some(h=>!h.id||!h.addr||!(h.mi>=0 && h.mi<=5)||!(h.lat>41 && h.lat<42 && h.lon>-76 && h.lon<-74)))
      throw Error('Invalid batch');
    const updated=Date.now(), snapshot=JSON.stringify({updated:new Date(updated).toISOString(),listings});
    const chunks=Math.ceil(snapshot.length/30000);
    const values={chunks,size:listings.length,updated};
    for(let i=0;i<chunks;i++)values['part'+i]=snapshot.slice(i*30000,(i+1)*30000);
    await s.put(values);
    return listings.length;
  }
  async read(){
    const s=this.ctx.storage;
    return s.transaction(async tx=>{
      const updated=await tx.get('updated'), n=await tx.get('chunks');
      if(!updated || !n || Date.now()-updated>216*3600000)return null;
      const keys=Array.from({length:n},(_,i)=>'part'+i);
      const parts=await tx.get(keys);
      if(parts.size!==n)throw Error('Incomplete snapshot');
      return keys.map(k=>parts.get(k)).join('');
    });
  }
}
const store=env=>env.INVENTORY.get(env.INVENTORY.idFromName('lake-v1'));
const origins=new Set(['https://wallymap.com','https://www.wallymap.com','http://localhost:8768','http://127.0.0.1:8768']);
export default {
  async fetch(req,env){
    const origin=req.headers.get('Origin'),path=new URL(req.url).pathname;
    if(req.method==='POST' && env.PUBLISH_KEY && req.headers.get('Authorization')==='Bearer '+env.PUBLISH_KEY){
      try{
        if(path==='/reserve')return Response.json({calls:await store(env).reserve((await req.json()).page)});
        if(path==='/publish')return Response.json({count:await store(env).publish(await req.json())});
      }catch{return new Response('Budget or validation rejected',{status:409});}
    }
    if(req.method!=='GET'||path!=='/sales'||!origins.has(origin))
      return new Response('Not found',{status:404});
    const headers={'Content-Type':'application/json','Access-Control-Allow-Origin':origin,
      'X-Robots-Tag':'noindex, noarchive','Vary':'Origin','Cache-Control':'private, max-age=300'};
    const limit=await env.READ_LIMIT.limit({key:req.headers.get('CF-Connecting-IP')||'unknown'});
    if(!limit.success)return new Response('{}',{headers,status:429});
    const data=await store(env).read();
    if(data)return new Response(data,{headers});
    return new Response('{}',{headers:{...headers,'Cache-Control':'no-store'},status:503});
  }
};
