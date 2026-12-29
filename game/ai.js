// Tactical Skip AI: reads Hammer, End, FGZ, house count, and Pebble Memory lanes
// to call guards, draws behind cover, freezes, take-outs, and active sweeping.

import {
  HOUSE_R12,
  HOUSE_R4,
  STONE_R,
  TEE_Z,
  distToButton,
  isInHouse,
  isInFreeGuardZone,
  simulatePath,
  speedToNorm,
} from './physics.js';
import { scoreEnd } from './rules.js';

/**
 * Search for an (aimX, speed, turn) shot that arrives closest to (targetX, targetZ)
 * using the live Pebble Memory IceField.
 */
function solveDraw(targetX, targetZ, iceField, stones, preferredTurn = null) {
  let best = null;
  const turns = preferredTurn ? [preferredTurn] : [1, -1];

  for (const turn of turns) {
    // Coarse sweep over aimX and speed
    for (let aimOffset = -1.1; aimOffset <= 1.1; aimOffset += 0.18) {
      const aimX = Math.max(-2.05, Math.min(2.05, targetX - turn * 0.58 + aimOffset));
      for (let speed = 2.02; speed <= 2.66; speed += 0.06) {
        const sim = simulatePath(aimX, speed, turn, iceField, stones, 0.25);
        if (sim.hitStone || sim.outOfPlay || !sim.crossedHog) continue;
        const err = Math.hypot(sim.endX - targetX, sim.endZ - targetZ);
        // Subtle preference for riding an existing polished Pebble Memory lane!
        const memoryBonus = sim.avgPolish * 0.06;
        const score = err - memoryBonus;
        if (!best || score < best.score) {
          best = { aimX, speed, turn, err, score, sim };
        }
      }
    }
  }

  if (!best) return null;

  // Fine local refinement around best coarse candidate
  let { aimX, speed, turn, score } = best;
  for (let da = -0.14; da <= 0.14; da += 0.035) {
    for (let ds = -0.05; ds <= 0.05; ds += 0.015) {
      const a = Math.max(-2.1, Math.min(2.1, aimX + da));
      const sp = Math.max(1.9, Math.min(2.8, speed + ds));
      const sim = simulatePath(a, sp, turn, iceField, stones, 0.25);
      if (sim.hitStone || sim.outOfPlay || !sim.crossedHog) continue;
      const err = Math.hypot(sim.endX - targetX, sim.endZ - targetZ);
      const sc = err - sim.avgPolish * 0.06;
      if (sc < score) {
        score = sc;
        best = { aimX: a, speed: sp, turn, err, score: sc, sim };
      }
    }
  }
  return best;
}

/** Search for a clean take-out line that strikes `targetStone` first without hitting FGZ guards. */
function solveTakeout(targetStone, iceField, stones, fgzActive, aiTeam) {
  let best = null;
  for (const turn of [1, -1]) {
    const speed = 3.55;
    for (let aimX = targetStone.x - 1.1; aimX <= targetStone.x + 1.1; aimX += 0.06) {
      const clampedAim = Math.max(-2.15, Math.min(2.15, aimX));
      const sim = simulatePath(clampedAim, speed, turn, iceField, stones, 0.15);
      if (!sim.hitStone || sim.hitStone.id !== targetStone.id) continue;
      if (fgzActive && sim.hitStone.team !== aiTeam && isInFreeGuardZone(sim.hitStone)) continue;

      // Measure centrality of hit (head-on hit = cleaner removal)
      const dx = targetStone.x - sim.hitPoint.x;
      const dz = targetStone.z - sim.hitPoint.z;
      const hitAngle = Math.abs(dx / Math.max(0.01, Math.hypot(dx, dz)));
      const score = hitAngle;
      if (!best || score < best.score) {
        best = { aimX: clampedAim, speed, turn, score, sim };
      }
    }
  }
  return best;
}

/**
 * Choose the best tactical curling shot for `aiTeam` given current MatchRules and IceField.
 */
export function chooseAiShot(rules, stones, iceField) {
  const aiTeam = rules.currentTeam;
  const oppTeam = aiTeam === 'red' ? 'gold' : 'red';
  const hasHammer = rules.hammer === aiTeam;
  const fgzActive = rules.isFreeGuardZoneActive;
  const standing = scoreEnd(stones);
  const inPlay = stones.filter((s) => s.inPlay);

  const oppHouse = inPlay
    .filter((s) => s.team === oppTeam && isInHouse(s))
    .sort((a, b) => distToButton(a) - distToButton(b));
  const aiGuards = inPlay.filter((s) => s.team === aiTeam && isInFreeGuardZone(s));
  const isLastRock = rules.rockIndex >= 14;

  let plan = null;
  let callName = 'DRAW TO BUTTON';

  // 1. Last rock or opponent holds dangerous shot rock -> Take-Out if clean, else Draw/Freeze
  if (oppHouse.length > 0 && (!fgzActive || oppHouse[0].z < TEE_Z + HOUSE_R12)) {
    const threat = oppHouse[0];
    const shouldHit =
      distToButton(threat) < HOUSE_R4 * 1.45 ||
      oppHouse.length >= 2 ||
      (hasHammer && rules.rockIndex >= 8);

    if (shouldHit) {
      const hit = solveTakeout(threat, iceField, stones, fgzActive, aiTeam);
      if (hit && hit.score < 0.55) {
        plan = hit;
        callName = oppHouse.length >= 2 ? 'HIT & CLEAR HOUSE' : 'TAKE-OUT SHOT ROCK';
      }
    }
  }

  // 2. Early End strategy: without Hammer place a Center Guard; with Hammer place a Corner Guard
  if (!plan && rules.rockIndex <= 3 && aiGuards.length === 0) {
    const guardX = hasHammer ? (rules.end % 2 === 0 ? 0.92 : -0.92) : 0.06;
    const guardZ = 2.75;
    const guardShot = solveDraw(guardX, guardZ, iceField, stones);
    if (guardShot && guardShot.err < 0.55) {
      plan = guardShot;
      callName = hasHammer ? 'CORNER GUARD' : 'CENTER GUARD';
    }
  }

  // 3. Draw behind our guard or freeze in front of opponent counter
  if (!plan && oppHouse.length > 0 && distToButton(oppHouse[0]) < 0.55) {
    const targetX = oppHouse[0].x * 0.65;
    const targetZ = Math.min(0.65, oppHouse[0].z + STONE_R * 2.15);
    const freeze = solveDraw(targetX, targetZ, iceField, stones);
    if (freeze && freeze.err < 0.45) {
      plan = freeze;
      callName = 'FREEZE ON COUNTER';
    }
  }

  // 4. Default: Draw to button (or slightly top-4ft for protection)
  if (!plan) {
    const targetX = standing.winner === aiTeam ? (aiGuards.length ? aiGuards[0].x * 0.5 : -0.32) : 0.0;
    const targetZ = isLastRock ? 0.0 : 0.14;
    const draw = solveDraw(targetX, targetZ, iceField, stones);
    if (draw) {
      plan = draw;
      callName = draw.sim.avgPolish > 0.12 ? 'RIDE PEBBLE LANE' : 'DRAW TO BUTTON';
    }
  }

  // Fallback safe draw
  if (!plan) {
    plan = { aimX: -0.58, speed: 2.38, turn: 1 };
    callName = 'DRAW TO HOUSE';
  }

  // Small human-like imperfection so AI feels authentic and beatable
  const jitter = (Math.random() - 0.5) * 0.055;
  const speedJitter = (Math.random() - 0.5) * 0.045;
  const finalSpeed = Math.max(1.85, Math.min(4.05, plan.speed + speedJitter));

  return {
    aimX: Math.max(-2.1, Math.min(2.1, plan.aimX + jitter)),
    speed: finalSpeed,
    weightNorm: speedToNorm(finalSpeed),
    turn: plan.turn,
    callName,
    targetZ: plan.sim ? plan.sim.endZ : TEE_Z,
  };
}

/** Decide live sweeping intensity (0..1) while AI stone is sliding. */
export function decideAiSweep(stone, aiPlan, iceField) {
  if (!stone || !stone.inPlay || !aiPlan) return 0;
  const speed = Math.hypot(stone.vx, stone.vz);
  if (speed < 0.18 || stone.z < -0.25 || stone.z > 12.5) return 0;

  // Estimate remaining glide distance on current ice
  const sample = iceField.sample(stone.x, stone.z);
  const estDecel = 0.19 * (1 - sample.glide * 0.34);
  const estStopZ = stone.z - (speed * speed) / (2 * estDecel);

  // If stone looks light (stopping short of target), sweep hard!
  const desiredZ = Math.min(aiPlan.targetZ ?? 0, 0.2);
  if (estStopZ > desiredZ + 0.55) {
    return estStopZ > desiredZ + 1.35 ? 1.0 : 0.65;
  }
  return 0;
}
