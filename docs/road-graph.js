export function roadGraph(D){
const G = new Map();                       // "x,z" -> {x, z, e:[{to, len, w, name}]}
(function buildGraph(){
  const node = (x, z) => { const k = x.toFixed(1) + ',' + z.toFixed(1); let n = G.get(k); if (!n){ n = {k, x, z, e: []}; G.set(k, n); } return n; };
  for (const r of D.roads){
    if (r.k === 'trail') continue;
    const cost = r.k === 'hwy' ? 0.7 : r.k === 'main' ? 0.8 : 1;
    for (let i = 1; i < r.p.length; i++){
      const a = r.p[i-1], b = r.p[i], L = Math.hypot(b[0]-a[0], b[1]-a[1]), parts = Math.max(1, Math.ceil(L / 25));
      let prev = node(a[0], a[1]);
      for (let s = 1; s <= parts; s++){
        const cur = s === parts ? node(b[0], b[1]) : node(a[0] + (b[0]-a[0]) * s / parts, a[1] + (b[1]-a[1]) * s / parts);
        const len = L / parts; prev.e.push({to: cur, len, w: len * cost, name: r.n}); cur.e.push({to: prev, len, w: len * cost, name: r.n}); prev = cur;
      }
    }
  }
})();
function nearestNode(x, z, namedOnly){
  let best = null, bd = Infinity;
  for (const n of G.values()){ const d = (n.x-x)**2 + (n.z-z)**2; if (d < bd && (!namedOnly || n.e.some(e => e.name))){ bd = d; best = n; } }
  return best;
}
function shortest(a, b){
  const dist = new Map([[a, 0]]), prev = new Map(), done = new Set(), heap = [[0, a]];
  const push = it => { heap.push(it); let i = heap.length - 1; while (i > 0){ const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length){ heap[0] = last; let i = 0; for (;;){ let l = 2*i+1, r = l+1, m = i;
    if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  while (heap.length){
    const [d, n] = pop(); if (done.has(n)) continue; done.add(n); if (n === b) break;
    for (const e of n.e){ const nd = d + e.w; if (nd < (dist.get(e.to) ?? Infinity)){ dist.set(e.to, nd); prev.set(e.to, {n, e}); push([nd, e.to]); } }
  }
  if (!prev.has(b) && a !== b) return null;
  const legs = []; let c = b; while (c !== a){ const p = prev.get(c); legs.unshift({from: p.n, to: c, e: p.e}); c = p.n; }
  return legs;
}
return {nearestNode,shortest};
}
