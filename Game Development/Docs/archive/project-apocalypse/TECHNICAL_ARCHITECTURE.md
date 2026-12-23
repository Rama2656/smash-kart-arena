# Project Apocalypse — Technical Architecture Document

**Genre:** Online Multiplayer 3D Battle Royale (Third-Person Competitive Survival Shooter)  
**Original IP:** Project Apocalypse (all characters, maps, weapons, abilities, UI, audio, and cosmetics are 100% original)  
**Engine:** Unreal Engine 5 (C++ & Blueprints)  
**Target Player Count:** Scalable architecture supporting up to 50 players per match  
**Development Machine:** MacBook Air M4 (Apple Silicon `arm64`, 10-core CPU, 16 GB Unified Memory, macOS 27.2.1)  
**Target Platforms:** Windows PC (`Win64`) & Android Mobile (`ARM64`)

---

## 1. Cross-Platform Architecture & Build Strategy

| Concern | macOS (Primary Dev Machine) | Android Mobile (Target) | Windows PC (Target) |
| :--- | :--- | :--- | :--- |
| **Role** | Primary C++ / Blueprint development, PIE & local multiplayer testing | Mobile packaging (`.apk` / `.aab`), touch HUD, mobile scalability | Shipping PC client & Dedicated Server builds |
| **Compiler / SDK** | Full Xcode + Apple Clang (`arm64`) | Android Studio + NDK + SDK + JDK 17 | Windows 10/11 PC + Visual Studio 2022 (MSVC + Win10/11 SDK) |
| **Rendering Path** | Metal (Desktop/Mobile Preview) | Vulkan / OpenGL ES 3.2 (Mobile Forward / Deferred) | DirectX 12 / DirectX 11 (SM5/SM6) |
| **Cross-Compilation Note** | **Cannot compile `Win64` binaries natively.** | Built directly from macOS once Android SDK/NDK/JDK are configured. | Must be compiled & packaged on a Windows PC or Windows CI runner. |

### MacBook Air M4 (16 GB RAM) Optimization Guidelines
- Limit Unreal Build Tool (`UBT`) parallel compile actions if memory pressure rises (`MaxParallelActions = 4` in `BuildConfiguration.xml`).
- Use **Scalability: Medium** and disable hardware ray tracing / heavy Lumen GI during active C++ iteration so the Editor runs smoothly within 16 GB unified memory.
- Keep **World Partition** streaming grid cell sizes conservative so only active island regions stay resident in RAM.

---

## 2. C++ Module & Source Directory Layout

All C++ gameplay systems live under `Source/ProjectApocalypse/` with strict separation between **gameplay simulation**, **networking/replication**, **data definitions**, and **UI presentation**:

```text
Source/ProjectApocalypse/
├── ProjectApocalypse.Build.cs
├── ProjectApocalypse.h / .cpp
├── Core/                     # GameInstance, global types, tags, interfaces, subsystems
├── Characters/               # AApocalypseCharacter, customization slots, AnimInstance
├── CharacterAbilities/       # UAbilityComponent, UAbilityDataAsset, active/passive abilities
├── Weapons/                  # AWeaponBase, projectiles, attachments, ballistics, skins
├── Combat/                   # Hit detection, damage types, headshot/limb multipliers
├── Inventory/                # UInventoryComponent, equipment slots, quick-use, capacity
├── Items/                    # UItemDataAsset, ALootPickup, armor/helmet/healing definitions
├── Vehicles/                 # Chaos vehicle base, seats, fuel, vehicle health/damage
├── GameModes/                # Server-only match rules (Solo, Practice, Duo, Squad, Custom)
├── GameStates/               # Replicated match phase, timers, alive count, kill feed
├── PlayerControllers/        # Input mapping (Desktop + Touch), camera modes, HUD ownership
├── Multiplayer/              # OnlineSubsystem/Session wrappers, team/squad logic
├── Networking/               # Replication helpers, lag-compensation & relevancy settings
├── Matchmaking/              # Matchmaking interface, lobby-to-server travel, reconnect tokens
├── World/                    # Interactive doors, destructibles, POI streaming helpers
├── SafeZone/                 # ASafeZoneManager, phase data, boundary actor, damage ticker
├── UI/                       # Base UUserWidget classes, HUD, Inventory, Lobby, Results
├── Audio/                    # Sound manager subsystem, attenuation & mixer presets
├── Progression/              # Player profile, XP, ranks (Bronze -> Grandmaster), missions
└── SaveSystem/               # USaveGame for local settings, offline progression, HUD layout
```

### Key UE5 Module Dependencies (`ProjectApocalypse.Build.cs`)
- Core: `Core`, `CoreUObject`, `Engine`, `InputCore`, `EnhancedInput`
- Networking & Sessions: `NetCore`, `OnlineSubsystem`, `OnlineSubsystemUtils`
- UI: `UMG`, `Slate`, `SlateCore`, `CommonUI` (optional later for cross-platform input routing)
- Physics & Vehicles: `ChaosVehicles`, `PhysicsCore`
- VFX & Audio: `Niagara`, `AudioMixer`

---

## 3. Core Unreal Class Hierarchy

| UE Base Class | Project Class | Network Role | Responsibilities |
| :--- | :--- | :--- | :--- |
| `UGameInstance` | `UApocalypseGameInstance` | Local (Persistent) | Holds player profile, cosmetic loadout, graphics/touch settings, session management, and server travel helpers. |
| `AGameModeBase` | `AApocalypseGameMode` | **Server Only** | Runs match lifecycle (`WaitingForPlayers` → `BoardingAircraft` → `AircraftFlight` → `ActiveCombat` → `MatchEnded`), spawns aircraft & loot, validates all damage/eliminations, ticks safe zone transitions, determines winner. |
| `AGameStateBase` | `AApocalypseGameState` | Server → All Clients | Replicates current `EMatchPhase`, phase countdown timer, `AlivePlayerCount`, current/target Safe Zone circles, aircraft transform, and recent kill-feed entries. |
| `APlayerState` | `AApocalypsePlayerState` | Server → All Clients | Replicates player display name, `TeamId`, `Kills`, `DamageDealt`, `SurvivalTime`, `EPlayerMatchStatus` (`Alive`, `Knocked`, `Eliminated`, `Spectating`), and equipped character/cosmetics. |
| `APlayerController` | `AApocalypsePlayerController` | Server ↔ Owning Client | Binds Enhanced Input (Keyboard/Mouse + Android Virtual Touch), owns local HUD/Inventory/Pause widgets, manages spectator target switching, sends validated Server RPCs. |
| `ACharacter` | `AApocalypseCharacter` | Server ↔ Clients | Custom `UApocalypseMovementComponent` (walk, run, sprint, crouch, prone, swim, vault, slide), modular skeletal mesh parts, `UHealthArmorComponent`, `UInventoryComponent`, `UWeaponLoadoutComponent`, `UAbilityComponent`, `UParachuteComponent`. |

---

## 4. Server-Authoritative Multiplayer Architecture

### Authority Rules (Strict)
1. **Never trust client damage or hit claims:** Clients send firing direction/timestamp (`Server_FireWeapon`) and play local muzzle/sound prediction. The **Server** performs authoritative hit validation (raycast/ballistics with bounded lag check), calculates armor/headshot/limb damage, and updates replicated health.
2. **Never trust client inventory or ability cooldowns:** Picking up, dropping, equipping, healing, and triggering abilities go through `Server_*` RPCs with server-side range, capacity, and cooldown checks.
3. **Separate Visuals from Simulation:** `NetMulticast` RPCs or `RepNotify` callbacks only trigger cosmetic effects (muzzle flash, tracer, impact particle, reload montage, sound cues). Dedicated servers skip rendering/audio work via `IsRunningDedicatedServer()` / `!IsNetMode(NM_DedicatedServer)`.
4. **50-Player Scalability Plan:**
   - Configure `NetCullDistanceSquared` per actor type (loot items cull tightly at ~80m; characters/vehicles stay relevant further out).
   - Use adaptive `NetUpdateFrequency` (higher for nearby combat actors, lower for distant players).
   - Evaluate UE5 **Iris** or **Replication Graph** when scaling from prototype tests toward 50-player dedicated server load tests.
5. **Security & Backend:**
   - Dedicated server binary (`ProjectApocalypseServer.Target.cs`) separate from client target.
   - No hardcoded API keys or credentials in C++ or config files; use environment variables / secure runtime token exchange for backend player accounts, matchmaking, and stats.

---

## 5. Gameplay Systems Architecture

### 5.1 Character, Movement & Animation System
- **Locomotion States (`ECharacterStance` & `EMovementGait`):**
  - Grounded: Walk, Run, Sprint, Crouch, Prone, Slide (triggered from Sprint + Crouch).
  - Traversal: Jump, Vault/Mantle (capsule trace forward + height check), Swim (water physics volume).
  - Airborne BR: Aircraft Seat, Freefall, Parachute Glide, Landing Recovery.
- **Animation Architecture (`UApocalypseAnimInstance`):**
  - C++-driven thread-safe property updates (`NativeThreadSafeUpdateAnimation`) reading velocity, direction angle, stance, aim pitch/yaw, weapon category (`EWeaponType`), and ADS state.
  - State Machine for lower-body locomotion + **Layered Blend Per Bone** (`spine_01`) for upper-body weapon holding, aiming (Aim Offset), firing, and reloading.
  - Anim Montages for weapon reload, melee, hit reactions, vaulting, parachute open, emotes, and death/knockdown.
- **Modular Character Customization:**
  - Base body mesh + modular `USkeletalMeshComponent` slots (Headwear, Mask, Jacket, Trousers, Shoes, Gloves, Backpack) driven by `UCharacterCosmeticDataAsset` with `SetLeaderPoseComponent` so all parts share one skeleton animation.

### 5.2 Extensible Character Ability System
Implemented cleanly in `CharacterAbilities/` using a lightweight data-driven **`UAbilityComponent` + `UAbilityDataAsset`** (avoiding unnecessary GAS boilerplate unless later complexity justifies it, while remaining server-authoritative and modular):
- Each original character equips **1 Active Ability** (cooldown-based, server-validated) and **1 Passive Ability** (always-on modifier).
- **6 Original Character Concepts:**
  1. **Strider (Mobility):** *Active:* Kinetic Surge (+25% sprint speed for 6s, 45s CD) | *Passive:* +10% vault & slide speed.
  2. **Bastion (Defense):** *Active:* Aegis Pulse (deploys temporary 60 HP directional energy barrier / personal shield for 5s, 60s CD) | *Passive:* 10% reduced explosive damage.
  3. **Field Medic (Support):** *Active:* Bio-Beacon (small AoE healing pulse restoring 35 HP over 5s, 55s CD) | *Passive:* 25% faster medkit use and teammate revive speed.
  4. **Specter (Recon):** *Active:* Sonar Ping (marks nearby enemies within 35m on minimap for 4s, 50s CD) | *Passive:* Quieter crouch footsteps.
  5. **Gunsmith (Assault):** *Active:* Rapid Chamber (+35% reload speed & reduced recoil for 8s, 45s CD) | *Passive:* +15% spare ammo capacity.
  6. **Tactician (Utility):** *Active:* Smoke Veil (instant tactical micro-smoke screen at feet, 50s CD) | *Passive:* Grenade throw arc preview & +10% throwable range.

### 5.3 Modular Weapon & Ballistics System
- **Data-Driven Definition (`UWeaponDataAsset` : `UPrimaryDataAsset`):**
  - Weapon ID, Display Name, Category (`AssaultRifle`, `SMG`, `Sniper`, `Shotgun`, `LMG`, `Pistol`, `Melee`, `Throwable`), Rarity.
  - Base Damage, Headshot Multiplier, Limb Multiplier, Fire Rate (RPM), Fire Modes (`Single`, `Burst`, `Auto`), Magazine Size, Reload Duration, Effective Range, Bullet Speed (`0` = hitscan, `>0` = ballistic projectile with gravity drop), Recoil Pattern Curve, Spread Cone (Hip vs ADS), Compatible Attachment Slots.
- **Weapon Actor (`AWeaponBase`):**
  - Handles fire rate timer, ammo state (`CurrentAmmoInMag`), attachment meshes (Scope, Silencer, Extended Mag, Foregrip, Stock, Muzzle), recoil/spread calculation, Niagara muzzle/impact FX, and `UWeaponSkinDataAsset` material overrides (strictly cosmetic, zero gameplay stat change).
- **Throwables (`AThrowableBase`):**
  - Arc prediction + server-spawned projectile with fuse timer (Frag damage falloff, Smoke blocking line-of-sight/visuals, Flashbang screen/audio disorientation, Tactical deployable).

### 5.4 Loot, Inventory & Health/Armor
- **`UItemDataAsset` (`UPrimaryDataAsset`):** Defines stack size, weight/slot cost, rarity, icon, world static mesh, and effect parameters.
- **`UInventoryComponent`:**
  - Dedicated Weapon Slots: Primary 1, Primary 2, Sidearm, Melee, Throwable.
  - Equipment Slots: Helmet (Tier 1–3), Armor Vest (Tier 1–3), Backpack (Tier 1–3 increasing carry capacity).
  - Backpack Storage: Ammo pools by caliber, healing items (Bandage, Medkit, Energy Drink), spare attachments.
- **`UHealthArmorComponent`:**
  - Health (`0–100`), Armor Durability & Mitigation %, Helmet Headshot Mitigation %, Fall Damage calculation, Safe Zone periodic damage, **Knocked State** (Duo/Squad crawl + bleed-out timer + teammate revive) vs **Instant Elimination** (Solo).

### 5.5 Battle Royale Match Loop, Parachute, Safe Zone & Vehicles
- **Match Loop (`AApocalypseGameMode`):**
  - Lobby -> Matchmaking -> Warm-up Island -> Aircraft (`AAircraftActor` flying across randomized chord across the island) -> Jump (`Server_JumpFromAircraft`) -> Freefall -> Parachute (`UParachuteComponent` auto-deploys at minimum altitude or manually earlier, directional steering) -> Land -> Combat & Looting -> Shrinking Safe Zones -> Final Survivor / Team Victory -> Match Results Screen.
  - Game Modes: Start with **Solo** and **Practice Mode** (offline/single-player target & combat sandbox), then add **Duo**, **Squad**, **Custom Room**, and **Training Ground**.
- **Safe Zone (`ASafeZoneManager`):**
  - Configurable array of `FSafeZoneStage` (WaitDuration, ShrinkDuration, TargetRadiusRatio, DamagePerSecond).
  - Replicates `CurrentCenter`, `CurrentRadius`, `NextCenter`, `NextRadius`, `StageEndTime` to `AApocalypseGameState` so both the 3D cylinder boundary VFX and 2D Minimap stay perfectly synced.
- **Vehicles (`AApocalypseVehicleBase`):**
  - Built on Unreal Engine's **Chaos Vehicles** plugin.
  - Shared `UVehicleSeatComponent` (Driver + Passengers), Vehicle Health (smoke/fire/explosion states), Fuel system, Entry/Exit validation, Engine & Collision audio.
  - Phase-in order: **1. Jeep (4-seat utility)** fully tested first → Sports Car, Motorcycle, Pickup Truck, Armored Transport.

### 5.6 World & Map Strategy (12 Planned POIs)
- **Stage 1 (Prototype Map):** Small playable island section (`1 km × 1 km` or `1.5 km × 1.5 km`) containing 2 distinct POIs (e.g., **Coastal Town** + **Military Outpost**), roads, trees, water/river, and interactive doors so all gameplay systems are proven early.
- **Stage 2 (Full Island Expansion via World Partition + HLODs):**
  1. Abandoned City
  2. Military Base
  3. Airport
  4. Industrial Zone
  5. Dense Forest
  6. Mountain Region
  7. Desert Village
  8. Coastal Town
  9. Underground Bunker
  10. Research Facility
  11. Harbor
  12. Residential Area

### 5.7 UI/UX, Mobile Touch Controls & Audio
- **UI Framework:** UMG + C++ Widget base classes (`UApocalypseHUDWidget`, `UInventoryWidget`, `ULobbyWidget`, `UResultScreenWidget`, `UTouchControlsWidget`). Dark tactical aesthetic, smooth animations, 100% wired to live gameplay data (zero dead buttons).
- **Android Touch Controls:** Customizable layout widget saving button positions, sizes, opacity, and sensitivity into `UApocalypseSaveGame` (Left virtual joystick, Right camera drag zone, Fire, Aim, Jump, Crouch, Prone, Reload, Weapon Swap, Heal, Grenade).
- **Audio:** `UAudioManagerSubsystem`, separate Sound Classes (Master, SFX, Music, UI, Voice/Ambience), distance-based `USoundAttenuation` for footsteps, gunfire (near vs distant), vehicles, and explosions.

---

## 6. Asset Pipeline Policy

- **No manual binary `.uasset` creation** — all `.uasset` files must be created or imported through Unreal Editor.
- **No permanent placeholder cubes** — start with clean UE5 Mannequin/Starter Content only during greybox locomotion tests, then replace systematically with original Blender models or properly licensed free assets (Fab / Quixel Megascans / OpenGameArt / Freesound CC0/CC-BY with attribution).
- Whenever an asset is missing, log: (1) Asset name, (2) Required format (`.fbx`, `.wav`, `.png`), (3) Visual/audio spec, (4) Recommended licensed/free source, and (5) Unreal Editor import steps.
