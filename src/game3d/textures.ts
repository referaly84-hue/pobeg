import * as THREE from 'three';

export interface MoscowTextureSet {
  wallpaper: THREE.CanvasTexture;
  parquet: THREE.CanvasTexture;
  kitchenTile: THREE.CanvasTexture;
  stairwellWall: THREE.CanvasTexture;
  stairwellFloor: THREE.CanvasTexture;
  rug: THREE.CanvasTexture;
  woodDark: THREE.CanvasTexture;
  metalDoor: THREE.CanvasTexture;
  asphalt: THREE.CanvasTexture;
  panelFacade: THREE.CanvasTexture;
  ceiling: THREE.CanvasTexture;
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
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function finalizeTex(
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

function createWallpaper(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#c4b490';
  ctx.fillRect(0, 0, 512, 512);

  for (let x = 0; x < 512; x += 64) {
    ctx.fillStyle = x % 128 === 0 ? 'rgba(92, 76, 52, 0.08)' : 'rgba(255, 248, 224, 0.06)';
    ctx.fillRect(x, 0, 32, 512);
    ctx.fillStyle = 'rgba(65, 52, 36, 0.14)';
    ctx.fillRect(x, 0, 2, 512);
  }

  for (let y = 32; y < 512; y += 64) {
    for (let x = 32; x < 512; x += 64) {
      const ox = (y / 64) % 2 === 0 ? 0 : 32;
      ctx.save();
      ctx.translate((x + ox) % 512, y);
      ctx.fillStyle = 'rgba(130, 88, 58, 0.25)';
      ctx.beginPath();
      ctx.arc(0, 0, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(84, 96, 70, 0.22)';
      ctx.beginPath();
      ctx.ellipse(-9, 6, 6, 3, 0.5, 0, Math.PI * 2);
      ctx.ellipse(9, 6, 6, 3, -0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  for (let i = 0; i < 650; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(52,40,26,0.06)' : 'rgba(255,250,235,0.04)';
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 4, 4);
  }
  return finalizeTex(c, 3, 1.2, maxAniso);
}

function createParquet(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#5c3c22';
  ctx.fillRect(0, 0, 512, 512);

  const plankW = 64;
  const plankH = 16;
  const shades = ['#734b2b', '#5a391e', '#805532', '#4f321a', '#6b4426'];
  for (let y = 0; y < 512; y += plankH) {
    const rowShift = ((y / plankH) % 2) * 32;
    for (let x = -32; x < 512; x += plankW) {
      const shade = shades[Math.abs(Math.floor(x * 7 + y * 13)) % shades.length];
      ctx.fillStyle = shade;
      ctx.fillRect(x + rowShift, y, plankW - 1, plankH - 1);
      ctx.fillStyle = 'rgba(30,18,8,0.16)';
      ctx.fillRect(x + rowShift, y + 5, plankW - 1, 1);
      ctx.fillRect(x + rowShift, y + 11, plankW - 1, 1);
    }
  }
  return finalizeTex(c, 4, 4, maxAniso);
}

function createKitchenTile(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const sz = 64;
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? '#d2c8b0' : '#4d5d52';
      ctx.fillRect(x * sz, y * sz, sz, sz);
      ctx.strokeStyle = 'rgba(30,28,22,0.28)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x * sz, y * sz, sz, sz);
    }
  }
  for (let i = 0; i < 320; i++) {
    ctx.fillStyle = 'rgba(20,18,12,0.06)';
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
  }
  return finalizeTex(c, 4, 4, maxAniso);
}

function createStairwellWall(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#c4bdab';
  ctx.fillRect(0, 0, 512, 236);
  ctx.fillStyle = '#3f6359';
  ctx.fillRect(0, 236, 512, 276);
  ctx.fillStyle = '#253d37';
  ctx.fillRect(0, 230, 512, 12);

  for (let i = 0; i < 800; i++) {
    const y = Math.random() * 512;
    ctx.fillStyle = y > 236 ? 'rgba(24,38,34,0.1)' : 'rgba(90,82,66,0.09)';
    ctx.fillRect(Math.random() * 512, y, 6, 4);
  }
  const tex = finalizeTex(c, 2, 1, maxAniso);
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function createStairwellFloor(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#8b8880';
  ctx.fillRect(0, 0, 256, 256);
  const dots = ['#575652', '#a8a397', '#42403c', '#736f67'];
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = dots[i % dots.length];
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
  }
  ctx.strokeStyle = 'rgba(40,40,36,0.28)';
  ctx.lineWidth = 2;
  ctx.strokeRect(0, 0, 128, 128);
  ctx.strokeRect(128, 0, 128, 128);
  ctx.strokeRect(0, 128, 128, 128);
  ctx.strokeRect(128, 128, 128, 128);
  return finalizeTex(c, 5, 5, maxAniso);
}

function createSovietRug(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 320);
  ctx.fillStyle = '#731d1f';
  ctx.fillRect(0, 0, 512, 320);
  ctx.strokeStyle = '#d9b980';
  ctx.lineWidth = 10;
  ctx.strokeRect(18, 18, 476, 284);
  ctx.strokeStyle = '#1b2638';
  ctx.lineWidth = 16;
  ctx.strokeRect(38, 38, 436, 244);
  ctx.strokeStyle = '#c49b5a';
  ctx.lineWidth = 4;
  ctx.strokeRect(56, 56, 400, 208);

  // Ornamental corner rosettes
  for (const [rx, ry] of [[86, 86], [426, 86], [86, 234], [426, 234]] as const) {
    ctx.fillStyle = '#d9b980';
    ctx.beginPath();
    ctx.arc(rx, ry, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1b2638';
    ctx.beginPath();
    ctx.arc(rx, ry, 9, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#1c283d';
  ctx.beginPath();
  ctx.moveTo(256, 74);
  ctx.lineTo(384, 160);
  ctx.lineTo(256, 246);
  ctx.lineTo(128, 160);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#e0c082';
  ctx.lineWidth = 5;
  ctx.stroke();

  ctx.fillStyle = '#922626';
  ctx.beginPath();
  ctx.moveTo(256, 108);
  ctx.lineTo(328, 160);
  ctx.lineTo(256, 212);
  ctx.lineTo(184, 160);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#e5cf9b';
  ctx.beginPath();
  ctx.arc(256, 160, 18, 0, Math.PI * 2);
  ctx.fill();

  return finalizeTex(c, 1, 1, maxAniso);
}

function createWoodDark(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#4c2f1a';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 3) {
    ctx.fillStyle = y % 9 === 0 ? 'rgba(22,12,5,0.28)' : 'rgba(130,84,48,0.16)';
    ctx.fillRect(0, y, 256, 2);
  }
  return finalizeTex(c, 1, 1, maxAniso);
}

function createMetalDoor(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 512);
  ctx.fillStyle = '#33373c';
  ctx.fillRect(0, 0, 256, 512);
  ctx.strokeStyle = '#1e2024';
  ctx.lineWidth = 10;
  ctx.strokeRect(12, 12, 232, 488);
  ctx.strokeStyle = '#4b5158';
  ctx.lineWidth = 3;
  ctx.strokeRect(28, 34, 200, 195);
  ctx.strokeRect(28, 258, 200, 222);
  for (let i = 0; i < 400; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(Math.random() * 256, Math.random() * 512, 3, 2);
  }
  return finalizeTex(c, 1, 1, maxAniso);
}

function createAsphalt(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#252630';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2400; i++) {
    const shade = 26 + Math.floor(Math.random() * 34);
    ctx.fillStyle = `rgb(${shade},${shade},${shade + 6})`;
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 3, 3);
  }
  for (let i = 0; i < 8; i++) {
    const g = ctx.createRadialGradient(
      Math.random() * 512, Math.random() * 512, 8,
      Math.random() * 512, Math.random() * 512, 65
    );
    g.addColorStop(0, 'rgba(60,68,90,0.22)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 512);
  }
  return finalizeTex(c, 8, 8, maxAniso);
}

function createPanelFacade(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#474957';
  ctx.fillRect(0, 0, 512, 512);
  const cols = 4;
  const rows = 4;
  const cw = 512 / cols;
  const rh = 512 / rows;

  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      ctx.strokeStyle = 'rgba(20,22,28,0.6)';
      ctx.lineWidth = 4;
      ctx.strokeRect(col * cw, r * rh, cw, rh);

      const lit = (r * 7 + col * 5) % 3 === 0 || (r === 1 && col === 2);
      ctx.fillStyle = lit ? '#ffcb74' : '#1b1d2b';
      ctx.fillRect(col * cw + 26, r * rh + 24, cw - 52, rh - 52);
      ctx.strokeStyle = '#6c6f7f';
      ctx.lineWidth = 3;
      ctx.strokeRect(col * cw + 26, r * rh + 24, cw - 52, rh - 52);
      ctx.beginPath();
      ctx.moveTo(col * cw + cw / 2, r * rh + 24);
      ctx.lineTo(col * cw + cw / 2, r * rh + rh - 28);
      ctx.stroke();
    }
  }
  return finalizeTex(c, 3, 2, maxAniso);
}

function createCeiling(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#9c9689';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 400; i++) {
    ctx.fillStyle = 'rgba(55,50,42,0.06)';
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 4, 4);
  }
  return finalizeTex(c, 3, 3, maxAniso);
}

function createVizitPanel(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 192);
  ctx.fillStyle = '#1f2329';
  ctx.fillRect(0, 0, 128, 192);
  ctx.strokeStyle = '#5c6670';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 120, 184);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 18px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('VIZIT', 64, 30);
  ctx.fillStyle = '#110606';
  ctx.fillRect(22, 42, 84, 24);
  ctx.fillStyle = '#ff3b30';
  ctx.font = 'bold 16px monospace';
  ctx.fillText('47', 64, 60);
  ctx.fillStyle = '#6c757d';
  for (let r = 0; r < 4; r++) {
    for (let col = 0; col < 3; col++) {
      ctx.fillRect(24 + col * 28, 78 + r * 20, 20, 13);
    }
  }
  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.arc(64, 170, 9, 0, Math.PI * 2);
  ctx.fill();
  return finalizeTex(c, 1, 1, maxAniso);
}

function createOilcloth(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#e8dfd1';
  ctx.fillRect(0, 0, 256, 256);
  const sz = 32;
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      if ((x + y) % 2 === 0) {
        ctx.fillStyle = '#9e2b2b';
        ctx.fillRect(x * sz, y * sz, sz, sz);
      } else if (x % 2 === 0) {
        ctx.fillStyle = 'rgba(158, 43, 43, 0.28)';
        ctx.fillRect(x * sz, y * sz, sz, sz);
      }
    }
  }
  return finalizeTex(c, 2, 2, maxAniso);
}

function createBlanket(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#6b2727';
  ctx.fillRect(0, 0, 256, 256);
  const stripes = [
    { y: 20, h: 18, col: '#b88d4c' },
    { y: 50, h: 10, col: '#223347' },
    { y: 92, h: 36, col: '#4a1b1b' },
    { y: 150, h: 14, col: '#c7a467' },
    { y: 190, h: 12, col: '#223347' },
    { y: 222, h: 20, col: '#8c3b2e' },
  ];
  for (const s of stripes) {
    ctx.fillStyle = s.col;
    ctx.fillRect(0, s.y, 256, s.h);
  }
  for (let x = 0; x < 256; x += 24) {
    ctx.fillStyle = 'rgba(255,245,220,0.08)';
    ctx.fillRect(x, 0, 6, 256);
  }
  return finalizeTex(c, 1, 1, maxAniso);
}

function createPainting(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 192);
  // Warm golden Moscow autumn birch forest painting
  const sky = ctx.createLinearGradient(0, 0, 0, 110);
  sky.addColorStop(0, '#5a6e82');
  sky.addColorStop(1, '#d8b784');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 256, 192);
  ctx.fillStyle = '#4e5d38';
  ctx.fillRect(0, 112, 256, 80);
  // Autumn hills
  ctx.fillStyle = '#8b5c26';
  ctx.beginPath();
  ctx.ellipse(70, 118, 85, 32, 0, 0, Math.PI * 2);
  ctx.ellipse(195, 120, 95, 38, 0, 0, Math.PI * 2);
  ctx.fill();
  // Birch trees
  for (const bx of [36, 78, 122, 168, 212]) {
    ctx.fillStyle = '#e6dfd3';
    ctx.fillRect(bx, 48, 8, 92);
    ctx.fillStyle = '#2b2926';
    ctx.fillRect(bx + 1, 68, 5, 3);
    ctx.fillRect(bx + 2, 92, 5, 4);
    ctx.fillRect(bx, 114, 6, 3);
    ctx.fillStyle = bx % 2 === 0 ? '#cc8a29' : '#b85a1c';
    ctx.beginPath();
    ctx.arc(bx + 4, 52, 24, 0, Math.PI * 2);
    ctx.fill();
  }
  return finalizeTex(c, 1, 1, maxAniso);
}

function createWallClock(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#efe7d5';
  ctx.beginPath();
  ctx.arc(128, 128, 124, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#4a3320';
  ctx.lineWidth = 10;
  ctx.stroke();
  ctx.fillStyle = '#1f1c18';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    ctx.beginPath();
    ctx.arc(128 + Math.cos(a) * 96, 128 + Math.sin(a) * 96, i % 3 === 0 ? 7 : 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Hands (stopped near 22:15 eerie evening time!)
  ctx.strokeStyle = '#1a1816';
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
  ctx.fillStyle = '#9b2029';
  ctx.beginPath();
  ctx.arc(128, 128, 8, 0, Math.PI * 2);
  ctx.fill();
  return finalizeTex(c, 1, 1, maxAniso);
}

function createTvStatic(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  for (let y = 0; y < 128; y += 2) {
    for (let x = 0; x < 128; x += 2) {
      const v = Math.floor(Math.random() * 255);
      ctx.fillStyle = `rgb(${Math.floor(v * 0.85)},${Math.floor(v * 0.92)},${v})`;
      ctx.fillRect(x, y, 2, 2);
    }
  }
  return finalizeTex(c, 1, 1, maxAniso);
}

function createBooksRow(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 128);
  ctx.fillStyle = '#241912';
  ctx.fillRect(0, 0, 256, 128);
  const colors = ['#7c2626', '#28405c', '#3c5439', '#8c6932', '#52344f', '#a6967a', '#2b2e33', '#6b4423'];
  let x = 4;
  let i = 0;
  while (x < 248) {
    const w = 14 + (i * 7) % 14;
    const h = 88 + (i * 11) % 32;
    ctx.fillStyle = colors[i % colors.length];
    ctx.fillRect(x, 128 - h, w - 2, h);
    ctx.fillStyle = 'rgba(230,200,120,0.65)';
    ctx.fillRect(x + 2, 128 - h + 14, w - 6, 4);
    ctx.fillRect(x + 2, 128 - 18, w - 6, 3);
    x += w;
    i++;
  }
  return finalizeTex(c, 1, 1, maxAniso);
}

function createMailboxes(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 192);
  ctx.fillStyle = '#2b4754';
  ctx.fillRect(0, 0, 256, 192);
  const cols = 4;
  const rows = 4;
  const cw = 256 / cols;
  const rh = 192 / rows;
  ctx.font = 'bold 14px sans-serif';
  ctx.textAlign = 'center';
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      ctx.strokeStyle = '#14242b';
      ctx.lineWidth = 3;
      ctx.strokeRect(col * cw + 3, r * rh + 3, cw - 6, rh - 6);
      ctx.fillStyle = '#0d1417';
      ctx.fillRect(col * cw + 12, r * rh + 10, cw - 24, 5);
      ctx.fillStyle = '#d4d8dc';
      ctx.fillText(String(41 + r * 4 + col), col * cw + cw / 2, r * rh + 34);
    }
  }
  return finalizeTex(c, 1, 1, maxAniso);
}

function createBulletinBoard(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 192);
  ctx.fillStyle = '#473626';
  ctx.fillRect(0, 0, 256, 192);
  const flyers = [
    { x: 14, y: 18, w: 68, h: 86, col: '#e8e2ce' },
    { x: 96, y: 14, w: 72, h: 64, col: '#f5d97e' },
    { x: 180, y: 24, w: 62, h: 92, col: '#d8e4ec' },
    { x: 34, y: 118, w: 94, h: 56, col: '#edd0c4' },
    { x: 142, y: 98, w: 82, h: 72, col: '#e6e4de' },
  ];
  for (const f of flyers) {
    ctx.fillStyle = f.col;
    ctx.fillRect(f.x, f.y, f.w, f.h);
    ctx.fillStyle = '#333';
    for (let ly = f.y + 12; ly < f.y + f.h - 10; ly += 9) {
      ctx.fillRect(f.x + 8, ly, f.w - 16, 3);
    }
  }
  return finalizeTex(c, 1, 1, maxAniso);
}

function createMetroSign(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#4c1d95';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#a855f7';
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
  return finalizeTex(c, 1, 1, maxAniso);
}

function createAptNumber(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 84);
  ctx.fillStyle = '#253b6e';
  ctx.fillRect(0, 0, 128, 84);
  ctx.strokeStyle = '#e5e7eb';
  ctx.lineWidth = 5;
  ctx.strokeRect(4, 4, 120, 76);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 48px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('47', 64, 44);
  return finalizeTex(c, 1, 1, maxAniso);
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

  const set: MoscowTextureSet = {
    wallpaper: createWallpaper(maxAniso),
    parquet: createParquet(maxAniso),
    kitchenTile: createKitchenTile(maxAniso),
    stairwellWall: createStairwellWall(maxAniso),
    stairwellFloor: createStairwellFloor(maxAniso),
    rug: createSovietRug(maxAniso),
    woodDark: createWoodDark(maxAniso),
    metalDoor: createMetalDoor(maxAniso),
    asphalt: createAsphalt(maxAniso),
    panelFacade: createPanelFacade(maxAniso),
    ceiling: createCeiling(maxAniso),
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
    aptNumber: createAptNumber(maxAniso),
    andreyFace,
    andreyTweed,
    dispose() {
      this.wallpaper.dispose();
      this.parquet.dispose();
      this.kitchenTile.dispose();
      this.stairwellWall.dispose();
      this.stairwellFloor.dispose();
      this.rug.dispose();
      this.woodDark.dispose();
      this.metalDoor.dispose();
      this.asphalt.dispose();
      this.panelFacade.dispose();
      this.ceiling.dispose();
      this.vizitPanel.dispose();
      this.oilcloth.dispose();
      this.blanket.dispose();
      this.painting.dispose();
      this.wallClock.dispose();
      this.tvStatic.dispose();
      this.booksRow.dispose();
      this.mailboxes.dispose();
      this.bulletinBoard.dispose();
      this.metroSign.dispose();
      this.aptNumber.dispose();
      this.andreyFace?.dispose();
      this.andreyTweed?.dispose();
    },
  };

  return set;
}
