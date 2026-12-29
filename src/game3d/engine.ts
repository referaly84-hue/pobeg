import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { AndreyRig, createAndreyModel } from './andreyModel';
import { horrorAudio } from './audio';
import { createMoscowTextures, MoscowTextureSet } from './textures';
import {
  ANDREY_LINES_CAUGHT,
  ANDREY_LINES_CHASE,
  ANDREY_LINES_INVESTIGATE,
  ANDREY_LINES_PATROL,
  AndreyState,
  Game3DSnapshot,
  GamePhase,
  InteractPrompt,
  InventoryItem,
} from './types';
import { AABB, buildMoscowWorld, BuiltWorld, DoorEntity, HideSpotEntity, PickupEntity } from './worldBuilder';

// Pre-allocated scratch helpers (zero GC inside render loop)
const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');

const PLAYER_RADIUS = 0.34;
const STAND_HEIGHT = 1.62;
const CROUCH_HEIGHT = 1.02;
const WALK_SPEED = 3.2;
const CROUCH_SPEED = 1.85;
const MAX_DAYS = 3;

interface EngineCallbacks {
  onSnapshot: (snap: Game3DSnapshot) => void;
  onContextLost: () => void;
}

export class MoscowEscape3DEngine {
  private container: HTMLElement;
  private cb: EngineCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: MoscowTextureSet;
  private world: BuiltWorld;
  private andrey: AndreyRig;
  private flashlight: THREE.SpotLight;
  private flashlightTarget: THREE.Object3D;
  private pmrem: THREE.PMREMGenerator;
  private isSoftwareGl: boolean;

  private frameId = 0;
  private disposed = false;
  private lastTs = 0;
  private elapsedTotal = 0;
  private runElapsed = 0;
  private snapTimer = 0;

  private phase: GamePhase = 'TITLE_MENU';
  private day = 1;
  private soundEnabled = true;

  // Player state
  private px = -3.2;
  private py = STAND_HEIGHT;
  private pz = -11.4;
  private yaw = -Math.PI * 0.18;
  private pitch = 0;
  private crouching = false;
  private hidingSpot: HideSpotEntity | null = null;
  private flashlightOn = true;
  private stepTimer = 0;
  private bobPhase = 0;

  // Inputs
  private keys = new Set<string>();
  private touchMoveX = 0;
  private touchMoveY = 0;
  private currentInteract: {
    prompt: InteractPrompt;
    exec: () => void;
  } | null = null;

  // Game progress
  private locks = {
    aptKeyUnlocked: false,
    aptChainCut: false,
    intercomUnlocked: false,
  };
  private tvOn = false;
  private tvTimer = 0;
  private statusBanner: string | null = null;
  private statusBannerTimer = 0;
  private andreyLine: string | null = null;
  private andreyLineTimer = 0;
  private caughtFlash = false;
  private caughtRecoverTimer = 0;

  // Andrey AI
  private ax = 4.1;
  private az = -10.2;
  private aYaw = -Math.PI * 0.5;
  private aState: AndreyState = 'PATROL';
  private patrolIdx = 0;
  private investigateTarget = new THREE.Vector3();
  private searchTimer = 0;
  private andreyStepTimer = 0;
  private chaseCooldown = 0;
  private lineCooldown = 8;

  constructor(container: HTMLElement, cb: EngineCallbacks) {
    this.container = container;
    this.cb = cb;

    this.isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.cb.onContextLost();
    });

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x161726);
    this.scene.fog = new THREE.FogExp2(0x161726, 0.042);

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(68, w / h, 0.1, 95);
    this.renderer.setSize(w, h, false);

    // Studio RoomEnvironment reflection map so metal keys/pin/handles gleam realistically
    this.pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = this.pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

    // Warm/cool atmospheric lighting base
    const hemi = new THREE.HemisphereLight(0x8899cc, 0x3b2e24, 0.72);
    this.scene.add(hemi);

    const moonDir = new THREE.DirectionalLight(0xa4b8f0, 0.68);
    moonDir.position.set(12, 24, 28);
    if (!this.isSoftwareGl) {
      moonDir.castShadow = true;
      moonDir.shadow.mapSize.set(1024, 1024);
      moonDir.shadow.camera.left = -18;
      moonDir.shadow.camera.right = 18;
      moonDir.shadow.camera.top = 18;
      moonDir.shadow.camera.bottom = -18;
      moonDir.shadow.camera.near = 1;
      moonDir.shadow.camera.far = 55;
      moonDir.shadow.bias = -0.0006;
      moonDir.shadow.normalBias = 0.025;
    }
    this.scene.add(moonDir);

    // Player flashlight SpotLight attached to camera aim
    this.flashlight = new THREE.SpotLight(0xfff1cc, 18, 16, Math.PI * 0.24, 0.52, 1.5);
    this.flashlightTarget = new THREE.Object3D();
    this.scene.add(this.flashlight);
    this.scene.add(this.flashlightTarget);
    this.flashlight.target = this.flashlightTarget;

    // Build textures, Moscow apartment/stairwell/courtyard & Andrey!
    this.textures = createMoscowTextures(this.renderer);
    this.world = buildMoscowWorld(this.scene, this.textures);
    this.andrey = createAndreyModel(this.textures);
    this.andrey.root.position.set(this.ax, 0, this.az);
    this.scene.add(this.andrey.root);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);

    this.lastTs = performance.now();
    this.emitSnapshot();
    this.tick();
  }

  private handleResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    const k = e.key.toLowerCase();
    this.keys.add(k);
    if (this.phase === 'PLAYING') {
      if (k === 'e' || k === 'у') this.interact();
      else if (k === 'c' || k === 'с' || e.key === 'Shift') this.toggleCrouch();
      else if (k === 'f' || k === 'а') this.toggleFlashlight();
      else if (k === 'escape' || k === 'p' || k === 'з') this.pause();
    } else if (this.phase === 'PAUSED' && (k === 'escape' || k === 'p' || k === 'з')) {
      this.resume();
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.key.toLowerCase());
  };

  setMoveInput(x: number, y: number): void {
    this.touchMoveX = Math.max(-1, Math.min(1, x));
    this.touchMoveY = Math.max(-1, Math.min(1, y));
  }

  addLookDelta(dx: number, dy: number): void {
    if (this.phase !== 'PLAYING') return;
    const sens = 0.0042;
    this.yaw -= dx * sens;
    this.pitch = Math.max(-1.05, Math.min(1.05, this.pitch - dy * sens));
  }

  startNewGame(): void {
    horrorAudio.unlock();
    this.phase = 'PLAYING';
    this.day = 1;
    this.runElapsed = 0;
    this.caughtFlash = false;
    this.hidingSpot = null;
    this.crouching = false;
    this.flashlightOn = true;
    this.tvOn = false;
    this.tvTimer = 0;
    this.locks = { aptKeyUnlocked: false, aptChainCut: false, intercomUnlocked: false };

    // Reset pickups
    for (const p of this.world.pickups) {
      p.collected = false;
      p.mesh.visible = true;
    }

    // Reset doors
    for (const d of this.world.doors) {
      d.open = false;
      d.angle = 0;
      d.targetAngle = 0;
      d.pivot.rotation.y = 0;
      d.colliderActive = true;
    }

    this.resetPositionsForDay();
    this.showBanner('День 1 — выберись из квартиры!');
    this.showAndreyLine('Ты куда собрался? Посиди ещё.');
    this.emitSnapshot();
  }

  private resetPositionsForDay(): void {
    this.px = this.world.playerSpawn.x;
    this.pz = this.world.playerSpawn.z;
    this.py = STAND_HEIGHT;
    this.yaw = this.world.playerSpawn.yaw;
    this.pitch = 0;
    this.hidingSpot = null;
    this.crouching = false;

    this.ax = this.world.andreySpawn.x;
    this.az = this.world.andreySpawn.z;
    this.aState = 'PATROL';
    this.patrolIdx = 1;
    this.searchTimer = 0;
    this.andrey.root.position.set(this.ax, 0, this.az);
  }

  pause(): void {
    if (this.phase !== 'PLAYING') return;
    this.phase = 'PAUSED';
    this.keys.clear();
    this.touchMoveX = 0;
    this.touchMoveY = 0;
    this.emitSnapshot();
  }

  resume(): void {
    if (this.phase !== 'PAUSED') return;
    this.phase = 'PLAYING';
    this.emitSnapshot();
  }

  returnToMenu(): void {
    this.phase = 'TITLE_MENU';
    this.keys.clear();
    this.hidingSpot = null;
    this.caughtFlash = false;
    this.andreyLine = null;
    this.statusBanner = null;
    this.ax = 3.2;
    this.az = -9.6;
    this.andrey.root.position.set(this.ax, 0, this.az);
    this.emitSnapshot();
  }

  toggleCrouch(): void {
    if (this.hidingSpot) return;
    this.crouching = !this.crouching;
    this.emitSnapshot();
  }

  toggleFlashlight(): void {
    horrorAudio.unlock();
    horrorAudio.playFlashlight();
    this.flashlightOn = !this.flashlightOn;
    this.emitSnapshot();
  }

  toggleSound(): void {
    horrorAudio.unlock();
    this.soundEnabled = !this.soundEnabled;
    horrorAudio.setEnabled(this.soundEnabled);
    this.emitSnapshot();
  }

  interact(): void {
    if (this.phase !== 'PLAYING') return;
    horrorAudio.unlock();

    if (this.hidingSpot) {
      this.px = this.hidingSpot.exitPos.x;
      this.pz = this.hidingSpot.exitPos.z;
      this.py = STAND_HEIGHT;
      this.hidingSpot = null;
      horrorAudio.playDoorCreak(false);
      this.emitSnapshot();
      return;
    }

    if (this.currentInteract) {
      this.currentInteract.exec();
      this.emitSnapshot();
    }
  }

  private showBanner(text: string): void {
    this.statusBanner = text;
    this.statusBannerTimer = 2.8;
  }

  private showAndreyLine(text: string): void {
    this.andreyLine = text;
    this.andreyLineTimer = 3.1;
  }

  private hasItem(id: InventoryItem['id']): boolean {
    const found = this.world.pickups.find((p) => p.id === id);
    return !!found?.collected;
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (this.disposed) return;
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTs) / 1000));
    this.lastTs = now;
    this.elapsedTotal += dt;

    this.update(dt);
    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) this.afterDraw(this.tick);
    else this.frameId = requestAnimationFrame(this.tick);
  };

  private update(dt: number): void {
    // Subtle ceiling lamp flicker
    for (const fl of this.world.flickerLights) {
      const f = Math.sin(this.elapsedTotal * fl.speed * 3) > 0.92 ? 0.45 : 1;
      fl.light.intensity = fl.baseIntensity * f;
    }

    // Float pickup items gently
    for (const p of this.world.pickups) {
      if (p.collected) continue;
      p.mesh.rotation.y = this.elapsedTotal * 1.4;
      p.mesh.position.y = p.baseY + Math.sin(this.elapsedTotal * 2.8) * 0.045;
    }

    // Smooth door swing animation
    for (const d of this.world.doors) {
      d.angle = THREE.MathUtils.damp(d.angle, d.targetAngle, 6, dt);
      d.pivot.rotation.y = d.angle;
      d.colliderActive = Math.abs(d.angle) < 0.45;
    }

    // TV static distraction flicker
    if (this.tvOn) {
      this.tvTimer -= dt;
      const flick = 0.8 + Math.random() * 0.7;
      this.world.tvScreenMat.emissiveIntensity = flick;
      this.world.tvLight.intensity = 5.5 * flick;
      if (this.tvTimer <= 0) {
        this.tvOn = false;
        this.world.tvScreenMat.emissiveIntensity = 0;
        this.world.tvLight.intensity = 0;
      }
    }

    if (this.statusBannerTimer > 0) {
      this.statusBannerTimer -= dt;
      if (this.statusBannerTimer <= 0) this.statusBanner = null;
    }
    if (this.andreyLineTimer > 0) {
      this.andreyLineTimer -= dt;
      if (this.andreyLineTimer <= 0) this.andreyLine = null;
    }

    // TITLE MENU: Live cinematic showcase of Andrey in the Moscow living room!
    if (this.phase === 'TITLE_MENU') {
      const orbitA = Math.sin(this.elapsedTotal * 0.45) * 0.55;
      this.camera.position.set(3.1 + orbitA, 1.58, -7.55);
      this.camera.lookAt(3.1, 1.42, -9.85);
      this.andrey.root.position.set(3.1, 0, -9.85);
      this.andrey.root.rotation.y = Math.sin(this.elapsedTotal * 0.4) * 0.18;
      this.andrey.updateAnimation(dt, 0, this.elapsedTotal, false, false);
      this.flashlight.intensity = 12;
      this.flashlight.position.copy(this.camera.position);
      this.flashlightTarget.position.set(3.1, 1.45, -9.85);
      return;
    }

    // Caught scare sequence
    if (this.phase === 'DAY_CAUGHT') {
      this.caughtRecoverTimer -= dt;
      const dx = this.ax - this.px;
      const dz = this.az - this.pz;
      this.camera.position.set(this.px, 1.5, this.pz);
      this.camera.lookAt(this.ax, 1.62, this.az);
      this.andrey.root.rotation.y = Math.atan2(-dx, -dz);
      this.andrey.updateAnimation(dt, 0, this.elapsedTotal, true, false);
      if (this.caughtRecoverTimer <= 0) {
        this.caughtFlash = false;
        this.phase = 'PLAYING';
        this.resetPositionsForDay();
        this.showBanner(`День ${this.day} из ${MAX_DAYS} — будь тише!`);
        this.emitSnapshot();
      }
      return;
    }

    if (this.phase !== 'PLAYING') return;

    this.runElapsed += dt;

    // 1. Player Movement
    if (!this.hidingSpot) {
      let fwd = this.touchMoveY;
      let strafe = this.touchMoveX;
      if (this.keys.has('w') || this.keys.has('ц') || this.keys.has('arrowup')) fwd += 1;
      if (this.keys.has('s') || this.keys.has('ы') || this.keys.has('arrowdown')) fwd -= 1;
      if (this.keys.has('d') || this.keys.has('в') || this.keys.has('arrowright')) strafe += 1;
      if (this.keys.has('a') || this.keys.has('ф') || this.keys.has('arrowleft')) strafe -= 1;

      const mag = Math.hypot(fwd, strafe);
      const moving = mag > 0.08;
      if (moving) {
        const nf = fwd / Math.max(1, mag);
        const ns = strafe / Math.max(1, mag);
        const speed = this.crouching ? CROUCH_SPEED : WALK_SPEED;
        const sinY = Math.sin(this.yaw);
        const cosY = Math.cos(this.yaw);
        // Forward is (-sinY, -cosY), right is (cosY, -sinY)
        const vx = (-sinY * nf + cosY * ns) * speed;
        const vz = (-cosY * nf - sinY * ns) * speed;

        this.tryMovePlayer(vx * dt, 0);
        this.tryMovePlayer(0, vz * dt);

        this.bobPhase += dt * (this.crouching ? 6 : 9.5);
        this.stepTimer -= dt;
        if (this.stepTimer <= 0) {
          this.stepTimer = this.crouching ? 0.56 : 0.36;
          horrorAudio.playPlayerStep(this.crouching);
          // Loud footsteps alert Andrey nearby!
          if (!this.crouching && Math.hypot(this.px - this.ax, this.pz - this.az) < 7.2) {
            this.alertAndrey(this.px, this.pz, 'heard');
          }
        }
      }

      const targetH = this.crouching ? CROUCH_HEIGHT : STAND_HEIGHT;
      const bobOffset = moving ? Math.sin(this.bobPhase) * (this.crouching ? 0.025 : 0.05) : 0;
      this.py = THREE.MathUtils.damp(this.py, targetH + bobOffset, 10, dt);

      this.camera.position.set(this.px, this.py, this.pz);
      _euler.set(this.pitch, this.yaw, 0);
      this.camera.quaternion.setFromEuler(_euler);
    } else {
      // Looking out cautiously from inside wardrobe / under bed
      this.camera.position.lerp(this.hidingSpot.hidePos, Math.min(1, dt * 10));
      _euler.set(Math.max(-0.3, Math.min(0.25, this.pitch)), this.yaw, 0);
      this.camera.quaternion.setFromEuler(_euler);
    }

    // Update Flashlight SpotLight aligned with camera forward
    this.flashlight.intensity = this.flashlightOn ? 18 : 0;
    this.flashlight.position.copy(this.camera.position);
    this.camera.getWorldDirection(_vec3A);
    this.flashlightTarget.position.copy(this.camera.position).addScaledVector(_vec3A, 6);

    // Check Victory (stepped outside courtyard gate z > 25.8!)
    if (this.pz > 25.8) {
      this.phase = 'VICTORY';
      horrorAudio.playVictory();
      this.emitSnapshot();
      return;
    }

    // 2. Raycast / Proximity Interaction Prompt
    this.updateInteractPrompt();

    // 3. Andrey Stealth AI Update
    this.updateAndreyAI(dt);

    // 4. Audio Tension & Heartbeat
    const distToAndrey = Math.hypot(this.px - this.ax, this.pz - this.az);
    const prox01 = Math.max(0, Math.min(1, 1 - distToAndrey / 11.5));
    horrorAudio.updateTension(dt, prox01, this.aState === 'CHASE');

    // 5. Throttled HUD snapshot push (~15 Hz)
    this.snapTimer -= dt;
    if (this.snapTimer <= 0) {
      this.snapTimer = 0.065;
      this.emitSnapshot();
    }
  }

  private tryMovePlayer(dx: number, dz: number): void {
    const nx = this.px + dx;
    const nz = this.pz + dz;
    if (!this.collidesAt(nx, nz, PLAYER_RADIUS)) {
      this.px = nx;
      this.pz = nz;
    }
  }

  private collidesAt(x: number, z: number, radius: number): boolean {
    for (const c of this.world.colliders) {
      if (c.id) {
        const door = this.world.doors.find((d) => d.id === c.id);
        if (door && !door.colliderActive) continue;
      }
      if (x + radius > c.minX && x - radius < c.maxX && z + radius > c.minZ && z - radius < c.maxZ) {
        return true;
      }
    }
    return false;
  }

  private updateInteractPrompt(): void {
    if (this.hidingSpot) {
      this.currentInteract = {
        prompt: {
          id: 'exit_hide',
          label: `Вылезти из ${this.hidingSpot.label === 'шкаф' ? 'шкафа' : 'под кровати'}`,
          actionType: 'hide',
        },
        exec: () => this.interact(),
      };
      return;
    }

    const camPos = this.camera.position;
    this.camera.getWorldDirection(_vec3A);
    let bestScore = Infinity;
    let best: { prompt: InteractPrompt; exec: () => void } | null = null;

    const consider = (pos: THREE.Vector3, maxDist: number, prompt: InteractPrompt, exec: () => void) => {
      const dist = camPos.distanceTo(pos);
      if (dist > maxDist) return;
      _vec3B.copy(pos).sub(camPos).normalize();
      const dot = _vec3A.dot(_vec3B);
      if (dot < 0.52) return;
      const score = dist * (1.2 - dot);
      if (score < bestScore) {
        bestScore = score;
        best = { prompt, exec };
      }
    };

    // Pickups
    for (const p of this.world.pickups) {
      if (p.collected) continue;
      consider(
        p.mesh.position,
        2.5,
        { id: p.id, label: `Взять: ${p.name}`, actionType: 'pickup' },
        () => this.collectPickup(p)
      );
    }

    // Doors
    for (const d of this.world.doors) {
      const sub = this.getDoorLockHint(d);
      consider(
        d.worldCenter,
        2.7,
        {
          id: d.id,
          label: d.open ? `Закрыть: ${d.label}` : sub ? d.label : `Открыть: ${d.label}`,
          subLabel: sub || undefined,
          actionType: d.lockType === 'yardGate' ? 'exit' : 'door',
        },
        () => this.interactDoor(d)
      );
    }

    // Hiding spots
    for (const h of this.world.hideSpots) {
      consider(
        h.interactCenter,
        2.4,
        { id: h.id, label: `Спрятаться (${h.label})`, actionType: 'hide' },
        () => {
          this.hidingSpot = h;
          this.yaw = h.hideYaw;
          this.pitch = 0;
          horrorAudio.playDoorCreak(true);
        }
      );
    }

    // Old CRT TV distraction
    consider(
      this.world.tvInteractCenter,
      2.6,
      {
        id: 'tv_lure',
        label: this.tvOn ? 'Телевизор работает' : 'Включить ТВ (отвлечь Андрея)',
        actionType: 'tv',
      },
      () => {
        if (!this.tvOn) {
          this.tvOn = true;
          this.tvTimer = 14;
          horrorAudio.playTvStatic();
          this.alertAndrey(this.world.tvInteractCenter.x, this.world.tvInteractCenter.z, 'tv');
          this.showBanner('ТВ включён — Андрей идёт на шум!');
        }
      }
    );

    this.currentInteract = best;
  }

  private getDoorLockHint(d: DoorEntity): string | null {
    if (d.lockType === 'aptFront') {
      if (!this.locks.aptKeyUnlocked) return 'Заперто: нужен Ключ от квартиры';
      if (!this.locks.aptChainCut) return 'Цепочка: нужны Кусачки';
    } else if (d.lockType === 'intercom') {
      if (!this.locks.intercomUnlocked) return 'Домофон: нужен Чип';
    }
    return null;
  }

  private collectPickup(p: PickupEntity): void {
    p.collected = true;
    p.mesh.visible = false;
    horrorAudio.playPickup();
    this.showBanner(`Найдено: ${p.name}`);
  }

  private interactDoor(d: DoorEntity): void {
    if (d.lockType === 'aptFront' && !d.open) {
      if (!this.locks.aptKeyUnlocked) {
        if (this.hasItem('aptKey')) {
          this.locks.aptKeyUnlocked = true;
          horrorAudio.playUnlock();
          this.showBanner('Замок открыт! Осталась цепочка.');
          this.alertAndrey(d.worldCenter.x, d.worldCenter.z, 'heard');
          return;
        }
        horrorAudio.playLockedRattle();
        this.showBanner('Нужен Ключ от квартиры (в спальне)');
        return;
      }
      if (!this.locks.aptChainCut) {
        if (this.hasItem('cutters')) {
          this.locks.aptChainCut = true;
          horrorAudio.playUnlock();
          this.showBanner('Цепочка перекушена! Выход в подъезд открыт.');
          d.open = true;
          d.targetAngle = d.openAngle;
          horrorAudio.playDoorCreak(true);
          this.alertAndrey(d.worldCenter.x, d.worldCenter.z, 'heard');
          return;
        }
        horrorAudio.playLockedRattle();
        this.showBanner('Нужны Кусачки для цепочки (на кухне)');
        return;
      }
    }

    if (d.lockType === 'intercom' && !d.open) {
      if (!this.locks.intercomUnlocked) {
        if (this.hasItem('intercomChip')) {
          this.locks.intercomUnlocked = true;
          horrorAudio.playIntercomBeep();
          this.showBanner('Домофон открыт! Беги во двор к метро!');
          d.open = true;
          d.targetAngle = d.openAngle;
          return;
        }
        horrorAudio.playLockedRattle();
        this.showBanner('Нужен Чип домофона (щиток в подъезде)');
        return;
      }
    }

    d.open = !d.open;
    d.targetAngle = d.open ? d.openAngle : 0;
    horrorAudio.playDoorCreak(d.open);

    if (Math.hypot(d.worldCenter.x - this.ax, d.worldCenter.z - this.az) < 8.5) {
      this.alertAndrey(d.worldCenter.x, d.worldCenter.z, 'heard');
    }
  }

  private alertAndrey(x: number, z: number, reason: 'heard' | 'tv'): void {
    if (this.aState === 'CHASE') return;
    this.aState = 'INVESTIGATE';
    this.investigateTarget.set(x, 0, z);
    if (this.lineCooldown <= 0 || reason === 'tv') {
      this.showAndreyLine(pick(ANDREY_LINES_INVESTIGATE));
      this.lineCooldown = 7;
    }
  }

  private canSeePlayer(): boolean {
    if (this.hidingSpot) return false;
    const dist = Math.hypot(this.px - this.ax, this.pz - this.az);
    if (dist > 10.5) return false;
    // Simple wall segment occlusion check against solid structural walls
    const steps = 10;
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const sx = this.ax + (this.px - this.ax) * t;
      const sz = this.az + (this.pz - this.az) * t;
      if (this.collidesAt(sx, sz, 0.08)) return false;
    }
    return true;
  }

  private updateAndreyAI(dt: number): void {
    this.lineCooldown = Math.max(0, this.lineCooldown - dt);
    this.chaseCooldown = Math.max(0, this.chaseCooldown - dt);

    const distToPlayer = Math.hypot(this.px - this.ax, this.pz - this.az);

    if (this.canSeePlayer() && this.pz < 24.5) {
      if (this.aState !== 'CHASE') {
        this.aState = 'CHASE';
        horrorAudio.playChaseSting();
        this.showAndreyLine(pick(ANDREY_LINES_CHASE));
      }
      this.investigateTarget.set(this.px, 0, this.pz);
      this.chaseCooldown = 3.2;
    } else if (this.aState === 'CHASE' && this.chaseCooldown <= 0) {
      this.aState = 'SEARCH';
      this.searchTimer = 4.0;
    }

    let targetX = this.ax;
    let targetZ = this.az;
    let moveSpeed = 0;

    if (this.aState === 'PATROL') {
      const wp = this.world.patrolPoints[this.patrolIdx];
      targetX = wp.x;
      targetZ = wp.z;
      moveSpeed = 1.65 + (this.day - 1) * 0.25;
      if (Math.hypot(wp.x - this.ax, wp.z - this.az) < 0.75) {
        this.patrolIdx = (this.patrolIdx + 1) % this.world.patrolPoints.length;
      }
      if (this.lineCooldown <= 0) {
        this.lineCooldown = 12 + Math.random() * 6;
        this.showAndreyLine(pick(ANDREY_LINES_PATROL));
      }
    } else if (this.aState === 'INVESTIGATE') {
      targetX = this.investigateTarget.x;
      targetZ = this.investigateTarget.z;
      moveSpeed = 2.05;
      if (Math.hypot(targetX - this.ax, targetZ - this.az) < 1.1) {
        this.aState = 'SEARCH';
        this.searchTimer = 3.6;
      }
    } else if (this.aState === 'CHASE') {
      targetX = this.investigateTarget.x;
      targetZ = this.investigateTarget.z;
      moveSpeed = 2.65 + (this.day - 1) * 0.25;
    } else if (this.aState === 'SEARCH') {
      this.searchTimer -= dt;
      if (this.searchTimer <= 0) {
        this.aState = 'PATROL';
      }
    }

    // Move Andrey toward target (with smooth obstacle slide + auto-open nearby doors!)
    if (moveSpeed > 0) {
      const dx = targetX - this.ax;
      const dz = targetZ - this.az;
      const d = Math.hypot(dx, dz);
      if (d > 0.15) {
        const vx = (dx / d) * moveSpeed;
        const vz = (dz / d) * moveSpeed;
        if (!this.collidesAt(this.ax + vx * dt, this.az, 0.34)) this.ax += vx * dt;
        if (!this.collidesAt(this.ax, this.az + vz * dt, 0.34)) this.az += vz * dt;
        const wantYaw = Math.atan2(dx, dz);
        let diff = wantYaw - this.aYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.aYaw += diff * Math.min(1, dt * 6);
      }

      // Andrey opens unlocked interior doors as he approaches
      for (const door of this.world.doors) {
        if (!door.open && !door.lockType && door.worldCenter.distanceTo(this.andrey.root.position) < 1.65) {
          door.open = true;
          door.targetAngle = door.openAngle;
          horrorAudio.playDoorCreak(true);
        }
      }

      // Echoing footsteps scaled by distance
      this.andreyStepTimer -= dt;
      if (this.andreyStepTimer <= 0) {
        this.andreyStepTimer = this.aState === 'CHASE' ? 0.33 : 0.56;
        const vol = Math.max(0, 1 - distToPlayer / 13);
        horrorAudio.playAndreyStep(vol);
      }
    }

    this.andrey.root.position.set(this.ax, 0, this.az);
    this.andrey.root.rotation.y = this.aYaw;
    this.andrey.updateAnimation(dt, moveSpeed, this.elapsedTotal, this.aState === 'CHASE', this.aState === 'SEARCH');

    // Check catch!
    if (!this.hidingSpot && distToPlayer < 1.15 && this.pz < 25.0) {
      this.handleCaught();
    }
  }

  private handleCaught(): void {
    horrorAudio.playCaughtScare();
    this.caughtFlash = true;
    this.showAndreyLine(pick(ANDREY_LINES_CAUGHT));
    if (this.day >= MAX_DAYS) {
      this.phase = 'GAME_OVER';
    } else {
      this.day += 1;
      this.phase = 'DAY_CAUGHT';
      this.caughtRecoverTimer = 2.0;
    }
    this.emitSnapshot();
  }

  private getCurrentZoneName(): string {
    if (this.pz >= 9.5) return 'Двор · Текстильщики';
    if (this.pz >= 0) return 'Подъезд';
    if (this.px < -1.5 && this.pz < -7) return 'Спальня';
    if (this.px < -1.5) return 'Кухня';
    if (this.pz < -7) return 'Гостиная';
    return 'Прихожая';
  }

  private getObjectiveText(): string {
    if (!this.hasItem('aptKey')) return 'Найди Ключ от квартиры в спальне';
    if (!this.hasItem('cutters')) return 'Найди Кусачки на кухне';
    if (!this.locks.aptChainCut) return 'Открой входную дверь кв. 47';
    if (!this.hasItem('intercomChip')) return 'Найди Чип домофона в подъезде (щиток)';
    if (!this.locks.intercomUnlocked) return 'Открой дверь подъезда (домофон VIZIT)';
    return 'Беги к фиолетовому знаку метро «Текстильщики»!';
  }

  private emitSnapshot(): void {
    const items: InventoryItem[] = this.world.pickups.map((p) => ({
      id: p.id,
      name: p.name,
      shortName: p.shortName,
      collected: p.collected,
    }));

    this.cb.onSnapshot({
      phase: this.phase,
      day: this.day,
      maxDays: MAX_DAYS,
      zoneName: this.getCurrentZoneName(),
      items,
      locks: { ...this.locks },
      crouching: this.crouching,
      hidingLabel: this.hidingSpot ? this.hidingSpot.label : null,
      flashlightOn: this.flashlightOn,
      interactPrompt: this.currentInteract ? this.currentInteract.prompt : null,
      andreyState: this.aState,
      andreyDistance: Math.round(Math.hypot(this.px - this.ax, this.pz - this.az) * 10) / 10,
      tvOn: this.tvOn,
      elapsedSec: Math.floor(this.runElapsed),
      objectiveText: this.getObjectiveText(),
      statusBanner: this.statusBanner,
      andreyLine: this.andreyLine,
      caughtFlash: this.caughtFlash,
      soundEnabled: this.soundEnabled,
    });
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    this.textures.dispose();
    this.pmrem.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
    horrorAudio.dispose();
  }
}

function pick(list: string[]): string {
  return list[Math.floor(Math.random() * list.length)];
}
