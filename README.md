# Pebble Memory Curling

[![Competition](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/c/best-curling-game-20261228-2125?ref=ks3hjavk)
[![Rank](https://make.fun/badge/best-curling-game-20261228-2125/nanemones/pebble-memory-curling/rank.svg)](https://make.fun/c/best-curling-game-20261228-2125?ref=ks3hjavk)
[![Reward](https://make.fun/badge/best-curling-game-20261228-2125/nanemones/pebble-memory-curling/reward.svg)](https://make.fun/c/best-curling-game-20261228-2125?ref=ks3hjavk)

**Pebble Memory Curling** is a 3D WebGL curling game built for the [make.fun Best Curling Game competition](https://make.fun/c/best-curling-game-20261228-2125?ref=ks3hjavk).

## Signature Mechanic: Two-Way Pebble Memory & Per-Venue Living Ice

Every sweep permanently reshapes the pebbled ice for the rest of the End:
- **Mirror Fast Lane**: Sweeping melts crystalline pebble into glossy glass ice (`+28%` glide, `-45%` curl), reflecting overhead brass lamps along the swept path.
- **Frost Seam Edge-Hook**: Grazing the frosted ridge along a swept lane's boundary creates asymmetrical running-band drag that hooks subsequent stones around guards.
- **Per-Venue Living Ice Profiles**: *Highland Barn* (Heavy Swingy Ice), *Frozen Fjord* (Keen Fast Glacier Ice), *Grand Bonspiel Arena* (Tournament True Ice), and *Alpine Glass Pavilion* (Sun-Side Melt Ice where morning sun warms the right wing).
- **Ice-Reader Telestrator Lens (`[I]`)**, **Hog-to-Hog Split Stopwatch (`14.4s • DRAW`)**, and **Olympic Shot Execution % (`EXEC 96%`)**.

## Features

- **Exhibition-Grade 3D Overhead Broadcast (`game/rink3d.js`, `game/shaders.js`, `game/textures.js`)**: unobstructed 12-foot house framing, staggered oak floorboards with peg nails, wooden rinkside stone racks with unused stones & leaning hickory brooms, organic curved fjord snowbanks & starlit fjord water, championship arena rubber matting & `SHEET B` frosted glass dashers, sculpted Highland knit-toque sweepers, numbered Ailsa Craig granite stones (`1–8`), and an engraved 3D Brass Measuring Caliper.
- **Deep Authentic Curling (`game/iceField.js`, `game/physics.js`, `game/rules.js`, `game/ai.js`)**: **8 Named Rival Skips & 8-Club Bonspiel Ladder**, 8 real Skip Shot Calls with Olympic `%` execution grading, **5-Rock Free Guard Zone (FGZ)** restoration, Hammer advantage, **16 Named Tactical Hammer Puzzles**, 4/6/8-End Matches, and 2-Player Hotseat.
- **Black-Enamel & Brass Club Hang-Board HUD & Procedural Web Audio (`game/hud.js`, `game/audio.js`)**: slimmer scoreboard, full-sheet radar, split clock, and synthesized granite rumble, sweeping swish, clacks & scoring brass bell.

## Play Locally

```bash
node serve.ts
# Open http://127.0.0.1:8080
```

## Controls

- **Mouse Drag / Move** on sheet (or `A`/`D`, `←`/`→`): Place Skip's broom target.
- **Weight Slider / `W`/`S` / `↑`/`↓` / `1`–`5`**: Choose weight (`Guard`, `Draw`, `Back`, `Hack`, `Peel`).
- **`Q` / `E` or Turn Toggle**: Switch `IN-TURN ↻` and `OUT-TURN ↺`.
- **Deliver Button or `Space` / `Enter`**: Deliver stone; **Hold `Space` or Mouse Click** while sliding to sweep hard!
- **`I`**: Toggle Pebble Ice Lens • **`C`**: Toggle Broadcast / Overhead House camera • **`M`**: Mute audio.
