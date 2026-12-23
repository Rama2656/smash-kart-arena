import * as THREE from 'three';
import { KART_CONFIG, INVULN_DURATION_SECONDS, RESPAWN_DELAY_SECONDS } from '../config.js';
import { createKartMesh } from './KartModel.js';

export class Kart {
  constructor({ id, name, isPlayer = false, bodyColor, hatColor, hatStyle, scene }) {
    this.id = id;
    this.name = name;
    this.isPlayer = isPlayer;
    this.colorHex = `#${bodyColor.toString(16).padStart(6, '0')}`;

    this.model = createKartMesh({ bodyColor, hatColor, hatStyle });
    this.mesh = this.model.root;
    scene.add(this.mesh);

    // Transform & Velocity
    this.pos = new THREE.Vector3(0, 0, 0);
    this.vel = new THREE.Vector3(0, 0, 0);
    this.yaw = 0;
    this.pitch = 0;
    this.steerVisual = 0;
    this.driftVisualYaw = 0;

    // Ground / Drift / Boost states
    this.grounded = true;
    this.isDrifting = false;
    this.driftDir = 0; // +1 left, -1 right
    this.driftCharge = 0;
    this.boostTimer = 0;

    // Combat & Match stats
    this.health = KART_CONFIG.maxHealth;
    this.alive = true;
    this.respawnTimer = 0;
    this.invulnTimer = 0;
    this.shieldTimer = 0;
    this.weapon = null;
    this.pendingBurst = 0;
    this.burstCooldown = 0;
    this.lastKillerName = '';

    this.kills = 0;
    this.deaths = 0;

    // Input state (filled by keyboard/mouse for player or AI for bots)
    this.input = {
      throttle: 0, // -1 .. +1
      steer: 0,    // +1 left, -1 right
      drift: false,
      fire: false,
    };

    this.exhaustEmitTimer = 0;
  }

  spawnAt(x, y, z, yaw, withInvuln = false) {
    this.pos.set(x, y, z);
    this.vel.set(0, 0, 0);
    this.yaw = yaw;
    this.pitch = 0;
    this.steerVisual = 0;
    this.driftVisualYaw = 0;
    this.grounded = true;
    this.isDrifting = false;
    this.driftDir = 0;
    this.driftCharge = 0;
    this.boostTimer = 0;
    this.health = KART_CONFIG.maxHealth;
    this.alive = true;
    this.respawnTimer = 0;
    this.invulnTimer = withInvuln ? INVULN_DURATION_SECONDS : 0;
    this.shieldTimer = 0;
    this.weapon = null;
    this.pendingBurst = 0;
    this.burstCooldown = 0;

    this.mesh.visible = true;
    this.model.shieldMesh.visible = false;
    this.syncVisual(0);
  }

  kill(killerName) {
    if (!this.alive) return false;
    this.alive = false;
    this.deaths += 1;
    this.respawnTimer = RESPAWN_DELAY_SECONDS;
    this.weapon = null;
    this.pendingBurst = 0;
    this.shieldTimer = 0;
    this.isDrifting = false;
    this.lastKillerName = killerName;
    this.mesh.visible = false;
    this.model.shieldMesh.visible = false;
    return true;
  }

  applyDamage(amount, attacker) {
    if (!this.alive || this.invulnTimer > 0) return { hit: false, killed: false };
    if (this.shieldTimer > 0) {
      return { hit: true, blocked: true, killed: false };
    }

    this.health = Math.max(0, this.health - amount);
    if (this.health <= 0) {
      this.kill(attacker ? attacker.name : 'Hazard');
      if (attacker && attacker !== this) {
        attacker.kills += 1;
      }
      return { hit: true, killed: true };
    }
    return { hit: true, killed: false };
  }

  getForwardXZ(target = new THREE.Vector3()) {
    return target.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)).normalize();
  }

  getHorizontalSpeed() {
    return Math.hypot(this.vel.x, this.vel.z);
  }

  syncVisual(dt) {
    this.mesh.position.copy(this.pos);
    this.mesh.rotation.y = this.yaw;

    // Visual tail-out slide during drift
    const targetDriftYaw = this.isDrifting ? this.driftDir * 0.24 : 0;
    this.driftVisualYaw = THREE.MathUtils.lerp(this.driftVisualYaw, targetDriftYaw, Math.min(1, dt * 10));
    this.model.tiltGroup.rotation.y = this.driftVisualYaw;
    this.model.tiltGroup.rotation.x = THREE.MathUtils.lerp(this.model.tiltGroup.rotation.x, this.pitch, 0.28);

    // Subtle body roll into turns/drifts
    const targetRoll = -this.steerVisual * 0.14;
    this.model.bodyGroup.rotation.z = THREE.MathUtils.lerp(this.model.bodyGroup.rotation.z, targetRoll, 0.22);

    // Front wheel steering + steering wheel turn
    const targetSteerAngle = this.input.steer * 0.42;
    this.steerVisual = THREE.MathUtils.lerp(this.steerVisual, targetSteerAngle, Math.min(1, dt * 14));
    for (const pivot of this.model.frontSteerPivots) {
      pivot.rotation.y = this.steerVisual;
    }
    this.model.steeringWheel.rotation.z = this.steerVisual * 1.4;

    // Spin wheels proportionally to forward speed
    const fwdX = Math.sin(this.yaw);
    const fwdZ = Math.cos(this.yaw);
    const forwardSpeed = this.vel.x * fwdX + this.vel.z * fwdZ;
    for (const wheel of this.model.wheelSpinGroups) {
      wheel.group.rotation.x += (forwardSpeed * dt) / wheel.radius;
    }

    // Boost flame cones
    const showFlames = this.boostTimer > 0 && this.alive;
    const flicker = 0.8 + Math.sin(performance.now() * 0.045) * 0.25;
    for (const flame of this.model.boostFlames) {
      flame.visible = showFlames;
      if (showFlames) {
        flame.scale.set(1, flicker, 1);
      }
    }

    // Shield bubble animation
    if (this.shieldTimer > 0) {
      this.model.shieldMesh.visible = true;
      const pulse = 1 + Math.sin(performance.now() * 0.012) * 0.04;
      this.model.shieldMesh.scale.setScalar(pulse);
      this.model.shieldRing.rotation.z += dt * 3.5;
    } else {
      this.model.shieldMesh.visible = false;
    }

    // 2-second blinking invulnerability after respawn
    if (this.alive) {
      if (this.invulnTimer > 0) {
        this.mesh.visible = Math.floor(this.invulnTimer * 14) % 2 === 0;
      } else {
        this.mesh.visible = true;
      }
    }
  }
}
