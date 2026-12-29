// Official Curling Rules, Hammer Tracking, 5-Rock Free Guard Zone (FGZ),
// End Scoring, and 6 Tactical Shot Challenges.

import { STONE_R, HOG_FAR_Z, createStone, distToButton, isInHouse, isInFreeGuardZone } from './physics.js';

export const ROCKS_PER_END = 16;
export const FGZ_ROCK_LIMIT = 5;

export const CHALLENGES = [
  {
    id: 'double-takeout', name: 'Double Take-Out', venue: 'fjord', team: 'red',
    goalText: 'Remove BOTH Gold stones from the house',
    stones: [{ team: 'gold', x: -0.24, z: 0.14 }, { team: 'gold', x: 0.26, z: -0.22 }, { team: 'red', x: -1.15, z: 0.65 }],
    tracks: [],
    checkWin: (st) => st.filter((s) => s.inPlay && s.team === 'gold' && isInHouse(s)).length === 0,
  },
  {
    id: 'come-around', name: 'Come-Around Draw', venue: 'highland', team: 'red',
    goalText: 'Finish Red closest to button (inside 4-foot)',
    stones: [{ team: 'red', x: -0.05, z: 2.85 }, { team: 'gold', x: 0.68, z: 0.25 }, { team: 'gold', x: -0.78, z: -0.42 }],
    tracks: [[{ x: -0.52, z: 6.2 }, { x: -0.48, z: 3.1 }, { x: -0.22, z: 1.1 }, { x: 0.02, z: 0.0 }]],
    checkWin: (st) => { const r = scoreEnd(st); return r.winner === 'red' && r.closestRed <= 0.61; },
  },
  {
    id: 'freeze-button', name: 'Freeze on Button', venue: 'alpine', team: 'red',
    goalText: 'Out-count Gold on the button (within 35cm)',
    stones: [{ team: 'gold', x: 0.04, z: -0.28 }, { team: 'gold', x: 0.92, z: 0.55 }, { team: 'red', x: -0.95, z: 2.45 }],
    tracks: [],
    checkWin: (st) => { const r = scoreEnd(st); return r.winner === 'red' && r.closestRed <= 0.35; },
  },
  {
    id: 'raise-takeout', name: 'Raise Take-Out', venue: 'bonspiel', team: 'red',
    goalText: 'Promote front Red guard to score +1 for Red',
    stones: [{ team: 'red', x: 0.02, z: 2.35 }, { team: 'gold', x: 0.0, z: 0.06 }, { team: 'gold', x: 0.85, z: -0.35 }],
    tracks: [[{ x: 0.02, z: 6.2 }, { x: 0.02, z: 2.3 }]],
    checkWin: (st) => { const r = scoreEnd(st); return r.winner === 'red' && r.points >= 1; },
  },
  {
    id: 'split-house', name: 'Split the House', venue: 'highland', team: 'red',
    goalText: 'Finish scoring +2 for Red on opposite wings',
    stones: [{ team: 'red', x: -0.52, z: 0.12 }, { team: 'gold', x: 0.18, z: 0.68 }, { team: 'gold', x: -0.95, z: -0.75 }],
    tracks: [],
    checkWin: (st) => { const r = scoreEnd(st); return r.winner === 'red' && r.points >= 2; },
  },
  {
    id: 'hammer-win', name: 'Last-Rock Hammer Win', venue: 'bonspiel', team: 'red',
    goalText: 'End 8 tied 5–5: out-count Gold to win',
    stones: [
      { team: 'gold', x: 0.16, z: 2.95 }, { team: 'red', x: -1.06, z: 2.55 },
      { team: 'gold', x: 0.32, z: -0.18 }, { team: 'gold', x: -0.82, z: 0.56 }, { team: 'red', x: 0.94, z: -0.45 },
    ],
    tracks: [[{ x: -0.78, z: 8.2 }, { x: -0.58, z: 2.6 }, { x: -0.34, z: 0.9 }, { x: -0.04, z: -0.02 }]],
    checkWin: (st) => { const r = scoreEnd(st); return r.winner === 'red' && r.points >= 1; },
  },
];

export class MatchRules {
  constructor(options = {}) {
    this.mode = options.mode || 'quick';
    this.totalEnds = this.mode === 'full' ? 8 : this.mode === 'challenge' ? 1 : 4;
    this.venueId = options.venueId || 'highland';
    this.challengeIndex = options.challengeIndex ?? 0;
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

  get currentTeam() {
    if (this.mode === 'challenge') return CHALLENGES[this.challengeIndex].team;
    const first = this.hammer === 'red' ? 'gold' : 'red';
    return this.rockIndex % 2 === 0 ? first : this.hammer;
  }

  get isHumanTurn() {
    return this.mode === 'pvp' || this.mode === 'challenge' || this.currentTeam === 'red';
  }

  get isFreeGuardZoneActive() {
    return this.mode !== 'challenge' && this.rockIndex < FGZ_ROCK_LIMIT;
  }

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
      activeStone.inPlay = false;
      activeStone.removedReason = 'hogline';
      hogViolation = true;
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
    return ch.stones.map((cfg, idx) => createStone(idx + 1, cfg.team, cfg.x, cfg.z));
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
