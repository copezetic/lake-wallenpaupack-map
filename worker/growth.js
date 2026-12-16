const sources = new Set(['facebook','instagram','google','email','rental','agent','business','qr','direct','other']);
const actions = new Set(['entry','map','weekend','event_map','event_open','place','place_page','phone','outbound','email_click','advertise','ad_contact']);
const count = (db,day,source,action) => db.prepare(
  'INSERT INTO growth(day,source,action,n) VALUES (?,?,?,1) ON CONFLICT(day,source,action) DO UPDATE SET n=n+1'
).bind(day,source,action);
const page = body => new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>This Weekend at Wally</title><style>body{margin:10vh auto;padding:20px;max-width:480px;background:#f6f0e2;color:#183b48;font:17px/1.5 system-ui}h1{font:700 34px Georgia}button{background:#ae4118;border:0;color:white;padding:14px 22px;border-radius:30px;font-weight:700}a{color:#973811}</style>
<h1>This Weekend at Wally</h1>${body}<p><a href="https://wallymap.com/guide/this-weekend.html">Visit WallyMap</a></p></html>`,
  {headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'"}});
export async function remove(request, db, token) {
  if (!/^[0-9a-f]{64}$/.test(token)) return new Response('Invalid link',{status:400});
  // Link scanners can open a GET. Only an explicit POST removes a subscriber.
  if(request.method==='GET') return page('<p>Stop receiving weekly picks from WallyMap?</p><form method="post"><button>Unsubscribe</button></form>');
  if(request.method!=='POST') return new Response(null,{status:405});
  await db.prepare('DELETE FROM weekly_list WHERE token=?').bind(token).run();
  return page('<p>This subscription is no longer active.</p>');
}
export async function receive(request, env, path, day, now) {
  const headers={'Access-Control-Allow-Origin':request.headers.get('Origin'),'Vary':'Origin','Cache-Control':'no-store'};
  const result=status=>new Response(null,{status,headers});
  if (+request.headers.get('Content-Length')>1500) return result(413);
  const text=await request.text();
  if(text.length>1500) return result(413);
  const db=env.DB;
  if(path==='/growth') {
    let data;
    try { data=JSON.parse(text); } catch { return result(400); }
    if(!sources.has(data?.source)||!actions.has(data?.action)) return result(400);
    await count(db,day,data.source,data.action).run();
    return result(204);
  }
  const form=new URLSearchParams(text), email=(form.get('email')||'').trim().toLowerCase();
  const source=sources.has(form.get('source'))?form.get('source'):'other';
  const success=()=>request.headers.get('Sec-Fetch-Mode')==='navigate'?page('<p>You’re on the list. Watch for our Thursday email.</p>'):result(204);
  if(form.get('website')) return success();
  if(email.length>254 || !/^[a-z0-9_+.'%-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(email) || email.includes('..') || email.startsWith('.') || email.includes('.@')) return result(400);
  if(!env.STATS_KEY) return result(503);
  // Short-lived daily abuse limit, no raw address or IP in the counters.
  const bytes=new TextEncoder().encode([env.STATS_KEY,day,request.headers.get('CF-Connecting-IP')].join('|'));
  const bucket=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))).slice(0,16).join('-');
  const limit=await db.prepare('INSERT INTO signup_limits VALUES (?,?,1) ON CONFLICT(day,bucket) DO UPDATE SET n=n+1 RETURNING n').bind(day,bucket).first();
  if(limit.n>12) return result(429);
  const token=(crypto.randomUUID()+crypto.randomUUID()).replaceAll('-','');
  await db.batch([
    db.prepare('DELETE FROM signup_limits WHERE day < ?').bind(day),
    db.prepare('INSERT OR IGNORE INTO weekly_list(email,token,joined,source,consent) VALUES (?,?,?,?,?)')
      .bind(email,token,new Date(now).toISOString(),source,'weekly-v1'),
    db.prepare("INSERT INTO growth SELECT ?,?,'signup',1 WHERE EXISTS(SELECT 1 FROM weekly_list WHERE token=?) ON CONFLICT(day,source,action) DO UPDATE SET n=n+1").bind(day,source,token)
  ]);
  return success();
}
