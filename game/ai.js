// Tactical Skip AI with 8 distinct Rival Skip personalities (Guard Architect,
// Aggressive Peeler, Button Surgeon, Seam Rider, Freeze Specialist, etc.).

import { HOUSE_R12, HOUSE_R4, STONE_R, TEE_Z, distToButton, isInHouse, isInFreeGuardZone, simulatePath, speedToNorm } from './physics.js';
import { scoreEnd } from './rules.js';

function solveDraw(targetX, targetZ, iceField, stones, seamBias = 0.06) {
  let best = null;
  for (const turn of [1, -1]) {
    for (let off = -1.1; off <= 1.1; off += 0.18) {
      const aimX = Math.max(-2.05, Math.min(2.05, targetX - turn * 0.58 + off));
      for (let speed = 2.02; speed <= 2.66; speed += 0.06) {
        const sim = simulatePath(aimX, speed, turn, iceField, stones, 0.25);
        if (sim.hitStone || sim.outOfPlay || !sim.crossedHog) continue;
        const score = Math.hypot(sim.endX - targetX, sim.endZ - targetZ) - sim.avgPolish * seamBias;
        if (!best || score < best.score) best = { aimX, speed, turn, score, sim };
      }
    }
  }
  if (!best) return null;
  let { aimX, speed, turn, score } = best;
  for (let da = -0.14; da <= 0.14; da += 0.035) {
    for (let ds = -0.05; ds <= 0.05; ds += 0.015) {
      const a = Math.max(-2.1, Math.min(2.1, aimX + da)), sp = Math.max(1.9, Math.min(2.8, speed + ds));
      const sim = simulatePath(a, sp, turn, iceField, stones, 0.25);
      if (sim.hitStone || sim.outOfPlay || !sim.crossedHog) continue;
      const err = Math.hypot(sim.endX - targetX, sim.endZ - targetZ), sc = err - sim.avgPolish * seamBias;
      if (sc < score) { score = sc; best = { aimX: a, speed: sp, turn, err, score: sc, sim }; }
    }
  }
  return best;
}

function solveTakeout(target, iceField, stones, fgzActive, aiTeam) {
  let best = null;
  for (const turn of [1, -1]) {
    for (let aimX = target.x - 1.1; aimX <= target.x + 1.1; aimX += 0.06) {
      const clamped = Math.max(-2.15, Math.min(2.15, aimX));
      const sim = simulatePath(clamped, 3.55, turn, iceField, stones, 0.15);
      if (!sim.hitStone || sim.hitStone.id !== target.id) continue;
      if (fgzActive && sim.hitStone.team !== aiTeam && isInFreeGuardZone(sim.hitStone)) continue;
      const dx = target.x - sim.hitPoint.x, dz = target.z - sim.hitPoint.z;
      const score = Math.abs(dx / Math.max(0.01, Math.hypot(dx, dz)));
      if (!best || score < best.score) best = { aimX: clamped, speed: 3.55, turn, score, sim };
    }
  }
  return best;
}

export function chooseAiShot(rules, stones, iceField) {
  const aiTeam = rules.currentTeam, oppTeam = aiTeam === 'red' ? 'gold' : 'red';
  const hasHammer = rules.hammer === aiTeam, fgz = rules.isFreeGuardZoneActive;
  const skip = rules.rivalSkip;
  const standing = scoreEnd(stones), inPlay = stones.filter((s) => s.inPlay);
  const oppHouse = inPlay.filter((s) => s.team === oppTeam && isInHouse(s)).sort((a, b) => distToButton(a) - distToButton(b));
  const aiGuards = inPlay.filter((s) => s.team === aiTeam && isInFreeGuardZone(s));
  const seamPref = skip.style === 'seam' ? 0.14 : 0.06;
  let plan = null, callName = 'COME-AROUND DRAW';

  // Personality-weighted Take-Out / Peel preference
  if (oppHouse.length && (!fgz || oppHouse[0].z < TEE_Z + HOUSE_R12)) {
    const threat = oppHouse[0];
    const aggroHit = skip.style === 'peel' || skip.style === 'roll' || skip.style === 'legend';
    if (distToButton(threat) < (aggroHit ? HOUSE_R4 * 2.0 : HOUSE_R4 * 1.45) || oppHouse.length >= 2 || (hasHammer && rules.rockIndex >= 8)) {
      const hit = solveTakeout(threat, iceField, stones, fgz, aiTeam);
      if (hit && hit.score < 0.55) { plan = hit; callName = oppHouse.length >= 2 ? 'DOUBLE TAKE-OUT' : 'HIT & ROLL'; }
    }
  }
  // Guard Architect builds guards early
  if (!plan && rules.rockIndex <= (skip.style === 'guard' ? 5 : 3) && aiGuards.length < (skip.style === 'guard' ? 2 : 1)) {
    const gx = hasHammer ? (rules.end % 2 ? -0.92 : 0.92) : 0.06;
    const guard = solveDraw(gx, 2.75, iceField, stones, seamPref);
    if (guard && (guard.err ?? 0) < 0.55) { plan = guard; callName = hasHammer ? 'CORNER GUARD' : 'CENTER GUARD'; }
  }
  // Freeze Specialist freezes tight onto opponent counters
  if (!plan && oppHouse.length && distToButton(oppHouse[0]) < (skip.style === 'freeze' ? 0.95 : 0.55)) {
    const freeze = solveDraw(oppHouse[0].x * 0.65, Math.min(0.65, oppHouse[0].z + STONE_R * 2.15), iceField, stones, seamPref);
    if (freeze && (freeze.err ?? 0) < 0.45) { plan = freeze; callName = 'BUTTON FREEZE'; }
  }
  if (!plan) {
    const tx = standing.winner === aiTeam ? (aiGuards.length ? aiGuards[0].x * 0.5 : -0.32) : 0;
    const draw = solveDraw(tx, rules.rockIndex >= 14 ? 0 : 0.14, iceField, stones, seamPref);
    if (draw) { plan = draw; callName = draw.sim.avgPolish > 0.12 ? 'COME-AROUND DRAW' : 'BUTTON FREEZE'; }
  }
  if (!plan) { plan = { aimX: -0.58, speed: 2.38, turn: 1 }; callName = 'COME-AROUND DRAW'; }

  const j = skip.jitter ?? 0.05;
  const finalSpeed = Math.max(1.85, Math.min(4.05, plan.speed + (Math.random() - 0.5) * j));
  return {
    aimX: Math.max(-2.1, Math.min(2.1, plan.aimX + (Math.random() - 0.5) * j)),
    speed: finalSpeed, weightNorm: speedToNorm(finalSpeed), turn: plan.turn, callName,
    targetZ: plan.sim ? plan.sim.endZ : TEE_Z,
  };
}

export function decideAiSweep(stone, aiPlan, iceField) {
  if (!stone || !stone.inPlay || !aiPlan) return 0;
  const speed = Math.hypot(stone.vx, stone.vz);
  if (speed < 0.18 || stone.z < -0.25 || stone.z > 12.5) return 0;
  const decel = 0.19 * iceField.decelMul * (1 - iceField.sample(stone.x, stone.z).glide * 0.34);
  const estStopZ = stone.z - (speed * speed) / (2 * decel);
  const desiredZ = Math.min(aiPlan.targetZ ?? 0, 0.2);
  return estStopZ > desiredZ + 1.35 ? 1.0 : estStopZ > desiredZ + 0.55 ? 0.65 : 0;
}
