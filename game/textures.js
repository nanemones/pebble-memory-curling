// Procedural offscreen canvas texture generator (100% original, zero external assets).
// Generates under-ice rings/crest, Ailsa Craig speckled granite, numbered team stone caps,
// beveled timber planks, alpine flagstone, tartan cloth, fjord water & glow sprites.

import { SHEET_HALF_W, SHEET_MIN_Z, SHEET_LEN } from './iceField.js';
import { TEE_Z, BACK_LINE_Z, HOG_FAR_Z, DELIVERY_Z, HACK_Z, HOUSE_R12, HOUSE_R8, HOUSE_R4, BUTTON_R } from './physics.js';

const THREE = window.THREE;

function prng(seed) {
  let s = seed >>> 0;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}

/** Under-ice sheet markings texture (rings, lines, club crest, delicate stone-slide arcs). */
export function createSheetTexture(venue) {
  const W = 1024, H = 4096;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  const toX = (x) => ((x + SHEET_HALF_W) / (SHEET_HALF_W * 2)) * W;
  const toY = (z) => ((z - SHEET_MIN_Z) / SHEET_LEN) * H;
  const sx = W / (SHEET_HALF_W * 2), sy = H / SHEET_LEN;

  const bg = ctx.createLinearGradient(0, 0, W, 0);
  bg.addColorStop(0, '#c0d7e6'); bg.addColorStop(0.08, venue.iceBaseHex);
  bg.addColorStop(0.5, '#f5fbff'); bg.addColorStop(0.92, venue.iceBaseHex); bg.addColorStop(1, '#c0d7e6');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

  const rand = prng(4219);
  for (let i = 0; i < 380; i++) {
    const rx = rand() * W, ry = rand() * H, rad = 18 + rand() * 54;
    const g = ctx.createRadialGradient(rx, ry, 2, rx, ry, rad);
    const a = 0.016 + rand() * 0.024;
    g.addColorStop(0, rand() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(130,178,212,${a})`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(rx, ry, rad, 0, Math.PI * 2); ctx.fill();
  }

  // Delicate curved hairlines of previous bonspiel stone-slide tracks etched deep in the ice
  ctx.strokeStyle = 'rgba(135, 178, 208, 0.14)'; ctx.lineWidth = 2;
  for (let i = 0; i < 14; i++) {
    const x0 = W * (0.2 + rand() * 0.6);
    ctx.beginPath(); ctx.moveTo(x0, toY(16));
    ctx.quadraticCurveTo(x0 + (rand() - 0.5) * 140, toY(6), W * (0.35 + rand() * 0.3), toY(-1));
    ctx.stroke();
  }

  ctx.fillStyle = 'rgba(20, 48, 78, 0.09)';
  ctx.fillRect(0, 0, 14, H); ctx.fillRect(W - 14, 0, 14, H);

  const ring = (cx, cz, r, fill, stroke = null, lw = 4) => {
    ctx.save(); ctx.translate(toX(cx), toY(cz)); ctx.scale(sx, sy);
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw / sx; ctx.stroke(); }
    ctx.restore();
  };

  // Far Playing House
  ring(0, TEE_Z, HOUSE_R12, venue.ringOuter, 'rgba(15,35,60,0.45)', 6);
  ring(0, TEE_Z, HOUSE_R8, '#f3f9fd', 'rgba(30,55,85,0.22)', 4);
  ring(0, TEE_Z, HOUSE_R4, venue.ringInner, 'rgba(90,15,15,0.35)', 5);
  ring(0, TEE_Z, BUTTON_R, '#fafdff', '#1a2d44', 5);
  ring(0, TEE_Z, 0.032, '#1b2b3f');

  // Near Delivery House
  ring(0, 18.6, HOUSE_R12, venue.ringOuter);
  ring(0, 18.6, HOUSE_R8, '#f3f9fd');
  ring(0, 18.6, HOUSE_R4, venue.ringInner);
  ring(0, 18.6, BUTTON_R, '#fafdff', '#1a2d44', 4);

  // Under-ice vintage club crest
  ctx.save(); ctx.translate(toX(0), toY(9.2)); ctx.scale(1, sy / sx); ctx.globalAlpha = 0.16;
  ctx.strokeStyle = venue.ringOuter; ctx.lineWidth = 10; ctx.beginPath(); ctx.arc(0, 0, 175, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, 148, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = venue.ringInner; ctx.lineWidth = 12;
  ctx.beginPath(); ctx.moveTo(-88, -68); ctx.lineTo(88, 68); ctx.moveTo(88, -68); ctx.lineTo(-88, 68); ctx.stroke();
  ctx.fillStyle = venue.lineColor; ctx.font = '700 38px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText(venue.crestTitle, 0, 122); ctx.restore();

  const hLine = (z, col, w) => { ctx.fillStyle = col; ctx.fillRect(0, toY(z) - w * 0.5, W, w); };
  hLine(BACK_LINE_Z, venue.lineColor, 9);
  hLine(TEE_Z, venue.lineColor, 8);
  hLine(HOG_FAR_Z, venue.hogColor, 26);
  hLine(DELIVERY_Z, venue.hogColor, 22);
  hLine(18.6, venue.lineColor, 7);
  ctx.fillStyle = venue.lineColor;
  ctx.fillRect(toX(0) - 4, toY(BACK_LINE_Z - 1.2), 8, toY(HACK_Z) - toY(BACK_LINE_Z - 1.2));

  ctx.save(); ctx.globalAlpha = 0.28; ctx.fillStyle = venue.lineColor; ctx.font = '700 26px system-ui, sans-serif';
  ctx.textAlign = 'left'; ctx.fillText('HOG', 24, toY(HOG_FAR_Z) - 18); ctx.fillText('TEE', 24, toY(TEE_Z) - 12);
  ctx.textAlign = 'right'; ctx.fillText('HOG', W - 24, toY(HOG_FAR_Z) - 18); ctx.restore();

  ctx.fillStyle = '#1d232a';
  for (const hz of [BACK_LINE_Z - 1.35, HACK_Z]) {
    ctx.fillRect(toX(-0.22), toY(hz) - 16, 46, 32);
    ctx.fillRect(toX(0.08), toY(hz) - 16, 46, 32);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 8;
  return tex;
}

/** Rich Ailsa Craig blue-gray Scottish granite texture with crystalline mica flecks. */
export function createGraniteTexture() {
  const N = 256, canvas = document.createElement('canvas');
  canvas.width = N; canvas.height = N;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#47505c'; ctx.fillRect(0, 0, N, N);

  const r = prng(9187);
  const pal = ['#212730', '#333b46', '#5e6a78', '#7d8a99', '#a6b3c2', '#171c22', '#c8d4e0'];
  for (let i = 0; i < 6500; i++) {
    ctx.fillStyle = pal[Math.floor(r() * pal.length)];
    ctx.fillRect(r() * N, r() * N, 1 + r() * 2.6, 1 + r() * 2.4);
  }
  // Subtle polished crown bevel & equator sheen
  const g = ctx.createLinearGradient(0, 0, 0, N);
  g.addColorStop(0, 'rgba(235,245,255,0.22)');
  g.addColorStop(0.36, 'rgba(255,255,255,0.04)');
  g.addColorStop(0.52, 'rgba(220,235,248,0.34)');
  g.addColorStop(0.68, 'rgba(12,16,22,0.22)');
  g.addColorStop(1, 'rgba(8,10,14,0.38)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, N, N);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/** Crisp numbered team stone bezel texture ('1'..'8') for authentic overhead identification. */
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

  // Subtle brass/ivory concentric trim ring
  ctx.strokeStyle = isRed ? 'rgba(255,230,220,0.45)' : 'rgba(70,45,5,0.42)';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(64, 64, 52, 0, Math.PI * 2); ctx.stroke();

  // Crisp stone number stamp at top-front of collar
  ctx.fillStyle = isRed ? '#fff6eb' : '#2a1a05';
  ctx.font = '900 26px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(num), 64, 24);
  ctx.fillText(String(num), 64, 104);

  return new THREE.CanvasTexture(canvas);
}

/** Warm timber woodgrain with beveled plank seams. */
export function createWoodTexture(baseHex = '#7d4d26', darkHex = '#4b2a12') {
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = baseHex; ctx.fillRect(0, 0, 256, 128);
  const r = prng(1337);
  for (let i = 0; i < 72; i++) {
    ctx.strokeStyle = i % 3 === 0 ? darkHex : 'rgba(255,224,178,0.13)';
    ctx.globalAlpha = 0.25 + r() * 0.35; ctx.lineWidth = 1 + r() * 2.8;
    const y = r() * 128;
    ctx.beginPath(); ctx.moveTo(0, y);
    ctx.bezierCurveTo(85, y + (r() - 0.5) * 7, 170, y + (r() - 0.5) * 7, 256, y); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(18, 9, 3, 0.42)'; ctx.lineWidth = 2.5;
  for (const y of [32, 64, 96]) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(256, y); ctx.stroke(); }
  ctx.strokeStyle = 'rgba(255, 226, 180, 0.14)'; ctx.lineWidth = 1;
  for (const y of [34, 66, 98]) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(256, y); ctx.stroke(); }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/** Sunlit alpine granite-flagstone terrace texture for Alpine Glass Pavilion. */
export function createFlagstoneTexture() {
  const N = 256, canvas = document.createElement('canvas');
  canvas.width = N; canvas.height = N;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#9aa8b4'; ctx.fillRect(0, 0, N, N);
  const r = prng(7741);
  const tones = ['#c8d3dc', '#bac6d0', '#d4dde4', '#aebbc7', '#dde5eb'];
  const rows = 4, cols = 4, rw = N / cols, rh = N / rows;
  for (let y = 0; y < rows; y++) {
    const off = (y % 2) * (rw * 0.5);
    for (let x = -1; x <= cols; x++) {
      ctx.fillStyle = tones[Math.floor(r() * tones.length)];
      ctx.fillRect(x * rw + off + 3, y * rh + 3, rw - 6, rh - 6);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/** Deep midnight-blue rippled Nordic fjord water texture with lantern shimmer. */
export function createFjordWaterTexture() {
  const N = 256, canvas = document.createElement('canvas');
  canvas.width = N; canvas.height = N;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#0c2238'; ctx.fillRect(0, 0, N, N);
  const r = prng(3109);
  for (let i = 0; i < 160; i++) {
    const y = r() * N, x = r() * N, len = 18 + r() * 44;
    ctx.strokeStyle = i % 7 === 0 ? 'rgba(255,190,105,0.22)' : 'rgba(105,175,230,0.20)';
    ctx.lineWidth = 1.5 + r() * 1.5;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + len * 0.5, y + 3, x + len, y); ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createTartanTexture(primaryHex = '#8c1d18', accentHex = '#1c4d3a') {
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

/** Diegetic Skip's Chalk Call billboard texture rendered directly on the ice beside the Skip's broom. */
export function createChalkCallTexture(text) {
  const W = 512, H = 96;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(16, 26, 40, 0.72)';
  ctx.beginPath(); ctx.roundRect(12, 14, W - 24, H - 28, 18); ctx.fill();
  ctx.strokeStyle = 'rgba(244, 198, 92, 0.92)'; ctx.lineWidth = 4; ctx.stroke();
  ctx.fillStyle = '#fff3cf';
  ctx.font = '900 32px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, W * 0.5, H * 0.5 + 1);
  return new THREE.CanvasTexture(canvas);
}
