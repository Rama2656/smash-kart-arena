# SmashKart Arena — Phased Development Checklist

Each phase follows the verification loop:
**Audit → Plan → Implement → Syntax Check (`node --check`) → Run Server & Test → Fix Errors → Update Checklist & Log.**

---

## PHASE 1: Source Code Audit & Backup — `[DONE]`
- [x] Inspect all 12 source files in `smash-karts-arena/` (4,216 lines)
- [x] Audit unrelated `Docs/` files (`Project Apocalypse`) for safe archiving
- [x] Create baseline backup at `backups/smash-karts-arena-phase1-baseline/`
- [x] Verify `node --check` passes across all 10 ES module files

## PHASE 2: Project Organization & Documentation — `[DONE]`
- [x] Archive unrelated UE5 docs into `Docs/archive/project-apocalypse/`
- [x] Create root `README.md`
- [x] Author `Docs/TECHNICAL_ARCHITECTURE.md`
- [x] Author `Docs/DEVELOPMENT_CHECKLIST.md`
- [x] Author `Docs/DEVELOPMENT_LOG.md`
- [x] Author `Docs/PROJECT_SETUP_GUIDE.md`

## PHASE 3: Visual & Graphics Upgrades — `[PENDING]`
- [ ] Procedural `CanvasTexture` PBR textures (track asphalt, grass, wood crates, metal, soft AO shadows)
- [ ] Enhanced kart details (headlights, taillights, wheel calipers, chassis accents)
- [ ] Improved tire drift smoke, collision sparks, boost shockwaves, and skybox gradient
- [ ] Subtle explosion screen-shake and camera banking

## PHASE 4: Kart Customization System — `[PENDING]`
- [ ] Multiple kart body styles, colors, wheel designs, spoilers/accessories
- [ ] Live 3D Garage preview screen with turntable rotation
- [ ] Custom player nickname, unlockable cosmetics, `localStorage` persistence

## PHASE 5: Arena & Map System — `[PENDING]`
- [ ] Refactor `Arena.js` for dynamic map loading and full GPU resource disposal
- [ ] Implement 5 arenas: Neon City, Desert Battle, Snow Mountain, Jungle Combat, Lava Arena
- [ ] Build Map Selection screen

## PHASE 6: Gameplay Modes — `[PENDING]`
- [ ] Classic Battle (3-minute match, 5 AI bots, K/D, podium)
- [ ] Time Attack (checkpoints, lap tracking, personal bests)
- [ ] Survival Mode (escalating AI waves, survival timer)
- [ ] Practice Mode (free roam, driving/drifting practice)
- [ ] Game-mode selection menu

## PHASE 7: Weapon System Improvements — `[PENDING]`
- [ ] Upgrade VFX/SFX/balance of Homing Rocket, Triple MG, Spiky Mine, Shield Bubble
- [ ] Add Laser weapon, EMP blast, Nitro boost, Temporary defensive barrier
- [ ] Cooldowns, HUD notifications, hit detection

## PHASE 8: Smart AI Opponents — `[PENDING]`
- [ ] 5 AI personalities (Aggressive, Defensive, Strategic, Speed Specialist, Balanced)
- [ ] Attack reaction, smart weapon selection, adaptive driving

## PHASE 9: Advanced Game HUD & Menus — `[PENDING]`
- [ ] Complete HUD redesign (damage vignette, weapon cooldown, opponent status)
- [ ] Main menu, Pause menu, Settings menu, Game-over & Results screens

## PHASE 10: Audio System — `[PENDING]`
- [ ] Procedural arcade background music loop, braking/collision/UI/new-weapon SFX
- [ ] Master, Music, and SFX volume sliders + Mute toggle

## PHASE 11: Mobile & Android Support — `[PENDING]`
- [ ] Multi-touch virtual joystick + Accel, Reverse, Fire, Drift, Nitro, Look-Behind buttons
- [ ] Scroll prevention, landscape layout, adaptive pixel ratio & mobile shadow/particle scaling

## PHASE 12: Performance Optimization — `[PENDING]`
- [ ] Geometry/material sharing & caching across entities/particles
- [ ] Object pooling for projectiles/explosions/effects & leak-free cleanup

## PHASE 13: Progression & Local Storage — `[PENDING]`
- [ ] Persist victories, eliminations, matches played, best survival time, unlocks, settings

## PHASE 14: Final Testing & Deployment Preparation — `[PENDING]`
- [ ] Full cross-mode, cross-map, desktop & mobile responsive verification
- [ ] Final documentation and deployment readiness sign-off
