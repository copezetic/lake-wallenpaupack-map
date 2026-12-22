import { collect } from './sales-core.js';
const root='https://wallymap-sales.dewitt-bf3.workers.dev';
const token=process.env.WALLYMAP_SALES_PUBLISH;
if(!token)throw Error('Missing publish key');
async function post(path,payload){
  const res=await fetch(root+path,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
    body:JSON.stringify(payload),redirect:'error',signal:AbortSignal.timeout(30000)});
  if(!res.ok)throw Error(path+' refused ('+res.status+')');
  return res.json();
}
const listings=await collect(process.env.WALLYMAP_RENTCAST,async page=>{
  const {calls}=await post('/reserve',{page});
  console.log('Reserved request',calls,'of 39');
});
const {count}=await post('/publish',listings);
if(count!==listings.length)throw Error('Publish count mismatch');
console.log('Published',count,'listings');
