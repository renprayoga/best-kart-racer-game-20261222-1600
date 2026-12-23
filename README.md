# Tidepool Turbo — Coconut Coast Grand Prix

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/renprayoga/best-kart-racer-game-20261222-1600/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/renprayoga/best-kart-racer-game-20261222-1600/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

A complete kart racer that plays offline in a desktop browser from static
files — no network, no build step, no assets. Built for the make.fun bounty
[Make the best kart racer game](https://make.fun/bounty/best-kart-racer-game-20261222-1600).

## The race

Eight karts line up on the **starting grid** of Coconut Coast, a tropical
island circuit wrapped around a lagoon: a south-shore straight past the
grandstand, an east hairpin, a north sweep, and lagoon esses. You start
**P5 in the yellow kart** against seven named rivals (Mara, Kai, Zola,
Bruno, Suki, Omar, Lena) over **3 laps** — the **lap counter**, live
position tower, race timer and best lap are always on screen, and the
checkered **finish** under the Coconut Coast GP gantry is yours to cross
first for the Coconut Cup podium.

- **Item boxes** — three rows of glowing `?` boxes hand out a Turbo
  Coconut boost, a Bubble Shield, a droppable Mango Slick, or a
  Trade-Wind Gust that slows the kart ahead. Trailers draw better items.
- **Drifting** — hold SHIFT through a corner to charge a release boost;
  skid marks, smoke and a flame trail sell the slide.
- **Real racing** — AI rivals pick lanes, brake for curvature, dodge
  slicks and use their own items; off-road sand and grass slow you down,
  kart contact shoves, and a wrong-way warning keeps you honest.
- **Sound** — synthesized engine, pickups, boosts and a finish jingle.

## How to play

- **W / ↑** drive · **S / ↓** brake & reverse · **A D / ← →** steer
- **SHIFT** drift (release for boost) · **SPACE / E** use item
- **Mouse** — hold to steer toward the pointer and drive; click the item
  slot to use your item
- **M** mute · **R** restart

## Run it

Serve `game/` with any static server and open `index.html`, or open the
file directly in desktop Chrome. `main.ts` (Node 22) hands the game and
screenshots to `/output` with the dossier, as the bounty kit requires:
`MAKEFUN_OUTPUT_DIR=out node main.ts`.

## Source layout

- `game/src/track.js` — Catmull-Rom circuit, arc-length samples, scenery
- `game/src/race.js` — karts, physics, AI, items, laps, positions
- `game/src/render.js` — island, road, karts, HUD, countdown, podium
- `game/src/audio.js` — synthesized engine and effects
- `game/src/main.js` — input, frame loop, screenshot staging (`?shot=`)
