// Authentic Black-Enamel & Brass Curling Club Hang-Board Scoreboard,
// Full-Sheet Radar, Hog-to-Hog Split Clock, Olympic Shot Execution % & 16-Puzzle Menu.

import { SHEET_HALF_W, SHEET_MIN_Z, SHEET_LEN } from './iceField.js';
import {
  TEE_Z, BACK_LINE_Z, HOG_FAR_Z, DELIVERY_Z,
  HOUSE_R12, HOUSE_R8, HOUSE_R4, BUTTON_R,
  normToSpeed, weightLabelForNorm, hogToHogSeconds,
} from './physics.js';
import { CHALLENGES } from './rules.js';
import { VENUES, VENUE_ORDER } from './venues.js';

const $ = (id) => document.getElementById(id);

export class HudController {
  constructor(callbacks) {
    this.cb = callbacks;
    this.el = {
      end: $('hud-end'), fgz: $('hud-fgz'), venue: $('hud-venue'), split: $('hud-split'), exec: $('hud-exec'),
      endNums: $('hb-end-nums'), cardsRed: $('hb-cards-red'), cardsGold: $('hb-cards-gold'),
      scoreRed: $('score-red'), scoreGold: $('score-gold'),
      hammerRed: $('hammer-red'), hammerGold: $('hammer-gold'),
      pipsRed: $('pips-red'), pipsGold: $('pips-gold'),
      rowRed: $('hb-row-red'), rowGold: $('hb-row-gold'),
      callout: $('callout'), calloutTitle: $('callout-title'), calloutSub: $('callout-sub'),
      radar: $('radar-canvas'),
      weightReadout: $('hud-weight-readout'), weightSlider: $('weight-slider'), weightZones: $('weight-zones'),
      sweepLabel: $('hud-sweep-label'), sweepFill: $('sweep-meter-fill'),
      btnOutTurn: $('btn-outturn'), btnInTurn: $('btn-inturn'),
      btnDeliver: $('btn-deliver'), btnSweep: $('btn-sweep'),
      btnLens: $('btn-lens'), btnCam: $('btn-cam'), btnMute: $('btn-mute'), btnMenu: $('btn-menu'),
      summaryCard: $('summary-card'), sumKicker: $('sum-kicker'), sumTitle: $('sum-title'),
      sumDetail: $('sum-detail'), sumScores: $('sum-scores'),
      btnNextEnd: $('btn-next-end'), btnReplayMenu: $('btn-replay-menu'),
      menuOverlay: $('menu-overlay'), venuePicker: $('venue-picker'), challengeList: $('challenge-list'),
    };
    this.radarCtx = this.el.radar.getContext('2d');
    this.calloutTimer = 0;
    this.selectedVenue = 'highland';
    this.bindEvents();
    this.populateMenu();
  }

  bindEvents() {
    this.el.btnInTurn.addEventListener('click', () => this.cb.onSetTurn(1));
    this.el.btnOutTurn.addEventListener('click', () => this.cb.onSetTurn(-1));
    this.el.weightSlider.addEventListener('input', (e) => this.cb.onSetWeight(parseFloat(e.target.value)));
    this.el.weightZones.querySelectorAll('.wz-btn').forEach((b) =>
      b.addEventListener('click', () => this.cb.onSetWeight(parseFloat(b.dataset.norm)))
    );
    this.el.btnDeliver.addEventListener('click', () => this.cb.onDeliver());
    this.el.btnSweep.addEventListener('pointerdown', (e) => { e.preventDefault(); this.cb.onSweepHold(true); });
    window.addEventListener('pointerup', () => this.cb.onSweepHold(false));
    this.el.btnSweep.addEventListener('pointerleave', () => this.cb.onSweepHold(false));
    this.el.btnLens.addEventListener('click', () => this.cb.onToggleLens());
    this.el.btnCam.addEventListener('click', () => this.cb.onToggleCamera());
    this.el.btnMute.addEventListener('click', () => { this.el.btnMute.textContent = this.cb.onToggleMute() ? 'MUTE' : 'SFX'; });
    this.el.btnMenu.addEventListener('click', () => this.showMenu(true));
    this.el.btnNextEnd.addEventListener('click', () => this.cb.onNextEnd());
    this.el.btnReplayMenu.addEventListener('click', () => { this.hideSummary(); this.showMenu(true); });
    document.querySelectorAll('.mode-btn').forEach((b) =>
      b.addEventListener('click', () => { this.showMenu(false); this.cb.onStartMatch(b.dataset.mode, this.selectedVenue); })
    );
  }

  populateMenu() {
    this.el.venuePicker.innerHTML = '';
    for (const id of VENUE_ORDER) {
      const v = VENUES[id];
      const btn = document.createElement('button');
      btn.className = `venue-btn${id === this.selectedVenue ? ' selected' : ''}`;
      btn.innerHTML = `${v.short}<span style="font-size:9px;opacity:0.8;display:block">${v.iceProfile}</span>`;
      btn.title = v.subtitle;
      btn.addEventListener('click', () => {
        this.selectedVenue = id;
        this.el.venuePicker.querySelectorAll('.venue-btn').forEach((b) => b.classList.remove('selected'));
        btn.classList.add('selected');
        this.cb.onPreviewVenue(id);
      });
      this.el.venuePicker.appendChild(btn);
    }
    this.el.challengeList.innerHTML = '';
    CHALLENGES.forEach((ch, idx) => {
      const btn = document.createElement('button');
      btn.className = 'chal-btn';
      btn.innerHTML = `<strong>${idx + 1}. ${ch.name}</strong><span>${ch.goalText}</span>`;
      btn.addEventListener('click', () => { this.showMenu(false); this.cb.onStartChallenge(idx); });
      this.el.challengeList.appendChild(btn);
    });
  }

  showMenu(visible) { this.el.menuOverlay.classList.toggle('hidden', !visible); }
  setLensActive(on) { this.el.btnLens.classList.toggle('active', on); }

  updateScoreboard(rules, venue) {
    const cols = Math.max(rules.totalEnds, rules.end, 8);
    this.el.end.textContent = rules.mode === 'challenge' ? `PUZZLE ${rules.challengeIndex + 1}/16` : `${rules.end} / ${rules.totalEnds}`;
    this.el.fgz.classList.toggle('hidden', !rules.isFreeGuardZoneActive);
    this.el.venue.textContent = venue.short;
    this.el.exec.textContent = `EXEC ${rules.avgExecution('red')}%`;
    this.el.hammerRed.classList.toggle('hidden', rules.hammer !== 'red');
    this.el.hammerGold.classList.toggle('hidden', rules.hammer !== 'gold');
    this.el.rowRed.classList.toggle('active-turn', rules.currentTeam === 'red');
    this.el.rowGold.classList.toggle('active-turn', rules.currentTeam === 'gold');

    let hdr = '', red = '', gold = '';
    for (let e = 1; e <= cols; e++) {
      hdr += `<span class="end-card hdr">${e}</span>`;
      const rec = rules.endHistory.find((h) => h.end === e);
      if (rec) { red += `<span class="end-card">${rec.red}</span>`; gold += `<span class="end-card">${rec.gold}</span>`; }
      else if (e === rules.end) { red += '<span class="end-card current">•</span>'; gold += '<span class="end-card current">•</span>'; }
      else { red += '<span class="end-card empty"></span>'; gold += '<span class="end-card empty"></span>'; }
    }
    this.el.endNums.innerHTML = hdr; this.el.cardsRed.innerHTML = red; this.el.cardsGold.innerHTML = gold;
    this.el.scoreRed.textContent = String(rules.scores.red);
    this.el.scoreGold.textContent = String(rules.scores.gold);

    const rem = rules.rocksRemaining;
    const pips = (team, n) => Array.from({ length: 8 }, (_, i) => `<span class="rock-pip ${team}${i >= n ? ' used' : ''}"></span>`).join('');
    this.el.pipsRed.innerHTML = pips('red', rem.red);
    this.el.pipsGold.innerHTML = pips('gold', rem.gold);
  }

  updateControls({ phase, turn, weightNorm, sweepIntensity, memoryBoost, canControl, turnLabel, splitSec }) {
    this.el.btnInTurn.classList.toggle('active', turn > 0);
    this.el.btnOutTurn.classList.toggle('active', turn < 0);
    this.el.weightSlider.value = String(weightNorm);

    const label = weightLabelForNorm(weightNorm);
    const estSplit = splitSec ?? hogToHogSeconds(normToSpeed(weightNorm));
    this.el.weightReadout.textContent = `${label} • ${estSplit.toFixed(1)}s SPLIT`;
    this.el.split.textContent = `${estSplit.toFixed(1)}s • ${label}`;

    let best = null, diff = 99;
    this.el.weightZones.querySelectorAll('.wz-btn').forEach((b) => {
      b.classList.remove('active');
      const d = Math.abs(parseFloat(b.dataset.norm) - weightNorm);
      if (d < diff) { diff = d; best = b; }
    });
    if (best) best.classList.add('active');

    const sliding = phase === 'SLIDING';
    this.el.btnDeliver.classList.toggle('hidden', sliding);
    this.el.btnSweep.classList.toggle('hidden', !sliding);
    this.el.btnDeliver.disabled = !canControl || phase !== 'AIM';

    const pct = Math.round(Math.max(sweepIntensity, memoryBoost * 0.85) * 100);
    this.el.sweepFill.style.width = `${Math.min(100, pct)}%`;
    this.el.sweepLabel.textContent = sliding
      ? (sweepIntensity > 0.72 ? 'HARD SWEEP!' : sweepIntensity > 0.2 ? 'SWEEPING • POLISHING' : memoryBoost > 0.22 ? 'PEBBLE LANE BOOST!' : 'CLEAN ICE')
      : (turnLabel || (memoryBoost > 0.1 ? 'PEBBLE LANE READY' : 'READY'));
  }

  showCallout(title, sub = '', duration = 2.6, sticky = false) {
    this.el.calloutTitle.textContent = title;
    this.el.calloutSub.textContent = sub;
    this.el.callout.classList.remove('hidden');
    this.calloutTimer = sticky ? 9999 : duration;
  }

  tickCallout(dt) {
    if (this.calloutTimer > 0 && this.calloutTimer < 9000) {
      this.calloutTimer -= dt;
      if (this.calloutTimer <= 0) this.el.callout.classList.add('hidden');
    }
  }

  showSummary({ kicker, title, detail, redScore, goldScore, nextLabel = 'NEXT END' }) {
    this.el.sumKicker.textContent = kicker;
    this.el.sumTitle.textContent = title;
    this.el.sumDetail.textContent = detail;
    this.el.sumScores.innerHTML = `<div class="sum-team red"><span>HIGHLAND RED</span><strong>${redScore}</strong></div><div class="sum-team gold"><span>NORDIC GOLD</span><strong>${goldScore}</strong></div>`;
    this.el.btnNextEnd.textContent = nextLabel;
    this.el.summaryCard.classList.remove('hidden');
  }

  hideSummary() { this.el.summaryCard.classList.add('hidden'); }

  renderRadar(stones, iceField, aimSim = null, camFocusZ = 1.0) {
    const ctx = this.radarCtx, W = this.el.radar.width, H = this.el.radar.height;
    const toX = (x) => ((x + SHEET_HALF_W) / (SHEET_HALF_W * 2)) * W;
    const toY = (z) => ((z - SHEET_MIN_Z) / SHEET_LEN) * H;
    const sx = W / (SHEET_HALF_W * 2), sy = H / SHEET_LEN;

    ctx.fillStyle = '#e7f2f8'; ctx.fillRect(0, 0, W, H);
    const samples = iceField.getRadarSamples(16, 64), cw = W / samples.cols, ch = H / samples.rows;
    for (let r = 0; r < samples.rows; r++) {
      for (let c = 0; c < samples.cols; c++) {
        const val = samples.values[r * samples.cols + c];
        if (val > 0.06) { ctx.fillStyle = `rgba(38,206,255,${Math.min(0.72, val * 0.78)})`; ctx.fillRect(c * cw, r * ch, cw + 0.5, ch + 0.5); }
      }
    }

    const ring = (rad, fill) => {
      ctx.save(); ctx.translate(toX(0), toY(TEE_Z)); ctx.scale(sx, sy);
      ctx.beginPath(); ctx.arc(0, 0, rad, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill(); ctx.restore();
    };
    ring(HOUSE_R12, '#1e4d88'); ring(HOUSE_R8, '#f5fafd'); ring(HOUSE_R4, '#b62634'); ring(BUTTON_R, '#ffffff');

    ctx.strokeStyle = 'rgba(26,46,68,0.45)'; ctx.lineWidth = 1; ctx.beginPath();
    ctx.moveTo(W * 0.5, 0); ctx.lineTo(W * 0.5, H);
    ctx.moveTo(0, toY(TEE_Z)); ctx.lineTo(W, toY(TEE_Z));
    ctx.moveTo(0, toY(BACK_LINE_Z)); ctx.lineTo(W, toY(BACK_LINE_Z)); ctx.stroke();

    ctx.fillStyle = '#b62634';
    ctx.fillRect(0, toY(HOG_FAR_Z) - 1, W, 2.5); ctx.fillRect(0, toY(DELIVERY_Z) - 1, W, 2);

    if (aimSim && aimSim.points && aimSim.points.length > 1) {
      ctx.strokeStyle = '#ffae00'; ctx.lineWidth = 1.6; ctx.beginPath();
      aimSim.points.forEach((p, i) => (i ? ctx.lineTo(toX(p.x), toY(p.z)) : ctx.moveTo(toX(p.x), toY(p.z))));
      ctx.stroke();
    }

    for (const s of stones) {
      if (!s.inPlay) continue;
      ctx.beginPath(); ctx.arc(toX(s.x), toY(s.z), 3.6, 0, Math.PI * 2);
      ctx.fillStyle = s.team === 'red' ? '#dc2626' : '#e8a917'; ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1; ctx.stroke();
    }

    const top = Math.max(2, toY(camFocusZ - 4.4)), bot = Math.min(H - 2, toY(camFocusZ + 4.6));
    ctx.strokeStyle = 'rgba(223,176,82,0.9)'; ctx.lineWidth = 1.4;
    ctx.strokeRect(2, top, W - 4, bot - top);
  }
}
