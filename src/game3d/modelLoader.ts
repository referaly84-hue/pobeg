import * as THREE from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export interface ExternalModelsContext {
  scene: THREE.Scene;
  exteriorGroup: THREE.Group;
  isSoftwareGl: boolean;
  isMobile: boolean;
  maxAniso: number;
  shawarmaAnchor?: THREE.Group;
  fallbackCarGroups: THREE.Group[];
  disposed: () => boolean;
}

function groundAndScale(obj: THREE.Object3D, targetMaxDim: number): THREE.Box3 {
  obj.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(obj);
  const size = box.getSize(new THREE.Vector3());
  const maxDim = Math.max(size.x, size.y, size.z, 0.001);
  const scale = targetMaxDim / maxDim;
  obj.scale.setScalar(scale);
  obj.updateMatrixWorld(true);
  const scaledBox = new THREE.Box3().setFromObject(obj);
  const center = scaledBox.getCenter(new THREE.Vector3());
  obj.position.x -= center.x;
  obj.position.z -= center.z;
  obj.position.y -= scaledBox.min.y;
  return new THREE.Box3().setFromObject(obj);
}

function fitApartmentInRoom(
  obj: THREE.Object3D,
  maxW: number,
  maxD: number,
  targetH: number
): THREE.Box3 {
  obj.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(obj);
  const size = box.getSize(new THREE.Vector3());
  const sx = Math.max(size.x, 0.001);
  const sy = Math.max(size.y, 0.001);
  const sz = Math.max(size.z, 0.001);
  const sXZ = Math.min(maxW / sx, maxD / sz);
  const sY = Math.max(sXZ, Math.min(targetH / sy, sXZ * 1.38));
  obj.scale.set(sXZ, sY, sXZ);
  obj.updateMatrixWorld(true);
  const scaledBox = new THREE.Box3().setFromObject(obj);
  const center = scaledBox.getCenter(new THREE.Vector3());
  obj.position.x -= center.x;
  obj.position.z -= center.z;
  obj.position.y -= scaledBox.min.y;
  return new THREE.Box3().setFromObject(obj);
}

function tuneMeshShadowsAndAniso(obj: THREE.Object3D, castShadow: boolean, maxAniso: number): void {
  obj.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.castShadow = castShadow;
      child.receiveShadow = true;
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      for (const m of mats) {
        if (!m) continue;
        if ('map' in m && m.map instanceof THREE.Texture) {
          m.map.colorSpace = THREE.SRGBColorSpace;
          m.map.anisotropy = maxAniso;
          m.map.magFilter = THREE.LinearFilter;
          m.map.minFilter = THREE.LinearMipmapLinearFilter;
          m.map.generateMipmaps = true;
          m.map.needsUpdate = true;
        }
        if ('normalMap' in m && m.normalMap instanceof THREE.Texture) {
          m.normalMap.anisotropy = maxAniso;
          m.normalMap.needsUpdate = true;
        }
        if ('roughnessMap' in m && m.roughnessMap instanceof THREE.Texture) {
          m.roughnessMap.anisotropy = maxAniso;
          m.roughnessMap.needsUpdate = true;
        }
        if ('roughness' in m && typeof m.roughness === 'number' && m.roughness < 0.05) {
          m.roughness = 0.25;
        }
      }
    }
  });
}

function disposeObject(obj: THREE.Object3D): void {
  const geoms = new Set<THREE.BufferGeometry>();
  const mats = new Set<THREE.Material>();
  obj.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      if (child.geometry) geoms.add(child.geometry);
      const list = Array.isArray(child.material) ? child.material : [child.material];
      for (const m of list) {
        if (m) mats.add(m);
      }
    }
  });
  geoms.forEach((g) => g.dispose());
  mats.forEach((m) => m.dispose());
}

export function loadExternal3DModels(ctx: ExternalModelsContext): () => void {
  const gltfLoader = new GLTFLoader();
  const fbxLoader = new FBXLoader();
  const texLoader = new THREE.TextureLoader();
  const added: THREE.Object3D[] = [];

  const register = (obj: THREE.Object3D, toExterior = false) => {
    if (ctx.disposed()) {
      disposeObject(obj);
      return false;
    }
    (toExterior ? ctx.exteriorGroup : ctx.scene).add(obj);
    added.push(obj);
    return true;
  };

  // 1. Real 3D Shawarma (73 KB FBX) replacing placeholder roll in kitchen pickup!
  if (ctx.shawarmaAnchor) {
    const anchor = ctx.shawarmaAnchor;
    const shawTex = texLoader.load('/textures/models/shawarma.jpg');
    shawTex.colorSpace = THREE.SRGBColorSpace;
    shawTex.anisotropy = ctx.maxAniso;
    fbxLoader.load(
      '/models/shawarma.fbx',
      (obj) => {
        if (ctx.disposed()) {
          disposeObject(obj);
          return;
        }
        obj.traverse((ch) => {
          if (ch instanceof THREE.Mesh) {
            ch.material = new THREE.MeshStandardMaterial({
              map: shawTex,
              roughness: 0.72,
              metalness: 0.04,
              emissive: 0x164e32,
              emissiveIntensity: 0.28,
            });
          }
        });
        const holder = new THREE.Group();
        holder.add(obj);
        groundAndScale(obj, 0.34);
        obj.position.y -= 0.06;
        // Hide procedural roll/foil children, keep glowing halo ring (first child with RingGeometry)
        for (const ch of [...anchor.children]) {
          if (ch instanceof THREE.Mesh && !(ch.geometry instanceof THREE.RingGeometry)) {
            ch.visible = false;
          }
        }
        anchor.add(holder);
        added.push(holder);
      },
      undefined,
      () => {
        // Keep procedural shawarma fallback seamlessly
      }
    );
  }

  // Skip heavy architecture/car models on software WebGL to keep headless/CPU rendering responsive
  if (!ctx.isSoftwareGl) {
    // 2. Real Moscow 12-story Residential Building (369 KB FBX + diffuse/normal)
    const bldDiff = texLoader.load('/textures/models/12fl_diffuse.jpg');
    bldDiff.colorSpace = THREE.SRGBColorSpace;
    bldDiff.anisotropy = ctx.maxAniso;
    const bldNorm = texLoader.load('/textures/models/12fl_normal.png');
    bldNorm.colorSpace = THREE.NoColorSpace;
    bldNorm.anisotropy = ctx.maxAniso;

    fbxLoader.load(
      '/models/moscow_12fl.fbx',
      (obj) => {
        if (ctx.disposed()) {
          disposeObject(obj);
          return;
        }
        obj.traverse((ch) => {
          if (ch instanceof THREE.Mesh) {
            ch.material = new THREE.MeshStandardMaterial({
              map: bldDiff,
              normalMap: bldNorm,
              normalScale: new THREE.Vector2(0.85, 0.85),
              roughness: 0.86,
              metalness: 0.05,
            });
            ch.castShadow = false;
            ch.receiveShadow = true;
          }
        });
        const placements: Array<{ x: number; z: number; rotY: number; scale: number }> = [
          { x: -64, z: 72, rotY: Math.PI * 0.14, scale: 48 },
          { x: 64, z: 72, rotY: -Math.PI * 0.14, scale: 48 },
          { x: 0, z: 128, rotY: Math.PI, scale: 52 },
        ];
        for (const p of placements) {
          const clone = obj.clone(true);
          const holder = new THREE.Group();
          holder.add(clone);
          groundAndScale(clone, p.scale);
          holder.position.set(p.x, -0.05, p.z);
          holder.rotation.y = p.rotY;
          register(holder, true);
        }
      },
      undefined,
      () => {
        // Procedural buildings stay visible
      }
    );

    // 3. Optimized Real Russian Panelka GLB (1.18 MB) framing the west/east courtyard backdrop!
    gltfLoader.load(
      '/models/panelka.glb',
      (gltf) => {
        if (ctx.disposed()) {
          disposeObject(gltf.scene);
          return;
        }
        const proto = gltf.scene;
        tuneMeshShadowsAndAniso(proto, false, ctx.maxAniso);

        const spots: Array<{ x: number; z: number; rotY: number; size: number; ext: boolean }> = [
          { x: -62, z: 22, rotY: Math.PI / 2, size: 46, ext: true },
          { x: 62, z: 22, rotY: -Math.PI / 2, size: 46, ext: true },
          // Across the north street directly visible through bedroom & living room windows!
          { x: 0, z: -34, rotY: 0, size: 32, ext: false },
        ];
        for (const s of spots) {
          const inst = proto.clone(true);
          const holder = new THREE.Group();
          holder.add(inst);
          groundAndScale(inst, s.size);
          holder.position.set(s.x, -0.05, s.z);
          holder.rotation.y = s.rotY;
          register(holder, s.ext);
        }
      },
      undefined,
      () => {
        // Fallback panelka boxes remain visible
      }
    );

    // 4. Real Post-Soviet Retro Dining Props GLB (2.6 MB — small props grouped in кв. 46 & кв. 47)
    gltfLoader.load(
      '/models/soviet_dining_pack.glb',
      (gltf) => {
        if (ctx.disposed()) {
          disposeObject(gltf.scene);
          return;
        }
        const root = gltf.scene;
        tuneMeshShadowsAndAniso(root, false, ctx.maxAniso);

        // Extract a few iconic small retro dining/tea props cleanly by name match!
        const wantedNames = ['chay', 'kruzhka', 'baton', 'cacao', 'conservi', 'coffe'];
        const picks: THREE.Object3D[] = [];
        root.traverse((ch) => {
          const n = ch.name.toLowerCase();
          if (ch instanceof THREE.Mesh && wantedNames.some((w) => n.startsWith(w))) {
            picks.push(ch);
          }
        });

        // Place curated cluster on кв. 46 Aunt Galya's tea table & кв. 47 kitchen counter
        const placements: Array<{ x: number; y: number; z: number; size: number }> = [
          { x: -9.35, y: 0.78, z: 3.15, size: 0.2 },
          { x: -9.15, y: 0.78, z: 3.35, size: 0.14 },
          { x: -9.55, y: 0.78, z: 3.4, size: 0.18 },
          { x: -6.28, y: 0.9, z: -3.22, size: 0.18 },
          { x: -6.26, y: 0.9, z: -3.45, size: 0.15 },
          { x: -6.32, y: 0.9, z: -5.58, size: 0.16 },
        ];
        for (let i = 0; i < Math.min(picks.length, placements.length); i++) {
          const p = placements[i];
          const src = picks[i];
          const mesh = src.clone(false);
          const holder = new THREE.Group();
          holder.add(mesh);
          groundAndScale(mesh, p.size);
          holder.position.set(p.x, p.y, p.z);
          holder.rotation.y = i * 1.1;
          register(holder);
        }
      },
      undefined,
      () => {
        // Procedural mugs/teapots remain seamlessly
      }
    );

    // 5. Real 2019 Ford Mustang RTR Spec 5 (remaps its 21 external PNGs to /textures/rtr5/ — zero 404s!)
    if (!ctx.isMobile && ctx.fallbackCarGroups.length > 0) {
      const rtrManager = new THREE.LoadingManager();
      rtrManager.setURLModifier((url) => {
        const decoded = decodeURIComponent(url);
        if (/3d[\\/]+ford[\\/]+mustang[\\/]+rtr[\\/]+/i.test(decoded)) {
          const base = decoded.split(/[\\/]/).pop() ?? decoded;
          return `/textures/rtr5/${base}`;
        }
        return url;
      });
      const rtrLoader = new FBXLoader(rtrManager);
      rtrLoader.load(
        '/models/mustang_rtr5.fbx',
        (car) => {
          if (ctx.disposed()) {
            disposeObject(car);
            return;
          }
          tuneMeshShadowsAndAniso(car, true, ctx.maxAniso);
          // Fix transparent glass depth sorting & glossy clearcoat finish
          car.traverse((ch) => {
            if (!(ch instanceof THREE.Mesh)) return;
            const mats = Array.isArray(ch.material) ? ch.material : [ch.material];
            for (const m of mats) {
              if (!m) continue;
              const nm = m.name.toLowerCase();
              if (nm.includes('glass') || nm.includes('window')) {
                m.transparent = true;
                m.depthWrite = false;
                if ('opacity' in m && typeof m.opacity === 'number' && m.opacity > 0.72) {
                  m.opacity = 0.55;
                }
              }
            }
          });
          const targetSlot = ctx.fallbackCarGroups[0];
          const holder = new THREE.Group();
          holder.add(car);
          groundAndScale(car, 4.8);
          holder.position.copy(targetSlot.position);
          // RTR5 local length is already along Z!
          holder.rotation.y = targetSlot.rotation.y;
          if (register(holder, true)) {
            targetSlot.visible = false;
          }
        },
        undefined,
        () => {
          // Procedural glossy sedan stays visible
        }
      );
    }

    // 6. Real Russian Food 2000s Pack GLB (398 KB — 25 PBR groceries across кв. 47, кв. 46 & кв. 48!)
    gltfLoader.load(
      '/models/russian_food_2000s.glb',
      (gltf) => {
        if (ctx.disposed()) {
          disposeObject(gltf.scene);
          return;
        }
        const root = gltf.scene;
        tuneMeshShadowsAndAniso(root, false, ctx.maxAniso);

        const byName = new Map<string, THREE.Object3D>();
        root.traverse((ch) => {
          if (ch instanceof THREE.Mesh && ch.name) {
            byName.set(ch.name.toLowerCase(), ch);
          }
        });

        const spots: Array<{ name: string; x: number; y: number; z: number; size: number; rotY: number }> = [
          // кв. 47 kitchen table (table top y ≈ 0.78)
          { name: 'atom_cola', x: -3.65, y: 0.78, z: -1.78, size: 0.24, rotY: 0.4 },
          { name: 'condensed_milk', x: -3.92, y: 0.78, z: -1.92, size: 0.14, rotY: -0.6 },
          { name: 'stew', x: -3.52, y: 0.78, z: -2.06, size: 0.12, rotY: 1.1 },
          { name: 'sprat', x: -3.86, y: 0.78, z: -2.14, size: 0.14, rotY: 0.2 },
          { name: 'bread', x: -4.18, y: 0.78, z: -1.68, size: 0.24, rotY: 0.7 },
          // кв. 46 Aunt Galya's tea table (y ≈ 0.77) & sideboard (y ≈ 0.96)
          { name: 'milk', x: -8.92, y: 0.77, z: 3.38, size: 0.22, rotY: -0.5 },
          { name: 'tea', x: -9.72, y: 0.77, z: 3.42, size: 0.14, rotY: 0.3 },
          { name: 'cheese', x: -9.28, y: 0.77, z: 3.0, size: 0.14, rotY: 0.9 },
          { name: 'buckwheat', x: -7.58, y: 0.96, z: 1.05, size: 0.2, rotY: -0.2 },
          { name: 'apple', x: -7.82, y: 0.96, z: 1.14, size: 0.09, rotY: 0 },
          { name: 'pear', x: -7.94, y: 0.96, z: 1.0, size: 0.1, rotY: 1.2 },
          // кв. 48 Sasha's gaming desk (y ≈ 0.77)
          { name: 'lemonade', x: 8.5, y: 0.77, z: 1.22, size: 0.24, rotY: -0.7 },
          { name: 'chocolate_1', x: 9.16, y: 0.77, z: 1.4, size: 0.14, rotY: 0.25 },
          { name: 'chocolate_2', x: 9.68, y: 0.77, z: 1.18, size: 0.14, rotY: -0.4 },
          { name: 'cofe', x: 8.7, y: 0.77, z: 1.08, size: 0.16, rotY: 0.8 },
          { name: 'sausage', x: 9.76, y: 0.77, z: 1.42, size: 0.2, rotY: 1.4 },
        ];

        for (const s of spots) {
          const src = byName.get(s.name);
          if (!src) continue;
          const mesh = src.clone(false);
          const holder = new THREE.Group();
          holder.add(mesh);
          groundAndScale(mesh, s.size);
          holder.position.set(s.x, s.y, s.z);
          holder.rotation.y = s.rotY;
          register(holder);
        }
      },
      undefined,
      () => {
        // Keep existing procedural food/snacks seamlessly
      }
    );

    // 7. Rebuilt QEM Lada Largus GLB (45k tris, stripped asphalt skirt, 1024px diffuse — east south bay!)
    if (ctx.fallbackCarGroups.length > 1) {
      gltfLoader.load(
        '/models/lada_largus.glb',
        (gltf) => {
          if (ctx.disposed()) {
            disposeObject(gltf.scene);
            return;
          }
          const car = gltf.scene;
          tuneMeshShadowsAndAniso(car, true, ctx.maxAniso);
          const targetSlot = ctx.fallbackCarGroups[1];
          const holder = new THREE.Group();
          holder.add(car);
          groundAndScale(car, 4.65);
          holder.position.copy(targetSlot.position);
          // Lada Largus local length (12.99) is along X axis -> rotate 90° to align with Z lane!
          holder.rotation.y = targetSlot.rotation.y + Math.PI * 0.5;
          if (register(holder, true)) {
            targetSlot.visible = false;
          }
        },
        undefined,
        () => {
          // Procedural sedan remains visible
        }
      );
    }

    // 8. Rebuilt QEM Dirty Minibus / ГАЗель GLB (45k tris, ZERO cracks, 1024px diffuse — east north bay!)
    gltfLoader.load(
      '/models/gazel.glb',
      (gltf) => {
        if (ctx.disposed()) {
          disposeObject(gltf.scene);
          return;
        }
        const van = gltf.scene;
        tuneMeshShadowsAndAniso(van, true, ctx.maxAniso);
        const holder = new THREE.Group();
        holder.add(van);
        groundAndScale(van, 5.2);
        holder.position.set(14.2, 0, 13.0);
        // Gazel local length (5.58) is already along Z!
        holder.rotation.y = 0;
        register(holder, true);
      },
      undefined,
      () => {
        // Graceful no-op fallback
      }
    );

    // 9. Rebuilt QEM 2019 Ford Mustang Roush Stage 3 GLB (71k tris, metallic PBR — west north bay!)
    gltfLoader.load(
      '/models/mustang_roush.glb',
      (gltf) => {
        if (ctx.disposed()) {
          disposeObject(gltf.scene);
          return;
        }
        const car = gltf.scene;
        tuneMeshShadowsAndAniso(car, true, ctx.maxAniso);
        // Fix glass sorting so transparent windows never clip inside-out over the interior
        car.traverse((ch) => {
          if (!(ch instanceof THREE.Mesh)) return;
          const mats = Array.isArray(ch.material) ? ch.material : [ch.material];
          for (const m of mats) {
            if (!m) continue;
            if (m.name.toLowerCase().includes('glass')) {
              m.transparent = true;
              m.depthWrite = false;
            }
          }
        });
        const holder = new THREE.Group();
        holder.add(car);
        groundAndScale(car, 4.75);
        holder.position.set(-13.8, 0, 13.0);
        // Roush local length (48.21) is already along Z!
        holder.rotation.y = 0;
        register(holder, true);
      },
      undefined,
      () => {
        // Graceful no-op fallback
      }
    );

    // 10. New tovar-eda GLB (18 Russian 2000s snacks/candies/items with lossless geometry!)
    gltfLoader.load(
      '/models/tovar_eda.glb',
      (gltf) => {
        if (ctx.disposed()) {
          disposeObject(gltf.scene);
          return;
        }
        const root = gltf.scene;
        tuneMeshShadowsAndAniso(root, false, ctx.maxAniso);

        const byPrefix = new Map<string, THREE.Object3D>();
        root.traverse((ch) => {
          if (ch instanceof THREE.Mesh && ch.name.startsWith('item_')) {
            const parts = ch.name.split('_');
            byPrefix.set(`item_${parts[1]}`, ch);
          }
        });

        const spots: Array<{ key: string; x: number; y: number; z: number; size: number; rotY: number }> = [
          // кв. 47 kitchen counter (top y ≈ 0.90)
          { key: 'item_0', x: -6.22, y: 0.9, z: -2.2, size: 0.16, rotY: 0.5 },   // Агуша
          { key: 'item_2', x: -6.24, y: 0.9, z: -2.52, size: 0.19, rotY: 0.2 },  // Доширак Квисти
          { key: 'item_14', x: -6.2, y: 0.9, z: -2.85, size: 0.18, rotY: -0.3 }, // Роллтон с грибами
          { key: 'item_15', x: -6.24, y: 0.9, z: -3.72, size: 0.18, rotY: 0.4 }, // Роллтон с курицей
          { key: 'item_10', x: -6.2, y: 0.9, z: -4.02, size: 0.17, rotY: -0.5 }, // Майонез
          { key: 'item_7', x: -6.26, y: 0.9, z: -5.22, size: 0.15, rotY: 0.8 },  // Кусочек батона
          // кв. 47 bedroom study desk (top y ≈ 0.78)
          { key: 'item_11', x: -2.38, y: 0.78, z: -12.22, size: 0.14, rotY: 0.3 }, // Нокиа 3310
          { key: 'item_13', x: -2.02, y: 0.78, z: -12.42, size: 0.16, rotY: -0.4 },// Письмо
          { key: 'item_8', x: -2.62, y: 0.78, z: -12.48, size: 0.13, rotY: 0.6 },  // Кит-Кат
          { key: 'item_12', x: -2.92, y: 0.78, z: -12.2, size: 0.12, rotY: 0.9 },  // Патрон
          // кв. 47 living room coffee table (top y ≈ 0.53)
          { key: 'item_3', x: 4.55, y: 0.53, z: -10.12, size: 0.15, rotY: 0.25 },  // Квадрат Шоколад
          { key: 'item_5', x: 4.82, y: 0.53, z: -9.88, size: 0.13, rotY: -0.7 },   // Конфета 35
          { key: 'item_6', x: 4.78, y: 0.53, z: -10.18, size: 0.1, rotY: 1.1 },    // Конфета Коровка
          { key: 'item_9', x: 4.46, y: 0.53, z: -9.62, size: 0.14, rotY: 0.5 },    // Конфеты Цитрон
          // кв. 46 Aunt Galya's tea table (top y ≈ 0.77)
          { key: 'item_16', x: -9.45, y: 0.77, z: 2.95, size: 0.17, rotY: -0.3 },  // Семечки Белочка
          { key: 'item_17', x: -8.98, y: 0.77, z: 3.12, size: 0.17, rotY: 0.4 },  // Тульский Пряник
          { key: 'item_1', x: -9.64, y: 0.77, z: 3.18, size: 0.12, rotY: 0.8 },    // к
          // кв. 48 Sasha's gaming desk (top y ≈ 0.77)
          { key: 'item_4', x: 9.02, y: 0.77, z: 1.15, size: 0.17, rotY: -0.2 },    // Кириешки
        ];

        for (const s of spots) {
          const src = byPrefix.get(s.key);
          if (!src) continue;
          const mesh = src.clone(false);
          const holder = new THREE.Group();
          holder.add(mesh);
          groundAndScale(mesh, s.size);
          holder.position.set(s.x, s.y, s.z);
          holder.rotation.y = s.rotY;
          register(holder);
        }
      },
      undefined,
      () => {
        // Graceful no-op fallback
      }
    );

    // 11. Real VAZ-2114 (Lada Samara) GLB (1.77 MB, 42k QEM tris, stripped asphalt skirt!)
    gltfLoader.load(
      '/models/vaz_2114.glb',
      (gltf) => {
        if (ctx.disposed()) {
          disposeObject(gltf.scene);
          return;
        }
        const car = gltf.scene;
        tuneMeshShadowsAndAniso(car, true, ctx.maxAniso);
        const holder = new THREE.Group();
        holder.add(car);
        groundAndScale(car, 4.25);
        // Parked cleanly outside courtyard fence on Moscow avenue curb leading to Metro «Текстильщики»
        holder.position.set(8.6, 0, 31.2);
        // Local car length (4.24) lies along X axis -> rotate 90° to align with road/curb
        holder.rotation.y = Math.PI * 0.5;
        register(holder, true);
      },
      undefined,
      () => {
        // Graceful no-op fallback
      }
    );

    // 12. Real Soviet Tall Residential Building FBX (1.1 MB + 175 KB 512px PBR textures)
    {
      const stWallColor = texLoader.load('/textures/soviet_tall/wall_color.jpg');
      stWallColor.colorSpace = THREE.SRGBColorSpace;
      stWallColor.anisotropy = ctx.maxAniso;
      const stWallNorm = texLoader.load('/textures/soviet_tall/wall_normal.jpg');
      stWallNorm.colorSpace = THREE.NoColorSpace;
      const stWallRough = texLoader.load('/textures/soviet_tall/wall_rough.jpg');
      stWallRough.colorSpace = THREE.NoColorSpace;

      const stRoofColor = texLoader.load('/textures/soviet_tall/roof_color.jpg');
      stRoofColor.colorSpace = THREE.SRGBColorSpace;
      const stRoofNorm = texLoader.load('/textures/soviet_tall/roof_normal.jpg');
      stRoofNorm.colorSpace = THREE.NoColorSpace;

      const stWinColor = texLoader.load('/textures/soviet_tall/window_color.jpg');
      stWinColor.colorSpace = THREE.SRGBColorSpace;
      const stWinEmis = texLoader.load('/textures/soviet_tall/window_emissive.jpg');
      stWinEmis.colorSpace = THREE.SRGBColorSpace;
      const stWinRough = texLoader.load('/textures/soviet_tall/window_rough.jpg');
      stWinRough.colorSpace = THREE.NoColorSpace;

      const wallMat = new THREE.MeshStandardMaterial({
        map: stWallColor,
        normalMap: stWallNorm,
        roughnessMap: stWallRough,
        roughness: 0.9,
        metalness: 0.04,
      });
      const roofMat = new THREE.MeshStandardMaterial({
        map: stRoofColor,
        normalMap: stRoofNorm,
        roughness: 0.92,
        metalness: 0.05,
      });
      const winMat = new THREE.MeshStandardMaterial({
        map: stWinColor,
        emissiveMap: stWinEmis,
        emissive: 0xffd28e,
        emissiveIntensity: 0.85,
        roughnessMap: stWinRough,
        roughness: 0.25,
        metalness: 0.2,
      });

      const stManager = new THREE.LoadingManager();
      const emptyDataTex = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
      stManager.setURLModifier((url) => {
        if (/\.(png|jpg|jpeg|tga|bmp)$/i.test(url) && !url.startsWith('/textures/')) {
          return emptyDataTex;
        }
        return url;
      });
      const stLoader = new FBXLoader(stManager);
      stLoader.load(
        '/models/soviet_tall.fbx',
        (bld) => {
          if (ctx.disposed()) {
            disposeObject(bld);
            return;
          }
          bld.traverse((ch) => {
            if (!(ch instanceof THREE.Mesh)) return;
            const mats = Array.isArray(ch.material) ? ch.material : [ch.material];
            const mapped = mats.map((m) => {
              const nm = (m?.name ?? ch.name).toLowerCase();
              if (nm.includes('window') || nm.includes('glass')) return winMat;
              if (nm.includes('roof')) return roofMat;
              return wallMat;
            });
            ch.material = Array.isArray(ch.material) ? mapped : mapped[0];
            ch.castShadow = false;
            ch.receiveShadow = true;
          });
          const towers: Array<{ x: number; z: number; rotY: number; scale: number }> = [
            { x: -72, z: 96, rotY: 0.24, scale: 54 },
            { x: 72, z: 96, rotY: -0.24, scale: 54 },
          ];
          for (const t of towers) {
            const clone = bld.clone(true);
            const holder = new THREE.Group();
            holder.add(clone);
            groundAndScale(clone, t.scale);
            holder.position.set(t.x, -0.05, t.z);
            holder.rotation.y = t.rotY;
            register(holder, true);
          }
        },
        undefined,
        () => {
          // Graceful no-op fallback
        }
      );
    }

    // 13. Optimized Baked Soviet Khrushchevka Room GLB (3.24 MB, 75k tris — giant Plane card hidden!)
    gltfLoader.load(
      '/models/khrushchevka.glb',
      (gltf) => {
        if (ctx.disposed()) {
          disposeObject(gltf.scene);
          return;
        }
        const root = gltf.scene;
        tuneMeshShadowsAndAniso(root, false, ctx.maxAniso);
        root.traverse((ch) => {
          if (ch instanceof THREE.Mesh) {
            const n = ch.name.toLowerCase();
            if (n.includes('courtyard_card') || n === 'plane') {
              ch.visible = false;
            }
            if (n.includes('glass')) {
              const mats = Array.isArray(ch.material) ? ch.material : [ch.material];
              for (const m of mats) {
                if (!m) continue;
                m.transparent = true;
                m.depthWrite = false;
              }
            }
          }
        });
        const holder = new THREE.Group();
        holder.add(root);
        groundAndScale(root, 5.2);
        // Mounted directly inside enterable apt кв. 45 «Хрущёвка»!
        holder.position.set(-17.3, 0.02, 4.5);
        holder.rotation.y = Math.PI * 0.5;
        register(holder);
      },
      undefined,
      () => {
        // Graceful no-op fallback
      }
    );

    // 14. Soviet Interior Props from model4/ (161 KB total — clean PBR materials, zero .tga 404s!)
    {
      const emptyDataTex = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
      const m4Manager = new THREE.LoadingManager();
      m4Manager.setURLModifier((url) => {
        if (/\.tga$/i.test(url)) return emptyDataTex;
        return url;
      });
      const m4Loader = new FBXLoader(m4Manager);

      const loadM4Prop = (
        file: string,
        mat: THREE.Material,
        placements: Array<{ x: number; y: number; z: number; size: number; rotY: number; hangFromCeil?: boolean }>
      ) => {
        m4Loader.load(
          `/models/model4/${file}`,
          (obj) => {
            if (ctx.disposed()) {
              disposeObject(obj);
              return;
            }
            obj.traverse((ch) => {
              if (ch instanceof THREE.Mesh) {
                ch.material = mat;
                ch.castShadow = false;
                ch.receiveShadow = true;
              }
            });
            for (const p of placements) {
              const inst = obj.clone(true);
              const holder = new THREE.Group();
              holder.add(inst);
              const box = groundAndScale(inst, p.size);
              if (p.hangFromCeil) {
                inst.position.y -= box.max.y;
              }
              holder.position.set(p.x, p.y, p.z);
              holder.rotation.y = p.rotY;
              register(holder);
            }
          },
          undefined,
          () => {
            // Graceful no-op fallback
          }
        );
      };

      // Vintage brass/glass chandelier mounted flush on hallway & neighbor apt ceilings (clear of living/bed chandeliers)
      loadM4Prop(
        'Chandelier01a.fbx',
        new THREE.MeshStandardMaterial({
          color: 0xd4a95a,
          roughness: 0.34,
          metalness: 0.72,
          emissive: 0xffb85c,
          emissiveIntensity: 0.18,
        }),
        [
          { x: 2.1, y: 3.05, z: -3.5, size: 0.72, rotY: 0, hangFromCeil: true },
          { x: -9.0, y: 3.05, z: 4.5, size: 0.68, rotY: 0.4, hangFromCeil: true },
          { x: 9.0, y: 3.05, z: 4.5, size: 0.68, rotY: -0.3, hangFromCeil: true },
          { x: -10.75, y: 3.05, z: -3.5, size: 0.65, rotY: 0.2, hangFromCeil: true },
          { x: 10.75, y: 3.05, z: -3.5, size: 0.65, rotY: -0.2, hangFromCeil: true },
        ]
      );

      // Brushed enamel kettle on кв. 47 gas stove burner & кв. 50 studio coffee table
      loadM4Prop(
        'Kettle.fbx',
        new THREE.MeshStandardMaterial({
          color: 0xc8d1d9,
          roughness: 0.28,
          metalness: 0.78,
        }),
        [
          { x: -6.22, y: 0.92, z: -4.25, size: 0.26, rotY: 0.8 },
          { x: 11.08, y: 0.53, z: -4.25, size: 0.24, rotY: -0.6 },
        ]
      );

      // Vintage Soviet radio on living room «Стенка» cabinet & кв. 44 workshop bench
      loadM4Prop(
        'Radio01.fbx',
        new THREE.MeshStandardMaterial({
          color: 0x5c3824,
          roughness: 0.58,
          metalness: 0.12,
        }),
        [
          { x: 0.15, y: 0.88, z: -12.36, size: 0.32, rotY: 0.05 },
          { x: -13.52, y: 0.93, z: -5.8, size: 0.34, rotY: Math.PI * 0.5 },
        ]
      );

      // Classic Soviet rotary telephone on hallway shoe-rack console (between shoes at -2.55 and -1.85)
      loadM4Prop(
        'Telephone01.fbx',
        new THREE.MeshStandardMaterial({
          color: 0xd9cfb8,
          roughness: 0.42,
          metalness: 0.08,
        }),
        [{ x: 5.85, y: 0.76, z: -2.2, size: 0.24, rotY: -Math.PI * 0.5 }]
      );
    }

    // 15. HERO COURTYARD: Capital Group Moscow residential complex (4.16 MB, 95k QEM tris, 5x1024px PBR JPEGs!)
    gltfLoader.load(
      '/models/capital_group.glb',
      (gltf) => {
        if (ctx.disposed()) {
          disposeObject(gltf.scene);
          return;
        }
        const root = gltf.scene;
        tuneMeshShadowsAndAniso(root, false, ctx.maxAniso);
        root.traverse((ch) => {
          if (ch instanceof THREE.Mesh) {
            const mats = Array.isArray(ch.material) ? ch.material : [ch.material];
            for (const m of mats) {
              if (!m) continue;
              // Double-sided photogrammetry courtyard facades prevent thin-wall holes from street angles
              m.side = THREE.DoubleSide;
            }
          }
        });
        const holder = new THREE.Group();
        holder.add(root);
        // Place Capital Group complex CLEANLY behind the avenue & Metro pavilion (z=96, depth ~65m -> z: 63..129)
        // ZERO clipping into the playable courtyard (z: 9.6..25.5), street (25.5..46) or Metro entrance (46..56)!
        groundAndScale(root, 96);
        holder.position.set(0, -0.35, 96);
        holder.rotation.y = Math.PI;
        register(holder, true);
      },
      undefined,
      () => {
        // Graceful no-op fallback
      }
    );

    // 16. Focused Gamer Boy GLB (1.15 MB, 30k QEM tris — sitting inside кв. 48 Sasha's retro gaming room!)
    gltfLoader.load(
      '/models/focused_gamer_boy.glb',
      (gltf) => {
        if (ctx.disposed()) {
          disposeObject(gltf.scene);
          return;
        }
        const boy = gltf.scene;
        tuneMeshShadowsAndAniso(boy, true, ctx.maxAniso);
        const holder = new THREE.Group();
        holder.add(boy);
        groundAndScale(boy, 1.38);
        // Seated right behind Sasha's gaming desk (9.1, 0.74, 1.25) facing north toward Tetris & snacks
        holder.position.set(9.1, 0, 2.08);
        holder.rotation.y = Math.PI;
        register(holder);
      },
      undefined,
      () => {
        // Graceful no-op fallback
      }
    );

    // 17. Porcelain WC-017 GLB (0.71 MB, 20k QEM tris — tucked cleanly along кв. 46 south wall!)
    gltfLoader.load(
      '/models/wc_017.glb',
      (gltf) => {
        if (ctx.disposed()) {
          disposeObject(gltf.scene);
          return;
        }
        const wc = gltf.scene;
        tuneMeshShadowsAndAniso(wc, false, ctx.maxAniso);
        const holder = new THREE.Group();
        holder.add(wc);
        groundAndScale(wc, 0.82);
        holder.position.set(-10.1, 0, 7.75);
        holder.rotation.y = Math.PI;
        register(holder);
      },
      undefined,
      () => {
        // Graceful no-op fallback
      }
    );

    // 18. Real Modern Apartment Interior GLB (4.95 MB, 109k QEM tris — inside enterable apt кв. 49 «Евроремонт»!)
    gltfLoader.load(
      '/models/modern_apt.glb',
      (gltf) => {
        if (ctx.disposed()) {
          disposeObject(gltf.scene);
          return;
        }
        const apt = gltf.scene;
        tuneMeshShadowsAndAniso(apt, false, ctx.maxAniso);
        apt.traverse((ch) => {
          if (!(ch instanceof THREE.Mesh)) return;
          const mats = Array.isArray(ch.material) ? ch.material : [ch.material];
          for (const m of mats) {
            if (!m) continue;
            if (m.name.toLowerCase().includes('glass')) {
              m.transparent = true;
              m.depthWrite = false;
              if ('opacity' in m && typeof m.opacity === 'number' && m.opacity > 0.5) {
                m.opacity = 0.35;
              }
            }
          }
        });
        const holder = new THREE.Group();
        holder.add(apt);
        groundAndScale(apt, 9.2);
        holder.position.set(17.8, 0.01, 4.5);
        register(holder);
      },
      undefined,
      () => {
        // Graceful no-op fallback
      }
    );

    // 19. All 7 additional uploaded apartment interiors (кв. 51–57)!
    const aptSpecs: Array<{
      url: string;
      x: number;
      z: number;
      maxW: number;
      maxD: number;
      targetH: number;
      rotX?: number;
      rotY?: number;
    }> = [
      // Кв. 51 «Бригантина» (source GLB is Z-up!)
      { url: '/models/apt_brigantina.glb', x: -25.5, z: 4.5, maxW: 9.4, maxD: 7.4, targetH: 2.75, rotX: -Math.PI * 0.5 },
      // Кв. 52 «Винный шкаф» (.3ds)
      { url: '/models/apt_3ds_28dc.glb', x: -18.5, z: -3.5, maxW: 7.4, maxD: 7.2, targetH: 2.7 },
      // Кв. 53 «Паркетная» (.3ds)
      { url: '/models/apt_3ds_c473.glb', x: -27.5, z: -3.5, maxW: 9.0, maxD: 7.2, targetH: 2.8, rotY: Math.PI * 0.5 },
      // Кв. 54 «Айтишник» (.obj)
      { url: '/models/apt_8_pc.glb', x: 27.5, z: 4.5, maxW: 9.4, maxD: 7.2, targetH: 2.75 },
      // Кв. 55 «Лофт с кухней» (glTF, 493k -> 38k QEM tris, 42 textures)
      { url: '/models/apt_gltf_662.glb', x: 19.5, z: -3.5, maxW: 9.4, maxD: 7.2, targetH: 2.8 },
      // Кв. 56 «Уют 01» (.3ds)
      { url: '/models/apt_3ds_01.glb', x: 29.5, z: -3.5, maxW: 9.4, maxD: 7.2, targetH: 2.75 },
      // Кв. 57 «Студия 5» (.obj)
      { url: '/models/apt_5.glb', x: -35.5, z: 4.5, maxW: 9.4, maxD: 7.2, targetH: 2.75 },
    ];

    for (const spec of aptSpecs) {
      gltfLoader.load(
        spec.url,
        (gltf) => {
          if (ctx.disposed()) {
            disposeObject(gltf.scene);
            return;
          }
          const apt = gltf.scene;
          tuneMeshShadowsAndAniso(apt, false, ctx.maxAniso);
          apt.traverse((ch) => {
            if (!(ch instanceof THREE.Mesh)) return;
            const mats = Array.isArray(ch.material) ? ch.material : [ch.material];
            for (const m of mats) {
              if (!m) continue;
              m.side = THREE.DoubleSide;
              const nm = m.name.toLowerCase();
              if (nm.includes('glass') || nm.includes('window') || nm.includes('steklo')) {
                m.transparent = true;
                m.depthWrite = false;
                if ('opacity' in m && typeof m.opacity === 'number' && m.opacity > 0.5) {
                  m.opacity = 0.32;
                }
              }
            }
          });
          const holder = new THREE.Group();
          holder.add(apt);
          if (spec.rotX) apt.rotation.x = spec.rotX;
          if (spec.rotY) apt.rotation.y = spec.rotY;
          fitApartmentInRoom(apt, spec.maxW, spec.maxD, spec.targetH);
          holder.position.set(spec.x, 0.01, spec.z);
          register(holder);
        },
        undefined,
        () => {
          // Graceful no-op fallback
        }
      );
    }
  }

  return () => {
    const geoms = new Set<THREE.BufferGeometry>();
    const mats = new Set<THREE.Material>();
    for (const obj of added) {
      ctx.scene.remove(obj);
      obj.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          if (child.geometry) geoms.add(child.geometry);
          const list = Array.isArray(child.material) ? child.material : [child.material];
          for (const m of list) {
            if (m) mats.add(m);
          }
        }
      });
    }
    geoms.forEach((g) => g.dispose());
    mats.forEach((m) => m.dispose());
    added.length = 0;
  };
}
