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
}

export function createAndreyModel(textures: MoscowTextureSet): AndreyRig {
  const root = new THREE.Group();
  root.name = 'Andrey';

  const tweedMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.andreyTweed || undefined,
    roughness: 0.92,
    metalness: 0.04,
  });
  if (!textures.andreyTweed) {
    tweedMat.color.setHex(0x232d42);
  }

  const tweedDarkMat = new THREE.MeshStandardMaterial({
    color: 0x1c2436,
    map: textures.andreyTweed || undefined,
    roughness: 0.95,
    metalness: 0.03,
  });

  const shirtMat = new THREE.MeshStandardMaterial({
    color: 0xf1f0eb,
    roughness: 0.72,
    metalness: 0.0,
  });

  const tieMat = new THREE.MeshStandardMaterial({
    color: 0x9b2029,
    roughness: 0.45,
    metalness: 0.06,
  });

  const trousersMat = new THREE.MeshStandardMaterial({
    color: 0x171d2c,
    roughness: 0.88,
    metalness: 0.04,
  });

  const shoeMat = new THREE.MeshStandardMaterial({
    color: 0x141518,
    roughness: 0.34,
    metalness: 0.16,
  });

  // Warm fair skin matched directly to Andrey's photo cheeks/neck
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xdcb6a3,
    roughness: 0.76,
    metalness: 0.0,
  });

  // Ash-brown hair matched to Andrey's real photo hair
  const hairMat = new THREE.MeshStandardMaterial({
    color: 0x57473a,
    roughness: 0.88,
    metalness: 0.0,
  });

  const hairLightMat = new THREE.MeshStandardMaterial({
    color: 0x705c4c,
    roughness: 0.85,
    metalness: 0.0,
  });

  const buttonMat = new THREE.MeshStandardMaterial({
    color: 0x6f7782,
    roughness: 0.52,
    metalness: 0.28,
  });

  const silverPinMat = new THREE.MeshStandardMaterial({
    color: 0xdce4ee,
    roughness: 0.18,
    metalness: 0.92,
  });

  // Soft contact shadow directly under Andrey's shoes
  const shadowGeo = new THREE.CircleGeometry(0.46, 20);
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x000000,
    transparent: true,
    opacity: 0.44,
    depthWrite: false,
  });
  const shadowDisc = new THREE.Mesh(shadowGeo, shadowMat);
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.015;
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
      emissiveIntensity: 0.26, // Keeps eyes & features crisp and recognizable even in dim rooms
      transparent: true,
      alphaTest: 0.08,
      roughness: 0.68,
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
    updateAnimation(dt, speed, time, chasing, searching) {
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
    updateCaughtPose(t: number, day: number) {
      // Dramatic 3-stage Granny-style 3D catch sequence (0..3.6s)
      const intensity = day === 3 ? 1.25 : 1 + (day - 1) * 0.12;
      if (t < 0.48) {
        // Stage 1: Lunge forward & grab player by the collar with BOTH hands!
        const p = Math.min(1, t / 0.35);
        const ease = 1 - Math.pow(1 - p, 3);
        leftArm.rotation.x = -1.42 * ease;
        rightArm.rotation.x = -1.42 * ease;
        leftArm.rotation.z = 0.28 * ease;
        rightArm.rotation.z = -0.28 * ease;
        headGroup.rotation.x = -0.1 * ease;
        headGroup.rotation.y = 0;
        headGroup.rotation.z = 0;
        coatSkirt.rotation.x = -0.1 * ease;
        priceTag.rotation.z = Math.sin(t * 26) * 0.42;
      } else if (t < 1.55) {
        // Stage 2: Violently shake player side-to-side & stern head shake!
        const st = t - 0.48;
        const shake = Math.sin(st * (22 * intensity));
        leftArm.rotation.x = -1.48 + shake * 0.22;
        rightArm.rotation.x = -1.48 - shake * 0.22;
        leftArm.rotation.z = 0.3 + shake * 0.14;
        rightArm.rotation.z = -0.3 + shake * 0.14;
        headGroup.rotation.y = Math.sin(st * 16) * 0.22;
        headGroup.rotation.z = Math.sin(st * 19) * 0.12;
        headGroup.rotation.x = 0.08 + Math.abs(shake) * 0.08;
        coatSkirt.rotation.z = shake * 0.09;
        priceTag.rotation.z = shake * 0.55;
        leftLeg.rotation.x = 0.18;
        rightLeg.rotation.x = -0.12;
      } else if (t < 2.02) {
        // Stage 3a: Dramatic windup — right arm pulled wide OUT to his right (+X), left holds player still!
        const p = Math.min(1, (t - 1.55) / 0.42);
        leftArm.rotation.x = -1.38;
        leftArm.rotation.z = 0.26;
        rightArm.rotation.x = -1.45 - p * 0.18;
        rightArm.rotation.z = 0.35 + p * 0.98;
        headGroup.rotation.y = 0.26 * p;
        headGroup.rotation.x = -0.04;
        coatSkirt.rotation.y = 0.22 * p;
        priceTag.rotation.z = 0.35 * p;
      } else if (t < 2.38) {
        // Stage 3b: MASSIVE cross-screen strike/shove right into the camera!
        const p = Math.min(1, (t - 2.02) / 0.16);
        const snap = 1 - Math.pow(1 - p, 4);
        leftArm.rotation.x = -1.32 + snap * 0.78;
        rightArm.rotation.x = -1.62 + snap * 0.12;
        rightArm.rotation.z = 1.33 - snap * 2.18;
        headGroup.rotation.y = 0.26 - snap * 0.52;
        headGroup.rotation.x = 0.14;
        coatSkirt.rotation.y = 0.22 - snap * 0.42;
        priceTag.rotation.z = Math.sin((t - 2.02) * 35) * 0.65;
      } else {
        // Stage 3c: Menacing loom looking straight DOWN at the fallen player on the floor!
        const ft = t - 2.38;
        leftArm.rotation.x = THREE.MathUtils.damp(leftArm.rotation.x, -0.22, 6, 0.016);
        rightArm.rotation.x = THREE.MathUtils.damp(rightArm.rotation.x, -0.22, 6, 0.016);
        leftArm.rotation.z = THREE.MathUtils.damp(leftArm.rotation.z, 0.12, 6, 0.016);
        rightArm.rotation.z = THREE.MathUtils.damp(rightArm.rotation.z, -0.12, 6, 0.016);
        coatSkirt.rotation.y = THREE.MathUtils.damp(coatSkirt.rotation.y, 0, 5, 0.016);
        coatSkirt.rotation.z = 0;
        headGroup.rotation.x = 0.44; // Looking down menacingly at player on floor!
        headGroup.rotation.y = Math.sin(ft * 2.2) * 0.16;
        headGroup.rotation.z = Math.sin(ft * 1.7) * 0.05;
        priceTag.rotation.z = Math.sin(ft * 4.5) * 0.12;
        leftLeg.rotation.x = 0;
        rightLeg.rotation.x = 0;
      }
    },
  };
}
