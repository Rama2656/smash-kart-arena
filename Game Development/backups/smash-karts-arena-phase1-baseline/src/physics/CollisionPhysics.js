import * as THREE from 'three';
import { ARENA_HALF_SIZE, KART_CONFIG } from '../config.js';

export class CollisionPhysics {
  constructor(arena, weaponManager, sound) {
    this.arena = arena;
    this.weapons = weaponManager;
    this.sound = sound;
  }

  updateKart(kart, dt) {
    if (!kart.alive) return;

    if (kart.invulnTimer > 0) kart.invulnTimer = Math.max(0, kart.invulnTimer - dt);
    if (kart.shieldTimer > 0) kart.shieldTimer = Math.max(0, kart.shieldTimer - dt);
    if (kart.boostTimer > 0) kart.boostTimer = Math.max(0, kart.boostTimer - dt);

    const cfg = KART_CONFIG;
    const fwdX = Math.sin(kart.yaw);
    const fwdZ = Math.cos(kart.yaw);

    const forwardSpeed = kart.vel.x * fwdX + kart.vel.z * fwdZ;
    const absSpeed = Math.hypot(kart.vel.x, kart.vel.z);

    // Drift state handling
    const wantsDrift = kart.input.drift && kart.grounded && forwardSpeed > 10 && Math.abs(kart.input.steer) > 0.1;
    if (wantsDrift && !kart.isDrifting) {
      kart.isDrifting = true;
      kart.driftDir = Math.sign(kart.input.steer);
      kart.driftCharge = 0;
      if (kart.vel.y <= 0.1) {
        kart.vel.y = 4.6; // Snappy arcade drift hop
        kart.grounded = false;
      }
    } else if (kart.isDrifting) {
      if (!kart.input.drift || forwardSpeed < 4.5) {
        if (kart.driftCharge >= cfg.driftChargeThreshold) {
          kart.boostTimer = Math.max(kart.boostTimer, cfg.driftMiniBoostDuration);
          kart.vel.x += fwdX * 12;
          kart.vel.z += fwdZ * 12;
          if (kart.isPlayer) this.sound.playBoostPad();
        }
        kart.isDrifting = false;
        kart.driftDir = 0;
        kart.driftCharge = 0;
      } else if (kart.grounded) {
        kart.driftCharge = Math.min(1.5, kart.driftCharge + cfg.driftChargeRate * dt);
      }
    }

    // Responsive steering with low-speed floor
    const speedFactor = 0.28 + 0.72 * Math.min(1, absSpeed / 6.5);
    const dirSign = forwardSpeed >= -1.2 ? 1 : -1;
    let steerRate = cfg.turnSpeed * speedFactor * dirSign;
    let effectiveSteer = kart.input.steer;

    if (kart.isDrifting) {
      effectiveSteer = kart.driftDir * 0.52 + kart.input.steer * 0.48;
      steerRate *= cfg.driftTurnMultiplier;
    }

    kart.yaw += effectiveSteer * steerRate * dt;

    const nFwdX = Math.sin(kart.yaw);
    const nFwdZ = Math.cos(kart.yaw);
    const nRightX = -Math.cos(kart.yaw);
    const nRightZ = Math.sin(kart.yaw);

    const isBoosting = kart.boostTimer > 0;
    const maxFwd = cfg.maxSpeed + (isBoosting ? cfg.boostSpeedBonus : 0);

    if (kart.grounded) {
      if (kart.input.throttle > 0) {
        const accelBoost = isBoosting ? cfg.accel * 1.65 : cfg.accel;
        kart.vel.x += nFwdX * kart.input.throttle * accelBoost * dt;
        kart.vel.z += nFwdZ * kart.input.throttle * accelBoost * dt;
      } else if (kart.input.throttle < 0) {
        kart.vel.x += nFwdX * kart.input.throttle * cfg.reverseAccel * dt;
        kart.vel.z += nFwdZ * kart.input.throttle * cfg.reverseAccel * dt;
      }

      if (isBoosting && kart.input.throttle >= 0) {
        kart.vel.x += nFwdX * 24 * dt;
        kart.vel.z += nFwdZ * 24 * dt;
      }

      // Lateral grip damping (smoother drift slide without losing control)
      const newLat = kart.vel.x * nRightX + kart.vel.z * nRightZ;
      const grip = kart.isDrifting ? 4.4 : 11.2;
      const latKill = Math.min(1, grip * dt);
      kart.vel.x -= nRightX * newLat * latKill;
      kart.vel.z -= nRightZ * newLat * latKill;

      const dragFactor = Math.abs(kart.input.throttle) < 0.05 && !isBoosting ? cfg.groundDrag : 0.72;
      const damp = Math.exp(-dragFactor * dt);
      kart.vel.x *= damp;
      kart.vel.z *= damp;
    } else {
      const airDamp = Math.exp(-cfg.airDrag * dt);
      kart.vel.x *= airDamp;
      kart.vel.z *= airDamp;
    }

    // Clamp horizontal top speed
    const horizSpeed = Math.hypot(kart.vel.x, kart.vel.z);
    const newFwdSpeed = kart.vel.x * nFwdX + kart.vel.z * nFwdZ;
    const cap = newFwdSpeed < -1 ? cfg.maxReverseSpeed : maxFwd;
    if (horizSpeed > cap) {
      const scale = cap / horizSpeed;
      kart.vel.x *= scale;
      kart.vel.z *= scale;
    }

    const prevSurf = this.arena.getSurfaceAt(kart.pos.x, kart.pos.z, kart.pos.y);
    const prevSlopeSpeed = kart.vel.x * prevSurf.slopeX + kart.vel.z * prevSurf.slopeZ;
    const wasGrounded = kart.grounded;

    // Gravity + Integration
    kart.vel.y -= cfg.gravity * dt;
    kart.pos.x += kart.vel.x * dt;
    kart.pos.z += kart.vel.z * dt;
    kart.pos.y += kart.vel.y * dt;

    // Resolve static wall / obstacle / ramp-underside collisions
    this._resolveStaticCollisions(kart);

    // Surface / Ramp / Platform grounding
    const surf = this.arena.getSurfaceAt(kart.pos.x, kart.pos.z, kart.pos.y);
    const dropGap = prevSurf.y - surf.y;

    // Launch into air when driving fast off the top lip of a jump ramp
    if (wasGrounded && dropGap > 0.65 && prevSlopeSpeed > 5.5) {
      kart.vel.y = Math.max(kart.vel.y, prevSlopeSpeed * 1.05);
      kart.grounded = false;
    } else if (kart.pos.y <= surf.y + 0.06 && kart.vel.y <= 1.2) {
      kart.pos.y = surf.y;
      kart.vel.y = 0;
      kart.grounded = true;
    } else if (wasGrounded && kart.vel.y <= 0 && kart.pos.y - surf.y < 0.55 && Math.abs(dropGap) < 0.6) {
      // Smoothly follow downward slope without bouncing
      kart.pos.y = surf.y;
      kart.vel.y = 0;
      kart.grounded = true;
    } else if (kart.pos.y > surf.y + 0.12) {
      kart.grounded = false;
    }

    // Visual pitch alignment to ramp slope
    const slopeAlongFwd = nFwdX * surf.slopeX + nFwdZ * surf.slopeZ;
    kart.pitch = kart.grounded
      ? -Math.atan(slopeAlongFwd)
      : THREE.MathUtils.clamp(-kart.vel.y * 0.025, -0.35, 0.35);

    // Boost Pad triggers
    if (kart.grounded && kart.pos.y < 0.6) {
      for (const pad of this.arena.boostPads) {
        const d = Math.hypot(kart.pos.x - pad.x, kart.pos.z - pad.z);
        if (d < pad.radius) {
          if (kart.boostTimer < cfg.boostPadDuration * 0.7 && kart.isPlayer) {
            this.sound.playBoostPad();
          }
          kart.boostTimer = cfg.boostPadDuration;
          const speedNow = Math.hypot(kart.vel.x, kart.vel.z);
          if (speedNow < cfg.maxSpeed + cfg.boostSpeedBonus) {
            kart.vel.x = nFwdX * (cfg.maxSpeed + cfg.boostSpeedBonus);
            kart.vel.z = nFwdZ * (cfg.maxSpeed + cfg.boostSpeedBonus);
          }
        }
      }
    }

    this._emitKartParticles(kart, dt);
  }

  _emitKartParticles(kart, dt) {
    kart.exhaustEmitTimer -= dt;
    if (kart.exhaustEmitTimer > 0) return;

    const isBoosting = kart.boostTimer > 0;
    const isDrifting = kart.isDrifting && kart.grounded;
    if (!isBoosting && !isDrifting) return;

    kart.exhaustEmitTimer = 0.032;
    const worldPos = new THREE.Vector3();

    if (isBoosting) {
      for (const anchor of kart.model.exhaustAnchors) {
        anchor.getWorldPosition(worldPos);
        this.weapons.spawnParticle(
          worldPos.x,
          worldPos.y,
          worldPos.z,
          (Math.random() - 0.5) * 3,
          1.5 + Math.random() * 2,
          (Math.random() - 0.5) * 3,
          0xf97316,
          0.32,
          0.26
        );
      }
    }

    if (isDrifting) {
      const sparkColor = kart.driftCharge >= KART_CONFIG.driftChargeThreshold ? 0x38bdf8 : 0xfacc15;
      const rightX = -Math.cos(kart.yaw);
      const rightZ = Math.sin(kart.yaw);
      const fwdX = Math.sin(kart.yaw);
      const fwdZ = Math.cos(kart.yaw);

      for (const side of [-0.95, 0.95]) {
        const sx = kart.pos.x + rightX * side - fwdX * 0.95;
        const sz = kart.pos.z + rightZ * side - fwdZ * 0.95;
        this.weapons.spawnParticle(
          sx,
          kart.pos.y + 0.18,
          sz,
          (Math.random() - 0.5) * 5,
          2.2 + Math.random() * 2.5,
          (Math.random() - 0.5) * 5,
          sparkColor,
          0.24,
          0.18
        );
      }
    }
  }

  _resolveStaticCollisions(kart) {
    const r = KART_CONFIG.radius;
    const limit = ARENA_HALF_SIZE - r;

    if (kart.pos.x < -limit) {
      kart.pos.x = -limit;
      if (kart.vel.x < 0) kart.vel.x = 0;
    } else if (kart.pos.x > limit) {
      kart.pos.x = limit;
      if (kart.vel.x > 0) kart.vel.x = 0;
    }

    if (kart.pos.z < -limit) {
      kart.pos.z = -limit;
      if (kart.vel.z < 0) kart.vel.z = 0;
    } else if (kart.pos.z > limit) {
      kart.pos.z = limit;
      if (kart.vel.z > 0) kart.vel.z = 0;
    }

    for (const obs of this.arena.obstacles) {
      const closestX = Math.max(obs.minX, Math.min(kart.pos.x, obs.maxX));
      const closestZ = Math.max(obs.minZ, Math.min(kart.pos.z, obs.maxZ));

      if (obs.rampRef) {
        const rampY = this.arena.getRampHeightAt(obs.rampRef, closestX, closestZ);
        if (kart.pos.y >= rampY - 0.85) continue;
      } else {
        const clearance = obs.isPlatformSide ? 0.78 : 0.2;
        if (kart.pos.y >= obs.height - clearance) continue;
      }

      const dx = kart.pos.x - closestX;
      const dz = kart.pos.z - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq >= r * r) continue;

      let nx = 0;
      let nz = 0;
      let pen = 0;

      if (distSq > 1e-6) {
        const dist = Math.sqrt(distSq);
        nx = dx / dist;
        nz = dz / dist;
        pen = r - dist;
      } else {
        const penLeft = Math.abs(kart.pos.x - obs.minX);
        const penRight = Math.abs(obs.maxX - kart.pos.x);
        const penTop = Math.abs(kart.pos.z - obs.minZ);
        const penBottom = Math.abs(obs.maxZ - kart.pos.z);
        const minPen = Math.min(penLeft, penRight, penTop, penBottom);
        if (minPen === penLeft) { nx = -1; nz = 0; pen = penLeft + r; }
        else if (minPen === penRight) { nx = 1; nz = 0; pen = penRight + r; }
        else if (minPen === penTop) { nx = 0; nz = -1; pen = penTop + r; }
        else { nx = 0; nz = 1; pen = penBottom + r; }
      }

      kart.pos.x += nx * pen;
      kart.pos.z += nz * pen;

      const vDotN = kart.vel.x * nx + kart.vel.z * nz;
      if (vDotN < 0) {
        kart.vel.x -= vDotN * nx;
        kart.vel.z -= vDotN * nz;
      }
    }
  }

  resolveKartCollisions(karts) {
    const minDist = KART_CONFIG.radius * 2;
    for (let i = 0; i < karts.length; i++) {
      const a = karts[i];
      if (!a.alive) continue;
      for (let j = i + 1; j < karts.length; j++) {
        const b = karts[j];
        if (!b.alive) continue;
        if (Math.abs(a.pos.y - b.pos.y) > 2.0) continue;

        const dx = b.pos.x - a.pos.x;
        const dz = b.pos.z - a.pos.z;
        const dist = Math.hypot(dx, dz);
        if (dist >= minDist || dist < 1e-5) continue;

        const nx = dx / dist;
        const nz = dz / dist;
        const overlap = (minDist - dist) * 0.5;

        a.pos.x -= nx * overlap;
        a.pos.z -= nz * overlap;
        b.pos.x += nx * overlap;
        b.pos.z += nz * overlap;

        const rvx = b.vel.x - a.vel.x;
        const rvz = b.vel.z - a.vel.z;
        const velAlongNormal = rvx * nx + rvz * nz;

        if (velAlongNormal < 0) {
          const impulse = -0.85 * velAlongNormal;
          a.vel.x -= impulse * nx;
          a.vel.z -= impulse * nz;
          b.vel.x += impulse * nx;
          b.vel.z += impulse * nz;
        }

        const aShield = a.shieldTimer > 0;
        const bShield = b.shieldTimer > 0;
        if (aShield && !bShield) {
          b.vel.x += nx * 36;
          b.vel.z += nz * 36;
          b.vel.y = Math.max(b.vel.y, 8.5);
          if (a.isPlayer || b.isPlayer) this.sound.playShieldDeflect();
        } else if (bShield && !aShield) {
          a.vel.x -= nx * 36;
          a.vel.z -= nz * 36;
          a.vel.y = Math.max(a.vel.y, 8.5);
          if (a.isPlayer || b.isPlayer) this.sound.playShieldDeflect();
        }
      }
    }
  }
}
