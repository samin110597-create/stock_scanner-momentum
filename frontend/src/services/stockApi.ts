import type { OHLCV } from '../utils/calculations';
import { stockCache } from './database';

export type DataSource = 'yahoo' | 'stock-analysis' | 'qstate' | 'cache' | 'unavailable';
export let lastDataSource: DataSource = 'unavailable';
export const isDemoMode = false;

export interface StockUniverse {
  id: string;
  name: string;
  symbols: string[];
  isCustom?: boolean;
}

async function fetchFromYahoo(symbol: string, range: string = '1y'): Promise<OHLCV[] | null> {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${symbol}?interval=1d&range=${range}`;
  
  try {
    const response = await fetch(url, { credentials:'omit', signal:AbortSignal.timeout(5500) });
    
    if (!response.ok) {
      console.warn(`[Yahoo] HTTP ${response.status} for ${symbol}`);
      return null;
    }
    
    const data = await response.json();
    
    if (!data.chart?.result?.[0]) {
      console.warn(`[Yahoo] No data for ${symbol}`);
      return null;
    }
    
    const result = data.chart.result[0];
    if (result.meta?.symbol?.toUpperCase()!==symbol || (result.meta.currency && result.meta.currency!=='USD')) return null;
    const timestamps: number[] = result.timestamp || [];
    const quote = result.indicators?.quote?.[0] as { open: (number | null)[]; high: (number | null)[]; low: (number | null)[]; close: (number | null)[]; volume: (number | null)[] } | undefined;
    
    if (!quote || !timestamps.length) return null;
    
    const ohlcv: OHLCV[] = [];
    
    for (let j = 0; j < timestamps.length; j++) {
      const date = new Date(timestamps[j] * 1000);
      const open = quote.open?.[j];
      const high = quote.high?.[j];
      const low = quote.low?.[j];
      const close = quote.close?.[j];
      const volume = quote.volume?.[j];
      
      if (open == null || high == null || low == null || close == null || volume == null) continue;
      
      ohlcv.push({
        date: date.toISOString().split('T')[0],
        open,
        high,
        low,
        close,
        volume,
      });
    }
    
    if (ohlcv.length >= 50) {
      console.log(`[Yahoo] Got ${ohlcv.length} bars for ${symbol}`);
      return ohlcv;
    }
    
  } catch (error) {
    console.warn(`[Yahoo] Error for ${symbol}:`, error);
  }
  
  return null;
}

export const STOCK_UNIVERSES: StockUniverse[] = [
  { id: 'sp500', name: 'S&P 500', symbols: ['AAPL', 'MSFT', 'GOOGL', 'AMZN', 'NVDA', 'META', 'TSLA', 'BRK.B', 'UNH', 'XOM', 'JPM', 'V', 'PG', 'MA', 'HD', 'CVX', 'MRK', 'ABBV', 'LLY', 'PEP', 'AVGO', 'ORCL', 'ADBE', 'CRM', 'CSCO', 'ACN', 'MCD', 'WMT', 'NFLX', 'KO', 'COST', 'AMD', 'QCOM', 'TXN', 'HON', 'UBER', 'AMAT', 'LOW', 'INTC', 'SBUX', 'GE', 'CAT', 'GILD', 'ISRG', 'BKNG', 'MDLZ', 'ADP', 'REGN', 'LRCX', 'VRTX', 'ZTS'] },
  { id: 'nasdaq100', name: 'NASDAQ 100', symbols: ['AAPL', 'MSFT', 'GOOGL', 'AMZN', 'NVDA', 'META', 'TSLA', 'GOOG', 'AVGO', 'ADBE', 'CRM', 'CSCO', 'NFLX', 'AMD', 'QCOM', 'TXN', 'PEP', 'COST', 'MCD', 'ACN', 'ABBV', 'CMCSA', 'WMT', 'NKE', 'INTC', 'HON', 'INTU', 'TXN', 'AMAT', 'LRCX', 'BKNG', 'SBUX', 'MDLZ', 'ADP', 'REGN', 'VRTX', 'ISRG', 'GILD', 'KLAC', 'SNPS', 'CDNS', 'ORLY', 'NXPI', 'MRNA', 'PANW', 'CRWD', 'ZS', 'DDOG', 'NET', 'OKTA', 'SNOW'] },
  { id: 'tech-giants', name: 'Tech Giants', symbols: ['AAPL', 'MSFT', 'GOOGL', 'AMZN', 'NVDA', 'META', 'TSLA', 'AVGO', 'AMD', 'QCOM', 'TXN', 'INTC', 'CSCO', 'ORCL', 'ADBE', 'IBM', 'CRM', 'PYPL', 'SHOP', 'SQ', 'UBER'] },
  { id: 'high-momentum', name: 'High Momentum', symbols: ['NVDA', 'TSLA', 'AMD', 'AVGO', 'META', 'PLTR', 'SMCI', 'ARM', 'COIN', 'RIVN', 'LCID', 'SOFI', 'PATH', 'U', 'BBAI', 'AI', 'DDOG', 'SNOW', 'CRWD', 'NET'] },
  { id: 'semiconductors', name: 'Semiconductors', symbols: ['NVDA', 'AMD', 'INTC', 'AVGO', 'QCOM', 'TXN', 'MU', 'AMAT', 'LRCX', 'KLAC', 'SNPS', 'CDNS', 'MRVL', 'ON', 'ARM', 'NXPI', 'ADI', 'MCHP', 'TER', 'ASML'] },
  { id: 'clean-energy', name: 'Clean Energy', symbols: ['ENPH', 'SEDG', 'FSLR', 'RUN', 'NEE', 'IBDRY', 'BE', 'PLUG', 'FCEL', 'BLNK', 'SBE', 'CHPT', 'FLSW', 'EVGO', 'RSASF', 'BEPC', 'CWEN', 'ORA'] },
  { id: 'fintech', name: 'FinTech', symbols: ['COIN', 'SQ', 'PYPL', 'SHOP', 'AFRM', 'SOFI', 'UPST', 'HOOD', 'V', 'MA', 'AX', 'FI', 'GPN', 'WORLD', 'NU', 'RBLX', 'U', 'PATH'] },
  { id: 'biotech', name: 'Biotech', symbols: ['MRNA', 'REGN', 'BIIB', 'GILD', 'NVAX', 'BNTX', 'INO', 'OCGN', 'ABBV', 'BMY', 'LLY', 'PFE', 'JNJ', 'UNH', 'ISRG', 'DXCM', 'TMO', 'DHR', 'ABT', 'AMGN'] },
  { id: 'full-universe', name: 'Full Universe (80 stocks)', symbols: ['AAPL', 'MSFT', 'GOOGL', 'AMZN', 'NVDA', 'META', 'TSLA', 'AVGO', 'ADBE', 'CRM', 'CSCO', 'NFLX', 'AMD', 'QCOM', 'TXN', 'PEP', 'COST', 'MCD', 'ACN', 'ABBV', 'CMCSA', 'WMT', 'NKE', 'INTC', 'HON', 'INTU', 'AMAT', 'LRCX', 'BKNG', 'SBUX', 'MDLZ', 'ADP', 'REGN', 'VRTX', 'ISRG', 'GILD', 'KLAC', 'SNPS', 'ORLY', 'NXPI', 'MRNA', 'PANW', 'CRWD', 'ZS', 'DDOG', 'NET', 'OKTA', 'SNOW', 'PLTR', 'SMCI', 'COIN', 'RIVN', 'SOFI', 'PATH', 'U', 'BBAI', 'ENPH', 'FSLR', 'RUN', 'SQ', 'PYPL', 'HOOD', 'MRVL', 'ARM', 'DHR', 'TMO', 'ABT'] },
];

const ROOT = 'https://samin110597-create.github.io/stock-truth-v2/';
const day = 86400000;
let clock: { until: number; result: Promise<string | null> } | undefined;

async function json(url: string) {
  try {
    const r = await fetch(url, { credentials:'omit', cache:'no-store', signal:AbortSignal.timeout(5500) });
    if (r.ok) return await r.json();
  } catch { /* A failed provider must not stop the batch. */ }
  return null;
}

// Use the same XNYS session schedule as Q-State, including early closes.
// Leave 15 minutes for providers to publish the completed daily bar.
async function cutoff(): Promise<string | null> {
  const now = Date.now();
  if (clock && now < clock.until) return clock.result;
  const result = json(ROOT + 'data/calendar.json').then(c => {
    const entries = Object.entries(c?.sessions || {}).filter(([d,v]) =>
      /^\d{4}-\d\d-\d\d$/.test(d) && Array.isArray(v) && Number.isFinite(v[1]) &&
      v[1]*1000 + 900000 <= now && v[1]*1000 >= now - 6*day &&
      new Date(v[1]*1000).toISOString().slice(0,10) === d
    );
    return entries.map(([d])=>d).sort().at(-1) ?? null;
  });
  clock = { until:now + 60000, result };
  return result;
}

function completed(bars: OHLCV[], expected: string | null): OHLCV[] | null {
  if (!Array.isArray(bars)) return null;
  // Without a calendar, exclude today's bar until after the latest normal close.
  const limit = expected ?? new Date(Date.now() - (21*60+15)*60000).toISOString().slice(0,10);
  if (bars.some(b=> !b || typeof b.date!=='string' || !Number.isFinite(Date.parse(b.date)))) return null;
  const closed = bars.filter(b => b.date <= limit);
  if (!validateOHLCV(closed)) return null;
  const latest = closed[closed.length-1].date;
  if (expected ? latest !== expected : Date.now()-Date.parse(latest)>5*day) return null;
  return closed;
}

async function backup(symbol: string, expected: string | null): Promise<[OHLCV[],DataSource] | null> {
  const ticker = encodeURIComponent(symbol);
  for (const type of ['s','e']) {
    const j = await json('https://api.stockanalysis.com/api/symbol/'+type+'/'+ticker+'/history');
    if (!j || (j.symbol && j.symbol!==symbol) || (j.data?.symbol && j.data.symbol!==symbol)) continue;
    const rows = Array.isArray(j.data) ? j.data : j.data?.data;
    if (!Array.isArray(rows)) continue;
    const bars: OHLCV[] = rows.map(b=>({date:b?.t,open:b?.o,high:b?.h,low:b?.l,close:b?.c,volume:b?.v}));
    if (bars.length>1 && bars[0].date > bars[bars.length-1].date) bars.reverse();
    const clean = completed(bars,expected);
    if (clean) return [clean,'stock-analysis'];
  }
  const saved = await json(ROOT+'data/raw/'+ticker+'.json');
  const frame = saved?.timeframes?.['1D'];
  if (saved?.symbol!==symbol || !expected || frame?.status!=='COMPLETED BAR' ||
      frame?.quality!=='PASS' || !Array.isArray(frame.bars) ||
      !frame.bars.every((b:{complete:boolean;end_ts:number}) =>
        b?.complete===true && Number.isFinite(b.end_ts) && b.end_ts*1000<=Date.now())) return null;
  const clean = completed(frame.bars,expected);
  return clean ? [clean,'qstate'] : null;
}

export async function fetchHistoricalData(
  symbol: string,
  _interval?: string,
  forceRefresh: boolean = false
): Promise<OHLCV[] | null> {
  symbol = symbol.trim().toUpperCase();
  lastDataSource = 'unavailable';
  if (!/^[A-Z0-9][A-Z0-9.-]{0,14}$/.test(symbol)) return null;
  const expected = await cutoff();
  if (!forceRefresh && expected) {
    const cached = await stockCache.getCachedData(symbol).catch(()=>null);
    if (cached?.symbol === symbol) {
      const checked = completed(cached.data as OHLCV[],expected);
      if (checked) { lastDataSource='cache'; return checked; }
    }
  }

  // Reuse the terminal's dated history for the shared universe before contacting external feeds.
  if (expected && !forceRefresh) {
    const saved = await json(ROOT+'data/raw/'+encodeURIComponent(symbol)+'.json');
    const frame = saved?.timeframes?.['1D'];
    if (saved?.symbol===symbol && frame?.status==='COMPLETED BAR' && frame.quality==='PASS' &&
        Array.isArray(frame.bars) && frame.bars.every((b:{complete:boolean;end_ts:number}) =>
          b?.complete===true && Number.isFinite(b.end_ts) && b.end_ts*1000<=Date.now())) {
      const clean = completed(frame.bars, expected);
      if (clean) { lastDataSource='qstate';return clean; }
    }
  }
  const direct = await fetchFromYahoo(symbol);
  let data = direct && completed(direct,expected);
  let source: DataSource = 'yahoo';
  if (!data) {
    const replacement = await backup(symbol,expected);
    if (!replacement) return null;
    [data,source] = replacement;
  }
  await stockCache.setCachedData(symbol,data).catch(()=>undefined);
  lastDataSource = source;
  return data;
}

export async function fetchBatchHistoricalData(
  symbols: string[],
  onProgress?: (current: number, total: number, symbol: string) => void
): Promise<Map<string, OHLCV[]>> {
  const results = new Map<string, OHLCV[]>();

  for (let i = 0; i < symbols.length; i++) {
    const symbol = symbols[i];
    onProgress?.(i + 1, symbols.length, symbol);
    const data = await fetchHistoricalData(symbol);
    if (data) results.set(symbol, data);
    await new Promise(resolve => setTimeout(resolve, 50));
  }

  return results;
}

export function validateOHLCV(data: OHLCV[]): boolean {
  if (!Array.isArray(data) || data.length < 50) return false;
  let previous = '';
  for (const b of data) {
    if (!b || typeof b.date !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(b.date) ||
        !Number.isFinite(Date.parse(b.date)) || new Date(b.date).toISOString().slice(0,10)!==b.date ||
        b.date<=previous || ![b.open,b.high,b.low,b.close,b.volume].every(Number.isFinite) ||
        b.low<=0 || b.low>Math.min(b.open,b.close) || b.high<Math.max(b.open,b.close) || b.volume<0) return false;
    previous=b.date;
  }
  return true;
}

export function getDataStats(data: OHLCV[]): {
  minDate: string;
  maxDate: string;
  totalDays: number;
  avgVolume: number;
} {
  if (!data.length) {
    return { minDate: '', maxDate: '', totalDays: 0, avgVolume: 0 };
  }
  
  const volumes = data.map(d => d.volume);
  const avgVolume = volumes.reduce((a, b) => a + b, 0) / volumes.length;
  
  return {
    minDate: data[0].date,
    maxDate: data[data.length - 1].date,
    totalDays: data.length,
    avgVolume,
  };
}

export async function getAllUniverses(): Promise<StockUniverse[]> {
  const saved = await stockCache.getSavedUniverses();
  const customUniverses: StockUniverse[] = saved.map(u => ({
    id: u.id,
    name: u.name,
    symbols: u.symbols,
    isCustom: true,
  }));
  return [...STOCK_UNIVERSES, ...customUniverses];
}