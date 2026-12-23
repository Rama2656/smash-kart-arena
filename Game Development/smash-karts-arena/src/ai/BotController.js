import * as THREE from 'three';
import { ARENA_HALF_SIZE, WEAPON_TYPES } from '../config.js';

export class BotController {
  constructor(kart, arena, weaponManager) {
    this.kart = kart;
    this.arena = arena;
    this.weapons = weaponManager;

    this.decisionTimer = Math.random() * 0.25;
    this.stuckTimer = 0;
    this.reverseTimer = 0;
    this.reverseSteer = 1;
    this.goalPos = new THREE.Vector3();
    this.steerPos = new THREE.Vector3();
    this.fireDelay = 0;
  }

  update(dt, allKarts) {
    const k = this.kart;
    if (!k.alive) return;

    // Stuck recovery maneuver
    if (this.reverseTimer > 0) {
      this.reverseTimer -= dt;
      k.input.throttle = -1;
      k.input.steer = this.reverseSteer;
      k.input.drift = false;
      k.input.fire = false;
      return;
    }

    if (k.getHorizontalSpeed() < 3.4) {
      this.stuckTimer += dt;
      if (this.stuckTimer > 1.0) {
        this.stuckTimer = 0;
        this.reverseTimer = 0.6;
        this.reverseSteer = Math.random() < 0.5 ? 1 : -1;
      }
    } else {
      this.stuckTimer = Math.max(0, this.stuckTimer - dt * 2.5);
    }

    this.decisionTimer -= dt;
    if (this.decisionTimer <= 0) {
      this.decisionTimer = 0.22 + Math.random() * 0.16;
      this._pickGoal(allKarts);
    }

    // Route up central ramps if bot is on ground and goal is on central platform
    this._computeSteerWaypoint();

    const dx = this.steerPos.x - k.pos.x;
    const dz = this.steerPos.z - k.pos.z;
    const targetYaw = Math.atan2(dx, dz);
    let angleDiff = this._normalizeAngle(targetYaw - k.yaw);

    // Obstacle & Mine avoidance
    const mineSteer = this._avoidMines();
    const wallSteer = this._computeAvoidance();

    if (Math.abs(mineSteer) > 0.05) {
      angleDiff = mineSteer * 1.15;
    } else if (Math.abs(wallSteer) > 0.05) {
      angleDiff = wallSteer * 1.05;
    }

    k.input.throttle = 1;
    k.input.steer = THREE.MathUtils.clamp(angleDiff * 2.0, -1, 1);
    k.input.drift = Math.abs(angleDiff) > 0.82 && k.getHorizontalSpeed() > 17;

    this._handleWeapons(dt, allKarts);
  }

  _pickGoal(allKarts) {
    const k = this.kart;

    if (!k.weapon) {
      let bestBox = null;
      let bestDist = Infinity;
      for (const box of this.weapons.boxes) {
        if (!box.active) continue;
        const d = Math.hypot(box.pos.x - k.pos.x, box.pos.z - k.pos.z);
        // Slight preference for same-level boxes
        const penalty = box.pos.y > 2.2 && k.pos.y < 1.5 ? 16 : 0;
        if (d + penalty < bestDist) {
          bestDist = d + penalty;
          bestBox = box;
        }
      }
      if (bestBox) {
        this.goalPos.copy(bestBox.pos);
        return;
      }
    }

    let bestEnemy = null;
    let bestDist = Infinity;
    for (const other of allKarts) {
      if (!other.alive || other === k) continue;
      const d = Math.hypot(other.pos.x - k.pos.x, other.pos.z - k.pos.z);
      if (d < bestDist) {
        bestDist = d;
        bestEnemy = other;
      }
    }

    if (bestEnemy) {
      this.goalPos.copy(bestEnemy.pos);
    } else {
      this.goalPos.set(0, 0, 0);
    }
  }

  _computeSteerWaypoint() {
    const k = this.kart;
    if (k.pos.y < 1.5 && this.goalPos.y > 2.0) {
      // Find nearest ramp entrance
      let bestEnt = this.arena.rampEntrances[0];
      let bestDist = Infinity;
      for (const ent of this.arena.rampEntrances) {
        const d = Math.hypot(ent.x - k.pos.x, ent.z - k.pos.z);
        if (d < bestDist) {
          bestDist = d;
          bestEnt = ent;
        }
      }
      if (bestDist > 6.5) {
        this.steerPos.set(bestEnt.x, 0, bestEnt.z);
        return;
      }
    }
    this.steerPos.copy(this.goalPos);
  }

  _avoidMines() {
    const k = this.kart;
    const fwdX = Math.sin(k.yaw);
    const fwdZ = Math.cos(k.yaw);

    for (const m of this.weapons.mines) {
      if (m.armTimer > 0) continue;
      const dx = m.pos.x - k.pos.x;
      const dz = m.pos.z - k.pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 8.5 || dist < 0.5) continue;
      const dot = (dx * fwdX + dz * fwdZ) / dist;
      if (dot > 0.35) {
        const cross = fwdX * dz - fwdZ * dx;
        return cross >= 0 ? 1 : -1;
      }
    }
    return 0;
  }

  _computeAvoidance() {
    const k = this.kart;
    const lookDist = 9.5;
    const fwdX = Math.sin(k.yaw);
    const fwdZ = Math.cos(k.yaw);

    const centerBlocked = this._isRayBlocked(k.pos.x, k.pos.y, k.pos.z, fwdX, fwdZ, lookDist);
    const sLeftBlocked = this._isRayBlocked(
      k.pos.x, k.pos.y, k.pos.z,
      Math.sin(k.yaw + 0.34), Math.cos(k.yaw + 0.34), lookDist * 0.85
    );
    const sRightBlocked = this._isRayBlocked(
      k.pos.x, k.pos.y, k.pos.z,
      Math.sin(k.yaw - 0.34), Math.cos(k.yaw - 0.34), lookDist * 0.85
    );

    if (!centerBlocked && !sLeftBlocked && !sRightBlocked) return 0;

    const wLeftBlocked = this._isRayBlocked(
      k.pos.x, k.pos.y, k.pos.z,
      Math.sin(k.yaw + 0.72), Math.cos(k.yaw + 0.72), lookDist
    );
    const wRightBlocked = this._isRayBlocked(
      k.pos.x, k.pos.y, k.pos.z,
      Math.sin(k.yaw - 0.72), Math.cos(k.yaw - 0.72), lookDist
    );

    if (!wLeftBlocked && wRightBlocked) return 1;
    if (!wRightBlocked && wLeftBlocked) return -1;
    if (sLeftBlocked && !sRightBlocked) return -0.8;
    if (sRightBlocked && !sLeftBlocked) return 0.8;

    const toCenterYaw = Math.atan2(-k.pos.x, -k.pos.z);
    return Math.sign(this._normalizeAngle(toCenterYaw - k.yaw)) || 1;
  }

  _isRayBlocked(x, y, z, dirX, dirZ, dist) {
    for (let step = 2.8; step <= dist; step += 2.1) {
      const px = x + dirX * step;
      const pz = z + dirZ * step;
      if (Math.abs(px) > ARENA_HALF_SIZE - 3.2 || Math.abs(pz) > ARENA_HALF_SIZE - 3.2) {
        return true;
      }
      if (this.arena.isPointBlocked(px, y + 0.9, pz)) {
        return true;
      }
    }
    return false;
  }

  _handleWeapons(dt, allKarts) {
    const k = this.kart;
    if (!k.weapon) return;

    this.fireDelay -= dt;
    if (this.fireDelay > 0) return;

    const wid = k.weapon.id;
    const fwd = k.getForwardXZ();

    if (wid === WEAPON_TYPES.SHIELD_BUBBLE.id) {
      for (const other of allKarts) {
        if (!other.alive || other === k) continue;
        if (other.pos.distanceTo(k.pos) < 18) {
          this.weapons.fireWeapon(k, allKarts);
          this.fireDelay = 0.5;
          return;
        }
      }
      return;
    }

    if (wid === WEAPON_TYPES.SPIKY_MINE.id) {
      for (const other of allKarts) {
        if (!other.alive || other === k) continue;
        const toOther = new THREE.Vector3().subVectors(other.pos, k.pos);
        const d = toOther.length();
        if (d < 16 && toOther.normalize().dot(fwd) < -0.25) {
          this.weapons.fireWeapon(k, allKarts);
          this.fireDelay = 0.6;
          return;
        }
      }
      if (Math.random() < 0.015) {
        this.weapons.fireWeapon(k, allKarts);
        this.fireDelay = 0.6;
      }
      return;
    }

    for (const other of allKarts) {
      if (!other.alive || other === k) continue;
      const toOther = new THREE.Vector3(other.pos.x - k.pos.x, 0, other.pos.z - k.pos.z);
      const dist = toOther.length();
      if (dist > 58 || dist < 1) continue;
      toOther.normalize();
      const dot = fwd.x * toOther.x + fwd.z * toOther.z;
      const threshold = wid === WEAPON_TYPES.HOMING_ROCKET.id ? 0.66 : 0.86;
      if (dot > threshold) {
        this.weapons.fireWeapon(k, allKarts);
        this.fireDelay = 0.5;
        return;
      }
    }
  }

  _normalizeAngle(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }
}
