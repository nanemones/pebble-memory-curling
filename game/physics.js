// Granite Stone & Two-Way Pebble-Memory Curl Physics Engine.
// Supports Mirror Fast-Lane glide, Frost Seam Edge-Hook differential curl,
// Hog-to-Hog Split Stopwatch calibration, elastic collisions, and trajectory simulation.

import { SHEET_HALF_W } from './iceField.js';

export const STONE_R = 0.145;
export const TEE_Z = 0.0;
export const BACK_LINE_Z = -1.83;
export const HOG_FAR_Z = 6.40;
export const DELIVERY_Z = 16.2;
export const HACK_Z = 19.6;

export const HOUSE_R12 = 1.83;
export const HOUSE_R8 = 1.22;
export const HOUSE_R4 = 0.61;
export const BUTTON_R = 0.16;

const BASE_DECEL = 0.172;
const MAX_GLIDE_REDUCE = 0.36;
const BASE_CURL = 0.058;
const MAX_CURL_REDUCE = 0.62;
const SEAM_HOOK_GAIN = 0.072; // Lateral hook acceleration when grazing a Frost Seam edge!
const RESTITUTION = 0.89;
const STOP_SPEED = 0.018;

export function normToSpeed(norm) {
  const n = Math.max(0, Math.min(1, norm));
  if (n <= 0.55) return 1.72 + (n / 0.55) * (2.52 - 1.72);
  const t = (n - 0.55) / 0.45;
  return 2.52 + t * t * (4.15 - 2.52);
}

export function speedToNorm(speed) {
  if (speed <= 2.52) return Math.max(0, Math.min(0.55, ((speed - 1.72) / (2.52 - 1.72)) * 0.55));
  const t = Math.sqrt(Math.max(0, (speed - 2.52) / (4.15 - 2.52)));
  return Math.max(0.55, Math.min(1, 0.55 + t * 0.45));
}

export function weightLabelForNorm(norm) {
  if (norm < 0.34) return 'GUARD';
  if (norm < 0.52) return 'DRAW';
  if (norm < 0.68) return 'BACK';
  if (norm < 0.86) return 'HACK';
  return 'PEEL';
}

/** Realistic competitive curling Hog-to-Hog split estimate (e.g., 14.4s = Button Draw, 9.2s = Peel). */
export function hogToHogSeconds(speed) {
  const sp = Math.max(1.5, Math.min(4.5, speed));
  return +(34.2 / sp).toFixed(1);
}

export function createStone(id, team, x, z, vx = 0, vz = 0, turn = 1, stoneNum = null) {
  return {
    id,
    team,
    stoneNum: stoneNum ?? (((id - 1) % 8) + 1),
    x, z, vx, vz,
    turn,
    spinRate: turn * 1.45,
    angle: (id * 0.72) % (Math.PI * 2),
    inPlay: true,
    active: false,
    crossedHog: z < HOG_FAR_Z - STONE_R,
    removedReason: null,
    trail: [],
    memoryBoost: 0,
    seamHook: 0,
    hogTimer: 0,
    hogSplitSec: null,
  };
}

export function distToButton(s) { return Math.hypot(s.x, s.z - TEE_Z); }
export function isInHouse(s) { return s.inPlay && distToButton(s) <= HOUSE_R12 + STONE_R; }
export function isInFreeGuardZone(s) {
  return s.inPlay && s.z <= HOG_FAR_Z - STONE_R && s.z >= TEE_Z && distToButton(s) > HOUSE_R12 + STONE_R;
}

export function computeDeliveryVelocity(aimX, speed) {
  const dz = TEE_Z - DELIVERY_Z;
  const len = Math.hypot(aimX, dz);
  return { vx: (aimX / len) * speed, vz: (dz / len) * speed };
}

export function stepPhysics(stones, iceField, dt, sweepState = null) {
  const events = [];
  const substeps = 4;
  const h = dt / substeps;

  for (let sub = 0; sub < substeps; sub++) {
    if (sweepState && sweepState.intensity > 0.02 && sweepState.stone && sweepState.stone.inPlay) {
      const st = sweepState.stone;
      const spd = Math.hypot(st.vx, st.vz);
      if (spd > 0.08 && st.z > BACK_LINE_Z + 0.15) {
        iceField.sweepAt(st.x + (st.vx / spd) * 0.44, st.z + (st.vz / spd) * 0.44, sweepState.intensity * h * 6.5, 0.35, 0.19, 0.85);
      }
    }

    for (const s of stones) {
      if (!s.inPlay) continue;
      const speed = Math.hypot(s.vx, s.vz);
      if (speed < STOP_SPEED) {
        s.vx = 0; s.vz = 0; s.spinRate *= Math.max(0, 1 - h * 8); s.memoryBoost = 0; s.seamHook = 0;
        continue;
      }

      const dirX = s.vx / speed, dirZ = s.vz / speed;
      const rightX = -dirZ, rightZ = dirX;
      const sample = iceField.sampleWithSeam(s.x, s.z, rightX, rightZ);
      const glide = sample.glide;
      s.memoryBoost = sample.polish * 0.75 + sample.wet * 0.45;
      s.seamHook = sample.seamBias;

      const decel = BASE_DECEL * (0.96 + sample.pebble * 0.08) * (1 + 0.24 / (speed + 0.42)) * (1 - glide * MAX_GLIDE_REDUCE);
      const curlSpeedFactor = Math.min(2.15, 1.38 / (speed + 0.36));
      const spinStrength = Math.max(-1, Math.min(1, s.spinRate / 1.25));
      // Combine natural pebble curl + asymmetrical Frost Seam Edge-Hook!
      const curlAcc = BASE_CURL * spinStrength * curlSpeedFactor * (1 - glide * MAX_CURL_REDUCE)
                    + sample.seamBias * SEAM_HOOK_GAIN * Math.min(1.6, 1.2 / (speed + 0.45));

      const newSpeed = Math.max(0, speed - decel * h);
      const scale = newSpeed / speed;
      s.vx = s.vx * scale + rightX * curlAcc * h;
      s.vz = s.vz * scale + rightZ * curlAcc * h;
      s.x += s.vx * h;
      s.z += s.vz * h;
      s.angle -= s.spinRate * h;
      s.spinRate *= Math.max(0.15, 1 - h * 0.055);

      if (s.active && !s.crossedHog) s.hogTimer += h;
      if (!s.crossedHog && s.z < HOG_FAR_Z - STONE_R) {
        s.crossedHog = true;
        if (s.active && s.hogSplitSec === null) {
          // Scale compressed sheet hog-to-hog (9.8m) to authentic WCF 21.95m split clock
          s.hogSplitSec = +(s.hogTimer * 2.24).toFixed(1);
        }
      }

      if (Math.abs(s.x) > SHEET_HALF_W - STONE_R * 0.35) {
        s.inPlay = false; s.vx = 0; s.vz = 0; s.removedReason = 'sideboard';
        events.push({ type: 'out', reason: 'sideboard', stone: s, x: s.x, z: s.z });
      } else if (s.z < BACK_LINE_Z - STONE_R) {
        s.inPlay = false; s.vx = 0; s.vz = 0; s.removedReason = 'backline';
        events.push({ type: 'out', reason: 'backline', stone: s, x: s.x, z: s.z });
      }
    }

    const minDist = STONE_R * 2;
    for (let i = 0; i < stones.length; i++) {
      const a = stones[i];
      if (!a.inPlay) continue;
      for (let j = i + 1; j < stones.length; j++) {
        const b = stones[j];
        if (!b.inPlay) continue;
        const dx = b.x - a.x, dz = b.z - a.z;
        const d2 = dx * dx + dz * dz;
        if (d2 >= minDist * minDist || d2 < 1e-8) continue;

        const d = Math.sqrt(d2), nx = dx / d, nz = dz / d;
        const overlap = (minDist - d) * 0.505;
        a.x -= nx * overlap; a.z -= nz * overlap;
        b.x += nx * overlap; b.z += nz * overlap;

        const rvx = b.vx - a.vx, rvz = b.vz - a.vz;
        const vn = rvx * nx + rvz * nz;
        if (vn > 0) continue;

        const imp = -((1 + RESTITUTION) * vn) * 0.5;
        a.vx -= imp * nx; a.vz -= imp * nz;
        b.vx += imp * nx; b.vz += imp * nz;

        const tv = rvx * (-nz) + rvz * nx;
        a.spinRate += tv * 0.11;
        b.spinRate -= tv * 0.21;

        if (Math.abs(vn) > 0.08) {
          events.push({ type: 'hit', a, b, x: (a.x + b.x) * 0.5, z: (a.z + b.z) * 0.5, speed: Math.abs(vn) });
        }
      }
    }
  }

  for (const s of stones) {
    if (!s.inPlay) continue;
    const speed = Math.hypot(s.vx, s.vz);
    if (speed > 0.05) {
      const last = s.trail[s.trail.length - 1];
      if (!last || Math.hypot(s.x - last.x, s.z - last.z) > 0.09) {
        s.trail.push({ x: s.x, z: s.z, speed });
        if (s.trail.length > 72) s.trail.shift();
      }
    }
  }
  return events;
}

export function anyStoneMoving(stones) {
  return stones.some((s) => s.inPlay && Math.hypot(s.vx, s.vz) >= STOP_SPEED);
}

export function simulatePath(aimX, speed, turn, iceField, existingStones = [], sweepStrength = 0) {
  const { vx, vz } = computeDeliveryVelocity(aimX, speed);
  const g = createStone(-1, 'red', 0, DELIVERY_Z, vx, vz, turn);
  const pts = [{ x: g.x, z: g.z, polish: 0, seam: 0, speed }];
  const dt = 0.04;
  let hitStone = null, hitPoint = null, totalPolish = 0, maxSeam = 0;

  for (let step = 0; step < 340; step++) {
    const sp = Math.hypot(g.vx, g.vz);
    if (sp < STOP_SPEED) break;
    const dirX = g.vx / sp, dirZ = g.vz / sp;
    const rightX = -dirZ, rightZ = dirX;
    const sample = iceField.sampleWithSeam(g.x, g.z, rightX, rightZ);
    const glide = Math.min(1, sample.glide + sweepStrength * 0.45);
    totalPolish += sample.polish;
    maxSeam = Math.max(maxSeam, Math.abs(sample.seamBias));

    const decel = BASE_DECEL * (0.96 + sample.pebble * 0.08) * (1 + 0.24 / (sp + 0.42)) * (1 - glide * MAX_GLIDE_REDUCE);
    const curlAcc = BASE_CURL * Math.max(-1, Math.min(1, g.spinRate / 1.25)) * Math.min(2.15, 1.38 / (sp + 0.36)) * (1 - glide * MAX_CURL_REDUCE)
                  + sample.seamBias * SEAM_HOOK_GAIN * Math.min(1.6, 1.2 / (sp + 0.45));

    const newSp = Math.max(0, sp - decel * dt);
    const scale = newSp / sp;
    g.vx = g.vx * scale + rightX * curlAcc * dt;
    g.vz = g.vz * scale + rightZ * curlAcc * dt;
    g.x += g.vx * dt; g.z += g.vz * dt;
    g.spinRate *= Math.max(0.15, 1 - dt * 0.055);

    if (step % 2 === 0) pts.push({ x: g.x, z: g.z, polish: sample.polish, seam: Math.abs(sample.seamBias), speed: newSp });

    for (const o of existingStones) {
      if (!o.inPlay) continue;
      if (Math.hypot(o.x - g.x, o.z - g.z) <= STONE_R * 2.02) {
        hitStone = o; hitPoint = { x: g.x, z: g.z, speed: newSp };
        pts.push({ x: g.x, z: g.z, polish: sample.polish, seam: Math.abs(sample.seamBias), speed: newSp });
        break;
      }
    }
    if (hitStone || Math.abs(g.x) > SHEET_HALF_W - STONE_R * 0.35 || g.z < BACK_LINE_Z - STONE_R) break;
  }

  return {
    points: pts, endX: g.x, endZ: g.z, hitStone, hitPoint,
    crossedHog: g.z < HOG_FAR_Z - STONE_R,
    outOfPlay: Math.abs(g.x) > SHEET_HALF_W - STONE_R * 0.35 || g.z < BACK_LINE_Z - STONE_R,
    avgPolish: pts.length ? totalPolish / Math.max(1, pts.length * 2) : 0,
    maxSeam,
  };
}
