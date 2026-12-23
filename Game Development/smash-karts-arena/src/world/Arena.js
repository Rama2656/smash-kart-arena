import * as THREE from 'three';
import { ARENA_HALF_SIZE, PLATFORM_HALF_SIZE, PLATFORM_HEIGHT } from '../config.js';

export class Arena {
  constructor(scene) {
    this.scene = scene;
    this.obstacles = []; // { minX, maxX, minZ, maxZ, height, isPlatformSide, isRampSolid }
    this.coverBoxes = []; // For minimap display
    this.ramps = [];     // { minX, maxX, minZ, maxZ, axis, dir, lowY, highY, angle }
    this.platforms = []; // { minX, maxX, minZ, maxZ, topY }
    this.boostPads = []; // { x, z, radius, chevrons }
    this.rampEntrances = [
      { x: 0, z: 27.5 },
      { x: 0, z: -27.5 },
      { x: 27.5, z: 0 },
      { x: -27.5, z: 0 },
    ];
    this.spawnPoints = [];
    this.boxSpawnPoints = [];

    this._buildEnvironment();
    this._buildLights();
    this._buildGround();
    this._buildBoundaryWalls();
    this._buildCentralPlatformAndRamps();
    this._buildCoverObstacles();
    this._buildBoostPads();
    this._defineSpawns();
  }

  _buildEnvironment() {
    this.scene.background = new THREE.Color(0x7dd3fc);
    this.scene.fog = new THREE.Fog(0x87ceeb, 115, 270);

    // Sunlit ocean surrounding the island arena
    const ocean = new THREE.Mesh(
      new THREE.PlaneGeometry(600, 600),
      new THREE.MeshStandardMaterial({
        color: 0x0ea5e9,
        roughness: 0.25,
        metalness: 0.15,
      })
    );
    ocean.rotation.x = -Math.PI / 2;
    ocean.position.y = -2.2;
    this.scene.add(ocean);

    // Sandy beach rim around island
    const sand = new THREE.Mesh(
      new THREE.BoxGeometry(ARENA_HALF_SIZE * 2 + 16, 2.4, ARENA_HALF_SIZE * 2 + 16),
      new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.9 })
    );
    sand.position.y = -1.25;
    sand.receiveShadow = true;
    this.scene.add(sand);
  }

  _buildLights() {
    const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x3f6212, 0.88);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfffbeb, 1.55);
    sun.position.set(58, 92, 46);
    sun.castShadow = true;
    sun.shadow.mapSize.width = 2048;
    sun.shadow.mapSize.height = 2048;
    sun.shadow.camera.near = 15;
    sun.shadow.camera.far = 230;
    const d = 92;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0005;
    this.scene.add(sun);
  }

  _buildGround() {
    const size = ARENA_HALF_SIZE * 2;
    const grass = new THREE.Mesh(
      new THREE.BoxGeometry(size, 1, size),
      new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.85 })
    );
    grass.position.y = -0.5;
    grass.receiveShadow = true;
    this.scene.add(grass);

    // Stylized inner park track ring
    const trackMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.78 });
    const laneConfigs = [
      { w: 96, d: 12, x: 0, z: 42 },
      { w: 96, d: 12, x: 0, z: -42 },
      { w: 12, d: 96, x: 42, z: 0 },
      { w: 12, d: 96, x: -42, z: 0 },
    ];
    for (const lane of laneConfigs) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(lane.w, 0.04, lane.d), trackMat);
      strip.position.set(lane.x, 0.02, lane.z);
      strip.receiveShadow = true;
      this.scene.add(strip);
    }

    // Center cross plaza paving
    const plazaPad = new THREE.Mesh(
      new THREE.CylinderGeometry(31, 31, 0.05, 32),
      new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.72 })
    );
    plazaPad.position.y = 0.025;
    plazaPad.receiveShadow = true;
    this.scene.add(plazaPad);
  }

  _buildBoundaryWalls() {
    const half = ARENA_HALF_SIZE;
    const wallHeight = 5.0;
    const wallThick = 3.0;
    const span = half * 2 + wallThick * 2;

    const wallMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.45 });

    const walls = [
      { x: 0, z: -half - wallThick / 2, w: span, d: wallThick },
      { x: 0, z: half + wallThick / 2, w: span, d: wallThick },
      { x: -half - wallThick / 2, z: 0, w: wallThick, d: span },
      { x: half + wallThick / 2, z: 0, w: wallThick, d: span },
    ];

    for (const w of walls) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w.w, wallHeight, w.d), wallMat);
      mesh.position.set(w.x, wallHeight / 2, w.z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.scene.add(mesh);

      const trim = new THREE.Mesh(new THREE.BoxGeometry(w.w + 0.1, 0.85, w.d + 0.1), stripeMat);
      trim.position.set(w.x, wallHeight - 0.6, w.z);
      this.scene.add(trim);
    }

    // Colorful corner stadium towers + decorative park trees outside walls
    const towerMat = new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.4 });
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.85 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.7 });

    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const tower = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 4, 11, 10), towerMat);
        tower.position.set(sx * (half + 2.5), 5.5, sz * (half + 2.5));
        tower.castShadow = true;
        this.scene.add(tower);

        const cap = new THREE.Mesh(new THREE.ConeGeometry(4.2, 3.2, 10), stripeMat);
        cap.position.set(sx * (half + 2.5), 12.5, sz * (half + 2.5));
        this.scene.add(cap);

        const treeX = sx * (half + 7.5);
        const treeZ = sz * (half - 16);
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.65, 5.5, 8), trunkMat);
        trunk.position.set(treeX, 2.75, treeZ);
        trunk.castShadow = true;
        const crown = new THREE.Mesh(new THREE.SphereGeometry(2.7, 10, 8), leafMat);
        crown.position.set(treeX, 6.4, treeZ);
        crown.castShadow = true;
        this.scene.add(trunk, crown);
      }
    }
  }

  _buildCentralPlatformAndRamps() {
    const pHalf = PLATFORM_HALF_SIZE;
    const pH = PLATFORM_HEIGHT;

    const platformMesh = new THREE.Mesh(
      new THREE.BoxGeometry(pHalf * 2, pH, pHalf * 2),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.55 })
    );
    platformMesh.position.set(0, pH / 2, 0);
    platformMesh.castShadow = true;
    platformMesh.receiveShadow = true;
    this.scene.add(platformMesh);

    const topTrim = new THREE.Mesh(
      new THREE.BoxGeometry(pHalf * 2 - 1.2, 0.14, pHalf * 2 - 1.2),
      new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.5 })
    );
    topTrim.position.set(0, pH + 0.02, 0);
    topTrim.receiveShadow = true;
    this.scene.add(topTrim);

    this.platforms.push({
      minX: -pHalf,
      maxX: pHalf,
      minZ: -pHalf,
      maxZ: pHalf,
      topY: pH,
    });

    this.obstacles.push({
      minX: -pHalf,
      maxX: pHalf,
      minZ: -pHalf,
      maxZ: pHalf,
      height: pH,
      isPlatformSide: true,
    });

    // 4 Ramps leading up onto the central platform (N, S, E, W)
    const rampLen = 13;
    const rampWidth = 8.8;
    const rampAngle = Math.atan2(pH, rampLen);
    const hyp = Math.hypot(rampLen, pH);
    const rampMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.48 });

    const rampDefs = [
      { axis: 'z', dir: -1, minX: -rampWidth / 2, maxX: rampWidth / 2, minZ: pHalf, maxZ: pHalf + rampLen },
      { axis: 'z', dir: 1, minX: -rampWidth / 2, maxX: rampWidth / 2, minZ: -pHalf - rampLen, maxZ: -pHalf },
      { axis: 'x', dir: -1, minX: pHalf, maxX: pHalf + rampLen, minZ: -rampWidth / 2, maxZ: rampWidth / 2 },
      { axis: 'x', dir: 1, minX: -pHalf - rampLen, maxX: -pHalf, minZ: -rampWidth / 2, maxZ: rampWidth / 2 },
    ];

    for (const r of rampDefs) {
      const cx = (r.minX + r.maxX) / 2;
      const cz = (r.minZ + r.maxZ) / 2;
      const deckThick = 0.45;
      const deckGeo =
        r.axis === 'z'
          ? new THREE.BoxGeometry(rampWidth, deckThick, hyp)
          : new THREE.BoxGeometry(hyp, deckThick, rampWidth);

      const rampMesh = new THREE.Mesh(deckGeo, rampMat);
      rampMesh.position.set(cx, pH / 2 - deckThick * 0.45, cz);
      if (r.axis === 'z') {
        rampMesh.rotation.x = r.dir === -1 ? rampAngle : -rampAngle;
      } else {
        rampMesh.rotation.z = r.dir === -1 ? -rampAngle : rampAngle;
      }
      rampMesh.castShadow = true;
      rampMesh.receiveShadow = true;
      this.scene.add(rampMesh);

      const rampObj = {
        ...r,
        lowY: 0,
        highY: pH,
        angle: rampAngle,
      };
      this.ramps.push(rampObj);

      // Prevent driving underneath the elevated portion of the ramp from the side
      this.obstacles.push({
        minX: r.minX,
        maxX: r.maxX,
        minZ: r.minZ,
        maxZ: r.maxZ,
        height: pH,
        rampRef: rampObj,
      });
    }

    // Two standalone jump ramps in outer lanes with solid rear support walls
    const jumpRamps = [
      { axis: 'z', dir: 1, minX: -52, maxX: -43, minZ: -20, maxZ: -9, highY: 2.4 },
      { axis: 'z', dir: -1, minX: 43, maxX: 52, minZ: 9, maxZ: 20, highY: 2.4 },
    ];
    for (const jr of jumpRamps) {
      const jLen = jr.maxZ - jr.minZ;
      const jW = jr.maxX - jr.minX;
      const jAng = Math.atan2(jr.highY, jLen);
      const jHyp = Math.hypot(jLen, jr.highY);
      const cx = (jr.minX + jr.maxX) / 2;
      const cz = (jr.minZ + jr.maxZ) / 2;

      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(jW, 0.4, jHyp),
        new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.45 })
      );
      mesh.position.set(cx, jr.highY / 2 - 0.16, cz);
      mesh.rotation.x = jr.dir === -1 ? jAng : -jAng;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.scene.add(mesh);

      // Solid back support wall on the high lip
      const backZ = jr.dir === 1 ? jr.maxZ - 0.35 : jr.minZ + 0.35;
      const backWall = new THREE.Mesh(
        new THREE.BoxGeometry(jW, jr.highY, 0.7),
        new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7 })
      );
      backWall.position.set(cx, jr.highY / 2, backZ);
      backWall.castShadow = true;
      backWall.receiveShadow = true;
      this.scene.add(backWall);

      const jumpObj = {
        ...jr,
        lowY: 0,
        angle: jAng,
      };
      this.ramps.push(jumpObj);

      this.obstacles.push({
        minX: jr.minX,
        maxX: jr.maxX,
        minZ: jr.minZ,
        maxZ: jr.maxZ,
        height: jr.highY,
        rampRef: jumpObj,
      });
    }
  }

  _buildCoverObstacles() {
    const crateMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.8 });
    const crateTrimMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.72 });
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.55 });
    const pillarTopMat = new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.45 });

    const cratePositions = [
      [-28, -28], [28, -28], [-28, 28], [28, 28],
      [-32, -24], [32, 24], [-24, 32], [24, -32],
      [-55, -52], [55, 52], [-55, 52], [55, -52],
    ];

    for (const [x, z] of cratePositions) {
      const s = 3.6;
      const crate = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), crateMat);
      crate.position.set(x, s / 2, z);
      crate.castShadow = true;
      crate.receiveShadow = true;
      this.scene.add(crate);

      const band = new THREE.Mesh(new THREE.BoxGeometry(s + 0.14, 0.5, s + 0.14), crateTrimMat);
      band.position.set(x, s / 2, z);
      this.scene.add(band);

      const obs = {
        minX: x - s / 2,
        maxX: x + s / 2,
        minZ: z - s / 2,
        maxZ: z + s / 2,
        height: s,
      };
      this.obstacles.push(obs);
      this.coverBoxes.push(obs);
    }

    const pillarPositions = [
      [-46, -42], [46, -42], [-46, 42], [46, 42],
      [0, -55], [0, 55], [-55, 0], [55, 0],
    ];

    for (const [x, z] of pillarPositions) {
      const r = 2.2;
      const h = 6.2;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.08, h, 12), pillarMat);
      col.position.set(x, h / 2, z);
      col.castShadow = true;
      col.receiveShadow = true;
      this.scene.add(col);

      const cap = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.18, r * 1.18, 0.7, 12), pillarTopMat);
      cap.position.set(x, h + 0.35, z);
      cap.castShadow = true;
      this.scene.add(cap);

      const obs = {
        minX: x - r,
        maxX: x + r,
        minZ: z - r,
        maxZ: z + r,
        height: h,
      };
      this.obstacles.push(obs);
      this.coverBoxes.push(obs);
    }
  }

  _buildBoostPads() {
    const padSpots = [
      { x: -42, z: 22, yaw: 0 },
      { x: 42, z: -22, yaw: Math.PI },
      { x: 22, z: 42, yaw: -Math.PI / 2 },
      { x: -22, z: -42, yaw: Math.PI / 2 },
    ];

    for (const spot of padSpots) {
      const group = new THREE.Group();
      group.position.set(spot.x, 0.06, spot.z);
      group.rotation.y = spot.yaw;

      const base = new THREE.Mesh(
        new THREE.BoxGeometry(4.4, 0.08, 6.2),
        new THREE.MeshStandardMaterial({
          color: 0x0f172a,
          emissive: 0x0284c7,
          emissiveIntensity: 0.45,
          roughness: 0.3,
        })
      );
      group.add(base);

      const chevrons = [];
      for (let i = -1; i <= 1; i++) {
        const chev = new THREE.Mesh(
          new THREE.ConeGeometry(1.1, 1.3, 3),
          new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
        );
        chev.rotation.x = Math.PI / 2;
        chev.scale.set(1.2, 1, 0.16);
        chev.position.set(0, 0.08, i * 1.7);
        group.add(chev);
        chevrons.push(chev);
      }

      this.scene.add(group);
      this.boostPads.push({
        x: spot.x,
        z: spot.z,
        radius: 3.1,
        chevrons,
      });
    }
  }

  _defineSpawns() {
    this.spawnPoints = [
      { x: 0, y: 0, z: 60, yaw: Math.PI },
      { x: 0, y: 0, z: -60, yaw: 0 },
      { x: 60, y: 0, z: 0, yaw: -Math.PI / 2 },
      { x: -60, y: 0, z: 0, yaw: Math.PI / 2 },
      { x: 44, y: 0, z: 44, yaw: -Math.PI * 0.75 },
      { x: -44, y: 0, z: -44, yaw: Math.PI * 0.25 },
      { x: -44, y: 0, z: 44, yaw: Math.PI * 0.75 },
      { x: 44, y: 0, z: -44, yaw: -Math.PI * 0.25 },
    ];

    this.boxSpawnPoints = [
      { x: 0, y: PLATFORM_HEIGHT + 1.2, z: 0 },
      { x: -24, y: 1.2, z: 0 },
      { x: 24, y: 1.2, z: 0 },
      { x: 0, y: 1.2, z: -24 },
      { x: 0, y: 1.2, z: 24 },
      { x: -42, y: 1.2, z: -42 },
      { x: 42, y: 1.2, z: 42 },
      { x: -42, y: 1.2, z: 42 },
      { x: 42, y: 1.2, z: -42 },
      { x: 0, y: 1.2, z: -42 },
    ];
  }

  update(time) {
    for (const pad of this.boostPads) {
      pad.chevrons.forEach((chev, idx) => {
        const wave = (time * 4 + idx * 0.33) % 1;
        chev.material.color.setHSL(0.53, 1, 0.45 + wave * 0.4);
      });
    }
  }

  getRampHeightAt(r, x, z) {
    let t = 0;
    if (r.axis === 'z') {
      const span = r.maxZ - r.minZ;
      t = r.dir === 1 ? (z - r.minZ) / span : (r.maxZ - z) / span;
    } else {
      const span = r.maxX - r.minX;
      t = r.dir === 1 ? (x - r.minX) / span : (r.maxX - x) / span;
    }
    t = Math.max(0, Math.min(1, t));
    return r.lowY + t * (r.highY - r.lowY);
  }

  getSurfaceAt(x, z, kartY) {
    let bestY = 0;
    let slopeSlopeX = 0;
    let slopeSlopeZ = 0;

    for (const p of this.platforms) {
      if (x >= p.minX && x <= p.maxX && z >= p.minZ && z <= p.maxZ) {
        if (kartY >= p.topY - 0.9 && p.topY > bestY) {
          bestY = p.topY;
          slopeSlopeX = 0;
          slopeSlopeZ = 0;
        }
      }
    }

    for (const r of this.ramps) {
      if (x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ) {
        const rampY = this.getRampHeightAt(r, x, z);
        if (kartY >= rampY - 0.95 && rampY > bestY) {
          bestY = rampY;
          const tanAng = (r.highY - r.lowY) / (r.axis === 'z' ? r.maxZ - r.minZ : r.maxX - r.minX);
          if (r.axis === 'z') {
            slopeSlopeZ = r.dir * tanAng;
            slopeSlopeX = 0;
          } else {
            slopeSlopeX = r.dir * tanAng;
            slopeSlopeZ = 0;
          }
        }
      }
    }

    return { y: bestY, slopeX: slopeSlopeX, slopeZ: slopeSlopeZ };
  }

  isPointBlocked(x, y, z) {
    if (Math.abs(x) >= ARENA_HALF_SIZE || Math.abs(z) >= ARENA_HALF_SIZE) {
      return true;
    }
    for (const obs of this.obstacles) {
      if (obs.rampRef) {
        if (x >= obs.minX && x <= obs.maxX && z >= obs.minZ && z <= obs.maxZ) {
          const rampY = this.getRampHeightAt(obs.rampRef, x, z);
          if (y < rampY - 0.15) return true;
        }
        continue;
      }
      if (x >= obs.minX && x <= obs.maxX && z >= obs.minZ && z <= obs.maxZ && y <= obs.height) {
        return true;
      }
    }
    return false;
  }
}
