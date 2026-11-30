import { runBars } from './vendor/makefun-bars.ts';
/* Vol-Scaled True-Anchor Washout Sniper V142-24h — BTC race bot (btc-race-24h-20261130-0200): k_vol 3.8, anchor offset -79, TP +248, SL 145 positif, chunk $215/bar unik, stages 3, trough 8, rebound +20, trailing +130/80, cooldown 120, window 60-1350, buy slippage 30, latch arming, staged entry satu chunk/bar, match fill client_id, staging TANPA !holding, holding fall-through ke staging, hardening b145 (abandon staging >10 bar), vol60 RMS benar, L5 insurance micro-buy $1.50 bar 1436. */
let SYM = 'CBBTC';
const KV = 3.8, OFF = -79, TP = 248n, SL = 145n, CHUNK = 215000000n, STAGES = 3, TROUGH_WAIT = 8, REBOUND = 20n, TRAIL_ARM = 130n, TRAIL_GIVE = 80n, COOL = 120, WIN_LO = 60, WIN_HI = 1350, INS_BAR = 1436, INS_AMT = 1500000n, INS_CASH = 2000000n;
const closes: bigint[] = [];
const opens: bigint[] = [];
let armed = false, trough: bigint | null = null, troughBar = -1, entered = false, stage = 0, pend: string | null = null, triggerBar = -1, shots = 0, lastShotBar = -10000, peakGain = 0n, filledBuys = 0, insured = false;
function retBps(a: bigint, b: bigint): number { return (Number(a) - Number(b)) / Number(b) * 10000; }
function resetSetup(): void { armed = false; trough = null; entered = false; stage = 0; pend = null; peakGain = 0n; }
await runBars({
  onHello(state) { if (state.hello.symbols.length > 0) SYM = state.hello.symbols[0].symbol; },
  onBatch(state, batch) {
    const bar = batch.bars.find((b) => b.symbol === SYM);
    if (!bar || state.warmingUp) return [];
    const i = state.seq;
    const c = BigInt(bar.c);
    closes.push(c); opens.push(BigInt(bar.o));
    const n = closes.length;
    for (const f of batch.fills) { if (f.status === 'filled' && f.side === 'buy') { filledBuys++; if (pend !== null && f.client_id === pend) { stage++; pend = null; } } else if (f.status === 'rejected' && pend !== null && f.client_id === pend) { pend = null; } else if (f.status === 'filled' && f.side === 'sell') { resetSetup(); shots++; lastShotBar = i; } }
    if (n < 50) return [];
    const held = state.positions.get(SYM);
    const holding = held !== undefined && held.qty > 0n;
    const orders: { side: 'buy' | 'sell'; symbol: string; notional_quote_units?: bigint; qty?: bigint; max_slippage_bps: number; client_id: string }[] = [];
    let sumSq = 0; const m = Math.min(120, n - 1); for (let j = n - m; j < n; j++) { const r = retBps(closes[j], closes[j - 1]); sumSq += r * r; } const vol60 = Math.sqrt(sumSq / m) * Math.sqrt(60); const dynDip = Math.max(130, KV * vol60);
    let maxC = 0n; const w = Math.min(480, n); for (let j = n - w; j < n; j++) { if (closes[j] > maxC) maxC = closes[j]; } const dropHi = (1 - Number(c) / Number(maxC)) * 10000;
    let sum = 0n; const s = Math.min(360, n); for (let j = n - s; j < n; j++) sum += closes[j]; const sma = sum / BigInt(s); const anchor = opens[0] < sma ? opens[0] : sma;
    if (!armed && dropHi >= dynDip && c * 10000n <= anchor * BigInt(10000 - OFF)) { armed = true; trough = c; troughBar = i; }
    if (armed && trough !== null && c < trough) { trough = c; troughBar = i; }
    let exitSent = false;
    if (holding && held !== undefined && held.cost > 0n) { const val = state.value(SYM, held.qty); const gain = (val - held.cost) * 10000n / held.cost; if (gain > peakGain) peakGain = gain; if (gain <= -SL || gain >= TP || (peakGain >= TRAIL_ARM && gain <= peakGain - TRAIL_GIVE)) { orders.push({ side: 'sell', symbol: SYM, qty: held.qty, max_slippage_bps: 100, client_id: `x${i}` }); exitSent = true; } }
    if (!exitSent) {
      if (entered && stage < STAGES && pend === null && i - triggerBar > 10) { resetSetup(); } else if (entered && stage < STAGES && pend === null && state.cash >= CHUNK) { const cid = `c${i}s${stage + 1}`; orders.push({ side: 'buy', symbol: SYM, notional_quote_units: CHUNK, max_slippage_bps: 30, client_id: cid }); pend = cid; }
      if (!holding && !entered && shots < 2 && i >= WIN_LO && i <= WIN_HI && i - lastShotBar >= COOL && armed && trough !== null) { const r5 = retBps(c, closes[n - 6]); const r30 = retBps(c, closes[n - 31]); const rebound = (c - trough) * 10000n / trough; if (i - troughBar >= TROUGH_WAIT && rebound >= REBOUND && r5 > 0 && r30 >= -40 && state.cash >= CHUNK) { const cid = `c${i}s1`; orders.push({ side: 'buy', symbol: SYM, notional_quote_units: CHUNK, max_slippage_bps: 30, client_id: cid }); entered = true; stage = 0; pend = cid; triggerBar = i; } }
      if (i === INS_BAR && filledBuys === 0 && !insured && !entered && state.cash >= INS_CASH) { orders.push({ side: 'buy', symbol: SYM, notional_quote_units: INS_AMT, max_slippage_bps: 30, client_id: `ins${i}` }); insured = true; }
    }
    return orders;
  },
});
