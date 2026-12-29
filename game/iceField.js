// Persistent Pebble Memory & Melt-Water Ice Field.
// Tracks fresh crystalline pebble roughness, persistent swept polish (for the full End),
// and transient melt-water shimmer right ahead of active brooms.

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
    const count = GRID_W * GRID_H;
    // Persistent mirror-smooth polish from sweeping during the current End (0..1)
    this.polish = new Float32Array(count);
    // Transient luminous melt-water sheen right behind active brooms (0..1)
    this.wet = new Float32Array(count);
    // Fine-grained crystalline pebble variation seeded per End (0.85..1.15)
    this.pebble = new Float32Array(count);
    // Packed RGBA8 texture buffer: R=polish, G=wet, B=pebble, A=255
    this.texData = new Uint8Array(count * 4);
    this.dirty = true;
    this.totalSweptArea = 0;
    this.repebble(1);
  }

  /** Re-pebble the entire sheet between Ends using a deterministic PRNG seed. */
  repebble(seed = 1) {
    let s = (seed * 2654435761) >>> 0;
    const next = () => {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      return s / 4294967296;
    };
    this.polish.fill(0);
    this.wet.fill(0);
    for (let i = 0; i < this.pebble.length; i++) {
      // Subtle organic pebble clusters + slight center-line wear bias
      const gx = i % GRID_W;
      const nx = (gx / (GRID_W - 1)) * 2 - 1;
      const edgeFrost = 0.06 * nx * nx;
      this.pebble[i] = Math.min(1, Math.max(0, 0.55 + (next() - 0.5) * 0.36 + edgeFrost));
    }
    this.totalSweptArea = 0;
    this.syncTexture();
  }

  worldToGrid(x, z) {
    const u = (x + SHEET_HALF_W) / (SHEET_HALF_W * 2);
    const v = (z - SHEET_MIN_Z) / SHEET_LEN;
    return {
      u: Math.max(0, Math.min(1, u)),
      v: Math.max(0, Math.min(1, v)),
    };
  }

  /** Bilinear sample of persistent polish, active wet melt-water, and local pebble. */
  sample(x, z) {
    const { u, v } = this.worldToGrid(x, z);
    const fx = u * (GRID_W - 1);
    const fy = v * (GRID_H - 1);
    const x0 = Math.floor(fx);
    const y0 = Math.floor(fy);
    const x1 = Math.min(GRID_W - 1, x0 + 1);
    const y1 = Math.min(GRID_H - 1, y0 + 1);
    const tx = fx - x0;
    const ty = fy - y0;

    const i00 = y0 * GRID_W + x0;
    const i10 = y0 * GRID_W + x1;
    const i01 = y1 * GRID_W + x0;
    const i11 = y1 * GRID_W + x1;

    const bilerp = (arr) => {
      const a = arr[i00] * (1 - tx) + arr[i10] * tx;
      const b = arr[i01] * (1 - tx) + arr[i11] * tx;
      return a * (1 - ty) + b * ty;
    };

    const polish = bilerp(this.polish);
    const wet = bilerp(this.wet);
    const pebble = bilerp(this.pebble);
    // Effective memory factor combines persistent polished track + live broom melt-water
    const glide = Math.min(1, polish * 0.72 + wet * 0.65);
    return { polish, wet, pebble, glide };
  }

  /**
   * Sweep at world position (x, z), polishing a persistent mirror lane into the pebbled ice
   * and raising luminous wet melt-water sheen right ahead of the sliding stone.
   */
  sweepAt(x, z, intensity = 1, radiusM = 0.34, persistentGain = 0.24, wetGain = 0.85) {
    if (intensity <= 0.01) return;
    const { u, v } = this.worldToGrid(x, z);
    const cx = u * (GRID_W - 1);
    const cy = v * (GRID_H - 1);
    const rx = (radiusM / (SHEET_HALF_W * 2)) * (GRID_W - 1);
    const ry = (radiusM / SHEET_LEN) * (GRID_H - 1);

    const minX = Math.max(0, Math.floor(cx - rx - 1));
    const maxX = Math.min(GRID_W - 1, Math.ceil(cx + rx + 1));
    const minY = Math.max(0, Math.floor(cy - ry - 1));
    const maxY = Math.min(GRID_H - 1, Math.ceil(cy + ry + 1));

    let added = 0;
    for (let gy = minY; gy <= maxY; gy++) {
      const dy = (gy - cy) / Math.max(0.5, ry);
      for (let gx = minX; gx <= maxX; gx++) {
        const dx = (gx - cx) / Math.max(0.5, rx);
        const d2 = dx * dx + dy * dy;
        if (d2 >= 1) continue;
        const falloff = (1 - d2) * (1 - d2);
        const idx = gy * GRID_W + gx;
        const prevP = this.polish[idx];
        const nextP = Math.min(1, prevP + falloff * persistentGain * intensity);
        this.polish[idx] = nextP;
        this.wet[idx] = Math.min(1, this.wet[idx] + falloff * wetGain * intensity);
        added += nextP - prevP;
      }
    }
    this.totalSweptArea += added;
    this.dirty = true;
  }

  /** Stamp an entire smooth swept lane along a polyline (used for staged scenarios & replays). */
  stampTrack(points, intensity = 0.85, radiusM = 0.34, wetTailRatio = 0) {
    if (!points || points.length < 2) return;
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i];
      const b = points[i + 1];
      const dist = Math.hypot(b.x - a.x, b.z - a.z);
      const steps = Math.max(1, Math.ceil(dist / 0.08));
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const prog = (i + t) / (points.length - 1);
        const x = a.x + (b.x - a.x) * t;
        const z = a.z + (b.z - a.z) * t;
        const wetWeight = wetTailRatio > 0 && prog >= 1 - wetTailRatio
          ? ((prog - (1 - wetTailRatio)) / wetTailRatio) * 1.15
          : 0.0;
        this.sweepAt(x, z, intensity, radiusM, 0.38, wetWeight * 0.95);
      }
    }
    this.syncTexture();
  }

  /** Decay active transient melt-water shimmer while preserving persistent Pebble Memory polish. */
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
    if (anyWet || this.dirty) {
      this.syncTexture();
    }
  }

  /** Pack polish/wet/pebble channels into RGBA8 buffer for Three.js DataTexture upload. */
  syncTexture() {
    const data = this.texData;
    const len = this.polish.length;
    for (let i = 0; i < len; i++) {
      const o = i * 4;
      data[o] = Math.min(255, Math.round(this.polish[i] * 255));
      data[o + 1] = Math.min(255, Math.round(this.wet[i] * 255));
      data[o + 2] = Math.min(255, Math.round(this.pebble[i] * 255));
      data[o + 3] = 255;
    }
    this.dirty = false;
  }

  /** Export polished lane grid snapshot for the 2D Full-Sheet Strip Radar. */
  getRadarSamples(cols = 14, rows = 56) {
    const out = new Float32Array(cols * rows);
    for (let r = 0; r < rows; r++) {
      const v = (r + 0.5) / rows;
      const gy = Math.min(GRID_H - 1, Math.floor(v * GRID_H));
      for (let c = 0; c < cols; c++) {
        const u = (c + 0.5) / cols;
        const gx = Math.min(GRID_W - 1, Math.floor(u * GRID_W));
        const idx = gy * GRID_W + gx;
        out[r * cols + c] = Math.min(1, this.polish[idx] * 0.85 + this.wet[idx] * 0.65);
      }
    }
    return { cols, rows, values: out };
  }
}
