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

export interface BuiltWorld {
  colliders: AABB[];
  doors: DoorEntity[];
  pickups: PickupEntity[];
  hideSpots: HideSpotEntity[];
  tvMesh: THREE.Mesh;
  tvScreenMat: THREE.MeshStandardMaterial;
  tvLight: THREE.PointLight;
  tvInteractCenter: THREE.Vector3;
  flickerLights: { light: THREE.PointLight; baseIntensity: number; speed: number }[];
  patrolPoints: THREE.Vector3[];
  playerSpawn: { x: number; z: number; yaw: number };
  andreySpawn: { x: number; z: number };
  yardGatePos: THREE.Vector3;
}

const WALL_H = 3.05;
const WT = 0.24;

export function buildMoscowWorld(scene: THREE.Scene, tex: MoscowTextureSet): BuiltWorld {
  const colliders: AABB[] = [];
  const doors: DoorEntity[] = [];
  const pickups: PickupEntity[] = [];
  const hideSpots: HideSpotEntity[] = [];
  const flickerLights: { light: THREE.PointLight; baseIntensity: number; speed: number }[] = [];

  // Shared materials
  const wallPaperMat = new THREE.MeshStandardMaterial({ map: tex.wallpaper, roughness: 0.92, metalness: 0.0 });
  const stairwellWallMat = new THREE.MeshStandardMaterial({ map: tex.stairwellWall, roughness: 0.85, metalness: 0.02 });
  const parquetMat = new THREE.MeshStandardMaterial({ map: tex.parquet, roughness: 0.62, metalness: 0.05 });
  const kitchenFloorMat = new THREE.MeshStandardMaterial({ map: tex.kitchenTile, roughness: 0.56, metalness: 0.04 });
  const stairwellFloorMat = new THREE.MeshStandardMaterial({ map: tex.stairwellFloor, roughness: 0.84, metalness: 0.02 });
  const ceilingMat = new THREE.MeshStandardMaterial({ map: tex.ceiling, roughness: 0.94, metalness: 0.0 });
  const woodDarkMat = new THREE.MeshStandardMaterial({ map: tex.woodDark, roughness: 0.65, metalness: 0.04 });
  const woodLightMat = new THREE.MeshStandardMaterial({ color: 0x8a6544, roughness: 0.72, metalness: 0.02 });
  const metalDoorMat = new THREE.MeshStandardMaterial({ map: tex.metalDoor, roughness: 0.52, metalness: 0.6 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x5c646d, roughness: 0.42, metalness: 0.8 });
  const whiteEnamelMat = new THREE.MeshStandardMaterial({ color: 0xd8d5c9, roughness: 0.35, metalness: 0.12 });
  const glassGlowMat = new THREE.MeshStandardMaterial({
    color: 0x3b486b,
    emissive: 0x62739f,
    emissiveIntensity: 0.55,
    roughness: 0.18,
  });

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
    mesh.castShadow = true;
    mesh.receiveShadow = true;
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

  const addCeilingLamp = (x: number, z: number, color: number, intensity: number, dist = 10, flicker = false, ceilY = WALL_H) => {
    const socket = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.08, 12), metalMat);
    socket.position.set(x, ceilY - 0.04, z);
    scene.add(socket);

    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 10, 10),
      new THREE.MeshBasicMaterial({ color })
    );
    bulb.position.set(x, ceilY - 0.14, z);
    scene.add(bulb);

    const light = new THREE.PointLight(color, intensity, dist, 1.8);
    light.position.set(x, ceilY - 0.3, z);
    scene.add(light);
    if (flicker) flickerLights.push({ light, baseIntensity: intensity, speed: 3 + Math.random() * 5 });
    return light;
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

    // Door brass/steel handle
    const handleMat = new THREE.MeshStandardMaterial({ color: 0xc5a255, roughness: 0.25, metalness: 0.88 });
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 0.16), handleMat);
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
  // Floors (separated cleanly with tiny non-Z-fighting offset)
  const aptFloor = new THREE.Mesh(new THREE.PlaneGeometry(14, 13), parquetMat);
  aptFloor.rotation.x = -Math.PI / 2;
  aptFloor.position.set(0, 0, -6.5);
  aptFloor.receiveShadow = true;
  scene.add(aptFloor);

  // Kitchen tiled linoleum floor (x: -7..-1.5, z: -7..0)
  const kitFloor = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 7), kitchenFloorMat);
  kitFloor.rotation.x = -Math.PI / 2;
  kitFloor.position.set(-4.25, 0.012, -3.5);
  kitFloor.receiveShadow = true;
  scene.add(kitFloor);

  // Apartment Ceiling
  const aptCeil = new THREE.Mesh(new THREE.PlaneGeometry(14.2, 13.2), ceilingMat);
  aptCeil.rotation.x = Math.PI / 2;
  aptCeil.position.set(0, WALL_H, -6.5);
  scene.add(aptCeil);

  // Outer apartment walls
  addBoxWall(-7, -6.5, WT, 13.2, wallPaperMat); // West
  addBoxWall(7, -6.5, WT, 13.2, wallPaperMat);  // East
  addBoxWall(0, -13, 14.2, WT, wallPaperMat);   // North

  // South wall dividing Apartment & Stairwell (doorway gap x: 0.2..1.6)
  addBoxWall(-3.4, 0, 7.2, WT, wallPaperMat);
  addBoxWall(4.3, 0, 5.4, WT, wallPaperMat);
  addBoxWall(0.9, 0, 1.4, WT, wallPaperMat, WALL_H - 2.25, 2.25); // lintel over front door

  // Interior walls
  // Divider between Bedroom/Kitchen (west) and Living/Hall (east) at x = -1.5
  addBoxWall(-1.5, -11.75, WT, 2.5, wallPaperMat); // north stub
  addBoxWall(-1.5, -9.8, WT, 1.4, wallPaperMat, WALL_H - 2.25, 2.25); // lintel bedroom door (-10.5..-9.1)
  addBoxWall(-1.5, -6.65, WT, 4.9, wallPaperMat);  // middle solid wall (-9.1..-4.2)
  addBoxWall(-1.5, -3.5, WT, 1.4, wallPaperMat, WALL_H - 2.25, 2.25); // lintel kitchen door (-4.2..-2.8)
  addBoxWall(-1.5, -1.4, WT, 2.8, wallPaperMat);   // south stub

  // Divider between Bedroom & Kitchen (z = -7, x: -7..-1.5)
  addBoxWall(-4.25, -7, 5.5, WT, wallPaperMat);

  // Divider between Living Room & Hallway (z = -7, x: -1.5..+7, door gap x: 1.5..2.9)
  addBoxWall(0, -7, 3.0, WT, wallPaperMat);
  addBoxWall(2.2, -7, 1.4, WT, wallPaperMat, WALL_H - 2.25, 2.25); // lintel living door
  addBoxWall(4.95, -7, 4.1, WT, wallPaperMat);

  // Apartment Swing Doors
  addSwingDoor('door_bedroom', 'Дверь спальни', -1.5, -10.5, 1.4, 'z', -Math.PI * 0.56, woodDarkMat);
  addSwingDoor('door_living', 'Дверь гостиной', 1.5, -7, 1.4, 'x', Math.PI * 0.56, woodDarkMat);
  addSwingDoor('door_kitchen', 'Дверь кухни', -1.5, -4.2, 1.4, 'z', Math.PI * 0.56, woodDarkMat);
  addSwingDoor('door_apt_front', 'Входная дверь кв. 47', 0.2, 0, 1.4, 'x', Math.PI * 0.62, metalDoorMat, 'aptFront');

  // Ceiling Lamps inside Apartment (warm dim Soviet bulbs)
  addCeilingLamp(-4.2, -10, 0xffd28a, 14, 11, false);  // Bedroom
  addCeilingLamp(2.8, -10, 0xffcb78, 16, 12, true);    // Living room (subtle flicker!)
  addCeilingLamp(-4.2, -3.5, 0xffe4b3, 13, 10, false); // Kitchen
  addCeilingLamp(2.0, -3.5, 0xffbd6b, 12, 10, true);   // Hallway

  // Glowing Evening Windows (North wall)
  for (const wx of [-4.4, 2.8]) {
    addDecor(wx, 1.65, -12.84, 2.0, 1.4, 0.08, glassGlowMat, false);
    // Radiator under window
    addDecor(wx, 0.42, -12.74, 1.5, 0.55, 0.14, whiteEnamelMat, false);
  }

  // --- BEDROOM PROPS (Start Room: x -7..-1.5, z -13..-7) ---
  // Iron bed with Soviet blanket (Hiding spot #1: Under Bed)
  addDecor(-5.6, 0.34, -11.4, 2.1, 0.18, 1.25, new THREE.MeshStandardMaterial({ color: 0x5c342e, roughness: 0.9 }), true);
  addDecor(-6.6, 0.52, -11.4, 0.12, 1.04, 1.28, metalMat, false);
  addDecor(-4.6, 0.42, -11.4, 0.12, 0.84, 1.28, metalMat, false);
  addDecor(-6.15, 0.5, -11.4, 0.45, 0.18, 0.72, new THREE.MeshStandardMaterial({ color: 0xd9d2c5, roughness: 0.95 }), false);

  // Nightstand
  addDecor(-5.9, 0.32, -9.8, 0.55, 0.64, 0.48, woodLightMat, true);

  // Classic Soviet Wardrobe «Шкаф» (Hiding spot #2!)
  const wardrobe = addDecor(-6.35, 1.08, -8.1, 0.85, 2.16, 1.5, woodDarkMat, true);
  hideSpots.push({
    id: 'hide_wardrobe',
    label: 'шкаф',
    mesh: wardrobe,
    hidePos: new THREE.Vector3(-5.7, 1.38, -8.1),
    hideYaw: -Math.PI / 2,
    exitPos: new THREE.Vector3(-5.1, 0, -8.1),
    interactCenter: new THREE.Vector3(-5.85, 1.2, -8.1),
  });

  // Hide under bed interaction
  const bedTrigger = addDecor(-5.5, 0.25, -10.8, 1.6, 0.4, 0.3, new THREE.MeshBasicMaterial({ visible: false }), false);
  hideSpots.push({
    id: 'hide_bed',
    label: 'кровать',
    mesh: bedTrigger,
    hidePos: new THREE.Vector3(-5.5, 0.42, -11.35),
    hideYaw: 0,
    exitPos: new THREE.Vector3(-5.5, 0, -10.35),
    interactCenter: new THREE.Vector3(-5.5, 0.45, -10.8),
  });

  // --- LIVING ROOM PROPS (x -1.5..+7, z -13..-7) ---
  // Iconic Soviet Wall Carpet («Ковёр на стене»)
  const rugMat = new THREE.MeshStandardMaterial({ map: tex.rug, roughness: 0.95 });
  const wallRug = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.0), rugMat);
  wallRug.position.set(6.85, 1.6, -10.1);
  wallRug.rotation.y = -Math.PI / 2;
  scene.add(wallRug);

  // Sofa against wall rug
  const sofaMat = new THREE.MeshStandardMaterial({ color: 0x6b2f2a, roughness: 0.9 });
  addDecor(6.1, 0.32, -10.1, 1.1, 0.64, 2.4, sofaMat, true);
  addDecor(6.55, 0.72, -10.1, 0.25, 0.56, 2.4, sofaMat, false);

  // Coffee table
  addDecor(4.3, 0.28, -10.1, 0.9, 0.56, 1.35, woodLightMat, true);

  // Old Soviet Wall Cabinet («Стенка»)
  addDecor(0.6, 1.05, -12.45, 2.8, 2.1, 0.62, woodDarkMat, true);

  // Interactive Old CRT TV on stand (distraction lure!)
  addDecor(0.8, 0.36, -8.1, 0.95, 0.72, 0.58, woodDarkMat, true);
  addDecor(0.8, 0.98, -8.1, 0.72, 0.56, 0.48, new THREE.MeshStandardMaterial({ color: 0x3b3835, roughness: 0.7 }), false);
  const tvScreenMat = new THREE.MeshStandardMaterial({
    color: 0x161b22,
    emissive: 0x7cb8ff,
    emissiveIntensity: 0,
    roughness: 0.22,
  });
  const tvMesh = addDecor(0.8, 1.0, -8.35, 0.54, 0.42, 0.04, tvScreenMat, false);
  const tvLight = new THREE.PointLight(0x8dc2ff, 0, 8, 1.8);
  tvLight.position.set(0.8, 1.05, -8.8);
  scene.add(tvLight);

  // --- KITCHEN PROPS (x -7..-1.5, z -7..0) ---
  // Soviet enamel fridge
  addDecor(-6.25, 0.92, -1.0, 0.85, 1.84, 0.82, whiteEnamelMat, true);
  // Kitchen counter + gas stove
  addDecor(-6.35, 0.44, -4.6, 0.78, 0.88, 2.4, whiteEnamelMat, true);
  addDecor(-6.35, 0.89, -4.2, 0.66, 0.05, 0.66, new THREE.MeshStandardMaterial({ color: 0x1f2226, roughness: 0.4, metalness: 0.6 }), false);
  // Kitchen Table
  addDecor(-3.8, 0.4, -2.1, 1.25, 0.8, 0.95, woodLightMat, true);
  // Stools
  addDecor(-3.1, 0.24, -1.4, 0.36, 0.48, 0.36, woodDarkMat, false);
  addDecor(-4.6, 0.24, -2.8, 0.36, 0.48, 0.36, woodDarkMat, false);

  // --- HALLWAY PROPS (x -1.5..+7, z -7..0) ---
  // Shoe rack + coat hooks + apartment number plate
  addDecor(5.8, 0.38, -2.2, 0.62, 0.76, 1.6, woodDarkMat, true);
  addDecor(6.8, 1.55, -2.2, 0.08, 1.15, 0.75, metalMat, false); // tall mirror frame
  addDecor(5.5, 1.45, -0.25, 0.65, 0.75, 0.24, metalMat, false); // electrical box

  // =========================================================
  // 2. TYPICAL MOSCOW STAIRWELL / ПОДЪЕЗД (x: -4.5..+4.5, z: 0..+9.5)
  // =========================================================
  const stairFloor = new THREE.Mesh(new THREE.PlaneGeometry(9.2, 9.8), stairwellFloorMat);
  stairFloor.rotation.x = -Math.PI / 2;
  stairFloor.position.set(0, 0, 4.75);
  stairFloor.receiveShadow = true;
  scene.add(stairFloor);

  const stairCeil = new THREE.Mesh(new THREE.PlaneGeometry(9.2, 9.8), ceilingMat);
  stairCeil.rotation.x = Math.PI / 2;
  stairCeil.position.set(0, 3.25, 4.75);
  scene.add(stairCeil);

  addBoxWall(-4.5, 4.75, WT, 9.6, stairwellWallMat, 3.25); // West
  addBoxWall(4.5, 4.75, WT, 9.6, stairwellWallMat, 3.25);  // East

  // South stairwell exterior wall with intercom door (gap x: -0.8..+0.8)
  addBoxWall(-2.65, 9.5, 3.7, WT, stairwellWallMat, 3.25);
  addBoxWall(2.65, 9.5, 3.7, WT, stairwellWallMat, 3.25);
  addBoxWall(0, 9.5, 1.6, WT, stairwellWallMat, 1.0, 2.25);

  // Heavy entrance stairwell door + «VIZIT» Intercom Panel
  addSwingDoor('door_intercom', 'Дверь подъезда (Домофон)', -0.8, 9.5, 1.6, 'x', -Math.PI * 0.62, metalDoorMat, 'intercom');

  const vizitMat = new THREE.MeshStandardMaterial({ map: tex.vizitPanel, emissive: 0x3b1111, emissiveIntensity: 0.45, roughness: 0.35 });
  const vizitMesh = addDecor(1.22, 1.38, 9.36, 0.24, 0.34, 0.06, vizitMat, false);
  const vizitGlow = new THREE.PointLight(0xff3b30, 1.2, 3.2, 2);
  vizitGlow.position.set(1.22, 1.38, 9.15);
  scene.add(vizitGlow);
  void vizitMesh;

  // Classic Moscow stairwell props: Elevator doors, Mailboxes, Trash chute, Railings
  addDecor(-4.26, 1.12, 3.6, 0.16, 2.24, 1.5, metalMat, false); // Elevator door
  addDecor(-4.26, 1.35, 6.9, 0.22, 1.1, 1.5, new THREE.MeshStandardMaterial({ color: 0x344e5e, roughness: 0.55, metalness: 0.45 }), false); // Mailboxes
  addDecor(4.2, 1.25, 2.8, 0.34, 2.5, 0.6, metalMat, true); // Trash chute pipe
  addDecor(3.75, 0.9, 6.8, 0.72, 1.8, 0.95, new THREE.MeshStandardMaterial({ color: 0x4d6058, roughness: 0.75 }), true); // Green utility cabinet

  // Cool fluorescent stairwell lamps
  addCeilingLamp(0, 2.6, 0xd8eadf, 13, 10, true, 3.25);
  addCeilingLamp(0, 7.2, 0xe8efe4, 12, 10, false, 3.25);

  // =========================================================
  // 3. EVENING MOSCOW COURTYARD / ДВОР (x: -16..+16, z: 9.5..+30)
  // =========================================================
  const yardGround = new THREE.Mesh(
    new THREE.PlaneGeometry(80, 70),
    new THREE.MeshStandardMaterial({ map: tex.asphalt, roughness: 0.78, metalness: 0.08 })
  );
  yardGround.rotation.x = -Math.PI / 2;
  yardGround.position.set(0, -0.02, 26);
  yardGround.receiveShadow = true;
  scene.add(yardGround);

  // Concrete courtyard sidewalk apron outside stairwell
  const apron = new THREE.Mesh(
    new THREE.BoxGeometry(14, 0.06, 4),
    new THREE.MeshStandardMaterial({ color: 0x62616a, roughness: 0.92 })
  );
  apron.position.set(0, 0.01, 11.4);
  apron.receiveShadow = true;
  scene.add(apron);

  // Surrounding 9-story Soviet panel apartment blocks (natural perimeter!)
  const facadeMat = new THREE.MeshStandardMaterial({ map: tex.panelFacade, roughness: 0.88, metalness: 0.04 });
  addDecor(-22, 11, 20, 10, 22, 34, facadeMat, true);
  addDecor(22, 11, 20, 10, 22, 34, facadeMat, true);
  addDecor(0, 11, 40, 44, 22, 10, facadeMat, true);
  // Own building exterior facade flanking the stairwell exit
  addBoxWall(-11, 9.6, 13, 0.4, facadeMat, 22, 0, false);
  addBoxWall(11, 9.6, 13, 0.4, facadeMat, 22, 0, false);

  // Courtyard fence & glowing Escape Gate to Metro «Текстильщики»
  const fenceMat = new THREE.MeshStandardMaterial({ color: 0x262933, roughness: 0.55, metalness: 0.75 });
  addDecor(-8.6, 1.0, 25.5, 13.6, 2.0, 0.2, fenceMat, true);
  addDecor(8.6, 1.0, 25.5, 13.6, 2.0, 0.2, fenceMat, true);
  // Gate pillars
  addDecor(-1.8, 1.35, 25.5, 0.42, 2.7, 0.42, metalMat, true);
  addDecor(1.8, 1.35, 25.5, 0.42, 2.7, 0.42, metalMat, true);
  addSwingDoor('door_yard_gate', 'Калитка к метро «Текстильщики»', -1.6, 25.5, 3.2, 'x', -Math.PI * 0.55, fenceMat, 'yardGate');

  // Glowing purple Moscow Metro «М» beacon beyond the exit gate!
  const metroPole = addDecor(0, 2.6, 29.5, 0.16, 5.2, 0.16, metalMat, false);
  const metroSign = new THREE.Mesh(
    new THREE.CircleGeometry(0.95, 24),
    new THREE.MeshBasicMaterial({ color: 0xa855f7 })
  );
  metroSign.position.set(0, 5.1, 29.4);
  metroSign.rotation.y = Math.PI;
  scene.add(metroSign);
  const metroGlow = new THREE.PointLight(0xc084fc, 18, 18, 1.5);
  metroGlow.position.set(0, 4.9, 27.6);
  scene.add(metroGlow);
  void metroPole;

  // Streetlamps casting warm orange autumn light across the wet asphalt
  for (const [lx, lz] of [[-5.2, 16], [5.2, 16], [-6.0, 23.2], [6.0, 23.2]] as const) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 5.4, 8), metalMat);
    pole.position.set(lx, 2.7, lz);
    scene.add(pole);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 10), new THREE.MeshBasicMaterial({ color: 0xffc66e }));
    bulb.position.set(lx, 5.35, lz);
    scene.add(bulb);
    const sl = new THREE.PointLight(0xffb454, 16, 16, 1.5);
    sl.position.set(lx, 4.9, lz);
    scene.add(sl);
  }

  // Autumn Birch trees
  const birchBark = new THREE.MeshStandardMaterial({ color: 0xded9cf, roughness: 0.92 });
  const birchLeaves = new THREE.MeshStandardMaterial({ color: 0xc97b1e, roughness: 0.9 });
  for (const [bx, bz] of [[-8.5, 14.5], [8.5, 14.5], [-10.5, 21], [10.5, 21]] as const) {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 4.4, 8), birchBark);
    trunk.position.set(bx, 2.2, bz);
    scene.add(trunk);
    const crown = new THREE.Mesh(new THREE.SphereGeometry(1.85, 10, 8), birchLeaves);
    crown.scale.set(1, 1.25, 1);
    crown.position.set(bx, 5.1, bz);
    scene.add(crown);
  }

  // Courtyard green/wood benches
  const benchGreen = new THREE.MeshStandardMaterial({ color: 0x1c693c, roughness: 0.78 });
  for (const [bx, bz] of [[-4.2, 13.6], [4.2, 13.6]] as const) {
    addDecor(bx, 0.44, bz, 1.8, 0.1, 0.52, benchGreen, true);
    addDecor(bx, 0.76, bz + 0.22, 1.8, 0.36, 0.08, benchGreen, false);
  }

  // Parked retro Moscow sedans (natural visual depth in yard)
  const carColors = [0x992626, 0x2c4b75];
  [[-9.5, 18.5], [9.5, 18.5]].forEach(([cx, cz], idx) => {
    const bodyMat = new THREE.MeshStandardMaterial({ color: carColors[idx], roughness: 0.38, metalness: 0.45 });
    addDecor(cx, 0.65, cz, 2.0, 0.72, 4.2, bodyMat, true);
    addDecor(cx, 1.25, cz - 0.15, 1.72, 0.55, 2.1, bodyMat, false);
  });

  // =========================================================
  // 4. ESCAPE PICKUP ITEMS (with clear warm readability!)
  // =========================================================
  const makePickup = (id: ItemId, name: string, shortName: string, pos: THREE.Vector3, mesh: THREE.Group) => {
    mesh.position.copy(pos);
    // Subtle diegetic glint light so key items are readable in moody rooms
    const glint = new THREE.PointLight(
      id === 'aptKey' ? 0xfacc15 : id === 'cutters' ? 0xfb923c : 0x38bdf8,
      1.8,
      2.6,
      2
    );
    glint.position.set(0, 0.16, 0);
    mesh.add(glint);
    scene.add(mesh);
    pickups.push({ id, name, shortName, mesh, collected: false, baseY: pos.y });
  };

  // Item 1: Brass Apartment Key (on Bedroom nightstand — super quick first discovery!)
  const keyGroup = new THREE.Group();
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xf0c243, roughness: 0.25, metalness: 0.92, emissive: 0x5c4200, emissiveIntensity: 0.5 });
  const keyRing = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.024, 8, 16), brassMat);
  keyRing.rotation.x = Math.PI / 2;
  const keyShaft = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.028, 0.045), brassMat);
  keyShaft.position.x = 0.18;
  const keyTooth = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.028, 0.09), brassMat);
  keyTooth.position.set(0.25, 0, 0.055);
  keyGroup.add(keyRing, keyShaft, keyTooth);
  makePickup('aptKey', 'Ключ от квартиры', 'Ключ', new THREE.Vector3(-5.9, 0.72, -9.8), keyGroup);

  // Item 2: Bolt Cutters / Кусачки (on Kitchen Table)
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
  makePickup('cutters', 'Кусачки (для цепочки)', 'Кусачки', new THREE.Vector3(-3.8, 0.88, -2.1), cuttersGroup);

  // Item 3: Intercom RFID Chip / Таблетка (on top of mailboxes/cabinet in stairwell OR coffee table!)
  const chipGroup = new THREE.Group();
  const chipMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.3, metalness: 0.4, emissive: 0x0369a1, emissiveIntensity: 0.75 });
  const chipDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.04, 18), chipMat);
  const chipRing = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.015, 8, 16), metalMat);
  chipRing.rotation.x = Math.PI / 2;
  chipRing.position.y = 0.022;
  chipGroup.add(chipDisc, chipRing);
  // Placed right on top of the green utility cabinet in stairwell (tense!)
  makePickup('intercomChip', 'Чип домофона', 'Чип', new THREE.Vector3(3.75, 1.88, 6.8), chipGroup);

  // Andrey Patrol Waypoints spanning Living Room -> Hallway -> Kitchen -> Bedroom -> Stairwell
  const patrolPoints = [
    new THREE.Vector3(3.8, 0, -9.8),   // Living room center
    new THREE.Vector3(2.2, 0, -5.2),   // Hallway
    new THREE.Vector3(-3.2, 0, -3.5),  // Kitchen
    new THREE.Vector3(2.2, 0, -3.0),   // Front door area
    new THREE.Vector3(-3.2, 0, -9.8),  // Bedroom doorway
    new THREE.Vector3(0.0, 0, 3.8),    // Stairwell landing
    new THREE.Vector3(0.0, 0, 7.6),    // Stairwell intercom area
  ];

  return {
    colliders,
    doors,
    pickups,
    hideSpots,
    tvMesh,
    tvScreenMat,
    tvLight,
    tvInteractCenter: new THREE.Vector3(0.8, 1.0, -8.35),
    flickerLights,
    patrolPoints,
    playerSpawn: { x: -3.2, z: -11.4, yaw: -Math.PI * 0.18 },
    andreySpawn: { x: 4.1, z: -10.2 },
    yardGatePos: new THREE.Vector3(0, 0, 25.5),
  };
}
