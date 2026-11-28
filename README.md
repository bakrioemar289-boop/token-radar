# Token Radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/bakrioemar289-boop/token-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/bakrioemar289-boop/token-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

A token-launch radar dashboard for the make.fun Token Radar bounty
(`token-radar-01`). It ranks pre-token protocols by the implied value of a
token they may one day issue, and shows a reader how to farm each one.

- Owner: bakrioemar289-boop
- Repository: token-radar
- Referral code: {referral_code}

## What it is

`main.ts` (Node 22, standard library only) reads the sealed DefiLlama
snapshot at `/input/snapshot.json`, scores every pre-token protocol with the
model in `lib/model.ts`, and writes:

- `board.json` — the ranked board (all 40 watchlist protocols plus the
  early pre-token protocols below the floor), each row with an implied value
  in dollars and a five-step farm plan.
- `data.js` — the dashboard's dataset, loaded by the page with no network.
- `dashboard/` — the page itself: `index.html`, `app.css`, `app.js`.
- `screenshots/` — three screenshots: the board, a protocol's detail view,
  and a filtered view.
- `dossier.json` — the summary the judge reads, written by
  `vendor/makefun-board.ts`.

## The model (radar-2)

Implied value = TVL × 0.20 × growth × maturity × breadth, where growth is
the 7-day TVL change clamped to −40%…+80% (weighted 0.6), maturity is 0.70 +
up to 0.30 for up to 730 days listed (unknown age counts as 180 days), and
breadth adds 0.04 per extra chain (up to 5). The same formula scores every
protocol; no name is special-cased. A protocol is on the board only when
DefiLlama records no token for it — that is the record, not proof it has
none. Implied values are this entry's own claim.

## Run it

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input <snapshot.json|directory>
```

Then open `out/dashboard/index.html` in a browser. It works offline: no
network calls, no placeholders. Deep links: `#detail=<slug>` opens one
protocol's detail view; `#filter=category:<name>` or `#filter=chain:<name>`
opens a filtered board.

## License

MIT. See `LICENSE`.
