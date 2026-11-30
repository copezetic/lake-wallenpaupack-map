// Local stand-in for Cloudflare: node worker/local.mjs  ->  http://localhost:8790 with an in-memory store
import http from 'node:http'; import { handle } from './gas-worker.js';
const store = new Map(), env = {GAS: {get: async k => store.get(k) ?? null, put: async (k, v) => { store.set(k, v); }}};
http.createServer(async (q, s) => { const chunks = []; for await (const c of q) chunks.push(c);
  const r = await handle(new Request('http://localhost:8790/', {method: q.method, headers: q.headers, body: ['GET', 'HEAD', 'OPTIONS'].includes(q.method) ? undefined : Buffer.concat(chunks)}), env);
  s.writeHead(r.status, Object.fromEntries(r.headers)); s.end(await r.text()); }).listen(8790, '127.0.0.1');
