# Project Apocalypse — Phased Development Checklist

Each phase follows a strict verification loop:
**Inspect existing files → Implement → Compile → Fix errors → Test in Editor/Network → Log completion & known placeholders.**
Do not advance to the next phase while an earlier phase has broken builds or failing core mechanics.

---

## Phase 0: Environment & Project Setup (CURRENT)
- [x] Inspect workspace (`/Users/ramasatyanarayanareddytetali/Game Development`)
- [x] Audit macOS hardware, compilers, UE5, Android SDK, and Windows build requirements
- [x] Write `Docs/TECHNICAL_ARCHITECTURE.md`
- [x] Write `Docs/DEVELOPMENT_CHECKLIST.md`
- [x] Write `Docs/PROJECT_SETUP_GUIDE.md`
- [ ] User installs **Xcode** (from Mac App Store) and runs `sudo xcode-select -s /Applications/Xcode.app/Contents/Developer`
- [ ] User installs **Unreal Engine 5** (recommended: UE 5.4 or UE 5.5) via Epic Games Launcher
- [ ] User creates the C++ Unreal Project `ProjectApocalypse` in Unreal Editor
- [ ] Verify initial empty C++ build succeeds on macOS

## Phase 1: Project Architecture & Core Framework
- [ ] Configure `ProjectApocalypse.Build.cs` modules (`EnhancedInput`, `NetCore`, `OnlineSubsystem`, `UMG`, `ChaosVehicles`, `Niagara`)
- [ ] Create `Source/ProjectApocalypse/` folder structure (`Core/`, `Characters/`, `GameModes/`, etc.)
- [ ] Create `UApocalypseGameInstance`, `AApocalypseGameMode`, `AApocalypseGameState`, `AApocalypsePlayerState`, `AApocalypsePlayerController`
- [ ] Configure `DefaultEngine.ini`, `DefaultGame.ini`, and `ProjectApocalypseServer.Target.cs`
- [ ] Compile & verify clean Editor launch

## Phase 2: Playable Third-Person Character (**FIRST PLAYABLE MILESTONE**)
- [ ] Create `AApocalypseCharacter` with spring arm + third-person camera
- [ ] Set up Enhanced Input Mapping Context (`IMC_Default`) & Input Actions (Move, Look, Jump, Crouch, Sprint)
- [ ] Implement Walk, Run, Sprint, Jump, Crouch, and smooth camera rotation
- [ ] Create small playable greybox test level with stairs, ramps, obstacles, and lighting
- [ ] Test & verify smooth movement in PIE (Play In Editor)

## Phase 3: Character Animations, Advanced Locomotion & Camera
- [ ] Create `UApocalypseAnimInstance` C++ class driving state machine variables
- [ ] Configure Animation Blueprint (`ABP_ApocalypseCharacter`) with Idle/Walk/Run/Sprint/Jump/Land/Crouch/Prone blendspaces
- [ ] Implement Prone movement, Sliding, Vaulting over low obstacles, and Swimming
- [ ] Implement ADS / Shoulder-swap camera zoom interpolation
- [ ] Set up modular character mesh slots + male/female base character support

## Phase 4: Modular Weapon Framework
- [ ] Create `UWeaponDataAsset` (`UPrimaryDataAsset`) and weapon enums/structs
- [ ] Create `AWeaponBase` replicated actor with socket attachment to character hands & back holsters
- [ ] Implement Equip, Unequip, Weapon Switching, and Dropping
- [ ] Create initial weapon data assets across categories (AR, SMG, Sniper, Shotgun, LMG, Pistol, Melee, Throwable)
- [ ] Implement Attachment system (Scope, Silencer, Extended Mag, Foregrip, Stock, Muzzle)

## Phase 5: Shooting, Aiming, Reloading & Cosmetics
- [ ] Implement Aim Down Sights (ADS) and Hip Fire
- [ ] Implement server-validated shooting (hitscan & ballistic projectile with bullet drop for snipers, multi-pellet for shotguns)
- [ ] Implement recoil patterns, dynamic spread, and reload timer + animations
- [ ] Add Niagara muzzle flash, tracers, bullet impact particles, and gunfire audio
- [ ] Implement Throwables (Frag, Smoke, Flash, Tactical) & Melee attack
- [ ] Implement Weapon Skins (`UWeaponSkinDataAsset`) with inspection & zero stat advantage

## Phase 6: Health, Armor, Damage & Character Abilities
- [ ] Implement `UHealthArmorComponent` (Health, Armor Tier 1–3, Helmet Tier 1–3)
- [ ] Implement server-authoritative damage calculation (Headshot, Body, Limb, Fall damage)
- [ ] Implement Knockdown & Revive mechanics (for Duo/Squad) + Instant Elimination (for Solo)
- [ ] Implement Damage direction indicators & Kill notifications
- [ ] Implement `UAbilityComponent` + `UAbilityDataAsset` and build 6 original character abilities (Active + Passive)

## Phase 7: Loot & Inventory System
- [ ] Create `UItemDataAsset` (`UPrimaryDataAsset`) for weapons, ammo, healing, armor, helmets, backpacks, attachments, throwables
- [ ] Create `ALootPickup` world actor with rarity glow & interaction prompt
- [ ] Build `UInventoryComponent` (equip slots, backpack capacity limits, stacking, swapping, quick-use healing)
- [ ] Build functional Inventory & Loot UI connected to server RPCs

## Phase 8: First Playable Battle Royale Island Section
- [ ] Build modular environment building blocks (houses, warehouses, roads, bridges, rocks, foliage)
- [ ] Create Starter Island map (`L_Island_Alpha`) with 2 initial POIs (e.g., Coastal Town & Military Outpost), terrain, water, and interactive doors
- [ ] Add loot spawn tables & POI spawn markers
- [ ] Configure LODs, HLODs, and culling volumes for smooth Mac/PC/Mobile FPS

## Phase 9: Parachute & Safe Zone Systems
- [ ] Build `AAircraftActor` flight path generator across the island
- [ ] Build `UParachuteComponent` (aircraft seat -> jump -> freefall -> parachute deploy -> directional glide -> landing)
- [ ] Build `ASafeZoneManager` with configurable multi-stage shrink timing, boundary wall shader, minimap circle sync, and outside-zone damage

## Phase 10: Battle Royale Match Management
- [ ] Implement full match state machine in `AApocalypseGameMode` (Lobby/Wait -> Aircraft -> Combat -> Victory/Elimination -> Results)
- [ ] Implement **Solo Mode** and **Practice Mode** (with AI practice targets/bots strictly scoped to Practice Mode)
- [ ] Implement Spectator mode for eliminated players
- [ ] Expand to Duo, Squad, Custom Room, and Training Ground modes

## Phase 11: Vehicle Framework
- [ ] Implement `AApocalypseVehicleBase` using Chaos Vehicles (enter/exit, driver/passenger seats, fuel, vehicle health/explosion, audio)
- [ ] Build and verify **1st complete vehicle (Jeep)** end-to-end
- [ ] Expand to Sports Car, Motorcycle, Pickup Truck, and Armored Transport

## Phase 12: Menus, 3D Lobby & In-Game HUD
- [ ] Build 3D Lobby level with animated character showcase, rotation, weapon preview, and mode selection
- [ ] Build Main Menu (Profile, Level, Currency, Character/Skin customization, Settings, Friends, Events)
- [ ] Build full In-Game HUD (Health, Armor, Minimap, Zone Timer, Alive Count, Kills, Weapon/Ammo, Action buttons)
- [ ] Build Result Screen (Win/Defeat, Kills, Damage, Survival Time, XP & Rank rewards)

## Phase 13: Real Online Multiplayer & Dedicated Server
- [ ] Compile Dedicated Server target & test multi-client networked sessions (Client 1, Client 2, Dedicated Server)
- [ ] Verify movement, shooting, damage, loot, vehicles, parachute, and safe zone replication under simulated latency/packet loss
- [ ] Implement disconnection/reconnection handling and matchmaking / OnlineSubsystem hooks
- [ ] Profile network bandwidth and replication relevancy toward 50-player capacity

## Phase 14: Player Progression, Ranks & Rewards
- [ ] Implement `USaveGame` local persistence + backend integration contracts (no hardcoded credentials)
- [ ] Implement Player Profile, Match History, XP/Leveling, and Rank Ladder (Bronze → Grandmaster)
- [ ] Implement Daily/Weekly Missions, Achievement rewards, and Unlockable Cosmetics (Outfits, Skins, Emotes, Parachutes, Backpacks, Vehicles)

## Phase 15: PC Optimization & Windows Build Pipeline
- [ ] Profile CPU, GPU, and memory in Unreal Insights
- [ ] Configure Low / Medium / High PC scalability presets
- [ ] Build & test Windows (`Win64`) client and dedicated server on Windows PC with Visual Studio 2022

## Phase 16: Android Mobile Support & Touch Controls
- [ ] Build customizable Touch Control HUD (Virtual joystick, camera drag, action buttons, size/position/sensitivity settings)
- [ ] Configure Android SDK/NDK/Vulkan rendering, mobile material shaders, and aspect-ratio safe zones
- [ ] Package `.apk` / `.aab` and test on physical Android hardware

## Phase 17: Full Map Expansion, Audio Polish & Release QA
- [ ] Expand island using World Partition to all 12 POIs (Abandoned City, Military Base, Airport, Industrial Zone, Dense Forest, Mountain Region, Desert Village, Coastal Town, Underground Bunker, Research Facility, Harbor, Residential Area)
- [ ] Complete spatial audio, music, ambience, and attenuation pass
- [ ] Execute full multiplayer regression, performance, and release-build checklist
