import { gameAudio } from './audio';
import { renderGame } from './renderer';
import {
  ACHIEVEMENTS,
  AchievementDef,
  ActivePowerups,
  ANDREY_TAUNTS_BOOST,
  ANDREY_TAUNTS_CHASE,
  ANDREY_TAUNTS_START,
  ANDREY_TAUNTS_STUMBLE,
  Collectible,
  DISTRICT_ZONES,
  DistrictZone,
  FloatingText,
  GameState,
  HudSnapshot,
  Lane,
  Obstacle,
  ObstacleCategory,
  ObstacleKind,
  Particle,
  RUNNER_SKINS,
  SaveData,
  SceneryProp,
} from './types';

interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onGameOver: (snapshot: HudSnapshot) => void;
  onShout: (text: string) => void;
  onZoneBanner: (zone: DistrictZone) => void;
  onAchievement: (ach: AchievementDef) => void;
}

const BASE_SPEED = 42; // z-units per second
const MAX_SPEED = 86;

export class EscapeGameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private cb: EngineCallbacks;
  private save: SaveData;

  private rafId: number | null = null;
  private lastTs = 0;
  private width = 390;
  private height = 844;
  private time = 0;

  private gameState: GameState = 'TITLE_MENU';

  private score = 0;
  private distance = 0;
  private coins = 0;
  private shawarmas = 0;
  private multiplier = 1;
  private usedTroika = false;
  private andreyGap = 72; // 0 = caught, 100 = far behind
  private zone: DistrictZone = DISTRICT_ZONES[0];

  private targetLane: Lane = 1;
  private playerLanePos = 1;
  private playerJumpHeight = 0;
  private playerJumpVel = 0;
  private playerSlideTimer = 0;
  private playerStumbleFlash = 0;
  private playerInvulnTimer = 0;
  private andreyLanePos = 1;

  private powerups: ActivePowerups = {
    raf: 0,
    magnet: 0,
    sneakers: 0,
    troikaShield: false,
    troikaCharge: 0,
  };

  private obstacles: Obstacle[] = [];
  private collectibles: Collectible[] = [];
  private scenery: SceneryProp[] = [];
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];

  private nextId = 1;
  private spawnZCooldown = 18;
  private sceneryCooldown = 0;
  private shoutTimer = 6;
  private shakeTimer = 0;
  private shakeMag = 0;
  private hudEmitTimer = 0;
  private earnedAchievementsRun = new Set<string>();
  private queuedJump = false;
  private queuedSlide = false;

  constructor(canvas: HTMLCanvasElement, save: SaveData, cb: EngineCallbacks) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas 2D unavailable');
    this.ctx = context;
    this.save = save;
    this.cb = cb;

    this.resize();
    this.seedInitialScenery();
  }

  updateSave(save: SaveData): void {
    this.save = save;
    gameAudio.setEnabled(save.soundEnabled);
    gameAudio.setHapticsEnabled(save.hapticsEnabled);
  }

  resize(): void {
    const parent = this.canvas.parentElement;
    const w = parent ? parent.clientWidth : window.innerWidth;
    const h = parent ? parent.clientHeight : window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = Math.max(300, w);
    this.height = Math.max(400, h);
    this.canvas.width = Math.round(this.width * dpr);
    this.canvas.height = Math.round(this.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  startLoop(): void {
    if (this.rafId !== null) return;
    this.lastTs = performance.now();
    const tick = (ts: number) => {
      const rawDt = (ts - this.lastTs) / 1000;
      this.lastTs = ts;
      const dt = Math.min(0.05, Math.max(0.001, rawDt));
      this.update(dt);
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  setGameState(next: GameState): void {
    this.gameState = next;
    if (next === 'TITLE_MENU') {
      this.zone = DISTRICT_ZONES[0];
      this.obstacles = [];
      this.collectibles = [];
      this.particles = [];
      this.floatingTexts = [];
      this.playerLanePos = 1;
      this.targetLane = 1;
      this.andreyGap = 76;
    }
  }

  startNewRun(): void {
    gameAudio.unlock();
    gameAudio.playStartWhistle();

    this.gameState = 'PLAYING';
    this.score = 0;
    this.distance = 0;
    this.coins = 0;
    this.shawarmas = 0;
    this.multiplier = 1;
    this.usedTroika = false;
    this.andreyGap = 74;
    this.zone = DISTRICT_ZONES[0];
    this.targetLane = 1;
    this.playerLanePos = 1;
    this.playerJumpHeight = 0;
    this.playerJumpVel = 0;
    this.playerSlideTimer = 0;
    this.playerStumbleFlash = 0;
    this.playerInvulnTimer = 0;
    this.andreyLanePos = 1;
    this.queuedJump = false;
    this.queuedSlide = false;
    this.powerups = {
      raf: 0,
      magnet: 0,
      sneakers: 0,
      troikaShield: false,
      troikaCharge: 35,
    };
    this.obstacles = [];
    this.collectibles = [];
    this.particles = [];
    this.floatingTexts = [];
    this.earnedAchievementsRun.clear();
    this.spawnZCooldown = 14;
    this.shoutTimer = 6.5;

    this.seedInitialCoins();
    this.emitShout(pickRandom(ANDREY_TAUNTS_START));
    this.emitHud();
  }

  // Player controls
  moveLeft(): void {
    if (this.gameState !== 'PLAYING') return;
    if (this.targetLane > 0) {
      this.targetLane = (this.targetLane - 1) as Lane;
      gameAudio.playLaneSwitch();
    }
  }

  moveRight(): void {
    if (this.gameState !== 'PLAYING') return;
    if (this.targetLane < 2) {
      this.targetLane = (this.targetLane + 1) as Lane;
      gameAudio.playLaneSwitch();
    }
  }

  jump(): void {
    if (this.gameState !== 'PLAYING') return;
    if (this.playerJumpHeight <= 0.04) {
      this.playerSlideTimer = 0;
      const superBoost = this.powerups.sneakers > 0 ? 1.32 : 1;
      this.playerJumpVel = 4.6 * superBoost;
      this.playerJumpHeight = 0.04;
      gameAudio.playJump();
      this.spawnBurst(this.getPlayerScreenX(), this.height * 0.77, '#e2e8f0', 6);
    } else {
      this.queuedJump = true;
    }
  }

  slide(): void {
    if (this.gameState !== 'PLAYING') return;
    if (this.playerJumpHeight > 0.05) {
      // Fast-drop slam straight into roll!
      this.playerJumpVel = -8.6;
      this.queuedSlide = true;
    } else {
      this.playerSlideTimer = 0.62;
      gameAudio.playSlide();
      this.spawnBurst(this.getPlayerScreenX(), this.height * 0.77, '#cbd5e1', 5);
    }
  }

  activateTroikaShield(): boolean {
    if (this.gameState !== 'PLAYING') return false;
    if (this.powerups.troikaShield || this.powerups.troikaCharge < 100) return false;
    this.powerups.troikaShield = true;
    this.powerups.troikaCharge = 0;
    this.usedTroika = true;
    gameAudio.playPowerup();
    this.spawnFloatingText(this.getPlayerScreenX(), this.height * 0.61, 'ЩИТ «ТРОЙКА»!', '#38bdf8', 1.15);
    this.spawnBurst(this.getPlayerScreenX(), this.height * 0.7, '#38bdf8', 14);
    this.checkAchievements();
    return true;
  }

  private getCurrentSpeed(): number {
    if (this.gameState === 'TITLE_MENU') return 26;
    const distBonus = Math.min(MAX_SPEED - BASE_SPEED, this.distance * 0.025);
    const base = BASE_SPEED + distBonus;
    return this.powerups.raf > 0 ? base * 1.52 : base;
  }

  private getPlayerScreenX(): number {
    const roadBottomW = Math.min(this.width * 0.96, Math.max(310, this.height * 0.6));
    return this.width * 0.5 + (this.playerLanePos - 1) * (roadBottomW / 3);
  }

  private update(dt: number): void {
    if (this.gameState === 'PAUSED') return;

    this.time += dt;
    const speed = this.getCurrentSpeed();

    // Scroll scenery even on title menu for living Tekstilshchiki backdrop!
    this.sceneryCooldown -= speed * dt;
    if (this.sceneryCooldown <= 0) {
      this.spawnSceneryPair(100);
      this.sceneryCooldown = 14;
    }

    for (const s of this.scenery) {
      s.z -= speed * dt;
    }
    this.scenery = this.scenery.filter((s) => s.z > -18);

    // Update particles & floating texts in all non-paused states
    this.updateParticles(dt);

    if (this.gameState !== 'PLAYING') {
      if (this.gameState === 'TITLE_MENU') {
        this.distance += speed * dt * 0.14;
        this.playerLanePos += (1 + Math.sin(this.time * 0.8) * 0.25 - this.playerLanePos) * Math.min(1, dt * 3);
        this.andreyLanePos += (this.playerLanePos - this.andreyLanePos) * Math.min(1, dt * 2.5);
      }
      return;
    }

    // Active Gameplay Update
    const deltaDist = speed * dt * 0.34;
    this.distance += deltaDist;
    this.score += deltaDist * (this.powerups.raf > 0 ? 2.4 : 1.3) * this.multiplier;

    // Zone progression
    let nextZone = DISTRICT_ZONES[0];
    for (const z of DISTRICT_ZONES) {
      if (this.distance >= z.minDistance) nextZone = z;
    }
    if (nextZone.id !== this.zone.id) {
      this.zone = nextZone;
      gameAudio.playZoneChange();
      this.cb.onZoneBanner(nextZone);
      this.emitShout(
        nextZone.id === 'prospekt'
          ? 'На Волгоградке не убежишь!'
          : 'Метро уже рядом — давай!'
      );
    }

    // Update timers
    if (this.powerups.raf > 0) this.powerups.raf = Math.max(0, this.powerups.raf - dt);
    if (this.powerups.magnet > 0) this.powerups.magnet = Math.max(0, this.powerups.magnet - dt);
    if (this.powerups.sneakers > 0) this.powerups.sneakers = Math.max(0, this.powerups.sneakers - dt);
    if (this.playerStumbleFlash > 0) this.playerStumbleFlash = Math.max(0, this.playerStumbleFlash - dt);
    if (this.playerInvulnTimer > 0) this.playerInvulnTimer = Math.max(0, this.playerInvulnTimer - dt);
    if (this.playerSlideTimer > 0) this.playerSlideTimer = Math.max(0, this.playerSlideTimer - dt);
    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);

    // Passive recovery of Andrey gap over clean running
    const gapRecovery = this.powerups.raf > 0 ? 18 : 3.2;
    this.andreyGap = Math.min(100, this.andreyGap + gapRecovery * dt);

    // Smooth lane lerp
    this.playerLanePos += (this.targetLane - this.playerLanePos) * Math.min(1, dt * 15);
    this.andreyLanePos += (this.playerLanePos - this.andreyLanePos) * Math.min(1, dt * 6.5);

    // Jump physics
    if (this.playerJumpHeight > 0 || this.playerJumpVel > 0) {
      this.playerJumpHeight += this.playerJumpVel * dt;
      this.playerJumpVel -= 14.5 * dt;
      if (this.playerJumpHeight <= 0) {
        this.playerJumpHeight = 0;
        this.playerJumpVel = 0;
        if (this.queuedSlide) {
          this.queuedSlide = false;
          this.playerSlideTimer = 0.58;
          gameAudio.playSlide();
        } else if (this.queuedJump) {
          this.queuedJump = false;
          this.jump();
        }
      }
    }

    // Coffee Raf turbo trail sparks
    if (this.powerups.raf > 0 && Math.random() < 0.7) {
      this.particles.push({
        x: this.getPlayerScreenX() + (Math.random() - 0.5) * 28,
        y: this.height * 0.75,
        vx: (Math.random() - 0.5) * 45,
        vy: 80 + Math.random() * 70,
        size: 5 + Math.random() * 5,
        life: 0.32,
        maxLife: 0.32,
        color: Math.random() > 0.4 ? '#fbbf24' : '#f97316',
        shape: 'circle',
      });
    }

    // Spawn obstacle & collectible patterns fairly
    this.spawnZCooldown -= speed * dt;
    if (this.spawnZCooldown <= 0) {
      this.spawnWave();
      const difficultyFactor = Math.max(0.56, 1 - this.distance / 2800);
      this.spawnZCooldown = (26 + Math.random() * 9) * difficultyFactor;
    }

    // Advance obstacles & check collisions
    for (const obs of this.obstacles) {
      obs.z -= speed * dt;
      if (!obs.hit && obs.z <= 4.2 && obs.z >= -4.2) {
        const laneDist = Math.abs(obs.lane - this.playerLanePos);
        if (laneDist < 0.52) {
          this.handleObstacleContact(obs);
        }
      }
    }
    this.obstacles = this.obstacles.filter((o) => o.z > -16);

    // Advance collectibles & check pickups
    for (const col of this.collectibles) {
      col.z -= speed * dt;
      if (col.collected) continue;

      if (col.kind === 'coin' && this.powerups.magnet > 0 && col.z < 36 && col.z > -4) {
        const targetOffset = this.playerLanePos - col.lane;
        col.xOffset += (targetOffset - col.xOffset) * Math.min(1, dt * 11);
      }

      if (col.z <= 5.5 && col.z >= -4.5) {
        const effectiveLane = col.lane + col.xOffset;
        const laneDist = Math.abs(effectiveLane - this.playerLanePos);
        const verticalReach = col.yOffset > 0.5 ? this.playerJumpHeight > 0.25 : true;
        if (laneDist < 0.62 && (verticalReach || this.powerups.magnet > 0 && col.kind === 'coin')) {
          this.collectItem(col);
        }
      }
    }
    this.collectibles = this.collectibles.filter((c) => !c.collected && c.z > -12);

    // Periodic Andrey playful taunts
    this.shoutTimer -= dt;
    if (this.shoutTimer <= 0) {
      this.shoutTimer = 8.5 + Math.random() * 5;
      this.emitShout(pickRandom(ANDREY_TAUNTS_CHASE));
    }

    // Achievements live check
    this.checkAchievements();

    // Throttled HUD update for React (~16 Hz)
    this.hudEmitTimer -= dt;
    if (this.hudEmitTimer <= 0) {
      this.hudEmitTimer = 0.06;
      this.emitHud();
    }
  }

  private handleObstacleContact(obs: Obstacle): void {
    // Check clean dodge by jump or slide
    if (obs.category === 'low' && this.playerJumpHeight > 0.32) return;
    if (obs.category === 'high' && this.playerSlideTimer > 0) return;

    obs.hit = true;

    // Turbo Coffee Raf smashes straight through!
    if (this.powerups.raf > 0) {
      this.score += 45;
      this.triggerShake(5, 0.12);
      this.spawnBurst(this.getPlayerScreenX(), this.height * 0.72, '#fbbf24', 10);
      this.spawnFloatingText(this.getPlayerScreenX(), this.height * 0.64, 'БАМ! +45', '#fde047', 0.95);
      return;
    }

    if (this.playerInvulnTimer > 0) return;

    // Troika Shield absorbs hit!
    if (this.powerups.troikaShield) {
      this.powerups.troikaShield = false;
      this.playerInvulnTimer = 1.25;
      this.triggerShake(8, 0.22);
      gameAudio.playShieldBreak();
      this.spawnBurst(this.getPlayerScreenX(), this.height * 0.7, '#38bdf8', 16);
      this.spawnFloatingText(this.getPlayerScreenX(), this.height * 0.62, 'ЩИТ СПАС!', '#7dd3fc', 1.1);
      return;
    }

    // Puddle/Low obstacles stumble & bring Andrey closer; Full obstacle at close gap catches you!
    const isSolidFull = obs.category === 'full';
    const gapLoss = isSolidFull ? 58 : obs.kind === 'puddle' ? 32 : 42;
    this.andreyGap = Math.max(0, this.andreyGap - gapLoss);
    this.playerStumbleFlash = 0.55;
    this.playerInvulnTimer = 0.95;
    this.triggerShake(11, 0.28);
    gameAudio.playStumble();

    const color = obs.kind === 'puddle' ? '#38bdf8' : '#ef4444';
    this.spawnBurst(this.getPlayerScreenX(), this.height * 0.74, color, 14);
    this.emitShout(pickRandom(ANDREY_TAUNTS_STUMBLE));

    if (this.andreyGap <= 1) {
      this.triggerGameOver(this.getReasonCaught(obs.kind));
    } else {
      this.spawnFloatingText(this.getPlayerScreenX(), this.height * 0.63, 'АНДРЕЙ БЛИЖЕ!', '#fca5a5', 1.0);
    }
  }

  private getReasonCaught(kind: ObstacleKind): string {
    switch (kind) {
      case 'puddle':
        return 'Поскользнулся в луже — Андрей сразу догнал!';
      case 'taxi':
        return 'Упёрся в жёлтое такси у остановки.';
      case 'car':
        return 'Застрял у припаркованного седана во дворе.';
      case 'pipe':
        return 'Не успел пригнуться под трубой теплотрассы.';
      case 'gate':
        return 'Зацепился за шлагбаум во дворе.';
      case 'bench':
        return 'Споткнулся о скамейку у подъезда.';
      case 'dumpster':
        return 'Влетел в дворовый контейнер!';
      default:
        return 'Не перескочил ремонтное ограждение.';
    }
  }

  private collectItem(col: Collectible): void {
    col.collected = true;
    const px = this.getPlayerScreenX();
    const py = this.height * 0.71;

    if (col.kind === 'coin') {
      const doubleChance = this.save.upgrades.coinBonus * 0.14;
      const value = Math.random() < doubleChance ? 2 : 1;
      this.coins += value;
      this.score += 10 * this.multiplier * value;
      this.powerups.troikaCharge = Math.min(100, this.powerups.troikaCharge + 4.5);
      gameAudio.playCoin();
      this.spawnBurst(px, py, '#facc15', 5);
    } else if (col.kind === 'shawarma') {
      this.shawarmas += 1;
      this.multiplier = Math.min(5, this.multiplier + 1);
      this.andreyGap = Math.min(100, this.andreyGap + 22);
      this.score += 120 * this.multiplier;
      gameAudio.playShawarma();
      this.spawnFloatingText(px, py - 38, `ШАУРМА! ×${this.multiplier}`, '#fb923c', 1.15);
      this.spawnBurst(px, py, '#fb923c', 14);
    } else if (col.kind === 'raf') {
      const dur = 3.8 + this.save.upgrades.raf * 1.0;
      this.powerups.raf = Math.max(this.powerups.raf, dur);
      this.andreyGap = Math.min(100, this.andreyGap + 28);
      gameAudio.playPowerup();
      this.spawnFloatingText(px, py - 42, 'ТУРБО РАФ!', '#fde047', 1.2);
      this.emitShout(pickRandom(ANDREY_TAUNTS_BOOST));
    } else if (col.kind === 'troika') {
      this.powerups.troikaShield = true;
      this.usedTroika = true;
      gameAudio.playPowerup();
      this.spawnFloatingText(px, py - 40, 'КАРТА «ТРОЙКА»!', '#38bdf8', 1.1);
      this.spawnBurst(px, py, '#38bdf8', 12);
    } else if (col.kind === 'magnet') {
      const dur = 5.5 + this.save.upgrades.magnet * 1.2;
      this.powerups.magnet = Math.max(this.powerups.magnet, dur);
      gameAudio.playPowerup();
      this.spawnFloatingText(px, py - 40, 'МАГНИТ!', '#fb7185', 1.1);
    } else if (col.kind === 'sneakers') {
      const dur = 6 + this.save.upgrades.sneakers * 1.2;
      this.powerups.sneakers = Math.max(this.powerups.sneakers, dur);
      gameAudio.playPowerup();
      this.spawnFloatingText(px, py - 40, 'СУПЕР-ПРЫЖОК!', '#34d399', 1.1);
    }
  }

  private triggerGameOver(reason: string): void {
    this.gameState = 'GAME_OVER';
    gameAudio.playCaught();

    const finalScore = Math.floor(this.score);
    const finalDist = Math.floor(this.distance);
    const isNewBest = finalScore > this.save.bestScore;

    const newAchs = ACHIEVEMENTS.filter((a) => this.earnedAchievementsRun.has(a.id));

    const snapshot: HudSnapshot = {
      score: finalScore,
      distance: finalDist,
      coins: this.coins,
      shawarmas: this.shawarmas,
      multiplier: this.multiplier,
      andreyGap: 0,
      zone: this.zone,
      powerups: { ...this.powerups },
      speedKmh: Math.round(this.getCurrentSpeed() * 0.42),
      isNewBest,
      reasonCaught: reason,
      newlyUnlockedAchievements: newAchs,
    };

    this.cb.onGameOver(snapshot);
  }

  private checkAchievements(): void {
    const unlock = (id: string) => {
      if (this.save.achievements.includes(id) || this.earnedAchievementsRun.has(id)) return;
      const def = ACHIEVEMENTS.find((a) => a.id === id);
      if (!def) return;
      this.earnedAchievementsRun.add(id);
      gameAudio.playAchievement();
      this.cb.onAchievement(def);
    };

    if (this.distance >= 200) unlock('first_200');
    if (this.distance >= 450) unlock('reach_prospekt');
    if (this.distance >= 1000) unlock('reach_metro');
    if (this.shawarmas >= 3) unlock('shawarma_3');
    if (this.coins >= 60) unlock('coins_60');
    if (this.score >= 2500) unlock('score_2500');
    if (this.usedTroika) unlock('use_troika');
  }

  private spawnWave(): void {
    // Fair generation: ALWAYS leave at least 1 lane completely passable or jump/slide friendly!
    const lanes: Lane[] = [0, 1, 2];
    shuffle(lanes);

    const isLate = this.distance > 350;
    const twoBlockers = Math.random() < (isLate ? 0.62 : 0.36);
    const numObstacles = twoBlockers ? 2 : 1;

    for (let i = 0; i < numObstacles; i++) {
      const lane = lanes[i];
      const obs = this.createRandomObstacle(lane, 98);
      // Avoid 2 full blockers in same wave early on for gentler flow
      if (i === 1 && this.distance < 250 && obs.category === 'full') {
        obs.kind = 'barrier';
        obs.category = 'low';
      }
      this.obstacles.push(obs);
    }

    // Spawn a helpful coin arc or powerup in the open safe lane!
    const safeLane = lanes[2];
    if (Math.random() < 0.78) {
      const arcJump = Math.random() < 0.3;
      const count = 4;
      for (let i = 0; i < count; i++) {
        this.collectibles.push({
          id: this.nextId++,
          kind: 'coin',
          lane: safeLane,
          xOffset: 0,
          yOffset: arcJump ? Math.sin((i / (count - 1)) * Math.PI) * 0.7 : 0,
          z: 92 + i * 5.2,
          collected: false,
          bobPhase: i * 0.6,
        });
      }
    }

    // Bonus collectible/powerup chance
    if (Math.random() < 0.34) {
      const roll = Math.random();
      const kind = roll < 0.34
        ? 'shawarma'
        : roll < 0.56
          ? 'raf'
          : roll < 0.74
            ? 'troika'
            : roll < 0.89
              ? 'magnet'
              : 'sneakers';
      const pLane = numObstacles === 1 ? lanes[1] : safeLane;
      this.collectibles.push({
        id: this.nextId++,
        kind,
        lane: pLane,
        xOffset: 0,
        yOffset: 0.25,
        z: 100,
        collected: false,
        bobPhase: Math.random() * Math.PI * 2,
      });
    }
  }

  private createRandomObstacle(lane: Lane, z: number): Obstacle {
    const roll = Math.random();
    let kind: ObstacleKind;
    let category: ObstacleCategory;

    if (roll < 0.2) {
      kind = 'barrier';
      category = 'low';
    } else if (roll < 0.34) {
      kind = 'bench';
      category = 'low';
    } else if (roll < 0.48) {
      kind = 'puddle';
      category = 'low';
    } else if (roll < 0.63) {
      kind = 'pipe';
      category = 'high';
    } else if (roll < 0.72) {
      kind = 'gate';
      category = 'high';
    } else if (roll < 0.83) {
      kind = 'taxi';
      category = 'full';
    } else if (roll < 0.92) {
      kind = 'car';
      category = 'full';
    } else {
      kind = 'dumpster';
      category = 'full';
    }

    return {
      id: this.nextId++,
      kind,
      category,
      lane,
      z,
      length: category === 'full' ? 10 : 5,
      passed: false,
      hit: false,
      colorVariant: Math.floor(Math.random() * 3),
    };
  }

  private seedInitialCoins(): void {
    for (let i = 0; i < 5; i++) {
      this.collectibles.push({
        id: this.nextId++,
        kind: 'coin',
        lane: 1,
        xOffset: 0,
        yOffset: 0,
        z: 30 + i * 7,
        collected: false,
        bobPhase: i * 0.5,
      });
    }
  }

  private seedInitialScenery(): void {
    this.scenery = [];
    for (let z = 96; z >= -8; z -= 14) {
      this.spawnSceneryPair(z);
    }
  }

  private spawnSceneryPair(z: number): void {
    for (const side of [-1, 1] as const) {
      this.scenery.push({
        id: this.nextId++,
        side,
        kind: Math.random() < 0.14 ? 'kiosk' : 'building',
        z,
        heightScale: 0.82 + Math.random() * 0.46,
        widthScale: 0.9 + Math.random() * 0.25,
        colorSeed: Math.floor(Math.random() * 6),
      });
      if (Math.random() < 0.72) {
        this.scenery.push({
          id: this.nextId++,
          side,
          kind: 'lamp',
          z: z - 2,
          heightScale: 1,
          widthScale: 1,
          colorSeed: 0,
        });
      }
      if (Math.random() < 0.62) {
        this.scenery.push({
          id: this.nextId++,
          side,
          kind: 'birch',
          z: z + 4,
          heightScale: 0.82 + Math.random() * 0.36,
          widthScale: 1,
          colorSeed: Math.floor(Math.random() * 4),
        });
      }
    }
  }

  private emitShout(text: string): void {
    this.cb.onShout(text);
  }

  private triggerShake(mag: number, dur: number): void {
    this.shakeMag = mag;
    this.shakeTimer = dur;
  }

  private spawnBurst(x: number, y: number, color: string, count: number): void {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const spd = 70 + Math.random() * 160;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd - 40,
        size: 4 + Math.random() * 5,
        life: 0.36 + Math.random() * 0.22,
        maxLife: 0.58,
        color,
        shape: i % 3 === 0 ? 'rect' : 'circle',
      });
    }
  }

  private spawnFloatingText(x: number, y: number, text: string, color: string, scale = 1): void {
    this.floatingTexts.push({
      x,
      y,
      text,
      color,
      life: 1.05,
      maxLife: 1.05,
      scale,
    });
  }

  private updateParticles(dt: number): void {
    for (const pt of this.particles) {
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 260 * dt;
      pt.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);

    for (const ft of this.floatingTexts) {
      ft.y -= 52 * dt;
      ft.life -= dt;
    }
    this.floatingTexts = this.floatingTexts.filter((f) => f.life > 0);
  }

  private emitHud(): void {
    this.cb.onHudUpdate({
      score: Math.floor(this.score),
      distance: Math.floor(this.distance),
      coins: this.coins,
      shawarmas: this.shawarmas,
      multiplier: this.multiplier,
      andreyGap: Math.round(this.andreyGap),
      zone: this.zone,
      powerups: { ...this.powerups },
      speedKmh: Math.round(this.getCurrentSpeed() * 0.42),
      isNewBest: Math.floor(this.score) > this.save.bestScore,
      reasonCaught: '',
      newlyUnlockedAchievements: [],
    });
  }

  private render(): void {
    const shakeX = this.shakeTimer > 0 ? (Math.random() - 0.5) * 2 * this.shakeMag : 0;
    const shakeY = this.shakeTimer > 0 ? (Math.random() - 0.5) * 2 * this.shakeMag : 0;
    const skin = RUNNER_SKINS.find((s) => s.id === this.save.selectedSkin) || RUNNER_SKINS[0];

    renderGame(this.ctx, {
      width: this.width,
      height: this.height,
      time: this.time,
      scrollDistance: this.distance,
      zone: this.zone,
      skin,
      playerLanePos: this.playerLanePos,
      playerJumpHeight: this.playerJumpHeight,
      playerSlideProgress: this.playerSlideTimer > 0 ? 1 : 0,
      playerStumbleFlash: this.playerStumbleFlash,
      playerInvulnTimer: this.playerInvulnTimer,
      andreyLanePos: this.andreyLanePos,
      andreyGap: this.andreyGap,
      shakeX,
      shakeY,
      speedRatio: Math.min(1, (this.getCurrentSpeed() - BASE_SPEED) / (MAX_SPEED - BASE_SPEED)),
      obstacles: this.obstacles,
      collectibles: this.collectibles,
      scenery: this.scenery,
      particles: this.particles,
      floatingTexts: this.floatingTexts,
      powerups: this.powerups,
      isTitleDemo: this.gameState === 'TITLE_MENU',
    });
  }
}

function pickRandom(list: string[]): string {
  return list[Math.floor(Math.random() * list.length)];
}

function shuffle<T>(arr: T[]): void {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
}
