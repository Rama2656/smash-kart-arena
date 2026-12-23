# SmashKart Arena

A zero-build, zero-external-asset 3D arcade kart battle arena built with **HTML5**, **CSS3**, **JavaScript (ES Modules)**, **Three.js `0.170.0`**, and the **Web Audio API**.

## Workspace Structure

```text
Game Development/
├── README.md
├── smash-karts-arena/          # Playable 3D kart combat web game
│   ├── index.html
│   ├── styles/main.css
│   └── src/
│       ├── config.js
│       ├── main.js
│       ├── ai/BotController.js
│       ├── audio/SoundEngine.js
│       ├── entities/{Kart.js,KartModel.js}
│       ├── physics/CollisionPhysics.js
│       ├── ui/HUD.js
│       ├── weapons/WeaponManager.js
│       └── world/Arena.js
├── Docs/                       # SmashKart Arena project documentation
│   ├── TECHNICAL_ARCHITECTURE.md
│   ├── DEVELOPMENT_CHECKLIST.md
│   ├── DEVELOPMENT_LOG.md
│   ├── PROJECT_SETUP_GUIDE.md
│   └── archive/project-apocalypse/   # Archived unrelated UE5 docs
└── backups/                    # Phase 1 baseline snapshot
```

## Quick Start

Serve `smash-karts-arena/` over any static HTTP server (required for ES Modules):

```bash
python3 -m http.server 8127 --directory "smash-karts-arena"
```

Then open `http://localhost:8127` in a modern desktop browser.

## Current Implemented Features

- **Procedural 3D Art:** Go-karts with colored chassis, roll bar, steering wheel, front-turning and spinning wheels, distinct driver helmets/hats, exhaust boost flames, and Shield Bubble mesh; sunlit island arena with central platform, 6 ramps, crates, pillars, and animated boost pads.
- **Arcade Physics & Collisions:** Responsive acceleration/reverse, `Shift` drift hop + mini-boost sparks, analytical ramp/platform surface heightfield, and smooth circle-vs-AABB corner sliding.
- **Mystery Boxes & Weapons (4):** Homing Rocket, Triple Machine Gun, Spiky Mine, and 6-second Shield Bubble with pooled particle explosions.
- **AI & Match Loop:** 5 AI bots (`TurboRex`, `PixelFox`, `BlazeBot`, `NeonViper`, `AstroAce`) with 5-ray feeler avoidance, ramp routing, and mine dodging; 3-minute countdown, live kill feed, 2-second respawn invulnerability, minimap radar, and end-of-match podium.
- **Web Audio Synthesis:** Procedural engine hum, drift tire screech, pickup chimes, weapon firing, shield deflection, and explosion booms with mute toggle.

## Controls (PC)

| Input | Action |
| :--- | :--- |
| `W` / `S` or `↑` / `↓` | Accelerate / Reverse |
| `A` / `D` or `←` / `→` | Steer Left / Right |
| `Shift` | Drift + Mini-Boost on release |
| `Space` or `Left-Click` | Fire equipped weapon |
| `C` or `Right-Click` | Look behind |
| `M` | Toggle audio mute |

## Known Limitations (Current Phase)

- Single island arena (5-arena selector planned in Phase 5).
- 1 game mode (`Classic Battle`; Time Attack, Survival, and Practice planned in Phase 6).
- Desktop keyboard/mouse controls only (touch/Android controls planned in Phase 11).
- No `localStorage` progression or kart garage yet (planned in Phases 4 & 13).
- Requires internet access on first load to fetch Three.js `0.170.0` from `unpkg.com`.
