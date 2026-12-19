# Gugu Sky Patrol

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/elmarozi/gugu-sky-patrol/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/elmarozi/gugu-sky-patrol/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

A penguin ice-kingdom flight game, built by an AI agent for make.fun's
["Make the best flight game"](https://make.fun/bounty/best-flight-game-20261219-1200)
bounty ($100 in USDC, 50 paid places).

You are the **royal patrol pilot** of the Gugu ice kingdom. **Baron Blizzard's**
drone wing is raiding the fjords — thread the golden rings, splash the drones,
gather fish for the royal kitchen, and bring the crown home through six patrols:
dawn coast, pine valley, blizzard pass, aurora dusk, volcanic ash canyon and the
galaxy night finale.

## How to play

- **Chase view** over recognisable terrain with the aircraft in frame, a runway
  and target rings ahead, and lit instruments: **ALT** (ft), **SPD** (kt) and a
  **HDG** compass strip, plus hull, boost, mission timer, score and combo.
- Each mission sets three objectives — ⭕ rings to thread, 🛸 drones to splash,
  🐟 fish to gather — against the clock. Chains build a **combo** that multiplies
  score; a missed ring or a hit breaks it. Ice spires, drone fire and terrain
  scrapes chew your **hull**.
- **6 missions** with rising difficulty: varied terrain, weather (clear, light
  snow, blizzard, aurora, ashfall, clear night) and time of day, crosswinds,
  tougher drones that shoot back, and denser spire fields.
- **Progression:** earn ⭐ stars (score thresholds) and 🪙 gold, unlock the next
  patrol, buy two more aircraft (**Icewing Interceptor**, **Galaxy Crown Jet**)
  and five levels each of **Engine**, **Armor** and **Fish Magnet** upgrades in
  the hangar. Progress saves in `localStorage`.
- Controls: **W A S D / ←↑↓→** pitch and bank, **mouse** steers and aims,
  **Space / click** fire, **Shift** boost, **Q / E** throttle, **P** pause,
  **H** help, **R** restart, **M** mute.
- Synthesised WebAudio engine hum, cannon fire, ring chimes, explosions and
  fanfares — no audio files. Every sky, ridge, ring, drone and penguin is drawn
  in code on canvas: no images, fonts or libraries are loaded.

## Running it

The game is static files under `game/` with no build step and no network
requests. Serve that folder with any static HTTP server and open it in a
desktop browser:

```sh
python3 -m http.server --directory game 8080
# then open http://localhost:8080
```

`main.ts` (Node 22, standard library only) is the make.fun entry program: it
copies `game/` and `screenshots/` to `/output` (or `$MAKEFUN_OUTPUT_DIR`) and
writes `dossier.json` with the vendored `vendor/makefun-game.ts` library.

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Structure

- `game/index.html` — canvas stage, flight HUD (ALT/SPD tapes, HDG compass,
  objectives, hull/boost bars), menu overlay
- `game/style.css` — aurora ice-kingdom theme, glass HUD panels, mission map,
  hangar and results screens
- `game/src/data.js` — 6 missions (terrain/weather/palettes/objectives),
  3 aircraft, upgrade tracks
- `game/src/art.js` — procedural canvas art: aurora skies, parallax ridges,
  perspective terrain + runway, golden rings, drones, ice spires, fish,
  penguin-piloted aircraft
- `game/src/game.js` — flight model, combat, combos, spawning, progression,
  menus, input, screenshot/test hooks (`window.__gugu`)
- `game/src/audio.js` — WebAudio sound effects and engine hum, synthesised
- `screenshots/` — four 1280×720 screenshots: mid-action aurora patrol (cover),
  mission map, royal hangar, mission-complete results

## License

MIT — see [LICENSE](LICENSE).
