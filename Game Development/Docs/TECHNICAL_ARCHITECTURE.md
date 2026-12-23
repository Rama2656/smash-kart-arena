# SmashKart Arena — Technical Architecture

**Engine / Renderer:** Three.js `0.170.0` (ES Module via `unpkg` `importmap`, `WebGLRenderer` with `PCFSoftShadowMap` & `ACESFilmicToneMapping`)  
**Language:** Vanilla JavaScript (ES Modules), HTML5, CSS3  
**Audio:** Web Audio API procedural synthesis (`SoundEngine`)  
**Asset Pipeline:** 100% procedural 3D geometry (`Box`, `Cylinder`, `Torus`, `Sphere`, `Cone`, `Octahedron`, `Ring`) and synthesized audio (zero external `.glb`, `.obj`, image, or audio files)

---

## 1. Module Architecture (`smash-karts-arena/src/`)

| Module | Class / Exports | Responsibility |
| :--- | :--- | :--- |
| `config.js` | `ARENA_HALF_SIZE`, `KART_CONFIG`, `WEAPON_TYPES`, `BOT_ROSTER` | Central constants for arena dimensions, physics tuning, weapon definitions, and AI roster. |
| `main.js` | `SmashKartsGame` | Application bootstrap, `requestAnimationFrame` loop (clamped `dt <= 0.05s`), input listeners, spring-damped 3rd-person chase camera with wall/obstacle ray-march, and `MENU`/`PLAYING`/`GAME_OVER` state machine. |
| `entities/KartModel.js` | `createKartMesh()` | Builds hierarchical Three.js kart meshes (`root` → `tiltGroup` → `bodyGroup`, `frontSteerPivots`, `wheelSpinGroups`, `exhaustAnchors`, `boostFlames`, `shieldMesh`). |
| `entities/Kart.js` | `Kart` | Holds racer transform, velocity, drift/boost timers, HP (`100`), invulnerability (`2.0s`), shield (`6.0s`), weapon slot, K/D counters, and `syncVisual(dt)`. |
| `world/Arena.js` | `Arena` | Builds the `148×148` sunlit island arena, ocean/beach rim, directional sunlight (`2048×2048` shadow map), central platform (`y = 3.2`), 6 ramps, crates/pillars, boost pads, and exposes `getSurfaceAt()` and `isPointBlocked()`. |
| `physics/CollisionPhysics.js` | `CollisionPhysics` | Arcade acceleration, lateral grip damping, drift hop & mini-boost release, ramp launch & slope adhesion, circle-vs-AABB sliding collision (`radius = 1.65`), and kart-vs-kart / shield-ramming impulses. |
| `weapons/WeaponManager.js` | `WeaponManager` | Manages 10 floating Mystery Boxes (`5.0s` respawn), 260-particle object pool, projectiles (`ROCKET`, `BULLET`), `SPIKY_MINE`, and `SHIELD_BUBBLE`. |
| `ai/BotController.js` | `BotController` | Controls 5 AI bots with 5-ray obstacle feelers, ramp-entrance waypoint routing, mine avoidance, stuck reverse recovery, Mystery Box seeking, and combat firing. |
| `audio/SoundEngine.js` | `SoundEngine` | Real-time Web Audio oscillator/filter/noise synthesis for engine hum, drift screech, pickups, weapons, shield deflects, impacts, countdown ticks, and explosions. |
| `ui/HUD.js` | `HUD` | Updates timer, K/D/rank, weapon slot, HP/drift/speed bars, kill feed, 3D-to-2D projected bot nameplates, live `168×168` minimap radar canvas, and end-of-match podium. |

---

## 2. Physics & Collision Pipeline

1. **Analytical Surface Heightfield (`Arena.getSurfaceAt`):** Evaluates ground (`y = 0`), central platform (`topY = 3.2`), and linear ramp slopes without per-frame mesh raycasting.
2. **Smooth Corner Sliding (`CollisionPhysics._resolveStaticCollisions`):** Projects each kart circle (`radius = 1.65`) onto obstacle AABBs, pushes out along the minimum penetration normal `(nx, nz)`, and zeroes only the inward velocity component `min(0, v · n) * n` so karts glide cleanly around crate corners and walls.
3. **Ramp Underside Protection:** Ramp colliders carry `rampRef` so karts below `rampY - 0.85` are blocked from entering the side/back underneath a ramp.

---

## 3. Camera & Rendering Flow

- **Chase Camera:** Spring-damped lerp (`1 - exp(-10 * dt)`) behind the kart with FOV widening (`62° → 74°`) during boosts.
- **Occlusion Guard:** Clamps desired camera XZ inside arena walls and ray-marches from target to camera against `arena.isPointBlocked()` to pull forward around pillars.
- **Look-Behind (`C` / `RMB`):** Snaps camera to front-facing rear view on toggle to avoid passing through the kart mesh.

---

## 4. Planned Expansion Modules (Phases 3–13)

- `src/utils/ProceduralTextures.js` — Canvas-generated PBR surface textures & AO contact shadows (Phase 3)
- `src/progression/StorageManager.js` — `localStorage` persistence for stats, unlocks, and settings (Phases 4 & 13)
- `src/ui/GarageUI.js` — 3D Kart Customization Garage (Phase 4)
- `src/world/MapConfigs.js` — 5 themed arena presets with clean resource disposal (Phase 5)
- `src/modes/GameModeManager.js` — Classic Battle, Time Attack, Survival, Practice (Phase 6)
- `src/input/TouchControls.js` — Multi-touch Android/mobile HUD controls (Phase 11)
