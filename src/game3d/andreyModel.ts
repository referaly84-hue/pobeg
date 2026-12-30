import * as THREE from 'three';
import { MoscowTextureSet } from './textures';

export interface AndreyRig {
  root: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  coatSkirt: THREE.Mesh;
  priceTag: THREE.Mesh;
  updateAnimation: (
    dt: number,
    speed: number,
    time: number,
    chasing: boolean,
    searching: boolean
  ) => void;
  updateCaughtPose: (t: number, day: number) => void;
  resetPose: () => void;
}

export function createAndreyModel(textures: MoscowTextureSet): AndreyRig {
  const root = new THREE.Group();
  root.name = 'Andrey';

  const tweedMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: textures.andreyTweed || undefined,
    normalMap: textures.fabricNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.9,
    metalness: 0.02,
    sheen: 0.45,
    sheenRoughness: 0.78,
    sheenColor: new THREE.Color(0x52607a),
  });
  if (!textures.andreyTweed) {
    tweedMat.color.setHex(0x232d42);
  }

  const tweedDarkMat = new THREE.MeshPhysicalMaterial({
    color: 0x1c2436,
    map: textures.andreyTweed || undefined,
    normalMap: textures.fabricNormal,
    normalScale: new THREE.Vector2(0.5, 0.5),
    roughness: 0.92,
    metalness: 0.02,
    sheen: 0.38,
    sheenRoughness: 0.82,
    sheenColor: new THREE.Color(0x3a465c),
  });

  const shirtMat = new THREE.MeshPhysicalMaterial({
    color: 0xe6e3dc,
    normalMap: textures.fabricNormal,
    normalScale: new THREE.Vector2(0.18, 0.18),
    roughness: 0.78,
    metalness: 0.0,
    sheen: 0.25,
    sheenRoughness: 0.7,
  });

  const tieMat = new THREE.MeshPhysicalMaterial({
    color: 0x8a1a22,
    roughness: 0.36,
    metalness: 0.08,
    sheen: 0.55,
    sheenRoughness: 0.38,
    sheenColor: new THREE.Color(0xd14b54),
  });

  const trousersMat = new THREE.MeshPhysicalMaterial({
    color: 0x151b29,
    normalMap: textures.fabricNormal,
    normalScale: new THREE.Vector2(0.35, 0.35),
    roughness: 0.88,
    metalness: 0.03,
    sheen: 0.28,
    sheenRoughness: 0.8,
  });

  const shoeMat = new THREE.MeshPhysicalMaterial({
    color: 0x121316,
    roughness: 0.28,
    metalness: 0.15,
    clearcoat: 0.72,
    clearcoatRoughness: 0.2,
  });

  // Warm fair skin matched directly to Andrey's photo cheeks/neck
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xd4ad99,
    roughness: 0.62,
    metalness: 0.0,
  });

  // Ash-brown hair matched to Andrey's real photo hair
  const hairMat = new THREE.MeshStandardMaterial({
    color: 0x4d3e32,
    roughness: 0.82,
    metalness: 0.0,
  });

  const hairLightMat = new THREE.MeshStandardMaterial({
    color: 0x665344,
    roughness: 0.78,
    metalness: 0.0,
  });

  const buttonMat = new THREE.MeshStandardMaterial({
    color: 0x6f7782,
    roughness: 0.38,
    metalness: 0.42,
  });

  const silverPinMat = new THREE.MeshStandardMaterial({
    color: 0xdce4ee,
    roughness: 0.15,
    metalness: 0.95,
  });

  // Soft radial contact shadow directly under Andrey's shoes
  const shadowGeo = new THREE.PlaneGeometry(1.18, 1.18);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadow,
    transparent: true,
    opacity: 0.68,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const shadowDisc = new THREE.Mesh(shadowGeo, shadowMat);
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.016;
  root.add(shadowDisc);

  // ---- LEGS & DRESS SHOES ----
  const buildLeg = (side: -1 | 1): THREE.Group => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.125, 0.86, 0);

    const trouser = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.072, 0.76, 12), trousersMat);
    trouser.position.y = -0.38;
    trouser.castShadow = true;
    hip.add(trouser);

    const shoeBase = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.085, 0.25), shoeMat);
    shoeBase.position.set(0, -0.815, 0.045);
    shoeBase.castShadow = true;
    hip.add(shoeBase);

    const shoeToe = new THREE.Mesh(new THREE.SphereGeometry(0.058, 10, 8), shoeMat);
    shoeToe.scale.set(1, 0.65, 1.35);
    shoeToe.position.set(0, -0.822, 0.155);
    hip.add(shoeToe);

    return hip;
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);
  root.add(leftLeg, rightLeg);

  // ---- OVERCOAT LOWER SKIRT ----
  const skirtGeo = new THREE.CylinderGeometry(0.24, 0.30, 0.56, 16);
  skirtGeo.scale(1.06, 1, 0.68);
  const coatSkirt = new THREE.Mesh(skirtGeo, tweedMat);
  coatSkirt.position.set(0, 0.78, 0);
  coatSkirt.castShadow = true;
  root.add(coatSkirt);

  // ---- STRUCTURED UPPER COAT TORSO ----
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.49, 0.49, 0.26), tweedMat);
  torso.position.set(0, 1.24, 0);
  torso.castShadow = true;
  root.add(torso);

  // Sharp structured shoulder pads
  for (const side of [-1, 1] as const) {
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.09, 0.255), tweedDarkMat);
    pad.position.set(side * 0.23, 1.45, 0);
    pad.rotation.z = side * -0.14;
    root.add(pad);
  }

  // Hip pocket flaps
  for (const side of [-1, 1] as const) {
    const flap = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.055, 0.025), tweedDarkMat);
    flap.position.set(side * 0.16, 0.92, 0.145);
    flap.rotation.y = side * 0.15;
    root.add(flap);
  }

  // White dress shirt V-front
  const shirtShape = new THREE.Shape();
  shirtShape.moveTo(-0.088, 0.14);
  shirtShape.lineTo(0.088, 0.14);
  shirtShape.lineTo(0, -0.18);
  shirtShape.closePath();
  const shirtMesh = new THREE.Mesh(new THREE.ExtrudeGeometry(shirtShape, { depth: 0.02, bevelEnabled: false }), shirtMat);
  shirtMesh.position.set(0, 1.35, 0.122);
  root.add(shirtMesh);

  // Shirt collar wings
  for (const side of [-1, 1] as const) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.055, 0.03), shirtMat);
    wing.position.set(side * 0.055, 1.48, 0.132);
    wing.rotation.z = side * -0.45;
    wing.rotation.y = side * 0.25;
    root.add(wing);
  }

  // Crimson red tie knot + blade
  const tieKnot = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.052, 0.03), tieMat);
  tieKnot.position.set(0, 1.445, 0.148);
  root.add(tieKnot);

  const tieShape = new THREE.Shape();
  tieShape.moveTo(-0.02, 0);
  tieShape.lineTo(0.02, 0);
  tieShape.lineTo(0.036, -0.19);
  tieShape.lineTo(0, -0.245);
  tieShape.lineTo(-0.036, -0.19);
  tieShape.closePath();
  const tieBlade = new THREE.Mesh(new THREE.ExtrudeGeometry(tieShape, { depth: 0.012, bevelEnabled: false }), tieMat);
  tieBlade.position.set(0, 1.425, 0.143);
  root.add(tieBlade);

  // Tailored notched lapels
  for (const side of [-1, 1] as const) {
    const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.34, 0.032), tweedDarkMat);
    lapel.position.set(side * 0.095, 1.34, 0.142);
    lapel.rotation.z = side * 0.28;
    lapel.rotation.y = side * -0.18;
    root.add(lapel);
  }

  // Silver metallic lapel pin on left lapel
  const lapelPin = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.015, 12), silverPinMat);
  lapelPin.rotation.x = Math.PI / 2;
  lapelPin.position.set(0.125, 1.415, 0.165);
  root.add(lapelPin);

  // 3 Grey round buttons
  for (let i = 0; i < 3; i++) {
    const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.016, 12), buttonMat);
    btn.rotation.x = Math.PI / 2;
    btn.position.set(0, 1.14 - i * 0.18, 0.142 + i * 0.008);
    root.add(btn);
  }

  // Hanging black store price tag
  const tagMat = new THREE.MeshStandardMaterial({ color: 0x111214, roughness: 0.72, metalness: 0.1 });
  const priceTag = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.12, 0.008), tagMat);
  priceTag.position.set(0.01, 0.99, 0.165);
  root.add(priceTag);

  // Coat collar behind neck
  const backCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.14, 0.09, 14, 1, true, Math.PI * 0.2, Math.PI * 1.6), tweedDarkMat);
  backCollar.position.set(0, 1.50, -0.01);
  root.add(backCollar);

  // ---- ARTICULATED ARMS & HANDS ----
  const buildArm = (side: -1 | 1): THREE.Group => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.285, 1.43, 0);

    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.06, 0.56, 12), tweedMat);
    sleeve.position.y = -0.28;
    sleeve.castShadow = true;
    shoulder.add(sleeve);

    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.04, 12), tweedDarkMat);
    cuff.position.y = -0.54;
    shoulder.add(cuff);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.056, 10, 10), skinMat);
    hand.scale.set(0.85, 1.15, 0.78);
    hand.position.y = -0.6;
    shoulder.add(hand);

    return shoulder;
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);
  root.add(leftArm, rightArm);

  // ---- HEAD: PHOTO-ACCURATE CURVED FRONT SHIELD + 3D BACK/SIDE HAIR ----
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.50, 0);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.075, 0.11, 12), skinMat);
  neck.position.y = 0.03;
  headGroup.add(neck);

  // Compact backing skull tucked cleanly behind the face shield
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.118, 18, 16), skinMat);
  skull.scale.set(0.92, 1.06, 0.88);
  skull.position.set(0, 0.175, -0.02);
  skull.castShadow = true;
  headGroup.add(skull);

  // 3D volumetric back/crown/side hair strictly BEHIND z <= 0.035 so it NEVER covers Andrey's photo eyes or forehead!
  const backHair = new THREE.Mesh(new THREE.SphereGeometry(0.138, 18, 14), hairMat);
  backHair.scale.set(0.98, 1.04, 0.92);
  backHair.position.set(0, 0.195, -0.045);
  headGroup.add(backHair);

  const crownBack = new THREE.Mesh(new THREE.SphereGeometry(0.128, 16, 12), hairLightMat);
  crownBack.scale.set(1.06, 0.65, 0.84);
  crownBack.position.set(0, 0.275, -0.04);
  headGroup.add(crownBack);

  for (const side of [-1, 1] as const) {
    const sideHair = new THREE.Mesh(new THREE.SphereGeometry(0.076, 12, 10), hairMat);
    sideHair.scale.set(0.62, 1.28, 1.08);
    sideHair.position.set(side * 0.114, 0.195, -0.02);
    headGroup.add(sideHair);
  }

  // Real photo face + parted bangs mapped onto gently curved planar-UV shield (ZERO spherical distortion!)
  if (textures.andreyFace) {
    const faceW = 0.278;
    const faceH = 0.308; // Matches 410:455 natural aspect ratio of andrey_face_clean.png
    const faceGeo = new THREE.PlaneGeometry(faceW, faceH, 16, 16);
    const pos = faceGeo.attributes.position as THREE.BufferAttribute;
    const halfW = faceW / 2;
    const halfH = faceH / 2;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const nx = vx / halfW;
      const ny = vy / halfH;
      // Gentle convex horizontal wrap (keeps face 100% undistorted front-on and natural from side angles)
      const curveZ = (1 - nx * nx) * 0.052 - ny * ny * 0.012;
      pos.setZ(i, curveZ);
    }
    faceGeo.computeVertexNormals();

    const faceMat = new THREE.MeshStandardMaterial({
      map: textures.andreyFace,
      emissive: 0xffffff,
      emissiveMap: textures.andreyFace,
      emissiveIntensity: 0.11, // Subtle readability while letting real moody shadows sculpt his face!
      transparent: true,
      alphaTest: 0.08,
      roughness: 0.58,
      metalness: 0.0,
      side: THREE.FrontSide,
    });

    const faceMesh = new THREE.Mesh(faceGeo, faceMat);
    faceMesh.position.set(0, 0.192, 0.072);
    headGroup.add(faceMesh);
  }

  root.add(headGroup);

  let walkPhase = 0;

  return {
    root,
    headGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    coatSkirt,
    priceTag,
    resetPose() {
      walkPhase = 0;
      leftLeg.rotation.set(0, 0, 0);
      rightLeg.rotation.set(0, 0, 0);
      leftArm.rotation.set(0, 0, 0);
      rightArm.rotation.set(0, 0, 0);
      coatSkirt.rotation.set(0, 0, 0);
      headGroup.rotation.set(0, 0, 0);
      priceTag.rotation.set(0, 0, 0);
      root.position.y = 0;
    },
    updateAnimation(dt, speed, time, chasing, searching) {
      // Clear any leftover sideways/twisted rotations from caught cutscenes
      leftArm.rotation.y = THREE.MathUtils.damp(leftArm.rotation.y, 0, 8, dt);
      leftArm.rotation.z = THREE.MathUtils.damp(leftArm.rotation.z, 0, 8, dt);
      rightArm.rotation.y = THREE.MathUtils.damp(rightArm.rotation.y, 0, 8, dt);
      rightArm.rotation.z = THREE.MathUtils.damp(rightArm.rotation.z, 0, 8, dt);
      coatSkirt.rotation.x = THREE.MathUtils.damp(coatSkirt.rotation.x, 0, 8, dt);
      coatSkirt.rotation.y = THREE.MathUtils.damp(coatSkirt.rotation.y, 0, 8, dt);
      headGroup.rotation.z = THREE.MathUtils.damp(headGroup.rotation.z, 0, 8, dt);

      if (speed > 0.15) {
        walkPhase += dt * (chasing ? 9.5 : 5.4);
        const swing = Math.sin(walkPhase) * (chasing ? 0.62 : 0.38);
        leftLeg.rotation.x = swing;
        rightLeg.rotation.x = -swing;
        leftArm.rotation.x = chasing ? -0.55 - swing * 0.45 : -swing * 0.55;
        rightArm.rotation.x = chasing ? -0.55 + swing * 0.45 : swing * 0.55;
        coatSkirt.rotation.z = Math.sin(walkPhase) * 0.04;
        priceTag.rotation.z = Math.sin(walkPhase * 1.1) * 0.16;
        root.position.y = Math.abs(Math.sin(walkPhase)) * (chasing ? 0.055 : 0.025);
      } else {
        leftLeg.rotation.x = THREE.MathUtils.damp(leftLeg.rotation.x, 0, 8, dt);
        rightLeg.rotation.x = THREE.MathUtils.damp(rightLeg.rotation.x, 0, 8, dt);
        leftArm.rotation.x = THREE.MathUtils.damp(leftArm.rotation.x, 0, 8, dt);
        rightArm.rotation.x = THREE.MathUtils.damp(rightArm.rotation.x, 0, 8, dt);
        coatSkirt.rotation.z = THREE.MathUtils.damp(coatSkirt.rotation.z, 0, 8, dt);
        priceTag.rotation.z = Math.sin(time * 2.2) * 0.05;
        root.position.y = THREE.MathUtils.damp(root.position.y, 0, 8, dt);
      }

      if (searching) {
        headGroup.rotation.y = Math.sin(time * 2.6) * 0.72;
      } else {
        headGroup.rotation.y = THREE.MathUtils.damp(headGroup.rotation.y, 0, 6, dt);
      }
      headGroup.rotation.x = chasing ? 0.06 : Math.sin(time * 1.4) * 0.03;
    },
    updateCaughtPose(t: number, catchNumber: number) {
      // 3 completely different, progressively harsher cutscenes!
      if (catchNumber <= 1) {
        // ===== SCENE 1: «Предупреждение за воротник» (0..3.4s) =====
        if (t < 0.48) {
          const p = Math.min(1, t / 0.34);
          const ease = 1 - Math.pow(1 - p, 3);
          leftArm.rotation.set(-1.38 * ease, 0, 0.28 * ease);
          rightArm.rotation.set(-1.38 * ease, 0, -0.28 * ease);
          headGroup.rotation.set(-0.08 * ease, 0, 0);
          coatSkirt.rotation.set(-0.08 * ease, 0, 0);
          priceTag.rotation.z = Math.sin(t * 22) * 0.35;
        } else if (t < 1.38) {
          const st = t - 0.48;
          const shake = Math.sin(st * 19);
          leftArm.rotation.set(-1.42 + shake * 0.16, 0, 0.28 + shake * 0.1);
          rightArm.rotation.set(-1.42 - shake * 0.16, 0, -0.28 + shake * 0.1);
          headGroup.rotation.set(0.06, Math.sin(st * 14) * 0.2, Math.sin(st * 16) * 0.08);
          coatSkirt.rotation.set(0, 0, shake * 0.06);
          priceTag.rotation.z = shake * 0.42;
          leftLeg.rotation.x = 0.14;
          rightLeg.rotation.x = -0.1;
        } else if (t < 1.82) {
          const p = Math.min(1, (t - 1.38) / 0.4);
          leftArm.rotation.set(-1.32, 0, 0.24);
          rightArm.rotation.set(-1.4 - p * 0.16, 0, 0.25 + p * 0.95);
          headGroup.rotation.set(-0.04, 0.22 * p, 0);
          coatSkirt.rotation.set(0, 0.18 * p, 0);
        } else if (t < 2.16) {
          const p = Math.min(1, (t - 1.82) / 0.16);
          const snap = 1 - Math.pow(1 - p, 4);
          leftArm.rotation.set(-1.28 + snap * 0.72, 0, 0.2);
          rightArm.rotation.set(-1.56 + snap * 0.14, 0, 1.2 - snap * 2.0);
          headGroup.rotation.set(0.12, 0.22 - snap * 0.44, 0);
          coatSkirt.rotation.set(0, 0.18 - snap * 0.36, 0);
          priceTag.rotation.z = Math.sin((t - 1.82) * 32) * 0.55;
        } else {
          const ft = t - 2.16;
          leftArm.rotation.x = THREE.MathUtils.damp(leftArm.rotation.x, -0.18, 6, 0.016);
          rightArm.rotation.x = THREE.MathUtils.damp(rightArm.rotation.x, -0.18, 6, 0.016);
          leftArm.rotation.z = THREE.MathUtils.damp(leftArm.rotation.z, 0.08, 6, 0.016);
          rightArm.rotation.z = THREE.MathUtils.damp(rightArm.rotation.z, -0.08, 6, 0.016);
          coatSkirt.rotation.set(0, THREE.MathUtils.damp(coatSkirt.rotation.y, 0, 5, 0.016), 0);
          headGroup.rotation.set(0.38, Math.sin(ft * 2.0) * 0.14, 0);
          leftLeg.rotation.x = 0;
          rightLeg.rotation.x = 0;
        }
        return;
      }

      if (catchNumber === 2) {
        // ===== SCENE 2: «Жёсткий допрос и двойной удар» (0..4.4s) =====
        if (t < 0.42) {
          // Aggressive upward collar lift!
          const p = Math.min(1, t / 0.3);
          const ease = 1 - Math.pow(1 - p, 3);
          leftArm.rotation.set(-1.82 * ease, 0, 0.22 * ease);
          rightArm.rotation.set(-1.82 * ease, 0, -0.22 * ease);
          headGroup.rotation.set(0.08 * ease, 0, 0);
          coatSkirt.rotation.x = -0.14 * ease;
          priceTag.rotation.z = Math.sin(t * 28) * 0.48;
        } else if (t < 1.18) {
          // Lift-and-slam vertical shake!
          const st = t - 0.42;
          const lift = Math.sin(st * 24);
          leftArm.rotation.set(-1.75 + lift * 0.3, 0, 0.26);
          rightArm.rotation.set(-1.75 + lift * 0.3, 0, -0.26);
          headGroup.rotation.set(0.14, Math.sin(st * 18) * 0.25, lift * 0.12);
          coatSkirt.rotation.set(-0.1, 0, lift * 0.08);
          priceTag.rotation.z = lift * 0.6;
          leftLeg.rotation.x = 0.22;
          rightLeg.rotation.x = -0.14;
        } else if (t < 1.56) {
          // Windup LEFT hook!
          const p = Math.min(1, (t - 1.18) / 0.32);
          rightArm.rotation.set(-1.45, 0, -0.22);
          leftArm.rotation.set(-1.52, 0, -0.35 - p * 1.05);
          headGroup.rotation.set(0, -0.28 * p, 0);
          coatSkirt.rotation.set(0, -0.24 * p, 0);
        } else if (t < 1.92) {
          // HIT #1: LEFT HOOK whipping across lens!
          const p = Math.min(1, (t - 1.56) / 0.14);
          const snap = 1 - Math.pow(1 - p, 4);
          leftArm.rotation.set(-1.52 + snap * 0.18, 0, -1.4 + snap * 2.25);
          rightArm.rotation.set(-1.38, 0, -0.18);
          headGroup.rotation.set(0.12, -0.28 + snap * 0.56, 0);
          coatSkirt.rotation.set(0, -0.24 + snap * 0.48, 0);
          priceTag.rotation.z = -0.62;
        } else if (t < 2.42) {
          // Windup HEAVY RIGHT cross!
          const p = Math.min(1, (t - 1.92) / 0.38);
          leftArm.rotation.set(-1.32, 0, 0.26);
          rightArm.rotation.set(-1.55 - p * 0.18, 0, 0.32 + p * 1.12);
          headGroup.rotation.set(-0.08, 0.32 * p, 0.08 * p);
          coatSkirt.rotation.set(0, 0.26 * p, 0);
        } else if (t < 2.78) {
          // HIT #2: Brutal RIGHT knockout swing!
          const p = Math.min(1, (t - 2.42) / 0.15);
          const snap = 1 - Math.pow(1 - p, 4);
          rightArm.rotation.set(-1.7 + snap * 0.25, 0, 1.44 - snap * 2.38);
          leftArm.rotation.set(-1.2 + snap * 0.72, 0, 0.15);
          headGroup.rotation.set(0.18, 0.32 - snap * 0.62, -0.06);
          coatSkirt.rotation.set(0, 0.26 - snap * 0.52, 0);
          priceTag.rotation.z = 0.7;
        } else {
          // Crouching/leaning menacingly right OVER the player!
          const ft = t - 2.78;
          leftArm.rotation.set(-0.65, 0, 0.25);
          rightArm.rotation.set(-0.65, 0, -0.25);
          coatSkirt.rotation.set(-0.22, THREE.MathUtils.damp(coatSkirt.rotation.y, 0, 5, 0.016), 0);
          headGroup.rotation.set(0.55, Math.sin(ft * 3.0) * 0.18, Math.sin(ft * 2.2) * 0.08);
          leftLeg.rotation.x = 0.12;
          rightLeg.rotation.x = -0.18;
          priceTag.rotation.z = Math.sin(ft * 7) * 0.25;
        }
        return;
      }

      // ===== SCENE 3 (FINALE): «Безжалостный разнос и нокаут» (0..5.6s) =====
      if (t < 0.38) {
        // Sudden lunge straight into lens
        const p = Math.min(1, t / 0.24);
        const ease = 1 - Math.pow(1 - p, 3);
        leftArm.rotation.set(-1.65 * ease, 0, 0.36 * ease);
        rightArm.rotation.set(-1.65 * ease, 0, -0.36 * ease);
        headGroup.rotation.set(-0.14 * ease, 0, 0);
        coatSkirt.rotation.x = -0.18 * ease;
        priceTag.rotation.z = Math.sin(t * 36) * 0.68;
      } else if (t < 1.12) {
        // Furious rapid shake
        const st = t - 0.38;
        const s = Math.sin(st * 30);
        leftArm.rotation.set(-1.68 + s * 0.28, 0, 0.32 + s * 0.18);
        rightArm.rotation.set(-1.68 - s * 0.28, 0, -0.32 + s * 0.18);
        headGroup.rotation.set(0.1, s * 0.28, s * 0.16);
        coatSkirt.rotation.set(-0.12, 0, s * 0.12);
        priceTag.rotation.z = s * 0.85;
        leftLeg.rotation.x = 0.26;
        rightLeg.rotation.x = -0.22;
      } else if (t < 1.48) {
        // Windup RIGHT #1
        const p = Math.min(1, (t - 1.12) / 0.3);
        rightArm.rotation.set(-1.55, 0, 0.35 + p * 1.1);
        leftArm.rotation.set(-1.35, 0, 0.25);
        headGroup.rotation.set(0, 0.28 * p, 0);
        coatSkirt.rotation.set(0, 0.28 * p, 0);
      } else if (t < 1.76) {
        // COMBO HIT #1: RIGHT whip!
        const p = Math.min(1, (t - 1.48) / 0.12);
        const snap = 1 - Math.pow(1 - p, 4);
        rightArm.rotation.set(-1.6, 0, 1.45 - snap * 2.45);
        headGroup.rotation.set(0.14, 0.28 - snap * 0.58, 0);
        coatSkirt.rotation.set(0, 0.28 - snap * 0.55, 0);
      } else if (t < 2.1) {
        // Windup LEFT #2
        const p = Math.min(1, (t - 1.76) / 0.28);
        leftArm.rotation.set(-1.58, 0, -0.32 - p * 1.12);
        rightArm.rotation.set(-1.32, 0, -0.22);
        headGroup.rotation.set(0, -0.3 * p, 0);
        coatSkirt.rotation.set(0, -0.28 * p, 0);
      } else if (t < 2.38) {
        // COMBO HIT #2: LEFT whip!
        const p = Math.min(1, (t - 2.1) / 0.12);
        const snap = 1 - Math.pow(1 - p, 4);
        leftArm.rotation.set(-1.6, 0, -1.44 + snap * 2.42);
        headGroup.rotation.set(0.16, -0.3 + snap * 0.62, 0);
        coatSkirt.rotation.set(0, -0.28 + snap * 0.56, 0);
      } else if (t < 2.98) {
        // HUGE DOUBLE-HANDED OVERHEAD WINDUP!
        const p = Math.min(1, (t - 2.38) / 0.5);
        leftArm.rotation.set(-1.6 - p * 1.3, 0, 0.22 - p * 0.1);
        rightArm.rotation.set(-1.6 - p * 1.3, 0, -0.22 + p * 0.1);
        headGroup.rotation.set(-0.22 * p, 0, 0);
        coatSkirt.rotation.set(0.1 * p, 0, 0);
        priceTag.rotation.z = Math.sin(t * 16) * 0.22;
      } else if (t < 3.36) {
        // COMBO HIT #3: MASSIVE DOUBLE-HANDED SLAM STRAIGHT DOWN!
        const p = Math.min(1, (t - 2.98) / 0.14);
        const snap = 1 - Math.pow(1 - p, 4);
        leftArm.rotation.set(-2.9 + snap * 2.2, 0, 0.16);
        rightArm.rotation.set(-2.9 + snap * 2.2, 0, -0.16);
        headGroup.rotation.set(-0.22 + snap * 0.68, 0, 0);
        coatSkirt.rotation.set(0.1 - snap * 0.42, 0, 0);
        priceTag.rotation.z = Math.sin(t * 42) * 0.85;
      } else if (t < 4.75) {
        // Looming ominously over upside-down player on floor!
        const ft = t - 3.36;
        leftArm.rotation.set(-0.48, 0, 0.22);
        rightArm.rotation.set(-0.48, 0, -0.22);
        headGroup.rotation.set(0.56, Math.sin(ft * 2.8) * 0.22, Math.sin(ft * 2.2) * 0.1);
        coatSkirt.rotation.set(-0.2, 0, 0);
        leftLeg.rotation.x = 0.08;
        rightLeg.rotation.x = -0.08;
        priceTag.rotation.z = Math.sin(ft * 6) * 0.22;
      } else {
        // FINAL TERRIFYING REACH: BOTH HANDS GRAB STRAIGHT INTO THE CAMERA LENS!
        const p = Math.min(1, (t - 4.75) / 0.48);
        const snap = 1 - Math.pow(1 - p, 3);
        leftArm.rotation.set(-0.48 - snap * 1.15, 0, 0.22 + snap * 0.18);
        rightArm.rotation.set(-0.48 - snap * 1.15, 0, -0.22 - snap * 0.18);
        headGroup.rotation.set(0.56 + snap * 0.18, 0, 0);
        coatSkirt.rotation.set(-0.2 - snap * 0.22, 0, 0);
        priceTag.rotation.z = Math.sin(t * 32) * 0.52;
      }
    },
  };
}
