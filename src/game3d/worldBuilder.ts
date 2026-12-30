import * as THREE from 'three';
import { MoscowTextureSet } from './textures';
import { ItemId } from './types';

export interface AABB {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  id?: string;
}

export interface NavNode {
  id: string;
  x: number;
  z: number;
  neighbors: number[];
}

export interface DoorEntity {
  id: string;
  label: string;
  pivot: THREE.Group;
  open: boolean;
  angle: number;
  targetAngle: number;
  openAngle: number;
  collider: AABB;
  colliderActive: boolean;
  lockType?: 'aptFront' | 'intercom' | 'yardGate';
  worldCenter: THREE.Vector3;
  interactMesh: THREE.Object3D;
}

export interface PickupEntity {
  id: ItemId;
  name: string;
  shortName: string;
  mesh: THREE.Group;
  collected: boolean;
  baseY: number;
}

export interface HideSpotEntity {
  id: string;
  label: string;
  mesh: THREE.Object3D;
  hidePos: THREE.Vector3;
  hideYaw: number;
  exitPos: THREE.Vector3;
  interactCenter: THREE.Vector3;
}

export interface LoreSpotEntity {
  id: string;
  label: string;
  title: string;
  text: string;
  isNote: boolean;
  read: boolean;
  noisy?: boolean;
  pos: THREE.Vector3;
  mesh?: THREE.Object3D;
}

export const FLOOR_HEIGHT = 3.2;
export const MAX_FLOORS = 17;
export const APT_FLOOR = 12;

export interface BuiltWorld {
  colliders: AABB[];
  doors: DoorEntity[];
  pickups: PickupEntity[];
  hideSpots: HideSpotEntity[];
  loreSpots: LoreSpotEntity[];
  tvMesh: THREE.Mesh;
  tvScreenMat: THREE.MeshStandardMaterial;
  tvLight: THREE.PointLight;
  tvInteractCenter: THREE.Vector3;
  flickerLights: { light: THREE.PointLight; baseIntensity: number; speed: number }[];
  patrolPoints: THREE.Vector3[];
  navNodes: NavNode[];
  playerSpawn: { x: number; z: number; yaw: number };
  andreySpawn: { x: number; z: number };
  yardGatePos: THREE.Vector3;
  shawarmaAnchor?: THREE.Group;
  fallbackCarGroups: THREE.Group[];
  exteriorGroup: THREE.Group;
  elevDoorL: THREE.Mesh;
  elevDoorR: THREE.Mesh;
  elevDisplayTex: THREE.CanvasTexture;
  elevDisplayCtx: CanvasRenderingContext2D;
  floorPlaqueTex: THREE.CanvasTexture;
  floorPlaqueCtx: CanvasRenderingContext2D;
  elevInteractPos: THREE.Vector3;
  stairUpPos: THREE.Vector3;
  stairDownPos: THREE.Vector3;
  floor1ExitGroup: THREE.Group;
  floorWindowGroup: THREE.Group;
  floor1OnlyWallCollider: AABB;
  aptWingBlockColliders: AABB[];
}

const WALL_H = 3.05;
const WT = 0.24;

export function buildMoscowWorld(scene: THREE.Scene, tex: MoscowTextureSet): BuiltWorld {
  const colliders: AABB[] = [];
  const doors: DoorEntity[] = [];
  const pickups: PickupEntity[] = [];
  const hideSpots: HideSpotEntity[] = [];
  const loreSpots: LoreSpotEntity[] = [];
  const flickerLights: { light: THREE.PointLight; baseIntensity: number; speed: number }[] = [];
  const fallbackCarGroups: THREE.Group[] = [];
  const exteriorGroup = new THREE.Group();
  scene.add(exteriorGroup);
  let shawarmaAnchor: THREE.Group | undefined;

  // Shared photorealistic PBR materials (real 90s retro photos + normal/roughness + sheen!)
  const wallPaperMat = new THREE.MeshStandardMaterial({
    map: tex.retroWallpaper,
    normalMap: tex.retroWallpaperNormal,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughnessMap: tex.wallpaperRough,
    roughness: 0.94,
    metalness: 0.0,
  });
  const stairwellWallMat = new THREE.MeshStandardMaterial({
    map: tex.stairwellWall,
    normalMap: tex.stairwellWallNormal,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughnessMap: tex.stairwellWallRough,
    roughness: 1.0,
    metalness: 0.02,
  });
  const parquetMat = new THREE.MeshPhysicalMaterial({
    map: tex.retroFloor,
    normalMap: tex.parquetNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughnessMap: tex.retroFloorRough,
    roughness: 0.9,
    metalness: 0.04,
    clearcoat: 0.3,
    clearcoatRoughness: 0.42,
  });
  const kitchenFloorMat = new THREE.MeshPhysicalMaterial({
    map: tex.kitchenTile,
    normalMap: tex.kitchenTileNormal,
    normalScale: new THREE.Vector2(1.0, 1.0),
    roughnessMap: tex.kitchenTileRough,
    roughness: 1.0,
    metalness: 0.03,
    clearcoat: 0.25,
    clearcoatRoughness: 0.42,
  });
  const stairwellFloorMat = new THREE.MeshStandardMaterial({
    map: tex.stairwellFloor,
    normalMap: tex.stairwellFloorNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: tex.stairwellFloorRough,
    roughness: 1.0,
    metalness: 0.02,
  });
  const ceilingMat = new THREE.MeshStandardMaterial({
    map: tex.ceiling,
    normalMap: tex.ceilingNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.96,
    metalness: 0.0,
  });
  const woodDarkMat = new THREE.MeshPhysicalMaterial({
    map: tex.woodDark,
    normalMap: tex.woodNormal,
    normalScale: new THREE.Vector2(0.65, 0.65),
    roughnessMap: tex.woodRough,
    roughness: 1.0,
    metalness: 0.04,
    clearcoat: 0.42,
    clearcoatRoughness: 0.3,
  });
  const woodLightMat = new THREE.MeshStandardMaterial({
    color: 0x7c5939,
    normalMap: tex.woodNormal,
    normalScale: new THREE.Vector2(0.5, 0.5),
    roughness: 0.68,
    metalness: 0.02,
  });
  const woodTrimMat = new THREE.MeshStandardMaterial({
    color: 0x2e1b0f,
    normalMap: tex.woodNormal,
    normalScale: new THREE.Vector2(0.4, 0.4),
    roughness: 0.62,
    metalness: 0.02,
  });
  const metalDoorMat = new THREE.MeshStandardMaterial({
    map: tex.metalDoor,
    normalMap: tex.metalNormal,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughnessMap: tex.metalRough,
    roughness: 1.0,
    metalness: 0.72,
  });
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0x4f565f,
    roughness: 0.38,
    metalness: 0.84,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc29c46,
    roughness: 0.24,
    metalness: 0.92,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xd0d6dd,
    roughness: 0.14,
    metalness: 0.96,
  });
  const whiteEnamelMat = new THREE.MeshPhysicalMaterial({
    color: 0xc9c5b8,
    roughness: 0.32,
    metalness: 0.1,
    clearcoat: 0.55,
    clearcoatRoughness: 0.24,
  });
  const curtainMat = new THREE.MeshPhysicalMaterial({
    color: 0x5c4b39,
    normalMap: tex.fabricNormal,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.94,
    sheen: 0.35,
    sheenRoughness: 0.85,
  });
  const tulleMat = new THREE.MeshStandardMaterial({
    color: 0xd4cfc0,
    roughness: 0.96,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const plantPotMat = new THREE.MeshStandardMaterial({ color: 0x7a3d27, roughness: 0.88 });
  const plantLeafMat = new THREE.MeshStandardMaterial({ color: 0x244d2a, roughness: 0.72 });
  const rugMat = new THREE.MeshPhysicalMaterial({
    map: tex.retroCarpet,
    normalMap: tex.fabricNormal,
    normalScale: new THREE.Vector2(0.65, 0.65),
    roughness: 0.96,
    sheen: 0.42,
    sheenRoughness: 0.82,
    sheenColor: new THREE.Color(0x9e5e5e),
  });
  const runnerRugMat = new THREE.MeshPhysicalMaterial({
    map: tex.retroRunner,
    normalMap: tex.fabricNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.95,
  });
  const sofaMat = new THREE.MeshPhysicalMaterial({
    color: 0x57221f,
    normalMap: tex.fabricNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.92,
    sheen: 0.55,
    sheenRoughness: 0.72,
    sheenColor: new THREE.Color(0x9e4b45),
  });
  const cushionMat = new THREE.MeshPhysicalMaterial({
    color: 0x997444,
    normalMap: tex.fabricNormal,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.9,
    sheen: 0.35,
    sheenRoughness: 0.78,
  });
  const glassGlowMat = new THREE.MeshStandardMaterial({
    color: 0x1b2438,
    emissive: 0x45608f,
    emissiveIntensity: 0.55,
    roughness: 0.12,
    metalness: 0.25,
  });
  const windowGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xaad0ff,
    roughness: 0.08,
    metalness: 0.15,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
  });

  // Crisp blue-hour Moscow sky dome (deep twilight zenith -> clean amber city horizon!)
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(220, 24, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color(0x0c1324) },
        midColor: { value: new THREE.Color(0x1f2d4b) },
        horizonColor: { value: new THREE.Color(0x4b4046) },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 midColor;
        uniform vec3 horizonColor;
        varying vec3 vWorldPos;
        void main() {
          float h = clamp(normalize(vWorldPos).y, 0.0, 1.0);
          vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.26, h));
          col = mix(col, topColor, smoothstep(0.24, 0.85, h));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    })
  );
  scene.add(skyDome);

  // Soft radial contact-shadow AO decal helper (grounds furniture & props realistically!)
  const addContactShadow = (x: number, z: number, sx: number, sz: number, opacity = 0.58, y = 0.013) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(sx, sz),
      new THREE.MeshBasicMaterial({
        map: tex.contactShadow,
        transparent: true,
        opacity,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      })
    );
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y, z);
    scene.add(m);
  };

  // Soft additive light glow halo sprite (cinematic bloom feel at near-zero GPU cost!)
  const addGlowSprite = (x: number, y: number, z: number, color: number, size: number, opacity = 0.42) => {
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: tex.glowSprite,
        color,
        transparent: true,
        opacity,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    sprite.position.set(x, y, z);
    sprite.scale.set(size, size, 1);
    scene.add(sprite);
    return sprite;
  };

  const addBoxWall = (
    cx: number,
    cz: number,
    w: number,
    d: number,
    mat: THREE.Material,
    h = WALL_H,
    yBase = 0,
    cast = true
  ) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(cx, yBase + h / 2, cz);
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    scene.add(mesh);
    if (yBase < 1.2) {
      colliders.push({
        minX: cx - w / 2,
        maxX: cx + w / 2,
        minZ: cz - d / 2,
        maxZ: cz + d / 2,
      });
    }
    return mesh;
  };

  const addDecor = (
    cx: number,
    cy: number,
    cz: number,
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    solid = false
  ) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(cx, cy, cz);
    // Only solid major furniture casts shadows — huge mobile FPS win!
    mesh.castShadow = solid;
    mesh.receiveShadow = solid;
    scene.add(mesh);
    if (solid) {
      colliders.push({
        minX: cx - w / 2,
        maxX: cx + w / 2,
        minZ: cz - d / 2,
        maxZ: cz + d / 2,
      });
    }
    return mesh;
  };

  const addBaseboard = (x: number, z: number, w: number, d: number) => {
    addDecor(x, 0.055, z, w, 0.11, d, woodTrimMat, false);
  };

  const addDoorTrim = (cx: number, cz: number, width: number, axis: 'x' | 'z') => {
    const h = 2.34;
    const t = 0.09;
    const depth = WT + 0.06;
    if (axis === 'x') {
      addDecor(cx - width / 2 - t / 2, h / 2, cz, t, h, depth, woodTrimMat, false);
      addDecor(cx + width / 2 + t / 2, h / 2, cz, t, h, depth, woodTrimMat, false);
      addDecor(cx, h - t / 2, cz, width + t * 2, t, depth, woodTrimMat, false);
    } else {
      addDecor(cx, h / 2, cz - width / 2 - t / 2, depth, h, t, woodTrimMat, false);
      addDecor(cx, h / 2, cz + width / 2 + t / 2, depth, h, t, woodTrimMat, false);
      addDecor(cx, h - t / 2, cz, depth, t, width + t * 2, woodTrimMat, false);
    }
  };

  const addPottedPlant = (x: number, y: number, z: number, scale = 1) => {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.14 * scale, 0.1 * scale, 0.22 * scale, 8), plantPotMat);
    pot.position.set(x, y + 0.11 * scale, z);
    scene.add(pot);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.015 * scale, 0.02 * scale, 0.26 * scale, 6), woodDarkMat);
    stem.position.set(x, y + 0.28 * scale, z);
    scene.add(stem);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.11 * scale, 6, 5), plantLeafMat);
      leaf.scale.set(1.2, 0.72, 0.9);
      leaf.position.set(x + Math.cos(a) * 0.1 * scale, y + (0.36 + (i % 2) * 0.09) * scale, z + Math.sin(a) * 0.1 * scale);
      scene.add(leaf);
    }
  };

  const addWindowWithCurtains = (wx: number, wz: number, width: number, rotY = 0) => {
    const g = new THREE.Group();
    g.position.set(wx, 0, wz);
    g.rotation.y = rotY;

    // Transparent real window glass + white wooden frame & mullions
    const pane = new THREE.Mesh(new THREE.BoxGeometry(width, 1.44, 0.03), windowGlassMat);
    pane.position.set(0, 1.66, -0.06);
    g.add(pane);
    const frameV = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.48, 0.12), whiteEnamelMat);
    frameV.position.set(0, 1.66, -0.05);
    const frameH = new THREE.Mesh(new THREE.BoxGeometry(width + 0.08, 0.07, 0.12), whiteEnamelMat);
    frameH.position.set(0, 1.88, -0.05);
    const frameTop = new THREE.Mesh(new THREE.BoxGeometry(width + 0.1, 0.07, 0.2), whiteEnamelMat);
    frameTop.position.set(0, 2.38, -0.04);
    const frameL = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.5, 0.2), whiteEnamelMat);
    frameL.position.set(-width / 2, 1.66, -0.04);
    const frameR = frameL.clone();
    frameR.position.x = width / 2;
    g.add(frameV, frameH, frameTop, frameL, frameR);

    // Wide Soviet windowsill («подоконник»)
    const sill = new THREE.Mesh(new THREE.BoxGeometry(width + 0.36, 0.08, 0.36), whiteEnamelMat);
    sill.position.set(0, 0.9, 0.08);
    g.add(sill);

    // Curtain rod + pleated drapes parted wide so the outside view is clearly visible!
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, width + 0.8, 8), woodDarkMat);
    rod.rotation.z = Math.PI / 2;
    rod.position.set(0, 2.52, 0.18);
    g.add(rod);
    for (const s of [-1, 1] as const) {
      for (let f = 0; f < 3; f++) {
        const fold = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.075, 2.28, 7), curtainMat);
        fold.scale.set(1.0, 1.0, 0.68);
        fold.position.set(s * (width / 2 + 0.04 + f * 0.12), 1.38, 0.18 + (f % 2 === 0 ? 0.02 : -0.01));
        g.add(fold);
      }
      // Sheer translucent tulle parted along the left/right edges so center view stays crisp
      const tulleEdge = new THREE.Mesh(new THREE.BoxGeometry(width * 0.2, 1.55, 0.02), tulleMat);
      tulleEdge.position.set(s * (width * 0.38), 1.68, 0.12);
      g.add(tulleEdge);
    }

    // Ribbed radiator underneath
    const rad = new THREE.Mesh(new THREE.BoxGeometry(width * 0.72, 0.56, 0.14), whiteEnamelMat);
    rad.position.set(0, 0.42, 0.1);
    g.add(rad);
    for (let rx = -width * 0.32; rx <= width * 0.32; rx += 0.16) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.58, 0.16), whiteEnamelMat);
      fin.position.set(rx, 0.42, 0.1);
      g.add(fin);
    }

    scene.add(g);
  };

  const addChandelier = (
    x: number,
    z: number,
    color: number,
    intensity: number,
    dist = 13,
    flicker = false,
    arms = 3,
    addPointLight = true
  ) => {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.42, 6), brassMat);
    rod.position.set(x, WALL_H - 0.21, z);
    scene.add(rod);
    const hub = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), brassMat);
    hub.position.set(x, WALL_H - 0.42, z);
    scene.add(hub);

    const bulbMat = new THREE.MeshBasicMaterial({ color });
    for (let i = 0; i < arms; i++) {
      const a = (i / arms) * Math.PI * 2;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.025, 0.025), brassMat);
      arm.position.set(x + Math.cos(a) * 0.14, WALL_H - 0.42, z + Math.sin(a) * 0.14);
      arm.rotation.y = -a;
      scene.add(arm);
      const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.09, 0.11, 8), bulbMat);
      shade.position.set(x + Math.cos(a) * 0.27, WALL_H - 0.36, z + Math.sin(a) * 0.27);
      scene.add(shade);
    }
    addGlowSprite(x, WALL_H - 0.38, z, color, addPointLight ? 2.4 : 1.7, addPointLight ? 0.42 : 0.26);

    if (!addPointLight) return null;
    const light = new THREE.PointLight(color, intensity, dist, 1.45);
    light.position.set(x, WALL_H - 0.56, z);
    scene.add(light);
    if (flicker) flickerLights.push({ light, baseIntensity: intensity, speed: 3 + Math.random() * 5 });
    return light;
  };

  const addCeilingLamp = (
    x: number,
    z: number,
    color: number,
    intensity: number,
    dist = 13,
    flicker = false,
    ceilY = WALL_H,
    addPointLight = true
  ) => {
    const socket = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.08, 10), metalMat);
    socket.position.set(x, ceilY - 0.04, z);
    scene.add(socket);

    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), new THREE.MeshBasicMaterial({ color }));
    bulb.position.set(x, ceilY - 0.14, z);
    scene.add(bulb);
    addGlowSprite(x, ceilY - 0.18, z, color, addPointLight ? 2.3 : 1.6, addPointLight ? 0.42 : 0.24);

    if (!addPointLight) return null;
    const light = new THREE.PointLight(color, intensity, dist, 1.55);
    light.position.set(x, ceilY - 0.3, z);
    scene.add(light);
    if (flicker) flickerLights.push({ light, baseIntensity: intensity, speed: 3 + Math.random() * 5 });
    return light;
  };

  const addFramedArt = (x: number, y: number, z: number, w: number, h: number, rotY: number, matTex: THREE.Texture) => {
    const frame = new THREE.Group();
    frame.position.set(x, y, z);
    frame.rotation.y = rotY;
    const border = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, h + 0.1, 0.04), woodDarkMat);
    const canvas = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshStandardMaterial({ map: matTex, roughness: 0.75 })
    );
    canvas.position.z = 0.025;
    frame.add(border, canvas);
    scene.add(frame);
  };

  const addSwingDoor = (
    id: string,
    label: string,
    hingeX: number,
    hingeZ: number,
    width: number,
    axis: 'x' | 'z',
    openAngle: number,
    mat: THREE.Material,
    lockType?: 'aptFront' | 'intercom' | 'yardGate'
  ) => {
    const pivot = new THREE.Group();
    pivot.position.set(hingeX, 0, hingeZ);

    const thickness = 0.09;
    const doorH = 2.25;
    const geo = axis === 'x'
      ? new THREE.BoxGeometry(width, doorH, thickness)
      : new THREE.BoxGeometry(thickness, doorH, width);
    const mesh = new THREE.Mesh(geo, mat);
    if (axis === 'x') mesh.position.set(width / 2, doorH / 2, 0);
    else mesh.position.set(0, doorH / 2, width / 2);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    pivot.add(mesh);

    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 0.16), brassMat);
    if (axis === 'x') handle.position.set(width - 0.18, 1.02, 0);
    else handle.position.set(0, 1.02, width - 0.18);
    pivot.add(handle);

    scene.add(pivot);

    const collider: AABB = axis === 'x'
      ? { minX: hingeX, maxX: hingeX + width, minZ: hingeZ - 0.12, maxZ: hingeZ + 0.12, id }
      : { minX: hingeX - 0.12, maxX: hingeX + 0.12, minZ: hingeZ, maxZ: hingeZ + width, id };
    colliders.push(collider);

    const worldCenter = axis === 'x'
      ? new THREE.Vector3(hingeX + width / 2, 1.15, hingeZ)
      : new THREE.Vector3(hingeX, 1.15, hingeZ + width / 2);

    doors.push({
      id,
      label,
      pivot,
      open: false,
      angle: 0,
      targetAngle: 0,
      openAngle,
      collider,
      colliderActive: true,
      lockType,
      worldCenter,
      interactMesh: mesh,
    });
  };

  // =========================================================
  // 1. MOSCOW 2-ROOM APARTMENT (x: -7..+7, z: -13..0)
  // =========================================================
  const aptFloor = new THREE.Mesh(new THREE.PlaneGeometry(14, 13), parquetMat);
  aptFloor.rotation.x = -Math.PI / 2;
  aptFloor.position.set(0, 0, -6.5);
  aptFloor.receiveShadow = true;
  scene.add(aptFloor);

  const kitFloor = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 7), kitchenFloorMat);
  kitFloor.rotation.x = -Math.PI / 2;
  kitFloor.position.set(-4.25, 0.012, -3.5);
  kitFloor.receiveShadow = true;
  scene.add(kitFloor);

  const aptCeil = new THREE.Mesh(new THREE.PlaneGeometry(14.2, 13.2), ceilingMat);
  aptCeil.rotation.x = Math.PI / 2;
  aptCeil.position.set(0, WALL_H, -6.5);
  scene.add(aptCeil);

  // Outer apartment walls + baseboards
  addBoxWall(-7, -6.5, WT, 13.2, wallPaperMat);
  addBoxWall(7, -6.5, WT, 13.2, wallPaperMat);
  // North apartment wall with REAL open window cutouts (Bedroom: x -5.4..-3.4, Living: x 2.25..4.35, y 0.94..2.38)
  addBoxWall(-6.25, -13, 1.7, WT, wallPaperMat);                  // West pillar
  addBoxWall(-4.4, -13, 2.0, WT, wallPaperMat, 0.94, 0);          // Below bedroom window
  addBoxWall(-4.4, -13, 2.0, WT, wallPaperMat, WALL_H - 2.38, 2.38); // Above bedroom window
  addBoxWall(-0.575, -13, 5.65, WT, wallPaperMat);                // Center wall between windows
  addBoxWall(3.3, -13, 2.1, WT, wallPaperMat, 0.94, 0);           // Below living window
  addBoxWall(3.3, -13, 2.1, WT, wallPaperMat, WALL_H - 2.38, 2.38); // Above living window
  addBoxWall(5.725, -13, 2.75, WT, wallPaperMat);                 // East pillar
  addBaseboard(-6.85, -6.5, 0.06, 12.9);
  addBaseboard(6.85, -6.5, 0.06, 12.9);
  addBaseboard(0, -12.85, 13.9, 0.06);

  // Real evening Moscow street vista visible straight through BOTH north apartment windows (z < -13)
  const rearLampMat = new THREE.MeshBasicMaterial({ color: 0xffc66e });
  for (const [rx, rz] of [[-7.2, -20.5], [0.0, -21.5], [7.5, -20.5]] as const) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 5.6, 6), metalMat);
    pole.position.set(rx, 2.8, rz);
    scene.add(pole);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), rearLampMat);
    bulb.position.set(rx, 5.55, rz);
    scene.add(bulb);
    addGlowSprite(rx, 5.55, rz, 0xffaa44, 5.8, 0.62);
  }
  const rearSilhouetteMat = new THREE.MeshStandardMaterial({ color: 0x161a24, roughness: 0.94 });
  const rearLitWinWarm = new THREE.MeshBasicMaterial({ color: 0xffd089 });
  const rearLitWinCool = new THREE.MeshBasicMaterial({ color: 0x9ec4ff });
  for (const [bx, bz, bw, bh] of [[-18, -36, 14, 19], [18, -35, 15, 22]] as const) {
    const block = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 8), rearSilhouetteMat);
    block.position.set(bx, bh / 2, bz);
    scene.add(block);
    // Warm/cool apartment windows scattered across the opposite Moscow facades
    for (let fy = 2.6; fy < bh - 2.2; fy += 3.0) {
      for (let wx = -bw / 2 + 2.0; wx <= bw / 2 - 2.0; wx += 3.1) {
        const hash = Math.abs(Math.sin(bx * 0.7 + wx * 1.9 + fy * 3.1));
        if (hash < 0.42) continue;
        const win = new THREE.Mesh(
          new THREE.PlaneGeometry(1.15, 1.4),
          hash > 0.78 ? rearLitWinCool : rearLitWinWarm
        );
        win.position.set(bx + wx, fy, bz + 4.05);
        scene.add(win);
      }
    }
  }
  // Autumn birch silhouettes right outside the windows
  const rearLeafMat = new THREE.MeshStandardMaterial({ color: 0x4f3618, roughness: 0.95 });
  for (const [tx, tz] of [[-8.6, -16.8], [0.2, -17.6], [8.8, -16.5]] as const) {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 4.8, 7), new THREE.MeshStandardMaterial({ color: 0x8e8a80, roughness: 0.95 }));
    trunk.position.set(tx, 2.4, tz);
    scene.add(trunk);
    const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(1.9, 1), rearLeafMat);
    crown.scale.set(1.15, 0.95, 1.0);
    crown.position.set(tx, 5.2, tz);
    scene.add(crown);
  }

  // South wall dividing Apartment & Stairwell (door gap x: 0.2..1.6)
  addBoxWall(-3.4, 0, 7.2, WT, wallPaperMat);
  addBoxWall(4.3, 0, 5.4, WT, wallPaperMat);
  addBoxWall(0.9, 0, 1.4, WT, wallPaperMat, WALL_H - 2.25, 2.25);

  // Divider Bedroom/Kitchen ↔ Living/Hall (x = -1.5)
  addBoxWall(-1.5, -11.75, WT, 2.5, wallPaperMat);
  addBoxWall(-1.5, -9.8, WT, 1.4, wallPaperMat, WALL_H - 2.25, 2.25);
  addBoxWall(-1.5, -6.65, WT, 4.9, wallPaperMat);
  addBoxWall(-1.5, -3.5, WT, 1.4, wallPaperMat, WALL_H - 2.25, 2.25);
  addBoxWall(-1.5, -1.4, WT, 2.8, wallPaperMat);

  // Divider Bedroom ↔ Kitchen (z = -7, x: -7..-1.5) WITH stealth loop doorway x: -4.95..-3.55!
  addBoxWall(-5.975, -7, 2.05, WT, wallPaperMat);
  addBoxWall(-4.25, -7, 1.4, WT, wallPaperMat, WALL_H - 2.25, 2.25);
  addBoxWall(-2.525, -7, 2.05, WT, wallPaperMat);
  addBaseboard(-5.975, -7.15, 2.0, 0.06);
  addBaseboard(-2.525, -7.15, 2.0, 0.06);

  // Divider Living ↔ Hallway (z = -7, gap x: 1.5..2.9)
  addBoxWall(0, -7, 3.0, WT, wallPaperMat);
  addBoxWall(2.2, -7, 1.4, WT, wallPaperMat, WALL_H - 2.25, 2.25);
  addBoxWall(4.95, -7, 4.1, WT, wallPaperMat);

  // Door Frame Trims («наличники») & Swing Doors
  addDoorTrim(-1.5, -9.8, 1.4, 'z');
  addDoorTrim(-4.25, -7, 1.4, 'x');
  addDoorTrim(2.2, -7, 1.4, 'x');
  addDoorTrim(-1.5, -3.5, 1.4, 'z');
  addDoorTrim(0.9, 0, 1.4, 'x');

  addSwingDoor('door_bedroom', 'Дверь спальни', -1.5, -10.5, 1.4, 'z', -Math.PI * 0.56, woodDarkMat);
  addSwingDoor('door_bed_kitchen', 'Дверь на кухню (из спальни)', -4.95, -7, 1.4, 'x', -Math.PI * 0.56, woodDarkMat);
  addSwingDoor('door_living', 'Дверь гостиной', 1.5, -7, 1.4, 'x', Math.PI * 0.56, woodDarkMat);
  addSwingDoor('door_kitchen', 'Дверь кухни', -1.5, -4.2, 1.4, 'z', Math.PI * 0.56, woodDarkMat);
  addSwingDoor('door_apt_front', 'Входная дверь кв. 47', 0.2, 0, 1.4, 'x', Math.PI * 0.62, metalDoorMat, 'aptFront');

  // Chandeliers in every room (only 2 real PointLights cover the entire apartment smoothly for mobile 60 FPS!)
  addChandelier(-4.2, -9.9, 0xffc66e, 34, 17, false, 3, true);  // Bedroom+Kitchen warm tungsten pool
  addChandelier(2.9, -9.9, 0xffc368, 38, 18, true, 4, true);    // Living+Hall warm tungsten pool
  addChandelier(-4.2, -3.6, 0xffdfa8, 15, 10, false, 3, false); // Visual fixture + glow sprite
  addCeilingLamp(2.1, -3.5, 0xffbe70, 14, 10, false, WALL_H, false);

  // Evening windows with curtains, sills, radiators & potted plants
  addWindowWithCurtains(-4.4, -12.82, 2.0, 0);
  addPottedPlant(-5.15, 0.94, -12.66, 0.72);
  addWindowWithCurtains(3.3, -12.82, 2.1, 0);
  addPottedPlant(4.0, 0.94, -12.66, 0.75);

  // =========================================================
  // --- BEDROOM (Start Room: x -7..-1.5, z -13..-7) ---
  // =========================================================
  // Floor rug beside bed
  const bedRug = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.5), rugMat);
  bedRug.rotation.x = -Math.PI / 2;
  bedRug.position.set(-4.0, 0.015, -10.3);
  bedRug.receiveShadow = true;
  scene.add(bedRug);

  // Iron 4-post bed with striped Soviet blanket & 2 pillows (Hiding spot #1)
  const blanketMat = new THREE.MeshStandardMaterial({ map: tex.blanket, roughness: 0.92 });
  addDecor(-5.6, 0.34, -11.4, 2.1, 0.22, 1.28, blanketMat, true);
  addDecor(-6.6, 0.56, -11.4, 0.1, 1.12, 1.32, metalMat, false);
  addDecor(-4.6, 0.44, -11.4, 0.1, 0.88, 1.32, metalMat, false);
  const pillowMat = new THREE.MeshStandardMaterial({ color: 0xe6dfd1, roughness: 0.95 });
  addDecor(-6.18, 0.51, -11.66, 0.46, 0.16, 0.48, pillowMat, false);
  addDecor(-6.18, 0.51, -11.14, 0.46, 0.16, 0.48, pillowMat, false);
  // Slippers near bed
  addDecor(-4.95, 0.03, -10.55, 0.11, 0.05, 0.24, new THREE.MeshStandardMaterial({ color: 0x4b5563 }), false);
  addDecor(-4.78, 0.03, -10.58, 0.11, 0.05, 0.24, new THREE.MeshStandardMaterial({ color: 0x4b5563 }), false);

  // Nightstand with drawers, brass pulls, warm table lamp & alarm clock (holds aptKey!)
  addDecor(-5.9, 0.32, -9.8, 0.56, 0.64, 0.5, woodLightMat, true);
  addDecor(-5.61, 0.45, -9.8, 0.03, 0.16, 0.38, woodDarkMat, false);
  addDecor(-5.59, 0.45, -9.8, 0.03, 0.04, 0.08, brassMat, false);
  addDecor(-5.61, 0.22, -9.8, 0.03, 0.16, 0.38, woodDarkMat, false);
  addContactShadow(-5.6, -11.4, 2.8, 1.9, 0.65);
  addContactShadow(-5.9, -9.8, 1.0, 0.95, 0.55);
  // Tiny bedside lamp (emissive glow + soft halo sprite — zero extra PointLight!)
  const nsLampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.18, 8), brassMat);
  nsLampBase.position.set(-6.02, 0.73, -9.66);
  const nsLampShade = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.13, 0.14, 10), new THREE.MeshBasicMaterial({ color: 0xffd68c }));
  nsLampShade.position.set(-6.02, 0.87, -9.66);
  scene.add(nsLampBase, nsLampShade);
  addGlowSprite(-6.02, 0.88, -9.66, 0xffc46b, 1.25, 0.44);

  // Framed real 90s retro posters & autumn painting + Round wall clock!
  addFramedArt(-6.84, 1.75, -11.4, 1.15, 0.82, Math.PI / 2, tex.retroPictures);
  addFramedArt(-6.84, 1.85, -9.45, 0.72, 0.98, Math.PI / 2, tex.posterBike);
  const clockMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.24, 0.04, 24),
    new THREE.MeshStandardMaterial({ map: tex.wallClock, roughness: 0.6 })
  );
  clockMesh.rotation.z = Math.PI / 2;
  clockMesh.position.set(-1.64, 2.05, -11.8);
  scene.add(clockMesh);

  // Wooden Study Desk + Chair + Stacked Books tucked safely in NE bedroom corner (clear of bedroom->kitchen door!)
  addDecor(-2.45, 0.74, -12.35, 1.25, 0.07, 0.64, woodLightMat, true);
  addDecor(-3.0, 0.36, -12.35, 0.08, 0.72, 0.6, woodDarkMat, false);
  addDecor(-1.9, 0.36, -12.35, 0.08, 0.72, 0.6, woodDarkMat, false);
  addDecor(-2.78, 0.83, -12.32, 0.26, 0.1, 0.22, new THREE.MeshStandardMaterial({ color: 0x7c2626 }), false);
  addDecor(-2.76, 0.91, -12.32, 0.22, 0.07, 0.2, new THREE.MeshStandardMaterial({ color: 0x28405c }), false);
  // Real Nokia 3310 retro prop sitting on study desk!
  const nokiaMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.025, 0.16),
    new THREE.MeshStandardMaterial({ map: tex.snackNokia, roughness: 0.45 })
  );
  nokiaMesh.position.set(-2.12, 0.79, -12.22);
  nokiaMesh.rotation.y = 0.35;
  scene.add(nokiaMesh);
  // Desk chair
  addDecor(-2.45, 0.44, -11.72, 0.42, 0.06, 0.4, woodDarkMat, true);
  addDecor(-2.45, 0.72, -11.54, 0.42, 0.52, 0.06, woodDarkMat, false);

  // Corner potted ficus in bedroom
  addPottedPlant(-6.35, 0, -12.38, 1.15);

  addContactShadow(-2.45, -12.35, 1.8, 1.1, 0.55);
  addContactShadow(-6.35, -8.1, 1.5, 2.1, 0.62);
  // Paneled Soviet Wardrobe «Шкаф» with crown molding & brass handles (Hiding spot #2!)
  const wardrobe = addDecor(-6.35, 1.08, -8.1, 0.85, 2.16, 1.5, woodDarkMat, true);
  addDecor(-6.33, 2.2, -8.1, 0.92, 0.1, 1.62, woodTrimMat, false);
  addDecor(-5.91, 1.12, -8.1, 0.02, 1.98, 0.03, woodTrimMat, false); // center door seam
  addDecor(-5.9, 1.12, -8.22, 0.04, 0.16, 0.04, brassMat, false);
  addDecor(-5.9, 1.12, -7.98, 0.04, 0.16, 0.04, brassMat, false);
  hideSpots.push({
    id: 'hide_wardrobe',
    label: 'шкаф',
    mesh: wardrobe,
    hidePos: new THREE.Vector3(-5.7, 1.38, -8.1),
    hideYaw: -Math.PI / 2,
    exitPos: new THREE.Vector3(-5.1, 0, -8.1),
    interactCenter: new THREE.Vector3(-5.85, 1.2, -8.1),
  });

  const bedTrigger = addDecor(-5.5, 0.25, -10.8, 1.6, 0.4, 0.3, new THREE.MeshBasicMaterial({ visible: false }), false);
  hideSpots.push({
    id: 'hide_bed',
    label: 'кровать',
    mesh: bedTrigger,
    hidePos: new THREE.Vector3(-5.5, 0.42, -11.35),
    hideYaw: Math.PI,
    exitPos: new THREE.Vector3(-4.05, 0, -10.55),
    interactCenter: new THREE.Vector3(-5.5, 0.45, -10.8),
  });

  // =========================================================
  // --- LIVING ROOM (x -1.5..+7, z -13..-7) ---
  // =========================================================
  // Large patterned Soviet Floor Rug anchoring the living room!
  const floorRug = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 2.7), rugMat);
  floorRug.rotation.x = -Math.PI / 2;
  floorRug.position.set(2.9, 0.015, -10.1);
  floorRug.receiveShadow = true;
  scene.add(floorRug);

  // Iconic Soviet Wall Carpet («Ковёр на стене») over Sofa
  const wallRug = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.0), rugMat);
  wallRug.position.set(6.85, 1.65, -10.1);
  wallRug.rotation.y = -Math.PI / 2;
  scene.add(wallRug);

  // Tufted Burgundy Sofa with armrests, cushions & folded blanket
  addDecor(6.1, 0.32, -10.1, 1.05, 0.64, 2.4, sofaMat, true);
  addDecor(6.55, 0.72, -10.1, 0.24, 0.56, 2.4, sofaMat, false);
  addDecor(6.05, 0.56, -11.24, 1.05, 0.36, 0.16, sofaMat, false);
  addDecor(6.05, 0.56, -8.96, 1.05, 0.36, 0.16, sofaMat, false);
  addDecor(6.25, 0.62, -10.75, 0.34, 0.28, 0.34, cushionMat, false);
  addDecor(6.25, 0.62, -9.45, 0.34, 0.28, 0.34, cushionMat, false);
  addDecor(5.95, 0.65, -10.05, 0.58, 0.06, 0.72, blanketMat, false);

  // Matching Armchair («Кресло») angled near north wall
  addDecor(4.95, 0.32, -11.95, 0.85, 0.58, 0.82, sofaMat, true);
  addDecor(4.95, 0.7, -12.3, 0.85, 0.56, 0.2, sofaMat, false);
  addDecor(4.95, 0.54, -11.95, 0.65, 0.1, 0.62, cushionMat, false);

  // Legged Coffee Table tucked cleanly near sofa (leaves WIDE aisle at x = 2.8..3.8 for Andrey!)
  addDecor(4.65, 0.5, -10.1, 0.76, 0.06, 1.28, woodLightMat, true);
  for (const [lx, lz] of [[4.34, -10.65], [4.96, -10.65], [4.34, -9.55], [4.96, -9.55]] as const) {
    addDecor(lx, 0.24, lz, 0.07, 0.48, 0.07, woodDarkMat, false);
  }
  // Vase + mug + magazine on coffee table
  const vase = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.22, 10), new THREE.MeshStandardMaterial({ color: 0x3b82a6, roughness: 0.2, metalness: 0.3 }));
  vase.position.set(4.65, 0.64, -10.35);
  scene.add(vase);
  addDecor(4.52, 0.55, -9.78, 0.22, 0.02, 0.3, new THREE.MeshStandardMaterial({ color: 0xd9c39e }), false);

  // Ground living room sofa, armchair, coffee table & floor lamp
  addContactShadow(6.1, -10.1, 1.8, 3.0, 0.64);
  addContactShadow(4.95, -11.95, 1.4, 1.4, 0.55);
  addContactShadow(4.65, -10.1, 1.3, 1.8, 0.52);
  addContactShadow(0.55, -12.48, 3.6, 1.2, 0.64);
  addContactShadow(0.55, -8.05, 1.6, 1.1, 0.58);
  // Standing Floor Lamp («Торшер») beside sofa (emissive warm shade + glow halo sprite!)
  const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.06, 10), brassMat);
  lampBase.position.set(6.2, 0.03, -8.35);
  const lampPole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 1.56, 6), brassMat);
  lampPole.position.set(6.2, 0.8, -8.35);
  const lampShade = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.28, 0.32, 12), new THREE.MeshBasicMaterial({ color: 0xffc970 }));
  lampShade.position.set(6.2, 1.56, -8.35);
  scene.add(lampBase, lampPole, lampShade);
  addGlowSprite(6.2, 1.56, -8.35, 0xffb85c, 2.0, 0.42);

  // Multi-section Soviet Wall Cabinet («Стенка») filled with colorful books & crystal!
  addDecor(0.55, 0.44, -12.48, 3.0, 0.88, 0.58, woodDarkMat, true);
  addDecor(0.55, 1.55, -12.56, 3.0, 1.38, 0.42, woodDarkMat, true);
  addDecor(0.55, 2.28, -12.54, 3.08, 0.08, 0.48, woodTrimMat, false);
  const booksMat = new THREE.MeshStandardMaterial({ map: tex.booksRow, roughness: 0.88 });
  addDecor(-0.22, 1.25, -12.33, 1.15, 0.42, 0.06, booksMat, false);
  addDecor(-0.22, 1.78, -12.33, 1.15, 0.42, 0.06, booksMat, false);
  addDecor(1.32, 1.78, -12.33, 1.15, 0.42, 0.06, booksMat, false);
  // Decorative crystal decanter & goblet on middle shelf
  const crystal = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.26, 8), chromeMat);
  crystal.position.set(1.18, 1.22, -12.38);
  scene.add(crystal);

  // Framed authentic 90s poster on west living room wall
  addFramedArt(-1.35, 1.75, -11.6, 0.9, 1.15, Math.PI / 2, tex.posterDisco);
  addPottedPlant(6.2, 0, -12.25, 1.25);

  // Old Soviet CRT TV on wooden cabinet (interactive distraction lure!)
  addDecor(0.55, 0.36, -8.05, 1.05, 0.72, 0.58, woodDarkMat, true);
  addDecor(0.55, 0.98, -8.05, 0.76, 0.56, 0.5, new THREE.MeshStandardMaterial({ color: 0x3b3835, roughness: 0.7 }), false);
  // Classic V-shaped rabbit-ear TV antennas
  for (const s of [-1, 1] as const) {
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.01, 0.52, 6), chromeMat);
    ant.position.set(0.55 + s * 0.14, 1.46, -8.05);
    ant.rotation.z = s * -0.45;
    scene.add(ant);
  }
  const tvScreenMat = new THREE.MeshStandardMaterial({
    color: 0x161b22,
    map: tex.tvStatic,
    emissive: 0x7cb8ff,
    emissiveMap: tex.tvStatic,
    emissiveIntensity: 0,
    roughness: 0.22,
  });
  const tvMesh = addDecor(0.55, 1.0, -8.32, 0.54, 0.42, 0.04, tvScreenMat, false);
  const tvLight = new THREE.PointLight(0x8dc2ff, 0, 8, 1.8);
  tvLight.position.set(0.55, 1.05, -8.8);
  scene.add(tvLight);

  // =========================================================
  // --- KITCHEN (x -7..-1.5, z -7..0) ---
  // =========================================================
  // Tall Soviet «Минск» Fridge with chrome handles & colorful magnets
  addContactShadow(-6.25, -1.0, 1.5, 1.5, 0.62);
  addContactShadow(-6.35, -4.4, 1.4, 3.6, 0.6);
  addContactShadow(-3.8, -2.05, 1.9, 1.5, 0.52);
  addDecor(-6.25, 0.92, -1.0, 0.85, 1.84, 0.82, whiteEnamelMat, true);
  addDecor(-5.81, 1.38, -0.78, 0.04, 0.24, 0.04, chromeMat, false);
  addDecor(-5.81, 0.78, -0.78, 0.04, 0.3, 0.04, chromeMat, false);
  addDecor(-5.81, 1.24, -1.0, 0.02, 0.02, 0.78, metalMat, false); // freezer seam
  addDecor(-5.81, 1.54, -1.1, 0.02, 0.09, 0.09, new THREE.MeshStandardMaterial({ color: 0xef4444 }), false);
  addDecor(-5.81, 1.44, -0.96, 0.02, 0.07, 0.11, new THREE.MeshStandardMaterial({ color: 0xfacc15 }), false);

  // Lower Kitchen Counter + 4-Burner Gas Stove + Boiling Pot + Sink & Faucet
  addDecor(-6.35, 0.44, -4.4, 0.82, 0.88, 3.0, whiteEnamelMat, true);
  addDecor(-6.35, 0.9, -4.1, 0.68, 0.04, 0.68, new THREE.MeshStandardMaterial({ color: 0x202428, roughness: 0.4, metalness: 0.65 }), false);
  for (const [bx, bz] of [[-6.2, -3.95], [-6.5, -3.95], [-6.2, -4.25], [-6.5, -4.25]] as const) {
    const burner = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.03, 10), metalMat);
    burner.position.set(bx, 0.93, bz);
    scene.add(burner);
  }
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.13, 0.18, 12), chromeMat);
  pot.position.set(-6.22, 1.03, -3.95);
  scene.add(pot);
  // Sink & curved faucet
  addDecor(-6.35, 0.89, -5.25, 0.56, 0.04, 0.62, metalMat, false);
  addDecor(-6.62, 1.05, -5.25, 0.04, 0.3, 0.04, chromeMat, false);
  addDecor(-6.52, 1.18, -5.25, 0.22, 0.04, 0.04, chromeMat, false);

  // Upper wall cabinets with knobs
  addDecor(-6.58, 2.02, -4.4, 0.44, 0.82, 2.8, woodLightMat, false);
  for (const uz of [-5.25, -4.4, -3.55]) {
    addDecor(-6.35, 1.72, uz, 0.03, 0.08, 0.04, brassMat, false);
  }

  // Kitchen Table with Red-Checkered Oilcloth («клеёнка»), Teapot, Mugs, Breadbox & Stools
  const oilclothMat = new THREE.MeshStandardMaterial({ map: tex.oilcloth, roughness: 0.48 });
  addDecor(-3.8, 0.78, -2.05, 1.32, 0.06, 0.98, oilclothMat, true);
  addDecor(-3.8, 0.72, -2.05, 1.36, 0.09, 1.02, oilclothMat, false); // cloth overhang
  for (const [lx, lz] of [[-4.36, -2.44], [-3.24, -2.44], [-4.36, -1.66], [-3.24, -1.66]] as const) {
    addDecor(lx, 0.37, lz, 0.07, 0.74, 0.07, woodDarkMat, false);
  }
  const teapot = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), new THREE.MeshStandardMaterial({ color: 0x2a69a1, roughness: 0.28, metalness: 0.45 }));
  teapot.scale.set(1, 0.85, 1);
  teapot.position.set(-4.16, 0.91, -1.85);
  scene.add(teapot);
  for (const [mx, mz] of [[-3.45, -1.78], [-3.35, -2.28]] as const) {
    const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.1, 8), whiteEnamelMat);
    mug.position.set(mx, 0.86, mz);
    scene.add(mug);
  }
  addDecor(-4.05, 0.87, -2.35, 0.34, 0.16, 0.22, woodLightMat, false); // Breadbox
  // Real 2000s Russian snacks on kitchen table (Rollton, Kirieshki, Mayonez)!
  const rolltonBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.04, 0.14),
    new THREE.MeshStandardMaterial({ map: tex.snackRollton, roughness: 0.72 })
  );
  rolltonBox.position.set(-4.18, 0.83, -2.14);
  rolltonBox.rotation.y = 0.25;
  scene.add(rolltonBox);
  const kirieshkiBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.03, 0.16),
    new THREE.MeshStandardMaterial({ map: tex.snackKirieshki, roughness: 0.68 })
  );
  kirieshkiBox.position.set(-3.46, 0.82, -2.34);
  kirieshkiBox.rotation.y = -0.4;
  scene.add(kirieshkiBox);
  const mayoPack = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 0.18, 0.05),
    new THREE.MeshStandardMaterial({ map: tex.snackMayonez, roughness: 0.45 })
  );
  mayoPack.position.set(-3.75, 0.9, -2.4);
  scene.add(mayoPack);

  // Stools (4-legged Soviet wooden stools)
  for (const [sx, sz] of [[-3.15, -1.25], [-4.55, -2.85], [-2.9, -2.3]] as const) {
    addDecor(sx, 0.46, sz, 0.36, 0.05, 0.36, woodDarkMat, false);
    addDecor(sx, 0.22, sz, 0.28, 0.44, 0.28, woodLightMat, false);
  }

  // Kitchen wall art (shifted beside new door)
  addFramedArt(-2.55, 1.85, -6.82, 0.78, 0.56, 0, tex.painting);

  // =========================================================
  // --- HALLWAY (x -1.5..+7, z -7..0) ---
  // =========================================================
  // Retro runner rug in hallway
  const hallRunner = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 4.2), runnerRugMat);
  hallRunner.rotation.x = -Math.PI / 2;
  hallRunner.position.set(2.2, 0.015, -4.2);
  hallRunner.receiveShadow = true;
  scene.add(hallRunner);
  // Doormat inside apartment front door
  addDecor(0.9, 0.015, -0.58, 1.15, 0.025, 0.7, new THREE.MeshStandardMaterial({ color: 0x3b352d, roughness: 1 }), false);

  // Shoe rack + coat rack with hanging jacket & mirror
  addDecor(5.85, 0.38, -2.2, 0.62, 0.76, 1.65, woodDarkMat, true);
  // Hanging shoes on shelf
  addDecor(5.78, 0.8, -2.55, 0.14, 0.1, 0.26, new THREE.MeshStandardMaterial({ color: 0x18181b }), false);
  addDecor(5.78, 0.8, -1.85, 0.16, 0.14, 0.28, new THREE.MeshStandardMaterial({ color: 0x451a03 }), false);
  // Tall mirror with reflective surface
  addDecor(6.8, 1.55, -2.2, 0.08, 1.25, 0.82, woodTrimMat, false);
  addDecor(6.74, 1.55, -2.2, 0.02, 1.12, 0.68, chromeMat, false);
  // Wall coat rack + hanging jacket
  addDecor(6.8, 1.85, -4.6, 0.08, 0.12, 1.4, woodDarkMat, false);
  addDecor(6.62, 1.38, -4.4, 0.18, 0.82, 0.44, new THREE.MeshStandardMaterial({ color: 0x24332a, roughness: 0.92 }), false);
  addDecor(6.62, 1.44, -4.95, 0.16, 0.72, 0.36, new THREE.MeshStandardMaterial({ color: 0x3e2723, roughness: 0.92 }), false);

  // Cardboard boxes near hallway wall
  const cardboardMat = new THREE.MeshStandardMaterial({ color: 0x9c7b53, roughness: 0.95 });
  addDecor(5.9, 0.26, -5.8, 0.56, 0.52, 0.56, cardboardMat, true);
  addDecor(5.95, 0.68, -5.75, 0.44, 0.34, 0.42, cardboardMat, false);

  // Apartment intercom handset («трубка домофона») beside front door
  addDecor(-0.22, 1.42, -0.18, 0.12, 0.26, 0.08, whiteEnamelMat, false);

  // Electrical breaker panel & apartment number plate «47» (visible from stairwell!)
  addDecor(5.5, 1.45, -0.22, 0.68, 0.78, 0.24, metalMat, false);
  const aptNumMat = new THREE.MeshStandardMaterial({ map: tex.aptNumber, roughness: 0.4 });
  addDecor(0.9, 1.82, 0.16, 0.32, 0.2, 0.02, aptNumMat, false);

  // =========================================================
  // 2. TYPICAL MOSCOW STAIRWELL / ПОДЪЕЗД (x: -5.5..+5.5, z: 0..+9.5)
  // =========================================================
  const stairFloor = new THREE.Mesh(new THREE.PlaneGeometry(11.2, 9.8), stairwellFloorMat);
  stairFloor.rotation.x = -Math.PI / 2;
  stairFloor.position.set(0, 0, 4.75);
  stairFloor.receiveShadow = true;
  scene.add(stairFloor);

  // Open ceiling edges around the central 17-story stairwell shaft so you see floors towering UP & DOWN!
  const stairCeilLeft = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 9.8), ceilingMat);
  stairCeilLeft.rotation.x = Math.PI / 2;
  stairCeilLeft.position.set(-3.9, 3.25, 4.75);
  scene.add(stairCeilLeft);
  const stairCeilRight = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 9.8), ceilingMat);
  stairCeilRight.rotation.x = Math.PI / 2;
  stairCeilRight.position.set(3.9, 3.25, 4.75);
  scene.add(stairCeilRight);
  const stairCeilSouth = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 3.0), ceilingMat);
  stairCeilSouth.rotation.x = Math.PI / 2;
  stairCeilSouth.position.set(0, 3.25, 8.1);
  scene.add(stairCeilSouth);

  // West stairwell wall (x = -5.5) with doorway to Neighbor Apt кв. 46 (z: 4.4..5.8)
  addBoxWall(-5.5, 2.2, WT, 4.4, stairwellWallMat, 3.25);
  addBoxWall(-5.5, 5.1, WT, 1.4, stairwellWallMat, 1.0, 2.25);
  addBoxWall(-5.5, 7.65, WT, 3.7, stairwellWallMat, 3.25);
  addDoorTrim(-5.5, 5.1, 1.4, 'z');
  addSwingDoor('door_apt46', 'Квартира 46 (Тётя Галя)', -5.5, 4.4, 1.4, 'z', -Math.PI * 0.56, woodDarkMat);
  addDecor(-5.32, 1.9, 5.1, 0.02, 0.2, 0.32, new THREE.MeshStandardMaterial({ map: tex.aptNumber46, roughness: 0.4 }), false);

  // East stairwell wall (x = +5.5) with doorway to Neighbor Apt кв. 48 (z: 4.4..5.8)
  addBoxWall(5.5, 2.2, WT, 4.4, stairwellWallMat, 3.25);
  addBoxWall(5.5, 5.1, WT, 1.4, stairwellWallMat, 1.0, 2.25);
  addBoxWall(5.5, 7.65, WT, 3.7, stairwellWallMat, 3.25);
  addDoorTrim(5.5, 5.1, 1.4, 'z');
  addSwingDoor('door_apt48', 'Квартира 48 (Саша)', 5.5, 4.4, 1.4, 'z', Math.PI * 0.56, woodDarkMat);
  addDecor(5.32, 1.9, 5.1, 0.02, 0.2, 0.32, new THREE.MeshStandardMaterial({ map: tex.aptNumber48, roughness: 0.4 }), false);

  // Side walls framing the south exit/window opening (gap x: -1.6..+1.6)
  addBoxWall(-3.55, 9.5, 3.9, WT, stairwellWallMat, 3.25);
  addBoxWall(3.55, 9.5, 3.9, WT, stairwellWallMat, 3.25);
  addBoxWall(0, 9.5, 3.2, WT, stairwellWallMat, 0.85, 2.4);

  // FLOOR-1 ONLY: Real VIZIT intercom metal exit door leading straight out onto the courtyard & street!
  const floor1ExitGroup = new THREE.Group();
  scene.add(floor1ExitGroup);
  const f1DoorLintel = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.25, WT), stairwellWallMat);
  f1DoorLintel.position.set(0, 2.28, 9.5);
  const f1JambL = new THREE.Mesh(new THREE.BoxGeometry(0.8, 2.4, WT), stairwellWallMat);
  f1JambL.position.set(-1.2, 1.2, 9.5);
  const f1JambR = new THREE.Mesh(new THREE.BoxGeometry(0.8, 2.4, WT), stairwellWallMat);
  f1JambR.position.set(1.2, 1.2, 9.5);
  const vizitMat = new THREE.MeshStandardMaterial({ map: tex.vizitPanel, emissive: 0x551616, emissiveIntensity: 0.72, roughness: 0.35 });
  const vizitMesh = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.34, 0.06), vizitMat);
  vizitMesh.position.set(1.25, 1.38, 9.36);
  const boardMat = new THREE.MeshStandardMaterial({ map: tex.bulletinBoard, roughness: 0.92 });
  const boardMesh = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.98, 0.05), boardMat);
  boardMesh.position.set(-2.9, 1.52, 9.34);
  floor1ExitGroup.add(f1DoorLintel, f1JambL, f1JambR, vizitMesh, boardMesh);

  addDoorTrim(0, 9.5, 1.6, 'x');
  addSwingDoor('door_intercom', 'Дверь подъезда (Домофон)', -0.8, 9.5, 1.6, 'x', -Math.PI * 0.62, metalDoorMat, 'intercom');

  // FLOORS 2–17: Big panoramic stairwell window overlooking courtyard, street & glowing Metro far below!
  const floorWindowGroup = new THREE.Group();
  scene.add(floorWindowGroup);
  const sillMat = new THREE.MeshStandardMaterial({ color: 0xb9b4aa, roughness: 0.6 });
  const fWinWall = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.95, WT), stairwellWallMat);
  fWinWall.position.set(0, 0.475, 9.5);
  const fWinSill = new THREE.Mesh(new THREE.BoxGeometry(3.25, 0.08, 0.34), sillMat);
  fWinSill.position.set(0, 0.97, 9.48);
  const fWinGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(3.12, 1.42),
    new THREE.MeshPhysicalMaterial({ color: 0xc2dfff, transparent: true, opacity: 0.14, roughness: 0.08, depthWrite: false, side: THREE.DoubleSide })
  );
  fWinGlass.position.set(0, 1.7, 9.5);
  const fWinMulV = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.44, 0.08), whiteEnamelMat);
  fWinMulV.position.set(0, 1.7, 9.5);
  const fWinMulL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.44, 0.08), whiteEnamelMat);
  fWinMulL.position.set(-1.56, 1.7, 9.5);
  const fWinMulR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.44, 0.08), whiteEnamelMat);
  fWinMulR.position.set(1.56, 1.7, 9.5);
  floorWindowGroup.add(fWinWall, fWinSill, fWinGlass, fWinMulV, fWinMulL, fWinMulR);

  // Solid safety collider across south window on floors 2..17 (disabled on Floor 1!)
  const floor1OnlyWallCollider: AABB = { minX: -1.6, maxX: 1.6, minZ: 9.28, maxZ: 9.72 };
  colliders.push(floor1OnlyWallCollider);

  // Blockers preventing walking into Floor-12 apartments while standing on floors 1..11 or 13..17
  const aptWingBlockColliders: AABB[] = [
    { minX: -0.9, maxX: 1.7, minZ: -0.25, maxZ: 0.25 }, // north кв. 47
    { minX: -5.8, maxX: -5.2, minZ: 4.3, maxZ: 5.9 },   // west кв. 46
    { minX: 5.2, maxX: 5.8, minZ: 4.3, maxZ: 5.9 },     // east кв. 48
  ];
  colliders.push(...aptWingBlockColliders);

  // INTERACTIVE ELEVATOR («Лифт» — animated sliding steel doors + red LED floor readout 01..17!)
  const elevFrameMat = new THREE.MeshStandardMaterial({ color: 0x3b414c, roughness: 0.42, metalness: 0.72 });
  const elevDoorMat = new THREE.MeshStandardMaterial({ color: 0x767f8e, roughness: 0.36, metalness: 0.78 });
  addDecor(-5.3, 2.34, 2.1, 0.2, 0.22, 1.72, elevFrameMat, false);
  addDecor(-5.3, 1.15, 1.32, 0.2, 2.3, 0.14, elevFrameMat, false);
  addDecor(-5.3, 1.15, 2.88, 0.2, 2.3, 0.14, elevFrameMat, false);
  const elevBack = new THREE.Mesh(
    new THREE.PlaneGeometry(1.5, 2.25),
    new THREE.MeshStandardMaterial({ color: 0x161922, roughness: 0.85, emissive: 0x262d3c, emissiveIntensity: 0.35 })
  );
  elevBack.rotation.y = Math.PI / 2;
  elevBack.position.set(-5.36, 1.12, 2.1);
  scene.add(elevBack);

  const elevDoorL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.2, 0.72), elevDoorMat);
  elevDoorL.position.set(-5.24, 1.1, 1.73);
  scene.add(elevDoorL);
  const elevDoorR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.2, 0.72), elevDoorMat);
  elevDoorR.position.set(-5.24, 1.1, 2.47);
  scene.add(elevDoorR);

  // Dynamic glowing red LED floor display (01..17)
  const elevDisplayCanvas = document.createElement('canvas');
  elevDisplayCanvas.width = 128;
  elevDisplayCanvas.height = 64;
  const elevDisplayCtx = elevDisplayCanvas.getContext('2d')!;
  const elevDisplayTex = new THREE.CanvasTexture(elevDisplayCanvas);
  elevDisplayTex.colorSpace = THREE.SRGBColorSpace;
  const elevLedScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.46, 0.23),
    new THREE.MeshBasicMaterial({ map: elevDisplayTex })
  );
  elevLedScreen.rotation.y = Math.PI / 2;
  elevLedScreen.position.set(-5.17, 2.49, 2.1);
  scene.add(elevLedScreen);

  // Glowing elevator call button panel
  addDecor(-5.26, 1.28, 3.15, 0.08, 0.34, 0.14, elevFrameMat, false);
  const elevBtnGlow = new THREE.Mesh(
    new THREE.CylinderGeometry(0.032, 0.032, 0.04, 12),
    new THREE.MeshBasicMaterial({ color: 0xffb347 })
  );
  elevBtnGlow.rotation.z = Math.PI / 2;
  elevBtnGlow.position.set(-5.2, 1.32, 3.15);
  scene.add(elevBtnGlow);

  // Dynamic floor number plaque mounted prominently on stairwell east/north wall («ЭТАЖ 12»)
  const floorPlaqueCanvas = document.createElement('canvas');
  floorPlaqueCanvas.width = 256;
  floorPlaqueCanvas.height = 128;
  const floorPlaqueCtx = floorPlaqueCanvas.getContext('2d')!;
  const floorPlaqueTex = new THREE.CanvasTexture(floorPlaqueCanvas);
  floorPlaqueTex.colorSpace = THREE.SRGBColorSpace;
  const floorPlaqueMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1.15, 0.56),
    new THREE.MeshBasicMaterial({ map: floorPlaqueTex })
  );
  floorPlaqueMesh.position.set(-2.55, 2.55, 0.16);
  scene.add(floorPlaqueMesh);

  // Numbered Soviet teal Mailboxes («Почтовые ящики» south of кв. 46 door)
  const mailboxMat = new THREE.MeshStandardMaterial({ map: tex.mailboxes, roughness: 0.55, metalness: 0.35 });
  addDecor(-5.26, 1.35, 7.55, 0.22, 1.15, 1.55, mailboxMat, false);

  // Trash chute pipe with hinged hatch & utility cabinet (east stairwell walls)
  addDecor(5.18, 1.6, 2.1, 0.4, 3.2, 0.58, metalMat, true);
  addDecor(4.92, 1.05, 2.1, 0.14, 0.42, 0.36, chromeMat, false);
  addDecor(4.85, 0.9, 7.7, 0.72, 1.8, 0.95, new THREE.MeshStandardMaterial({ color: 0x4d6058, roughness: 0.75 }), true);

  // TOWERING 17-STORY STAIRWELL ATRIUM SHAFT (visible concrete slabs, stair flights & railings soaring UP & DOWN!)
  const concreteMat = new THREE.MeshStandardMaterial({
    map: tex.concrete,
    normalMap: tex.concreteNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.94,
  });
  const shaftRailMat = new THREE.MeshStandardMaterial({ color: 0x2a313c, roughness: 0.55, metalness: 0.7 });
  const shaftStripMat = new THREE.MeshBasicMaterial({ color: 0xdff5ea });

  // Vertical concrete corner columns framing the 17-floor shaft
  for (const [cx, cz] of [[-2.15, 1.6], [2.15, 1.6], [-2.15, 6.4], [2.15, 6.4]] as const) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.18, 60, 0.18), concreteMat);
    col.position.set(cx, 12, cz);
    scene.add(col);
  }
  // Stacked multi-floor balconies & flights rising 8 floors above and 4 floors below (infinite-feeling 17-story depth!)
  for (let df = -4; df <= 8; df++) {
    const fy = df * FLOOR_HEIGHT;
    if (df !== 0) {
      // North balcony slab + safety railing
      const slabN = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.18, 1.4), concreteMat);
      slabN.position.set(0, fy, 1.15);
      scene.add(slabN);
      const railN = new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.07, 0.07), shaftRailMat);
      railN.position.set(0, fy + 0.96, 1.82);
      scene.add(railN);
      const midN = new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.04, 0.04), shaftRailMat);
      midN.position.set(0, fy + 0.52, 1.82);
      scene.add(midN);

      // South balcony slab
      const slabS = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.18, 1.4), concreteMat);
      slabS.position.set(0, fy, 6.85);
      scene.add(slabS);
      const railS = new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.07, 0.07), shaftRailMat);
      railS.position.set(0, fy + 0.96, 6.18);
      scene.add(railS);

      // Glowing stairwell ceiling tube on every floor above/below!
      const strip = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.06, 0.16), shaftStripMat);
      strip.position.set(0, fy + 3.05, 4.0);
      scene.add(strip);
    }

    // Diagonal concrete stair flight connecting floor df -> df + 1 along west/east sides of shaft
    const flight = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.16, 4.2), concreteMat);
    flight.position.set(df % 2 === 0 ? -1.45 : 1.45, fy + FLOOR_HEIGHT * 0.5, 4.0);
    flight.rotation.x = df % 2 === 0 ? -0.66 : 0.66;
    scene.add(flight);
    const hRail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 4.3), woodDarkMat);
    hRail.position.set(df % 2 === 0 ? -0.84 : 0.84, fy + FLOOR_HEIGHT * 0.5 + 0.88, 4.0);
    hRail.rotation.x = df % 2 === 0 ? -0.66 : 0.66;
    scene.add(hRail);
  }

  // Ground-level walkable stair flight markers (UP +1 floor / DOWN -1 floor) on north-west landing!
  for (let i = 0; i < 6; i++) {
    addDecor(-2.65, 0.12 + i * 0.18, 0.9 + i * 0.32, 1.4, 0.22 + i * 0.18, 0.32, concreteMat, true);
  }
  // Stair arrows/plaques
  const stairUpPos = new THREE.Vector3(-2.65, 1.15, 2.55);
  const stairDownPos = new THREE.Vector3(2.8, 1.15, 2.35);
  const downSign = new THREE.Mesh(
    new THREE.BoxGeometry(1.2, 0.34, 0.06),
    new THREE.MeshBasicMaterial({ color: 0x165b33 })
  );
  downSign.position.set(2.8, 2.1, 0.2);
  scene.add(downSign);
  for (let i = 0; i < 5; i++) {
    addDecor(2.8, 0.1 + (4 - i) * 0.14, 1.0 + i * 0.32, 1.4, 0.18, 0.32, concreteMat, false);
  }

  // Crisp bright stairwell fluorescent PointLights
  addCeilingLamp(0, 2.8, 0xd8f3e5, 34, 24, true, 3.25, true);
  addCeilingLamp(0, 7.2, 0xe2f5eb, 24, 18, false, 3.25, false);

  const elevInteractPos = new THREE.Vector3(-4.85, 1.35, 2.1);

  // =========================================================
  // 2.5 NEIGHBOR APT КВ. 46 — ТЁТЯ ГАЛЯ (x: -12.5..-5.5, z: 0.5..8.5)
  // =========================================================
  const n46WallMat = new THREE.MeshStandardMaterial({
    color: 0xc2b89a,
    normalMap: tex.retroWallpaperNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.94,
  });
  const n46Floor = new THREE.Mesh(new THREE.PlaneGeometry(7.0, 8.0), parquetMat);
  n46Floor.rotation.x = -Math.PI / 2;
  n46Floor.position.set(-9.0, 0, 4.5);
  n46Floor.receiveShadow = true;
  scene.add(n46Floor);
  const n46Ceil = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 8.2), ceilingMat);
  n46Ceil.rotation.x = Math.PI / 2;
  n46Ceil.position.set(-9.0, WALL_H, 4.5);
  scene.add(n46Ceil);

  // West wall of кв. 46 with doorway to кв. 45 (Хрущёвка, z: 4.4..5.8)
  addBoxWall(-12.5, 2.45, WT, 3.9, n46WallMat);
  addBoxWall(-12.5, 5.1, WT, 1.4, n46WallMat, WALL_H - 2.25, 2.25);
  addBoxWall(-12.5, 7.15, WT, 2.7, n46WallMat);
  addDoorTrim(-12.5, 5.1, 1.4, 'z');
  addSwingDoor('door_apt45', 'Квартира 45 (Хрущёвка)', -12.5, 4.4, 1.4, 'z', -Math.PI * 0.56, woodDarkMat);

  // North wall of кв. 46 with doorway to кв. 44 (Дядя Коля, x: -11.5..-10.1)
  addBoxWall(-12.0, 0.5, 1.0, WT, n46WallMat);
  addBoxWall(-10.8, 0.5, 1.4, WT, n46WallMat, WALL_H - 2.25, 2.25);
  addBoxWall(-7.8, 0.5, 4.6, WT, n46WallMat);
  addDoorTrim(-10.8, 0.5, 1.4, 'x');
  addSwingDoor('door_apt44', 'Квартира 44 (Дядя Коля)', -11.5, 0.5, 1.4, 'x', -Math.PI * 0.56, metalDoorMat);

  addBoxWall(-9.0, 8.5, 7.2, WT, n46WallMat);
  addCeilingLamp(-9.0, 4.5, 0xffd28c, 22, 14, false, WALL_H, true);

  // Cozy grandma rug + real green Soviet sofa!
  const g46Rug = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2.4), rugMat);
  g46Rug.rotation.x = -Math.PI / 2;
  g46Rug.position.set(-9.1, 0.015, 4.9);
  scene.add(g46Rug);
  const greenSofaMat = new THREE.MeshPhysicalMaterial({
    map: tex.retroSofaGreen,
    normalMap: tex.fabricNormal,
    normalScale: new THREE.Vector2(0.5, 0.5),
    roughness: 0.92,
    sheen: 0.4,
  });
  addDecor(-11.4, 0.32, 6.2, 1.0, 0.64, 2.3, greenSofaMat, true);
  addDecor(-11.82, 0.72, 6.2, 0.24, 0.58, 2.3, greenSofaMat, false);
  // Aunt Galya's tea table (holds soviet_dining_pack GLB props + snacks!)
  addDecor(-9.35, 0.74, 3.25, 1.35, 0.06, 0.92, woodLightMat, true);
  addDecor(-9.35, 0.36, 3.25, 0.14, 0.72, 0.14, woodDarkMat, false);
  const semechki = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.03, 0.18),
    new THREE.MeshStandardMaterial({ map: tex.snackSemechki, roughness: 0.7 })
  );
  semechki.position.set(-9.65, 0.79, 3.12);
  semechki.rotation.y = 0.2;
  scene.add(semechki);
  const pryanik = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.04, 0.14),
    new THREE.MeshStandardMaterial({ map: tex.snackPryanik, roughness: 0.78 })
  );
  pryanik.position.set(-9.05, 0.79, 3.05);
  pryanik.rotation.y = -0.3;
  scene.add(pryanik);
  // Sideboard holding the Intercom Chip (shifted east to leave doorway to кв. 44 wide open!)
  addDecor(-8.2, 0.48, 1.05, 2.0, 0.96, 0.58, woodDarkMat, true);
  addFramedArt(-12.35, 1.65, 3.0, 1.0, 0.76, Math.PI / 2, tex.painting);
  addPottedPlant(-11.8, 0, 7.85, 1.05);
  // Hiding wardrobe inside кв. 46
  const w46 = addDecor(-11.75, 1.08, 2.55, 0.85, 2.16, 1.4, woodDarkMat, true);
  hideSpots.push({
    id: 'hide_wardrobe_46',
    label: 'шкаф тёти Гали',
    mesh: w46,
    hidePos: new THREE.Vector3(-11.15, 1.38, 2.55),
    hideYaw: Math.PI / 2,
    exitPos: new THREE.Vector3(-10.55, 0, 2.55),
    interactCenter: new THREE.Vector3(-11.2, 1.2, 2.55),
  });

  // =========================================================
  // 2.6 NEIGHBOR APT КВ. 48 — САША «ГЕЙМЕР» (x: +5.5..+12.5, z: 0.5..8.5)
  // =========================================================
  const n48WallMat = new THREE.MeshStandardMaterial({
    color: 0x8fa1b5,
    normalMap: tex.wallpaperNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.92,
  });
  const n48Floor = new THREE.Mesh(new THREE.PlaneGeometry(7.0, 8.0), parquetMat);
  n48Floor.rotation.x = -Math.PI / 2;
  n48Floor.position.set(9.0, 0, 4.5);
  n48Floor.receiveShadow = true;
  scene.add(n48Floor);
  const n48Ceil = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 8.2), ceilingMat);
  n48Ceil.rotation.x = Math.PI / 2;
  n48Ceil.position.set(9.0, WALL_H, 4.5);
  scene.add(n48Ceil);

  // East wall of кв. 48 with doorway to кв. 49 (Евроремонт GLB, z: 4.4..5.8)
  addBoxWall(12.5, 2.45, WT, 3.9, n48WallMat);
  addBoxWall(12.5, 5.1, WT, 1.4, n48WallMat, WALL_H - 2.25, 2.25);
  addBoxWall(12.5, 7.15, WT, 2.7, n48WallMat);
  addDoorTrim(12.5, 5.1, 1.4, 'z');
  addSwingDoor('door_apt49', 'Квартира 49 (Евроремонт)', 12.5, 4.4, 1.4, 'z', Math.PI * 0.56, whiteEnamelMat);

  // North wall of кв. 48 with doorway to кв. 50 (Студия соседа, x: 10.1..11.5)
  addBoxWall(7.8, 0.5, 4.6, WT, n48WallMat);
  addBoxWall(10.8, 0.5, 1.4, WT, n48WallMat, WALL_H - 2.25, 2.25);
  addBoxWall(12.0, 0.5, 1.0, WT, n48WallMat);
  addDoorTrim(10.8, 0.5, 1.4, 'x');
  addSwingDoor('door_apt50', 'Квартира 50 (Студия)', 10.1, 0.5, 1.4, 'x', Math.PI * 0.56, woodLightMat);

  addBoxWall(9.0, 8.5, 7.2, WT, n48WallMat);
  addCeilingLamp(9.0, 4.5, 0xb8d4ff, 22, 14, false, WALL_H, true);

  // Orange 90s sofa (shifted south to z=7.1 so doorway to кв. 49 is wide open!) + cool gamer posters + Tetris & Doshirak!
  const orangeSofaMat = new THREE.MeshPhysicalMaterial({
    map: tex.retroSofaOrange,
    normalMap: tex.fabricNormal,
    normalScale: new THREE.Vector2(0.5, 0.5),
    roughness: 0.9,
  });
  addDecor(11.35, 0.32, 7.1, 1.0, 0.64, 1.9, orangeSofaMat, true);
  addDecor(11.78, 0.72, 7.1, 0.24, 0.58, 1.9, orangeSofaMat, false);
  // Real 90s posters on walls of кв. 48
  addFramedArt(12.34, 1.72, 3.2, 0.92, 1.24, -Math.PI / 2, tex.posterArmour);
  addFramedArt(9.0, 1.75, 0.66, 1.15, 0.85, 0, tex.posterDisco);
  addFramedArt(7.2, 1.75, 8.34, 0.86, 1.12, Math.PI, tex.posterBike);
  // Desk with Tetris Brick Game + Doshirak + Nokia 3310!
  addDecor(9.1, 0.74, 1.25, 1.7, 0.06, 0.72, woodLightMat, true);
  addDecor(8.35, 0.36, 1.25, 0.08, 0.72, 0.66, woodDarkMat, false);
  addDecor(9.85, 0.36, 1.25, 0.08, 0.72, 0.66, woodDarkMat, false);
  const tetris = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.04, 0.42),
    new THREE.MeshStandardMaterial({ map: tex.tetrisScreen, emissive: 0x223322, emissiveIntensity: 0.25, roughness: 0.4 })
  );
  tetris.position.set(8.85, 0.79, 1.22);
  tetris.rotation.y = 0.28;
  scene.add(tetris);
  const doshirak = new THREE.Mesh(
    new THREE.BoxGeometry(0.22, 0.07, 0.16),
    new THREE.MeshStandardMaterial({ map: tex.snackDoshirak, roughness: 0.65 })
  );
  doshirak.position.set(9.45, 0.8, 1.28);
  scene.add(doshirak);
  // Hiding wardrobe inside кв. 48
  const w48 = addDecor(11.75, 1.08, 2.5, 0.85, 2.16, 1.4, woodDarkMat, true);
  hideSpots.push({
    id: 'hide_wardrobe_48',
    label: 'шкаф Саши',
    mesh: w48,
    hidePos: new THREE.Vector3(11.15, 1.38, 2.5),
    hideYaw: -Math.PI / 2,
    exitPos: new THREE.Vector3(10.55, 0, 2.5),
    interactCenter: new THREE.Vector3(11.2, 1.2, 2.5),
  });

  // =========================================================
  // 2.7 NEW ENTERABLE APT КВ. 44 — МАСТЕРСКАЯ ДЯДИ КОЛИ (x: -14.5..-7.0, z: -7.5..+0.5)
  // =========================================================
  const n44WallMat = new THREE.MeshStandardMaterial({
    color: 0x5c7270,
    normalMap: tex.concreteNormal,
    normalScale: new THREE.Vector2(0.65, 0.65),
    roughness: 0.92,
  });
  const n44Floor = new THREE.Mesh(new THREE.PlaneGeometry(7.5, 8.0), concreteMat);
  n44Floor.rotation.x = -Math.PI / 2;
  n44Floor.position.set(-10.75, 0, -3.5);
  n44Floor.receiveShadow = true;
  scene.add(n44Floor);
  const n44Ceil = new THREE.Mesh(new THREE.PlaneGeometry(7.7, 8.2), ceilingMat);
  n44Ceil.rotation.x = Math.PI / 2;
  n44Ceil.position.set(-10.75, WALL_H, -3.5);
  scene.add(n44Ceil);
  // West wall of кв. 44 with doorway to кв. 52 (Винный шкаф, z: -4.2..-2.8)
  addBoxWall(-14.5, -5.85, WT, 3.3, n44WallMat);
  addBoxWall(-14.5, -3.5, WT, 1.4, n44WallMat, WALL_H - 2.25, 2.25);
  addBoxWall(-14.5, -1.15, WT, 3.3, n44WallMat);
  addDoorTrim(-14.5, -3.5, 1.4, 'z');
  addSwingDoor('door_apt52', 'Квартира 52 (Винный шкаф)', -14.5, -4.2, 1.4, 'z', -Math.PI * 0.56, woodDarkMat);
  addBoxWall(-10.75, -7.5, 7.7, WT, n44WallMat);
  addBoxWall(-13.5, 0.5, 2.2, WT, n44WallMat); // closes south-west stub next to doorway
  addCeilingLamp(-10.75, -3.5, 0xffd599, 20, 14, false, WALL_H, false);
  // Workshop bench (shifted north to leave doorway to кв. 52 wide open!), tool rack, vintage armchair & locker
  addDecor(-13.55, 0.44, -5.8, 0.9, 0.88, 2.0, woodDarkMat, true);
  addDecor(-13.55, 0.9, -5.8, 0.96, 0.06, 2.1, woodLightMat, false);
  addDecor(-10.2, 0.95, -6.95, 2.4, 1.9, 0.55, metalMat, true);
  addDecor(-10.2, 1.35, -6.82, 1.9, 0.4, 0.35, booksMat, false);
  addDecor(-8.2, 0.3, -5.6, 1.0, 0.6, 0.9, sofaMat, true);
  addDecor(-8.2, 0.68, -5.95, 1.0, 0.5, 0.2, sofaMat, false);
  addDecor(-8.1, 0.28, -2.0, 0.6, 0.56, 0.6, cardboardMat, true);
  addDecor(-8.1, 0.72, -1.9, 0.42, 0.34, 0.42, cardboardMat, false);
  const w44 = addDecor(-13.7, 1.08, -1.0, 0.85, 2.16, 1.35, metalMat, true);
  hideSpots.push({
    id: 'hide_wardrobe_44',
    label: 'шкаф дяди Коли',
    mesh: w44,
    hidePos: new THREE.Vector3(-13.1, 1.38, -1.0),
    hideYaw: Math.PI / 2,
    exitPos: new THREE.Vector3(-12.45, 0, -1.0),
    interactCenter: new THREE.Vector3(-13.15, 1.2, -1.0),
  });
  addFramedArt(-10.8, 1.72, -7.32, 0.95, 1.15, 0, tex.posterBike);
  const g44Rug = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.9), runnerRugMat);
  g44Rug.rotation.x = -Math.PI / 2;
  g44Rug.position.set(-10.7, 0.015, -3.5);
  scene.add(g44Rug);

  // =========================================================
  // 2.8 NEW ENTERABLE APT КВ. 45 — ХРУЩЁВКА (3D baked khrushchevka.glb! x: -20.5..-12.5, z: +0.5..+8.5)
  // =========================================================
  const n45WallMat = new THREE.MeshStandardMaterial({
    color: 0xa89b82,
    normalMap: tex.retroWallpaperNormal,
    normalScale: new THREE.Vector2(0.5, 0.5),
    roughness: 0.95,
  });
  const n45Floor = new THREE.Mesh(new THREE.PlaneGeometry(8.0, 8.0), parquetMat);
  n45Floor.rotation.x = -Math.PI / 2;
  n45Floor.position.set(-16.5, 0, 4.5);
  n45Floor.receiveShadow = true;
  scene.add(n45Floor);
  const n45Ceil = new THREE.Mesh(new THREE.PlaneGeometry(8.2, 8.2), ceilingMat);
  n45Ceil.rotation.x = Math.PI / 2;
  n45Ceil.position.set(-16.5, WALL_H, 4.5);
  scene.add(n45Ceil);
  // West wall of кв. 45 with doorway to кв. 51 (Бригантина, z: 4.4..5.8)
  addBoxWall(-20.5, 2.45, WT, 3.9, n45WallMat);
  addBoxWall(-20.5, 5.1, WT, 1.4, n45WallMat, WALL_H - 2.25, 2.25);
  addBoxWall(-20.5, 7.15, WT, 2.7, n45WallMat);
  addDoorTrim(-20.5, 5.1, 1.4, 'z');
  addSwingDoor('door_apt51', 'Квартира 51 (Бригантина)', -20.5, 4.4, 1.4, 'z', -Math.PI * 0.56, woodLightMat);
  addBoxWall(-16.5, 0.5, 8.2, WT, n45WallMat);
  addBoxWall(-16.5, 8.5, 8.2, WT, n45WallMat);
  addCeilingLamp(-16.5, 4.5, 0xffd28c, 22, 16, false, WALL_H, false);
  // Entry table holding vintage items & story note #6 beside real baked khrushchevka.glb interior
  addDecor(-13.8, 0.72, 2.2, 1.15, 0.06, 0.65, woodLightMat, true);
  addDecor(-13.8, 0.35, 2.2, 0.14, 0.7, 0.14, woodDarkMat, false);
  addFramedArt(-16.5, 1.72, 0.66, 1.15, 0.85, 0, tex.painting);

  // =========================================================
  // 2.9 NEW ENTERABLE APT КВ. 49 — ЕВРОРЕМОНТ (REAL modern_apt.glb! x: +12.5..+22.5, z: +0.5..+8.5)
  // =========================================================
  const n49WallMat = new THREE.MeshStandardMaterial({
    color: 0xe6e2da,
    roughness: 0.88,
  });
  const n49Floor = new THREE.Mesh(new THREE.PlaneGeometry(10.0, 8.0), parquetMat);
  n49Floor.rotation.x = -Math.PI / 2;
  n49Floor.position.set(17.5, 0, 4.5);
  n49Floor.receiveShadow = true;
  scene.add(n49Floor);
  const n49Ceil = new THREE.Mesh(new THREE.PlaneGeometry(10.2, 8.2), ceilingMat);
  n49Ceil.rotation.x = Math.PI / 2;
  n49Ceil.position.set(17.5, WALL_H + 0.15, 4.5);
  scene.add(n49Ceil);
  // East wall of кв. 49 with doorway to кв. 54 (Айтишник, z: 4.4..5.8)
  addBoxWall(22.5, 2.45, WT, 3.9, n49WallMat);
  addBoxWall(22.5, 5.1, WT, 1.4, n49WallMat, WALL_H - 2.25, 2.25);
  addBoxWall(22.5, 7.15, WT, 2.7, n49WallMat);
  addDoorTrim(22.5, 5.1, 1.4, 'z');
  addSwingDoor('door_apt54', 'Квартира 54 (Айтишник)', 22.5, 4.4, 1.4, 'z', Math.PI * 0.56, whiteEnamelMat);
  addBoxWall(17.5, 0.5, 10.2, WT, n49WallMat);
  addBoxWall(17.5, 8.5, 10.2, WT, n49WallMat);
  addCeilingLamp(17.5, 4.5, 0xfff3de, 26, 18, false, WALL_H + 0.1, false);
  // Minimalist entry console for note #7
  addDecor(14.0, 0.72, 2.0, 1.1, 0.06, 0.52, whiteEnamelMat, true);
  addDecor(14.0, 0.35, 2.0, 0.08, 0.7, 0.44, woodLightMat, false);

  // =========================================================
  // 2.10 NEW ENTERABLE APT КВ. 50 — СТУДИЯ СОСЕДА (x: +7.0..+14.5, z: -7.5..+0.5)
  // =========================================================
  const n50WallMat = new THREE.MeshStandardMaterial({
    color: 0xc29e74,
    normalMap: tex.wallpaperNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.92,
  });
  const n50Floor = new THREE.Mesh(new THREE.PlaneGeometry(7.5, 8.0), parquetMat);
  n50Floor.rotation.x = -Math.PI / 2;
  n50Floor.position.set(10.75, 0, -3.5);
  n50Floor.receiveShadow = true;
  scene.add(n50Floor);
  const n50Ceil = new THREE.Mesh(new THREE.PlaneGeometry(7.7, 8.2), ceilingMat);
  n50Ceil.rotation.x = Math.PI / 2;
  n50Ceil.position.set(10.75, WALL_H, -3.5);
  scene.add(n50Ceil);
  // East wall of кв. 50 with doorway to кв. 55 (Лофт с кухней, z: -4.2..-2.8)
  addBoxWall(14.5, -5.85, WT, 3.3, n50WallMat);
  addBoxWall(14.5, -3.5, WT, 1.4, n50WallMat, WALL_H - 2.25, 2.25);
  addBoxWall(14.5, -1.15, WT, 3.3, n50WallMat);
  addDoorTrim(14.5, -3.5, 1.4, 'z');
  addSwingDoor('door_apt55', 'Квартира 55 (Лофт)', 14.5, -4.2, 1.4, 'z', Math.PI * 0.56, woodDarkMat);
  addBoxWall(10.75, -7.5, 7.7, WT, n50WallMat);
  addBoxWall(13.5, 0.5, 2.2, WT, n50WallMat); // closes south-east stub next to doorway
  addCeilingLamp(10.75, -3.5, 0xffcc88, 22, 15, false, WALL_H, false);
  const g50Rug = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 2.2), rugMat);
  g50Rug.rotation.x = -Math.PI / 2;
  g50Rug.position.set(10.7, 0.015, -3.6);
  scene.add(g50Rug);
  // Bookshelf, loft sofa (shifted north clear of кв. 55 doorway!), coffee table, plant & hiding wardrobe
  addDecor(10.6, 1.05, -6.95, 2.6, 2.1, 0.5, woodDarkMat, true);
  addDecor(10.6, 1.4, -6.72, 2.1, 0.45, 0.25, booksMat, false);
  addDecor(12.9, 0.34, -6.0, 1.0, 0.68, 1.8, orangeSofaMat, true);
  addDecor(13.35, 0.72, -6.0, 0.24, 0.55, 1.8, orangeSofaMat, false);
  addDecor(11.1, 0.5, -4.6, 0.75, 0.06, 1.2, woodLightMat, true);
  addDecor(11.1, 0.24, -4.6, 0.14, 0.48, 0.14, woodDarkMat, false);
  addFramedArt(14.32, 1.72, -1.6, 0.9, 1.2, -Math.PI / 2, tex.posterDisco);
  addPottedPlant(8.1, 0, -6.5, 1.15);
  const w50 = addDecor(8.0, 1.08, -2.4, 0.85, 2.16, 1.4, woodDarkMat, true);
  hideSpots.push({
    id: 'hide_wardrobe_50',
    label: 'шкаф в студии',
    mesh: w50,
    hidePos: new THREE.Vector3(8.6, 1.38, -2.4),
    hideYaw: -Math.PI / 2,
    exitPos: new THREE.Vector3(9.2, 0, -2.4),
    interactCenter: new THREE.Vector3(8.55, 1.2, -2.4),
  });

  // =========================================================
  // 2.11 NEW ENTERABLE APARTMENT WINGS — КВ. 51–57 (ALL UPLOADED 3D MODELS!)
  // =========================================================
  const makeShellApt = (
    cx: number,
    cz: number,
    w: number,
    d: number,
    wallColor: number,
    lampColor: number,
    lampIntensity = 24,
    ceilH = WALL_H + 0.15
  ) => {
    const mat = new THREE.MeshStandardMaterial({ color: wallColor, roughness: 0.9 });
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(w, d), parquetMat);
    fl.rotation.x = -Math.PI / 2;
    fl.position.set(cx, 0, cz);
    fl.receiveShadow = true;
    scene.add(fl);
    const cl = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.2, d + 0.2), ceilingMat);
    cl.rotation.x = Math.PI / 2;
    cl.position.set(cx, ceilH, cz);
    scene.add(cl);
    addCeilingLamp(cx, cz, lampColor, lampIntensity, Math.max(w, d) * 1.9, false, ceilH - 0.05, false);
    return mat;
  };
  const addEntryStand = (x: number, z: number, matTop: THREE.Material = woodLightMat) => {
    addDecor(x, 0.72, z, 0.95, 0.06, 0.55, matTop, true);
    addDecor(x, 0.35, z, 0.12, 0.7, 0.12, woodDarkMat, false);
  };

  // Кв. 51 «Бригантина» (apt_brigantina.glb | x: -30.5..-20.5, z: 0.5..8.5)
  const n51Mat = makeShellApt(-25.5, 4.5, 10.0, 8.0, 0xd8d0c0, 0xffe4b8);
  addBoxWall(-25.5, 8.5, 10.2, WT, n51Mat);
  // North wall of кв. 51 with doorway to кв. 53 (x: -27.2..-25.8)
  addBoxWall(-28.85, 0.5, 3.3, WT, n51Mat);
  addBoxWall(-26.5, 0.5, 1.4, WT, n51Mat, WALL_H - 2.25, 2.25);
  addBoxWall(-23.15, 0.5, 5.3, WT, n51Mat);
  addDoorTrim(-26.5, 0.5, 1.4, 'x');
  addSwingDoor('door_apt53', 'Квартира 53 (Паркетная)', -27.2, 0.5, 1.4, 'x', -Math.PI * 0.56, woodLightMat);
  // West wall of кв. 51 with doorway to кв. 57 (z: 4.4..5.8)
  addBoxWall(-30.5, 2.45, WT, 3.9, n51Mat);
  addBoxWall(-30.5, 5.1, WT, 1.4, n51Mat, WALL_H - 2.25, 2.25);
  addBoxWall(-30.5, 7.15, WT, 2.7, n51Mat);
  addDoorTrim(-30.5, 5.1, 1.4, 'z');
  addSwingDoor('door_apt57', 'Квартира 57 (Студия 5)', -30.5, 4.4, 1.4, 'z', -Math.PI * 0.56, whiteEnamelMat);
  addEntryStand(-22.0, 2.0);

  // Кв. 52 «Винный шкаф» (apt_3ds_28dc.glb | x: -22.5..-14.5, z: -7.5..0.5)
  const n52Mat = makeShellApt(-18.5, -3.5, 8.0, 8.0, 0xc9b5a0, 0xffd59e, 22);
  addBoxWall(-22.5, -3.5, WT, 8.2, n52Mat);
  addBoxWall(-18.5, -7.5, 8.2, WT, n52Mat);
  addBoxWall(-18.5, 0.5, 8.2, WT, n52Mat);
  addEntryStand(-16.0, -1.3);

  // Кв. 53 «Паркетная» (apt_3ds_c473.glb | x: -32.5..-22.5, z: -7.5..0.5)
  const n53Mat = makeShellApt(-27.5, -3.5, 10.0, 8.0, 0xd4c8b4, 0xffe8c2, 24);
  addBoxWall(-32.5, -3.5, WT, 8.2, n53Mat);
  addBoxWall(-27.5, -7.5, 10.2, WT, n53Mat);
  addBoxWall(-22.5, -3.5, WT, 8.2, n53Mat);
  // South stubs around doorway from кв. 51 (x: -27.2..-25.8)
  addBoxWall(-29.85, 0.5, 5.3, WT, n53Mat);
  addBoxWall(-24.15, 0.5, 3.3, WT, n53Mat);
  addEntryStand(-24.2, -1.3);

  // Кв. 57 «Студия 5» (apt_5.glb | x: -40.5..-30.5, z: 0.5..8.5)
  const n57Mat = makeShellApt(-35.5, 4.5, 10.0, 8.0, 0xcfc9be, 0xfff0d6, 24);
  addBoxWall(-40.5, 4.5, WT, 8.2, n57Mat);
  addBoxWall(-35.5, 0.5, 10.2, WT, n57Mat);
  addBoxWall(-35.5, 8.5, 10.2, WT, n57Mat);
  addEntryStand(-32.0, 2.0, whiteEnamelMat);

  // Кв. 54 «Айтишник» (apt_8_pc.glb | x: 22.5..32.5, z: 0.5..8.5)
  const n54Mat = makeShellApt(27.5, 4.5, 10.0, 8.0, 0xbec7d1, 0xd8e8ff, 24);
  addBoxWall(32.5, 4.5, WT, 8.2, n54Mat);
  addBoxWall(27.5, 0.5, 10.2, WT, n54Mat);
  addBoxWall(27.5, 8.5, 10.2, WT, n54Mat);
  addEntryStand(24.0, 2.0, whiteEnamelMat);

  // Кв. 55 «Лофт с кухней» (apt_gltf_662.glb | x: 14.5..24.5, z: -7.5..0.5)
  const n55Mat = makeShellApt(19.5, -3.5, 10.0, 8.0, 0xd9cfc1, 0xfff0d8, 26);
  addBoxWall(19.5, -7.5, 10.2, WT, n55Mat);
  addBoxWall(19.5, 0.5, 10.2, WT, n55Mat);
  // East wall of кв. 55 with doorway to кв. 56 (z: -4.2..-2.8)
  addBoxWall(24.5, -5.85, WT, 3.3, n55Mat);
  addBoxWall(24.5, -3.5, WT, 1.4, n55Mat, WALL_H - 2.25, 2.25);
  addBoxWall(24.5, -1.15, WT, 3.3, n55Mat);
  addDoorTrim(24.5, -3.5, 1.4, 'z');
  addSwingDoor('door_apt56', 'Квартира 56 (Уют 01)', 24.5, -4.2, 1.4, 'z', Math.PI * 0.56, woodLightMat);
  addEntryStand(16.0, -1.3, whiteEnamelMat);

  // Кв. 56 «Уют 01» (apt_3ds_01.glb | x: 24.5..34.5, z: -7.5..0.5)
  const n56Mat = makeShellApt(29.5, -3.5, 10.0, 8.0, 0xd6c4ad, 0xffe2b5, 24);
  addBoxWall(34.5, -3.5, WT, 8.2, n56Mat);
  addBoxWall(29.5, -7.5, 10.2, WT, n56Mat);
  addBoxWall(29.5, 0.5, 10.2, WT, n56Mat);
  addEntryStand(26.0, -1.3);

  // =========================================================
  // 3. EVENING MOSCOW COURTYARD, AVENUE & METRO «ТЕКСТИЛЬЩИКИ» (all in exteriorGroup!)
  // =========================================================
  const addExtBox = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    collide = false
  ) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = false;
    m.receiveShadow = true;
    exteriorGroup.add(m);
    if (collide) {
      colliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });
    }
    return m;
  };

  // Wide wet Moscow asphalt covering courtyard + avenue + Metro plaza
  const yardGround = new THREE.Mesh(
    new THREE.PlaneGeometry(180, 180),
    new THREE.MeshStandardMaterial({
      map: tex.asphalt,
      normalMap: tex.asphaltNormal,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: tex.asphaltRough,
      roughness: 0.9,
      metalness: 0.14,
      envMapIntensity: 1.15,
    })
  );
  yardGround.rotation.x = -Math.PI / 2;
  yardGround.position.set(0, -0.02, 42);
  yardGround.receiveShadow = true;
  exteriorGroup.add(yardGround);

  const concreteSidewalkMat = new THREE.MeshStandardMaterial({
    map: tex.concrete,
    normalMap: tex.concreteNormal,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughness: 0.88,
  });

  // Entrance apron & lit canopy («ПОДЪЕЗД 1 · 17 ЭТАЖЕЙ»)
  addExtBox(0, 0.01, 11.4, 16, 0.06, 4, concreteSidewalkMat);
  addExtBox(0, 3.05, 10.6, 4.2, 0.18, 2.2, metalMat);
  addExtBox(-1.95, 1.5, 11.55, 0.14, 3.0, 0.14, metalMat);
  addExtBox(1.95, 1.5, 11.55, 0.14, 3.0, 0.14, metalMat);
  const porchBulb = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.06, 0.35), new THREE.MeshBasicMaterial({ color: 0xfff0c4 }));
  porchBulb.position.set(0, 2.94, 10.6);
  exteriorGroup.add(porchBulb);

  // Full 17-story Moscow panelka exterior facade towering above the courtyard (54m tall!)
  const facadeMat = new THREE.MeshStandardMaterial({
    map: tex.panelFacade,
    normalMap: tex.facadeNormal,
    normalScale: new THREE.Vector2(0.9, 0.9),
    roughness: 0.86,
    metalness: 0.04,
  });
  // Main 17-story building facade behind courtyard (strictly north of z=9.6)
  addExtBox(-13, 27, 9.8, 15, 54, 0.5, facadeMat);
  addExtBox(13, 27, 9.8, 15, 54, 0.5, facadeMat);
  addExtBox(0, 28.6, 9.8, 11.2, 50.8, 0.5, facadeMat);
  // Flanking 17-story side residential blocks framing the courtyard (strictly south of z=9.6)
  addExtBox(-26, 27, 26.6, 10, 54, 34, facadeMat, true);
  addExtBox(26, 27, 26.6, 10, 54, 34, facadeMat, true);

  // Courtyard iron fence & escape gate (z = 25.5)
  const fenceMat = new THREE.MeshStandardMaterial({ color: 0x222732, roughness: 0.5, metalness: 0.8 });
  addExtBox(-9.8, 1.0, 25.5, 16.4, 2.0, 0.2, fenceMat, true);
  addExtBox(9.8, 1.0, 25.5, 16.4, 2.0, 0.2, fenceMat, true);
  addExtBox(-18.0, 1.0, 17.55, 0.24, 2.0, 16.1, fenceMat, true);
  addExtBox(18.0, 1.0, 17.55, 0.24, 2.0, 16.1, fenceMat, true);
  addExtBox(-1.8, 1.35, 25.5, 0.42, 2.7, 0.42, metalMat, true);
  addExtBox(1.8, 1.35, 25.5, 0.42, 2.7, 0.42, metalMat, true);
  addSwingDoor('door_yard_gate', 'Калитка на улицу к метро', -1.6, 25.5, 3.2, 'x', -Math.PI * 0.55, fenceMat, 'yardGate');
  // Reparent gate door pivot into exteriorGroup so it moves accurately with Floor 1!
  const gateDoor = doors[doors.length - 1];
  scene.remove(gateDoor.pivot);
  exteriorGroup.add(gateDoor.pivot);

  // Sodium-vapor streetlamps in courtyard & along Moscow avenue
  const addStreetLamp = (lx: number, lz: number, color = 0xffd284) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 5.8, 8), metalMat);
    pole.position.set(lx, 2.9, lz);
    exteriorGroup.add(pole);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(lx < 0 ? 0.8 : -0.8, 0.08, 0.08), metalMat);
    arm.position.set(lx + (lx < 0 ? 0.35 : -0.35), 5.75, lz);
    exteriorGroup.add(arm);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), new THREE.MeshBasicMaterial({ color }));
    bulb.position.set(lx + (lx < 0 ? 0.65 : -0.65), 5.65, lz);
    exteriorGroup.add(bulb);
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: tex.glowSprite, color, transparent: true, opacity: 0.48, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    sp.position.set(lx + (lx < 0 ? 0.65 : -0.65), 5.65, lz);
    sp.scale.set(4.8, 4.8, 1);
    exteriorGroup.add(sp);
  };
  for (const [lx, lz] of [[-5.2, 16], [5.2, 16], [-6.0, 23.2], [6.0, 23.2], [-7.5, 31], [7.5, 31], [-7.5, 42], [7.5, 42]] as const) {
    addStreetLamp(lx, lz, lz >= 30 ? 0xffe4b5 : 0xffbe68);
  }

  // Playground swing set on left side of yard
  for (const sx of [-7.5, -5.0] as const) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.7, 6), metalMat);
    post.position.set(sx, 1.35, 21.2);
    exteriorGroup.add(post);
  }
  addExtBox(-6.25, 2.7, 21.2, 2.6, 0.1, 0.1, metalMat);
  addExtBox(-6.25, 0.65, 21.2, 0.65, 0.06, 0.36, new THREE.MeshStandardMaterial({ color: 0xc26508 }));

  // Realistic Autumn Birch Trees
  const birchBark = new THREE.MeshStandardMaterial({
    map: tex.birchBark,
    normalMap: tex.birchBarkNormal,
    normalScale: new THREE.Vector2(1.0, 1.0),
    roughness: 0.94,
  });
  const leafPalette = [
    new THREE.MeshStandardMaterial({ color: 0xa6691e, roughness: 0.92 }),
    new THREE.MeshStandardMaterial({ color: 0x874319, roughness: 0.94 }),
    new THREE.MeshStandardMaterial({ color: 0x6b5622, roughness: 0.92 }),
  ];
  for (const [bx, bz] of [[-8.5, 14.5], [8.5, 14.5], [-10.5, 21], [10.5, 21], [-13.5, 39], [13.5, 39]] as const) {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 4.6, 8), birchBark);
    trunk.position.set(bx, 2.3, bz);
    exteriorGroup.add(trunk);
    const clusters: [number, number, number, number, number][] = [
      [0, 5.1, 0, 1.55, 0],
      [0.9, 4.65, 0.55, 1.1, 1],
      [-0.75, 4.8, -0.45, 1.2, 2],
      [0.25, 5.85, -0.25, 1.05, 0],
    ];
    for (const [ox, oy, oz, rad, matIdx] of clusters) {
      const cMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(rad, 1), leafPalette[matIdx]);
      cMesh.scale.set(1.05, 0.82, 0.98);
      cMesh.position.set(bx + ox, oy, bz + oz);
      exteriorGroup.add(cMesh);
    }
  }

  // Green benches & trash bins
  const benchGreen = new THREE.MeshStandardMaterial({ color: 0x16522e, roughness: 0.72 });
  for (const [bx, bz] of [[-4.2, 13.6], [4.2, 13.6]] as const) {
    addExtBox(bx, 0.44, bz, 1.8, 0.1, 0.52, benchGreen, true);
    addExtBox(bx, 0.76, bz + 0.22, 1.8, 0.36, 0.08, benchGreen);
    const bin = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.16, 0.56, 10), metalMat);
    bin.position.set(bx + (bx < 0 ? -1.25 : 1.25), 0.28, bz);
    exteriorGroup.add(bin);
  }

  // =========================================================
  // 3.5 CLEAN MOSCOW AVENUE («ул. Люблинская», z: 25.5..46) + ШАУРМА 24Ч + METRO «ТЕКСТИЛЬЩИКИ» (z: 46..56)!
  // =========================================================
  // Raised north & south sidewalks + crisp painted zebra crosswalk at z = 36
  addExtBox(0, 0.03, 28.0, 42, 0.08, 4.8, concreteSidewalkMat);
  addExtBox(0, 0.03, 44.5, 42, 0.08, 5.2, concreteSidewalkMat);
  const zebraMat = new THREE.MeshBasicMaterial({ color: 0xf1f5f9 });
  for (let i = -3; i <= 3; i++) {
    const stripe = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 6.2), zebraMat);
    stripe.rotation.x = -Math.PI / 2;
    stripe.position.set(i * 1.25, 0.005, 36.2);
    exteriorGroup.add(stripe);
  }
  // Dashed lane divider along avenue X axis
  for (let x = -22; x <= 22; x += 4.2) {
    if (Math.abs(x) < 5.5) continue;
    const dash = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.2), zebraMat);
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(x, 0.004, 36.2);
    exteriorGroup.add(dash);
  }

  // Glowing «ШАУРМА 24Ч» street kiosk on west sidewalk (-9.5, 0, 28.2)
  const kioskCanvas = document.createElement('canvas');
  kioskCanvas.width = 512;
  kioskCanvas.height = 128;
  const kCtx = kioskCanvas.getContext('2d')!;
  kCtx.fillStyle = '#92400e';
  kCtx.fillRect(0, 0, 512, 128);
  kCtx.fillStyle = '#fde68a';
  kCtx.font = 'bold 64px sans-serif';
  kCtx.textAlign = 'center';
  kCtx.textBaseline = 'middle';
  kCtx.fillText('ШАУРМА 24Ч', 256, 68);
  const kioskTex = new THREE.CanvasTexture(kioskCanvas);
  kioskTex.colorSpace = THREE.SRGBColorSpace;
  addExtBox(-9.5, 1.45, 28.4, 4.4, 2.9, 2.6, new THREE.MeshStandardMaterial({ color: 0x3f2d21, roughness: 0.7 }), true);
  const kioskSign = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 0.85), new THREE.MeshBasicMaterial({ map: kioskTex }));
  kioskSign.position.set(-9.5, 2.45, 29.73);
  exteriorGroup.add(kioskSign);
  const kioskWin = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.15), new THREE.MeshBasicMaterial({ color: 0xffd584 }));
  kioskWin.position.set(-9.5, 1.4, 29.72);
  exteriorGroup.add(kioskWin);

  // Clean glass Bus Stop shelter on east sidewalk (10.2, 0, 42.6)
  addExtBox(10.2, 2.45, 42.6, 3.8, 0.14, 1.6, metalMat);
  addExtBox(10.2, 1.2, 41.88, 3.6, 2.3, 0.08, new THREE.MeshPhysicalMaterial({ color: 0xbfdbfe, transparent: true, opacity: 0.35, roughness: 0.1, depthWrite: false }));
  addExtBox(8.4, 1.2, 42.6, 0.1, 2.4, 1.5, metalMat);
  addExtBox(12.0, 1.2, 42.6, 0.1, 2.4, 1.5, metalMat);

  // REAL ENTERABLE METRO «ТЕКСТИЛЬЩИКИ» PAVILION (x: -6.5..6.5, z: 46..56!)
  const metroConcrete = new THREE.MeshStandardMaterial({ color: 0x262936, roughness: 0.52, metalness: 0.28 });
  const metroPurple = new THREE.MeshStandardMaterial({ color: 0x9333ea, emissive: 0x7e22ce, emissiveIntensity: 0.85, roughness: 0.3 });
  const metroGlass = new THREE.MeshPhysicalMaterial({ color: 0xdbeafe, transparent: true, opacity: 0.28, roughness: 0.08, depthWrite: false, side: THREE.DoubleSide });
  // Side & back walls + cantilevered roof
  addExtBox(-6.4, 2.5, 51.0, 0.45, 5.0, 10.2, metroConcrete, true);
  addExtBox(6.4, 2.5, 51.0, 0.45, 5.0, 10.2, metroConcrete, true);
  addExtBox(0, 2.5, 56.0, 13.2, 5.0, 0.45, metroConcrete, true);
  addExtBox(0, 5.05, 50.2, 14.4, 0.42, 12.2, metroConcrete);
  // Glowing purple Line 7 (Таганско-Краснопресненская) fascia band
  addExtBox(0, 4.78, 44.1, 14.45, 0.36, 0.16, metroPurple);
  // Wide glass entrance frames leaving open center doorway (x: -3.4..3.4)
  addExtBox(-4.85, 2.2, 46.0, 2.8, 4.4, 0.14, metroGlass);
  addExtBox(4.85, 2.2, 46.0, 2.8, 4.4, 0.14, metroGlass);
  addExtBox(-3.35, 2.2, 46.0, 0.18, 4.4, 0.24, metalMat);
  addExtBox(3.35, 2.2, 46.0, 0.18, 4.4, 0.24, metalMat);
  // Bright interior station light strip & tile floor
  addExtBox(0, 0.02, 51.0, 12.4, 0.06, 9.8, new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.42 }));
  addExtBox(0, 4.72, 50.5, 8.6, 0.08, 0.8, new THREE.MeshBasicMaterial({ color: 0xf8fafc }));
  // Glowing row of Metro turnstiles inside pavilion
  for (let tx = -2.4; tx <= 2.4; tx += 1.2) {
    addExtBox(tx, 0.55, 51.5, 0.26, 1.1, 1.4, metalMat);
    const greenGo = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.04), new THREE.MeshBasicMaterial({ color: 0x22c55e }));
    greenGo.position.set(tx, 0.92, 50.78);
    exteriorGroup.add(greenGo);
  }
  // Giant glowing «М» sign & «ТЕКСТИЛЬЩИКИ» banner on pavilion roof
  const mSignCanvas = document.createElement('canvas');
  mSignCanvas.width = 1024;
  mSignCanvas.height = 192;
  const mCtx = mSignCanvas.getContext('2d')!;
  mCtx.fillStyle = '#1b162a';
  mCtx.fillRect(0, 0, 1024, 192);
  mCtx.fillStyle = '#a855f7';
  mCtx.fillRect(0, 174, 1024, 18);
  mCtx.fillStyle = '#f8fafc';
  mCtx.font = 'bold 88px sans-serif';
  mCtx.textAlign = 'center';
  mCtx.textBaseline = 'middle';
  mCtx.fillText('МЕТРО ТЕКСТИЛЬЩИКИ', 512, 92);
  const mSignTex = new THREE.CanvasTexture(mSignCanvas);
  mSignTex.colorSpace = THREE.SRGBColorSpace;
  const mBanner = new THREE.Mesh(new THREE.PlaneGeometry(10.8, 1.75), new THREE.MeshBasicMaterial({ map: mSignTex }));
  mBanner.position.set(0, 5.95, 44.2);
  mBanner.rotation.y = Math.PI;
  exteriorGroup.add(mBanner);
  const metroSign = new THREE.Mesh(
    new THREE.CircleGeometry(1.15, 24),
    new THREE.MeshBasicMaterial({ map: tex.metroSign })
  );
  metroSign.position.set(0, 7.6, 44.2);
  metroSign.rotation.y = Math.PI;
  exteriorGroup.add(metroSign);
  const metroHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: tex.glowSprite, color: 0xa855f7, transparent: true, opacity: 0.52, depthWrite: false, blending: THREE.AdditiveBlending })
  );
  metroHalo.position.set(0, 7.6, 43.9);
  metroHalo.scale.set(7.5, 7.5, 1);
  exteriorGroup.add(metroHalo);
  const metroGlow = new THREE.PointLight(0xc084fc, 55, 38, 1.2);
  metroGlow.position.set(0, 4.2, 47.5);
  exteriorGroup.add(metroGlow);

  // Invisible safety walls along avenue edges so player stays inside the lit district
  colliders.push({ minX: -24, maxX: -21, minZ: 25.5, maxZ: 56 });
  colliders.push({ minX: 21, maxX: 24, minZ: 25.5, maxZ: 56 });

  // Parked cars in clean west/east curb rows (all in exteriorGroup!)
  // Slot 0 (-13.8, 19.6): swaps with Ford Mustang RTR5 FBX; Slot 1 (13.8, 19.6): swaps with Lada Largus GLB
  const carColors = [0x6e1818, 0x1c3456];
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x111114, roughness: 0.92 });
  [[-13.8, 19.6], [13.8, 19.6]].forEach(([cx, cz], idx) => {
    const carGroup = new THREE.Group();
    carGroup.position.set(cx, 0, cz);
    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: carColors[idx],
      roughness: 0.28,
      metalness: 0.72,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
    });
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.72, 4.2), bodyMat);
    chassis.position.set(0, 0.65, 0);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.55, 2.1), bodyMat);
    cabin.position.set(0, 1.25, -0.15);
    const wind = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.42, 0.04), glassGlowMat);
    wind.position.set(0, 1.25, 0.91);
    const hL = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.2, 0.04), new THREE.MeshBasicMaterial({ color: 0xfff3c4 }));
    hL.position.set(-0.6, 0.68, 2.11);
    const hR = hL.clone();
    hR.position.x = 0.6;
    const tL = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.2, 0.04), new THREE.MeshBasicMaterial({ color: 0xdc2626 }));
    tL.position.set(-0.6, 0.68, -2.11);
    const tR = tL.clone();
    tR.position.x = 0.6;
    carGroup.add(chassis, cabin, wind, hL, hR, tL, tR);
    for (const [wx, wz] of [[-1.02, -1.3], [1.02, -1.3], [-1.02, 1.3], [1.02, 1.3]] as const) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 12), tireMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(wx, 0.32, wz);
      carGroup.add(wheel);
    }
    exteriorGroup.add(carGroup);
    fallbackCarGroups.push(carGroup);
    colliders.push({ minX: cx - 1.15, maxX: cx + 1.15, minZ: cz - 2.45, maxZ: cz + 2.45 });
  });

  // North bays aligned neatly behind south bays: Mustang Roush (-13.8, 13.0) & Gazel minibus (14.2, 13.0)
  colliders.push({ minX: -14.95, maxX: -12.65, minZ: 10.6, maxZ: 15.4 });
  colliders.push({ minX: 12.9, maxX: 15.5, minZ: 10.35, maxZ: 15.65 });

  // =========================================================
  // 4. ESCAPE PICKUP ITEMS (bright emissive materials — zero extra PointLights!)
  // =========================================================
  const makePickup = (id: ItemId, name: string, shortName: string, pos: THREE.Vector3, mesh: THREE.Group) => {
    mesh.position.copy(pos);
    // Subtle glowing ground/halo ring for fast visual clarity without shader light cost
    const halo = new THREE.Mesh(
      new THREE.RingGeometry(0.18, 0.24, 16),
      new THREE.MeshBasicMaterial({
        color:
          id === 'aptKey'
            ? 0xfacc15
            : id === 'cutters'
              ? 0xfb923c
              : id === 'intercomChip'
                ? 0x38bdf8
                : id === 'coatReceipt'
                  ? 0xfbbf24
                  : 0x34d399,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.72,
      })
    );
    halo.rotation.x = -Math.PI / 2;
    halo.position.y = -0.02;
    mesh.add(halo);
    scene.add(mesh);
    pickups.push({ id, name, shortName, mesh, collected: false, baseY: pos.y });
  };

  // Item 1: Brass Key (on Bedroom nightstand)
  const keyGroup = new THREE.Group();
  const keyMat = new THREE.MeshStandardMaterial({ color: 0xf0c243, roughness: 0.25, metalness: 0.92, emissive: 0x5c4200, emissiveIntensity: 0.5 });
  const keyRing = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.024, 8, 16), keyMat);
  keyRing.rotation.x = Math.PI / 2;
  const keyShaft = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.028, 0.045), keyMat);
  keyShaft.position.x = 0.18;
  const keyTooth = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.028, 0.09), keyMat);
  keyTooth.position.set(0.25, 0, 0.055);
  keyGroup.add(keyRing, keyShaft, keyTooth);
  makePickup('aptKey', 'Ключ от квартиры', 'Ключ', new THREE.Vector3(-5.82, 0.72, -9.96), keyGroup);

  // Item 2: Bolt Cutters (on Kitchen Table)
  const cuttersGroup = new THREE.Group();
  const gripMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.55, emissive: 0x451a03, emissiveIntensity: 0.45 });
  for (const s of [-1, 1] as const) {
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, 0.34), gripMat);
    handle.position.set(s * 0.055, 0, 0.08);
    handle.rotation.y = s * 0.18;
    const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.03, 0.16), metalMat);
    jaw.position.set(s * 0.025, 0, -0.14);
    jaw.rotation.y = s * -0.2;
    cuttersGroup.add(handle, jaw);
  }
  makePickup('cutters', 'Кусачки (для цепочки)', 'Кусачки', new THREE.Vector3(-3.65, 0.9, -2.02), cuttersGroup);

  // Item 3: Intercom RFID Chip (on Aunt Galya's sideboard inside Neighbor Apt кв. 46!)
  const chipGroup = new THREE.Group();
  const chipMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.3, metalness: 0.4, emissive: 0x0369a1, emissiveIntensity: 0.75 });
  const chipDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.04, 18), chipMat);
  const chipRing = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.015, 8, 16), metalMat);
  chipRing.rotation.x = Math.PI / 2;
  chipRing.position.y = 0.022;
  chipGroup.add(chipDisc, chipRing);
  makePickup('intercomChip', 'Чип домофона (у тёти Гали)', 'Чип', new THREE.Vector3(-8.2, 1.05, 1.05), chipGroup);

  // Secret Item 4: Coat Receipt (on living room coffee table — unlocks Ending 2!)
  const receiptGroup = new THREE.Group();
  const receiptPaperMat = new THREE.MeshStandardMaterial({
    color: 0xfbf7ed,
    roughness: 0.75,
    emissive: 0x5c3e08,
    emissiveIntensity: 0.35,
  });
  const receiptSheet = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.012, 0.28), receiptPaperMat);
  const receiptStamp = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.016, 0.045),
    new THREE.MeshBasicMaterial({ color: 0xef4444 })
  );
  receiptStamp.position.set(0, 0.002, 0.07);
  receiptGroup.add(receiptSheet, receiptStamp);
  makePickup('coatReceipt', 'Чек на пальто · 1 990 ₽', 'Чек', new THREE.Vector3(4.72, 0.61, -9.85), receiptGroup);

  // Secret Item 5: Warm Shawarma (real 3D shawarma.fbx swaps onto this anchor!)
  const shawarmaGroup = new THREE.Group();
  const lavashMat = new THREE.MeshStandardMaterial({
    color: 0xe6c796,
    roughness: 0.82,
    emissive: 0x164e32,
    emissiveIntensity: 0.35,
  });
  const foilMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.25, metalness: 0.85 });
  const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.05, 0.28, 12), lavashMat);
  roll.rotation.z = Math.PI / 2 - 0.18;
  const foil = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.054, 0.12, 12), foilMat);
  foil.rotation.z = Math.PI / 2 - 0.18;
  foil.position.set(-0.08, -0.014, 0);
  shawarmaGroup.add(roll, foil);
  shawarmaAnchor = shawarmaGroup;
  makePickup('shawarma', 'Тёплая шаурма у метро', 'Шаурма', new THREE.Vector3(-6.22, 0.99, -4.68), shawarmaGroup);

  // =========================================================
  // 4.5 STORY NOTES & FUNNY MOSCOW EASTER EGGS (zero PointLights!)
  // =========================================================
  const notePaperMat = new THREE.MeshStandardMaterial({
    color: 0xfef9e7,
    roughness: 0.82,
    emissive: 0x6b5317,
    emissiveIntensity: 0.42,
  });
  const noteTapeMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });

  const addNoteMesh = (x: number, y: number, z: number, rotX: number, rotY: number, rotZ = 0) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.set(rotX, rotY, rotZ);
    const sheet = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.008, 0.16), notePaperMat);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.01, 0.025), noteTapeMat);
    strip.position.set(0, 0.002, -0.068);
    g.add(sheet, strip);
    scene.add(g);
    return g;
  };

  loreSpots.push({
    id: 'note_bedroom',
    label: 'Прочитать записку на столе',
    title: 'Записка от Андрея (1/5)',
    text: '«Брат, уходить запрещено. Чай уже заварил (без сахара). Пока не скажешь, что моё твидовое пальто — чисто имба, ключи не отдам!» (Подсказка: из спальни теперь есть вторая дверь прямо на кухню!)',
    isNote: true,
    read: false,
    pos: new THREE.Vector3(-2.45, 0.79, -12.35),
    mesh: addNoteMesh(-2.45, 0.79, -12.35, 0, 0.18),
  });

  loreSpots.push({
    id: 'note_living',
    label: 'Прочитать список на стенке',
    title: 'Распорядок дня (2/5)',
    text: '1) Смотреть в зеркало в пальто — 40 мин. 2) Доказать соседу, что чёрная бирка — это дизайнерский ход. 3) Никого не выпускать до метро «Текстильщики». P.S. Чек выкинуть…',
    isNote: true,
    read: false,
    pos: new THREE.Vector3(0.65, 0.9, -12.26),
    mesh: addNoteMesh(0.65, 0.9, -12.26, 0, -0.08),
  });

  loreSpots.push({
    id: 'note_kitchen',
    label: 'Прочитать магнитную записку',
    title: 'С холодильника «Минск» (3/5)',
    text: '«Плов кончился ещё в среду. Сметану не трогать — это антиквариат 2019 года. Шаурму у метро взял на чёрный день. Кстати, если подойдёшь с ней — может и подобрею.»',
    isNote: true,
    read: false,
    pos: new THREE.Vector3(-5.78, 1.56, -1.24),
    mesh: addNoteMesh(-5.78, 1.56, -1.24, Math.PI / 2, Math.PI / 2, 0.06),
  });

  loreSpots.push({
    id: 'note_apt46',
    label: 'Записка тёти Гали',
    title: 'Кв. 46 · Тётя Галя (4/5)',
    text: '«Голубчик, запасной чип от домофона лежит на серванте. Андрюша опять с ума сошёл со своим пальто из Люблино — я ему сказала, что у меня на даче пугало моднее, вот он и дуется!»',
    isNote: true,
    read: false,
    pos: new THREE.Vector3(-9.35, 0.79, 3.45),
    mesh: addNoteMesh(-9.35, 0.79, 3.45, 0, -0.22),
  });

  loreSpots.push({
    id: 'note_apt48',
    label: 'Записка Саши',
    title: 'Кв. 48 · Саша «Геймер» (5/5)',
    text: '«Если встретишь Андрея — не спорь про бирку. Я вчера пробовал. Пришлось откупиться Дошираком и дать пройти уровень в Тетрисе. Кстати, во дворе кто-то Mustang припарковал!»',
    isNote: true,
    read: false,
    pos: new THREE.Vector3(9.1, 0.79, 1.48),
    mesh: addNoteMesh(9.1, 0.79, 1.48, 0, 0.14),
  });

  loreSpots.push({
    id: 'easter_rug',
    label: 'Пощупать ковёр на стене',
    title: 'Советский ковёр (1984)',
    text: 'Пахнет детством, пылью и неизбежностью. Говорят, если смотреть на узор 10 минут — можно услышать, как сосед сверху роняет гантелю.',
    isNote: false,
    read: false,
    pos: new THREE.Vector3(6.65, 1.5, -10.1),
  });

  loreSpots.push({
    id: 'easter_fridge',
    label: 'Заглянуть в холодильник «Минск»',
    title: 'Холодильник «Минск»',
    text: 'Внутри: пол-лимона с характером, кетчуп «Балтимор» и банка со сметаной 2019 года. Дверь захлопнулась ТАК громко, что Андрей услышал!',
    isNote: false,
    read: false,
    noisy: true,
    pos: new THREE.Vector3(-5.7, 1.15, -1.0),
  });

  loreSpots.push({
    id: 'easter_mirror',
    label: 'Посмотреться в зеркало',
    title: 'Трезвый взгляд',
    text: 'Ты выглядишь уставшим. Голос в голове шепчет: «Купи твидовое пальто с чёрной биркой по акции за 1 990 ₽ — говорят, молодит.»',
    isNote: false,
    read: false,
    pos: new THREE.Vector3(6.55, 1.55, -2.2),
  });

  loreSpots.push({
    id: 'easter_elevator',
    label: 'Нажать кнопку лифта',
    title: 'Лифт подъезда',
    text: 'Кнопка задорно пискнула, но табло упрямо горит красным. Лифт застрял между 3 и 4 этажом ещё при Лужкове — только пешком!',
    isNote: false,
    read: false,
    noisy: true,
    pos: new THREE.Vector3(-5.05, 1.28, 3.15),
  });

  loreSpots.push({
    id: 'easter_board',
    label: 'Прочитать доску объявлений',
    title: 'Объявление подъезда',
    text: '«Куплю гараж, продам пианино. ВНИМАНИЕ: запасной чип от домофона VIZIT у тёти Гали в кв. 46 (слева)!»',
    isNote: false,
    read: false,
    pos: new THREE.Vector3(-2.9, 1.52, 9.2),
  });

  loreSpots.push({
    id: 'note_apt44',
    label: 'Прочитать записку на верстаке',
    title: 'Записка #6 (Кв. 44 — Дядя Коля)',
    text: '«Ключ от подвала потерял, но болторез отдал соседу в 47-ю. А на дворе опять Capital Group светит ярче солнца!»',
    isNote: true,
    read: false,
    pos: new THREE.Vector3(-13.35, 1.0, -5.8),
  });

  loreSpots.push({
    id: 'note_apt45',
    label: 'Прочитать письмо на столе',
    title: 'Записка #7 (Кв. 45 — Хрущёвка)',
    text: '«Сдаю комнату в стиле 90-х, обои с историей, вид во двор. Андрей приходил смотреть — не снял пальто даже на кухне.»',
    isNote: true,
    read: false,
    pos: new THREE.Vector3(-13.8, 0.85, 2.2),
  });

  loreSpots.push({
    id: 'note_apt49',
    label: 'Прочитать заметку в евроремонте',
    title: 'Записка #8 (Кв. 49 — Евроремонт)',
    text: '«Дизайнеры обещали скандинавский минимализм, а в итоге слышно, как Саша за стеной рубится в тетрис до трёх ночи.»',
    isNote: true,
    read: false,
    pos: new THREE.Vector3(14.0, 0.85, 2.0),
  });

  loreSpots.push({
    id: 'note_apt50',
    label: 'Прочитать блокнот на столике',
    title: 'Записка #9 (Кв. 50 — Студия)',
    text: '«До метро 4 минуты двором через ворота. Главное — не смотреть на твидовое пальто и не спорить про цену бирки.»',
    isNote: true,
    read: false,
    pos: new THREE.Vector3(11.1, 0.65, -4.6),
  });

  loreSpots.push({
    id: 'note_apt51',
    label: 'Прочитать записку в «Бригантине»',
    title: 'Записка #10 (Кв. 51 — Бригантина)',
    text: '«Перепланировка по проекту Василия: проход открыли прямо к паркетной и в студию 5. Лишь бы Андрей сюда не забрёл.»',
    isNote: true,
    read: false,
    pos: new THREE.Vector3(-22.0, 0.85, 2.0),
  });

  loreSpots.push({
    id: 'note_apt52',
    label: 'Прочитать записку на столике',
    title: 'Записка #11 (Кв. 52 — Винный шкаф)',
    text: '«Дядя Коля прорубил дверь из мастерской — теперь тут тихий кабинет и полка с коллекционными этикетками.»',
    isNote: true,
    read: false,
    pos: new THREE.Vector3(-16.0, 0.85, -1.3),
  });

  loreSpots.push({
    id: 'note_apt53',
    label: 'Прочитать записку на столе',
    title: 'Записка #12 (Кв. 53 — Паркетная)',
    text: '«Свежий паркет скрипит громче, чем в кв. 47. Зато здесь можно спокойно перевести дух от погони.»',
    isNote: true,
    read: false,
    pos: new THREE.Vector3(-24.2, 0.85, -1.3),
  });

  loreSpots.push({
    id: 'note_apt54',
    label: 'Прочитать заметку у входа',
    title: 'Записка #13 (Кв. 54 — Айтишник)',
    text: '«Два монитора, механика и ни одного ценника на одежде. Настоящий рай на этаже.»',
    isNote: true,
    read: false,
    pos: new THREE.Vector3(24.0, 0.85, 2.0),
  });

  loreSpots.push({
    id: 'note_apt55',
    label: 'Прочитать записку в лофте',
    title: 'Записка #14 (Кв. 55 — Лофт)',
    text: '«Полный комплект кухни, света и текстур — 492 тысячи полигонов бережно уложены для плавной игры в браузере.»',
    isNote: true,
    read: false,
    pos: new THREE.Vector3(16.0, 0.85, -1.3),
  });

  loreSpots.push({
    id: 'note_apt56',
    label: 'Прочитать записку на тумбе',
    title: 'Записка #15 (Кв. 56 — Уют 01)',
    text: '«Дальний восточный угол этажа. Если кто-то ищет секретный маршрут, вы дошли до самого конца крыла.»',
    isNote: true,
    read: false,
    pos: new THREE.Vector3(26.0, 0.85, -1.3),
  });

  loreSpots.push({
    id: 'note_apt57',
    label: 'Прочитать записку в студии 5',
    title: 'Записка #16 (Кв. 57 — Студия 5)',
    text: '«Четырнадцать квартир на одном этаже в Текстильщиках — рекорд дома. Осталось только добежать до метро!»',
    isNote: true,
    read: false,
    pos: new THREE.Vector3(-32.0, 0.85, 2.0),
  });

  // =========================================================
  // 5. DOORWAY-CONNECTED NAVIGATION GRAPH (BFS PATHFINDING!)
  // =========================================================
  // Includes bedroom↔kitchen stealth loop + stairwell + кв. 46 + кв. 48 + courtyard!
  const navNodes: NavNode[] = [
    { id: 'bedroom_center', x: -3.6, z: -9.8, neighbors: [1, 13] },        // 0
    { id: 'door_bedroom', x: -1.5, z: -9.8, neighbors: [0, 2] },           // 1
    { id: 'living_center', x: 2.8, z: -9.8, neighbors: [1, 3] },            // 2
    { id: 'door_living', x: 2.2, z: -7.0, neighbors: [2, 4] },             // 3
    { id: 'hallway_center', x: 2.2, z: -3.5, neighbors: [3, 5, 7] },       // 4
    { id: 'door_kitchen', x: -1.5, z: -3.5, neighbors: [4, 6] },           // 5
    { id: 'kitchen_center', x: -4.25, z: -4.5, neighbors: [5, 13] },       // 6
    { id: 'hallway_door', x: 0.9, z: -1.6, neighbors: [4, 8] },            // 7
    { id: 'door_apt_front', x: 0.9, z: 0.0, neighbors: [7, 9] },           // 8
    { id: 'stairwell_north', x: 0.6, z: 3.4, neighbors: [8, 10] },         // 9
    { id: 'stairwell_south', x: 0.0, z: 5.1, neighbors: [9, 11, 14, 16] }, // 10
    { id: 'door_intercom', x: 0.0, z: 9.5, neighbors: [10, 12] },          // 11
    { id: 'yard_center', x: 0.0, z: 16.5, neighbors: [11] },               // 12
    { id: 'door_bed_kitchen', x: -4.25, z: -7.0, neighbors: [0, 6] },      // 13
    { id: 'door_apt46', x: -5.5, z: 5.1, neighbors: [10, 15] },            // 14
    { id: 'apt46_center', x: -8.6, z: 5.1, neighbors: [14] },              // 15
    { id: 'door_apt48', x: 5.5, z: 5.1, neighbors: [10, 17] },             // 16
    { id: 'apt48_center', x: 8.6, z: 5.1, neighbors: [16] },               // 17
  ];

  // Fair patrol route — starts Andrey in far hallway/living room, giving bedroom player generous breathing room!
  const patrolPoints = [
    new THREE.Vector3(3.6, 0, -3.2),   // Hallway East (far from bedroom)
    new THREE.Vector3(2.8, 0, -9.8),   // Living room center (rug)
    new THREE.Vector3(0.9, 0, -1.6),   // Hallway by front door
    new THREE.Vector3(-4.25, 0, -4.5), // Kitchen center
    new THREE.Vector3(0.6, 0, 3.4),    // Stairwell north (after front door unlocked)
    new THREE.Vector3(-8.6, 0, 5.1),   // Neighbor Apt 46 (after unlocked)
    new THREE.Vector3(8.6, 0, 5.1),    // Neighbor Apt 48 (after unlocked)
    new THREE.Vector3(0.0, 0, 16.5),   // Courtyard center (after intercom unlocked)
  ];

  return {
    colliders,
    doors,
    pickups,
    hideSpots,
    loreSpots,
    tvMesh,
    tvScreenMat,
    tvLight,
    tvInteractCenter: new THREE.Vector3(0.55, 1.0, -8.32),
    flickerLights,
    patrolPoints,
    navNodes,
    playerSpawn: { x: -4.25, z: -10.5, yaw: -Math.PI * 0.65 },
    andreySpawn: { x: 4.1, z: -3.2 },
    yardGatePos: new THREE.Vector3(0, 0, 25.5),
    shawarmaAnchor,
    fallbackCarGroups,
    exteriorGroup,
    elevDoorL,
    elevDoorR,
    elevDisplayTex,
    elevDisplayCtx,
    floorPlaqueTex,
    floorPlaqueCtx,
    elevInteractPos,
    stairUpPos,
    stairDownPos,
    floor1ExitGroup,
    floorWindowGroup,
    floor1OnlyWallCollider,
    aptWingBlockColliders,
  };
}
