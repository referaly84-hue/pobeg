import {
  ActivePowerups,
  Collectible,
  DistrictZone,
  FloatingText,
  Obstacle,
  Particle,
  RunnerSkin,
  SceneryProp,
} from './types';

export interface RenderState {
  width: number;
  height: number;
  time: number;
  scrollDistance: number;
  zone: DistrictZone;
  skin: RunnerSkin;
  playerLanePos: number; // 0..2 continuous
  playerJumpHeight: number; // 0..1.4
  playerSlideProgress: number; // 0..1 (active > 0)
  playerStumbleFlash: number; // 0..1
  playerInvulnTimer: number;
  andreyLanePos: number;
  andreyGap: number; // 0..100
  shakeX: number;
  shakeY: number;
  speedRatio: number; // 0..1+
  obstacles: Obstacle[];
  collectibles: Collectible[];
  scenery: SceneryProp[];
  particles: Particle[];
  floatingTexts: FloatingText[];
  powerups: ActivePowerups;
  isTitleDemo: boolean;
}

const HORIZON_FRAC = 0.3;
const PLAYER_Y_FRAC = 0.77;
const TOP_ROAD_RATIO = 0.13;
const DEPTH_POWER = 1.9;

interface Projection {
  horizonY: number;
  playerY: number;
  centerX: number;
  roadBottomW: number;
  roadTopW: number;
}

function makeProjection(w: number, h: number): Projection {
  const roadBottomW = Math.min(w * 0.96, Math.max(310, h * 0.6));
  return {
    horizonY: h * HORIZON_FRAC,
    playerY: h * PLAYER_Y_FRAC,
    centerX: w * 0.5,
    roadBottomW,
    roadTopW: roadBottomW * TOP_ROAD_RATIO,
  };
}

function projectPoint(proj: Projection, laneOffset: number, z: number): {
  x: number;
  y: number;
  scale: number;
  roadW: number;
  t: number;
} {
  const clamped = Math.max(-0.22, Math.min(1, 1 - z / 100));
  const t = clamped >= 0 ? Math.pow(clamped, DEPTH_POWER) : -Math.pow(-clamped, 1.35) * 1.4;
  const roadW = proj.roadTopW + (proj.roadBottomW - proj.roadTopW) * t;
  const y = proj.horizonY + (proj.playerY - proj.horizonY) * t;
  const x = proj.centerX + laneOffset * (roadW / 3);
  const scale = Math.max(0.08, 0.13 + 0.87 * t);
  return { x, y, scale, roadW, t };
}

export function renderGame(ctx: CanvasRenderingContext2D, state: RenderState): void {
  const { width: w, height: h, zone, time } = state;
  const proj = makeProjection(w, h);

  ctx.save();
  ctx.translate(state.shakeX, state.shakeY);

  // 1. Twilight Sky Gradient
  drawSkyAndHorizon(ctx, w, h, proj, zone, time, state.scrollDistance);

  // 2. Road Surface & Sidewalks
  drawRoad(ctx, w, h, proj, zone, state.scrollDistance, state.speedRatio, state.powerups.raf > 0);

  // 3. Collect and Depth-Sort World Objects (back-to-front: higher z first)
  type DrawItem = { z: number; draw: () => void };
  const items: DrawItem[] = [];

  for (const s of state.scenery) {
    items.push({
      z: s.z,
      draw: () => drawSceneryProp(ctx, proj, s, zone, time),
    });
  }

  for (const obs of state.obstacles) {
    if (obs.z > 102 || obs.z < -16) continue;
    items.push({
      z: obs.z,
      draw: () => drawObstacle(ctx, proj, obs, time),
    });
  }

  for (const col of state.collectibles) {
    if (col.collected || col.z > 102 || col.z < -12) continue;
    items.push({
      z: col.z,
      draw: () => drawCollectible(ctx, proj, col, time),
    });
  }

  // Player sits at z = 0
  items.push({
    z: 0,
    draw: () => drawPlayer(ctx, proj, state),
  });

  // Andrey chases behind player at z = -4..-11 depending on gap
  const andreyZ = -3.8 - (state.andreyGap / 100) * 6.5;
  items.push({
    z: andreyZ,
    draw: () => drawAndrey(ctx, proj, state, andreyZ),
  });

  items.sort((a, b) => b.z - a.z);
  for (const item of items) {
    item.draw();
  }

  // 4. Weather (rain in metro zone / drifting autumn leaves in courtyards)
  drawAtmosphere(ctx, w, h, zone, time, state.speedRatio);

  // 5. Speed Lines during Coffee Raf turbo
  if (state.powerups.raf > 0 || state.speedRatio > 0.78) {
    drawSpeedLines(ctx, w, h, time, state.powerups.raf > 0 ? 0.52 : (state.speedRatio - 0.78) * 0.65, zone.accent);
  }

  // 6. Particles & Floating Score Popups
  drawParticles(ctx, state.particles);
  drawFloatingTexts(ctx, state.floatingTexts);

  // 7. Subtle Danger Vignette when Andrey is close
  if (!state.isTitleDemo && state.andreyGap < 38) {
    const intensity = Math.max(0, (38 - state.andreyGap) / 38) * 0.36;
    const pulse = 0.7 + 0.3 * Math.sin(time * 12);
    const vig = ctx.createRadialGradient(w * 0.5, h * 0.5, h * 0.25, w * 0.5, h * 0.5, h * 0.72);
    vig.addColorStop(0, 'rgba(220, 38, 38, 0)');
    vig.addColorStop(1, `rgba(220, 38, 38, ${(intensity * pulse).toFixed(3)})`);
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);
  }

  ctx.restore();
}

function drawSkyAndHorizon(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  proj: Projection,
  zone: DistrictZone,
  time: number,
  scrollDist: number
): void {
  const skyGrad = ctx.createLinearGradient(0, 0, 0, proj.horizonY + 26);
  skyGrad.addColorStop(0, zone.skyTop);
  skyGrad.addColorStop(0.62, zone.skyMid);
  skyGrad.addColorStop(1, zone.skyBottom);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, w, proj.horizonY + 30);

  // Subtle twinkling evening stars in upper sky
  ctx.fillStyle = 'rgba(255, 248, 224, 0.55)';
  for (let i = 0; i < 18; i++) {
    const sx = ((i * 197 + 43) % 100) / 100 * w;
    const sy = ((i * 89 + 17) % 100) / 100 * (proj.horizonY * 0.58);
    const alpha = 0.25 + 0.45 * Math.abs(Math.sin(time * 1.4 + i * 1.7));
    ctx.globalAlpha = alpha;
    const r = i % 3 === 0 ? 1.8 : 1.1;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Low warm dusk sun/glow right behind the metro overpass
  const glow = ctx.createRadialGradient(
    proj.centerX,
    proj.horizonY - 6,
    8,
    proj.centerX,
    proj.horizonY - 6,
    Math.min(w * 0.48, 240)
  );
  glow.addColorStop(0, zone.id === 'metro' ? 'rgba(192, 132, 252, 0.55)' : 'rgba(255, 198, 128, 0.52)');
  glow.addColorStop(1, 'rgba(255, 160, 90, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, proj.horizonY + 20);

  // Distant Moscow panel skyline silhouette
  const silhouetteY = proj.horizonY;
  ctx.fillStyle = '#1d1930';
  const blocks = [
    [-0.5, 0.14, 0.24],
    [-0.36, 0.1, 0.34],
    [-0.25, 0.11, 0.18],
    [-0.14, 0.08, 0.29],
    [0.08, 0.09, 0.31],
    [0.18, 0.12, 0.2],
    [0.31, 0.11, 0.35],
    [0.42, 0.13, 0.26],
  ];
  for (let i = 0; i < blocks.length; i++) {
    const [bx, bw, bh] = blocks[i];
    const x = proj.centerX + bx * w;
    const width = bw * w;
    const height = bh * proj.horizonY;
    ctx.fillRect(x, silhouetteY - height, width + 1, height + 6);

    // Distant warm tiny windows
    ctx.fillStyle = zone.id === 'metro' ? 'rgba(216, 180, 254, 0.36)' : 'rgba(255, 207, 112, 0.4)';
    const cols = Math.max(2, Math.floor(width / 12));
    const rows = Math.max(2, Math.floor(height / 14));
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if ((i * 7 + r * 5 + c * 3) % 3 === 0) {
          ctx.fillRect(x + 4 + c * 10, silhouetteY - height + 5 + r * 11, 4, 5);
        }
      }
    }
    ctx.fillStyle = '#1d1930';
  }

  // Iconic distant glowing Metro «Текстильщики» purple overpass bridge
  const bridgeScale = zone.id === 'metro' ? 1.25 : 0.85 + Math.min(0.4, (scrollDist % 1000) / 2800);
  const bw = proj.roadTopW * 2.8 * bridgeScale;
  const bh = 24 * bridgeScale;
  const bx = proj.centerX - bw / 2;
  const by = proj.horizonY - bh + 4;

  // Metro bridge glow
  ctx.fillStyle = zone.id === 'metro' ? '#a855f7' : '#7e3ca6';
  ctx.globalAlpha = zone.id === 'metro' ? 0.36 : 0.2;
  ctx.fillRect(bx - 8, by - 6, bw + 16, bh + 12);
  ctx.globalAlpha = 1;

  // Bridge structure
  ctx.fillStyle = '#2d1e4a';
  ctx.fillRect(bx, by, bw, bh);
  ctx.fillStyle = zone.id === 'metro' ? '#c084fc' : '#a855f7';
  ctx.fillRect(bx, by + bh - 5, bw, 4);
  ctx.fillRect(bx, by, bw, 2.5);

  // Glowing glass panes inside overpass
  ctx.fillStyle = zone.id === 'metro' ? '#f3e8ff' : '#d8b4fe';
  ctx.globalAlpha = 0.72;
  const paneCount = 7;
  const paneW = (bw - 12) / paneCount;
  for (let i = 0; i < paneCount; i++) {
    ctx.fillRect(bx + 6 + i * paneW + 2, by + 5, Math.max(2, paneW - 5), Math.max(4, bh - 12));
  }
  ctx.globalAlpha = 1;

  // Iconic red/purple «М» emblem centered on horizon
  const mSize = 14 * bridgeScale;
  const mx = proj.centerX;
  const my = by - mSize * 0.55;
  ctx.fillStyle = '#1b1429';
  ctx.beginPath();
  ctx.arc(mx, my, mSize * 0.72, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#c084fc';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.strokeStyle = '#f87171';
  ctx.lineWidth = Math.max(2, 2.4 * bridgeScale);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(mx - mSize * 0.42, my + mSize * 0.34);
  ctx.lineTo(mx - mSize * 0.22, my - mSize * 0.32);
  ctx.lineTo(mx, my + mSize * 0.12);
  ctx.lineTo(mx + mSize * 0.22, my - mSize * 0.32);
  ctx.lineTo(mx + mSize * 0.42, my + mSize * 0.34);
  ctx.stroke();

  // Fill below horizon (evening ground flanks)
  const flankGrad = ctx.createLinearGradient(0, proj.horizonY, 0, h);
  flankGrad.addColorStop(0, '#2a2238');
  flankGrad.addColorStop(1, '#141222');
  ctx.fillStyle = flankGrad;
  ctx.fillRect(0, proj.horizonY, w, h - proj.horizonY);
}

function drawRoad(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  proj: Projection,
  zone: DistrictZone,
  scrollDist: number,
  speedRatio: number,
  isTurbo: boolean
): void {
  const topLeft = proj.centerX - proj.roadTopW / 2;
  const topRight = proj.centerX + proj.roadTopW / 2;
  const botLeft = proj.centerX - proj.roadBottomW / 2;
  const botRight = proj.centerX + proj.roadBottomW / 2;

  // Extrapolate edges past playerY to bottom of screen
  const extraT = (h - proj.horizonY) / (proj.playerY - proj.horizonY);
  const edgeLeft = proj.centerX - (proj.roadTopW / 2 + (proj.roadBottomW / 2 - proj.roadTopW / 2) * extraT);
  const edgeRight = proj.centerX + (proj.roadTopW / 2 + (proj.roadBottomW / 2 - proj.roadTopW / 2) * extraT);

  // Sidewalks (left and right warm tiled Moscow curbs)
  const sidewalkTopPad = proj.roadTopW * 0.34;
  const sidewalkBotPad = proj.roadBottomW * 0.36 * extraT;
  ctx.fillStyle = zone.id === 'metro' ? '#2c2540' : '#3a3242';
  ctx.beginPath();
  ctx.moveTo(topLeft - sidewalkTopPad, proj.horizonY);
  ctx.lineTo(topLeft, proj.horizonY);
  ctx.lineTo(edgeLeft, h);
  ctx.lineTo(edgeLeft - sidewalkBotPad, h);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(topRight, proj.horizonY);
  ctx.lineTo(topRight + sidewalkTopPad, proj.horizonY);
  ctx.lineTo(edgeRight + sidewalkBotPad, h);
  ctx.lineTo(edgeRight, h);
  ctx.closePath();
  ctx.fill();

  // Road Asphalt
  const roadGrad = ctx.createLinearGradient(0, proj.horizonY, 0, h);
  roadGrad.addColorStop(0, zone.id === 'metro' ? '#2b2042' : '#342c40');
  roadGrad.addColorStop(0.45, zone.roadBase);
  roadGrad.addColorStop(1, '#141320');
  ctx.fillStyle = roadGrad;
  ctx.beginPath();
  ctx.moveTo(topLeft, proj.horizonY);
  ctx.lineTo(topRight, proj.horizonY);
  ctx.lineTo(edgeRight, h);
  ctx.lineTo(edgeLeft, h);
  ctx.closePath();
  ctx.fill();

  // Ambient wet streetlamp reflection pool down center road
  const sheen = ctx.createLinearGradient(0, proj.horizonY, 0, h);
  if (isTurbo) {
    sheen.addColorStop(0, 'rgba(245, 158, 11, 0.35)');
    sheen.addColorStop(0.5, 'rgba(245, 158, 11, 0.14)');
    sheen.addColorStop(1, 'rgba(245, 158, 11, 0)');
  } else if (zone.id === 'metro') {
    sheen.addColorStop(0, 'rgba(192, 132, 252, 0.25)');
    sheen.addColorStop(0.5, 'rgba(168, 85, 247, 0.08)');
    sheen.addColorStop(1, 'rgba(0, 0, 0, 0)');
  } else {
    sheen.addColorStop(0, 'rgba(245, 158, 11, 0.18)');
    sheen.addColorStop(0.5, 'rgba(245, 158, 11, 0.05)');
    sheen.addColorStop(1, 'rgba(0, 0, 0, 0)');
  }
  ctx.fillStyle = sheen;
  ctx.beginPath();
  ctx.moveTo(topLeft, proj.horizonY);
  ctx.lineTo(topRight, proj.horizonY);
  ctx.lineTo(edgeRight, h);
  ctx.lineTo(edgeLeft, h);
  ctx.closePath();
  ctx.fill();

  // Curb Edge Stripes (subtle alternating curbstone rhythm)
  const stripeSpacing = 12;
  const offset = (scrollDist * 1.45) % stripeSpacing;
  for (let z = 100 - offset; z >= -18; z -= stripeSpacing) {
    const p1 = projectPoint(proj, -1.5, z);
    const p2 = projectPoint(proj, -1.5, z - stripeSpacing * 0.55);
    const pr1 = projectPoint(proj, 1.5, z);
    const pr2 = projectPoint(proj, 1.5, z - stripeSpacing * 0.55);

    const alpha = Math.min(0.85, Math.max(0.08, p1.t * 1.1));
    ctx.strokeStyle = `rgba(229, 200, 150, ${(alpha * 0.48).toFixed(2)})`;
    ctx.lineWidth = Math.max(1.5, 5.5 * p1.scale);
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.moveTo(pr1.x, pr1.y);
    ctx.lineTo(pr2.x, pr2.y);
    ctx.stroke();

    // Dashed Lane Dividers (-0.5 and +0.5)
    ctx.strokeStyle = isTurbo ? `rgba(253, 224, 71, ${(alpha * 0.72).toFixed(2)})` : zone.roadLine;
    ctx.globalAlpha = alpha * (isTurbo ? 0.9 : 0.48);
    ctx.lineWidth = Math.max(1, 3.6 * p1.scale);
    for (const laneEdge of [-0.5, 0.5]) {
      const a = projectPoint(proj, laneEdge, z);
      const b = projectPoint(proj, laneEdge, z - stripeSpacing * 0.48);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  // Horizon atmospheric fog band for seamless fade-in
  const fogGrad = ctx.createLinearGradient(0, proj.horizonY - 10, 0, proj.horizonY + 48 + speedRatio * 10);
  fogGrad.addColorStop(0, zone.fog);
  fogGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = fogGrad;
  ctx.fillRect(0, proj.horizonY - 10, w, 65);

  // Subtle solid curb rails on left/right edges
  ctx.strokeStyle = 'rgba(245, 240, 230, 0.25)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(topLeft, proj.horizonY);
  ctx.lineTo(botLeft, proj.playerY);
  ctx.lineTo(edgeLeft, h);
  ctx.moveTo(topRight, proj.horizonY);
  ctx.lineTo(botRight, proj.playerY);
  ctx.lineTo(edgeRight, h);
  ctx.stroke();
}

function drawSceneryProp(
  ctx: CanvasRenderingContext2D,
  proj: Projection,
  s: SceneryProp,
  zone: DistrictZone,
  time: number
): void {
  if (s.z > 100 || s.z < -16) return;
  const edgeLane = s.side * (s.kind === 'building' ? 2.55 : s.kind === 'lamp' ? 1.72 : 2.02);
  const p = projectPoint(proj, edgeLane, s.z);
  const fade = Math.min(1, Math.max(0, (100 - s.z) / 22));
  ctx.save();
  ctx.globalAlpha = fade;

  if (s.kind === 'building') {
    const bw = 112 * p.scale * s.widthScale;
    const bh = 240 * p.scale * s.heightScale;
    const x = s.side < 0 ? p.x - bw : p.x;
    const y = p.y - bh;

    // Classic Soviet panel apartment block (брежневка/хрущёвка)
    const palettes = [
      ['#3b3d54', '#2a2c40', '#4f5270'],
      ['#473c4d', '#312937', '#5c4e63'],
      ['#36404d', '#242c36', '#4a5666'],
    ];
    const [front, sideCol, trim] = palettes[s.colorSeed % palettes.length];

    // Depth side wall facing road
    ctx.fillStyle = sideCol;
    const depth = bw * 0.34;
    if (s.side < 0) {
      ctx.fillRect(x, y, bw, bh);
      ctx.fillStyle = front;
      ctx.beginPath();
      ctx.moveTo(x + bw, y);
      ctx.lineTo(x + bw + depth * 0.5, y + bh * 0.08);
      ctx.lineTo(x + bw + depth * 0.5, y + bh * 0.94);
      ctx.lineTo(x + bw, y + bh);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillRect(x, y, bw, bh);
      ctx.fillStyle = front;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - depth * 0.5, y + bh * 0.08);
      ctx.lineTo(x - depth * 0.5, y + bh * 0.94);
      ctx.lineTo(x, y + bh);
      ctx.closePath();
      ctx.fill();
    }

    // Panel grid seams
    ctx.strokeStyle = 'rgba(15, 16, 28, 0.32)';
    ctx.lineWidth = Math.max(0.6, 1.2 * p.scale);
    const floors = 6;
    const cols = 3;
    for (let f = 1; f < floors; f++) {
      const fy = y + (bh / floors) * f;
      ctx.beginPath();
      ctx.moveTo(x, fy);
      ctx.lineTo(x + bw, fy);
      ctx.stroke();
    }

    // Roofline parapet
    ctx.fillStyle = trim;
    ctx.fillRect(x - 2 * p.scale, y - 4 * p.scale, bw + 4 * p.scale, 6 * p.scale);

    // Warm lit Moscow kitchen windows
    const padX = bw * 0.14;
    const cellW = (bw - padX * 2) / cols;
    const cellH = (bh - 18 * p.scale) / floors;
    for (let f = 0; f < floors; f++) {
      for (let c = 0; c < cols; c++) {
        const hash = (s.colorSeed * 19 + f * 7 + c * 11) % 5;
        if (hash === 0 || hash === 2) {
          ctx.fillStyle = hash === 0
            ? (zone.id === 'metro' ? '#d8b4fe' : '#ffd177')
            : '#ff9d4a';
        } else {
          ctx.fillStyle = '#202235';
        }
        const wx = x + padX + c * cellW + cellW * 0.16;
        const wy = y + 10 * p.scale + f * cellH + cellH * 0.18;
        ctx.fillRect(wx, wy, cellW * 0.62, cellH * 0.56);
      }
    }
  } else if (s.kind === 'lamp') {
    const poleH = 128 * p.scale;
    const arm = -s.side * 22 * p.scale;
    // Pole
    ctx.strokeStyle = '#1f2230';
    ctx.lineWidth = Math.max(1.5, 4.5 * p.scale);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x, p.y - poleH);
    ctx.quadraticCurveTo(p.x, p.y - poleH - 12 * p.scale, p.x + arm, p.y - poleH - 6 * p.scale);
    ctx.stroke();

    // Glowing lantern head
    const lx = p.x + arm;
    const ly = p.y - poleH - 4 * p.scale;
    const lampColor = zone.id === 'metro' ? '#e879f9' : '#ffcf70';
    const halo = ctx.createRadialGradient(lx, ly, 1, lx, ly, 26 * p.scale);
    halo.addColorStop(0, lampColor);
    halo.addColorStop(0.35, zone.id === 'metro' ? 'rgba(216, 180, 254, 0.35)' : 'rgba(255, 195, 95, 0.36)');
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(lx, ly, 26 * p.scale, 0, Math.PI * 2);
    ctx.fill();

    // Ground amber light pool
    const pool = ctx.createRadialGradient(lx, p.y, 1, lx, p.y, 34 * p.scale);
    pool.addColorStop(0, zone.id === 'metro' ? 'rgba(192, 132, 252, 0.28)' : 'rgba(255, 195, 95, 0.25)');
    pool.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = pool;
    ctx.beginPath();
    ctx.ellipse(lx, p.y, 34 * p.scale, 10 * p.scale, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (s.kind === 'birch') {
    const trunkH = 74 * p.scale * s.heightScale;
    const trunkW = Math.max(2, 6.5 * p.scale);
    // White birch trunk with dark marks
    ctx.fillStyle = '#e8e2d8';
    ctx.fillRect(p.x - trunkW / 2, p.y - trunkH, trunkW, trunkH);
    ctx.fillStyle = '#2c2732';
    for (let i = 0; i < 4; i++) {
      ctx.fillRect(
        p.x - trunkW / 2,
        p.y - trunkH * (0.18 + i * 0.2),
        trunkW * (i % 2 === 0 ? 0.65 : 0.8),
        Math.max(1.2, 3 * p.scale)
      );
    }
    // Autumn golden-orange foliage clusters
    const sway = Math.sin(time * 2.1 + s.id) * 2.5 * p.scale;
    const crownY = p.y - trunkH;
    const r = 24 * p.scale * s.heightScale;
    ctx.fillStyle = s.colorSeed % 2 === 0 ? '#d97706' : '#ca8a04';
    ctx.beginPath();
    ctx.arc(p.x + sway - r * 0.35, crownY + r * 0.15, r * 0.72, 0, Math.PI * 2);
    ctx.arc(p.x + sway + r * 0.38, crownY + r * 0.1, r * 0.66, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(p.x + sway, crownY - r * 0.28, r * 0.8, 0, Math.PI * 2);
    ctx.fill();
  } else if (s.kind === 'kiosk') {
    const kw = 46 * p.scale;
    const kh = 54 * p.scale;
    const x = s.side < 0 ? p.x - kw : p.x;
    ctx.fillStyle = '#2c2f42';
    ctx.fillRect(x, p.y - kh, kw, kh);
    // Warm lit shawarma/bakery window
    ctx.fillStyle = '#ffb84d';
    ctx.fillRect(x + 6 * p.scale, p.y - kh * 0.68, kw - 12 * p.scale, kh * 0.34);
    // Awning
    ctx.fillStyle = s.colorSeed % 2 === 0 ? '#dc2626' : '#16a34a';
    ctx.fillRect(x - 3 * p.scale, p.y - kh - 4 * p.scale, kw + 6 * p.scale, 11 * p.scale);
  }

  ctx.restore();
}

function drawObstacle(
  ctx: CanvasRenderingContext2D,
  proj: Projection,
  obs: Obstacle,
  time: number
): void {
  const laneOffset = obs.lane - 1;
  const p = projectPoint(proj, laneOffset, obs.z);
  const s = p.scale;
  const laneW = p.roadW / 3;

  ctx.save();
  ctx.globalAlpha = Math.min(1, Math.max(0.2, (100 - obs.z) / 16));

  if (obs.kind === 'puddle') {
    // Shimmering wide puddle (Jump over!)
    const rx = laneW * 0.41;
    const ry = 18 * s;
    ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.65)';
    ctx.lineWidth = Math.max(1, 2 * s);
    ctx.stroke();

    // Ripple ring
    const ripple = (time * 1.4 + obs.id) % 1;
    ctx.strokeStyle = `rgba(255, 255, 255, ${(1 - ripple) * 0.45})`;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, rx * (0.25 + ripple * 0.55), ry * (0.25 + ripple * 0.55), 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    return;
  }

  // Contact shadow for 3D grounding
  ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 2 * s, laneW * 0.38, Math.max(3, 10 * s), 0, 0, Math.PI * 2);
  ctx.fill();

  if (obs.kind === 'barrier') {
    // Orange/white striped Moscow road barrier (Jump over!)
    const w = laneW * 0.78;
    const h = 38 * s;
    // Legs
    ctx.fillStyle = '#334155';
    ctx.fillRect(p.x - w * 0.4, p.y - h * 0.6, 5 * s, h * 0.62);
    ctx.fillRect(p.x + w * 0.4 - 5 * s, p.y - h * 0.6, 5 * s, h * 0.62);
    // Board
    const by = p.y - h;
    ctx.fillStyle = '#f8fafc';
    roundRect(ctx, p.x - w / 2, by, w, 19 * s, 4 * s);
    ctx.fill();
    // Diagonal orange warning stripes
    ctx.save();
    roundRect(ctx, p.x - w / 2, by, w, 19 * s, 4 * s);
    ctx.clip();
    ctx.fillStyle = '#f97316';
    for (let sx = -w * 0.6; sx < w * 0.7; sx += 18 * s) {
      ctx.beginPath();
      ctx.moveTo(p.x + sx, by + 20 * s);
      ctx.lineTo(p.x + sx + 10 * s, by + 20 * s);
      ctx.lineTo(p.x + sx + 18 * s, by - 2 * s);
      ctx.lineTo(p.x + sx + 8 * s, by - 2 * s);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    // Blinking amber reflector light
    const blink = 0.5 + 0.5 * Math.sin(time * 9 + obs.id);
    ctx.fillStyle = `rgba(251, 191, 36, ${0.55 + blink * 0.45})`;
    ctx.beginPath();
    ctx.arc(p.x, by - 5 * s, 5 * s, 0, Math.PI * 2);
    ctx.fill();
  } else if (obs.kind === 'bench') {
    // Classic green & wood courtyard bench (Jump over!)
    const w = laneW * 0.8;
    const h = 34 * s;
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(p.x - w * 0.38, p.y - h * 0.55, 5 * s, h * 0.55);
    ctx.fillRect(p.x + w * 0.38 - 5 * s, p.y - h * 0.55, 5 * s, h * 0.55);
    // Seat planks
    ctx.fillStyle = '#b45309';
    ctx.fillRect(p.x - w / 2, p.y - h * 0.52, w, 8 * s);
    ctx.fillStyle = '#15803d';
    ctx.fillRect(p.x - w / 2, p.y - h, w, 12 * s);
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(p.x - w / 2 + 2 * s, p.y - h + 2 * s, w - 4 * s, 3 * s);
  } else if (obs.kind === 'pipe' || obs.kind === 'gate') {
    // High obstacle — SLIDE UNDER! Clear gap underneath + bright top arch
    const w = laneW * 0.86;
    const poleH = 92 * s;
    const barY = p.y - 74 * s;
    const barH = obs.kind === 'pipe' ? 28 * s : 20 * s;

    // Side poles
    ctx.fillStyle = '#475569';
    ctx.fillRect(p.x - w / 2, p.y - poleH, 6 * s, poleH);
    ctx.fillRect(p.x + w / 2 - 6 * s, p.y - poleH, 6 * s, poleH);

    // Overhead bar / courtyard heating pipe
    ctx.fillStyle = obs.kind === 'pipe' ? '#f59e0b' : '#ef4444';
    roundRect(ctx, p.x - w / 2 - 2 * s, barY, w + 4 * s, barH, 6 * s);
    ctx.fill();

    // Hazard diagonal stripes across bar
    ctx.save();
    roundRect(ctx, p.x - w / 2 - 2 * s, barY, w + 4 * s, barH, 6 * s);
    ctx.clip();
    ctx.fillStyle = obs.kind === 'pipe' ? '#1e293b' : '#fef2f2';
    for (let sx = -w * 0.6; sx < w * 0.7; sx += 20 * s) {
      ctx.beginPath();
      ctx.moveTo(p.x + sx, barY + barH + 2);
      ctx.lineTo(p.x + sx + 9 * s, barY + barH + 2);
      ctx.lineTo(p.x + sx + 18 * s, barY - 2);
      ctx.lineTo(p.x + sx + 9 * s, barY - 2);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Subtle downward arrow signifier so player immediately knows: slide!
    const bob = Math.sin(time * 8) * 3 * s;
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = Math.max(1.5, 2.8 * s);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const ay = barY + barH + 10 * s + bob;
    ctx.beginPath();
    ctx.moveTo(p.x - 8 * s, ay);
    ctx.lineTo(p.x, ay + 8 * s);
    ctx.lineTo(p.x + 8 * s, ay);
    ctx.stroke();
  } else if (obs.kind === 'car' || obs.kind === 'taxi') {
    // Full lane blocker — DODGE! Classic Moscow sedan or yellow taxi
    const cw = laneW * 0.8;
    const ch = 68 * s;
    const bodyCol = obs.kind === 'taxi'
      ? '#eab308'
      : obs.colorVariant === 0 ? '#dc2626' : obs.colorVariant === 1 ? '#2563eb' : '#cbd5e1';
    const roofCol = obs.kind === 'taxi'
      ? '#facc15'
      : obs.colorVariant === 0 ? '#ef4444' : obs.colorVariant === 1 ? '#3b82f6' : '#e2e8f0';

    // Tires
    ctx.fillStyle = '#0f172a';
    roundRect(ctx, p.x - cw * 0.44, p.y - 16 * s, cw * 0.2, 18 * s, 4 * s);
    ctx.fill();
    roundRect(ctx, p.x + cw * 0.24, p.y - 16 * s, cw * 0.2, 18 * s, 4 * s);
    ctx.fill();

    // Lower chassis
    ctx.fillStyle = bodyCol;
    roundRect(ctx, p.x - cw * 0.48, p.y - ch * 0.68, cw * 0.96, ch * 0.56, 8 * s);
    ctx.fill();

    // Cabin / roof
    ctx.fillStyle = roofCol;
    roundRect(ctx, p.x - cw * 0.38, p.y - ch, cw * 0.76, ch * 0.42, 9 * s);
    ctx.fill();

    // Rear window
    ctx.fillStyle = '#1e293b';
    roundRect(ctx, p.x - cw * 0.31, p.y - ch + 6 * s, cw * 0.62, ch * 0.24, 4 * s);
    ctx.fill();

    // Taxi checker & roof dome
    if (obs.kind === 'taxi') {
      ctx.fillStyle = '#18181b';
      for (let i = 0; i < 6; i++) {
        ctx.fillRect(p.x - cw * 0.3 + i * (cw * 0.1), p.y - ch * 0.56, cw * 0.05, 5 * s);
      }
      ctx.fillStyle = '#fef08a';
      roundRect(ctx, p.x - cw * 0.14, p.y - ch - 9 * s, cw * 0.28, 10 * s, 3 * s);
      ctx.fill();
    }

    // Glowing red taillights facing player
    ctx.fillStyle = '#ff3b30';
    ctx.shadowColor = '#ef4444';
    ctx.shadowBlur = 10 * s;
    roundRect(ctx, p.x - cw * 0.43, p.y - ch * 0.48, cw * 0.18, 9 * s, 2 * s);
    ctx.fill();
    roundRect(ctx, p.x + cw * 0.25, p.y - ch * 0.48, cw * 0.18, 9 * s, 2 * s);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Bumper plate
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(p.x - cw * 0.15, p.y - ch * 0.34, cw * 0.3, 8 * s);
  } else if (obs.kind === 'dumpster') {
    // Metal green/slate courtyard dumpster (Full blocker!)
    const dw = laneW * 0.78;
    const dh = 62 * s;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(p.x - dw * 0.4, p.y - 6 * s, 8 * s, 8 * s);
    ctx.fillRect(p.x + dw * 0.4 - 8 * s, p.y - 6 * s, 8 * s, 8 * s);
    ctx.fillStyle = '#166534';
    roundRect(ctx, p.x - dw / 2, p.y - dh, dw, dh - 4 * s, 6 * s);
    ctx.fill();
    ctx.fillStyle = '#14532d';
    roundRect(ctx, p.x - dw / 2 - 3 * s, p.y - dh - 5 * s, dw + 6 * s, 12 * s, 5 * s);
    ctx.fill();
    ctx.strokeStyle = '#22c55e';
    ctx.lineWidth = Math.max(1, 2 * s);
    ctx.beginPath();
    ctx.moveTo(p.x - dw * 0.22, p.y - dh + 16 * s);
    ctx.lineTo(p.x - dw * 0.22, p.y - 14 * s);
    ctx.moveTo(p.x + dw * 0.22, p.y - dh + 16 * s);
    ctx.lineTo(p.x + dw * 0.22, p.y - 14 * s);
    ctx.stroke();
  }

  ctx.restore();
}

function drawCollectible(
  ctx: CanvasRenderingContext2D,
  proj: Projection,
  col: Collectible,
  time: number
): void {
  const laneOffset = col.lane - 1 + col.xOffset;
  const p = projectPoint(proj, laneOffset, col.z);
  const s = p.scale;
  const bob = Math.sin(time * 5 + col.bobPhase) * 6 * s;
  const cy = p.y - (26 + col.yOffset * 58) * s + bob;

  ctx.save();
  ctx.globalAlpha = Math.min(1, Math.max(0.2, (100 - col.z) / 14));

  // Shadow on asphalt
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, 11 * s, 4 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  if (col.kind === 'coin') {
    const spinW = Math.max(0.28, Math.abs(Math.cos(time * 4.2 + col.bobPhase)));
    const r = 13.5 * s;
    ctx.fillStyle = '#d97706';
    ctx.beginPath();
    ctx.ellipse(p.x, cy, r * spinW, r, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.ellipse(p.x, cy, r * 0.8 * spinW, r * 0.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.ellipse(p.x - 2 * s * spinW, cy - 3 * s, r * 0.34 * spinW, r * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (col.kind === 'shawarma') {
    // Glowing halo
    const halo = ctx.createRadialGradient(p.x, cy, 2, p.x, cy, 30 * s);
    halo.addColorStop(0, 'rgba(251, 146, 60, 0.55)');
    halo.addColorStop(1, 'rgba(251, 146, 60, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(p.x, cy, 30 * s, 0, Math.PI * 2);
    ctx.fill();

    // Tilted foil-wrapped шаурма
    ctx.translate(p.x, cy);
    ctx.rotate(-0.35);
    ctx.fillStyle = '#f5d0a9';
    roundRect(ctx, -10 * s, -18 * s, 20 * s, 36 * s, 9 * s);
    ctx.fill();
    // Toasted grill stripes
    ctx.fillStyle = '#b45309';
    ctx.fillRect(-7 * s, -10 * s, 14 * s, 3 * s);
    ctx.fillRect(-7 * s, -3 * s, 14 * s, 3 * s);
    // Foil wrapper bottom half
    ctx.fillStyle = '#e2e8f0';
    roundRect(ctx, -10.5 * s, 2 * s, 21 * s, 17 * s, 4 * s);
    ctx.fill();
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(-10.5 * s, 2 * s, 21 * s, 4 * s);
  } else if (col.kind === 'raf') {
    // Takeaway Moscow Coffee «РАФ» cup
    const halo = ctx.createRadialGradient(p.x, cy, 2, p.x, cy, 30 * s);
    halo.addColorStop(0, 'rgba(245, 158, 11, 0.6)');
    halo.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(p.x, cy, 30 * s, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(p.x - 11 * s, cy - 12 * s);
    ctx.lineTo(p.x + 11 * s, cy - 12 * s);
    ctx.lineTo(p.x + 8 * s, cy + 16 * s);
    ctx.lineTo(p.x - 8 * s, cy + 16 * s);
    ctx.closePath();
    ctx.fill();
    // Amber sleeve
    ctx.fillStyle = '#f97316';
    ctx.fillRect(p.x - 9.5 * s, cy - 2 * s, 19 * s, 11 * s);
    // Lid
    ctx.fillStyle = '#1e293b';
    roundRect(ctx, p.x - 13 * s, cy - 18 * s, 26 * s, 7 * s, 3 * s);
    ctx.fill();
  } else if (col.kind === 'troika') {
    // Iconic Moscow «ТРОЙКА» Shield Card
    const halo = ctx.createRadialGradient(p.x, cy, 2, p.x, cy, 32 * s);
    halo.addColorStop(0, 'rgba(56, 189, 248, 0.62)');
    halo.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(p.x, cy, 32 * s, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(p.x, cy);
    ctx.rotate(Math.sin(time * 3 + col.bobPhase) * 0.14);
    ctx.fillStyle = '#0284c7';
    roundRect(ctx, -18 * s, -11 * s, 36 * s, 22 * s, 4 * s);
    ctx.fill();
    ctx.strokeStyle = '#bae6fd';
    ctx.lineWidth = Math.max(1, 2 * s);
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(-13 * s, -4 * s, 18 * s, 4 * s);
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(10 * s, 2 * s, 4.5 * s, 0, Math.PI * 2);
    ctx.fill();
  } else if (col.kind === 'magnet') {
    // Horseshoe coin magnet
    const halo = ctx.createRadialGradient(p.x, cy, 2, p.x, cy, 28 * s);
    halo.addColorStop(0, 'rgba(244, 63, 94, 0.55)');
    halo.addColorStop(1, 'rgba(244, 63, 94, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(p.x, cy, 28 * s, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = Math.max(3, 8 * s);
    ctx.lineCap = 'butt';
    ctx.beginPath();
    ctx.arc(p.x, cy + 2 * s, 11 * s, Math.PI, 0, false);
    ctx.stroke();
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(p.x - 15 * s, cy + 2 * s, 8 * s, 10 * s);
    ctx.fillRect(p.x + 7 * s, cy + 2 * s, 8 * s, 10 * s);
  } else if (col.kind === 'sneakers') {
    // Super-jump spring sneakers
    const halo = ctx.createRadialGradient(p.x, cy, 2, p.x, cy, 28 * s);
    halo.addColorStop(0, 'rgba(52, 211, 153, 0.55)');
    halo.addColorStop(1, 'rgba(52, 211, 153, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(p.x, cy, 28 * s, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#10b981';
    roundRect(ctx, p.x - 15 * s, cy - 6 * s, 28 * s, 16 * s, 6 * s);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(p.x - 15 * s, cy + 6 * s, 30 * s, 5 * s);
    ctx.fillStyle = '#d1fae5';
    ctx.fillRect(p.x - 6 * s, cy - 12 * s, 10 * s, 8 * s);
  }

  ctx.restore();
}

function drawPlayer(ctx: CanvasRenderingContext2D, proj: Projection, state: RenderState): void {
  const laneOffset = state.playerLanePos - 1;
  const p = projectPoint(proj, laneOffset, 0);
  const s = p.scale * 1.15;
  const stride = Math.sin(state.time * (state.powerups.raf > 0 ? 22 : 14.5));
  const jumpPx = state.playerJumpHeight * 110 * s;
  const isSliding = state.playerSlideProgress > 0;
  const blinkSkip = state.playerInvulnTimer > 0 && Math.floor(state.time * 16) % 2 === 0;

  ctx.save();

  // Ground shadow shrinks during jump
  const shadowScale = Math.max(0.35, 1 - state.playerJumpHeight * 0.48);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.46)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 4 * s, 24 * s * shadowScale, 8 * s * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();

  if (blinkSkip) ctx.globalAlpha = 0.52;

  const baseY = p.y - jumpPx;
  ctx.translate(p.x, baseY);

  // Subtle lean when switching lanes
  const tilt = (state.playerStumbleFlash > 0 ? Math.sin(state.time * 40) * 0.16 : 0);
  ctx.rotate(tilt);

  const skin = state.skin;

  // Coffee Raf turbo fire aura
  if (state.powerups.raf > 0) {
    const aura = ctx.createRadialGradient(0, -42 * s, 10 * s, 0, -42 * s, 58 * s);
    aura.addColorStop(0, 'rgba(251, 191, 36, 0.46)');
    aura.addColorStop(0.6, 'rgba(249, 115, 22, 0.2)');
    aura.addColorStop(1, 'rgba(249, 115, 22, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, -42 * s, 58 * s, 0, Math.PI * 2);
    ctx.fill();
  }

  if (isSliding) {
    // Low tucked rolling/sliding silhouette
    ctx.fillStyle = skin.pantsColor;
    roundRect(ctx, -20 * s, -22 * s, 40 * s, 18 * s, 9 * s);
    ctx.fill();
    ctx.fillStyle = skin.hoodieColor;
    roundRect(ctx, -21 * s, -32 * s, 42 * s, 22 * s, 11 * s);
    ctx.fill();
    ctx.fillStyle = skin.bagColor;
    roundRect(ctx, -12 * s, -36 * s, 24 * s, 14 * s, 6 * s);
    ctx.fill();
    ctx.fillStyle = skin.beanieColor;
    ctx.beginPath();
    ctx.arc(0, -24 * s, 13 * s, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Running Legs (rear view — running forward into the distance!)
    const leftLegY = state.playerJumpHeight > 0.08 ? -8 * s : Math.max(0, stride) * 14 * s;
    const rightLegY = state.playerJumpHeight > 0.08 ? -12 * s : Math.max(0, -stride) * 14 * s;

    ctx.lineCap = 'round';
    // Left leg
    ctx.strokeStyle = skin.pantsColor;
    ctx.lineWidth = 11 * s;
    ctx.beginPath();
    ctx.moveTo(-9 * s, -34 * s);
    ctx.lineTo(-10 * s, -8 * s - leftLegY);
    ctx.stroke();
    // Left sneaker
    ctx.fillStyle = skin.shoeColor;
    roundRect(ctx, -17 * s, -12 * s - leftLegY, 15 * s, 10 * s, 4 * s);
    ctx.fill();

    // Right leg
    ctx.strokeStyle = skin.pantsColor;
    ctx.lineWidth = 11 * s;
    ctx.beginPath();
    ctx.moveTo(9 * s, -34 * s);
    ctx.lineTo(10 * s, -8 * s - rightLegY);
    ctx.stroke();
    // Right sneaker
    ctx.fillStyle = skin.shoeColor;
    roundRect(ctx, 2 * s, -12 * s - rightLegY, 15 * s, 10 * s, 4 * s);
    ctx.fill();

    // Arms pumping
    ctx.strokeStyle = skin.hoodieDark;
    ctx.lineWidth = 9.5 * s;
    ctx.beginPath();
    ctx.moveTo(-18 * s, -62 * s);
    ctx.lineTo(-24 * s, -44 * s - stride * 12 * s);
    ctx.moveTo(18 * s, -62 * s);
    ctx.lineTo(24 * s, -44 * s + stride * 12 * s);
    ctx.stroke();

    // Torso hoodie
    ctx.fillStyle = skin.hoodieColor;
    roundRect(ctx, -20 * s, -72 * s, 40 * s, 42 * s, 12 * s);
    ctx.fill();

    // Backpack
    ctx.fillStyle = skin.bagColor;
    roundRect(ctx, -14 * s, -68 * s, 28 * s, 31 * s, 8 * s);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(-10 * s, -46 * s, 20 * s, 3.5 * s); // reflective strip

    // Head + Beanie
    ctx.fillStyle = skin.beanieColor;
    ctx.beginPath();
    ctx.arc(0, -84 * s, 14.5 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = skin.hoodieDark;
    ctx.fillRect(-13 * s, -77 * s, 26 * s, 4.5 * s);
  }

  // Magnet ring pulse
  if (state.powerups.magnet > 0) {
    const r = (28 + (state.time * 42) % 24) * s;
    ctx.strokeStyle = `rgba(244, 63, 94, ${(1 - ((state.time * 42) % 24) / 24) * 0.65})`;
    ctx.lineWidth = 2.5 * s;
    ctx.beginPath();
    ctx.ellipse(0, -40 * s, r, r * 0.55, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Troika Shield Bubble
  if (state.powerups.troikaShield) {
    const pulse = 1 + Math.sin(state.time * 6) * 0.04;
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.88)';
    ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
    ctx.lineWidth = 3 * s;
    ctx.beginPath();
    ctx.arc(0, isSliding ? -22 * s : -50 * s, (isSliding ? 34 : 54) * s * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

function drawAndrey(
  ctx: CanvasRenderingContext2D,
  proj: Projection,
  state: RenderState,
  andreyZ: number
): void {
  const p = projectPoint(proj, state.andreyLanePos - 1, andreyZ);
  const s = p.scale * 1.12;
  const stride = Math.sin(state.time * 16.5 + 1.2);
  const bounce = Math.abs(stride) * 6 * s;

  ctx.save();
  ctx.globalAlpha = Math.min(1, Math.max(0.25, 1 - state.andreyGap / 130));

  // Shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 4 * s, 26 * s, 9 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.translate(p.x, p.y - bounce);

  // Dark navy tracksuit legs with crisp white stripes
  ctx.lineCap = 'round';
  const lY = Math.max(0, stride) * 14 * s;
  const rY = Math.max(0, -stride) * 14 * s;
  ctx.strokeStyle = '#172554';
  ctx.lineWidth = 12 * s;
  ctx.beginPath();
  ctx.moveTo(-10 * s, -34 * s);
  ctx.lineTo(-11 * s, -8 * s - lY);
  ctx.moveTo(10 * s, -34 * s);
  ctx.lineTo(11 * s, -8 * s - rY);
  ctx.stroke();

  // White stripes on pants
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 2 * s;
  ctx.beginPath();
  ctx.moveTo(-15 * s, -34 * s);
  ctx.lineTo(-16 * s, -10 * s - lY);
  ctx.moveTo(15 * s, -34 * s);
  ctx.lineTo(16 * s, -10 * s - rY);
  ctx.stroke();

  // Shoes
  ctx.fillStyle = '#0f172a';
  roundRect(ctx, -18 * s, -12 * s - lY, 15 * s, 9 * s, 4 * s);
  ctx.fill();
  roundRect(ctx, 3 * s, -12 * s - rY, 15 * s, 9 * s, 4 * s);
  ctx.fill();

  // Pumping tracksuit arms (one waving playfully when close!)
  const waveLift = state.andreyGap < 42 ? -24 * s : 0;
  ctx.strokeStyle = '#1e3a8a';
  ctx.lineWidth = 10 * s;
  ctx.beginPath();
  ctx.moveTo(-20 * s, -62 * s);
  ctx.lineTo(-27 * s, -44 * s - stride * 14 * s);
  ctx.moveTo(20 * s, -62 * s);
  ctx.lineTo(27 * s, -44 * s + stride * 12 * s + waveLift);
  ctx.stroke();

  // Broad navy zip tracksuit jacket
  ctx.fillStyle = '#1e3a8a';
  roundRect(ctx, -23 * s, -74 * s, 46 * s, 44 * s, 12 * s);
  ctx.fill();

  // Signature twin white shoulder stripes
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 2.6 * s;
  ctx.beginPath();
  ctx.moveTo(-19 * s, -72 * s);
  ctx.lineTo(-19 * s, -34 * s);
  ctx.moveTo(-14 * s, -72 * s);
  ctx.lineTo(-14 * s, -34 * s);
  ctx.moveTo(19 * s, -72 * s);
  ctx.lineTo(19 * s, -34 * s);
  ctx.moveTo(14 * s, -72 * s);
  ctx.lineTo(14 * s, -34 * s);
  ctx.stroke();

  // Andrey's head (short dark hair + skin neck)
  ctx.fillStyle = '#f1c29b';
  ctx.beginPath();
  ctx.arc(0, -84 * s, 14 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#291e1a';
  ctx.beginPath();
  ctx.arc(0, -86 * s, 14.5 * s, Math.PI * 0.9, Math.PI * 2.1);
  ctx.fill();

  ctx.restore();
}

function drawAtmosphere(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  zone: DistrictZone,
  time: number,
  speedRatio: number
): void {
  if (zone.rain) {
    ctx.strokeStyle = 'rgba(216, 180, 254, 0.25)';
    ctx.lineWidth = 1.2;
    const count = 36;
    for (let i = 0; i < count; i++) {
      const rx = ((i * 173 + time * 140) % (w + 60)) - 30;
      const ry = ((i * 97 + time * (720 + speedRatio * 340)) % (h + 40)) - 20;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 4, ry + 18);
      ctx.stroke();
    }
  } else {
    // Drifting autumn birch leaves
    const count = 10;
    for (let i = 0; i < count; i++) {
      const lx = ((i * 211 + Math.sin(time * 1.3 + i) * 38) % w + w) % w;
      const ly = ((i * 137 + time * (75 + (i % 3) * 28)) % h);
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(time * 2 + i);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(245, 158, 11, 0.6)' : 'rgba(217, 119, 6, 0.55)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 5, 2.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}

function drawSpeedLines(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  time: number,
  alpha: number,
  color: string
): void {
  ctx.save();
  ctx.globalAlpha = Math.min(0.6, Math.max(0, alpha));
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  for (let i = 0; i < 12; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const bx = w * 0.5 + side * (w * 0.34 + ((i * 37) % 90));
    const by = ((i * 149 + time * 1150) % (h + 120)) - 60;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + side * 6, by + 54);
    ctx.stroke();
  }
  ctx.restore();
}

function drawParticles(ctx: CanvasRenderingContext2D, particles: Particle[]): void {
  for (const pt of particles) {
    const a = Math.max(0, pt.life / pt.maxLife);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = pt.color;
    ctx.strokeStyle = pt.color;
    if (pt.shape === 'circle') {
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size * (0.5 + a * 0.5), 0, Math.PI * 2);
      ctx.fill();
    } else if (pt.shape === 'rect') {
      ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
    } else {
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size * (1.8 - a), 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawFloatingTexts(ctx: CanvasRenderingContext2D, texts: FloatingText[]): void {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const ft of texts) {
    const a = Math.max(0, ft.life / ft.maxLife);
    ctx.globalAlpha = a;
    ctx.font = `700 ${Math.round(18 * ft.scale)}px "Russo One", sans-serif`;
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(20, 16, 36, 0.85)';
    ctx.strokeText(ft.text, ft.x, ft.y);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
  }
  ctx.restore();
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}
