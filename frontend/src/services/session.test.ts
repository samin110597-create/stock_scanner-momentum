import {it,expect} from 'vitest';
import {rankScore,context} from './session.mjs';
it('requires an eligible session and map for the experimental rank',()=>{
  const t=Date.parse('2026-12-23T15:00Z');
  const record={quote:{symbol:'ABC',price:105,as_of:t/1000-1,provider:'fixture'},
    map:{ticker:'ABC',spot:104,updated:new Date(t-15000).toISOString(),totalGex:2,truncated:false,
      strikes:[{k:99,g:-2},{k:100,g:3},{k:105,g:1}]}};
  const a=context('ABC',record,102,t);
  expect(rankScore(10,a.pressure,a.move)).toBeLessThan(10);
  record.map.truncated=true;
  expect(context('ABC',record,102,t).pressure).toBeNull();
  expect(context('ABC',record,102,t+91000).move).toBeNull();
});
