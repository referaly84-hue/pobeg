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
  ctx.fillStyle = '#bfb08c';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle vertical aged seams & stripes
  for (let x = 0; x < 512; x += 64) {
    ctx.fillStyle = x % 128 === 0 ? 'rgba(92, 76, 52, 0.08)' : 'rgba(255, 248, 224, 0.06)';
    ctx.fillRect(x, 0, 32, 512);
    ctx.fillStyle = 'rgba(65, 52, 36, 0.12)';
    ctx.fillRect(x, 0, 2, 512);
  }

  // Classic faded Soviet diamond/floral print
  for (let y = 32; y < 512; y += 64) {
    for (let x = 32; x < 512; x += 64) {
      const ox = (y / 64) % 2 === 0 ? 0 : 32;
      ctx.save();
      ctx.translate((x + ox) % 512, y);
      ctx.fillStyle = 'rgba(130, 92, 64, 0.24)';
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

  // Aged grime noise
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
  const shades = ['#6e4829', '#5a391e', '#7b5230', '#4d3018', '#684225'];
  for (let y = 0; y < 512; y += plankH) {
    const rowShift = ((y / plankH) % 2) * 32;
    for (let x = -32; x < 512; x += plankW) {
      const shade = shades[Math.abs(Math.floor(x * 7 + y * 13)) % shades.length];
      ctx.fillStyle = shade;
      ctx.fillRect(x + rowShift, y, plankW - 1, plankH - 1);
      // Subtle wood grain line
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
      ctx.fillStyle = (x + y) % 2 === 0 ? '#cfc5ad' : '#4f5d52';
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
  // Iconic Soviet Moscow stairwell: upper chalky plaster, lower teal-olive oil paint!
  ctx.fillStyle = '#c4bdab';
  ctx.fillRect(0, 0, 512, 236);
  ctx.fillStyle = '#3f6359';
  ctx.fillRect(0, 236, 512, 276);
  // Dark painted divider stripe
  ctx.fillStyle = '#253d37';
  ctx.fillRect(0, 230, 512, 12);

  // Scuffs and peeling patches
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
  // Classic small grey terrazzo mosaic speckles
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
  ctx.fillStyle = '#6d1c1d';
  ctx.fillRect(0, 0, 512, 320);
  // Ornate border frames
  ctx.strokeStyle = '#d4b47c';
  ctx.lineWidth = 10;
  ctx.strokeRect(18, 18, 476, 284);
  ctx.strokeStyle = '#1b2638';
  ctx.lineWidth = 16;
  ctx.strokeRect(38, 38, 436, 244);
  ctx.strokeStyle = '#c49b5a';
  ctx.lineWidth = 4;
  ctx.strokeRect(56, 56, 400, 208);

  // Center medallion diamond
  ctx.fillStyle = '#1c283d';
  ctx.beginPath();
  ctx.moveTo(256, 78);
  ctx.lineTo(380, 160);
  ctx.lineTo(256, 242);
  ctx.lineTo(132, 160);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#e0c082';
  ctx.lineWidth = 5;
  ctx.stroke();

  ctx.fillStyle = '#8d2424';
  ctx.beginPath();
  ctx.moveTo(256, 112);
  ctx.lineTo(324, 160);
  ctx.lineTo(256, 208);
  ctx.lineTo(188, 160);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#e5cf9b';
  ctx.beginPath();
  ctx.arc(256, 160, 16, 0, Math.PI * 2);
  ctx.fill();

  return finalizeTex(c, 1, 1, maxAniso);
}

function createWoodDark(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#472c18';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 3) {
    ctx.fillStyle = y % 9 === 0 ? 'rgba(22,12,5,0.28)' : 'rgba(118,76,44,0.14)';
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
  // Subtle damp sheen spots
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

      // Windows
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
  // Title
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 18px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('VIZIT', 64, 30);
  // Red digital readout
  ctx.fillStyle = '#110606';
  ctx.fillRect(22, 42, 84, 24);
  ctx.fillStyle = '#ff3b30';
  ctx.font = 'bold 16px monospace';
  ctx.fillText('---', 64, 60);
  // Keypad
  ctx.fillStyle = '#6c757d';
  for (let r = 0; r < 4; r++) {
    for (let col = 0; col < 3; col++) {
      ctx.fillRect(24 + col * 28, 78 + r * 20, 20, 13);
    }
  }
  // Glowing RFID reader circle
  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.arc(64, 170, 9, 0, Math.PI * 2);
  ctx.fill();
  return finalizeTex(c, 1, 1, maxAniso);
}

export function createMoscowTextures(renderer: THREE.WebGLRenderer): MoscowTextureSet {
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const loader = new THREE.TextureLoader();

  const andreyFace = loader.load('/textures/andrey_face_oval.png');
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
      this.andreyFace?.dispose();
      this.andreyTweed?.dispose();
    },
  };

  return set;
}
