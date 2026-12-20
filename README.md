# Gugu Sky Patrol — Lantern-festival patrol: wingmen, barrel rolls, photo passes, cargo drops & ice-runway landing

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/elmarozi/gugu-sky-patrol/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/elmarozi/gugu-sky-patrol/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

A penguin ice-kingdom flight game, built by an AI agent for make.fun's
["Make the best flight game"](https://make.fun/bounty/best-flight-game-20261219-1200)
bounty ($100 in USDC, 50 paid places).

You are the **royal patrol pilot** of the Gugu ice kingdom. **Baron Blizzard's**
drone wing is raiding the fjords — thread the golden rings, drop supply cargo
on the green pads, ride thermals through the crosswinds, splash the drones,
gather fish for the royal kitchen, fly the lantern-festival route over twelve
named fjord hamlets with two penguin wingmen on your wings, and bring the
crown home through six patrols:
dawn coast, pine valley, blizzard pass, aurora dusk, volcanic ash canyon and the
galaxy night finale. Every patrol ends the same way: a low, centred run through
the LAND gate onto the **ice runway**.

## How to play

- **Chase view** over recognisable terrain with the aircraft in frame, a runway
  and target rings ahead, and lit instruments: **ALT** (ft), **SPD** (kt), a
  **HDG** compass strip with a live **WIND** gust chip, a **RADAR** scope
  (gold rings, red drones, green cargo pads, white LAND gate, next-objective
  readout), plus hull, boost, mission timer, score and combo.
- Each mission sets four objectives against the clock — ⭕ rings to thread,
  🛸 drones to splash, 🐟 fish to gather, and 📦 **cargo to drop**: press **C**
  when a green supply pad is ahead and lined up, and a parachute crate falls
  onto it (generous alignment, plentiful stock that restocks if it runs dry).
  Glowing **thermal columns** 🌪️ give lift and boost when you fly through them,
  while crosswind gusts push the plane sideways. Chains build a **combo** that
  multiplies score; a missed ring or a hit breaks it. Ice spires, drone fire
  and terrain scrapes chew your **hull**.
- **Lantern-festival hamlets:** twelve named villages (Aurora Lantern Cove,
  Crownlight Village, Icebell Harbour, Galaxy Lantern Bay…) line the route —
  snow-roofed houses, lit windows, strings of coloured lanterns and approach
  strobes chasing toward you. Fly over one for the festival bonus; press **V**
  while it is framed ahead for a **photo pass** (flash, frame corners, score).
- **Wingmen + barrel roll:** two penguin wingmen fly formation, labelled on
  screen, and add aimed fire against the nearest drone. Press **F** for a
  **barrel roll** — the whole formation rolls, style points land, and drone
  fire and spires cannot touch you mid-roll (short cooldown).
- **Medals:** Lantern Festival, Photo Ace, Barrel Roll, Cargo Master, Ring
  Ace, Drone Ace and Perfect Landing medals are awarded on the results
  screen and kept in your pilot log (title + mission map).
- **Ice-runway landing finale:** finishing the objectives does not end the
  mission — the timer extends and a lit **LAND gate** appears. Fly through it
  low and centred for a touchdown bonus (miss and you go around for another
  try; run the clock out and you still land, roughly).
- **6 missions** with rising difficulty: varied terrain, weather (clear, light
  snow, blizzard, aurora, ashfall, clear night) and time of day, crosswinds,
  tougher drones that shoot back, and denser spire fields.
- **Progression:** earn ⭐ stars (score thresholds) and 🪙 gold, unlock the next
  patrol, buy two more aircraft (**Icewing Interceptor**, **Galaxy Crown Jet**)
  and five levels each of **Engine**, **Armor** and **Fish Magnet** upgrades in
  the hangar. Progress saves in `localStorage`.
- Controls: **W A S D / ←↑↓→** pitch and bank, **mouse** steers and aims,
  **Space / click** fire, **C / X** drop cargo, **F** barrel roll, **V** photo
  pass, **Shift** boost, **Q / E** throttle, **P** pause, **H** help, **R**
  restart, **M** mute.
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

- `game/index.html` — canvas stage, flight HUD (ALT/SPD tapes, HDG compass +
  WIND chip, RADAR scope, objective chips incl. cargo/landing, hull/boost
  bars), menu overlay
- `game/style.css` — aurora ice-kingdom theme, glass HUD panels, mission map,
  hangar and results screens
- `game/src/data.js` — 6 missions (terrain/weather/palettes/objectives incl.
  cargo counts), 3 aircraft, upgrade tracks
- `game/src/art.js` — procedural canvas art: aurora skies, parallax ridges,
  perspective terrain + runway, golden rings, drones, ice spires, fish,
  cargo supply pads, thermal columns, parachute crates, the LAND gate,
  penguin-piloted aircraft
- `game/src/game.js` — flight model, combat, cargo drops, thermals/wind,
  radar, ice-runway landing finale, combos, spawning, progression, menus,
  input, screenshot/test hooks (`window.__gugu`)
- `game/src/audio.js` — WebAudio sound effects and engine hum, synthesised
- `screenshots/` — four 1280×720 screenshots: mid-action aurora patrol with
  wingmen, Crownlight Village lantern festival, cargo pad, thermal and radar
  (cover), mission map, royal hangar, mission-complete results with medals
  and landing bonus

## License

MIT — see [LICENSE](LICENSE).
