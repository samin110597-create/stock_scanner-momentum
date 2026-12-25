import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { stockCache } from './database';
import { fetchHistoricalData, lastDataSource, validateOHLCV } from './stockApi';

vi.mock('./database', () => ({stockCache:{
  getCachedData:vi.fn(async()=>null),setCachedData:vi.fn(async()=>undefined)
}}));

const end = Date.parse('2026-01-06T21:00:00Z');
const rows = Array.from({length:55},(_,i)=>({
  t:new Date(end-(54-i)*86400000).toISOString().slice(0,10),
  o:100,h:101,l:99,c:100,v:12500
}));
const bars = rows.map(r=>({date:r.t,open:r.o,high:r.h,low:r.l,close:r.c,volume:r.v}));
const payload = (data:unknown,ok=true)=>({ok,status:ok?200:503,json:async()=>data});
function wire(history:unknown,saved:unknown=null) {
  vi.stubGlobal('fetch',vi.fn(async (u:string)=>{
    if (u.includes('calendar.json')) return payload({sessions:{'2026-01-06':[0,end/1000]}});
    if (u.includes('stockanalysis')) return payload(history);
    if (u.includes('/raw/')) return payload(saved);
    return payload(null,false);
  }));
}
beforeEach(()=>{vi.useFakeTimers();vi.setSystemTime(end+1800000);});
afterEach(()=>{vi.unstubAllGlobals();vi.useRealTimers();vi.clearAllMocks();});

it('uses completed public history when Yahoo is down even if the cache write fails',async()=>{
  vi.mocked(stockCache.setCachedData).mockRejectedValueOnce(new Error('no space'));
  wire({data:[{...rows[0],t:'2026-01-07'}, ...[...rows].reverse()]});
  expect(await fetchHistoricalData('nvda')).toEqual(bars);
  expect(lastDataSource).toBe('stock-analysis');
});
it('rejects malformed and duplicate bars',()=>{
  for(const changes of [{volume:NaN},{high:90},{low:0},{date:bars[0].date},{close:Infinity}])
    expect(validateOHLCV([...bars.slice(0,-1),{...bars[54],...changes}])).toBe(false);
});
it('does not replace a missing session with data from another ticker',async()=>{
  wire({data:rows.slice(0,-1)},{symbol:'OTHER',timeframes:{'1D':{status:'COMPLETED BAR',quality:'PASS',bars}}});
  expect(await fetchHistoricalData('NVDA')).toBeNull();
  expect(lastDataSource).toBe('unavailable');
});
it('recovers from validated Q-State data when both direct feeds fail',async()=>{
  wire(null,{symbol:'NVDA',timeframes:{'1D':{status:'COMPLETED BAR',quality:'PASS',
    bars:bars.map(b=>({...b,complete:true,end_ts:Date.parse(b.date)/1000+75600}))}}});
  expect(await fetchHistoricalData('NVDA')).toHaveLength(55);
  expect(lastDataSource).toBe('qstate');
});
