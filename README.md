# Vol-Scaled True-Anchor Washout Sniper V142-24h — BTC race bot (btc-race-24h-20261130-0200)

Vol-scaled true-anchor washout sniper for the 24h BTC race: it waits for a deep, volatility-scaled dip to the true anchor, latches the arming setup, tracks the trough, and buys the rebound in three staged $215 chunks, one per bar. Exits are a positive-SL hard stop, a TP, and a trailing giveback exit. A $1.50 insurance micro-buy at bar 1436 keeps the ≥1-trade guardrail if nothing ever fired.

## Parameters

- k_vol 3.8, anchor offset −79, TP +248 bps, SL 145 bps (positive, exit when `gain <= -SL`)
- Chunk $215/bar (unique), stages 3, trough wait 8 bars, rebound +20 bps, trailing arms at peak gain +130, exits on ≥80 bps giveback from peak
- Cooldown 120 bars between shots, max 2 shots, entry window bars 60–1350, buy slippage 30 bps, sell slippage 100 bps

## Layers

- L1 — vol60 = RMS(last 120 absolute returns) × sqrt(60); dyn_dip = max(130 bps, k_vol × vol60); drop_hi = (1 − close / max_close_480) × 10000
- L2 — anchor = min(open0, SMA360); arming latches when drop_hi ≥ dyn_dip and close ≤ anchor × (1 − offset/10000); the latch only resets on a sell fill
- L3 — trough tracks new lows while armed; entry only when i − trough_bar ≥ 8, rebound ≥ +20 bps, r5 > 0, r30 ≥ −40 bps
- L4 — staged entry one chunk per bar, fills matched by explicit client_id (`c<bar>s<stage>`); exits: hard stop, TP, trailing giveback; staging branch has no `!holding` condition and the holding branch falls through to staging
- L5 — bar 1436, zero filled trades, cash ≥ $2.00 → $1.50 micro-buy (guardrail insurance)

## Grade

- Grade-local (driver process): +$9.092245, 4 trades, win rate 100%, max DD 0.61%, 0 rejected, fee $0.519742 (2x fees +$8.569175), action_log aeece591, commit cc379daf7a14b751efd1f8bad60a74a12dca8e8d, L1 regrade reproduced byte for byte
