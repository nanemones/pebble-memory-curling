// Official Curling Rules, Hammer Tracking, 5-Rock Free Guard Zone (FGZ),
// 4-Venue Bonspiel Career, End Scoring, and 12 Named Hammer Puzzles.

import { STONE_R, HOG_FAR_Z, createStone, distToButton, isInHouse, isInFreeGuardZone } from './physics.js';
import { VENUE_ORDER } from './venues.js';

export const ROCKS_PER_END = 16;
export const FGZ_ROCK_LIMIT = 5;

const mkC = (id, name, venue, call, goalText, stones, tracks, checkWin) =>
  ({ id, name, venue, call, team: 'red', goalText, stones, tracks, checkWin });

export const CHALLENGES = [
  mkC('double-takeout', 'Double Take-Out', 'fjord', 'CALL: DOUBLE TAKE-OUT', 'Clear BOTH Gold rocks from house',
    [{ team: 'gold', x: -0.24, z: 0.14 }, { team: 'gold', x: 0.26, z: -0.22 }, { team: 'red', x: -1.15, z: 0.65 }], [],
    (st) => st.filter((s) => s.inPlay && s.team === 'gold' && isInHouse(s)).length === 0),
  mkC('come-around', 'Come-Around Seam Draw', 'highland', 'CALL: SEAM DRAW', 'Ride swept lane inside 4-foot',
    [{ team: 'red', x: -0.05, z: 2.85 }, { team: 'gold', x: 0.68, z: 0.25 }, { team: 'gold', x: -0.78, z: -0.42 }],
    [[{ x: -0.56, z: 6.2 }, { x: -0.48, z: 3.1 }, { x: -0.22, z: 1.1 }, { x: 0.02, z: 0.0 }]],
    (st) => { const r = scoreEnd(st); return r.winner === 'red' && r.closestRed <= 0.61; }),
  mkC('freeze-button', 'Freeze on Button', 'alpine', 'CALL: DEAD FREEZE', 'Out-count Gold within 35cm',
    [{ team: 'gold', x: 0.04, z: -0.28 }, { team: 'gold', x: 0.92, z: 0.55 }, { team: 'red', x: -0.95, z: 2.45 }], [],
    (st) => { const r = scoreEnd(st); return r.winner === 'red' && r.closestRed <= 0.35; }),
  mkC('raise-takeout', 'Raise Promotion', 'bonspiel', 'CALL: GUARD RAISE', 'Promote front Red guard to score +1',
    [{ team: 'red', x: 0.02, z: 2.35 }, { team: 'gold', x: 0.0, z: 0.06 }, { team: 'gold', x: 0.85, z: -0.35 }],
    [[{ x: 0.02, z: 6.2 }, { x: 0.02, z: 2.3 }]],
    (st) => { const r = scoreEnd(st); return r.winner === 'red' && r.points >= 1; }),
  mkC('split-house', 'Split the House', 'highland', 'CALL: HIT & ROLL', 'Finish scoring +2 on opposite wings',
    [{ team: 'red', x: -0.52, z: 0.12 }, { team: 'gold', x: 0.18, z: 0.68 }, { team: 'gold', x: -0.95, z: -0.75 }], [],
    (st) => { const r = scoreEnd(st); return r.winner === 'red' && r.points >= 2; }),
  mkC('hammer-win', 'Last-Rock Hammer', 'bonspiel', 'CALL: SEAM DRAW BUTTON', 'End 8 tied 5–5: out-count Gold',
    [{ team: 'gold', x: 0.16, z: 2.95 }, { team: 'red', x: -1.06, z: 2.55 }, { team: 'gold', x: 0.32, z: -0.18 }, { team: 'gold', x: -0.82, z: 0.56 }, { team: 'red', x: 0.94, z: -0.45 }],
    [[{ x: -0.78, z: 8.2 }, { x: -0.58, z: 2.6 }, { x: -0.34, z: 0.9 }, { x: -0.04, z: -0.02 }]],
    (st) => { const r = scoreEnd(st); return r.winner === 'red' && r.points >= 1; }),
  mkC('seam-hook', 'Frost Seam Hook', 'fjord', 'CALL: RIDE THE SEAM', 'Graze right seam edge behind twin guards',
    [{ team: 'gold', x: 0.08, z: 3.05 }, { team: 'gold', x: -0.38, z: 2.55 }, { team: 'gold', x: 0.32, z: 0.15 }],
    [[{ x: 0.72, z: 6.4 }, { x: 0.64, z: 3.0 }, { x: 0.35, z: 0.8 }]],
    (st) => { const r = scoreEnd(st); return r.winner === 'red' && r.closestRed <= 0.55; }),
  mkC('triple-peel', 'Peel the Guards', 'bonspiel', 'CALL: PEEL WEIGHT', 'Remove front center guard cleanly',
    [{ team: 'gold', x: 0.0, z: 2.9 }, { team: 'gold', x: 0.2, z: 0.1 }, { team: 'red', x: -0.85, z: -0.2 }], [],
    (st) => st.filter((s) => s.inPlay && s.team === 'gold' && isInFreeGuardZone(s)).length === 0),
  mkC('tap-back', 'Tap-Back for Two', 'alpine', 'CALL: BACK-8 TAP', 'Nudge Gold off pin to score +2',
    [{ team: 'gold', x: 0.02, z: 0.08 }, { team: 'red', x: -0.42, z: -0.18 }, { team: 'gold', x: 0.92, z: 0.45 }], [],
    (st) => { const r = scoreEnd(st); return r.winner === 'red' && r.points >= 2; }),
  mkC('port-thread', 'Thread the Port', 'highland', 'CALL: NARROW PORT', 'Slide between two guards onto 4-foot',
    [{ team: 'gold', x: -0.46, z: 2.8 }, { team: 'gold', x: 0.46, z: 2.8 }, { team: 'gold', x: 0.48, z: -0.3 }],
    [[{ x: 0.0, z: 6.5 }, { x: 0.0, z: 2.8 }, { x: 0.0, z: 0.1 }]],
    (st) => { const r = scoreEnd(st); return r.winner === 'red' && r.closestRed <= 0.61; }),
  mkC('corner-steal', 'Buried Corner Steal', 'fjord', 'CALL: CORNER DRAW', 'Hide behind corner guard inside 8-foot',
    [{ team: 'red', x: 1.05, z: 2.75 }, { team: 'gold', x: -0.45, z: -0.48 }, { team: 'gold', x: -1.1, z: 0.35 }], [],
    (st) => { const r = scoreEnd(st); return r.winner === 'red' && r.points >= 1; }),
  mkC('triple-runback', 'Championship Runback', 'alpine', 'CALL: RUNBACK HIT', 'Blast guard into buried shot rock',
    [{ team: 'gold', x: -0.04, z: 2.45 }, { team: 'gold', x: 0.0, z: -0.05 }, { team: 'red', x: 0.68, z: -0.25 }], [],
    (st) => { const r = scoreEnd(st); return r.winner === 'red' && r.points >= 1; }),
];

export class MatchRules {
  constructor(options = {}) {
    this.mode = options.mode || 'quick'; // 'quick'(4) | 'six'(6) | 'full'(8) | 'career'(4-venue) | 'pvp' | 'challenge'
    this.totalEnds = this.mode === 'full' ? 8 : this.mode === 'six' ? 6 : this.mode === 'challenge' ? 1 : 4;
    this.venueId = options.venueId || 'highland';
    this.challengeIndex = options.challengeIndex ?? 0;
    this.careerStage = options.careerStage ?? 0;
    this.reset();
  }

  reset() {
    this.end = 1;
    this.hammer = 'red';
    this.rockIndex = 0;
    this.scores = { red: 0, gold: 0 };
    this.endHistory = [];
    this.nextStoneId = 1;
    this.fgzSnapshot = [];
    this.lastFgzViolation = false;
  }

  get currentVenueId() {
    return this.mode === 'career' ? VENUE_ORDER[this.careerStage % VENUE_ORDER.length] : this.venueId;
  }

  get currentTeam() {
    if (this.mode === 'challenge') return CHALLENGES[this.challengeIndex].team;
    const first = this.hammer === 'red' ? 'gold' : 'red';
    return this.rockIndex % 2 === 0 ? first : this.hammer;
  }

  get isHumanTurn() { return this.mode === 'pvp' || this.mode === 'challenge' || this.currentTeam === 'red'; }
  get isFreeGuardZoneActive() { return this.mode !== 'challenge' && this.rockIndex < FGZ_ROCK_LIMIT; }

  get rocksRemaining() {
    const first = this.hammer === 'red' ? 'gold' : 'red';
    let red = 8, gold = 8;
    for (let i = 0; i < this.rockIndex; i++) {
      if ((i % 2 === 0 ? first : this.hammer) === 'red') red--; else gold--;
    }
    return { red: Math.max(0, red), gold: Math.max(0, gold) };
  }

  captureFgzSnapshot(stones, throwingTeam) {
    this.lastFgzViolation = false;
    this.fgzSnapshot = this.isFreeGuardZoneActive
      ? stones.filter((s) => s.inPlay && s.team !== throwingTeam && isInFreeGuardZone(s))
          .map((s) => ({ id: s.id, x: s.x, z: s.z, angle: s.angle }))
      : [];
  }

  resolveShot(stones, activeStone, preShotPositions) {
    let hogViolation = false, fgzViolation = false;
    if (activeStone && activeStone.inPlay && activeStone.z >= HOG_FAR_Z - STONE_R) {
      activeStone.inPlay = false; activeStone.removedReason = 'hogline'; hogViolation = true;
    }
    if (this.fgzSnapshot.length > 0) {
      for (const snap of this.fgzSnapshot) {
        const cur = stones.find((s) => s.id === snap.id);
        if (!cur || !cur.inPlay) { fgzViolation = true; break; }
      }
      if (fgzViolation) {
        this.lastFgzViolation = true;
        for (const saved of preShotPositions) {
          const st = stones.find((s) => s.id === saved.id);
          if (st) Object.assign(st, { x: saved.x, z: saved.z, vx: 0, vz: 0, inPlay: saved.inPlay, angle: saved.angle, removedReason: null });
        }
        if (activeStone) { activeStone.inPlay = false; activeStone.removedReason = 'fgz'; }
      }
    }
    this.rockIndex++;
    return { hogViolation, fgzViolation, endFinished: this.mode === 'challenge' || this.rockIndex >= ROCKS_PER_END };
  }

  commitEndScore(result) {
    const redPts = result.winner === 'red' ? result.points : 0;
    const goldPts = result.winner === 'gold' ? result.points : 0;
    this.scores.red += redPts;
    this.scores.gold += goldPts;
    this.endHistory.push({ end: this.end, red: redPts, gold: goldPts });

    if (result.winner === 'red') this.hammer = 'gold';
    else if (result.winner === 'gold') this.hammer = 'red';

    const matchOver = this.mode === 'challenge' || (this.end >= this.totalEnds && this.scores.red !== this.scores.gold);
    if (!matchOver) { this.end++; this.rockIndex = 0; }
    return { matchOver, extraEnd: this.end > this.totalEnds };
  }

  buildChallengeStones(ch) {
    return ch.stones.map((cfg, idx) => createStone(idx + 1, cfg.team, cfg.x, cfg.z, 0, 0, 1, idx + 1));
  }
}

export function scoreEnd(stones) {
  const inHouse = stones.filter((s) => isInHouse(s))
    .map((s) => ({ stone: s, team: s.team, dist: distToButton(s) }))
    .sort((a, b) => a.dist - b.dist);

  const red = inHouse.filter((e) => e.team === 'red');
  const gold = inHouse.filter((e) => e.team === 'gold');
  const closestRed = red.length ? red[0].dist : Infinity;
  const closestGold = gold.length ? gold[0].dist : Infinity;

  if (!inHouse.length) {
    return { winner: null, points: 0, scoringStones: [], closestRed, closestGold, measurePair: null, shotRock: null };
  }

  const winner = inHouse[0].team;
  const oppBest = winner === 'red' ? closestGold : closestRed;
  const scoringStones = inHouse.filter((e) => e.team === winner && e.dist < oppBest).map((e) => e.stone);
  const measurePair = red.length && gold.length
    ? { a: red[0], b: gold[0], diffCm: Math.abs(red[0].dist - gold[0].dist) * 100 }
    : { a: inHouse[0], b: null, diffCm: inHouse[0].dist * 100 };

  return { winner, points: scoringStones.length, scoringStones, closestRed, closestGold, measurePair, shotRock: inHouse[0] };
}
