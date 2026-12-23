import * as THREE from 'three';
import { WEAPON_LIST, WEAPON_TYPES } from '../config.js';

export class WeaponManager {
  constructor(scene, arena, sound, onKillCallback) {
    this.scene = scene;
    this.arena = arena;
    this.sound = sound;
    this.onKill = onKillCallback;

    this.boxes = [];
    this.projectiles = [];
    this.mines = [];
    this.particles = [];

    this._initMysteryBoxes();
    this._initParticlePool();
  }

  _initMysteryBoxes() {
    const cubeGeo = new THREE.BoxGeometry(1.8, 1.8, 1.8);
    const auraGeo = new THREE.BoxGeometry(2.2, 2.2, 2.2);
    const coreGeo = new THREE.OctahedronGeometry(0.68, 0);
    const ringGeo = new THREE.RingGeometry(1.15, 1.45, 20);

    for (const sp of this.arena.boxSpawnPoints) {
      const group = new THREE.Group();
      group.position.set(sp.x, sp.y, sp.z);

      const boxMesh = new THREE.Mesh(
        cubeGeo,
        new THREE.MeshStandardMaterial({
          color: 0xfacc15,
          emissive: 0xd97706,
          emissiveIntensity: 0.6,
          roughness: 0.25,
          metalness: 0.2,
          transparent: true,
          opacity: 0.86,
        })
      );
      boxMesh.castShadow = true;

      const wireAura = new THREE.Mesh(
        auraGeo,
        new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          wireframe: true,
          transparent: true,
          opacity: 0.65,
        })
      );

      const innerGem = new THREE.Mesh(
        coreGeo,
        new THREE.MeshBasicMaterial({ color: 0xffffff })
      );

      group.add(boxMesh, wireAura, innerGem);
      this.scene.add(group);

      const floorRing = new THREE.Mesh(
        ringGeo,
        new THREE.MeshBasicMaterial({
          color: 0xfacc15,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.45,
        })
      );
      floorRing.rotation.x = -Math.PI / 2;
      floorRing.position.set(sp.x, sp.y - 1.12, sp.z);
      this.scene.add(floorRing);

      this.boxes.push({
        baseY: sp.y,
        pos: new THREE.Vector3(sp.x, sp.y, sp.z),
        group,
        wireAura,
        floorRing,
        active: true,
        respawnTimer: 0,
      });
    }
  }

  _initParticlePool() {
    const geo = new THREE.SphereGeometry(1, 6, 6);
    for (let i = 0; i < 260; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1 });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 1,
        size: 0.2,
        active: false,
      });
    }
  }

  spawnParticle(x, y, z, vx, vy, vz, color, size = 0.3, life = 0.45) {
    for (const p of this.particles) {
      if (!p.active) {
        p.active = true;
        p.life = life;
        p.maxLife = life;
        p.size = size;
        p.vel.set(vx, vy, vz);
        p.mesh.position.set(x, y, z);
        p.mesh.scale.setScalar(size);
        p.mesh.material.color.setHex(color);
        p.mesh.material.opacity = 1;
        p.mesh.visible = true;
        return;
      }
    }
  }

  spawnExplosion(x, y, z, radius = 4.5, customColor = null) {
    const count = 24;
    for (let i = 0; i < count; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI;
      const speed = 5 + Math.random() * 14;
      const color = customColor ?? (i % 3 === 0 ? 0xfef08a : i % 3 === 1 ? 0xf97316 : 0xef4444);
      this.spawnParticle(
        x,
        y + 0.6,
        z,
        Math.sin(phi) * Math.cos(theta) * speed,
        Math.abs(Math.cos(phi)) * speed + 3,
        Math.sin(phi) * Math.sin(theta) * speed,
        color,
        0.35 + (radius / 5) * 0.32,
        0.48 + Math.random() * 0.28
      );
    }
  }

  resetAll() {
    for (const box of this.boxes) {
      box.active = true;
      box.respawnTimer = 0;
      box.group.visible = true;
      box.floorRing.visible = true;
    }
    for (const p of this.projectiles) {
      this.scene.remove(p.mesh);
    }
    this.projectiles = [];
    for (const m of this.mines) {
      this.scene.remove(m.mesh);
    }
    this.mines = [];
    for (const pt of this.particles) {
      pt.active = false;
      pt.mesh.visible = false;
    }
  }

  fireWeapon(kart, karts) {
    if (!kart.alive || !kart.weapon) return false;
    const weaponId = kart.weapon.id;
    kart.weapon = null;

    if (weaponId === WEAPON_TYPES.HOMING_ROCKET.id) {
      this._spawnRocket(kart);
      if (kart.isPlayer) this.sound.playRocketLaunch();
      return true;
    }

    if (weaponId === WEAPON_TYPES.TRIPLE_MG.id) {
      kart.pendingBurst = 3;
      kart.burstCooldown = 0;
      return true;
    }

    if (weaponId === WEAPON_TYPES.SPIKY_MINE.id) {
      this._spawnMine(kart);
      if (kart.isPlayer) this.sound.playMineDrop();
      return true;
    }

    if (weaponId === WEAPON_TYPES.SHIELD_BUBBLE.id) {
      kart.shieldTimer = 6.0;
      if (kart.isPlayer) this.sound.playShieldActivate();
      return true;
    }

    void karts;
    return false;
  }

  _spawnRocket(owner) {
    const group = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.24, 1.4, 10),
      new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0x991b1b, roughness: 0.3 })
    );
    body.rotation.x = Math.PI / 2;

    const tip = new THREE.Mesh(
      new THREE.ConeGeometry(0.24, 0.55, 10),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.3 })
    );
    tip.rotation.x = Math.PI / 2;
    tip.position.z = 0.96;

    group.add(body, tip);

    const fwd = owner.getForwardXZ();
    const startPos = owner.pos.clone().addScaledVector(fwd, 2.35);
    startPos.y += 1.0;

    group.position.copy(startPos);
    group.rotation.y = owner.yaw;
    this.scene.add(group);

    this.projectiles.push({
      type: 'ROCKET',
      owner,
      mesh: group,
      pos: startPos,
      vel: fwd.clone().multiplyScalar(56),
      speed: 56,
      damage: 100,
      splashRadius: 5.4,
      life: 4.5,
      trailTimer: 0,
    });
  }

  _spawnBullet(owner, karts) {
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.14, 1.4, 8),
      new THREE.MeshBasicMaterial({ color: 0xfef08a })
    );
    mesh.rotation.x = Math.PI / 2;

    const spread = (Math.random() - 0.5) * 0.05;
    const yaw = owner.yaw + spread;
    const dir = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));

    // Subtle pitch aim-assist toward enemy directly ahead
    if (karts) {
      let bestDist = 55;
      for (const other of karts) {
        if (!other.alive || other === owner) continue;
        const to = new THREE.Vector3(other.pos.x - owner.pos.x, other.pos.y - owner.pos.y, other.pos.z - owner.pos.z);
        const dist = to.length();
        if (dist < bestDist && dist > 1) {
          const flat = new THREE.Vector3(to.x, 0, to.z).normalize();
          if (flat.x * dir.x + flat.z * dir.z > 0.85) {
            bestDist = dist;
            dir.y = THREE.MathUtils.clamp((other.pos.y - owner.pos.y) / dist, -0.35, 0.35);
            dir.normalize();
          }
        }
      }
    }

    const startPos = owner.pos.clone().addScaledVector(dir, 2.2);
    startPos.y += 0.95;

    mesh.position.copy(startPos);
    const holder = new THREE.Group();
    holder.position.copy(startPos);
    holder.add(mesh);
    mesh.position.set(0, 0, 0);
    holder.lookAt(startPos.clone().add(dir));
    this.scene.add(holder);

    // Muzzle spark
    this.spawnParticle(startPos.x, startPos.y, startPos.z, dir.x * 8, 1.5, dir.z * 8, 0xfef08a, 0.28, 0.12);

    this.projectiles.push({
      type: 'BULLET',
      owner,
      mesh: holder,
      pos: startPos,
      vel: dir.multiplyScalar(95),
      speed: 95,
      damage: 38,
      splashRadius: 0,
      life: 1.4,
      trailTimer: 0,
    });

    if (owner.isPlayer) {
      this.sound.playMachineGun();
    }
  }

  _spawnMine(owner) {
    const group = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.SphereGeometry(0.62, 12, 10),
      new THREE.MeshStandardMaterial({ color: 0x3b0764, roughness: 0.4, metalness: 0.35 })
    );
    group.add(body);

    const spikeMat = new THREE.MeshStandardMaterial({ color: 0xc084fc, roughness: 0.3 });
    const spikeDirs = [
      [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, -1],
      [0.7, 0.7, 0], [-0.7, 0.7, 0], [0, 0.7, 0.7], [0, 0.7, -0.7],
    ];
    for (const [dx, dy, dz] of spikeDirs) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.42, 6), spikeMat);
      const dir = new THREE.Vector3(dx, dy, dz).normalize();
      spike.position.copy(dir).multiplyScalar(0.65);
      spike.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      group.add(spike);
    }

    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xef4444 })
    );
    beacon.position.y = 0.85;
    group.add(beacon);

    const dangerRing = new THREE.Mesh(
      new THREE.RingGeometry(2.8, 3.2, 24),
      new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide, transparent: true, opacity: 0.28 })
    );
    dangerRing.rotation.x = -Math.PI / 2;
    dangerRing.position.y = -0.55;
    group.add(dangerRing);

    const fwd = owner.getForwardXZ();
    const dropPos = owner.pos.clone().addScaledVector(fwd, -2.5);
    const surf = this.arena.getSurfaceAt(dropPos.x, dropPos.z, owner.pos.y + 0.5);
    dropPos.y = surf.y + 0.62;

    group.position.copy(dropPos);
    this.scene.add(group);

    this.mines.push({
      owner,
      mesh: group,
      beacon,
      pos: dropPos,
      armTimer: 0.48,
      life: 26,
      triggerRadius: 3.4,
      blastRadius: 5.4,
      damage: 100,
    });
  }

  update(dt, karts, time, playerPos) {
    this._updateBoxes(dt, karts, time);
    this._updateProjectiles(dt, karts, playerPos);
    this._updateMines(dt, karts, time, playerPos);
    this._updateParticles(dt);
  }

  _updateBoxes(dt, karts, time) {
    for (const box of this.boxes) {
      if (!box.active) {
        box.respawnTimer -= dt;
        if (box.respawnTimer <= 0) {
          box.active = true;
          box.group.visible = true;
          box.floorRing.visible = true;
          this.spawnExplosion(box.pos.x, box.pos.y, box.pos.z, 1.5, 0xfacc15);
        }
        continue;
      }

      box.group.rotation.y += dt * 1.9;
      box.wireAura.rotation.x += dt * 1.3;
      box.group.position.y = box.baseY + Math.sin(time * 3.2 + box.pos.x) * 0.28;

      for (const kart of karts) {
        if (!kart.alive || kart.weapon) continue; // Only consume box when slot is empty!
        const d = Math.hypot(kart.pos.x - box.pos.x, kart.pos.z - box.pos.z);
        if (d < 2.7 && Math.abs(kart.pos.y + 0.8 - box.pos.y) < 2.4) {
          box.active = false;
          box.respawnTimer = 5.0;
          box.group.visible = false;
          box.floorRing.visible = false;

          kart.weapon = WEAPON_LIST[Math.floor(Math.random() * WEAPON_LIST.length)];

          if (kart.isPlayer) {
            this.sound.playBoxPickup();
          }
          for (let i = 0; i < 12; i++) {
            this.spawnParticle(
              box.pos.x,
              box.pos.y,
              box.pos.z,
              (Math.random() - 0.5) * 9,
              3 + Math.random() * 5,
              (Math.random() - 0.5) * 9,
              0xfacc15,
              0.25,
              0.42
            );
          }
          break;
        }
      }
    }
  }

  updateBursts(karts, dt) {
    for (const kart of karts) {
      if (!kart.alive || kart.pendingBurst <= 0) continue;
      kart.burstCooldown -= dt;
      if (kart.burstCooldown <= 0) {
        this._spawnBullet(kart, karts);
        kart.pendingBurst -= 1;
        kart.burstCooldown = 0.095;
      }
    }
  }

  _updateProjectiles(dt, karts, playerPos) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const proj = this.projectiles[i];
      proj.life -= dt;

      if (proj.type === 'ROCKET') {
        const currentDir = proj.vel.clone().normalize();
        let bestTarget = null;
        let bestScore = Infinity;

        for (const k of karts) {
          if (!k.alive || k === proj.owner) continue;
          const toTarget = new THREE.Vector3().subVectors(k.pos, proj.pos);
          const dist = toTarget.length();
          if (dist > 78 || dist < 0.5) continue;
          const flatDir = new THREE.Vector3(toTarget.x, 0, toTarget.z).normalize();
          const dot = currentDir.x * flatDir.x + currentDir.z * flatDir.z;
          if (dot > 0.15 && dist < bestScore) {
            bestScore = dist;
            bestTarget = k;
          }
        }

        if (bestTarget) {
          const desired = new THREE.Vector3(
            bestTarget.pos.x - proj.pos.x,
            bestTarget.pos.y + 0.9 - proj.pos.y,
            bestTarget.pos.z - proj.pos.z
          ).normalize();

          const maxTurn = 3.8 * dt;
          const newDir = currentDir.lerp(desired, Math.min(1, maxTurn)).normalize();
          proj.vel.copy(newDir).multiplyScalar(proj.speed);
        } else {
          // Gentle terrain-following height clearance when no target locked
          const surf = this.arena.getSurfaceAt(proj.pos.x, proj.pos.z, proj.pos.y + 1.0);
          const desiredY = surf.y + 1.0;
          proj.pos.y = THREE.MathUtils.lerp(proj.pos.y, desiredY, Math.min(1, dt * 6));
        }

        const flightDir = proj.vel.clone().normalize();
        proj.mesh.lookAt(proj.pos.clone().add(flightDir));

        proj.trailTimer -= dt;
        if (proj.trailTimer <= 0) {
          proj.trailTimer = 0.025;
          this.spawnParticle(
            proj.pos.x,
            proj.pos.y,
            proj.pos.z,
            (Math.random() - 0.5) * 2,
            (Math.random() - 0.5) * 2,
            (Math.random() - 0.5) * 2,
            0xf97316,
            0.26,
            0.26
          );
        }
      }

      proj.pos.addScaledVector(proj.vel, dt);
      proj.mesh.position.copy(proj.pos);

      let exploded = proj.life <= 0 || this.arena.isPointBlocked(proj.pos.x, proj.pos.y, proj.pos.z);

      let directVictim = null;
      if (!exploded) {
        for (const k of karts) {
          if (!k.alive || k === proj.owner) continue;
          const dx = k.pos.x - proj.pos.x;
          const dz = k.pos.z - proj.pos.z;
          const dy = k.pos.y + 0.95 - proj.pos.y;
          if (dx * dx + dz * dz < 4.8 && Math.abs(dy) < 2.1) {
            exploded = true;
            directVictim = k;
            break;
          }
        }
      }

      if (exploded) {
        if (proj.type === 'ROCKET') {
          this._detonateSplash(proj.pos, proj.splashRadius, proj.damage, proj.owner, karts, '🚀', playerPos);
        } else if (directVictim) {
          const res = directVictim.applyDamage(proj.damage, proj.owner);
          if (res.blocked) {
            this.spawnExplosion(proj.pos.x, proj.pos.y, proj.pos.z, 2.0, 0x38bdf8);
            if (proj.owner.isPlayer || directVictim.isPlayer) this.sound.playShieldDeflect();
          } else if (res.hit) {
            this.spawnExplosion(proj.pos.x, proj.pos.y, proj.pos.z, 1.8);
            if (proj.owner.isPlayer) this.sound.playHit();
            if (directVictim.isPlayer) this.sound.playDamageImpact();
            if (res.killed) {
              this.spawnExplosion(directVictim.pos.x, directVictim.pos.y, directVictim.pos.z, 4.5);
              this.onKill(proj.owner, directVictim, '🔫');
            }
          }
        }
        this.scene.remove(proj.mesh);
        this.projectiles.splice(i, 1);
      }
    }
  }

  _updateMines(dt, karts, time, playerPos) {
    for (let i = this.mines.length - 1; i >= 0; i--) {
      const m = this.mines[i];
      m.life -= dt;
      if (m.armTimer > 0) m.armTimer -= dt;

      m.mesh.rotation.y += dt * 2.2;
      const blink = m.armTimer <= 0 && Math.sin(time * 14) > 0;
      m.beacon.material.color.setHex(blink ? 0xfef08a : 0xef4444);

      let detonate = m.life <= 0;
      if (!detonate && m.armTimer <= 0) {
        for (const k of karts) {
          if (!k.alive) continue;
          if (k === m.owner && m.life > 23.5) continue;
          const dist = Math.hypot(k.pos.x - m.pos.x, k.pos.z - m.pos.z);
          if (dist < m.triggerRadius && Math.abs(k.pos.y - m.pos.y) < 2.2) {
            detonate = true;
            break;
          }
        }
      }

      if (detonate) {
        this._detonateSplash(m.pos, m.blastRadius, m.damage, m.owner, karts, '💣', playerPos);
        this.scene.remove(m.mesh);
        this.mines.splice(i, 1);
      }
    }
  }

  _detonateSplash(pos, radius, damage, attacker, karts, weaponIcon, playerPos) {
    this.spawnExplosion(pos.x, pos.y, pos.z, radius);
    const distToPlayer = playerPos ? pos.distanceTo(playerPos) : 10;
    this.sound.playExplosion(1 - distToPlayer / 95);

    for (const k of karts) {
      if (!k.alive) continue;
      const dist = Math.hypot(k.pos.x - pos.x, k.pos.z - pos.z);
      if (dist <= radius && Math.abs(k.pos.y - pos.y) < 3.6) {
        const res = k.applyDamage(damage, attacker);
        if (res.blocked) {
          this.spawnExplosion(k.pos.x, k.pos.y + 0.8, k.pos.z, 2.2, 0x38bdf8);
          if (k.isPlayer || attacker?.isPlayer) this.sound.playShieldDeflect();
        } else if (res.killed) {
          this.onKill(attacker, k, weaponIcon);
        } else if (res.hit) {
          const pushDir = new THREE.Vector3(k.pos.x - pos.x, 0, k.pos.z - pos.z).normalize();
          k.vel.x += pushDir.x * 20;
          k.vel.z += pushDir.z * 20;
          k.vel.y = Math.max(k.vel.y, 8);
          if (k.isPlayer) this.sound.playDamageImpact();
        }
      }
    }
  }

  _updateParticles(dt) {
    for (const p of this.particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      p.mesh.position.addScaledVector(p.vel, dt);
      p.vel.y -= 9 * dt;
      const ratio = p.life / p.maxLife;
      p.mesh.material.opacity = ratio;
      p.mesh.scale.setScalar(p.size * (0.4 + 0.6 * ratio));
    }
  }
}
