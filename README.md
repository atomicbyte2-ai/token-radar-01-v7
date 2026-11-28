# Token Launch Radar v7

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/atomicbyte2-ai/token-radar-01-v7/rank.svg)](https://make.fun/bounty/token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/atomicbyte2-ai/token-radar-01-v7/reward.svg)](https://make.fun/bounty/token-radar-01)

Pre-token DeFi protocols, valued from one sealed DefiLlama snapshot
(2026-11-14, 758 protocols). A robust ridge fit on 88 traded peers prices
what a token would be worth if it launched; a logistic model on 507
stand-alone protocols estimates the odds it ever does. Implied value =
launch value × launch odds. Every pre-token protocol gets a farm plan at
plan size (0.02% of TVL): net = modelled drop − gas − bridge, the deposit
earning the protocol's own yield, so the 4% T-bill is a benchmark, not a cost.

Run it (Node 24+, no network, no dependencies):

    MAKEFUN_OUTPUT_DIR=/tmp/out node main.ts --input /path/to/snapshot.json

Reads the snapshot, writes `board.json`, `data.js`, `dashboard/` and
`screenshots/` into the output dir, then `dossier.json` last. Two runs
write byte-identical output. The dashboard refits the model in the browser
and recomputes every row against `board.json`.

Model, in one line each: `prep` clamps the 7-day change to ±25% and ages
each listing; `ledger` sorts all 758 protocols into exactly one of nine
groups; `fitValue` is a Huber-robust ridge (λ 3) on log market cap, kept
term `carry` only; `fitOdds` is an L2 logistic (λ 1) keeping age, family,
growth and size; `calibrate` checks the printed bands by split-half and
walk-forward; `impliedValue` ranks 205 pre-token rows; `farmPlan` costs
every step with gas + bridge; `bootstrap` (200 refits, seed 20261114)
gives each row a rank range.

Default scenario (7% drop share, 12 weeks, plan size): 31 FARM ·
144 MARGINAL · 30 SKIP. Top implied values: Veda $19.76M, Polymarket
International $18.20M, USDD $17.97M, Steakhouse Financial $15.18M,
Symbiotic $13.92M. Total implied $902.3M on $21.49B TVL. Checksum a822ba2c.
