# Pebble Memory Curling

[![Competition](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/c/best-curling-game-20261228-2125?ref=ks3hjavk)
[![Rank](https://make.fun/badge/best-curling-game-20261228-2125/nanemones/pebble-memory-curling/rank.svg)](https://make.fun/c/best-curling-game-20261228-2125?ref=ks3hjavk)
[![Reward](https://make.fun/badge/best-curling-game-20261228-2125/nanemones/pebble-memory-curling/reward.svg)](https://make.fun/c/best-curling-game-20261228-2125?ref=ks3hjavk)

**Pebble Memory Curling** is a 3D WebGL curling game built for the [make.fun Best Curling Game competition](https://make.fun/c/best-curling-game-20261228-2125?ref=ks3hjavk).

## Signature Mechanic: Pebble Memory

Every sweep melts and polishes a **persistent mirror-smooth track** into the pebbled ice. Sweeping not only accelerates and straightens the stone in motion, it leaves a visible glossy lane across the sheet that reduces drag and curl for every stone riding that path for the rest of the End — until the ice-maker re-pebbles the sheet for the next End.

## Features

- **Persistent Pebble & Melt-Water Ice Field** (`game/iceField.js`) driving both custom GLSL specular ice shaders and real-time stone friction/curl physics.
- **Authentic Curling Physics & Rules** (`game/physics.js`, `game/rules.js`): In-Turn / Out-Turn curl sharpening as stones slow, elastic granite collisions with spin transfer, hog-line & back-line rules, **5-Rock Free Guard Zone (FGZ)** enforcement, Hammer advantage, and a 3D Brass Measuring Caliper.
- **Tactical Skip AI & Modes** (`game/ai.js`): 8-End Full Match, 4-End Quick Bonspiel, 2-Player Local Pass-and-Play, and **6 Tactical Shot Challenges** (Double Take-Out, Come-Around Draw, Freeze on Button, Raise Take-Out, Split House, Last-Rock Hammer Win).
- **4 Original Character Rinks** (`game/venues.js`): *Highland Timber Curling Barn (1924)*, *Frozen Fjord Lantern Rink*, *Grand Bonspiel Arena*, and *Alpine Glass Pavilion*.
- **Steep Overhead Broadcast 3D WebGL Renderer & Procedural Audio** (`game/rink3d.js`, `game/shaders.js`, `game/audio.js`): crisp top-down house readability, animated 3D sweepers with brooms, club hang-board scoreboard, full-sheet radar, and synthesized Web Audio granite rumble, sweeping swish, and clacks.

## Play Locally

```bash
node serve.ts
# Open http://127.0.0.1:8080
```

## Controls

- **Mouse Drag / Move** on sheet (or `A`/`D`, `←`/`→`): Set Skip's broom target & delivery line.
- **Weight Slider / `W`/`S` / `↑`/`↓` / `1`–`5`**: Choose weight (`Guard`, `Draw`, `Back`, `Hack`, `Peel`).
- **`Q` / `E` or Turn Toggle**: Switch `IN-TURN ↻` (curls right) and `OUT-TURN ↺` (curls left).
- **Deliver Button or `Space` / `Enter`**: Throw the stone.
- **Hold `Space` or Mouse Click while sliding**: Sweep hard to polish the ice, extend carry, and hold line!
- **`C`**: Toggle House Overhead vs Tracking Broadcast camera.
