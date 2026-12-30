// Main entry point for Pebble Memory Curling v2.
// Coordinates state machine, Two-Way Pebble Memory physics, Hog-to-Hog Split Clock,
// [I] Ice-Reader Lens, Diegetic Skip Chalk Calls, 12 Hammer Puzzles, 4-Venue Career & Web Audio.

import { IceField } from './iceField.js';
import {
  DELIVERY_Z, createStone, computeDeliveryVelocity, normToSpeed, speedToNorm,
  stepPhysics, anyStoneMoving, simulatePath, hogToHogSeconds,
} from './physics.js';
import { MatchRules, CHALLENGES, scoreEnd } from './rules.js';
import { chooseAiShot, decideAiSweep } from './ai.js';
import { Rink3D } from './rink3d.js';
import { HudController } from './hud.js';
import { SoundEngine } from './audio.js';

class PebbleMemoryGame {
  constructor() {
    this.iceField = new IceField();
    this.rules = new MatchRules({ mode: 'quick', venueId: 'highland' });
    this.sound = new SoundEngine();
    this.canvas = document.getElementById('rink-canvas');
    this.rink = new Rink3D(this.canvas, this.iceField);

    this.hud = new HudController({
      onSetTurn: (t) => { if (this.phase === 'AIM' && this.rules.isHumanTurn) { this.aimTurn = t; this.refreshAimPreview(); } },
      onSetWeight: (w) => { if (this.phase === 'AIM' && this.rules.isHumanTurn) { this.aimWeight = Math.max(0, Math.min(1, w)); this.refreshAimPreview(); } },
      onDeliver: () => this.deliverHumanShot(),
      onSweepHold: (h) => { this.sweepHeld = h; },
      onToggleLens: () => this.toggleIceLens(),
      onToggleCamera: () => {
        this.cameraMode = this.cameraMode === 'broadcast' ? 'house' : 'broadcast';
        this.hud.showCallout(this.cameraMode === 'house' ? 'OVERHEAD HOUSE CAM' : 'BROADCAST TRACKING CAM', 'Press C anytime', 1.8);
      },
      onToggleMute: () => this.sound.toggleMute(),
      onStartMatch: (mode, venueId) => this.startMatch(mode, venueId),
      onStartChallenge: (idx) => this.startChallenge(idx),
      onPreviewVenue: (venueId) => this.rink.setVenue(venueId),
      onNextEnd: () => this.handleNextEndClick(),
    });

    this.phase = 'MENU';
    this.cameraMode = 'broadcast';
    this.iceLensOn = false;
    this.stones = [];
    this.activeStone = null;
    this.preShotPositions = [];
    this.aimX = -0.58;
    this.aimWeight = 0.45;
    this.aimTurn = 1;
    this.aimSim = null;
    this.sweepHeld = false;
    this.sweepIntensity = 0;
    this.aiPlan = null;
    this.aiThinkTimer = 0;
    this.measureTimer = 0;
    this.lastEndResult = null;
    this.isDraggingAim = false;
    this.currentCall = '';

    this.bindInputs();

    const shotParam = new URLSearchParams(window.location.search).get('shot');
    if (shotParam) this.stageDeterministicShot(shotParam);
    else this.setupTitleBackdrop();

    this.lastTime = performance.now();
    requestAnimationFrame((t) => this.loop(t));
  }

  toggleIceLens(force = null) {
    this.iceLensOn = force === null ? !this.iceLensOn : !!force;
    this.rink.setIceLens(this.iceLensOn);
    this.hud.setLensActive(this.iceLensOn);
  }

  bindInputs() {
    window.addEventListener('resize', () => this.rink.resize());
    this.canvas.addEventListener('pointerdown', (e) => {
      this.sound.unlock();
      if (this.phase === 'SLIDING' && this.rules.isHumanTurn) { this.sweepHeld = true; return; }
      if (this.phase === 'AIM' && this.rules.isHumanTurn) { this.isDraggingAim = true; this.updateAimFromPointer(e); }
    });
    window.addEventListener('pointermove', (e) => {
      if (this.isDraggingAim && this.phase === 'AIM' && this.rules.isHumanTurn) this.updateAimFromPointer(e);
    });
    window.addEventListener('pointerup', () => { this.isDraggingAim = false; this.sweepHeld = false; });

    window.addEventListener('keydown', (e) => {
      if (this.phase === 'MENU' || this.phase === 'SHOT_FROZEN') return;
      this.sound.unlock();
      if (e.code === 'Space') {
        e.preventDefault();
        if (this.phase === 'AIM' && this.rules.isHumanTurn) this.deliverHumanShot();
        else if (this.phase === 'SLIDING' && this.rules.isHumanTurn) this.sweepHeld = true;
      } else if (e.code === 'Enter' && this.phase === 'AIM' && this.rules.isHumanTurn) this.deliverHumanShot();
      else if (e.code === 'KeyQ' && this.phase === 'AIM') { this.aimTurn = -1; this.refreshAimPreview(); }
      else if (e.code === 'KeyE' && this.phase === 'AIM') { this.aimTurn = 1; this.refreshAimPreview(); }
      else if ((e.code === 'ArrowLeft' || e.code === 'KeyA') && this.phase === 'AIM') { this.aimX = Math.max(-2.15, this.aimX - 0.08); this.refreshAimPreview(); }
      else if ((e.code === 'ArrowRight' || e.code === 'KeyD') && this.phase === 'AIM') { this.aimX = Math.min(2.15, this.aimX + 0.08); this.refreshAimPreview(); }
      else if ((e.code === 'ArrowUp' || e.code === 'KeyW') && this.phase === 'AIM') { this.aimWeight = Math.min(1, this.aimWeight + 0.03); this.refreshAimPreview(); }
      else if ((e.code === 'ArrowDown' || e.code === 'KeyS') && this.phase === 'AIM') { this.aimWeight = Math.max(0, this.aimWeight - 0.03); this.refreshAimPreview(); }
      else if (e.code === 'KeyI') this.toggleIceLens();
      else if (e.code === 'KeyC') this.cameraMode = this.cameraMode === 'broadcast' ? 'house' : 'broadcast';
      else if (e.code === 'KeyM') this.sound.toggleMute();
      else if (/^Digit[1-5]$/.test(e.code) && this.phase === 'AIM') {
        this.aimWeight = [0.24, 0.45, 0.60, 0.78, 0.96][Number(e.code[5]) - 1];
        this.refreshAimPreview();
      }
    });
    window.addEventListener('keyup', (e) => { if (e.code === 'Space') this.sweepHeld = false; });
  }

  updateAimFromPointer(e) {
    const hit = this.rink.screenToIce(e.clientX, e.clientY);
    if (!hit) return;
    this.aimX = Math.max(-2.15, Math.min(2.15, hit.x));
    this.refreshAimPreview();
  }

  setupTitleBackdrop() {
    this.rink.setVenue('highland');
    this.iceField.repebble(7);
    this.iceField.stampTrack([{ x: -0.62, z: 6.4 }, { x: -0.42, z: 3.1 }, { x: -0.05, z: 0.25 }], 0.85, 0.34, 0);
    this.stones = [
      createStone(1, 'red', -0.22, 0.14, 0, 0, 1, 5), createStone(2, 'gold', 0.36, -0.24, 0, 0, -1, 4),
      createStone(3, 'red', -0.82, 0.65, 0, 0, 1, 3), createStone(4, 'gold', 0.12, 2.75, 0, 0, -1, 2),
    ];
    this.rink.syncStones(this.stones);
    this.rink.updateAimPreview(false, 0, null);
    this.rink.setCameraTarget([0, 9.4, 4.1], [0, 0, 0.95], true);
    this.hud.updateScoreboard(this.rules, this.rink.venue);
    this.hud.showMenu(true);
  }

  startMatch(mode, venueId, careerStage = 0) {
    this.sound.unlock();
    this.rules = new MatchRules({ mode, venueId, careerStage });
    this.rink.setVenue(this.rules.currentVenueId);
    this.hud.hideSummary();
    this.currentCall = '';
    this.beginEnd();
  }

  startChallenge(index) {
    this.sound.unlock();
    const ch = CHALLENGES[index];
    this.rules = new MatchRules({ mode: 'challenge', venueId: ch.venue, challengeIndex: index });
    this.rink.setVenue(ch.venue);
    this.hud.hideSummary();
    this.iceField.repebble(100 + index);
    for (const track of ch.tracks) this.iceField.stampTrack(track, 0.9, 0.36, 0);
    this.stones = this.rules.buildChallengeStones(ch);
    this.rules.nextStoneId = this.stones.length + 1;
    this.currentCall = ch.call;
    this.rink.syncStones(this.stones);
    this.rink.updateCaliper(false, null);
    this.rink.setActiveBrushTrail(null, 0);
    this.enterAimPhase();
    this.hud.showCallout(`PUZZLE ${index + 1}/12: ${ch.name.toUpperCase()}`, ch.goalText, 4.2);
  }

  beginEnd() {
    this.iceField.repebble(this.rules.end * 31 + 5);
    this.stones = [];
    this.activeStone = null;
    this.rink.syncStones(this.stones);
    this.rink.updateCaliper(false, null);
    this.rink.setActiveBrushTrail(null, 0);
    this.enterAimPhase();
    const hm = this.rules.hammer === 'red' ? 'HIGHLAND RED HAS HAMMER' : 'NORDIC GOLD HAS HAMMER';
    this.hud.showCallout(`END ${this.rules.end} OF ${this.rules.totalEnds}`, `${hm} • Freshly Pebbled Ice`, 2.8);
  }

  enterAimPhase() {
    this.phase = 'AIM';
    this.activeStone = null;
    this.sweepHeld = false;
    this.sweepIntensity = 0;
    this.rink.updateSweepers(null, 0, 0);
    this.rink.setActiveBrushTrail(null, 0);
    this.rink.setCameraTarget([0, 9.6, 4.2], [0, 0, 0.95], false);
    this.hud.updateScoreboard(this.rules, this.rink.venue);

    if (this.rules.isHumanTurn) {
      this.refreshAimPreview();
    } else {
      this.rink.updateAimPreview(false, 0, null);
      this.aiPlan = chooseAiShot(this.rules, this.stones, this.iceField);
      this.aiThinkTimer = 0.85;
      this.hud.showCallout('NORDIC GOLD SKIP CALLS:', this.aiPlan.callName, 2.2);
    }
  }

  refreshAimPreview() {
    this.aimSim = simulatePath(this.aimX, normToSpeed(this.aimWeight), this.aimTurn, this.iceField, this.stones, 0);
    const dynamicCall = this.currentCall || (this.aimSim.hitStone ? 'CALL: TAKE-OUT HIT' : this.aimSim.maxSeam > 0.14 ? 'CALL: SEAM DRAW' : 'CALL: BUTTON DRAW');
    this.rink.updateAimPreview(true, this.aimX, this.aimSim, this.rules.currentTeam, dynamicCall);
  }

  deliverHumanShot() {
    if (this.phase !== 'AIM' || !this.rules.isHumanTurn) return;
    this.sound.unlock();
    this.launchStone(this.aimX, normToSpeed(this.aimWeight), this.aimTurn);
  }

  launchStone(aimX, speed, turn) {
    const team = this.rules.currentTeam;
    this.preShotPositions = this.stones.map((s) => ({ id: s.id, x: s.x, z: s.z, inPlay: s.inPlay, angle: s.angle }));
    this.rules.captureFgzSnapshot(this.stones, team);
    const { vx, vz } = computeDeliveryVelocity(aimX, speed);
    const rockNum = Math.min(8, Math.floor(this.rules.rockIndex / 2) + 1);
    const stone = createStone(this.rules.nextStoneId++, team, 0, DELIVERY_Z, vx, vz, turn, rockNum);
    stone.active = true;
    this.stones.push(stone);
    this.activeStone = stone;
    this.phase = 'SLIDING';
    this.rink.updateAimPreview(false, 0, null);
    this.rink.syncStones(this.stones);
    this.hud.updateScoreboard(this.rules, this.rink.venue);
  }

  finishShot() {
    const res = this.rules.resolveShot(this.stones, this.activeStone, this.preShotPositions);
    this.rink.syncStones(this.stones);
    this.rink.updateSweepers(null, 0, 0);
    this.rink.setActiveBrushTrail(null, 0);
    this.sound.updateMotion(0, 0, 0, 0.016);

    if (res.fgzViolation) this.hud.showCallout('5-ROCK FREE GUARD ZONE VIOLATION!', 'Opponent guard restored • Rock removed', 3.4);
    else if (res.hogViolation) this.hud.showCallout('HOG LINE VIOLATION', 'Stone did not clear far hog line', 2.4);

    if (res.endFinished) this.enterMeasurePhase();
    else this.enterAimPhase();
  }

  enterMeasurePhase() {
    this.phase = 'MEASURE';
    this.lastEndResult = scoreEnd(this.stones);
    this.rink.updateCaliper(true, this.lastEndResult.measurePair);
    this.rink.setCameraTarget([0.55, 7.6, 2.55], [0.55, 0, 0.05], false);
    this.measureTimer = 1.15;
    if (this.lastEndResult.winner) this.sound.playScoreBell(this.lastEndResult.points);
  }

  presentEndSummary() {
    const res = this.lastEndResult;
    if (this.rules.mode === 'challenge') {
      const ch = CHALLENGES[this.rules.challengeIndex];
      const won = ch.checkWin(this.stones);
      this.phase = 'END_SUMMARY';
      this.hud.showSummary({
        kicker: `HAMMER PUZZLE ${this.rules.challengeIndex + 1} / 12`,
        title: won ? `${ch.name.toUpperCase()} CLEARED!` : `${ch.name.toUpperCase()} — RETRY`,
        detail: won ? ch.goalText : `Goal: ${ch.goalText}`,
        redScore: res.winner === 'red' ? res.points : 0,
        goldScore: res.winner === 'gold' ? res.points : 0,
        nextLabel: won && this.rules.challengeIndex < CHALLENGES.length - 1 ? 'NEXT PUZZLE' : 'RETRY SHOT',
      });
      return;
    }

    const prevEnd = this.rules.end;
    const outcome = this.rules.commitEndScore(res);
    this.hud.updateScoreboard(this.rules, this.rink.venue);
    const shotCm = res.shotRock ? `${Math.round(res.shotRock.dist * 100)}cm` : 'Blank End';
    const wName = res.winner === 'red' ? 'HIGHLAND RED' : res.winner === 'gold' ? 'NORDIC GOLD' : 'BLANK END';

    if (outcome.matchOver) {
      this.phase = 'MATCH_OVER';
      const champ = this.rules.scores.red > this.rules.scores.gold ? 'HIGHLAND RED' : 'NORDIC GOLD';
      const nextCareer = this.rules.mode === 'career' && this.rules.scores.red > this.rules.scores.gold && this.rules.careerStage < 3;
      this.hud.showSummary({
        kicker: nextCareer ? `VENUE ${this.rules.careerStage + 1}/4 CLEARED` : 'BONSPIEL CHAMPION',
        title: `${champ} WINS!`,
        detail: `End ${prevEnd}: ${wName} +${res.points} • Shot Rock ${shotCm}`,
        redScore: this.rules.scores.red, goldScore: this.rules.scores.gold,
        nextLabel: nextCareer ? 'NEXT VENUE' : 'PLAY AGAIN',
      });
    } else {
      this.phase = 'END_SUMMARY';
      this.hud.showSummary({
        kicker: outcome.extraEnd ? 'EXTRA END!' : `END ${prevEnd} COMPLETE`,
        title: res.winner ? `${wName} +${res.points}` : 'BLANK END (0 – 0)',
        detail: res.winner ? `Shot Rock ${shotCm} • ${this.rules.hammer === 'red' ? 'Red' : 'Gold'} takes Hammer` : 'Hammer retained',
        redScore: this.rules.scores.red, goldScore: this.rules.scores.gold,
        nextLabel: `START END ${this.rules.end}`,
      });
    }
  }

  handleNextEndClick() {
    this.hud.hideSummary();
    if (this.rules.mode === 'challenge') {
      const ch = CHALLENGES[this.rules.challengeIndex];
      const nextIdx = ch.checkWin(this.stones) && this.rules.challengeIndex < CHALLENGES.length - 1 ? this.rules.challengeIndex + 1 : this.rules.challengeIndex;
      this.startChallenge(nextIdx);
      return;
    }
    if (this.phase === 'MATCH_OVER') {
      const nextStage = this.rules.mode === 'career' && this.rules.scores.red > this.rules.scores.gold && this.rules.careerStage < 3 ? this.rules.careerStage + 1 : 0;
      this.startMatch(this.rules.mode, this.rules.venueId, nextStage);
    } else this.beginEnd();
  }

  /** Deterministic showcase staging for ?shot=sweep|takeout|aim|score. */
  stageDeterministicShot(shotName) {
    this.hud.showMenu(false);
    this.hud.hideSummary();
    this.rink.updateAimPreview(false, 0, null);
    this.rink.updateCaliper(false, null);
    this.rink.setActiveBrushTrail(null, 0);
    this.toggleIceLens(false);
    this.phase = 'SHOT_FROZEN';

    if (shotName === 'sweep') {
      this.rules = new MatchRules({ mode: 'full', venueId: 'highland' });
      Object.assign(this.rules, { end: 6, hammer: 'red', rockIndex: 9, scores: { red: 4, gold: 3 } });
      this.rules.endHistory = [
        { end: 1, red: 2, gold: 0 }, { end: 2, red: 0, gold: 1 }, { end: 3, red: 1, gold: 0 },
        { end: 4, red: 0, gold: 2 }, { end: 5, red: 1, gold: 0 },
      ];
      this.rink.setVenue('highland');
      this.iceField.repebble(601);

      // Two earlier curved Pebble Memory mirror tracks catching golden pendant-lamp reflections!
      this.iceField.stampTrack([{ x: 0.85, z: 6.4 }, { x: 0.68, z: 3.3 }, { x: 0.36, z: 0.9 }, { x: 0.16, z: -0.15 }], 0.92, 0.35, 0);
      this.iceField.stampTrack([{ x: -1.12, z: 6.4 }, { x: -0.96, z: 3.6 }, { x: -0.72, z: 1.3 }], 0.85, 0.33, 0);

      // Active fresh melt-water brush trail being scrubbed by our sculpted knit-toque sweepers!
      const activeTrack = [{ x: -0.64, z: 6.0 }, { x: -0.54, z: 4.3 }, { x: -0.44, z: 2.9 }, { x: -0.34, z: 1.85 }, { x: -0.22, z: 1.05 }];
      this.iceField.stampTrack(activeTrack, 1.0, 0.42, 0.82);
      this.rink.setActiveBrushTrail(activeTrack, 1.0);

      const active = createStone(6, 'red', -0.40, 2.25, 0.24, -1.65, 1, 5);
      active.active = true;
      this.stones = [
        createStone(1, 'red', 0.18, 3.05, 0, 0, 1, 1), createStone(2, 'gold', -0.92, 2.75, 0, 0, -1, 2),
        createStone(3, 'gold', 0.18, -0.12, 0, 0, -1, 4), createStone(4, 'red', -0.68, 0.34, 0, 0, 1, 3),
        createStone(5, 'gold', 0.92, 0.56, 0, 0, -1, 5), active,
      ];
      this.activeStone = active;
      this.rink.syncStones(this.stones);
      this.rink.clockTime = 0.08;
      this.rink.updateSweepers(active, 1.0, 0.016, true);

      for (let i = 0; i < 48; i++) {
        const ang = (i / 48) * Math.PI * 2;
        this.rink.spawnParticle(-0.31 + Math.cos(ang) * (0.06 + (i % 7) * 0.055), 0.05 + (i % 4) * 0.04, 1.48 + Math.sin(ang) * (0.10 + (i % 5) * 0.08), 0, 0, 0, 0.9, 0.74, 0.97, 1.0);
      }
      this.rink.setCameraTarget([0, 9.6, 4.15], [0, 0, 0.85], true);
      this.hud.updateScoreboard(this.rules, this.rink.venue);
      this.hud.updateControls({ phase: 'SLIDING', turn: 1, weightNorm: 0.45, sweepIntensity: 0.96, memoryBoost: 0.88, canControl: true, splitSec: 14.4 });
      this.hud.showCallout('HARD SWEEP! • PEBBLE MEMORY LANE', '14.4s SPLIT • IN-TURN DRAW CURLING AROUND GUARD', 99, true);
    } else if (shotName === 'takeout') {
      this.rules = new MatchRules({ mode: 'full', venueId: 'fjord' });
      Object.assign(this.rules, { end: 5, hammer: 'gold', rockIndex: 11, scores: { red: 3, gold: 2 } });
      this.rules.endHistory = [
        { end: 1, red: 1, gold: 0 }, { end: 2, red: 0, gold: 1 },
        { end: 3, red: 2, gold: 0 }, { end: 4, red: 0, gold: 1 },
      ];
      this.rink.setVenue('fjord');
      this.iceField.repebble(502);
      this.iceField.stampTrack([{ x: -0.45, z: 6.2 }, { x: -0.32, z: 3.1 }, { x: -0.22, z: 0.55 }], 0.82, 0.34, 0.12);

      this.stones = [
        createStone(1, 'gold', -0.22, 0.28, 0.72, -2.1, 1, 6),
        createStone(2, 'red', 0.04, -0.02, 1.85, -1.65, -1, 5),
        createStone(3, 'red', 0.38, -0.32, 1.15, -1.45, 1, 3),
        createStone(4, 'gold', -1.04, 0.52, 0, 0, -1, 4),
        createStone(5, 'red', 0.96, 2.65, 0, 0, 1, 1),
        createStone(6, 'gold', -0.78, 2.85, 0, 0, -1, 2),
      ];
      this.rink.syncStones(this.stones);
      this.rink.spawnImpactFX(-0.08, 0.12, 3.2, 0.14);
      this.rink.addMotionArc([{ x: -0.48, z: 3.6 }, { x: -0.36, z: 1.9 }, { x: -0.22, z: 0.28 }], 0xffd452, 0.10, 0.9);
      this.rink.addMotionArc([{ x: 0.04, z: -0.02 }, { x: 0.52, z: -0.44 }, { x: 1.06, z: -0.84 }], 0xff5252, 0.095, 0.9);
      this.rink.addMotionArc([{ x: 0.38, z: -0.32 }, { x: 0.80, z: -0.84 }, { x: 1.24, z: -1.36 }], 0xff8a65, 0.085, 0.82);

      this.rink.setCameraTarget([0, 9.1, 3.7], [0, 0, 0.45], true);
      this.hud.updateScoreboard(this.rules, this.rink.venue);
      this.hud.updateControls({ phase: 'SLIDING', turn: 1, weightNorm: 0.94, sweepIntensity: 0.25, memoryBoost: 0.55, canControl: false, splitSec: 8.9 });
      this.hud.showCallout('DOUBLE TAKE-OUT!', '8.9s PEEL SPLIT • NORDIC GOLD BLASTS THE 4-FOOT', 99, true);
    } else if (shotName === 'aim') {
      this.rules = new MatchRules({ mode: 'full', venueId: 'bonspiel' });
      Object.assign(this.rules, { end: 8, hammer: 'red', rockIndex: 15, scores: { red: 5, gold: 5 } });
      this.rules.endHistory = [
        { end: 1, red: 1, gold: 0 }, { end: 2, red: 0, gold: 2 }, { end: 3, red: 2, gold: 0 },
        { end: 4, red: 0, gold: 1 }, { end: 5, red: 1, gold: 0 }, { end: 6, red: 0, gold: 2 },
        { end: 7, red: 1, gold: 0 },
      ];
      this.rink.setVenue('bonspiel');
      this.iceField.repebble(808);
      this.toggleIceLens(true); // Showcase live [I] Pebble Memory Ice-Reader Lens!

      this.iceField.stampTrack([{ x: -0.78, z: 8.5 }, { x: -0.72, z: 5.0 }, { x: -0.58, z: 2.6 }, { x: -0.34, z: 0.9 }, { x: -0.04, z: -0.02 }], 0.95, 0.38, 0);
      this.iceField.stampTrack([{ x: 0.88, z: 7.2 }, { x: 0.72, z: 3.8 }, { x: 0.45, z: 1.2 }, { x: 0.26, z: -0.3 }], 0.82, 0.34, 0);

      this.stones = [
        createStone(1, 'gold', 0.16, 2.95, 0, 0, -1, 1), createStone(2, 'red', -1.06, 2.55, 0, 0, 1, 2),
        createStone(3, 'gold', 0.32, -0.18, 0, 0, -1, 7), createStone(4, 'gold', -0.82, 0.56, 0, 0, -1, 5),
        createStone(5, 'red', 0.94, -0.45, 0, 0, 1, 6), createStone(6, 'red', -1.16, -0.38, 0, 0, 1, 4),
      ];
      this.rink.syncStones(this.stones);

      this.aimTurn = 1;
      let bestAim = { aimX: -1.12, weight: 0.44, sim: null, err: 99 };
      for (let ax = -1.95; ax <= -0.70; ax += 0.03) {
        for (let w = 0.34; w <= 0.50; w += 0.008) {
          const sim = simulatePath(ax, normToSpeed(w), 1, this.iceField, this.stones, 0);
          if (sim.hitStone || sim.outOfPlay || !sim.crossedHog) continue;
          const err = Math.hypot(sim.endX - 0.0, sim.endZ - 0.0);
          if (err < bestAim.err) bestAim = { aimX: ax, weight: w, sim, err };
        }
      }
      this.aimX = bestAim.aimX;
      this.aimWeight = bestAim.weight;
      this.aimSim = bestAim.sim || simulatePath(this.aimX, normToSpeed(this.aimWeight), 1, this.iceField, this.stones, 0);
      this.rink.updateAimPreview(true, this.aimX, this.aimSim, 'red', 'CALL: SEAM DRAW BUTTON');

      this.rink.setCameraTarget([0, 9.7, 4.25], [0, 0, 1.05], true);
      this.hud.updateScoreboard(this.rules, this.rink.venue);
      this.hud.updateControls({ phase: 'AIM', turn: 1, weightNorm: this.aimWeight, sweepIntensity: 0, memoryBoost: 0.85, canControl: true, turnLabel: '+28% GLIDE • SEAM HOOK', splitSec: 14.5 });
      this.hud.showCallout('LAST ROCK • HAMMER FOR THE WIN', 'END 8 TIED 5–5 • [I] ICE LENS: RIDE SWEPT LANE & FROST SEAM', 99, true);
    } else if (shotName === 'score') {
      this.rules = new MatchRules({ mode: 'full', venueId: 'alpine' });
      Object.assign(this.rules, { end: 8, hammer: 'red', rockIndex: 16, scores: { red: 7, gold: 5 } });
      this.rules.endHistory = [
        { end: 1, red: 1, gold: 0 }, { end: 2, red: 0, gold: 2 }, { end: 3, red: 2, gold: 0 },
        { end: 4, red: 0, gold: 1 }, { end: 5, red: 1, gold: 0 }, { end: 6, red: 0, gold: 2 },
        { end: 7, red: 1, gold: 0 }, { end: 8, red: 2, gold: 0 },
      ];
      this.rink.setVenue('alpine');
      this.iceField.repebble(909);
      this.iceField.stampTrack([{ x: -0.58, z: 5.8 }, { x: -0.38, z: 2.6 }, { x: -0.22, z: 0.25 }], 0.78, 0.34, 0);

      this.stones = [
        createStone(1, 'red', -0.24, 0.14, 0, 0, 1, 8), createStone(2, 'red', 0.34, -0.24, 0, 0, 1, 6),
        createStone(3, 'gold', -0.52, -0.32, 0, 0, -1, 7), createStone(4, 'gold', 0.84, 0.46, 0, 0, -1, 5),
        createStone(5, 'red', -0.98, 0.68, 0, 0, 1, 4), createStone(6, 'gold', 0.14, 2.75, 0, 0, -1, 2),
      ];
      this.rink.syncStones(this.stones);
      const res = scoreEnd(this.stones);
      const redCm = Math.round(res.closestRed * 100), goldCm = Math.round(res.closestGold * 100);
      this.rink.updateCaliper(true, res.measurePair);

      this.rink.setCameraTarget([0.55, 7.9, 2.6], [0.55, 0, -0.05], true);
      this.hud.updateScoreboard(this.rules, this.rink.venue);
      this.hud.updateControls({ phase: 'AIM', turn: 1, weightNorm: 0.45, sweepIntensity: 0, memoryBoost: 0, canControl: false, turnLabel: 'MEASURE VERIFIED', splitSec: 14.4 });
      this.hud.showCallout(`RED SCORES +2! • SHOT ROCK ${redCm}cm`, `BRASS CALIPER VERIFIED • RED ${redCm}cm vs GOLD ${goldCm}cm`, 99, true);
      this.hud.showSummary({
        kicker: 'BONSPIEL CHAMPION • END 8 FINAL',
        title: 'HIGHLAND RED WINS 7–5',
        detail: `Two counting Red stones inside the 4-foot (${redCm}cm & 42cm) out-measure Nordic Gold (${goldCm}cm).`,
        redScore: 7, goldScore: 5, nextLabel: 'NEW BONSPIEL',
      });
    }

    this.iceField.syncTexture();
    this.rink.render(0);
    this.hud.renderRadar(this.stones, this.iceField, this.aimSim, this.rink.camLook.z);
  }

  loop(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;

    if (this.phase === 'SHOT_FROZEN') {
      this.rink.render(0);
      this.hud.renderRadar(this.stones, this.iceField, this.aimSim, this.rink.camLook.z);
      requestAnimationFrame((t) => this.loop(t));
      return;
    }

    this.hud.tickCallout(dt);
    this.iceField.step(dt);

    if (this.phase === 'AIM') {
      if (!this.rules.isHumanTurn) {
        this.aiThinkTimer -= dt;
        if (this.aiThinkTimer <= 0 && this.aiPlan) this.launchStone(this.aiPlan.aimX, this.aiPlan.speed, this.aiPlan.turn);
      }
      this.hud.updateControls({
        phase: 'AIM', turn: this.aimTurn, weightNorm: this.aimWeight, sweepIntensity: 0,
        memoryBoost: this.aimSim ? this.aimSim.avgPolish * 2.2 : 0, canControl: this.rules.isHumanTurn,
        turnLabel: this.rules.isHumanTurn ? (this.aimSim && this.aimSim.maxSeam > 0.14 ? 'SEAM HOOK ACTIVE' : 'YOUR SHOT') : 'AI SKIP THINKING...',
      });
    } else if (this.phase === 'SLIDING') {
      const targetSweep = this.rules.isHumanTurn ? (this.sweepHeld ? 1.0 : 0.0) : decideAiSweep(this.activeStone, this.aiPlan, this.iceField);
      this.sweepIntensity += (targetSweep - this.sweepIntensity) * Math.min(1, dt * 10);

      const events = stepPhysics(this.stones, this.iceField, dt, { stone: this.activeStone, intensity: this.sweepIntensity });
      for (const ev of events) {
        if (ev.type === 'hit') {
          this.sound.playClack(ev.speed);
          this.rink.spawnImpactFX(ev.x, ev.z, ev.speed);
          if (ev.speed > 1.4) this.hud.showCallout(ev.speed > 2.4 ? 'CRISP TAKE-OUT!' : 'GRANITE CONTACT!', `Impact ${ev.speed.toFixed(1)} m/s`, 1.6);
        }
      }

      this.rink.syncStones(this.stones);
      this.rink.updateSweepers(this.activeStone, this.sweepIntensity, dt);
      if (this.activeStone && this.activeStone.trail.length >= 2 && this.sweepIntensity > 0.15) {
        this.rink.setActiveBrushTrail(this.activeStone.trail.slice(-26), this.sweepIntensity);
      } else this.rink.setActiveBrushTrail(null, 0);

      if (this.activeStone && this.activeStone.inPlay && this.cameraMode === 'broadcast') {
        const lookZ = Math.max(0.6, Math.min(11.0, this.activeStone.z)) * 0.52 + 0.45;
        this.rink.setCameraTarget([0, 9.4, lookZ + 3.1], [0, 0, lookZ], false);
      } else this.rink.setCameraTarget([0, 9.6, 4.2], [0, 0, 0.95], false);

      let maxSpd = 0;
      for (const s of this.stones) if (s.inPlay) maxSpd = Math.max(maxSpd, Math.hypot(s.vx, s.vz));
      const boost = this.activeStone ? this.activeStone.memoryBoost : 0;
      this.sound.updateMotion(maxSpd, this.sweepIntensity, boost, dt);

      const liveSplit = this.activeStone && this.activeStone.hogSplitSec
        ? this.activeStone.hogSplitSec : hogToHogSeconds(Math.max(1.8, maxSpd));
      this.hud.updateControls({
        phase: 'SLIDING',
        turn: this.activeStone ? this.activeStone.turn : this.aimTurn,
        weightNorm: this.activeStone ? speedToNorm(Math.hypot(this.activeStone.vx, this.activeStone.vz)) : this.aimWeight,
        sweepIntensity: this.sweepIntensity, memoryBoost: boost, canControl: this.rules.isHumanTurn, splitSec: liveSplit,
      });

      if (!anyStoneMoving(this.stones)) this.finishShot();
    } else if (this.phase === 'MEASURE') {
      this.measureTimer -= dt;
      if (this.measureTimer <= 0) this.presentEndSummary();
    }

    this.rink.render(dt);
    this.hud.renderRadar(this.stones, this.iceField, this.phase === 'AIM' ? this.aimSim : null, this.rink.camLook.z);
    requestAnimationFrame((t) => this.loop(t));
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.__curlingGame = new PebbleMemoryGame();
});
