// Procedural offscreen canvas texture generator (100% original, zero external assets).
// Produces crisp curling sheet markings, speckled granite, woodgrain, tartan banners & glow sprites.

import { SHEET_HALF_W, SHEET_MIN_Z, SHEET_LEN } from './iceField.js';
import {
  TEE_Z,
  BACK_LINE_Z,
  HOG_FAR_Z,
  DELIVERY_Z,
  HACK_Z,
  HOUSE_R12,
  HOUSE_R8,
  HOUSE_R4,
  BUTTON_R,
} from './physics.js';

const THREE = window.THREE;

/** Build crisp under-ice sheet markings texture (rings, lines, club crest, frost tone). */
export function createSheetTexture(venue) {
  const W = 1024;
  const H = 4096;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  const toX = (x) => ((x + SHEET_HALF_W) / (SHEET_HALF_W * 2)) * W;
  const toY = (z) => ((z - SHEET_MIN_Z) / SHEET_LEN) * H;
  const scaleX = W / (SHEET_HALF_W * 2);
  const scaleY = H / SHEET_LEN;

  // Base bright curling ice with subtle cool center luminance & edge depth
  const bgGrad = ctx.createLinearGradient(0, 0, W, 0);
  bgGrad.addColorStop(0, '#c8dce9');
  bgGrad.addColorStop(0.08, venue.iceBaseHex);
  bgGrad.addColorStop(0.5, '#f6fbff');
  bgGrad.addColorStop(0.92, venue.iceBaseHex);
  bgGrad.addColorStop(1, '#c8dce9');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // Subtle frozen under-ice pebble mottling
  let seed = 4219;
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 420; i++) {
    const rx = rand() * W;
    const ry = rand() * H;
    const rad = 18 + rand() * 58;
    const g = ctx.createRadialGradient(rx, ry, 2, rx, ry, rad);
    const alpha = 0.018 + rand() * 0.025;
    g.addColorStop(0, rand() > 0.5 ? `rgba(255,255,255,${alpha})` : `rgba(140,185,215,${alpha})`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(rx, ry, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle lane divider frost bands inside the sheet edges
  ctx.fillStyle = 'rgba(20, 48, 78, 0.08)';
  ctx.fillRect(0, 0, 14, H);
  ctx.fillRect(W - 14, 0, 14, H);

  // Helper to draw an elliptical circle matching world meters on non-square canvas
  const drawWorldCircle = (cx, cz, radiusM, fill, stroke = null, lineW = 4) => {
    ctx.save();
    ctx.translate(toX(cx), toY(cz));
    ctx.scale(scaleX, scaleY);
    ctx.beginPath();
    ctx.arc(0, 0, radiusM, 0, Math.PI * 2);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lineW / scaleX;
      ctx.stroke();
    }
    ctx.restore();
  };

  // --- Far Playing House (centered at z = 0) ---
  drawWorldCircle(0, TEE_Z, HOUSE_R12, venue.ringOuter, 'rgba(15,35,60,0.45)', 6);
  drawWorldCircle(0, TEE_Z, HOUSE_R8, '#f4f9fd', 'rgba(30,55,85,0.22)', 4);
  drawWorldCircle(0, TEE_Z, HOUSE_R4, venue.ringInner, 'rgba(90,15,15,0.35)', 5);
  drawWorldCircle(0, TEE_Z, BUTTON_R, '#fafdff', '#1a2d44', 5);
  // Crisp center pin dot
  drawWorldCircle(0, TEE_Z, 0.032, '#1b2b3f');

  // --- Near Delivery House (centered at z = 18.8 for full-sheet authenticity) ---
  const nearTee = 18.6;
  drawWorldCircle(0, nearTee, HOUSE_R12, venue.ringOuter);
  drawWorldCircle(0, nearTee, HOUSE_R8, '#f4f9fd');
  drawWorldCircle(0, nearTee, HOUSE_R4, venue.ringInner);
  drawWorldCircle(0, nearTee, BUTTON_R, '#fafdff', '#1a2d44', 4);

  // Subtle translucent under-ice club emblem between hog lines (z = 9.4)
  ctx.save();
  ctx.translate(toX(0), toY(9.2));
  ctx.scale(1, scaleY / scaleX);
  ctx.globalAlpha = 0.16;
  ctx.strokeStyle = venue.ringOuter;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(0, 0, 175, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, 148, 0, Math.PI * 2);
  ctx.stroke();
  // Crossed curling brooms silhouette inside emblem
  ctx.strokeStyle = venue.ringInner;
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.moveTo(-90, -70);
  ctx.lineTo(90, 70);
  ctx.moveTo(90, -70);
  ctx.lineTo(-90, 70);
  ctx.stroke();
  ctx.fillStyle = venue.lineColor;
  ctx.font = '700 38px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(venue.crestTitle, 0, 122);
  ctx.restore();

  // --- Official Sheet Lines ---
  const drawHLine = (z, color, pxWidth) => {
    const y = toY(z);
    ctx.fillStyle = color;
    ctx.fillRect(0, y - pxWidth * 0.5, W, pxWidth);
  };

  // Back line (north edge of 12-ft ring)
  drawHLine(BACK_LINE_Z, venue.lineColor, 9);
  // Tee line (through button)
  drawHLine(TEE_Z, venue.lineColor, 8);
  // Far Hog Line (bold red/crimson bar!)
  drawHLine(HOG_FAR_Z, venue.hogColor, 26);
  // Near Hog Line (delivery release)
  drawHLine(DELIVERY_Z, venue.hogColor, 22);
  // Near Tee Line
  drawHLine(nearTee, venue.lineColor, 7);

  // Center Line running hack-to-backboard
  ctx.fillStyle = venue.lineColor;
  ctx.fillRect(toX(0) - 4, toY(BACK_LINE_Z - 1.2), 8, toY(HACK_Z) - toY(BACK_LINE_Z - 1.2));

  // Subtle Free Guard Zone side ticks (authentic club touch)
  ctx.save();
  ctx.globalAlpha = 0.28;
  ctx.fillStyle = venue.lineColor;
  ctx.font = '700 26px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('HOG', 24, toY(HOG_FAR_Z) - 18);
  ctx.textAlign = 'right';
  ctx.fillText('HOG', W - 24, toY(HOG_FAR_Z) - 18);
  ctx.textAlign = 'left';
  ctx.fillText('TEE', 24, toY(TEE_Z) - 12);
  ctx.restore();

  // Hack footpads at north & south ends
  ctx.fillStyle = '#1d232a';
  const drawHack = (hz) => {
    ctx.fillRect(toX(-0.22), toY(hz) - 16, 46, 32);
    ctx.fillRect(toX(0.08), toY(hz) - 16, 46, 32);
  };
  drawHack(BACK_LINE_Z - 1.35);
  drawHack(HACK_Z);

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

/** Speckled Scottish granite texture for curling stones. */
export function createGraniteTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#4e545c';
  ctx.fillRect(0, 0, size, size);

  let s = 9187;
  const r = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const palette = ['#2c3036', '#69707a', '#8c949e', '#3a3f46', '#a4adb8', '#22262b'];
  for (let i = 0; i < 4200; i++) {
    ctx.fillStyle = palette[Math.floor(r() * palette.length)];
    const x = r() * size;
    const y = r() * size;
    const w = 1 + r() * 3.2;
    const h = 1 + r() * 2.6;
    ctx.fillRect(x, y, w, h);
  }

  // Polished horizontal granite sheen gradient
  const band = ctx.createLinearGradient(0, 0, 0, size);
  band.addColorStop(0, 'rgba(255,255,255,0.16)');
  band.addColorStop(0.42, 'rgba(255,255,255,0.03)');
  band.addColorStop(0.54, 'rgba(225,235,245,0.28)');
  band.addColorStop(0.66, 'rgba(15,18,22,0.20)');
  band.addColorStop(1, 'rgba(10,12,16,0.34)');
  ctx.fillStyle = band;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/** Warm timber woodgrain texture for rink sideboards, benches & beams. */
export function createWoodTexture(baseHex = '#7d4d26', darkHex = '#4b2a12') {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 128);

  let s = 1337;
  const r = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let i = 0; i < 65; i++) {
    ctx.strokeStyle = i % 3 === 0 ? darkHex : 'rgba(255,220,170,0.12)';
    ctx.globalAlpha = 0.25 + r() * 0.35;
    ctx.lineWidth = 1 + r() * 3;
    const y = r() * 128;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(85, y + (r() - 0.5) * 8, 170, y + (r() - 0.5) * 8, 256, y);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // Plank seam lines
  ctx.strokeStyle = 'rgba(20, 10, 4, 0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 42); ctx.lineTo(256, 42);
  ctx.moveTo(0, 86); ctx.lineTo(256, 86);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/** Club tartan fabric texture for Highland banners & rink pennants. */
export function createTartanTexture(primaryHex = '#8c1d18', accentHex = '#1c4d3a') {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = primaryHex;
  ctx.fillRect(0, 0, 128, 128);

  ctx.fillStyle = accentHex;
  ctx.globalAlpha = 0.65;
  ctx.fillRect(0, 20, 128, 24);
  ctx.fillRect(0, 84, 128, 24);
  ctx.fillRect(20, 0, 24, 128);
  ctx.fillRect(84, 0, 24, 128);

  ctx.fillStyle = '#e6c26e';
  ctx.globalAlpha = 0.85;
  ctx.fillRect(0, 62, 128, 4);
  ctx.fillRect(62, 0, 4, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/** Soft radial glow sprite for lamp halos, frost dust & brush sparkle particles. */
export function createGlowTexture(inner = 'rgba(255,255,255,1)', outer = 'rgba(180,235,255,0)') {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, inner);
  g.addColorStop(0.45, 'rgba(220,248,255,0.48)');
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}
