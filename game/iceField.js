// Persistent Pebble Memory & Melt-Water Ice Field (Two-Way Living Ice).
// Sweeping polishes a persistent Mirror Fast Lane in the center AND leaves subtle frosted
// Seam Ridges along its edges — grazing a seam hooks subsequent stones around guards!

export const SHEET_HALF_W = 2.375;
export const SHEET_MIN_Z = -3.65;
export const SHEET_MAX_Z = 21.35;
export const SHEET_LEN = SHEET_MAX_Z - SHEET_MIN_Z; // 25.0 m

const GRID_W = 64;
const GRID_H = 256;

export class IceField {
  constructor() {
    this.width = GRID_W;
    this.height = GRID_H;
    const n = GRID_W * GRID_H;
    this.polish = new Float32Array(n); // Persistent Mirror Fast Lane (0..1)
    this.wet = new Float32Array(n);    // Transient luminous broom melt-water (0..1)
    this.pebble = new Float32Array(n); // Per-End crystalline pebble seed (0..1)
    this.texData = new Uint8Array(n * 4);
    this.dirty = true;
    this.totalSweptArea = 0;
    this.repebble(1);
  }

  repebble(seed = 1) {
    let s = (seed * 2654435761) >>> 0;
    const next = () => {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      return s / 4294967296;
    };
    this.polish.fill(0);
    this.wet.fill(0);
    for (let i = 0; i < this.pebble.length; i++) {
      const nx = ((i % GRID_W) / (GRID_W - 1)) * 2 - 1;
      this.pebble[i] = Math.min(1, Math.max(0, 0.54 + (next() - 0.5) * 0.36 + 0.07 * nx * nx));
    }
    this.totalSweptArea = 0;
    this.syncTexture();
  }

  worldToGrid(x, z) {
    return {
      u: Math.max(0, Math.min(1, (x + SHEET_HALF_W) / (SHEET_HALF_W * 2))),
      v: Math.max(0, Math.min(1, (z - SHEET_MIN_Z) / SHEET_LEN)),
    };
  }

  sample(x, z) {
    const { u, v } = this.worldToGrid(x, z);
    const fx = u * (GRID_W - 1), fy = v * (GRID_H - 1);
    const x0 = Math.floor(fx), y0 = Math.floor(fy);
    const x1 = Math.min(GRID_W - 1, x0 + 1), y1 = Math.min(GRID_H - 1, y0 + 1);
    const tx = fx - x0, ty = fy - y0;
    const i00 = y0 * GRID_W + x0, i10 = y0 * GRID_W + x1;
    const i01 = y1 * GRID_W + x0, i11 = y1 * GRID_W + x1;
    const bl = (a) => (a[i00] * (1 - tx) + a[i10] * tx) * (1 - ty) + (a[i01] * (1 - tx) + a[i11] * tx) * ty;

    const polish = bl(this.polish);
    const wet = bl(this.wet);
    const pebble = bl(this.pebble);
    const glide = Math.min(1, polish * 0.74 + wet * 0.65);
    return { polish, wet, pebble, glide };
  }

  /**
   * Sample center + left/right running-band contact points (±0.095m perpendicular to travel)
   * to compute authentic Frost Seam Edge-Hook differential!
   * Positive seamDiff => right edge has MORE drag (fresh frost) than left edge => hooks right (+right).
   */
  sampleWithSeam(x, z, rightX, rightZ) {
    const center = this.sample(x, z);
    const span = 0.11;
    const left = this.sample(x - rightX * span, z - rightZ * span);
    const right = this.sample(x + rightX * span, z + rightZ * span);
    // Higher glide on left than right -> right side drags more -> stone hooks toward right!
    const seamBias = (left.polish - right.polish);
    return { ...center, seamBias };
  }

  sweepAt(x, z, intensity = 1, radiusM = 0.34, persistentGain = 0.24, wetGain = 0.85) {
    if (intensity <= 0.01) return;
    const { u, v } = this.worldToGrid(x, z);
    const cx = u * (GRID_W - 1), cy = v * (GRID_H - 1);
    const rx = (radiusM / (SHEET_HALF_W * 2)) * (GRID_W - 1);
    const ry = (radiusM / SHEET_LEN) * (GRID_H - 1);
    const minX = Math.max(0, Math.floor(cx - rx - 1)), maxX = Math.min(GRID_W - 1, Math.ceil(cx + rx + 1));
    const minY = Math.max(0, Math.floor(cy - ry - 1)), maxY = Math.min(GRID_H - 1, Math.ceil(cy + ry + 1));

    let added = 0;
    for (let gy = minY; gy <= maxY; gy++) {
      const dy = (gy - cy) / Math.max(0.5, ry);
      for (let gx = minX; gx <= maxX; gx++) {
        const dx = (gx - cx) / Math.max(0.5, rx);
        const d2 = dx * dx + dy * dy;
        if (d2 >= 1) continue;
        const falloff = (1 - d2) * (1 - d2);
        const idx = gy * GRID_W + gx;
        const prev = this.polish[idx];
        const next = Math.min(1, prev + falloff * persistentGain * intensity);
        this.polish[idx] = next;
        this.wet[idx] = Math.min(1, this.wet[idx] + falloff * wetGain * intensity);
        added += next - prev;
      }
    }
    this.totalSweptArea += added;
    this.dirty = true;
  }

  stampTrack(points, intensity = 0.85, radiusM = 0.34, wetTailRatio = 0) {
    if (!points || points.length < 2) return;
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i], b = points[i + 1];
      const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.08));
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const prog = (i + t) / (points.length - 1);
        const wetW = wetTailRatio > 0 && prog >= 1 - wetTailRatio
          ? ((prog - (1 - wetTailRatio)) / wetTailRatio) * 1.15 : 0;
        this.sweepAt(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t, intensity, radiusM, 0.38, wetW * 0.95);
      }
    }
    this.syncTexture();
  }

  step(dt) {
    let anyWet = false;
    const decay = Math.exp(-dt * 1.15);
    for (let i = 0; i < this.wet.length; i++) {
      if (this.wet[i] > 0.004) {
        this.wet[i] *= decay;
        if (this.wet[i] <= 0.004) this.wet[i] = 0;
        anyWet = true;
      }
    }
    if (anyWet || this.dirty) this.syncTexture();
  }

  syncTexture() {
    const data = this.texData;
    for (let i = 0; i < this.polish.length; i++) {
      const o = i * 4;
      data[o] = Math.min(255, Math.round(this.polish[i] * 255));
      data[o + 1] = Math.min(255, Math.round(this.wet[i] * 255));
      data[o + 2] = Math.min(255, Math.round(this.pebble[i] * 255));
      data[o + 3] = 255;
    }
    this.dirty = false;
  }

  getRadarSamples(cols = 14, rows = 56) {
    const out = new Float32Array(cols * rows);
    for (let r = 0; r < rows; r++) {
      const gy = Math.min(GRID_H - 1, Math.floor(((r + 0.5) / rows) * GRID_H));
      for (let c = 0; c < cols; c++) {
        const gx = Math.min(GRID_W - 1, Math.floor(((c + 0.5) / cols) * GRID_W));
        const idx = gy * GRID_W + gx;
        out[r * cols + c] = Math.min(1, this.polish[idx] * 0.85 + this.wet[idx] * 0.65);
      }
    }
    return { cols, rows, values: out };
  }
}
