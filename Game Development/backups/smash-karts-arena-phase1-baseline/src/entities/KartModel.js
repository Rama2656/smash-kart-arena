import * as THREE from 'three';

function makeMat(color, roughness = 0.42, metalness = 0.12, extra = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    ...extra,
  });
}

export function createKartMesh({ bodyColor, hatColor, hatStyle = 'helmet' }) {
  const root = new THREE.Group();
  const tiltGroup = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(tiltGroup);
  tiltGroup.add(bodyGroup);

  const chassisMat = makeMat(bodyColor, 0.35, 0.15);
  const darkMetalMat = makeMat(0x1e293b, 0.5, 0.55);
  const chromeMat = makeMat(0xe2e8f0, 0.2, 0.8);
  const tireMat = makeMat(0x111827, 0.85, 0.05);
  const rimMat = makeMat(0xf8fafc, 0.3, 0.45);
  const accentMat = makeMat(0xfacc15, 0.35, 0.2);

  // Main Chassis Floor + Body
  const floor = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.24, 2.75), darkMetalMat);
  floor.position.set(0, 0.36, 0);
  floor.castShadow = true;
  floor.receiveShadow = true;
  bodyGroup.add(floor);

  const mainShell = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.42, 2.2), chassisMat);
  mainShell.position.set(0, 0.62, -0.05);
  mainShell.castShadow = true;
  mainShell.receiveShadow = true;
  bodyGroup.add(mainShell);

  // Front Tapered Nose Cone
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.3, 0.72), chassisMat);
  nose.position.set(0, 0.52, 1.24);
  nose.rotation.x = 0.18;
  nose.castShadow = true;
  bodyGroup.add(nose);

  // Front Bumper
  const frontBumper = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.48, 10), chromeMat);
  frontBumper.rotation.z = Math.PI / 2;
  frontBumper.position.set(0, 0.4, 1.58);
  frontBumper.castShadow = true;
  bodyGroup.add(frontBumper);

  // Side Pods
  for (const side of [-1, 1]) {
    const pod = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.3, 1.25), chassisMat);
    pod.position.set(side * 0.78, 0.52, 0);
    pod.castShadow = true;
    pod.receiveShadow = true;
    bodyGroup.add(pod);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.08, 0.9), accentMat);
    stripe.position.set(side * 0.78, 0.56, 0);
    bodyGroup.add(stripe);
  }

  // Rear Spoiler Wing
  const wingLeft = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.42, 0.22), darkMetalMat);
  wingLeft.position.set(-0.56, 1.0, -1.12);
  bodyGroup.add(wingLeft);

  const wingRight = wingLeft.clone();
  wingRight.position.x = 0.56;
  bodyGroup.add(wingRight);

  const spoilerBlade = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.1, 0.42), chassisMat);
  spoilerBlade.position.set(0, 1.22, -1.15);
  spoilerBlade.rotation.x = -0.15;
  spoilerBlade.castShadow = true;
  bodyGroup.add(spoilerBlade);

  // Roll Bar behind seat
  const rollBar = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.065, 8, 16, Math.PI), chromeMat);
  rollBar.position.set(0, 0.95, -0.62);
  rollBar.castShadow = true;
  bodyGroup.add(rollBar);

  // Steering Column + Steering Wheel
  const steerCol = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.55, 8), darkMetalMat);
  steerCol.position.set(0, 0.85, 0.58);
  steerCol.rotation.x = -0.65;
  bodyGroup.add(steerCol);

  const steeringWheel = new THREE.Group();
  steeringWheel.position.set(0, 1.02, 0.4);
  steeringWheel.rotation.x = -0.5;
  const wheelRim = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.036, 8, 16), darkMetalMat);
  const wheelHub = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 10), accentMat);
  wheelHub.rotation.x = Math.PI / 2;
  steeringWheel.add(wheelRim, wheelHub);
  bodyGroup.add(steeringWheel);

  // Dual Rear Exhaust Pipes + Anchor Points + Boost Flame Cones
  const exhaustAnchors = [];
  const boostFlames = [];
  for (const side of [-1, 1]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.52, 10), chromeMat);
    pipe.rotation.x = Math.PI / 2 + 0.2;
    pipe.position.set(side * 0.36, 0.65, -1.38);
    pipe.castShadow = true;
    bodyGroup.add(pipe);

    const tip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.065, 0.065, 0.06, 10),
      makeMat(0x090d16, 0.9, 0.1)
    );
    tip.rotation.x = Math.PI / 2 + 0.2;
    tip.position.set(side * 0.36, 0.7, -1.62);
    bodyGroup.add(tip);

    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.14, 0.75, 8),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.88 })
    );
    flame.rotation.x = -Math.PI / 2 + 0.2;
    flame.position.set(side * 0.36, 0.75, -1.98);
    flame.visible = false;
    bodyGroup.add(flame);
    boostFlames.push(flame);

    const anchor = new THREE.Object3D();
    anchor.position.set(side * 0.36, 0.72, -1.68);
    bodyGroup.add(anchor);
    exhaustAnchors.push(anchor);
  }

  // Driver Character (seat + torso + head + visor + distinct hat)
  const driverGroup = new THREE.Group();
  driverGroup.position.set(0, 0.8, -0.18);
  bodyGroup.add(driverGroup);

  const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.58, 0.16), darkMetalMat);
  seatBack.position.set(0, 0.25, -0.3);
  seatBack.rotation.x = -0.15;
  driverGroup.add(seatBack);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.22, 0.5, 10), makeMat(0xf8fafc, 0.5, 0.05));
  torso.position.set(0, 0.28, 0);
  torso.castShadow = true;
  driverGroup.add(torso);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.27, 14, 12), makeMat(hatColor, 0.3, 0.2));
  head.position.set(0, 0.72, 0.02);
  head.castShadow = true;
  driverGroup.add(head);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.13, 0.2), makeMat(0x0f172a, 0.1, 0.85));
  visor.position.set(0, 0.73, 0.2);
  driverGroup.add(visor);

  // Distinct Hat / Helmet Flair
  const flairMat = makeMat(bodyColor, 0.35, 0.25);
  if (hatStyle === 'crown') {
    const crown = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.24, 5), makeMat(0xfacc15, 0.25, 0.6));
    crown.position.set(0, 1.04, 0.02);
    driverGroup.add(crown);
  } else if (hatStyle === 'ears') {
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.24, 6), flairMat);
      ear.position.set(side * 0.17, 0.98, 0);
      ear.rotation.z = -side * 0.25;
      driverGroup.add(ear);
    }
  } else if (hatStyle === 'antenna') {
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.32, 6), chromeMat);
    stalk.position.set(0, 1.05, 0);
    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.075, 8, 8),
      makeMat(0x38bdf8, 0.2, 0.2, { emissive: 0x0ea5e9, emissiveIntensity: 0.7 })
    );
    orb.position.set(0, 1.22, 0);
    driverGroup.add(stalk, orb);
  } else if (hatStyle === 'cap') {
    const brim = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.05, 0.26), flairMat);
    brim.position.set(0, 0.88, 0.24);
    driverGroup.add(brim);
  } else if (hatStyle === 'cone') {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.32, 10), flairMat);
    cone.position.set(0, 1.06, 0);
    driverGroup.add(cone);
  } else {
    // Player Racing Fin
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.36), makeMat(0x38bdf8, 0.3, 0.4));
    fin.position.set(0, 0.98, -0.02);
    driverGroup.add(fin);
  }

  // 4 Wheels inside tiltGroup so tires stay flush on ramps
  const frontSteerPivots = [];
  const wheelSpinGroups = [];

  const wheelDefs = [
    { x: 0.98, y: 0.36, z: 0.96, r: 0.36, w: 0.28, front: true },
    { x: -0.98, y: 0.36, z: 0.96, r: 0.36, w: 0.28, front: true },
    { x: 1.02, y: 0.41, z: -0.96, r: 0.41, w: 0.34, front: false },
    { x: -1.02, y: 0.41, z: -0.96, r: 0.41, w: 0.34, front: false },
  ];

  for (const def of wheelDefs) {
    const steerPivot = new THREE.Group();
    steerPivot.position.set(def.x, def.y, def.z);
    tiltGroup.add(steerPivot);

    const spinGroup = new THREE.Group();
    steerPivot.add(spinGroup);

    const tire = new THREE.Mesh(new THREE.CylinderGeometry(def.r, def.r, def.w, 16), tireMat);
    tire.rotation.z = Math.PI / 2;
    tire.castShadow = true;
    spinGroup.add(tire);

    const rim = new THREE.Mesh(new THREE.CylinderGeometry(def.r * 0.56, def.r * 0.56, def.w + 0.02, 10), rimMat);
    rim.rotation.z = Math.PI / 2;
    spinGroup.add(rim);

    const hub = new THREE.Mesh(new THREE.CylinderGeometry(def.r * 0.24, def.r * 0.24, def.w + 0.04, 8), chassisMat);
    hub.rotation.z = Math.PI / 2;
    spinGroup.add(hub);

    if (def.front) frontSteerPivots.push(steerPivot);
    wheelSpinGroups.push({ group: spinGroup, radius: def.r });
  }

  // Shield Bubble Mesh (hidden unless active)
  const shieldMesh = new THREE.Mesh(
    new THREE.SphereGeometry(2.25, 22, 18),
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.75,
      transparent: true,
      opacity: 0.34,
      roughness: 0.1,
      metalness: 0.2,
      depthWrite: false,
    })
  );
  shieldMesh.position.set(0, 0.85, 0);
  shieldMesh.visible = false;
  root.add(shieldMesh);

  const shieldRing = new THREE.Mesh(
    new THREE.TorusGeometry(2.26, 0.05, 8, 28),
    new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.7 })
  );
  shieldRing.rotation.x = Math.PI / 2;
  shieldMesh.add(shieldRing);

  return {
    root,
    tiltGroup,
    bodyGroup,
    steeringWheel,
    frontSteerPivots,
    wheelSpinGroups,
    exhaustAnchors,
    boostFlames,
    shieldMesh,
    shieldRing,
  };
}
