// Estimate and optionally draw a leg on the region's own road graph.
export function roadPreview({nearestNode, shortest, clearRoute, paintRoad, frameOn}) {
  const roadNodes = new Map(), estimates = new Map();
  function snapRoad(p){
    const key=p.x+','+p.z;
    if(!roadNodes.has(key)){
      const n=nearestNode(p.x,p.z);
      roadNodes.set(key,n && Math.hypot(n.x-p.x,n.z-p.z)<450?n:null);
    }
    return roadNodes.get(key);
  }
  return (from,to,draw=false)=>{
    const a=snapRoad(from), b=snapRoad(to);
    if(!a||!b||a===b) return null;
    const key=a.k+'>'+b.k;
    if(!draw && estimates.has(key)) return estimates.get(key);
    const path=shortest(a,b);
    const result=path?{metres:path.reduce((s,l)=>s+l.e.len,0),
      minutes:path.reduce((s,l)=>s+l.e.len*60/(l.e.w/l.e.len<.75?80000:l.e.w/l.e.len<.9?50000:30000),0)}:null;
    estimates.set(key,result);
    if(draw&&path){
      clearRoute();
      const points=[a,...path.map(l=>l.to)];
      paintRoad(points.map(n=>[n.x,n.z]));
      frameOn(points);
    }
    return result;
  };
}
