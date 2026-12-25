import { useEffect, useState } from 'react';
import { context, rankScore, sample, sessionAt, stamp, type Snapshot } from '../services/session.mjs';
import type { StockMetrics } from '../utils/calculations';

// Keep the daily score and model history immutable. The new rank is a separate comparison.
export function useSessionRanks(results:StockMetrics[]) {
  const [book,setBook] = useState<Record<string,Snapshot>>({});
  const [now,setNow] = useState(()=>Date.now());
  useEffect(()=>{
    let alive=true, cursor=0;
    const next = async () => {
      if (!alive || !results.length || document.hidden) return;
      const ss=sessionAt(Date.now());
      if (ss.off) return;
      const symbol=results[cursor++%results.length].symbol;
      const value=await sample(symbol);
      if (alive && value) setBook(b=>({...b,[symbol]:value}));
    };
    void next();
    // Bound requests on free plans. Old rows age out independently of refreshes.
    const timer=setInterval(()=>void next(),Math.max(3100,Math.ceil(30000/Math.max(1,results.length))));
    const clock=setInterval(()=>setNow(Date.now()),2000);
    document.addEventListener('visibilitychange',next);
    return ()=>{alive=false;clearInterval(timer);clearInterval(clock);document.removeEventListener('visibilitychange',next)};
  },[results]);
  const ss=sessionAt(now);
  const rows=results.map(stock=>{
    const x=context(stock.symbol,book[stock.symbol],stock.price,now);
    const recent=x.q && !x.q.old;
    const lag=Date.parse(ss.day)-Date.parse(stock.date);
    const score=lag>0 && lag<=4*86400000 ? rankScore(stock.score,x.pressure,x.move) : null;
    return {symbol:stock.symbol,score,quote:recent && x.q ? '$'+x.q.price.toFixed(2)+' · '+x.q.source+' · '+stamp(x.q.t) : 'No recent quote',
      map:x.g ? (x.g.old?'Historical':x.g.partial?'Partial':'Sampled')+' · '+stamp(x.g.t) : 'No map'};
  });
  const order=rows.filter(r=>r.score!==null).sort((a,b)=>Number(b.score)-Number(a.score)).map(r=>r.symbol);
  return {session:ss.name, rows:new Map(rows.map(r=>[r.symbol,{...r,rank:order.indexOf(r.symbol)+1}]))};
}
