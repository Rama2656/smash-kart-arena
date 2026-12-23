import * as THREE from 'three';
import {
  ARENA_HALF_SIZE,
  BOT_ROSTER,
  MATCH_DURATION_SECONDS,
} from './config.js';
import { SoundEngine } from './audio/SoundEngine.js';
import { Arena } from './world/Arena.js';
import { Kart } from './entities/Kart.js';
import { WeaponManager } from './weapons/WeaponManager.js';
import { CollisionPhysics } from './physics/CollisionPhysics.js';
import { BotController } from './ai/BotController.js';
import { HUD } from './ui/HUD.js';

class SmashKartsGame {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.3, 420);

    this.sound = new SoundEngine();
    this.arena = new Arena(this.scene);
    this.hud = new HUD();

    this.weapons = new WeaponManager(this.scene, this.arena, this.sound, (attacker, victim, icon) => {
      this._handleKillEvent(attacker, victim, icon);
    });
    this.physics = new CollisionPhysics(this.arena, this.weapons, this.sound);

    this.karts = [];
    this.botControllers = [];
    this.player = null;

    this.state = 'MENU'; // MENU | PLAYING | GAME_OVER
    this.timeRemaining = MATCH_DURATION_SECONDS;
    this.lastSecondAnnounced = -1;
    this.elapsed = 0;

    // Camera spring-damping state
    this.camPos = new THREE.Vector3(0, 12, -20);
    this.camTarget = new THREE.Vector3(0, 2, 0);
    this.lookBehind = false;
    this.prevLookBehind = false;

    // Input tracking
    this.keys = new Set();
    this.mouseFire = false;
    this.mouseLookBack = false;

    this._createRacers();
    this._bindEvents();
    this._positionMenuCamera();

    this.lastFrameTime = performance.now();
    this.fpsCounter = 0;
    this.fpsTimer = 0;
    this.currentFps = 60;

    window.__SMASH_KARTS__ = {
      getState: () => ({
        state: this.state,
        fps: this.currentFps,
        timeRemaining: this.timeRemaining,
        playerPos: this.player ? this.player.pos.toArray() : null,
        playerWeapon: this.player?.weapon?.id || null,
        kartsAlive: this.karts.filter((k) => k.alive).length,
      }),
    };

    requestAnimationFrame((t) => this._loop(t));
  }

  _createRacers() {
    this.player = new Kart({
      id: 'player',
      name: 'AceDriver',
      isPlayer: true,
      bodyColor: 0x2563eb,
      hatColor: 0xf8fafc,
      hatStyle: 'helmet',
      scene: this.scene,
    });
    this.karts.push(this.player);

    for (const botCfg of BOT_ROSTER) {
      const botKart = new Kart({
        id: botCfg.id,
        name: botCfg.name,
        isPlayer: false,
        bodyColor: botCfg.color,
        hatColor: botCfg.hatColor,
        hatStyle: botCfg.hatStyle,
        scene: this.scene,
      });
      this.karts.push(botKart);
      this.botControllers.push(new BotController(botKart, this.arena, this.weapons));
    }

    this._resetRacersToSpawns(false);
    this.hud.initNameplates(this.karts);
  }

  _resetRacersToSpawns(withInvuln) {
    const spawns = this.arena.spawnPoints;
    this.karts.forEach((kart, idx) => {
      const sp = spawns[idx % spawns.length];
      kart.kills = 0;
      kart.deaths = 0;
      kart.spawnAt(sp.x, sp.y, sp.z, sp.yaw, withInvuln);
    });
  }

  _bindEvents() {
    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    });

    window.addEventListener('blur', () => {
      this.keys.clear();
      this.mouseFire = false;
      this.mouseLookBack = false;
    });

    window.addEventListener('keydown', (e) => {
      if (document.activeElement?.id === 'player-name-input') {
        if (e.code === 'Enter' && this.state === 'MENU') {
          this.startMatch();
        }
        return;
      }

      if (e.code === 'KeyM' && this.state === 'PLAYING') {
        const muted = this.sound.toggleMute();
        this.hud.setMuteIcon(muted);
      }
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        if (this.state === 'PLAYING') e.preventDefault();
      }
      this.keys.add(e.code);

      if (e.code === 'Space' && this.state === 'PLAYING') {
        this._tryPlayerFire();
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    this.canvas.addEventListener('mousedown', (e) => {
      if (this.state !== 'PLAYING') return;
      this.sound.init();
      if (e.button === 0) {
        this.mouseFire = true;
        this._tryPlayerFire();
      } else if (e.button === 2) {
        this.mouseLookBack = true;
      }
    });

    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.mouseFire = false;
      if (e.button === 2) this.mouseLookBack = false;
    });

    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    document.getElementById('mute-btn').addEventListener('click', () => {
      this.sound.init();
      const muted = this.sound.toggleMute();
      this.hud.setMuteIcon(muted);
    });

    document.getElementById('start-btn').addEventListener('click', () => this.startMatch());
    document.getElementById('play-again-btn').addEventListener('click', () => this.startMatch());
  }

  startMatch() {
    this.sound.init();
    const inputName = document.getElementById('player-name-input').value.trim();
    this.player.name = inputName || 'AceDriver';

    this.keys.clear();
    this.mouseFire = false;
    this.mouseLookBack = false;
    this.lookBehind = false;
    this.prevLookBehind = false;

    this.weapons.resetAll();
    this._resetRacersToSpawns(true);
    this.hud.clearKillFeed();

    this.timeRemaining = MATCH_DURATION_SECONDS;
    this.lastSecondAnnounced = -1;
    this.state = 'PLAYING';

    this.hud.showStartScreen(false);
    this.hud.showPodiumScreen(false);
    this.hud.showMatchHUD(true);
    this.hud.showBanner('GO! GRAB MYSTERY BOXES!', 2.2);

    const fwd = this.player.getForwardXZ();
    this.camPos.copy(this.player.pos).addScaledVector(fwd, -10.5);
    this.camPos.y += 5.4;
    this.camTarget.copy(this.player.pos).addScaledVector(fwd, 5);
    this.camTarget.y += 1.5;
  }

  _tryPlayerFire() {
    if (!this.player || !this.player.alive) return;
    const prevWeapon = this.player.weapon;
    if (prevWeapon && this.weapons.fireWeapon(this.player, this.karts)) {
      this.hud.showBanner(`${prevWeapon.icon} ${prevWeapon.name.toUpperCase()}!`, 1.0);
    }
  }

  _handleKillEvent(attacker, victim, icon) {
    this.hud.addKillFeed(attacker, victim, icon);
    if (attacker && attacker.isPlayer) {
      this.hud.showBanner(`💥 BLASTED ${victim.name.toUpperCase()}!`, 1.6);
    }
  }

  _readPlayerInput() {
    const k = this.keys;
    const up = k.has('KeyW') || k.has('ArrowUp');
    const down = k.has('KeyS') || k.has('ArrowDown');
    const left = k.has('KeyA') || k.has('ArrowLeft');
    const right = k.has('KeyD') || k.has('ArrowRight');
    const drift = k.has('ShiftLeft') || k.has('ShiftRight');

    this.player.input.throttle = (up ? 1 : 0) - (down ? 1 : 0);
    this.player.input.steer = (left ? 1 : 0) - (right ? 1 : 0);
    this.player.input.drift = drift;
    this.lookBehind = k.has('KeyC') || this.mouseLookBack;
  }

  _handleRespawns(dt) {
    for (const kart of this.karts) {
      if (kart.alive) continue;
      kart.respawnTimer -= dt;
      if (kart.respawnTimer <= 0) {
        let bestSpawn = this.arena.spawnPoints[0];
        let bestMinDist = -1;
        for (const sp of this.arena.spawnPoints) {
          let nearest = Infinity;
          for (const other of this.karts) {
            if (!other.alive || other === kart) continue;
            const d = Math.hypot(other.pos.x - sp.x, other.pos.z - sp.z);
            if (d < nearest) nearest = d;
          }
          if (nearest > bestMinDist) {
            bestMinDist = nearest;
            bestSpawn = sp;
          }
        }
        kart.spawnAt(bestSpawn.x, bestSpawn.y, bestSpawn.z, bestSpawn.yaw, true);
        if (kart.isPlayer) {
          this.sound.playRespawn();
        }
      }
    }
  }

  _updateCamera(dt) {
    const p = this.player;
    const fwd = p.getForwardXZ();
    const dirSign = this.lookBehind ? 1 : -1;

    const desiredPos = new THREE.Vector3(
      p.pos.x + fwd.x * 10.6 * dirSign,
      p.pos.y + 5.1,
      p.pos.z + fwd.z * 10.6 * dirSign
    );

    const lookOffset = this.lookBehind ? -4.5 : 5.5;
    const desiredTarget = new THREE.Vector3(
      p.pos.x + fwd.x * lookOffset,
      p.pos.y + 1.6,
      p.pos.z + fwd.z * lookOffset
    );

    // Keep camera inside arena boundary walls so walls never obscure the kart
    const camLimit = ARENA_HALF_SIZE - 1.4;
    if (Math.abs(desiredPos.x) > camLimit || Math.abs(desiredPos.z) > camLimit) {
      desiredPos.x = THREE.MathUtils.clamp(desiredPos.x, -camLimit, camLimit);
      desiredPos.z = THREE.MathUtils.clamp(desiredPos.z, -camLimit, camLimit);
      desiredPos.y += 1.6;
    }

    // Ray-march from target to desired camera position to avoid obstacle occlusion
    const camRay = new THREE.Vector3().subVectors(desiredPos, desiredTarget);
    const rayDist = camRay.length();
    if (rayDist > 1) {
      const rayDir = camRay.clone().divideScalar(rayDist);
      for (let d = 2.5; d <= rayDist; d += 1.1) {
        const sx = desiredTarget.x + rayDir.x * d;
        const sy = desiredTarget.y + rayDir.y * d;
        const sz = desiredTarget.z + rayDir.z * d;
        if (this.arena.isPointBlocked(sx, sy, sz)) {
          desiredPos.copy(desiredTarget).addScaledVector(rayDir, Math.max(2.2, d - 1.0));
          desiredPos.y += 1.0;
          break;
        }
      }
    }

    // Snap cleanly on look-behind toggle so camera doesn't pass through kart
    if (this.lookBehind !== this.prevLookBehind) {
      this.camPos.copy(desiredPos);
      this.camTarget.copy(desiredTarget);
      this.prevLookBehind = this.lookBehind;
    } else {
      const posAlpha = 1 - Math.exp(-10.0 * dt);
      const tgtAlpha = 1 - Math.exp(-14.0 * dt);
      this.camPos.lerp(desiredPos, posAlpha);
      this.camTarget.lerp(desiredTarget, tgtAlpha);
    }

    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camTarget);

    const targetFov = p.boostTimer > 0 ? 74 : p.isDrifting ? 65 : 62;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, Math.min(1, dt * 8));
      this.camera.updateProjectionMatrix();
    }
  }

  _positionMenuCamera() {
    const angle = this.elapsed * 0.22;
    this.camera.position.set(Math.cos(angle) * 64, 30, Math.sin(angle) * 64);
    this.camera.lookAt(0, 2, 0);
  }

  _endMatch() {
    this.state = 'GAME_OVER';
    this.keys.clear();
    this.mouseFire = false;
    this.mouseLookBack = false;
    this.sound.updateEngine(0, false, false, false);
    this.hud.showMatchHUD(false);
    this.hud.renderPodium(this.karts);
    this.hud.showPodiumScreen(true);
  }

  _loop(now) {
    requestAnimationFrame((t) => this._loop(t));

    const dt = Math.min(0.05, (now - this.lastFrameTime) / 1000);
    this.lastFrameTime = now;
    this.elapsed += dt;

    this.fpsCounter += 1;
    this.fpsTimer += dt;
    if (this.fpsTimer >= 0.5) {
      this.currentFps = Math.round(this.fpsCounter / this.fpsTimer);
      this.fpsCounter = 0;
      this.fpsTimer = 0;
    }

    this.arena.update(this.elapsed);

    if (this.state === 'MENU' || this.state === 'GAME_OVER') {
      this._positionMenuCamera();
      this.weapons.update(dt, [], this.elapsed, null);
      this.renderer.render(this.scene, this.camera);
      return;
    }

    this.timeRemaining -= dt;
    const secsCeil = Math.ceil(this.timeRemaining);
    if (secsCeil <= 5 && secsCeil >= 1 && secsCeil !== this.lastSecondAnnounced) {
      this.lastSecondAnnounced = secsCeil;
      this.sound.playCountdownTick();
    }

    if (this.timeRemaining <= 0) {
      this.timeRemaining = 0;
      this._endMatch();
      this.renderer.render(this.scene, this.camera);
      return;
    }

    this._readPlayerInput();
    for (const bot of this.botControllers) {
      bot.update(dt, this.karts);
    }

    for (const kart of this.karts) {
      this.physics.updateKart(kart, dt);
    }
    this.physics.resolveKartCollisions(this.karts);

    this.weapons.updateBursts(this.karts, dt);
    this.weapons.update(dt, this.karts, this.elapsed, this.player.pos);
    this._handleRespawns(dt);

    for (const kart of this.karts) {
      kart.syncVisual(dt);
    }

    this.sound.updateEngine(
      this.player.getHorizontalSpeed() / 34,
      this.player.isDrifting,
      this.player.boostTimer > 0,
      this.player.alive
    );

    this._updateCamera(dt);
    this.hud.update(
      dt,
      this.timeRemaining,
      this.player,
      this.karts,
      this.weapons,
      this.arena,
      this.camera,
      this.renderer
    );

    this.renderer.render(this.scene, this.camera);
  }
}

new SmashKartsGame();
