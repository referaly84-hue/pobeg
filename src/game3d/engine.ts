import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { AndreyRig, createAndreyModel } from './andreyModel';
import { horrorAudio, SpeechMood } from './audio';
import { createMoscowTextures, MoscowTextureSet } from './textures';
import {
  AdminState,
  ANDREY_LINES_CHASE,
  ANDREY_LINES_INVESTIGATE,
  ANDREY_LINES_PATROL,
  AndreyState,
  EndingId,
  Game3DSnapshot,
  GamePhase,
  InteractPrompt,
  InventoryItem,
  TeleportZoneId,
} from './types';
import { loadExternal3DModels } from './modelLoader';
import {
  APT_FLOOR,
  buildMoscowWorld,
  BuiltWorld,
  DoorEntity,
  FLOOR_HEIGHT,
  HideSpotEntity,
  MAX_FLOORS,
  PickupEntity,
} from './worldBuilder';

const ENDINGS_STORAGE_KEY = 'andrey_escape_endings_v1';
const ALL_ENDING_IDS: EndingId[] = ['metro', 'receipt', 'shawarma', 'caught'];

function loadUnlockedEndings(): EndingId[] {
  try {
    const raw = window.localStorage.getItem(ENDINGS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((x): x is EndingId => ALL_ENDING_IDS.includes(x as EndingId));
  } catch {
    return [];
  }
}

function saveUnlockedEndings(list: EndingId[]): void {
  try {
    window.localStorage.setItem(ENDINGS_STORAGE_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage quota or private-mode failures
  }
}

// Pre-allocated scratch helpers (zero GC inside render loop)
const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');

const PLAYER_RADIUS = 0.34;
const STAND_HEIGHT = 1.62;
const CROUCH_HEIGHT = 1.02;
const WALK_SPEED = 3.45;
const CROUCH_SPEED = 2.15;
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
  private hemiLight: THREE.HemisphereLight;
  private moonDirLight: THREE.DirectionalLight;
  private fogRef: THREE.FogExp2;
  private dustPoints: THREE.Points | null = null;
  private dustBaseY: Float32Array = new Float32Array(0);
  private pmrem: THREE.PMREMGenerator;
  private isSoftwareGl: boolean;
  private isMobile: boolean;
  private admin: AdminState = {
    godMode: false,
    freezeAndrey: false,
    noclip: false,
    fastMove: false,
    brightMode: false,
  };
  private doorById = new Map<string, DoorEntity>();
  private disposeModels: () => void = () => {};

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
  private currentFloor = APT_FLOOR;
  private elevatorOpen = false;
  private elevatorMovingTo: number | null = null;
  private elevatorRideTimer = 0;
  private elevDoorOpenAmt = 0;
  private statusBanner: string | null = null;
  private statusBannerTimer = 0;
  private lorePopup: { title: string; text: string } | null = null;
  private lorePopupTimer = 0;
  private endingId: EndingId | null = null;
  private unlockedEndings: EndingId[] = loadUnlockedEndings();
  private andreyLine: string | null = null;
  private andreyLineTimer = 0;
  private caughtFlash = false;
  private caughtElapsed = 0;
  private caughtDuration = 3.4;
  private caughtFinal = false;
  private caughtNumber: 1 | 2 | 3 = 1;
  private caughtStage: 0 | 1 | 2 | 3 = 0;
  private caughtBlackout = 0;
  private caughtImpactFlash = 0;
  private caughtBaseDist = 1.05;
  private caughtDirX = 0;
  private caughtDirZ = 1;
  private caughtNextShakeSfx = 0;
  private caughtCueFlags = new Set<string>();
  private caughtSnapTimer = 0;

  // Andrey AI
  private ax = 2.8;
  private az = -9.4;
  private aYaw = 0;
  private aState: AndreyState = 'PATROL';
  private patrolIdx = 0;
  private investigateTarget = new THREE.Vector3();
  private navPath: THREE.Vector3[] = [];
  private pathRecalcTimer = 0;
  private stuckTimer = 0;
  private stuckLastX = 2.8;
  private stuckLastZ = -9.4;
  private searchTimer = 0;
  private andreyStepTimer = 0;
  private chaseCooldown = 0;
  private lineCooldown = 8;
  private spawnGraceTimer = 0;
  private patrolPauseTimer = 0;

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

    this.isMobile =
      window.matchMedia?.('(pointer: coarse)').matches ||
      Math.min(window.innerWidth, window.innerHeight) <= 520;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && !this.isMobile;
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
    this.scene.background = new THREE.Color(0x0f1626);
    this.fogRef = new THREE.FogExp2(0x101728, 0.0052);
    this.scene.fog = this.fogRef;

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(66, w / h, 0.1, 260);
    this.renderer.setSize(w, h, false);

    // Crisp RoomEnvironment PBR reflection map
    this.pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = this.pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.62;

    // Crisp, clear evening blue-hour base lighting (kills muddy blur & gray wash!)
    this.hemiLight = new THREE.HemisphereLight(0x8fb0df, 0x3f3026, 0.72);
    this.scene.add(this.hemiLight);

    this.moonDirLight = new THREE.DirectionalLight(0xb6cff2, 1.22);
    this.moonDirLight.position.set(16, 32, 34);
    if (!this.isSoftwareGl && !this.isMobile) {
      this.moonDirLight.castShadow = true;
      this.moonDirLight.shadow.mapSize.set(2048, 2048);
      this.moonDirLight.shadow.camera.left = -20;
      this.moonDirLight.shadow.camera.right = 20;
      this.moonDirLight.shadow.camera.top = 20;
      this.moonDirLight.shadow.camera.bottom = -20;
      this.moonDirLight.shadow.camera.near = 1;
      this.moonDirLight.shadow.camera.far = 65;
      this.moonDirLight.shadow.bias = -0.00025;
      this.moonDirLight.shadow.normalBias = 0.015;
      this.moonDirLight.shadow.radius = 1.2;
    }
    this.scene.add(this.moonDirLight);

    // Crisp warm halogen player flashlight
    this.flashlight = new THREE.SpotLight(0xffecd0, 32, 22, Math.PI * 0.22, 0.58, 1.25);
    this.flashlightTarget = new THREE.Object3D();
    this.scene.add(this.flashlight);
    this.scene.add(this.flashlightTarget);
    this.flashlight.target = this.flashlightTarget;

    // Build textures, Moscow 17-story apartment/stairwell/street/Metro & Andrey!
    this.textures = createMoscowTextures(this.renderer);
    this.world = buildMoscowWorld(this.scene, this.textures);
    for (const d of this.world.doors) {
      this.doorById.set(d.id, d);
    }
    this.syncFloorVisuals();
    this.world.tvLight.visible = false;
    this.andrey = createAndreyModel(this.textures);
    this.andrey.root.position.set(this.ax, 0, this.az);
    this.scene.add(this.andrey.root);

    // Load real 3D models asynchronously (non-blocking, with safe procedural fallbacks!)
    this.disposeModels = loadExternal3DModels({
      scene: this.scene,
      exteriorGroup: this.world.exteriorGroup,
      isSoftwareGl: this.isSoftwareGl,
      isMobile: this.isMobile,
      maxAniso: this.renderer.capabilities.getMaxAnisotropy(),
      shawarmaAnchor: this.world.shawarmaAnchor,
      fallbackCarGroups: this.world.fallbackCarGroups,
      disposed: () => this.disposed,
    });

    // Subtle floating dust motes in the apartment & stairwell air (lightweight atmosphere!)
    const dustCount = this.isMobile ? 75 : 120;
    const dustPos = new Float32Array(dustCount * 3);
    this.dustBaseY = new Float32Array(dustCount);
    for (let i = 0; i < dustCount; i++) {
      const inYard = i > dustCount * 0.78;
      dustPos[i * 3] = inYard ? (Math.random() - 0.5) * 20 : (Math.random() - 0.5) * 12.6;
      const y = inYard ? 0.8 + Math.random() * 4.5 : 0.45 + Math.random() * 2.35;
      dustPos[i * 3 + 1] = y;
      this.dustBaseY[i] = y;
      dustPos[i * 3 + 2] = inYard ? 10 + Math.random() * 16 : -12.4 + Math.random() * 20.5;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    const dustMat = new THREE.PointsMaterial({
      map: this.textures.dustSprite,
      color: 0xffeed0,
      size: 0.085,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.dustPoints = new THREE.Points(dustGeo, dustMat);
    this.scene.add(this.dustPoints);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.clearInputs);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);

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
      if (k === 'escape' && this.elevatorOpen) {
        this.closeElevator();
      } else if (k === 'e' || k === 'у') this.interact();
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

  private handleVisibilityChange = (): void => {
    if (document.hidden) this.clearInputs();
  };

  private clearInputs = (): void => {
    this.keys.clear();
    this.touchMoveX = 0;
    this.touchMoveY = 0;
  };

  setMoveInput(x: number, y: number): void {
    if (this.phase !== 'PLAYING') {
      this.touchMoveX = 0;
      this.touchMoveY = 0;
      return;
    }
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
    this.world.tvScreenMat.emissiveIntensity = 0;
    this.world.tvLight.intensity = 0;
    this.world.tvLight.visible = false;
    this.flashlight.color.setHex(0xffe7c2);
    this.caughtStage = 0;
    this.caughtBlackout = 0;
    this.caughtImpactFlash = 0;
    this.caughtFinal = false;
    this.lorePopup = null;
    this.lorePopupTimer = 0;
    this.endingId = null;
    this.locks = { aptKeyUnlocked: false, aptChainCut: false, intercomUnlocked: false };

    // Reset pickups
    for (const p of this.world.pickups) {
      p.collected = false;
      p.mesh.visible = true;
    }

    // Reset story notes & easter eggs
    for (const ls of this.world.loreSpots) {
      ls.read = false;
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
    this.showBanner('День 1 — сбеги от Андрея и его твидового пальто!');
    this.showAndreyLine('Ты куда собрался? Чай остывает, и пальто ещё не оценил!', 'patrol');
    this.emitSnapshot();
  }

  private resetPositionsForDay(): void {
    this.clearInputs();
    this.px = this.world.playerSpawn.x;
    this.pz = this.world.playerSpawn.z;
    this.py = STAND_HEIGHT;
    this.yaw = this.world.playerSpawn.yaw;
    this.pitch = 0;
    this.hidingSpot = null;
    this.crouching = false;
    this.currentFloor = APT_FLOOR;
    this.elevatorOpen = false;
    this.elevatorMovingTo = null;
    this.syncFloorVisuals();

    this.ax = this.world.andreySpawn.x;
    this.az = this.world.andreySpawn.z;
    this.aYaw = Math.PI * 0.5; // Facing east in hallway, away from bedroom!
    this.aState = 'PATROL';
    this.patrolIdx = 1; // Walks first to living room east & pauses naturally
    this.patrolPauseTimer = 2.6; // Let player start calmly in bedroom
    this.navPath = [];
    this.pathRecalcTimer = 0;
    this.stuckTimer = 0;
    this.stuckLastX = this.ax;
    this.stuckLastZ = this.az;
    this.searchTimer = 0;
    this.chaseCooldown = 0;
    this.lineCooldown = 7.5;
    this.spawnGraceTimer = 9.5;
    this.lorePopup = null;
    this.lorePopupTimer = 0;
    this.andrey.resetPose();
    this.andrey.root.position.set(this.ax, 0, this.az);
    this.andrey.root.rotation.y = this.aYaw;
  }

  pause(): void {
    if (this.phase !== 'PLAYING') return;
    horrorAudio.stopSpeech();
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
    horrorAudio.stopSpeech();
    this.clearInputs();
    this.phase = 'TITLE_MENU';
    this.hidingSpot = null;
    this.caughtFlash = false;
    this.caughtStage = 0;
    this.caughtBlackout = 0;
    this.caughtImpactFlash = 0;
    this.caughtFinal = false;
    this.flashlight.color.setHex(0xffe7c2);
    this.tvOn = false;
    this.tvTimer = 0;
    this.world.tvScreenMat.emissiveIntensity = 0;
    this.world.tvLight.intensity = 0;
    this.world.tvLight.visible = false;
    this.andreyLine = null;
    this.statusBanner = null;
    this.lorePopup = null;
    this.lorePopupTimer = 0;
    this.ax = 2.8;
    this.az = -9.75;
    this.aYaw = 0;
    this.navPath = [];
    this.andrey.resetPose();
    this.andrey.root.position.set(this.ax, 0, this.az);
    this.andrey.root.rotation.y = 0;
    this.emitSnapshot();
  }

  dismissLore(): void {
    this.lorePopup = null;
    this.lorePopupTimer = 0;
    this.emitSnapshot();
  }

  private unlockEnding(id: EndingId): void {
    if (!this.unlockedEndings.includes(id)) {
      this.unlockedEndings = [...this.unlockedEndings, id];
      saveUnlockedEndings(this.unlockedEndings);
    }
  }

  private triggerEnding(id: EndingId): void {
    this.clearInputs();
    this.unlockEnding(id);
    this.endingId = id;
    this.lorePopup = null;
    this.statusBanner = null;
    this.phase = 'VICTORY';
    horrorAudio.playVictory();
    if (id === 'receipt') {
      horrorAudio.speakAndrey('Эй, откуда у тебя этот чек?! Ладно, иди, только никому не показывай!', 'victory');
    } else if (id === 'shawarma') {
      horrorAudio.speakAndrey('Ооо, шаурма у метро! Ладно, брат, свободен. Бирку завтра сниму… наверное.', 'victory');
    } else {
      horrorAudio.speakAndrey('Стой! Куда ты уехал? А кто пальто оценит?!', 'victory');
    }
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

  toggleAdminFlag(key: keyof AdminState): void {
    this.admin = { ...this.admin, [key]: !this.admin[key] };
    if (key === 'godMode' && this.admin.godMode && this.aState === 'CHASE') {
      this.aState = 'PATROL';
      this.chaseCooldown = 0;
      this.navPath = [];
    }
    if (key === 'brightMode') {
      this.applyLightingPreset();
    }
    const labels: Record<keyof AdminState, string> = {
      godMode: this.admin.godMode ? 'Админ: невидимость ВКЛ' : 'Админ: невидимость ВЫКЛ',
      freezeAndrey: this.admin.freezeAndrey ? 'Админ: Андрей заморожен' : 'Админ: Андрей снова ходит',
      noclip: this.admin.noclip ? 'Админ: проход сквозь стены ВКЛ' : 'Админ: проход сквозь стены ВЫКЛ',
      fastMove: this.admin.fastMove ? 'Админ: скорость ×2.2 ВКЛ' : 'Админ: скорость ×2.2 ВЫКЛ',
      brightMode: this.admin.brightMode ? 'Админ: яркий осмотр ВКЛ' : 'Админ: обычный свет',
    };
    this.showBanner(labels[key]);
    this.emitSnapshot();
  }

  private applyLightingPreset(): void {
    if (this.admin.brightMode) {
      this.hemiLight.intensity = 1.65;
      this.moonDirLight.intensity = 1.45;
      this.scene.environmentIntensity = 0.95;
      this.renderer.toneMappingExposure = 1.35;
      this.fogRef.density = 0.0025;
    } else {
      this.hemiLight.intensity = 0.72;
      this.moonDirLight.intensity = 1.22;
      this.scene.environmentIntensity = 0.62;
      this.renderer.toneMappingExposure = 1.18;
      this.fogRef.density = this.pz >= 9.5 ? 0.0085 : 0.0052;
    }
  }

  private syncFloorVisuals(): void {
    const f = this.currentFloor;
    this.world.exteriorGroup.position.y = -(f - 1) * FLOOR_HEIGHT;
    this.world.floor1ExitGroup.visible = f === 1;
    this.world.floorWindowGroup.visible = f !== 1;
    const intercomDoor = this.doorById.get('door_intercom');
    if (intercomDoor) {
      intercomDoor.pivot.visible = f === 1;
    }
    if (this.andrey) {
      this.andrey.root.visible = f === APT_FLOOR || this.pz >= 9.5;
    }
    // Redraw glowing red LED elevator floor readout
    const eCtx = this.world.elevDisplayCtx;
    eCtx.fillStyle = '#140808';
    eCtx.fillRect(0, 0, 128, 64);
    eCtx.fillStyle = this.elevatorMovingTo !== null ? '#fbbf24' : '#ff453a';
    eCtx.font = 'bold 44px monospace';
    eCtx.textAlign = 'center';
    eCtx.textBaseline = 'middle';
    eCtx.fillText(String(f).padStart(2, '0'), 64, 34);
    this.world.elevDisplayTex.needsUpdate = true;

    // Redraw prominent stairwell wall floor plaque
    const pCtx = this.world.floorPlaqueCtx;
    pCtx.fillStyle = '#1e293b';
    pCtx.fillRect(0, 0, 256, 128);
    pCtx.strokeStyle = '#94a3b8';
    pCtx.lineWidth = 6;
    pCtx.strokeRect(4, 4, 248, 120);
    pCtx.fillStyle = '#f8fafc';
    pCtx.font = 'bold 34px sans-serif';
    pCtx.textAlign = 'center';
    pCtx.textBaseline = 'middle';
    pCtx.fillText(`ЭТАЖ ${f} / ${MAX_FLOORS}`, 128, 46);
    pCtx.fillStyle = f === 1 ? '#4ade80' : f === APT_FLOOR ? '#fbbf24' : '#94a3b8';
    pCtx.font = 'bold 20px sans-serif';
    pCtx.fillText(
      f === 1 ? 'ВЫХОД ВО ДВОР И МЕТРО' : f === APT_FLOOR ? 'КВ. 44–57 (НАШ ЭТАЖ)' : 'ЖИЛОЙ ЭТАЖ',
      128,
      90
    );
    this.world.floorPlaqueTex.needsUpdate = true;
  }

  openElevator(): void {
    if (this.phase !== 'PLAYING' || this.elevatorMovingTo !== null) return;
    this.elevatorOpen = true;
    this.clearInputs();
    horrorAudio.playIntercomBeep();
    this.emitSnapshot();
  }

  closeElevator(): void {
    this.elevatorOpen = false;
    this.emitSnapshot();
  }

  selectElevatorFloor(targetFloor: number): void {
    const f = Math.max(1, Math.min(MAX_FLOORS, Math.round(targetFloor)));
    this.elevatorOpen = false;
    if (f === this.currentFloor) {
      this.emitSnapshot();
      return;
    }
    this.elevatorMovingTo = f;
    this.elevatorRideTimer = 0.22;
    horrorAudio.playIntercomBeep();
    this.showBanner(`Лифт едет: ${this.currentFloor} → ${f} этаж...`);
    this.syncFloorVisuals();
    this.emitSnapshot();
  }

  private stepFloorByStairs(delta: number): void {
    const next = Math.max(1, Math.min(MAX_FLOORS, this.currentFloor + delta));
    if (next === this.currentFloor) return;
    this.currentFloor = next;
    this.elevDoorOpenAmt = 0;
    horrorAudio.playPlayerStep(false);
    this.syncFloorVisuals();
    if (next === 1) this.showBanner('Этаж 1 — выход во двор и к метро!');
    else if (next === APT_FLOOR) this.showBanner('Этаж 12 — наши квартиры (кв. 44–57)');
    else if (next === MAX_FLOORS) this.showBanner('Этаж 17 — последний этаж! Вид на Москву.');
    else this.showBanner(`Этаж ${next} / ${MAX_FLOORS}`);
    this.emitSnapshot();
  }

  adminUnlockAllDoors(): void {
    this.locks.aptKeyUnlocked = true;
    this.locks.aptChainCut = true;
    this.locks.intercomUnlocked = true;
    for (const d of this.world.doors) {
      d.open = true;
      d.targetAngle = d.openAngle;
      d.colliderActive = false;
    }
    horrorAudio.playUnlock();
    this.showBanner('Админ: все двери и замки открыты');
    this.emitSnapshot();
  }

  adminGiveAllItems(): void {
    for (const p of this.world.pickups) {
      p.collected = true;
      p.mesh.visible = false;
    }
    horrorAudio.playPickup();
    this.showBanner('Админ: выданы все 5 предметов (включая секретные)');
    this.emitSnapshot();
  }

  adminTeleport(zone: TeleportZoneId): void {
    const spots: Record<TeleportZoneId, { x: number; z: number; yaw: number; floor: number; label: string }> = {
      bedroom: { x: -4.25, z: -10.5, yaw: -Math.PI * 0.65, floor: APT_FLOOR, label: 'Спальня (кв. 47)' },
      kitchen: { x: -3.2, z: -3.6, yaw: Math.PI * 0.4, floor: APT_FLOOR, label: 'Кухня (кв. 47)' },
      living: { x: 2.2, z: -9.6, yaw: -Math.PI * 0.35, floor: APT_FLOOR, label: 'Гостиная (кв. 47)' },
      hallway: { x: 1.6, z: -3.4, yaw: Math.PI, floor: APT_FLOOR, label: 'Прихожая (кв. 47)' },
      stairwell: { x: 0, z: 5.0, yaw: Math.PI, floor: APT_FLOOR, label: 'Подъезд (12 этаж)' },
      lobby: { x: 0, z: 5.6, yaw: Math.PI, floor: 1, label: 'Подъезд (1 этаж)' },
      apt44: { x: -10.8, z: -1.4, yaw: 0, floor: APT_FLOOR, label: 'Кв. 44 (дядя Коля)' },
      apt45: { x: -14.2, z: 5.1, yaw: Math.PI * 0.5, floor: APT_FLOOR, label: 'Кв. 45 (Хрущёвка)' },
      apt46: { x: -7.8, z: 4.5, yaw: Math.PI * 0.5, floor: APT_FLOOR, label: 'Кв. 46 (тётя Галя)' },
      apt48: { x: 7.8, z: 4.5, yaw: -Math.PI * 0.5, floor: APT_FLOOR, label: 'Кв. 48 (Саша)' },
      apt49: { x: 14.5, z: 5.1, yaw: -Math.PI * 0.5, floor: APT_FLOOR, label: 'Кв. 49 (Евроремонт)' },
      apt50: { x: 10.8, z: -1.4, yaw: 0, floor: APT_FLOOR, label: 'Кв. 50 (Студия)' },
      apt51: { x: -22.2, z: 5.1, yaw: Math.PI * 0.5, floor: APT_FLOOR, label: 'Кв. 51 (Бригантина)' },
      apt52: { x: -16.2, z: -3.5, yaw: Math.PI * 0.5, floor: APT_FLOOR, label: 'Кв. 52 (Винный шкаф)' },
      apt53: { x: -26.5, z: -1.2, yaw: 0, floor: APT_FLOOR, label: 'Кв. 53 (Паркетная)' },
      apt54: { x: 24.2, z: 5.1, yaw: -Math.PI * 0.5, floor: APT_FLOOR, label: 'Кв. 54 (Айтишник)' },
      apt55: { x: 16.2, z: -3.5, yaw: -Math.PI * 0.5, floor: APT_FLOOR, label: 'Кв. 55 (Лофт)' },
      apt56: { x: 26.2, z: -3.5, yaw: -Math.PI * 0.5, floor: APT_FLOOR, label: 'Кв. 56 (Уют 01)' },
      apt57: { x: -32.2, z: 5.1, yaw: Math.PI * 0.5, floor: APT_FLOOR, label: 'Кв. 57 (Студия 5)' },
      yard: { x: 0, z: 16.5, yaw: Math.PI, floor: 1, label: 'Двор / машины' },
      street: { x: 0, z: 31.5, yaw: Math.PI, floor: 1, label: 'Улица / Шаурма 24ч' },
      metro: { x: 0, z: 42.5, yaw: Math.PI, floor: 1, label: 'У входа в метро' },
    };
    const t = spots[zone];
    this.hidingSpot = null;
    this.elevatorOpen = false;
    this.elevatorMovingTo = null;
    this.currentFloor = t.floor;
    this.syncFloorVisuals();
    this.px = t.x;
    this.pz = t.z;
    this.py = STAND_HEIGHT;
    this.yaw = t.yaw;
    this.pitch = 0;
    this.clearInputs();
    this.showBanner(`Телепорт: ${t.label}`);
    this.emitSnapshot();
  }

  interact(): void {
    if (this.phase !== 'PLAYING') return;
    horrorAudio.unlock();

    if (this.hidingSpot) {
      let ex = this.hidingSpot.exitPos.x;
      let ez = this.hidingSpot.exitPos.z;
      // Guarantee player never gets trapped inside bed/nightstand/wardrobe collider when exiting!
      if (this.collidesAt(ex, ez, PLAYER_RADIUS)) {
        const offsets = [
          [0, 0], [0.45, 0], [-0.45, 0], [0, 0.45], [0, -0.45],
          [0.75, 0.25], [0.75, -0.25], [-0.75, 0.25], [0.35, 0.75],
          [1.05, 0], [0, 1.05], [1.05, 0.55],
        ];
        for (const [ox, oz] of offsets) {
          if (!this.collidesAt(ex + ox, ez + oz, PLAYER_RADIUS)) {
            ex += ox;
            ez += oz;
            break;
          }
        }
      }
      this.px = ex;
      this.pz = ez;
      this.py = STAND_HEIGHT;
      this.hidingSpot = null;
      this.clearInputs();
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

  private showAndreyLine(text: string, mood: SpeechMood = 'patrol'): void {
    this.andreyLine = text;
    this.andreyLineTimer = 3.2;
    horrorAudio.speakAndrey(text, mood);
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

    // TV static distraction flicker (disable PointLight completely when off for mobile GPU savings!)
    if (this.tvOn) {
      this.world.tvLight.visible = true;
      this.tvTimer -= dt;
      const flick = 0.8 + Math.random() * 0.7;
      this.world.tvScreenMat.emissiveIntensity = flick;
      this.world.tvLight.intensity = 6.5 * flick;
      if (this.tvTimer <= 0) {
        this.tvOn = false;
        this.world.tvScreenMat.emissiveIntensity = 0;
        this.world.tvLight.intensity = 0;
        this.world.tvLight.visible = false;
      }
    }

    if (this.statusBannerTimer > 0) {
      this.statusBannerTimer -= dt;
      if (this.statusBannerTimer <= 0) this.statusBanner = null;
    }
    if (this.lorePopupTimer > 0) {
      this.lorePopupTimer -= dt;
      if (this.lorePopupTimer <= 0) this.lorePopup = null;
    }
    if (this.andreyLineTimer > 0) {
      this.andreyLineTimer -= dt;
      if (this.andreyLineTimer <= 0) this.andreyLine = null;
    }

    // Gentle atmospheric dust mote drift
    if (this.dustPoints) {
      const posAttr = this.dustPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < posAttr.count; i++) {
        posAttr.setY(i, this.dustBaseY[i] + Math.sin(this.elapsedTotal * 0.45 + i * 1.7) * 0.12);
      }
      posAttr.needsUpdate = true;
    }

    // TITLE MENU: Live cinematic showcase of photo-accurate Andrey in richly furnished living room!
    if (this.phase === 'TITLE_MENU') {
      const orbitA = Math.sin(this.elapsedTotal * 0.42) * 0.34;
      this.camera.position.set(2.85 + orbitA, 1.56, -7.72);
      this.camera.lookAt(2.8, 1.52, -9.75);
      this.andrey.root.position.set(2.8, 0, -9.75);
      this.andrey.root.rotation.y = Math.sin(this.elapsedTotal * 0.38) * 0.1;
      this.andrey.updateAnimation(dt, 0, this.elapsedTotal, false, false);
      this.flashlight.color.setHex(0xffe7c2);
      this.flashlight.intensity = 22;
      this.flashlight.position.set(2.85 + orbitA * 0.5, 1.62, -7.65);
      this.flashlightTarget.position.set(2.8, 1.58, -9.75);
      return;
    }

    // 3 COMPLETELY DIFFERENT, ESCALATING 3D CAUGHT CUTSCENES!
    if (this.phase === 'DAY_CAUGHT') {
      this.caughtElapsed += dt;
      const t = this.caughtElapsed;
      const num = this.caughtNumber;

      this.andrey.root.position.set(this.ax, 0, this.az);
      this.andrey.root.rotation.y = Math.atan2(this.caughtDirX, this.caughtDirZ);
      this.andrey.updateCaughtPose(t, num);

      const rightX = -this.caughtDirZ;
      const rightZ = this.caughtDirX;
      let camDist = this.caughtBaseDist;
      let camY = 1.54;
      let shakeX = 0;
      let shakeY = 0;
      let roll = 0;
      let lookY = 1.56;
      let lightColor = 0xffe7c2;
      let lightIntensity = 18;
      let stage: 0 | 1 | 2 | 3 = 1;

      const once = (key: string, fn: () => void) => {
        if (!this.caughtCueFlags.has(key)) {
          this.caughtCueFlags.add(key);
          fn();
        }
      };

      if (num === 1) {
        // ===== SCENE 1: «Предупреждение за воротник» (0..3.4s) =====
        lightColor = 0xffe4b5;
        if (t < 0.48) {
          stage = 1;
          const p = Math.min(1, t / 0.34);
          camDist = THREE.MathUtils.lerp(1.36, 0.94, 1 - Math.pow(1 - p, 3));
          camY = 1.56;
          lookY = 1.6;
          this.caughtImpactFlash = Math.max(0, 0.38 - t * 1.2);
          this.caughtBlackout = 0;
        } else if (t < 1.38) {
          stage = 2;
          const st = t - 0.48;
          const sway = Math.sin(st * 19);
          camDist = 0.92 + Math.sin(st * 12) * 0.04;
          camY = 1.57 + Math.abs(sway) * 0.04;
          shakeX = sway * 0.075;
          roll = sway * 0.1;
          lookY = 1.6;
          this.caughtImpactFlash = 0;
          if (t >= this.caughtNextShakeSfx) {
            this.caughtNextShakeSfx = t + 0.32;
            horrorAudio.playGrabShake();
          }
        } else if (t < 1.82) {
          stage = 3;
          const p = Math.min(1, (t - 1.38) / 0.4);
          camDist = THREE.MathUtils.lerp(0.92, 1.08, p);
          roll = THREE.MathUtils.lerp(0, -0.06, p);
          this.caughtImpactFlash = 0;
        } else if (t < 2.16) {
          stage = 3;
          once('d1_slap', () => {
            horrorAudio.playSlapImpact();
            this.caughtImpactFlash = 0.85;
          });
          const p = Math.min(1, (t - 1.82) / 0.34);
          camDist = THREE.MathUtils.lerp(1.08, 1.44, p);
          camY = THREE.MathUtils.lerp(1.56, 0.78, p * p);
          roll = THREE.MathUtils.lerp(-0.06, 0.95, p);
          lookY = THREE.MathUtils.lerp(1.58, 1.38, p);
          this.caughtImpactFlash = Math.max(0, 0.85 - p * 2.1);
        } else {
          stage = 3;
          once('d1_thud', () => horrorAudio.playFloorThud());
          const ft = t - 2.16;
          const settle = Math.min(1, ft / 0.28);
          camDist = 1.44 + settle * 0.1;
          camY = THREE.MathUtils.lerp(0.78, 0.42, settle);
          roll = THREE.MathUtils.lerp(0.95, 0.88, settle);
          lookY = 1.5;
          this.caughtImpactFlash = 0;
          this.caughtBlackout = Math.min(1, Math.max(0, (ft - 0.35) / 0.82));
        }
      } else if (num === 2) {
        // ===== SCENE 2: «Жёсткий допрос и двойной удар» (0..4.4s) =====
        lightColor = Math.sin(t * 20) > 0 ? 0xff7b66 : 0xffcbb0;
        lightIntensity = 22;
        if (t < 0.42) {
          // Lifts player straight UP by collar!
          stage = 1;
          const p = Math.min(1, t / 0.3);
          camDist = THREE.MathUtils.lerp(1.3, 0.82, 1 - Math.pow(1 - p, 3));
          camY = THREE.MathUtils.lerp(1.56, 1.72, p);
          lookY = 1.56;
          this.caughtImpactFlash = Math.max(0, 0.52 - t * 1.6);
          this.caughtBlackout = 0;
        } else if (t < 1.18) {
          // Vertical lift-and-drop violent shake!
          stage = 2;
          const st = t - 0.42;
          const lift = Math.sin(st * 24);
          camDist = 0.8;
          camY = 1.68 + lift * 0.12;
          shakeX = Math.cos(st * 18) * 0.08;
          roll = lift * 0.14;
          lookY = 1.56;
          if (t >= this.caughtNextShakeSfx) {
            this.caughtNextShakeSfx = t + 0.24;
            horrorAudio.playGrabShake();
          }
        } else if (t < 1.56) {
          // Windup LEFT hook
          stage = 2;
          const p = Math.min(1, (t - 1.18) / 0.32);
          camDist = THREE.MathUtils.lerp(0.8, 0.96, p);
          camY = 1.58;
          roll = THREE.MathUtils.lerp(0, -0.1, p);
        } else if (t < 1.92) {
          // HIT #1: LEFT HOOK — snaps head hard to the RIGHT!
          stage = 3;
          once('d2_hit1', () => {
            horrorAudio.playSlapImpact();
            this.caughtImpactFlash = 0.9;
          });
          const p = Math.min(1, (t - 1.56) / 0.36);
          const whip = Math.sin(Math.min(1, p * 1.4) * Math.PI);
          camDist = 0.98 + whip * 0.16;
          camY = 1.52;
          shakeX = whip * 0.22;
          roll = whip * -0.45;
          lookY = 1.58;
          this.caughtImpactFlash = Math.max(0, 0.9 - p * 2.4);
        } else if (t < 2.42) {
          // Windup brutal RIGHT cross
          stage = 3;
          const p = Math.min(1, (t - 1.92) / 0.38);
          camDist = THREE.MathUtils.lerp(0.98, 1.06, p);
          camY = 1.56;
          shakeX = THREE.MathUtils.lerp(0, -0.05, p);
          roll = THREE.MathUtils.lerp(0, 0.14, p);
          this.caughtImpactFlash = 0;
        } else if (t < 2.78) {
          // HIT #2: HEAVY RIGHT CROSS — blasts player LEFT onto the floor!
          stage = 3;
          once('d2_hit2', () => {
            horrorAudio.playHeavyPunch();
            this.caughtImpactFlash = 1.0;
          });
          const p = Math.min(1, (t - 2.42) / 0.36);
          camDist = THREE.MathUtils.lerp(1.06, 1.52, p);
          camY = THREE.MathUtils.lerp(1.56, 0.62, p * p);
          shakeX = -Math.sin(p * 18) * 0.18;
          roll = THREE.MathUtils.lerp(0.14, -1.32, Math.pow(p, 0.72));
          lookY = THREE.MathUtils.lerp(1.58, 1.35, p);
          this.caughtImpactFlash = Math.max(0, 1.0 - p * 2.1);
        } else {
          // Andrey looms over fallen player on floor, blinking eyes close heavily
          stage = 3;
          once('d2_thud', () => horrorAudio.playFloorThud());
          const ft = t - 2.78;
          const settle = Math.min(1, ft / 0.25);
          camDist = 1.48 - settle * 0.16; // Slowly leans closer overhead!
          camY = THREE.MathUtils.lerp(0.62, 0.32, settle);
          roll = -1.24 + Math.sin(ft * 6) * 0.03;
          lookY = 1.52;
          this.caughtImpactFlash = 0;
          if (ft < 0.4) this.caughtBlackout = Math.min(0.68, ft * 1.7);
          else if (ft < 0.72) this.caughtBlackout = THREE.MathUtils.lerp(0.68, 0.18, (ft - 0.4) / 0.32);
          else this.caughtBlackout = Math.min(1, 0.18 + ((ft - 0.72) / 0.8) * 0.92);
        }
      } else {
        // ===== SCENE 3 (FINALE): «Безжалостный разнос и нокаут» (0..5.6s) =====
        lightColor = Math.sin(t * 32) > 0 ? 0xff4238 : 0xffd2cc;
        lightIntensity = 25;
        if (t < 0.38) {
          stage = 1;
          const p = Math.min(1, t / 0.24);
          camDist = THREE.MathUtils.lerp(1.24, 0.72, 1 - Math.pow(1 - p, 3));
          camY = 1.62;
          lookY = 1.62;
          this.caughtImpactFlash = Math.max(0, 0.7 - t * 2.0);
          this.caughtBlackout = 0;
        } else if (t < 1.12) {
          stage = 2;
          const st = t - 0.38;
          const s = Math.sin(st * 32);
          camDist = 0.72 + Math.sin(st * 18) * 0.06;
          camY = 1.62 + s * 0.08;
          shakeX = s * 0.125;
          shakeY = Math.cos(st * 34) * 0.05;
          roll = s * 0.2;
          lookY = 1.62;
          this.caughtImpactFlash = 0;
          if (t >= this.caughtNextShakeSfx) {
            this.caughtNextShakeSfx = t + 0.19;
            horrorAudio.playGrabShake();
          }
        } else if (t < 1.48) {
          stage = 2;
          const p = Math.min(1, (t - 1.12) / 0.3);
          camDist = THREE.MathUtils.lerp(0.72, 0.94, p);
          roll = 0;
        } else if (t < 1.76) {
          // COMBO HIT #1: RIGHT whip!
          stage = 3;
          once('d3_h1', () => {
            horrorAudio.playSlapImpact();
            this.caughtImpactFlash = 0.85;
          });
          const p = Math.min(1, (t - 1.48) / 0.28);
          const w = Math.sin(Math.min(1, p * 1.45) * Math.PI);
          camDist = 0.96 + w * 0.14;
          shakeX = -w * 0.22;
          roll = w * 0.42;
          this.caughtImpactFlash = Math.max(0, 0.85 - p * 2.8);
        } else if (t < 2.1) {
          stage = 3;
          const p = Math.min(1, (t - 1.76) / 0.28);
          camDist = 0.96;
          shakeX = 0;
          roll = THREE.MathUtils.lerp(0.1, -0.1, p);
          this.caughtImpactFlash = 0;
        } else if (t < 2.38) {
          // COMBO HIT #2: LEFT whip!
          stage = 3;
          once('d3_h2', () => {
            horrorAudio.playHeavyPunch();
            this.caughtImpactFlash = 0.95;
          });
          const p = Math.min(1, (t - 2.1) / 0.28);
          const w = Math.sin(Math.min(1, p * 1.45) * Math.PI);
          camDist = 0.98 + w * 0.18;
          shakeX = w * 0.26;
          roll = w * -0.5;
          this.caughtImpactFlash = Math.max(0, 0.95 - p * 2.8);
        } else if (t < 2.98) {
          // Terrifying overhead windup — slow slight pull-up looking at his raised arms!
          stage = 3;
          const p = Math.min(1, (t - 2.38) / 0.5);
          camDist = THREE.MathUtils.lerp(0.98, 1.18, p);
          camY = THREE.MathUtils.lerp(1.56, 1.24, p);
          lookY = THREE.MathUtils.lerp(1.58, 1.72, p);
          roll = Math.sin(t * 16) * 0.04;
          this.caughtImpactFlash = 0;
        } else if (t < 3.36) {
          // COMBO HIT #3: DOUBLE-HANDED KNOCKOUT SLAM!
          stage = 3;
          once('d3_ko', () => {
            horrorAudio.playKnockoutBoom();
            this.caughtImpactFlash = 1.0;
          });
          const p = Math.min(1, (t - 2.98) / 0.38);
          camDist = THREE.MathUtils.lerp(1.18, 1.62, p);
          camY = THREE.MathUtils.lerp(1.24, 0.28, p * p);
          shakeX = Math.sin(p * 36) * 0.16 * (1 - p * 0.4);
          roll = THREE.MathUtils.lerp(0, 1.92, Math.pow(p, 0.72)); // Almost upside down!
          lookY = THREE.MathUtils.lerp(1.72, 1.42, p);
          this.caughtImpactFlash = Math.max(0, 1.0 - p * 1.9);
        } else if (t < 4.75) {
          // Upside-down floor gaze with disoriented sway
          stage = 3;
          once('d3_thud', () => horrorAudio.playFloorThud());
          const ft = t - 3.36;
          camDist = THREE.MathUtils.lerp(1.62, 1.12, Math.min(1, ft / 1.1));
          camY = 0.28;
          roll = 1.88 + Math.sin(ft * 4.5) * 0.06;
          lookY = 1.54;
          this.caughtImpactFlash = 0;
          if (ft < 0.45) this.caughtBlackout = Math.min(0.75, ft * 1.6);
          else if (ft < 0.85) this.caughtBlackout = THREE.MathUtils.lerp(0.75, 0.14, (ft - 0.45) / 0.4);
          else this.caughtBlackout = 0.14;
        } else {
          // FINAL REACH straight into camera lens → abrupt black cut!
          stage = 3;
          once('d3_reach', () => horrorAudio.playFinalReach());
          const p = Math.min(1, (t - 4.75) / 0.55);
          camDist = THREE.MathUtils.lerp(1.12, 0.58, p);
          camY = THREE.MathUtils.lerp(0.28, 1.26, p);
          roll = THREE.MathUtils.lerp(1.88, 0.35, p);
          shakeX = Math.sin(t * 48) * 0.09 * p;
          lookY = 1.58;
          this.caughtBlackout = Math.min(1, Math.max(0, (p - 0.42) / 0.4));
        }
      }

      const cx = this.ax + this.caughtDirX * camDist + rightX * shakeX;
      const cz = this.az + this.caughtDirZ * camDist + rightZ * shakeX;
      this.camera.position.set(cx, camY + shakeY, cz);
      this.camera.lookAt(this.ax, lookY, this.az);
      this.camera.rotateZ(roll);

      this.flashlight.color.setHex(lightColor);
      this.flashlight.intensity = lightIntensity;
      this.flashlight.position.set(
        this.ax + this.caughtDirX * 0.9 + rightX * 0.28,
        stage === 3 && camY < 0.65 ? 0.5 : 1.15,
        this.az + this.caughtDirZ * 0.9 + rightZ * 0.28
      );
      this.flashlightTarget.position.set(this.ax, 1.62, this.az);

      this.caughtStage = stage;
      this.caughtSnapTimer -= dt;
      if (this.caughtSnapTimer <= 0) {
        this.caughtSnapTimer = 0.04;
        this.emitSnapshot();
      }

      if (t >= this.caughtDuration) {
        this.flashlight.color.setHex(0xfff1cc);
        this.caughtFlash = false;
        this.caughtStage = 0;
        this.caughtBlackout = 0;
        this.caughtImpactFlash = 0;
        if (this.caughtFinal) {
          this.unlockEnding('caught');
          this.endingId = 'caught';
          this.phase = 'GAME_OVER';
        } else {
          this.phase = 'PLAYING';
          this.resetPositionsForDay();
          this.showBanner(`День ${this.day} из ${MAX_DAYS} — будь тише!`);
        }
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
      const moving = mag > 0.12;
      if (moving) {
        const nf = fwd / Math.max(1, mag);
        const ns = strafe / Math.max(1, mag);
        const baseSpeed = this.crouching ? CROUCH_SPEED : WALK_SPEED;
        const speed = this.admin.fastMove ? baseSpeed * 2.2 : baseSpeed;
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
          // Footsteps alert Andrey only when close (crouching is completely silent!)
          if (!this.crouching && !this.admin.godMode && this.spawnGraceTimer <= 0) {
            const dStep = Math.hypot(this.px - this.ax, this.pz - this.az);
            const hearingRange = this.hasWallBetween(this.ax, this.az, this.px, this.pz) ? 1.8 : 3.6;
            if (dStep < hearingRange) {
              this.alertAndrey(this.px, this.pz, 'heard');
            }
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

    // Smooth animated elevator ride between floors 1..17
    if (this.elevatorMovingTo !== null) {
      this.elevatorRideTimer -= dt;
      if (this.elevatorRideTimer <= 0) {
        const dir = this.elevatorMovingTo > this.currentFloor ? 1 : -1;
        this.currentFloor += dir;
        this.elevatorRideTimer = 0.16;
        if (this.currentFloor === this.elevatorMovingTo) {
          this.elevatorMovingTo = null;
          this.elevDoorOpenAmt = 1;
          horrorAudio.playIntercomBeep();
          if (this.currentFloor === 1) {
            this.showBanner('Этаж 1 — выход во двор и к метро «Текстильщики»!');
          } else if (this.currentFloor === APT_FLOOR) {
            this.showBanner('Этаж 12 — наши квартиры (кв. 44–57)');
          } else {
            this.showBanner(`Приехали: этаж ${this.currentFloor} / ${MAX_FLOORS}`);
          }
        }
        this.syncFloorVisuals();
        this.emitSnapshot();
      }
    }
    // Smooth elevator steel doors sliding open/closed
    const targetOpen = this.elevatorMovingTo === null && this.elevatorOpen ? 0.62 : Math.max(0, this.elevDoorOpenAmt * 0.62);
    this.elevDoorOpenAmt = Math.max(0, this.elevDoorOpenAmt - dt * 0.35);
    this.world.elevDoorL.position.z = THREE.MathUtils.damp(this.world.elevDoorL.position.z, 1.73 - targetOpen, 7, dt);
    this.world.elevDoorR.position.z = THREE.MathUtils.damp(this.world.elevDoorR.position.z, 2.47 + targetOpen, 7, dt);

    // Subtle crisp fog balance indoors vs outdoors
    if (!this.admin.brightMode) {
      const targetFog = this.pz >= 9.5 ? 0.0085 : 0.0052;
      this.fogRef.density = THREE.MathUtils.damp(this.fogRef.density, targetFog, 3, dt);
    }

    // Update Flashlight SpotLight aligned with camera forward
    this.flashlight.intensity = this.flashlightOn ? 32 : 0;
    this.flashlight.position.copy(this.camera.position);
    this.camera.getWorldDirection(_vec3A);
    this.flashlightTarget.position.copy(this.camera.position).addScaledVector(_vec3A, 6);

    // Check Victory — ONLY when actually stepping inside Metro «Текстильщики» pavilion on Floor 1!
    if (
      this.currentFloor === 1 &&
      this.pz > 49.0 &&
      Math.abs(this.px) < 5.0 &&
      !this.admin.godMode &&
      !this.admin.noclip
    ) {
      this.triggerEnding('metro');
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
    if (this.admin.noclip) {
      this.px = Math.max(-55, Math.min(55, nx));
      this.pz = Math.max(-55, Math.min(55, nz));
      return;
    }
    if (!this.collidesAt(nx, nz, PLAYER_RADIUS)) {
      this.px = nx;
      this.pz = nz;
    }
  }

  private collidesAt(x: number, z: number, radius: number): boolean {
    const col = this.world.colliders;
    for (let i = 0; i < col.length; i++) {
      const c = col[i];
      if (this.currentFloor === 1 && c === this.world.floor1OnlyWallCollider) continue;
      if (this.currentFloor === APT_FLOOR && this.world.aptWingBlockColliders.includes(c)) continue;
      if (c.id) {
        const door = this.doorById.get(c.id);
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
          label: this.hidingSpot.label.includes('кровать')
            ? 'Вылезти из-под кровати'
            : `Вылезти (${this.hidingSpot.label})`,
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

    // Elevator & multi-floor stairs inside stairwell (1..17 этажи)
    if (this.pz >= 0 && this.pz <= 9.6 && Math.abs(this.px) <= 5.5) {
      consider(
        this.world.elevInteractPos,
        2.9,
        {
          id: 'elevator_btn',
          label: `Лифт (сейчас ${this.currentFloor} эт.)`,
          subLabel: 'Выбрать этаж 1–17',
          actionType: 'special',
        },
        () => this.openElevator()
      );
      if (this.currentFloor < MAX_FLOORS) {
        consider(
          this.world.stairUpPos,
          2.6,
          {
            id: 'stair_up',
            label: `Подняться выше (${this.currentFloor + 1} эт.)`,
            actionType: 'door',
          },
          () => this.stepFloorByStairs(1)
        );
      }
      if (this.currentFloor > 1) {
        consider(
          this.world.stairDownPos,
          2.6,
          {
            id: 'stair_down',
            label: `Спуститься ниже (${this.currentFloor - 1} эт.)`,
            actionType: 'door',
          },
          () => this.stepFloorByStairs(-1)
        );
      }
    }

    // Doors
    for (const d of this.world.doors) {
      if (d.lockType === 'intercom' && this.currentFloor !== 1) continue;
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
          this.clearInputs();
          this.hidingSpot = h;
          this.yaw = h.hideYaw;
          this.pitch = 0;
          horrorAudio.playDoorCreak(true);
        }
      );
    }

    // Secret Ending Prompts right when player confronts Andrey directly (no wall between!)
    if (!this.hidingSpot) {
      const distAndrey = Math.hypot(this.px - this.ax, this.pz - this.az);
      const canSeeAndrey = distAndrey < 4.1 && !this.hasWallBetween(this.ax, this.az, this.px, this.pz);
      if (this.hasItem('shawarma') && canSeeAndrey) {
        this.currentInteract = {
          prompt: {
            id: 'secret_shawarma',
            label: 'Угостить Андрея шаурмой!',
            subLabel: 'Секретная добрая концовка',
            actionType: 'special',
          },
          exec: () => this.triggerEnding('shawarma'),
        };
        return;
      }
      if (this.hasItem('coatReceipt') && canSeeAndrey && distAndrey < 3.9) {
        this.currentInteract = {
          prompt: {
            id: 'secret_receipt',
            label: 'Показать чек на пальто (1 990 ₽)!',
            subLabel: 'Секретная концовка · Троллинг',
            actionType: 'special',
          },
          exec: () => this.triggerEnding('receipt'),
        };
        return;
      }
    }

    // Story notes & funny Moscow easter eggs
    for (const ls of this.world.loreSpots) {
      consider(
        ls.pos,
        2.6,
        {
          id: ls.id,
          label: ls.label,
          subLabel: ls.isNote && ls.read ? 'Уже прочитано' : undefined,
          actionType: 'lore',
        },
        () => {
          ls.read = true;
          this.lorePopup = { title: ls.title, text: ls.text };
          this.lorePopupTimer = 6.5;
          if (ls.noisy) {
            horrorAudio.playLockedRattle();
            this.alertAndrey(ls.pos.x, ls.pos.z, 'heard');
          } else {
            horrorAudio.playPickup();
          }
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
          this.showBanner('ТВ включён — Андрей идёт смотреть «Поле Чудес»!');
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
    if (p.id === 'coatReceipt') {
      this.showBanner('Найден чек на 1 990 ₽! Подойди к Андрею — можно его затроллить!');
    } else if (p.id === 'shawarma') {
      this.showBanner('Найдена тёплая шаурма! Подойди к Андрею — можно договориться!');
    } else {
      this.showBanner(`Найдено: ${p.name}`);
    }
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
        this.showBanner('Нужен Чип домофона (в кв. 46 у тёти Гали!)');
        return;
      }
    }

    d.open = !d.open;
    d.targetAngle = d.open ? d.openAngle : 0;
    horrorAudio.playDoorCreak(d.open);

    if (Math.hypot(d.worldCenter.x - this.ax, d.worldCenter.z - this.az) < 5.2) {
      this.alertAndrey(d.worldCenter.x, d.worldCenter.z, 'heard');
    }
  }

  private alertAndrey(x: number, z: number, reason: 'heard' | 'tv'): void {
    if (this.aState === 'CHASE') return;
    if (reason === 'heard' && this.spawnGraceTimer > 0) return;
    this.aState = 'INVESTIGATE';
    this.investigateTarget.set(x, 0, z);
    if (this.lineCooldown <= 0 || reason === 'tv') {
      this.showAndreyLine(pick(ANDREY_LINES_INVESTIGATE), 'investigate');
      this.lineCooldown = 7;
    }
  }

  private hasWallBetween(x1: number, z1: number, x2: number, z2: number): boolean {
    const col = this.world.colliders;
    for (let i = 0; i < col.length; i++) {
      const c = col[i];
      if (c.id) {
        const door = this.doorById.get(c.id);
        if (door && !door.colliderActive) continue;
      }
      if (segmentIntersectsAABB(x1, z1, x2, z2, c.minX, c.maxX, c.minZ, c.maxZ)) {
        return true;
      }
    }
    return false;
  }

  private canSeePlayer(): boolean {
    if (this.currentFloor !== APT_FLOOR && this.pz < 9.5) return false;
    if (this.hidingSpot || this.admin.godMode || this.spawnGraceTimer > 0) return false;
    const dx = this.px - this.ax;
    const dz = this.pz - this.az;
    const dist = Math.hypot(dx, dz);
    const maxSight = this.crouching ? 4.4 : 6.8;
    if (dist > maxSight) return false;

    // Fairer forward field-of-view cone when not already chasing (sneaking past behind works!)
    if (this.aState !== 'CHASE' && dist > 1.25) {
      const fwdX = Math.sin(this.aYaw);
      const fwdZ = Math.cos(this.aYaw);
      const dot = (dx / dist) * fwdX + (dz / dist) * fwdZ;
      if (dot < 0.34) return false;
    }

    // Exact analytical slab intersection against every active wall & closed door
    if (this.hasWallBetween(this.ax, this.az, this.px, this.pz)) return false;
    return true;
  }

  private isNodeBlockedByLock(nodeId: string): boolean {
    if (nodeId === 'door_apt_front' && !this.locks.aptChainCut) return true;
    if (nodeId === 'door_intercom' && !this.locks.intercomUnlocked) return true;
    return false;
  }

  private findClosestNavNode(x: number, z: number): number {
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < this.world.navNodes.length; i++) {
      const n = this.world.navNodes[i];
      if (this.isNodeBlockedByLock(n.id)) continue;
      const d = Math.hypot(n.x - x, n.z - z);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    return bestIdx;
  }

  private computeNavPath(goalX: number, goalZ: number): THREE.Vector3[] {
    const nodes = this.world.navNodes;
    const startIdx = this.findClosestNavNode(this.ax, this.az);
    const goalIdx = this.findClosestNavNode(goalX, goalZ);
    if (startIdx === goalIdx) {
      return [new THREE.Vector3(goalX, 0, goalZ)];
    }

    // Standard BFS shortest path through unlocked doorway nodes
    const queue: number[] = [startIdx];
    const parent = new Map<number, number>();
    parent.set(startIdx, -1);

    let found = false;
    while (queue.length > 0) {
      const cur = queue.shift()!;
      if (cur === goalIdx) {
        found = true;
        break;
      }
      for (const next of nodes[cur].neighbors) {
        if (parent.has(next)) continue;
        if (this.isNodeBlockedByLock(nodes[next].id)) continue;
        parent.set(next, cur);
        queue.push(next);
      }
    }

    if (!found) {
      return [];
    }

    const indices: number[] = [];
    let c = goalIdx;
    while (c !== -1) {
      indices.push(c);
      c = parent.get(c)!;
    }
    indices.reverse();

    const path: THREE.Vector3[] = [];
    for (let i = 1; i < indices.length; i++) {
      const n = nodes[indices[i]];
      path.push(new THREE.Vector3(n.x, 0, n.z));
    }
    path.push(new THREE.Vector3(goalX, 0, goalZ));
    return path;
  }

  private hasClearWalkLine(x1: number, z1: number, x2: number, z2: number): boolean {
    const dist = Math.hypot(x2 - x1, z2 - z1);
    const steps = Math.max(4, Math.ceil(dist / 0.35));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const sx = x1 + (x2 - x1) * t;
      const sz = z1 + (z2 - z1) * t;
      if (this.collidesAt(sx, sz, 0.25)) return false;
    }
    return true;
  }

  private advancePatrolIndex(): void {
    const total = this.world.patrolPoints.length;
    for (let tries = 0; tries < total; tries++) {
      this.patrolIdx = (this.patrolIdx + 1) % total;
      const candidate = this.world.patrolPoints[this.patrolIdx];
      const path = this.computeNavPath(candidate.x, candidate.z);
      if (path.length > 0) {
        this.navPath = path;
        return;
      }
    }
    this.patrolIdx = 0;
    this.navPath = [new THREE.Vector3(this.world.andreySpawn.x, 0, this.world.andreySpawn.z)];
  }

  private updateAndreyAI(dt: number): void {
    if (this.admin.freezeAndrey) {
      this.andrey.root.position.set(this.ax, 0, this.az);
      this.andrey.root.rotation.y = this.aYaw;
      this.andrey.updateAnimation(dt, 0, this.elapsedTotal, false, true);
      return;
    }
    this.lineCooldown = Math.max(0, this.lineCooldown - dt);
    this.chaseCooldown = Math.max(0, this.chaseCooldown - dt);
    this.pathRecalcTimer = Math.max(0, this.pathRecalcTimer - dt);
    this.spawnGraceTimer = Math.max(0, this.spawnGraceTimer - dt);

    const distToPlayer = Math.hypot(this.px - this.ax, this.pz - this.az);

    if (this.canSeePlayer() && this.pz < 24.5) {
      if (this.aState !== 'CHASE') {
        this.aState = 'CHASE';
        horrorAudio.playChaseSting();
        this.showAndreyLine(pick(ANDREY_LINES_CHASE), 'chase');
      }
      this.investigateTarget.set(this.px, 0, this.pz);
      this.chaseCooldown = 2.2;
    } else if (this.aState === 'CHASE' && this.chaseCooldown <= 0) {
      this.aState = 'SEARCH';
      this.searchTimer = 3.2;
      this.navPath = [];
    }

    let finalGoalX = this.ax;
    let finalGoalZ = this.az;
    let moveSpeed = 0;

    if (this.aState === 'PATROL') {
      if (this.patrolPauseTimer > 0) {
        this.patrolPauseTimer -= dt;
        moveSpeed = 0;
      } else {
        const wp = this.world.patrolPoints[this.patrolIdx];
        finalGoalX = wp.x;
        finalGoalZ = wp.z;
        moveSpeed = 1.18 + (this.day - 1) * 0.12;
        if (Math.hypot(wp.x - this.ax, wp.z - this.az) < 0.72) {
          this.advancePatrolIndex();
          this.patrolPauseTimer = 1.6 + Math.random() * 0.8;
          const nextWp = this.world.patrolPoints[this.patrolIdx];
          finalGoalX = nextWp.x;
          finalGoalZ = nextWp.z;
        } else if (this.navPath.length === 0 && this.pathRecalcTimer <= 0) {
          this.navPath = this.computeNavPath(finalGoalX, finalGoalZ);
          if (this.navPath.length === 0) this.advancePatrolIndex();
          this.pathRecalcTimer = 0.8;
        }
      }
      if (this.lineCooldown <= 0) {
        this.lineCooldown = 13 + Math.random() * 7;
        this.showAndreyLine(pick(ANDREY_LINES_PATROL), 'patrol');
      }
    } else if (this.aState === 'INVESTIGATE') {
      finalGoalX = this.investigateTarget.x;
      finalGoalZ = this.investigateTarget.z;
      moveSpeed = 1.45;
      if (Math.hypot(finalGoalX - this.ax, finalGoalZ - this.az) < 1.05) {
        this.aState = 'SEARCH';
        this.searchTimer = 2.8;
        this.navPath = [];
      } else if (this.navPath.length === 0 && this.pathRecalcTimer <= 0) {
        this.navPath = this.computeNavPath(finalGoalX, finalGoalZ);
        if (this.navPath.length === 0) {
          this.aState = 'PATROL';
          this.advancePatrolIndex();
        }
        this.pathRecalcTimer = 0.6;
      }
    } else if (this.aState === 'CHASE') {
      finalGoalX = this.investigateTarget.x;
      finalGoalZ = this.investigateTarget.z;
      moveSpeed = 1.98 + (this.day - 1) * 0.16;
      if (this.hasClearWalkLine(this.ax, this.az, finalGoalX, finalGoalZ)) {
        this.navPath = [this.investigateTarget.clone()];
      } else if (this.pathRecalcTimer <= 0) {
        this.navPath = this.computeNavPath(finalGoalX, finalGoalZ);
        this.pathRecalcTimer = 0.45;
      }
    } else if (this.aState === 'SEARCH') {
      this.searchTimer -= dt;
      if (this.searchTimer <= 0) {
        this.aState = 'PATROL';
        this.advancePatrolIndex();
        this.patrolPauseTimer = 0.6;
      }
    }

    // Move Andrey toward next waypoint in BFS path (zero blind wall-hugging!)
    if (moveSpeed > 0) {
      let stepX = finalGoalX;
      let stepZ = finalGoalZ;

      while (this.navPath.length > 0 && Math.hypot(this.navPath[0].x - this.ax, this.navPath[0].z - this.az) < 0.48) {
        this.navPath.shift();
      }
      if (this.navPath.length > 0) {
        stepX = this.navPath[0].x;
        stepZ = this.navPath[0].z;
      }

      const dx = stepX - this.ax;
      const dz = stepZ - this.az;
      const d = Math.hypot(dx, dz);
      const aRadius = 0.27;
      if (d > 0.08) {
        const vx = (dx / d) * moveSpeed;
        const vz = (dz / d) * moveSpeed;
        const movedX = !this.collidesAt(this.ax + vx * dt, this.az, aRadius);
        if (movedX) this.ax += vx * dt;
        const movedZ = !this.collidesAt(this.ax, this.az + vz * dt, aRadius);
        if (movedZ) this.az += vz * dt;

        // If brushing a furniture edge, gently slide perpendicularly toward open floor
        if (!movedX && !movedZ) {
          const perpX = -vz * dt * 0.7;
          const perpZ = vx * dt * 0.7;
          if (!this.collidesAt(this.ax + perpX, this.az + perpZ, aRadius)) {
            this.ax += perpX;
            this.az += perpZ;
          } else if (!this.collidesAt(this.ax - perpX, this.az - perpZ, aRadius)) {
            this.ax -= perpX;
            this.az -= perpZ;
          }
        }

        const wantYaw = Math.atan2(dx, dz);
        let diff = wantYaw - this.aYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.aYaw += diff * Math.min(1, dt * 7);
      }

      // Automatic stuck detector: Andrey NEVER freezes in place!
      this.stuckTimer += dt;
      if (this.stuckTimer >= 0.55) {
        const moved = Math.hypot(this.ax - this.stuckLastX, this.az - this.stuckLastZ);
        this.stuckLastX = this.ax;
        this.stuckLastZ = this.az;
        this.stuckTimer = 0;
        if (moved < 0.09) {
          const nearest = this.world.navNodes[this.findClosestNavNode(this.ax, this.az)];
          this.ax = THREE.MathUtils.lerp(this.ax, nearest.x, 0.35);
          this.az = THREE.MathUtils.lerp(this.az, nearest.z, 0.35);
          this.navPath = [];
          this.pathRecalcTimer = 0;
          if (this.aState === 'PATROL') this.advancePatrolIndex();
          else if (this.aState === 'INVESTIGATE') {
            this.aState = 'SEARCH';
            this.searchTimer = 2.0;
          }
        }
      }

      // Andrey opens unlocked interior doors proactively as he approaches
      for (const door of this.world.doors) {
        if (!door.open && !door.lockType && door.worldCenter.distanceTo(this.andrey.root.position) < 1.85) {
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
    this.andrey.updateAnimation(dt, moveSpeed, this.elapsedTotal, this.aState === 'CHASE', this.aState === 'SEARCH' || this.patrolPauseTimer > 0);

    // Check catch! Require clear line of sight (no grabbing through walls/doors) & grace period expired & godMode off
    if (
      !this.hidingSpot &&
      !this.admin.godMode &&
      this.spawnGraceTimer <= 0 &&
      distToPlayer < 0.85 &&
      this.pz < 25.0 &&
      !this.hasWallBetween(this.ax, this.az, this.px, this.pz)
    ) {
      this.handleCaught();
    }
  }

  private handleCaught(): void {
    this.clearInputs();
    this.lorePopup = null;
    this.lorePopupTimer = 0;
    this.statusBanner = null;
    horrorAudio.playCaughtScare();
    this.caughtNumber = (Math.min(3, Math.max(1, this.day)) as 1 | 2 | 3);
    this.caughtDuration = this.caughtNumber === 1 ? 3.4 : this.caughtNumber === 2 ? 4.4 : 5.6;
    this.caughtFlash = true;
    this.caughtElapsed = 0;
    this.caughtStage = 1;
    this.caughtBlackout = 0;
    this.caughtImpactFlash = this.caughtNumber === 3 ? 0.72 : 0.45;
    this.caughtNextShakeSfx = 0.45;
    this.caughtCueFlags.clear();
    this.caughtSnapTimer = 0;

    // Pick a wall-free direction from Andrey toward the player for clean cutscene framing
    let dx = this.px - this.ax;
    let dz = this.pz - this.az;
    const len = Math.hypot(dx, dz) || 1;
    dx /= len;
    dz /= len;
    if (this.collidesAt(this.ax + dx * 1.45, this.az + dz * 1.45, 0.25)) {
      const candidates = [
        [0, 1], [0, -1], [1, 0], [-1, 0],
        [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7],
      ];
      for (const [cx, cz] of candidates) {
        if (!this.collidesAt(this.ax + cx * 1.5, this.az + cz * 1.5, 0.25)) {
          dx = cx;
          dz = cz;
          break;
        }
      }
    }
    this.caughtDirX = dx;
    this.caughtDirZ = dz;
    this.caughtBaseDist = 1.05;

    this.caughtFinal = this.day >= MAX_DAYS;
    if (!this.caughtFinal) {
      this.day += 1;
    }

    const line =
      this.caughtNumber === 1
        ? 'Попался. В первый раз просто верну тебя в спальню — сиди тихо.'
        : this.caughtNumber === 2
          ? 'Ты ещё и не понимаешь?! Второй раз — уже по-взрослому!'
          : 'Всё. Третий раз. ИЗ ТЕКСТИЛЬЩИКОВ ТЫ БОЛЬШЕ НЕ ВЫЙДЕШЬ.';
    this.showAndreyLine(line, 'caught');
    this.phase = 'DAY_CAUGHT';
    this.emitSnapshot();
  }

  private getCurrentZoneName(): string {
    if (this.pz >= 46.0) return 'Метро «Текстильщики»';
    if (this.pz >= 25.5) return 'Ул. Люблинская';
    if (this.pz >= 9.5) return 'Двор · Capital Group';
    if (this.pz >= 0 && this.px < -30.5) return 'Кв. 57 · Студия 5';
    if (this.pz >= 0 && this.px < -20.5) return 'Кв. 51 · Бригантина';
    if (this.pz >= 0 && this.px < -12.5) return 'Кв. 45 · Хрущёвка';
    if (this.pz >= 0 && this.px < -5.5) return 'Кв. 46 · Тётя Галя';
    if (this.pz >= 0 && this.px > 22.5) return 'Кв. 54 · Айтишник';
    if (this.pz >= 0 && this.px > 12.5) return 'Кв. 49 · Евроремонт';
    if (this.pz >= 0 && this.px > 5.5) return 'Кв. 48 · Саша';
    if (this.pz >= 0) return `Подъезд · ${this.currentFloor} эт.`;
    if (this.px < -22.5 && this.pz > -7.5) return 'Кв. 53 · Паркетная';
    if (this.px < -14.5 && this.pz > -7.5) return 'Кв. 52 · Винный шкаф';
    if (this.px < -7.0 && this.pz > -7.5) return 'Кв. 44 · Дядя Коля';
    if (this.px > 24.5 && this.pz > -7.5) return 'Кв. 56 · Уют 01';
    if (this.px > 14.5 && this.pz > -7.5) return 'Кв. 55 · Лофт с кухней';
    if (this.px > 7.0 && this.pz > -7.5) return 'Кв. 50 · Студия';
    if (this.px < -1.5 && this.pz < -7) return 'Спальня (кв. 47)';
    if (this.px < -1.5) return 'Кухня (кв. 47)';
    if (this.pz < -7) return 'Гостиная (кв. 47)';
    return 'Прихожая (кв. 47)';
  }

  private getObjectiveText(): string {
    if (!this.hasItem('aptKey')) return 'Найди Ключ от квартиры в спальне';
    if (!this.hasItem('cutters')) return 'Найди Кусачки на кухне (есть дверь из спальни!)';
    if (!this.locks.aptChainCut) return 'Открой входную дверь кв. 47';
    if (!this.hasItem('intercomChip')) return 'Найди Чип домофона у тёти Гали (кв. 46)';
    if (this.currentFloor !== 1 && this.pz < 9.5) return 'Спустись на лифте или по лестнице на 1 этаж!';
    if (!this.locks.intercomUnlocked) return 'Открой дверь подъезда (домофон VIZIT)';
    if (this.pz < 25.5) return 'Выйди через калитку двора на улицу';
    return 'Иди через улицу прямо в метро «Текстильщики»!';
  }

  private emitSnapshot(): void {
    const items: InventoryItem[] = this.world.pickups.map((p) => ({
      id: p.id,
      name: p.name,
      shortName: p.shortName,
      collected: p.collected,
      secret: p.id === 'coatReceipt' || p.id === 'shawarma',
    }));

    const notes = this.world.loreSpots.filter((l) => l.isNote);
    const notesFound = notes.filter((l) => l.read).length;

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
      lorePopup: this.lorePopup,
      notesFound,
      notesTotal: notes.length,
      andreyLine: this.andreyLine,
      caughtFlash: this.caughtFlash,
      caughtStage: this.caughtStage,
      caughtNumber: this.caughtNumber,
      caughtBlackout: this.caughtBlackout,
      caughtImpactFlash: this.caughtImpactFlash,
      caughtFinal: this.caughtFinal,
      endingId: this.endingId,
      unlockedEndings: this.unlockedEndings,
      soundEnabled: this.soundEnabled,
      currentFloor: this.currentFloor,
      maxFloors: MAX_FLOORS,
      elevatorOpen: this.elevatorOpen,
      elevatorMovingTo: this.elevatorMovingTo,
      admin: { ...this.admin },
    });
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.clearInputs);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    this.disposeModels();
    this.dustPoints?.geometry.dispose();
    (this.dustPoints?.material as THREE.Material | undefined)?.dispose();
    this.textures.dispose();
    this.pmrem.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
    horrorAudio.dispose();
  }
}

function segmentIntersectsAABB(
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number
): boolean {
  const dx = x2 - x1;
  const dz = z2 - z1;
  let tMin = 0;
  let tMax = 1;

  if (Math.abs(dx) < 1e-8) {
    if (x1 < minX || x1 > maxX) return false;
  } else {
    const inv = 1 / dx;
    let t1 = (minX - x1) * inv;
    let t2 = (maxX - x1) * inv;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return false;
  }

  if (Math.abs(dz) < 1e-8) {
    if (z1 < minZ || z1 > maxZ) return false;
  } else {
    const inv = 1 / dz;
    let t1 = (minZ - z1) * inv;
    let t2 = (maxZ - z1) * inv;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return false;
  }

  return true;
}

function pick(list: string[]): string {
  return list[Math.floor(Math.random() * list.length)];
}
