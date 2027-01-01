// Procedural offscreen canvas textures (100% original, zero external assets):
// Under-ice sheet markings, Ailsa Craig granite, numbered team caps, staggered oak floorboards
// with peg nails, championship arena rubber matting ('SHEET B'), flagstone, fjord water & chalk calls.

import { SHEET_HALF_W, SHEET_MIN_Z, SHEET_LEN } from './iceField.js';
import { TEE_Z, BACK_LINE_Z, HOG_FAR_Z, DELIVERY_Z, HACK_Z, HOUSE_R12, HOUSE_R8, HOUSE_R4, BUTTON_R } from './physics.js';

const THREE = window.THREE;

function prng(seed) {
  let s = seed >>> 0;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}

export function createSheetTexture(venue) {
  const W = 1024, H = 4096, canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  const toX = (x) => ((x + SHEET_HALF_W) / (SHEET_HALF_W * 2)) * W;
  const toY = (z) => ((z - SHEET_MIN_Z) / SHEET_LEN) * H;
  const sx = W / (SHEET_HALF_W * 2), sy = H / SHEET_LEN;

  const bg = ctx.createLinearGradient(0, 0, W, 0);
  bg.addColorStop(0, '#c7dce9'); bg.addColorStop(0.08, venue.iceBaseHex);
  bg.addColorStop(0.5, '#f6fbff'); bg.addColorStop(0.92, venue.iceBaseHex); bg.addColorStop(1, '#c7dce9');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

  const rand = prng(4219);
  for (let i = 0; i < 360; i++) {
    const rx = rand() * W, ry = rand() * H, rad = 18 + rand() * 54;
    const g = ctx.createRadialGradient(rx, ry, 2, rx, ry, rad);
    const a = 0.016 + rand() * 0.022;
    g.addColorStop(0, rand() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(135,180,210,${a})`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(rx, ry, rad, 0, Math.PI * 2); ctx.fill();
  }

  // Delicate hair-thin curved stone-slide arcs frozen deep in the ice
  ctx.strokeStyle = 'rgba(130, 172, 200, 0.13)'; ctx.lineWidth = 2;
  for (let i = 0; i < 16; i++) {
    const x0 = W * (0.18 + rand() * 0.64);
    ctx.beginPath(); ctx.moveTo(x0, toY(16));
    ctx.quadraticCurveTo(x0 + (rand() - 0.5) * 140, toY(6), W * (0.34 + rand() * 0.32), toY(-1));
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(20, 48, 78, 0.09)'; ctx.fillRect(0, 0, 14, H); ctx.fillRect(W - 14, 0, 14, H);

  const ring = (cx, cz, r, fill, stroke = null, lw = 4) => {
    ctx.save(); ctx.translate(toX(cx), toY(cz)); ctx.scale(sx, sy);
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw / sx; ctx.stroke(); }
    ctx.restore();
  };

  ring(0, TEE_Z, HOUSE_R12, venue.ringOuter, 'rgba(15,35,60,0.42)', 6);
  ring(0, TEE_Z, HOUSE_R8, '#f4f9fd', 'rgba(30,55,85,0.20)', 4);
  ring(0, TEE_Z, HOUSE_R4, venue.ringInner, 'rgba(90,15,15,0.32)', 5);
  ring(0, TEE_Z, BUTTON_R, '#fafdff', '#1a2d44', 5);
  ring(0, TEE_Z, 0.032, '#1b2b3f');

  ring(0, 18.6, HOUSE_R12, venue.ringOuter); ring(0, 18.6, HOUSE_R8, '#f4f9fd');
  ring(0, 18.6, HOUSE_R4, venue.ringInner); ring(0, 18.6, BUTTON_R, '#fafdff', '#1a2d44', 4);

  // Subtle under-ice heritage club crest
  ctx.save(); ctx.translate(toX(0), toY(9.2)); ctx.scale(1, sy / sx); ctx.globalAlpha = 0.15;
  ctx.strokeStyle = venue.ringOuter; ctx.lineWidth = 10; ctx.beginPath(); ctx.arc(0, 0, 175, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, 148, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = venue.ringInner; ctx.lineWidth = 12;
  ctx.beginPath(); ctx.moveTo(-88, -68); ctx.lineTo(88, 68); ctx.moveTo(88, -68); ctx.lineTo(-88, 68); ctx.stroke();
  ctx.fillStyle = venue.lineColor; ctx.font = '700 38px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText(venue.crestTitle, 0, 122); ctx.restore();

  const hLine = (z, col, w) => { ctx.fillStyle = col; ctx.fillRect(0, toY(z) - w * 0.5, W, w); };
  hLine(BACK_LINE_Z, venue.lineColor, 9); hLine(TEE_Z, venue.lineColor, 8);
  hLine(HOG_FAR_Z, venue.hogColor, 26); hLine(DELIVERY_Z, venue.hogColor, 22); hLine(18.6, venue.lineColor, 7);
  ctx.fillStyle = venue.lineColor;
  ctx.fillRect(toX(0) - 4, toY(BACK_LINE_Z - 1.2), 8, toY(HACK_Z) - toY(BACK_LINE_Z - 1.2));

  ctx.save(); ctx.globalAlpha = 0.28; ctx.fillStyle = venue.lineColor; ctx.font = '700 26px system-ui, sans-serif';
  ctx.textAlign = 'left'; ctx.fillText('HOG', 24, toY(HOG_FAR_Z) - 18); ctx.fillText('TEE', 24, toY(TEE_Z) - 12);
  ctx.textAlign = 'right'; ctx.fillText('HOG', W - 24, toY(HOG_FAR_Z) - 18); ctx.restore();

  ctx.fillStyle = '#1d232a';
  for (const hz of [BACK_LINE_Z - 1.35, HACK_Z]) {
    ctx.fillRect(toX(-0.22), toY(hz) - 16, 46, 32); ctx.fillRect(toX(0.08), toY(hz) - 16, 46, 32);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 8;
  return tex;
}

export function createGraniteTexture() {
  const N = 256, canvas = document.createElement('canvas');
  canvas.width = N; canvas.height = N;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#47505c'; ctx.fillRect(0, 0, N, N);
  const r = prng(9187);
  const pal = ['#212730', '#333b46', '#5e6a78', '#7d8a99', '#a6b3c2', '#171c22', '#c8d4e0'];
  for (let i = 0; i < 6200; i++) {
    ctx.fillStyle = pal[Math.floor(r() * pal.length)];
    ctx.fillRect(r() * N, r() * N, 1 + r() * 2.5, 1 + r() * 2.3);
  }
  const g = ctx.createLinearGradient(0, 0, 0, N);
  g.addColorStop(0, 'rgba(235,245,255,0.22)'); g.addColorStop(0.52, 'rgba(220,235,248,0.34)');
  g.addColorStop(1, 'rgba(8,10,14,0.38)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, N, N);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createStoneCapTexture(team, num) {
  const N = 128, canvas = document.createElement('canvas');
  canvas.width = N; canvas.height = N;
  const ctx = canvas.getContext('2d');
  const isRed = team === 'red';
  const g = ctx.createRadialGradient(54, 48, 8, 64, 64, 62);
  g.addColorStop(0, isRed ? '#ff524a' : '#ffe073');
  g.addColorStop(0.65, isRed ? '#c81e1e' : '#dca016');
  g.addColorStop(1, isRed ? '#7f1010' : '#8f6308');
  ctx.fillStyle = g; ctx.fillRect(0, 0, N, N);
  ctx.strokeStyle = isRed ? 'rgba(255,230,220,0.48)' : 'rgba(70,45,5,0.44)'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(64, 64, 52, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = isRed ? '#fff6eb' : '#2a1a05'; ctx.font = '900 28px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(num), 64, 24); ctx.fillText(String(num), 64, 104);
  return new THREE.CanvasTexture(canvas);
}

/** Crisp staggered oak floorboards with individual plank tone variation, butt joints & peg nails! */
export function createOakFloorTexture(tones = ['#5c3b21', '#694426', '#4f321b', '#744c2c', '#56371e']) {
  const W = 512, H = 512, canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  const r = prng(2024);
  const cols = 8, pw = W / cols;
  for (let c = 0; c < cols; c++) {
    let y = -Math.floor(r() * 140);
    while (y < H) {
      const len = 140 + Math.floor(r() * 120);
      ctx.fillStyle = tones[Math.floor(r() * tones.length)];
      ctx.fillRect(c * pw, y, pw, len);
      // Subtle longitudinal wood grain
      for (let g = 0; g < 8; g++) {
        ctx.strokeStyle = g % 2 ? 'rgba(28,14,5,0.16)' : 'rgba(255,220,165,0.08)';
        ctx.lineWidth = 1.2;
        const gx = c * pw + 4 + r() * (pw - 8);
        ctx.beginPath(); ctx.moveTo(gx, y); ctx.lineTo(gx + (r() - 0.5) * 4, y + len); ctx.stroke();
      }
      // Plank seam & twin oak peg nails near butt joint
      ctx.strokeStyle = 'rgba(20, 10, 4, 0.55)'; ctx.lineWidth = 2;
      ctx.strokeRect(c * pw + 0.5, y + 0.5, pw - 1, len - 1);
      ctx.fillStyle = '#231308';
      ctx.beginPath(); ctx.arc(c * pw + 12, y + 10, 2.2, 0, Math.PI * 2); ctx.arc(c * pw + pw - 12, y + 10, 2.2, 0, Math.PI * 2); ctx.fill();
      y += len;
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

/** Championship arena rubber grip matting with subtle speckle & crisp 'SHEET B' walkway markers. */
export function createArenaMatTexture() {
  const N = 256, canvas = document.createElement('canvas');
  canvas.width = N; canvas.height = N;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#232c3b'; ctx.fillRect(0, 0, N, N);
  const r = prng(8821);
  for (let i = 0; i < 2400; i++) {
    ctx.fillStyle = i % 5 === 0 ? 'rgba(180,200,225,0.14)' : 'rgba(10,14,22,0.28)';
    ctx.fillRect(r() * N, r() * N, 2, 2);
  }
  ctx.strokeStyle = 'rgba(217, 174, 82, 0.25)'; ctx.lineWidth = 3;
  ctx.strokeRect(8, 8, N - 16, N - 16);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createWoodTexture(baseHex = '#7d4d26', darkHex = '#4b2a12') {
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = baseHex; ctx.fillRect(0, 0, 256, 128);
  const r = prng(1337);
  for (let i = 0; i < 64; i++) {
    ctx.strokeStyle = i % 3 === 0 ? darkHex : 'rgba(255,224,178,0.12)';
    ctx.globalAlpha = 0.25 + r() * 0.35; ctx.lineWidth = 1 + r() * 2.5;
    const y = r() * 128;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.bezierCurveTo(85, y + (r() - 0.5) * 7, 170, y + (r() - 0.5) * 7, 256, y); ctx.stroke();
  }
  ctx.globalAlpha = 1; ctx.strokeStyle = 'rgba(18, 9, 3, 0.42)'; ctx.lineWidth = 2;
  for (const y of [42, 86]) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(256, y); ctx.stroke(); }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createFlagstoneTexture() {
  const N = 256, canvas = document.createElement('canvas');
  canvas.width = N; canvas.height = N;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#9aa8b4'; ctx.fillRect(0, 0, N, N);
  const r = prng(7741), tones = ['#c8d3dc', '#bac6d0', '#d4dde4', '#aebbc7', '#dde5eb'];
  for (let y = 0; y < 4; y++) {
    const off = (y % 2) * 32;
    for (let x = -1; x <= 4; x++) {
      ctx.fillStyle = tones[Math.floor(r() * tones.length)];
      ctx.fillRect(x * 64 + off + 3, y * 64 + 3, 58, 58);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createFjordWaterTexture() {
  const N = 256, canvas = document.createElement('canvas');
  canvas.width = N; canvas.height = N;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#091d32'; ctx.fillRect(0, 0, N, N);
  const r = prng(3109);
  for (let i = 0; i < 180; i++) {
    const y = r() * N, x = r() * N, len = 18 + r() * 44;
    ctx.strokeStyle = i % 6 === 0 ? 'rgba(255,195,112,0.28)' : 'rgba(115,185,235,0.22)';
    ctx.lineWidth = 1.4 + r() * 1.4;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + len * 0.5, y + 3, x + len, y); ctx.stroke();
  }
  // Tiny crisp starlight glints on dark arctic water
  ctx.fillStyle = 'rgba(235, 248, 255, 0.55)';
  for (let i = 0; i < 28; i++) ctx.fillRect(r() * N, r() * N, 2, 2);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createTartanTexture(primaryHex = '#8c1d24', accentHex = '#1c4d3a') {
  const canvas = document.createElement('canvas');
  canvas.width = 128; canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = primaryHex; ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = accentHex; ctx.globalAlpha = 0.65;
  ctx.fillRect(0, 20, 128, 24); ctx.fillRect(0, 84, 128, 24);
  ctx.fillRect(20, 0, 24, 128); ctx.fillRect(84, 0, 24, 128);
  ctx.fillStyle = '#e6c26e'; ctx.globalAlpha = 0.85;
  ctx.fillRect(0, 62, 128, 4); ctx.fillRect(62, 0, 4, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createGlowTexture(inner = 'rgba(255,255,255,1)', outer = 'rgba(180,235,255,0)') {
  const canvas = document.createElement('canvas');
  canvas.width = 64; canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, inner); g.addColorStop(0.45, 'rgba(220,248,255,0.48)'); g.addColorStop(1, outer);
  ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}

/** Diegetic Skip's Chalk Call plaque or Arena Sheet Marker texture. */
export function createLabelTexture(text, bg = 'rgba(14, 22, 34, 0.82)', border = 'rgba(244, 198, 92, 0.94)') {
  const W = 512, H = 96, canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = bg;
  ctx.beginPath(); ctx.roundRect(12, 14, W - 24, H - 28, 18); ctx.fill();
  ctx.strokeStyle = border; ctx.lineWidth = 4; ctx.stroke();
  ctx.fillStyle = '#fff5d6'; ctx.font = '900 32px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, W * 0.5, H * 0.5 + 1);
  return new THREE.CanvasTexture(canvas);
}
