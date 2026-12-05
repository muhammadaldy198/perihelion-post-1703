# PERIHELION POST — deliver 9 sealed star-letters in 48 days: 28 worlds, 84 sites, 36 discoveries, gravity slingshots, solar-wind currents, 12 refits

[![make.fun](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/muhammadaldy198/perihelion-post-1703/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/muhammadaldy198/perihelion-post-1703/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme)

You pilot the courier ship *Perihelion* across a seeded star chart of 28 named
worlds. Nine sealed star-letters must reach their recipients within 48 days.
Fuel is scarce, so every route is a decision: burn straight, ride a solar-wind
current for free, or swing through a gravity well for a slingshot. Scanning a
world reveals one of 36 discoveries — a recipient's true address, a fuel cache,
a storm to avoid, a shortcut current — and each find changes your next move.
Land and drive the rover over 84 surface sites for samples and data, then spend
that data on 12 refits at any port. Deliver all 9 letters before the days,
fuel, or hull run out.

## How to play

Open `game/index.html` in a browser (or serve the `game/` folder). No build
step, no network, no external assets.

- **WASD / arrow keys** — thrust. The ship drifts; braking costs fuel too.
- **Mouse click** — set a course point (autopilot burns toward it) or select a world.
- **Space** — scan the nearest world and reveal its discovery.
- **L** — land on the nearest world and drive the rover (arrows to drive, Space to collect a site, L to lift off).
- **R** — open the refit yard at a port world; click a refit card to buy it with data.
- **E** — deliver a star-letter when you reach its recipient world.
- **P** pause, **H** help, **Enter** restart after a win or loss.

The world is deterministic: the same seed always builds the same 28 worlds,
84 sites, 36 discoveries, currents, contracts, and refits.

## Source layout

- `game/src/world-data.js` — seeded world generation: worlds, sites, discoveries, currents, refits.
- `game/src/star-chart.js` — draws the star chart, routes, currents, gravity wells, and the ship.
- `game/src/flight-physics.js` — thrust, drift, gravity, currents, fuel and day costs.
- `game/src/discovery-log.js` — scanning, discoveries, and the always-visible log panel.
- `game/src/rover-surface.js` — the landed rover scene and surface sites.
- `game/src/refit-yard.js` — contracts, the 12 refits, and buying them.
- `game/src/main.js` — game state, input, HUD, win/lose, and screenshot states.
