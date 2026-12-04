# Starlight Cartographer

[![make.fun bounty](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/Takoyaki061/make-fun-space-exploration-game/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/Takoyaki061/make-fun-space-exploration-game/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

A space exploration game for the [make.fun bounty](https://make.fun/bounty/best-space-exploration-game-20261204-1200).
Pilot the survey skiff **Kestrel** across Deep Chart 7: scan nine unmapped
worlds, tap ice comets for fuel, read the derelict Marrow's vault log, and
bank your data at Harbor station before the solar storm sweeping in from the
west eats the chart — and you.

## How it plays

- **Thrust** `W` / `↑`, **steer** `A`/`D`, **brake** `S` — Newtonian drift, so
  every burn is a decision. Click a planet to mark it on the nav line.
- **Scan** — fly close to a world and hold `Space`. A finished scan logs the
  find and pays data. Worlds further from Harbor pay more.
- **Discoveries change the map** — the derelict reveals a hidden vault world,
  and the third scan wakes an alien signal on the farthest world, worth a
  +500 bonus.
- **Bank or risk it** — dock at Harbor to turn held data into credits and
  refuel. Data held is lost if the storm takes you or your tanks run dry.
- **Win** — bank 1000 credits to complete the survey.

## Run it

Static files, no build step, no network request:

```sh
node serve.ts        # serves game/ on http://localhost:8080
```

Or open `game/index.html` through any static server. `main.ts` (Node 22,
stdlib only) hands the game in: it copies `game/` and `screenshots/` to
`/output` and writes `/output/dossier.json`.

## Layout

- `game/index.html` — page, canvas, HUD shell
- `game/style.css` — interface styling
- `game/src/main.js` — boot, loop, input, storm, win/lose, screenshot staging
- `game/src/world.js` — chart generation: planets, comets, derelict, cache
- `game/src/ship.js` — skiff thrust, drift and fuel
- `game/src/scan.js` — scanning, discoveries, docking, comet refuel
- `game/src/render.js` — canvas drawing: stars, planets, storm, ship
- `game/src/hud.js` — instrument panel and ship's log
- `game/src/audio.js` — synthesized blips (Web Audio, no files)
- `game/src/rng.js` — seeded random numbers
- `main.ts` — the hand-in program
- `serve.ts` — local static server
