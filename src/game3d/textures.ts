import * as THREE from 'three';

export interface MoscowTextureSet {
  wallpaper: THREE.CanvasTexture;
  wallpaperNormal: THREE.CanvasTexture;
  wallpaperRough: THREE.CanvasTexture;
  parquet: THREE.CanvasTexture;
  parquetNormal: THREE.CanvasTexture;
  parquetRough: THREE.CanvasTexture;
  kitchenTile: THREE.CanvasTexture;
  kitchenTileNormal: THREE.CanvasTexture;
  kitchenTileRough: THREE.CanvasTexture;
  stairwellWall: THREE.CanvasTexture;
  stairwellWallNormal: THREE.CanvasTexture;
  stairwellWallRough: THREE.CanvasTexture;
  stairwellFloor: THREE.CanvasTexture;
  stairwellFloorNormal: THREE.CanvasTexture;
  stairwellFloorRough: THREE.CanvasTexture;
  rug: THREE.CanvasTexture;
  woodDark: THREE.CanvasTexture;
  woodNormal: THREE.CanvasTexture;
  woodRough: THREE.CanvasTexture;
  metalDoor: THREE.CanvasTexture;
  metalNormal: THREE.CanvasTexture;
  metalRough: THREE.CanvasTexture;
  asphalt: THREE.CanvasTexture;
  asphaltNormal: THREE.CanvasTexture;
  asphaltRough: THREE.CanvasTexture;
  panelFacade: THREE.CanvasTexture;
  facadeNormal: THREE.CanvasTexture;
  ceiling: THREE.CanvasTexture;
  ceilingNormal: THREE.CanvasTexture;
  birchBark: THREE.CanvasTexture;
  birchBarkNormal: THREE.CanvasTexture;
  fabricNormal: THREE.CanvasTexture;
  concrete: THREE.CanvasTexture;
  concreteNormal: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  glowSprite: THREE.CanvasTexture;
  dustSprite: THREE.CanvasTexture;
  vizitPanel: THREE.CanvasTexture;
  oilcloth: THREE.CanvasTexture;
  blanket: THREE.CanvasTexture;
  painting: THREE.CanvasTexture;
  wallClock: THREE.CanvasTexture;
  tvStatic: THREE.CanvasTexture;
  booksRow: THREE.CanvasTexture;
  mailboxes: THREE.CanvasTexture;
  bulletinBoard: THREE.CanvasTexture;
  metroSign: THREE.CanvasTexture;
  aptNumber: THREE.CanvasTexture;
  andreyFace: THREE.Texture | null;
  andreyTweed: THREE.Texture | null;
  retroCarpet: THREE.Texture;
  retroWallpaper: THREE.Texture;
  retroWallpaperNormal: THREE.Texture;
  retroFloor: THREE.Texture;
  retroFloorRough: THREE.Texture;
  retroWood: THREE.Texture;
  retroSofaGreen: THREE.Texture;
  retroSofaOrange: THREE.Texture;
  retroRunner: THREE.Texture;
  posterArmour: THREE.Texture;
  posterDisco: THREE.Texture;
  posterBike: THREE.Texture;
  retroPictures: THREE.Texture;
  tetrisScreen: THREE.Texture;
  snackRollton: THREE.Texture;
  snackKirieshki: THREE.Texture;
  snackDoshirak: THREE.Texture;
  snackNokia: THREE.Texture;
  snackPryanik: THREE.Texture;
  snackSemechki: THREE.Texture;
  snackMayonez: THREE.Texture;
  aptNumber46: THREE.CanvasTexture;
  aptNumber48: THREE.CanvasTexture;
  dispose: () => void;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function finalizeColor(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  maxAniso: number
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

function finalizeLinear(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  maxAniso: number
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

// Fast tileable 2D value-noise table (for organic plaster, concrete, stains, asphalt)
function buildTileableNoise(size: number, period: number, seed: number): Float32Array {
  const rand = mulberry32(seed);
  const grid = new Float32Array(period * period);
  for (let i = 0; i < grid.length; i++) grid[i] = rand();

  const out = new Float32Array(size * size);
  const scale = period / size;
  for (let y = 0; y < size; y++) {
    const gy = y * scale;
    const y0 = Math.floor(gy) % period;
    const y1 = (y0 + 1) % period;
    const fy = gy - Math.floor(gy);
    const sy = fy * fy * (3 - 2 * fy);
    for (let x = 0; x < size; x++) {
      const gx = x * scale;
      const x0 = Math.floor(gx) % period;
      const x1 = (x0 + 1) % period;
      const fx = gx - Math.floor(gx);
      const sx = fx * fx * (3 - 2 * fx);
      const v00 = grid[y0 * period + x0];
      const v10 = grid[y0 * period + x1];
      const v01 = grid[y1 * period + x0];
      const v11 = grid[y1 * period + x1];
      const vx0 = v00 + (v10 - v00) * sx;
      const vx1 = v01 + (v11 - v01) * sx;
      out[y * size + x] = vx0 + (vx1 - vx0) * sy;
    }
  }
  return out;
}

function buildFbm(size: number, basePeriod: number, seed: number): Float32Array {
  const n1 = buildTileableNoise(size, basePeriod, seed);
  const n2 = buildTileableNoise(size, basePeriod * 2, seed + 17);
  const n3 = buildTileableNoise(size, Math.min(size, basePeriod * 4), seed + 53);
  const out = new Float32Array(size * size);
  for (let i = 0; i < out.length; i++) {
    out[i] = n1[i] * 0.56 + n2[i] * 0.29 + n3[i] * 0.15;
  }
  return out;
}

// Fast Sobel height canvas -> tangent-space normal map canvas
function heightToNormalCanvas(heightCanvas: HTMLCanvasElement, strength: number): HTMLCanvasElement {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const srcCtx = heightCanvas.getContext('2d')!;
  const src = srcCtx.getImageData(0, 0, w, h).data;
  const [outCanvas, outCtx] = makeCanvas(w, h);
  const outImg = outCtx.createImageData(w, h);
  const dst = outImg.data;

  const sample = (x: number, y: number): number => {
    const wx = (x + w) % w;
    const wy = (y + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1);
      const l = sample(x - 1, y);
      const bl = sample(x - 1, y + 1);
      const t = sample(x, y - 1);
      const b = sample(x, y + 1);
      const tr = sample(x + 1, y - 1);
      const r = sample(x + 1, y);
      const br = sample(x + 1, y + 1);

      const dX = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dY = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dZ = 1.0;
      const invLen = 1 / Math.sqrt(dX * dX + dY * dY + dZ * dZ);

      const idx = (y * w + x) * 4;
      dst[idx] = Math.round((-dX * invLen * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((-dY * invLen * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((dZ * invLen * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }
  outCtx.putImageData(outImg, 0, 0);
  return outCanvas;
}

// =========================================================
// 1. WEATHERED SOVIET WALLPAPER (Albedo + Normal + Roughness)
// =========================================================
function createWallpaperSet(maxAniso: number) {
  const S = 256;
  const [c, ctx] = makeCanvas(S, S);
  const [hc, hctx] = makeCanvas(S, S);
  const [rc, rctx] = makeCanvas(S, S);
  const fbm = buildFbm(S, 8, 101);
  const rand = mulberry32(102);

  // Base warm aged olive-beige
  ctx.fillStyle = '#a89674';
  ctx.fillRect(0, 0, S, S);
  hctx.fillStyle = '#808080';
  hctx.fillRect(0, 0, S, S);
  rctx.fillStyle = '#e0e0e0';
  rctx.fillRect(0, 0, S, S);

  // Subtle vertical paper strips & dark seam edges
  for (let x = 0; x < S; x += 64) {
    ctx.fillStyle = x % 128 === 0 ? 'rgba(62, 48, 30, 0.12)' : 'rgba(232, 218, 188, 0.08)';
    ctx.fillRect(x, 0, 32, S);
    ctx.fillStyle = 'rgba(34, 26, 18, 0.34)';
    ctx.fillRect(x, 0, 2, S);

    hctx.fillStyle = '#505050';
    hctx.fillRect(x, 0, 2, S);
    hctx.fillStyle = '#929292';
    hctx.fillRect(x + 2, 0, 2, S);
  }

  // Faded damask floral embossing
  for (let y = 16; y < S; y += 32) {
    for (let x = 16; x < S; x += 32) {
      const ox = (y / 32) % 2 === 0 ? 0 : 16;
      const px = (x + ox) % S;
      ctx.save();
      ctx.translate(px, y);
      ctx.fillStyle = 'rgba(98, 62, 42, 0.28)';
      ctx.beginPath();
      ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(68, 78, 56, 0.24)';
      ctx.beginPath();
      ctx.ellipse(-6, 4, 4, 2, 0.5, 0, Math.PI * 2);
      ctx.ellipse(6, 4, 4, 2, -0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      hctx.fillStyle = '#a8a8a8';
      hctx.beginPath();
      hctx.arc(px, y, 4.5, 0, Math.PI * 2);
      hctx.fill();
      rctx.fillStyle = '#bdbdbd';
      rctx.beginPath();
      rctx.arc(px, y, 4.5, 0, Math.PI * 2);
      rctx.fill();
    }
  }

  // Organic damp plaster mottling
  const img = ctx.getImageData(0, 0, S, S);
  const himg = hctx.getImageData(0, 0, S, S);
  for (let i = 0; i < S * S; i++) {
    const n = fbm[i];
    const p = i * 4;
    const stain = 0.8 + n * 0.32;
    img.data[p] = Math.min(255, Math.max(0, img.data[p] * stain));
    img.data[p + 1] = Math.min(255, Math.max(0, img.data[p + 1] * stain * 0.99));
    img.data[p + 2] = Math.min(255, Math.max(0, img.data[p + 2] * stain * 0.96));
    const bump = (n - 0.5) * 44;
    himg.data[p] = himg.data[p + 1] = himg.data[p + 2] = Math.min(255, Math.max(0, himg.data[p] + bump));
  }
  ctx.putImageData(img, 0, 0);
  hctx.putImageData(himg, 0, 0);

  // Subtle grime speckles & faint scuffs
  for (let i = 0; i < 420; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(32,24,16,0.09)' : 'rgba(220,210,185,0.05)';
    ctx.fillRect(rand() * S, rand() * S, 2 + rand() * 3, 2 + rand() * 2);
  }

  // Bottom-edge ambient occlusion grime gradient (grounds wall subtly)
  const aoGrad = ctx.createLinearGradient(0, S * 0.65, 0, S);
  aoGrad.addColorStop(0, 'rgba(24,18,12,0)');
  aoGrad.addColorStop(1, 'rgba(18,14,9,0.22)');
  ctx.fillStyle = aoGrad;
  ctx.fillRect(0, S * 0.65, S, S * 0.35);

  const rx = 3.2;
  const ry = 1.05;
  const nc = heightToNormalCanvas(hc, 2.2);
  return {
    map: finalizeColor(c, rx, ry, maxAniso),
    normal: finalizeLinear(nc, rx, ry, maxAniso),
    rough: finalizeLinear(rc, rx, ry, maxAniso),
  };
}

// =========================================================
// 2. LACQUERED SOVIET PARQUET (Deep grain + beveled joints + varnish wear)
// =========================================================
function createParquetSet(maxAniso: number) {
  const S = 512;
  const [c, ctx] = makeCanvas(S, S);
  const [hc, hctx] = makeCanvas(S, S);
  const [rc, rctx] = makeCanvas(S, S);
  const rand = mulberry32(202);

  ctx.fillStyle = '#331f11';
  ctx.fillRect(0, 0, S, S);
  hctx.fillStyle = '#202020';
  hctx.fillRect(0, 0, S, S);
  rctx.fillStyle = '#e5e5e5';
  rctx.fillRect(0, 0, S, S);

  const plankW = 64;
  const plankH = 16;
  const palette = [
    [98, 60, 32],
    [82, 49, 25],
    [114, 70, 38],
    [68, 40, 20],
    [90, 54, 28],
    [106, 65, 34],
  ];

  for (let y = 0; y < S; y += plankH) {
    const rowShift = ((y / plankH) % 2) * 32;
    for (let x = -32; x < S; x += plankW) {
      const base = palette[Math.floor(rand() * palette.length)];
      const bright = 0.86 + rand() * 0.28;
      const r = Math.min(255, Math.round(base[0] * bright));
      const g = Math.min(255, Math.round(base[1] * bright));
      const b = Math.min(255, Math.round(base[2] * bright));

      // Plank fill with bevel seam gap
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(x + rowShift + 1, y + 1, plankW - 2, plankH - 2);

      const hVal = Math.round(150 + rand() * 55);
      hctx.fillStyle = `rgb(${hVal},${hVal},${hVal})`;
      hctx.fillRect(x + rowShift + 1, y + 1, plankW - 2, plankH - 2);

      // Worn varnish vs glossy patch roughness
      const roughVal = Math.round(78 + rand() * 88);
      rctx.fillStyle = `rgb(${roughVal},${roughVal},${roughVal})`;
      rctx.fillRect(x + rowShift + 1, y + 1, plankW - 2, plankH - 2);

      // Fine longitudinal wood grain lines
      for (let gLine = 2; gLine < plankH - 2; gLine += 2) {
        const dark = rand() > 0.4;
        ctx.fillStyle = dark ? 'rgba(24,13,6,0.2)' : 'rgba(175,120,72,0.1)';
        ctx.fillRect(x + rowShift + 1, y + gLine, plankW - 2, 1);
        hctx.fillStyle = dark ? 'rgba(80,80,80,0.35)' : 'rgba(230,230,230,0.25)';
        hctx.fillRect(x + rowShift + 1, y + gLine, plankW - 2, 1);
      }
      // Subtle knot
      if (rand() > 0.86) {
        ctx.fillStyle = 'rgba(24,12,5,0.42)';
        ctx.beginPath();
        ctx.ellipse(x + rowShift + 12 + rand() * 38, y + 4 + rand() * 8, 4, 2, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Subtle foot-traffic scratches
  for (let i = 0; i < 65; i++) {
    const sx = rand() * S;
    const sy = rand() * S;
    const ang = rand() * Math.PI * 2;
    const len = 8 + rand() * 26;
    ctx.strokeStyle = 'rgba(195,155,105,0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + Math.cos(ang) * len, sy + Math.sin(ang) * len);
    ctx.stroke();

    rctx.strokeStyle = 'rgba(220,220,220,0.5)';
    rctx.beginPath();
    rctx.moveTo(sx, sy);
    rctx.lineTo(sx + Math.cos(ang) * len, sy + Math.sin(ang) * len);
    rctx.stroke();
  }

  const nc = heightToNormalCanvas(hc, 2.8);
  return {
    map: finalizeColor(c, 3.6, 3.6, maxAniso),
    normal: finalizeLinear(nc, 3.6, 3.6, maxAniso),
    rough: finalizeLinear(rc, 3.6, 3.6, maxAniso),
  };
}

// =========================================================
// 3. AGED KITCHEN TILE (Glossy tiles, rough recessed grout, grime)
// =========================================================
function createKitchenTileSet(maxAniso: number) {
  const S = 256;
  const [c, ctx] = makeCanvas(S, S);
  const [hc, hctx] = makeCanvas(S, S);
  const [rc, rctx] = makeCanvas(S, S);
  const fbm = buildFbm(S, 8, 303);
  const rand = mulberry32(304);

  // Grimy grout base
  ctx.fillStyle = '#2d2922';
  ctx.fillRect(0, 0, S, S);
  hctx.fillStyle = '#262626';
  hctx.fillRect(0, 0, S, S);
  rctx.fillStyle = '#f0f0f0';
  rctx.fillRect(0, 0, S, S);

  const sz = 64;
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      const lightTile = (x + y) % 2 === 0;
      const v = 0.9 + rand() * 0.16;
      const rgb = lightTile
        ? [Math.round(182 * v), Math.round(170 * v), Math.round(145 * v)]
        : [Math.round(58 * v), Math.round(74 * v), Math.round(64 * v)];

      ctx.fillStyle = `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`;
      ctx.fillRect(x * sz + 2, y * sz + 2, sz - 4, sz - 4);

      hctx.fillStyle = '#d4d4d4';
      hctx.fillRect(x * sz + 3, y * sz + 3, sz - 6, sz - 6);

      const rv = Math.round(62 + rand() * 44);
      rctx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rctx.fillRect(x * sz + 2, y * sz + 2, sz - 4, sz - 4);

      // Subtle hairline crack on occasional tile
      if (rand() > 0.72) {
        ctx.strokeStyle = 'rgba(26,22,18,0.45)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x * sz + 8, y * sz + rand() * sz);
        ctx.lineTo(x * sz + sz - 10, y * sz + rand() * sz);
        ctx.stroke();
      }
    }
  }

  const img = ctx.getImageData(0, 0, S, S);
  for (let i = 0; i < S * S; i++) {
    const p = i * 4;
    const stain = 0.85 + fbm[i] * 0.26;
    img.data[p] = Math.min(255, img.data[p] * stain);
    img.data[p + 1] = Math.min(255, img.data[p + 1] * stain);
    img.data[p + 2] = Math.min(255, img.data[p + 2] * stain * 0.96);
  }
  ctx.putImageData(img, 0, 0);

  const nc = heightToNormalCanvas(hc, 3.2);
  return {
    map: finalizeColor(c, 4, 4, maxAniso),
    normal: finalizeLinear(nc, 4, 4, maxAniso),
    rough: finalizeLinear(rc, 4, 4, maxAniso),
  };
}

// =========================================================
// 4. GRITTY STAIRWELL OIL-PAINT WALL (Green dado + stained plaster)
// =========================================================
function createStairwellWallSet(maxAniso: number) {
  const S = 256;
  const [c, ctx] = makeCanvas(S, S);
  const [hc, hctx] = makeCanvas(S, S);
  const [rc, rctx] = makeCanvas(S, S);
  const fbm = buildFbm(S, 8, 404);
  const rand = mulberry32(405);

  ctx.fillStyle = '#9e9786';
  ctx.fillRect(0, 0, S, 118);
  ctx.fillStyle = '#2d4e46';
  ctx.fillRect(0, 118, S, 138);
  ctx.fillStyle = '#182b27';
  ctx.fillRect(0, 114, S, 7);

  // Upper plaster rough/matte, lower oil paint semi-gloss!
  rctx.fillStyle = '#eaeaea';
  rctx.fillRect(0, 0, S, 118);
  rctx.fillStyle = '#6f6f6f';
  rctx.fillRect(0, 118, S, 138);

  hctx.fillStyle = '#808080';
  hctx.fillRect(0, 0, S, S);
  hctx.fillStyle = '#a6a6a6';
  hctx.fillRect(0, 114, S, 7);

  // Flaking paint chips & water drip streaks
  for (let i = 0; i < 48; i++) {
    const sx = rand() * S;
    const sy = 118 + rand() * 120;
    const sw = 4 + rand() * 10;
    const sh = 4 + rand() * 8;
    ctx.fillStyle = 'rgba(130,124,110,0.48)';
    ctx.fillRect(sx, sy, sw, sh);
    hctx.fillStyle = '#4c4c4c';
    hctx.fillRect(sx, sy, sw, sh);
    rctx.fillStyle = '#f0f0f0';
    rctx.fillRect(sx, sy, sw, sh);
  }
  for (let i = 0; i < 20; i++) {
    const dx = rand() * S;
    const len = 30 + rand() * 90;
    const g = ctx.createLinearGradient(0, 0, 0, len);
    g.addColorStop(0, 'rgba(34,30,22,0.34)');
    g.addColorStop(1, 'rgba(34,30,22,0)');
    ctx.fillStyle = g;
    ctx.fillRect(dx, 0, 2 + rand() * 3, len);
  }

  const img = ctx.getImageData(0, 0, S, S);
  const himg = hctx.getImageData(0, 0, S, S);
  for (let i = 0; i < S * S; i++) {
    const n = fbm[i];
    const p = i * 4;
    const s = 0.74 + n * 0.42;
    img.data[p] = Math.min(255, img.data[p] * s);
    img.data[p + 1] = Math.min(255, img.data[p + 1] * s);
    img.data[p + 2] = Math.min(255, img.data[p + 2] * s);
    const bump = (n - 0.5) * 62;
    himg.data[p] = himg.data[p + 1] = himg.data[p + 2] = Math.min(255, Math.max(0, himg.data[p] + bump));
  }
  ctx.putImageData(img, 0, 0);
  hctx.putImageData(himg, 0, 0);

  const botAO = ctx.createLinearGradient(0, S * 0.76, 0, S);
  botAO.addColorStop(0, 'rgba(12,16,14,0)');
  botAO.addColorStop(1, 'rgba(12,16,14,0.42)');
  ctx.fillStyle = botAO;
  ctx.fillRect(0, S * 0.76, S, S * 0.24);

  const map = finalizeColor(c, 2.2, 1, maxAniso);
  map.wrapT = THREE.ClampToEdgeWrapping;
  const nc = heightToNormalCanvas(hc, 2.8);
  const normal = finalizeLinear(nc, 2.2, 1, maxAniso);
  normal.wrapT = THREE.ClampToEdgeWrapping;
  const rough = finalizeLinear(rc, 2.2, 1, maxAniso);
  rough.wrapT = THREE.ClampToEdgeWrapping;
  return { map, normal, rough };
}

// =========================================================
// 5. STAIRWELL TERRAZZO CONCRETE FLOOR
// =========================================================
function createStairwellFloorSet(maxAniso: number) {
  const S = 256;
  const [c, ctx] = makeCanvas(S, S);
  const [hc, hctx] = makeCanvas(S, S);
  const [rc, rctx] = makeCanvas(S, S);
  const fbm = buildFbm(S, 8, 505);
  const rand = mulberry32(506);

  ctx.fillStyle = '#6c6860';
  ctx.fillRect(0, 0, S, S);
  hctx.fillStyle = '#909090';
  hctx.fillRect(0, 0, S, S);
  rctx.fillStyle = '#bababa';
  rctx.fillRect(0, 0, S, S);

  const img = ctx.getImageData(0, 0, S, S);
  const himg = hctx.getImageData(0, 0, S, S);
  const rimg = rctx.getImageData(0, 0, S, S);
  for (let i = 0; i < S * S; i++) {
    const n = fbm[i];
    const p = i * 4;
    const s = 0.74 + n * 0.44;
    img.data[p] = Math.min(255, img.data[p] * s);
    img.data[p + 1] = Math.min(255, img.data[p + 1] * s);
    img.data[p + 2] = Math.min(255, img.data[p + 2] * s);
    himg.data[p] = himg.data[p + 1] = himg.data[p + 2] = Math.round(90 + n * 95);
    rimg.data[p] = rimg.data[p + 1] = rimg.data[p + 2] = Math.round(115 + n * 95);
  }
  ctx.putImageData(img, 0, 0);
  hctx.putImageData(himg, 0, 0);
  rctx.putImageData(rimg, 0, 0);

  // Terrazzo mineral flecks
  const flecks = ['#3e3c38', '#969186', '#2a2826', '#59554e', '#aba598'];
  for (let i = 0; i < 1200; i++) {
    ctx.fillStyle = flecks[i % flecks.length];
    ctx.fillRect(rand() * S, rand() * S, 2 + rand() * 2, 2 + rand() * 2);
  }

  // Slab joints
  ctx.strokeStyle = 'rgba(24,22,20,0.55)';
  ctx.lineWidth = 3;
  hctx.strokeStyle = '#303030';
  hctx.lineWidth = 3;
  for (let y = 0; y < S; y += 128) {
    for (let x = 0; x < S; x += 128) {
      ctx.strokeRect(x, y, 128, 128);
      hctx.strokeRect(x, y, 128, 128);
    }
  }

  const nc = heightToNormalCanvas(hc, 2.6);
  return {
    map: finalizeColor(c, 5, 5, maxAniso),
    normal: finalizeLinear(nc, 5, 5, maxAniso),
    rough: finalizeLinear(rc, 5, 5, maxAniso),
  };
}

// =========================================================
// 6. WET MOSCOW EVENING ASPHALT (Aggregate normal + mirror puddle roughness!)
// =========================================================
function createAsphaltSet(maxAniso: number) {
  const S = 512;
  const [c, ctx] = makeCanvas(S, S);
  const [hc, hctx] = makeCanvas(S, S);
  const [rc, rctx] = makeCanvas(S, S);
  const fbm = buildFbm(S, 6, 606);
  const fine = buildTileableNoise(S, 64, 607);
  const rand = mulberry32(608);

  const img = ctx.createImageData(S, S);
  const himg = hctx.createImageData(S, S);
  const rimg = rctx.createImageData(S, S);

  for (let i = 0; i < S * S; i++) {
    const p = i * 4;
    const mac = fbm[i];
    const mic = fine[i];
    // Wet puddle mask: low areas become dark, smooth, mirror-like!
    const isPuddle = mac < 0.43;
    const puddleAmt = isPuddle ? Math.min(1, (0.43 - mac) * 7.5) : 0;

    const stone = 26 + mac * 26 + mic * 22;
    const wetDark = 1 - puddleAmt * 0.46;
    img.data[p] = Math.round(stone * wetDark);
    img.data[p + 1] = Math.round(stone * 1.02 * wetDark);
    img.data[p + 2] = Math.round((stone + 5) * wetDark);
    img.data[p + 3] = 255;

    // Puddles flatten asphalt aggregate height
    const hVal = Math.round((mic * 0.72 + mac * 0.28) * 255 * (1 - puddleAmt * 0.92) + 110 * puddleAmt * 0.92);
    himg.data[p] = himg.data[p + 1] = himg.data[p + 2] = hVal;
    himg.data[p + 3] = 255;

    // Puddles are ultra-glossy (roughness ~0.07), dry stone is rough (~0.88)
    const rVal = Math.round((215 + mic * 35) * (1 - puddleAmt) + 18 * puddleAmt);
    rimg.data[p] = rimg.data[p + 1] = rimg.data[p + 2] = rVal;
    rimg.data[p + 3] = 255;
  }

  ctx.putImageData(img, 0, 0);
  hctx.putImageData(himg, 0, 0);
  rctx.putImageData(rimg, 0, 0);

  // Subtle dark cracks across asphalt
  ctx.strokeStyle = 'rgba(8,9,12,0.55)';
  hctx.strokeStyle = '#181818';
  for (let i = 0; i < 6; i++) {
    let cx = rand() * S;
    let cy = rand() * S;
    ctx.beginPath();
    hctx.beginPath();
    ctx.moveTo(cx, cy);
    hctx.moveTo(cx, cy);
    for (let s = 0; s < 10; s++) {
      cx += (rand() - 0.5) * 48;
      cy += (rand() - 0.5) * 48;
      ctx.lineTo(cx, cy);
      hctx.lineTo(cx, cy);
    }
    ctx.lineWidth = 1.5;
    hctx.lineWidth = 2;
    ctx.stroke();
    hctx.stroke();
  }

  const nc = heightToNormalCanvas(hc, 3.0);
  return {
    map: finalizeColor(c, 9, 9, maxAniso),
    normal: finalizeLinear(nc, 9, 9, maxAniso),
    rough: finalizeLinear(rc, 9, 9, maxAniso),
  };
}

// =========================================================
// 7. LACQUERED DARK WALNUT WOOD («Стенка», doors, wardrobe)
// =========================================================
function createWoodSet(maxAniso: number) {
  const S = 256;
  const [c, ctx] = makeCanvas(S, S);
  const [hc, hctx] = makeCanvas(S, S);
  const [rc, rctx] = makeCanvas(S, S);
  const fbm = buildFbm(S, 8, 707);

  const img = ctx.createImageData(S, S);
  const himg = hctx.createImageData(S, S);
  const rimg = rctx.createImageData(S, S);

  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const i = y * S + x;
      const p = i * 4;
      const ring = Math.sin((y * 0.22 + fbm[i] * 7.5)) * 0.5 + 0.5;
      const tone = 0.65 + ring * 0.52;
      img.data[p] = Math.min(255, Math.round(74 * tone));
      img.data[p + 1] = Math.min(255, Math.round(44 * tone));
      img.data[p + 2] = Math.min(255, Math.round(24 * tone));
      img.data[p + 3] = 255;

      const h = Math.round(96 + ring * 110);
      himg.data[p] = himg.data[p + 1] = himg.data[p + 2] = h;
      himg.data[p + 3] = 255;

      const rv = Math.round(82 + (1 - ring) * 62);
      rimg.data[p] = rimg.data[p + 1] = rimg.data[p + 2] = rv;
      rimg.data[p + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  hctx.putImageData(himg, 0, 0);
  rctx.putImageData(rimg, 0, 0);

  const nc = heightToNormalCanvas(hc, 2.0);
  return {
    map: finalizeColor(c, 1, 1, maxAniso),
    normal: finalizeLinear(nc, 1, 1, maxAniso),
    rough: finalizeLinear(rc, 1, 1, maxAniso),
  };
}

// =========================================================
// 8. HAMMERED STEEL DOOR (Scratches, rust edge patina, recessed panels)
// =========================================================
function createMetalDoorSet(maxAniso: number) {
  const [c, ctx] = makeCanvas(256, 512);
  const [hc, hctx] = makeCanvas(256, 512);
  const [rc, rctx] = makeCanvas(256, 512);
  const rand = mulberry32(808);

  ctx.fillStyle = '#2b2f35';
  ctx.fillRect(0, 0, 256, 512);
  hctx.fillStyle = '#888888';
  hctx.fillRect(0, 0, 256, 512);
  rctx.fillStyle = '#808080';
  rctx.fillRect(0, 0, 256, 512);

  // Outer steel frame
  ctx.strokeStyle = '#191b1f';
  ctx.lineWidth = 12;
  ctx.strokeRect(10, 10, 236, 492);
  hctx.strokeStyle = '#c8c8c8';
  hctx.lineWidth = 12;
  hctx.strokeRect(10, 10, 236, 492);

  // Recessed embossed panels
  for (const [py, ph] of [[36, 195], [258, 220]] as const) {
    ctx.strokeStyle = '#434a52';
    ctx.lineWidth = 4;
    ctx.strokeRect(28, py, 200, ph);
    ctx.fillStyle = '#23272c';
    ctx.fillRect(32, py + 4, 192, ph - 8);
    hctx.fillStyle = '#525252';
    hctx.fillRect(32, py + 4, 192, ph - 8);
  }

  // Subtle rust along bottom and frame edge
  const rustGrad = ctx.createLinearGradient(0, 445, 0, 512);
  rustGrad.addColorStop(0, 'rgba(92,46,24,0)');
  rustGrad.addColorStop(1, 'rgba(92,46,24,0.48)');
  ctx.fillStyle = rustGrad;
  ctx.fillRect(0, 445, 256, 67);
  rctx.fillStyle = '#eaeaea';
  rctx.fillRect(0, 475, 256, 37);

  // Brushed noise & fine scratches
  for (let i = 0; i < 650; i++) {
    const sx = rand() * 256;
    const sy = rand() * 512;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.12)';
    ctx.fillRect(sx, sy, 3 + rand() * 8, 1.5);
    hctx.fillStyle = rand() > 0.5 ? '#9e9e9e' : '#6c6c6c';
    hctx.fillRect(sx, sy, 4 + rand() * 8, 1.5);
  }

  const nc = heightToNormalCanvas(hc, 2.5);
  return {
    map: finalizeColor(c, 1, 1, maxAniso),
    normal: finalizeLinear(nc, 1, 1, maxAniso),
    rough: finalizeLinear(rc, 1, 1, maxAniso),
  };
}

// =========================================================
// 9. WEATHERED MOSCOW PANEL BUILDING FACADE
// =========================================================
function createPanelFacadeSet(maxAniso: number) {
  const S = 512;
  const [c, ctx] = makeCanvas(S, S);
  const [hc, hctx] = makeCanvas(S, S);
  const fbm = buildFbm(S, 8, 909);
  const rand = mulberry32(910);

  ctx.fillStyle = '#3f424e';
  ctx.fillRect(0, 0, S, S);
  hctx.fillStyle = '#909090';
  hctx.fillRect(0, 0, S, S);

  const cols = 4;
  const rows = 4;
  const cw = S / cols;
  const rh = S / rows;

  // Concrete panel mottling
  const img = ctx.getImageData(0, 0, S, S);
  for (let i = 0; i < S * S; i++) {
    const p = i * 4;
    const s = 0.78 + fbm[i] * 0.4;
    img.data[p] = Math.min(255, img.data[p] * s);
    img.data[p + 1] = Math.min(255, img.data[p + 1] * s);
    img.data[p + 2] = Math.min(255, img.data[p + 2] * s);
  }
  ctx.putImageData(img, 0, 0);

  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const px = col * cw;
      const py = r * rh;

      // Deep recessed concrete seam
      ctx.strokeStyle = 'rgba(14,16,22,0.78)';
      ctx.lineWidth = 4;
      ctx.strokeRect(px, py, cw, rh);
      hctx.strokeStyle = '#303030';
      hctx.lineWidth = 5;
      hctx.strokeRect(px, py, cw, rh);

      // Varied lit/unlit Moscow evening windows with curtains/blinds
      const wx = px + 26;
      const wy = py + 24;
      const ww = cw - 52;
      const wh = rh - 52;
      const seed = rand();

      if (seed > 0.62) {
        // Warm tungsten apartment window with soft vertical curtains
        const wg = ctx.createLinearGradient(wx, wy, wx, wy + wh);
        wg.addColorStop(0, '#ffd480');
        wg.addColorStop(1, '#c48136');
        ctx.fillStyle = wg;
        ctx.fillRect(wx, wy, ww, wh);
        ctx.fillStyle = 'rgba(42,26,14,0.42)';
        ctx.fillRect(wx, wy, 14, wh);
        ctx.fillRect(wx + ww - 14, wy, 14, wh);
      } else if (seed > 0.5) {
        // Faint cool blue TV-glow window
        const wg = ctx.createLinearGradient(wx, wy, wx, wy + wh);
        wg.addColorStop(0, '#6a96c7');
        wg.addColorStop(1, '#263854');
        ctx.fillStyle = wg;
        ctx.fillRect(wx, wy, ww, wh);
      } else {
        // Dark reflective glass pane
        const wg = ctx.createLinearGradient(wx, wy, wx + ww, wy + wh);
        wg.addColorStop(0, '#131724');
        wg.addColorStop(0.5, '#1d2438');
        wg.addColorStop(1, '#0e111a');
        ctx.fillStyle = wg;
        ctx.fillRect(wx, wy, ww, wh);
      }

      // Recessed window box
      hctx.fillStyle = '#404040';
      hctx.fillRect(wx, wy, ww, wh);

      // Window frame & sill
      ctx.strokeStyle = '#6a6d78';
      ctx.lineWidth = 3;
      ctx.strokeRect(wx, wy, ww, wh);
      ctx.beginPath();
      ctx.moveTo(wx + ww / 2, wy);
      ctx.lineTo(wx + ww / 2, wy + wh);
      ctx.moveTo(wx, wy + wh * 0.34);
      ctx.lineTo(wx + ww, wy + wh * 0.34);
      ctx.stroke();

      // Moisture drip streak below sill
      const drip = ctx.createLinearGradient(0, wy + wh, 0, wy + wh + 20);
      drip.addColorStop(0, 'rgba(18,20,24,0.45)');
      drip.addColorStop(1, 'rgba(18,20,24,0)');
      ctx.fillStyle = drip;
      ctx.fillRect(wx - 2, wy + wh, ww + 4, 20);
    }
  }

  const nc = heightToNormalCanvas(hc, 2.8);
  return {
    map: finalizeColor(c, 3, 2, maxAniso),
    normal: finalizeLinear(nc, 3, 2, maxAniso),
  };
}

// =========================================================
// 10. CEILING, BIRCH BARK, CONCRETE, FABRIC WEAVE NORMAL
// =========================================================
function createCeilingSet(maxAniso: number) {
  const S = 256;
  const [c, ctx] = makeCanvas(S, S);
  const [hc, hctx] = makeCanvas(S, S);
  const fbm = buildFbm(S, 10, 111);

  const img = ctx.createImageData(S, S);
  const himg = hctx.createImageData(S, S);
  for (let i = 0; i < S * S; i++) {
    const n = fbm[i];
    const p = i * 4;
    const base = 118 + n * 42;
    img.data[p] = Math.round(base);
    img.data[p + 1] = Math.round(base * 0.96);
    img.data[p + 2] = Math.round(base * 0.88);
    img.data[p + 3] = 255;
    const h = Math.round(90 + n * 90);
    himg.data[p] = himg.data[p + 1] = himg.data[p + 2] = h;
    himg.data[p + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  hctx.putImageData(himg, 0, 0);

  // Subtle Soviet water leak ring stain
  const g = ctx.createRadialGradient(168, 92, 12, 168, 92, 52);
  g.addColorStop(0, 'rgba(92,76,48,0.12)');
  g.addColorStop(0.75, 'rgba(72,56,34,0.22)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(100, 30, 130, 130);

  const nc = heightToNormalCanvas(hc, 1.8);
  return {
    map: finalizeColor(c, 3, 3, maxAniso),
    normal: finalizeLinear(nc, 3, 3, maxAniso),
  };
}

function createBirchBarkSet(maxAniso: number) {
  const S = 256;
  const [c, ctx] = makeCanvas(S, S);
  const [hc, hctx] = makeCanvas(S, S);
  const rand = mulberry32(222);

  ctx.fillStyle = '#c8c2b4';
  ctx.fillRect(0, 0, S, S);
  hctx.fillStyle = '#b0b0b0';
  hctx.fillRect(0, 0, S, S);

  // Horizontal black birch lenticels
  for (let i = 0; i < 160; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const w = 10 + rand() * 34;
    const h = 2 + rand() * 4;
    ctx.fillStyle = rand() > 0.25 ? '#262320' : '#4a433b';
    ctx.fillRect(x, y, w, h);
    hctx.fillStyle = '#404040';
    hctx.fillRect(x, y, w, h);
  }
  // Rough dark base bark
  const g = ctx.createLinearGradient(0, S * 0.72, 0, S);
  g.addColorStop(0, 'rgba(30,26,22,0)');
  g.addColorStop(1, 'rgba(30,26,22,0.88)');
  ctx.fillStyle = g;
  ctx.fillRect(0, S * 0.72, S, S * 0.28);

  const nc = heightToNormalCanvas(hc, 3.0);
  return {
    map: finalizeColor(c, 1, 1.8, maxAniso),
    normal: finalizeLinear(nc, 1, 1.8, maxAniso),
  };
}

function createConcreteSet(maxAniso: number) {
  const S = 256;
  const [c, ctx] = makeCanvas(S, S);
  const [hc, hctx] = makeCanvas(S, S);
  const fbm = buildFbm(S, 10, 333);

  const img = ctx.createImageData(S, S);
  const himg = hctx.createImageData(S, S);
  for (let i = 0; i < S * S; i++) {
    const n = fbm[i];
    const p = i * 4;
    const v = Math.round(78 + n * 48);
    img.data[p] = v;
    img.data[p + 1] = Math.round(v * 0.99);
    img.data[p + 2] = Math.round(v * 0.95);
    img.data[p + 3] = 255;
    himg.data[p] = himg.data[p + 1] = himg.data[p + 2] = Math.round(70 + n * 125);
    himg.data[p + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  hctx.putImageData(himg, 0, 0);

  const nc = heightToNormalCanvas(hc, 2.4);
  return {
    map: finalizeColor(c, 2, 2, maxAniso),
    normal: finalizeLinear(nc, 2, 2, maxAniso),
  };
}

// Fine herringbone / tweed fabric micro-weave normal map (for Andrey's coat, sofa, rug!)
function createFabricNormal(maxAniso: number): THREE.CanvasTexture {
  const S = 128;
  const [hc, hctx] = makeCanvas(S, S);
  const himg = hctx.createImageData(S, S);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const p = (y * S + x) * 4;
      const diag = ((x + ((y >> 2) % 2 === 0 ? y : -y)) & 7) < 4 ? 1 : 0;
      const thread = ((x ^ y) & 1) ? 28 : -28;
      const h = Math.min(255, Math.max(0, (diag ? 165 : 95) + thread));
      himg.data[p] = himg.data[p + 1] = himg.data[p + 2] = h;
      himg.data[p + 3] = 255;
    }
  }
  hctx.putImageData(himg, 0, 0);
  const nc = heightToNormalCanvas(hc, 1.9);
  return finalizeLinear(nc, 4, 4, maxAniso);
}

// =========================================================
// 11. SOFT UTILITY SPRITES (Contact Shadow AO, Additive Glow, Dust Mote)
// =========================================================
function createContactShadow(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  g.addColorStop(0, 'rgba(0,0,0,0.68)');
  g.addColorStop(0.55, 'rgba(0,0,0,0.34)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createGlowSprite(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.22, 'rgba(255,255,255,0.52)');
  g.addColorStop(0.58, 'rgba(255,255,255,0.12)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createDustSprite(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(32, 32);
  const g = ctx.createRadialGradient(16, 16, 1, 16, 16, 15);
  g.addColorStop(0, 'rgba(255,244,218,0.95)');
  g.addColorStop(0.5, 'rgba(255,238,200,0.32)');
  g.addColorStop(1, 'rgba(255,238,200,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 32, 32);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// =========================================================
// 12. RICHLY AGED PROPS (Rug, Vizit, Oilcloth, Blanket, Painting, etc.)
// =========================================================
function createSovietRug(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 320);
  const rand = mulberry32(444);
  ctx.fillStyle = '#5e1719';
  ctx.fillRect(0, 0, 512, 320);
  ctx.strokeStyle = '#c4a26a';
  ctx.lineWidth = 10;
  ctx.strokeRect(18, 18, 476, 284);
  ctx.strokeStyle = '#151e2c';
  ctx.lineWidth = 16;
  ctx.strokeRect(38, 38, 436, 244);
  ctx.strokeStyle = '#a8844c';
  ctx.lineWidth = 4;
  ctx.strokeRect(56, 56, 400, 208);

  for (const [rx, ry] of [[86, 86], [426, 86], [86, 234], [426, 234]] as const) {
    ctx.fillStyle = '#c4a26a';
    ctx.beginPath();
    ctx.arc(rx, ry, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#151e2c';
    ctx.beginPath();
    ctx.arc(rx, ry, 9, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#162030';
  ctx.beginPath();
  ctx.moveTo(256, 74);
  ctx.lineTo(384, 160);
  ctx.lineTo(256, 246);
  ctx.lineTo(128, 160);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#cca96e';
  ctx.lineWidth = 5;
  ctx.stroke();

  ctx.fillStyle = '#781e1e';
  ctx.beginPath();
  ctx.moveTo(256, 108);
  ctx.lineTo(328, 160);
  ctx.lineTo(256, 212);
  ctx.lineTo(184, 160);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#cbb382';
  ctx.beginPath();
  ctx.arc(256, 160, 18, 0, Math.PI * 2);
  ctx.fill();

  // Subtle wool fiber aging noise
  for (let i = 0; i < 2400; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(0,0,0,0.09)' : 'rgba(255,235,200,0.04)';
    ctx.fillRect(rand() * 512, rand() * 320, 2, 2);
  }
  return finalizeColor(c, 1, 1, maxAniso);
}

function createVizitPanel(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 192);
  ctx.fillStyle = '#1b1f25';
  ctx.fillRect(0, 0, 128, 192);
  ctx.strokeStyle = '#505862';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 120, 184);
  ctx.fillStyle = '#dce2e8';
  ctx.font = 'bold 18px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('VIZIT', 64, 30);
  ctx.fillStyle = '#0e0404';
  ctx.fillRect(22, 42, 84, 24);
  ctx.fillStyle = '#ff3b30';
  ctx.font = 'bold 16px monospace';
  ctx.fillText('47', 64, 60);
  ctx.fillStyle = '#5e666e';
  for (let r = 0; r < 4; r++) {
    for (let col = 0; col < 3; col++) {
      ctx.fillRect(24 + col * 28, 78 + r * 20, 20, 13);
    }
  }
  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.arc(64, 170, 9, 0, Math.PI * 2);
  ctx.fill();
  return finalizeColor(c, 1, 1, maxAniso);
}

function createOilcloth(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const rand = mulberry32(555);
  ctx.fillStyle = '#cfc5b4';
  ctx.fillRect(0, 0, 256, 256);
  const sz = 32;
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      if ((x + y) % 2 === 0) {
        ctx.fillStyle = '#7e2222';
        ctx.fillRect(x * sz, y * sz, sz, sz);
      } else if (x % 2 === 0) {
        ctx.fillStyle = 'rgba(126, 34, 34, 0.25)';
        ctx.fillRect(x * sz, y * sz, sz, sz);
      }
    }
  }
  for (let i = 0; i < 600; i++) {
    ctx.fillStyle = 'rgba(20,14,10,0.06)';
    ctx.fillRect(rand() * 256, rand() * 256, 3, 2);
  }
  return finalizeColor(c, 2, 2, maxAniso);
}

function createBlanket(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const rand = mulberry32(666);
  ctx.fillStyle = '#541e1e';
  ctx.fillRect(0, 0, 256, 256);
  const stripes = [
    { y: 20, h: 18, col: '#9e7840' },
    { y: 50, h: 10, col: '#1c2a3a' },
    { y: 92, h: 36, col: '#3a1414' },
    { y: 150, h: 14, col: '#aa8b54' },
    { y: 190, h: 12, col: '#1c2a3a' },
    { y: 222, h: 20, col: '#702d22' },
  ];
  for (const s of stripes) {
    ctx.fillStyle = s.col;
    ctx.fillRect(0, s.y, 256, s.h);
  }
  for (let i = 0; i < 1200; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(0,0,0,0.08)' : 'rgba(255,235,200,0.04)';
    ctx.fillRect(rand() * 256, rand() * 256, 2, 2);
  }
  return finalizeColor(c, 1, 1, maxAniso);
}

function createPainting(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 192);
  const rand = mulberry32(777);
  const sky = ctx.createLinearGradient(0, 0, 0, 110);
  sky.addColorStop(0, '#445464');
  sky.addColorStop(1, '#ba9c6e');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 256, 192);
  ctx.fillStyle = '#3c482a';
  ctx.fillRect(0, 112, 256, 80);
  ctx.fillStyle = '#6e471e';
  ctx.beginPath();
  ctx.ellipse(70, 118, 85, 32, 0, 0, Math.PI * 2);
  ctx.ellipse(195, 120, 95, 38, 0, 0, Math.PI * 2);
  ctx.fill();
  for (const bx of [36, 78, 122, 168, 212]) {
    ctx.fillStyle = '#cfc7ba';
    ctx.fillRect(bx, 48, 8, 92);
    ctx.fillStyle = '#22201d';
    ctx.fillRect(bx + 1, 68, 5, 3);
    ctx.fillRect(bx + 2, 92, 5, 4);
    ctx.fillRect(bx, 114, 6, 3);
    ctx.fillStyle = bx % 2 === 0 ? '#a87020' : '#924414';
    ctx.beginPath();
    ctx.arc(bx + 4, 52, 24, 0, Math.PI * 2);
    ctx.fill();
  }
  // Subtle oil-canvas texture overlay
  for (let i = 0; i < 800; i++) {
    ctx.fillStyle = 'rgba(20,16,10,0.06)';
    ctx.fillRect(rand() * 256, rand() * 192, 2, 2);
  }
  return finalizeColor(c, 1, 1, maxAniso);
}

function createWallClock(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#d9cfb8';
  ctx.beginPath();
  ctx.arc(128, 128, 124, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#382516';
  ctx.lineWidth = 10;
  ctx.stroke();
  ctx.fillStyle = '#181512';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    ctx.beginPath();
    ctx.arc(128 + Math.cos(a) * 96, 128 + Math.sin(a) * 96, i % 3 === 0 ? 7 : 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#141210';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(128, 128);
  ctx.lineTo(84, 96);
  ctx.stroke();
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(128, 128);
  ctx.lineTo(202, 128);
  ctx.stroke();
  ctx.fillStyle = '#821a22';
  ctx.beginPath();
  ctx.arc(128, 128, 8, 0, Math.PI * 2);
  ctx.fill();
  return finalizeColor(c, 1, 1, maxAniso);
}

function createTvStatic(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  const rand = mulberry32(888);
  for (let y = 0; y < 128; y += 2) {
    for (let x = 0; x < 128; x += 2) {
      const v = Math.floor(rand() * 255);
      ctx.fillStyle = `rgb(${Math.floor(v * 0.82)},${Math.floor(v * 0.9)},${v})`;
      ctx.fillRect(x, y, 2, 2);
    }
  }
  return finalizeColor(c, 1, 1, maxAniso);
}

function createBooksRow(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 128);
  ctx.fillStyle = '#1a120d';
  ctx.fillRect(0, 0, 256, 128);
  const colors = ['#661e1e', '#203349', '#30432d', '#735526', '#42283f', '#8c7e64', '#222428', '#56361c'];
  let x = 4;
  let i = 0;
  while (x < 248) {
    const w = 14 + (i * 7) % 14;
    const h = 88 + (i * 11) % 32;
    ctx.fillStyle = colors[i % colors.length];
    ctx.fillRect(x, 128 - h, w - 2, h);
    ctx.fillStyle = 'rgba(205,175,102,0.58)';
    ctx.fillRect(x + 2, 128 - h + 14, w - 6, 4);
    ctx.fillRect(x + 2, 128 - 18, w - 6, 3);
    x += w;
    i++;
  }
  return finalizeColor(c, 1, 1, maxAniso);
}

function createMailboxes(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 192);
  ctx.fillStyle = '#223a44';
  ctx.fillRect(0, 0, 256, 192);
  const cols = 4;
  const rows = 4;
  const cw = 256 / cols;
  const rh = 192 / rows;
  ctx.font = 'bold 14px sans-serif';
  ctx.textAlign = 'center';
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      ctx.strokeStyle = '#0e1a20';
      ctx.lineWidth = 3;
      ctx.strokeRect(col * cw + 3, r * rh + 3, cw - 6, rh - 6);
      ctx.fillStyle = '#090f12';
      ctx.fillRect(col * cw + 12, r * rh + 10, cw - 24, 5);
      ctx.fillStyle = '#bfc4c9';
      ctx.fillText(String(41 + r * 4 + col), col * cw + cw / 2, r * rh + 34);
    }
  }
  return finalizeColor(c, 1, 1, maxAniso);
}

function createBulletinBoard(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 192);
  ctx.fillStyle = '#36291c';
  ctx.fillRect(0, 0, 256, 192);
  const flyers = [
    { x: 14, y: 18, w: 68, h: 86, col: '#cfc8b4' },
    { x: 96, y: 14, w: 72, h: 64, col: '#d4ba68' },
    { x: 180, y: 24, w: 62, h: 92, col: '#bcc8d0' },
    { x: 34, y: 118, w: 94, h: 56, col: '#cfb4a8' },
    { x: 142, y: 98, w: 82, h: 72, col: '#cccac4' },
  ];
  for (const f of flyers) {
    ctx.fillStyle = f.col;
    ctx.fillRect(f.x, f.y, f.w, f.h);
    ctx.fillStyle = '#2d2d2d';
    for (let ly = f.y + 12; ly < f.y + f.h - 10; ly += 9) {
      ctx.fillRect(f.x + 8, ly, f.w - 16, 3);
    }
  }
  return finalizeColor(c, 1, 1, maxAniso);
}

function createMetroSign(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#3b1575';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#9333ea';
  ctx.beginPath();
  ctx.arc(128, 128, 118, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 10;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 150px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('М', 128, 134);
  return finalizeColor(c, 1, 1, maxAniso);
}

function createAptNumber(maxAniso: number, num = '47'): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 84);
  ctx.fillStyle = '#1c2f57';
  ctx.fillRect(0, 0, 128, 84);
  ctx.strokeStyle = '#cfd4da';
  ctx.lineWidth = 5;
  ctx.strokeRect(4, 4, 120, 76);
  ctx.fillStyle = '#e8edf2';
  ctx.font = 'bold 48px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(num, 64, 44);
  return finalizeColor(c, 1, 1, maxAniso);
}

export function createMoscowTextures(renderer: THREE.WebGLRenderer): MoscowTextureSet {
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const loader = new THREE.TextureLoader();

  const andreyFace = loader.load('/textures/andrey_face_clean.png');
  andreyFace.colorSpace = THREE.SRGBColorSpace;
  andreyFace.anisotropy = maxAniso;

  const andreyTweed = loader.load('/textures/andrey_tweed.jpg');
  andreyTweed.colorSpace = THREE.SRGBColorSpace;
  andreyTweed.wrapS = THREE.RepeatWrapping;
  andreyTweed.wrapT = THREE.RepeatWrapping;
  andreyTweed.repeat.set(2.2, 2.6);
  andreyTweed.anisotropy = maxAniso;

  const wp = createWallpaperSet(maxAniso);
  const pq = createParquetSet(maxAniso);
  const kt = createKitchenTileSet(maxAniso);
  const sw = createStairwellWallSet(maxAniso);
  const sf = createStairwellFloorSet(maxAniso);
  const wd = createWoodSet(maxAniso);
  const md = createMetalDoorSet(maxAniso);
  const ap = createAsphaltSet(maxAniso);
  const pf = createPanelFacadeSet(maxAniso);
  const ce = createCeilingSet(maxAniso);
  const bb = createBirchBarkSet(maxAniso);
  const co = createConcreteSet(maxAniso);

  const loadColorTex = (url: string, rx = 1, ry = 1) => {
    const t = loader.load(url);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = maxAniso;
    if (rx !== 1 || ry !== 1) {
      t.wrapS = THREE.RepeatWrapping;
      t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(rx, ry);
    }
    return t;
  };
  const loadLinearTex = (url: string, rx = 1, ry = 1) => {
    const t = loader.load(url);
    t.colorSpace = THREE.NoColorSpace;
    t.anisotropy = maxAniso;
    if (rx !== 1 || ry !== 1) {
      t.wrapS = THREE.RepeatWrapping;
      t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(rx, ry);
    }
    return t;
  };

  const set: MoscowTextureSet = {
    wallpaper: wp.map,
    wallpaperNormal: wp.normal,
    wallpaperRough: wp.rough,
    parquet: pq.map,
    parquetNormal: pq.normal,
    parquetRough: pq.rough,
    kitchenTile: kt.map,
    kitchenTileNormal: kt.normal,
    kitchenTileRough: kt.rough,
    stairwellWall: sw.map,
    stairwellWallNormal: sw.normal,
    stairwellWallRough: sw.rough,
    stairwellFloor: sf.map,
    stairwellFloorNormal: sf.normal,
    stairwellFloorRough: sf.rough,
    rug: createSovietRug(maxAniso),
    woodDark: wd.map,
    woodNormal: wd.normal,
    woodRough: wd.rough,
    metalDoor: md.map,
    metalNormal: md.normal,
    metalRough: md.rough,
    asphalt: ap.map,
    asphaltNormal: ap.normal,
    asphaltRough: ap.rough,
    panelFacade: pf.map,
    facadeNormal: pf.normal,
    ceiling: ce.map,
    ceilingNormal: ce.normal,
    birchBark: bb.map,
    birchBarkNormal: bb.normal,
    fabricNormal: createFabricNormal(maxAniso),
    concrete: co.map,
    concreteNormal: co.normal,
    contactShadow: createContactShadow(),
    glowSprite: createGlowSprite(),
    dustSprite: createDustSprite(),
    vizitPanel: createVizitPanel(maxAniso),
    oilcloth: createOilcloth(maxAniso),
    blanket: createBlanket(maxAniso),
    painting: createPainting(maxAniso),
    wallClock: createWallClock(maxAniso),
    tvStatic: createTvStatic(maxAniso),
    booksRow: createBooksRow(maxAniso),
    mailboxes: createMailboxes(maxAniso),
    bulletinBoard: createBulletinBoard(maxAniso),
    metroSign: createMetroSign(maxAniso),
    aptNumber: createAptNumber(maxAniso, '47'),
    aptNumber46: createAptNumber(maxAniso, '46'),
    aptNumber48: createAptNumber(maxAniso, '48'),
    andreyFace,
    andreyTweed,
    retroCarpet: loadColorTex('/textures/retro/carpet.jpg'),
    retroWallpaper: loadColorTex('/textures/retro/wallpaper.jpg', 3.2, 1.1),
    retroWallpaperNormal: loadLinearTex('/textures/retro/wallpaper_normal.jpg', 3.2, 1.1),
    retroFloor: loadColorTex('/textures/retro/floor.jpg', 3.4, 3.4),
    retroFloorRough: loadLinearTex('/textures/retro/floor_rough.jpg', 3.4, 3.4),
    retroWood: loadColorTex('/textures/retro/wood.jpg', 1, 1),
    retroSofaGreen: loadColorTex('/textures/retro/sofa_green.jpg', 1.5, 1.5),
    retroSofaOrange: loadColorTex('/textures/retro/sofa_orange.jpg', 1.5, 1.5),
    retroRunner: loadColorTex('/textures/retro/runner_rug.jpg', 1, 1),
    posterArmour: loadColorTex('/textures/retro/poster_armour.jpg'),
    posterDisco: loadColorTex('/textures/retro/poster_disco.jpg'),
    posterBike: loadColorTex('/textures/retro/poster_bike.jpg'),
    retroPictures: loadColorTex('/textures/retro/pictures.jpg'),
    tetrisScreen: loadColorTex('/textures/retro/tetris.jpg'),
    snackRollton: loadColorTex('/textures/snacks/rollton.png'),
    snackKirieshki: loadColorTex('/textures/snacks/kirieshki.png'),
    snackDoshirak: loadColorTex('/textures/snacks/doshirak.png'),
    snackNokia: loadColorTex('/textures/snacks/nokia3310.png'),
    snackPryanik: loadColorTex('/textures/snacks/pryanik.png'),
    snackSemechki: loadColorTex('/textures/snacks/semechki.png'),
    snackMayonez: loadColorTex('/textures/snacks/mayonez.png'),
    dispose() {
      const vals = Object.values(this);
      for (const v of vals) {
        if (v instanceof THREE.Texture) v.dispose();
      }
    },
  };

  return set;
}
