// Granite Stone & Pebble-Memory Curl Physics Engine.
// Uses authentic curling sheet geometry centered on the far house button at (0, 0).

import { SHEET_HALF_W, SHEET_MIN_Z, SHEET_MAX_Z } from './iceField.js';

export const STONE_R = 0.145;
export const STONE_MASS = 19.1; // kg (standard Scottish granite curling stone)

// Standard WCF house & sheet lines (meters, button at z = 0, delivery from +z toward -z)
export const TEE_Z = 0.0;
export const BACK_LINE_Z = -1.83;
export const HOG_FAR_Z = 6.40;
export const DELIVERY_Z = 16.2;
export const HACK_Z = 19.6;

export const HOUSE_R12 = 1.83;
export const HOUSE_R8 = 1.22;
export const HOUSE_R4 = 0.61;
export const BUTTON_R = 0.16;

// Base pebbled-ice friction & curl tuning
const BASE_DECEL = 0.172;      // m/s^2 on fresh pebbled ice
const MAX_GLIDE_REDUCE = 0.36; // Up to 36% less friction on hot mirror-polished lane
const BASE_CURL = 0.058;       // Lateral curl acceleration strength (m/s^2)
const MAX_CURL_REDUCE = 0.62;  // Sweeping straightens the stone by up to 62%
const RESTITUTION = 0.89;      // Elastic granite-on-granite coefficient
const STOP_SPEED = 0.018;

// Weight zone presets: normalized 0..1 slider -> initial release speed (m/s)
// From DELIVERY_Z (16.2) to TEE_Z (0.0) = 16.2 m -> v = sqrt(2 * 0.172 * 16.2) ≈ 2.36 m/s (fresh ice)
export const WEIGHT_ZONES = [
  { id: 'guard', label: 'GUARD', norm: 0.24, speed: 2.08, desc: 'Stops in Free Guard Zone' },
  { id: 'draw',  label: 'DRAW',  norm: 0.45, speed: 2.39, desc: 'Settles onto the Button' },
  { id: 'back',  label: 'BACK',  norm: 0.60, speed: 2.58, desc: 'Deep Back-8 / Freeze Weight' },
  { id: 'hack',  label: 'HACK',  norm: 0.78, speed: 3.12, desc: 'Firm Hit & Roll Weight' },
  { id: 'peel',  label: 'PEEL',  norm: 0.96, speed: 3.92, desc: 'Blistering Take-Out Peel' },
];

export function normToSpeed(norm) {
  const n = Math.max(0, Math.min(1, norm));
  // Smooth piecewise curve giving fine precision in guard/draw/back and power in hack/peel
  if (n <= 0.55) {
    return 1.72 + (n / 0.55) * (2.52 - 1.72);
  }
  const t = (n - 0.55) / 0.45;
  return 2.52 + t * t * (4.15 - 2.52);
}

export function speedToNorm(speed) {
  if (speed <= 2.52) {
    return Math.max(0, Math.min(0.55, ((speed - 1.72) / (2.52 - 1.72)) * 0.55));
  }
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

export function createStone(id, team, x, z, vx = 0, vz = 0, turn = 1) {
  return {
    id,
    team, // 'red' | 'gold'
    x,
    z,
    vx,
    vz,
    turn, // +1 In-Turn (CW, curls +x right), -1 Out-Turn (CCW, curls -x left)
    spinRate: turn * 1.45, // rad/s visual & subtle spin decay
    angle: (id * 0.7) % (Math.PI * 2),
    inPlay: true,
    active: false, // currently delivered stone
    crossedHog: z < HOG_FAR_Z - STONE_R,
    removedReason: null,
    trail: [],
    memoryBoost: 0, // live gauge of Pebble Memory glide benefit (0..1)
  };
}

export function distToButton(stone) {
  return Math.hypot(stone.x, stone.z - TEE_Z);
}

export function isInHouse(stone) {
  return stone.inPlay && distToButton(stone) <= HOUSE_R12 + STONE_R;
}

export function isInFreeGuardZone(stone) {
  if (!stone.inPlay) return false;
  // Between far hog line and tee line, and NOT touching the house
  return (
    stone.z <= HOG_FAR_Z - STONE_R &&
    stone.z >= TEE_Z &&
    distToButton(stone) > HOUSE_R12 + STONE_R
  );
}

/** Compute release velocity vector from hack (0, DELIVERY_Z) toward Skip's broom target (aimX, TEE_Z). */
export function computeDeliveryVelocity(aimX, speed) {
  const dx = aimX;
  const dz = TEE_Z - DELIVERY_Z;
  const len = Math.hypot(dx, dz);
  return {
    vx: (dx / len) * speed,
    vz: (dz / len) * speed,
  };
}

/**
 * Step all in-play stones by dt seconds with substepping for crisp collisions.
 * Returns array of collision/removal events for audio & 3D particle FX.
 */
export function stepPhysics(stones, iceField, dt, sweepState = null) {
  const events = [];
  const substeps = 4;
  const h = dt / substeps;

  for (let sub = 0; sub < substeps; sub++) {
    // 1. Apply active sweeping ahead of the moving active stone
    if (sweepState && sweepState.intensity > 0.02 && sweepState.stone && sweepState.stone.inPlay) {
      const st = sweepState.stone;
      const spd = Math.hypot(st.vx, st.vz);
      if (spd > 0.08 && st.z > BACK_LINE_Z + 0.15) {
        const dirX = st.vx / spd;
        const dirZ = st.vz / spd;
        const ahead = 0.44;
        iceField.sweepAt(
          st.x + dirX * ahead,
          st.z + dirZ * ahead,
          sweepState.intensity * h * 6.5,
          0.35,
          0.19,
          0.85
        );
      }
    }

    // 2. Integrate each moving stone under pebbled-ice drag & asymmetrical curl
    for (const s of stones) {
      if (!s.inPlay) continue;
      const speed = Math.hypot(s.vx, s.vz);
      if (speed < STOP_SPEED) {
        s.vx = 0;
        s.vz = 0;
        s.spinRate *= Math.max(0, 1 - h * 8);
        s.memoryBoost = 0;
        continue;
      }

      const sample = iceField.sample(s.x, s.z);
      const glide = sample.glide; // 0 (fresh pebble) -> 1 (mirror swept lane)
      s.memoryBoost = sample.polish * 0.75 + sample.wet * 0.45;

      // Slight pebble micro-roughness variation + friction drop on polished lanes
      const pebbleFactor = 0.96 + sample.pebble * 0.08;
      // Friction rises gently as stone nears stop (authentic slow-down grab)
      const slowGrab = 1 + 0.24 / (speed + 0.42);
      const decel = BASE_DECEL * pebbleFactor * slowGrab * (1 - glide * MAX_GLIDE_REDUCE);

      const dirX = s.vx / speed;
      const dirZ = s.vz / speed;

      // Right-hand perpendicular to travel direction (when moving toward -z, right = +x)
      const rightX = -dirZ;
      const rightZ = dirX;

      // Authentic curling: curl sharpens as velocity slows near the house!
      // Swept/polished tracks dramatically reduce lateral curl, holding the line straighter.
      const curlSpeedFactor = Math.min(2.15, 1.38 / (speed + 0.36));
      const spinStrength = Math.max(-1, Math.min(1, s.spinRate / 1.25));
      const curlAcc = BASE_CURL * spinStrength * curlSpeedFactor * (1 - glide * MAX_CURL_REDUCE);

      const newSpeed = Math.max(0, speed - decel * h);
      const scale = newSpeed / speed;
      s.vx = s.vx * scale + rightX * curlAcc * h;
      s.vz = s.vz * scale + rightZ * curlAcc * h;

      s.x += s.vx * h;
      s.z += s.vz * h;

      // Rotate stone handle: CW (turn > 0) decrements Three.js rotation.y
      s.angle -= s.spinRate * h;
      s.spinRate *= Math.max(0.15, 1 - h * 0.055);

      if (!s.crossedHog && s.z < HOG_FAR_Z - STONE_R) {
        s.crossedHog = true;
      }

      // Check out-of-play boundaries (sideboards or completely past back line)
      if (Math.abs(s.x) > SHEET_HALF_W - STONE_R * 0.35) {
        s.inPlay = false;
        s.vx = 0;
        s.vz = 0;
        s.removedReason = 'sideboard';
        events.push({ type: 'out', reason: 'sideboard', stone: s, x: s.x, z: s.z });
      } else if (s.z < BACK_LINE_Z - STONE_R) {
        s.inPlay = false;
        s.vx = 0;
        s.vz = 0;
        s.removedReason = 'backline';
        events.push({ type: 'out', reason: 'backline', stone: s, x: s.x, z: s.z });
      }
    }

    // 3. Elastic 2D granite-on-granite collisions
    const minDist = STONE_R * 2;
    for (let i = 0; i < stones.length; i++) {
      const a = stones[i];
      if (!a.inPlay) continue;
      for (let j = i + 1; j < stones.length; j++) {
        const b = stones[j];
        if (!b.inPlay) continue;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const d2 = dx * dx + dz * dz;
        if (d2 >= minDist * minDist || d2 < 1e-8) continue;

        const d = Math.sqrt(d2);
        const nx = dx / d;
        const nz = dz / d;

        // Positional separation
        const overlap = (minDist - d) * 0.505;
        a.x -= nx * overlap;
        a.z -= nz * overlap;
        b.x += nx * overlap;
        b.z += nz * overlap;

        // Relative velocity along contact normal
        const rvx = b.vx - a.vx;
        const rvz = b.vz - a.vz;
        const velAlongNormal = rvx * nx + rvz * nz;
        if (velAlongNormal > 0) continue;

        const impulse = -((1 + RESTITUTION) * velAlongNormal) * 0.5;
        a.vx -= impulse * nx;
        a.vz -= impulse * nz;
        b.vx += impulse * nx;
        b.vz += impulse * nz;

        // Tangential gear-effect spin transfer on angled hits
        const tx = -nz;
        const tz = nx;
        const tangentVel = rvx * tx + rvz * tz;
        const spinDelta = tangentVel * 0.32;
        a.spinRate += spinDelta * 0.35;
        b.spinRate -= spinDelta * 0.65;

        const impactSpeed = Math.abs(velAlongNormal);
        if (impactSpeed > 0.08) {
          events.push({
            type: 'hit',
            a,
            b,
            x: (a.x + b.x) * 0.5,
            z: (a.z + b.z) * 0.5,
            nx,
            nz,
            speed: impactSpeed,
          });
        }
      }
    }
  }

  // Record crisp motion trails for active/moving stones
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
  for (const s of stones) {
    if (s.inPlay && Math.hypot(s.vx, s.vz) >= STOP_SPEED) return true;
  }
  return false;
}

/**
 * Predict trajectory of a candidate shot against the LIVE Pebble Memory IceField
 * (and optional existing stones for hit/target detection).
 */
export function simulatePath(aimX, speed, turn, iceField, existingStones = [], sweepStrength = 0) {
  const { vx, vz } = computeDeliveryVelocity(aimX, speed);
  const ghost = createStone(-1, 'red', 0, DELIVERY_Z, vx, vz, turn);
  const pts = [{ x: ghost.x, z: ghost.z, polish: 0, speed }];
  const dt = 0.04;
  let hitStone = null;
  let hitPoint = null;
  let totalPolishExposure = 0;

  for (let step = 0; step < 340; step++) {
    const sp = Math.hypot(ghost.vx, ghost.vz);
    if (sp < STOP_SPEED) break;

    const sample = iceField.sample(ghost.x, ghost.z);
    // Combine existing Pebble Memory polish with hypothetical sweep strength
    const glide = Math.min(1, sample.glide + sweepStrength * 0.45);
    totalPolishExposure += sample.polish;

    const pebbleFactor = 0.96 + sample.pebble * 0.08;
    const slowGrab = 1 + 0.24 / (sp + 0.42);
    const decel = BASE_DECEL * pebbleFactor * slowGrab * (1 - glide * MAX_GLIDE_REDUCE);

    const dirX = ghost.vx / sp;
    const dirZ = ghost.vz / sp;
    const rightX = -dirZ;
    const rightZ = dirX;

    const curlSpeedFactor = Math.min(2.15, 1.38 / (sp + 0.36));
    const spinStrength = Math.max(-1, Math.min(1, ghost.spinRate / 1.25));
    const curlAcc = BASE_CURL * spinStrength * curlSpeedFactor * (1 - glide * MAX_CURL_REDUCE);

    const newSp = Math.max(0, sp - decel * dt);
    const scale = newSp / sp;
    ghost.vx = ghost.vx * scale + rightX * curlAcc * dt;
    ghost.vz = ghost.vz * scale + rightZ * curlAcc * dt;
    ghost.x += ghost.vx * dt;
    ghost.z += ghost.vz * dt;
    ghost.spinRate *= Math.max(0.15, 1 - dt * 0.055);

    if (step % 2 === 0) {
      pts.push({ x: ghost.x, z: ghost.z, polish: sample.polish, speed: newSp });
    }

    // Check first collision with an existing in-play stone
    for (const other of existingStones) {
      if (!other.inPlay) continue;
      const dist = Math.hypot(other.x - ghost.x, other.z - ghost.z);
      if (dist <= STONE_R * 2.02) {
        hitStone = other;
        hitPoint = { x: ghost.x, z: ghost.z, speed: newSp };
        pts.push({ x: ghost.x, z: ghost.z, polish: sample.polish, speed: newSp });
        break;
      }
    }
    if (hitStone) break;

    if (Math.abs(ghost.x) > SHEET_HALF_W - STONE_R * 0.35 || ghost.z < BACK_LINE_Z - STONE_R) {
      break;
    }
  }

  return {
    points: pts,
    endX: ghost.x,
    endZ: ghost.z,
    hitStone,
    hitPoint,
    crossedHog: ghost.z < HOG_FAR_Z - STONE_R,
    outOfPlay: Math.abs(ghost.x) > SHEET_HALF_W - STONE_R * 0.35 || ghost.z < BACK_LINE_Z - STONE_R,
    avgPolish: pts.length > 0 ? totalPolishExposure / Math.max(1, pts.length * 2) : 0,
  };
}
