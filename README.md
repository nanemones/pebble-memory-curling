# Pebble Memory Curling

[![Competition](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/c/best-curling-game-20261228-2125?ref=ks3hjavk)
[![Rank](https://make.fun/badge/best-curling-game-20261228-2125/nanemones/pebble-memory-curling/rank.svg)](https://make.fun/c/best-curling-game-20261228-2125?ref=ks3hjavk)
[![Reward](https://make.fun/badge/best-curling-game-20261228-2125/nanemones/pebble-memory-curling/reward.svg)](https://make.fun/c/best-curling-game-20261228-2125?ref=ks3hjavk)

**Pebble Memory Curling** is a 3D WebGL curling game built for the [make.fun Best Curling Game competition](https://make.fun/c/best-curling-game-20261228-2125?ref=ks3hjavk).

## Signature Mechanic: Two-Way Pebble Memory ("Ride the Seam")

Every sweep transforms the pebbled ice for the rest of the End:
- **Mirror Fast Lane**: Sweeping melts and polishes the center of the track (`+28%` glide, `-45%` curl), reflecting warm overhead rink lamps along the glossy lane.
- **Frost Seam Edge-Hook**: Grazing the frosted boundary ridge between polished glass and fresh pebble creates asymmetrical running-band drag that hooks subsequent stones sharply around guards.
- **Pebble Ice-Reader Lens (`[I]`) & Hog-to-Hog Split Clock (`14.4s • DRAW`)**: Read fast lanes, seam ridges, and live split times like a championship Skip.

## Features

- **Sculpted 3D Broadcast Presentation** (`game/rink3d.js`, `game/shaders.js`, `game/textures.js`): numbered Ailsa Craig Scottish granite stones (`1–8`) with brushed striking bands and gooseneck handles, Highland knit-toque sweepers with tapered hickory brooms & brass ferrules, sub-surface translucent ice parallax, diegetic Skip's Chalk Calls, and a 3D Brass Measuring Caliper.
- **Authentic Curling Physics, Rules & Tactical Skip AI** (`game/iceField.js`, `game/physics.js`, `game/rules.js`, `game/ai.js`): In-Turn / Out-Turn curl, Seam Edge-Hook torque, elastic granite collisions, hog-line & back-line rules, **5-Rock Free Guard Zone (FGZ)** restoration, Hammer advantage, **4-Venue Grand Bonspiel Career**, 4/8-End Matches, 2-Player Hotseat, and **12 Named Hammer Puzzles**.
- **4 Hand-Crafted Character Rinks** (`game/venues.js`): *Highland Timber Barn (1924)*, *Frozen Fjord Lantern Rink*, *Grand Bonspiel Arena*, and *Alpine Glass Pavilion*.
- **Club Hang-Board HUD & Procedural Web Audio** (`game/hud.js`, `game/audio.js`): wooden hang-board scoreboard with hanging end cards and Brass Hammer badge, full-sheet strip radar, hog-to-hog split clock, and synthesized granite rumble, sweeping swish, clacks & brass scoring bell.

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
- **`I`**: Toggle Pebble Memory Ice-Reader Lens • **`C`**: Toggle Broadcast / Overhead House camera • **`M`**: Mute audio.
