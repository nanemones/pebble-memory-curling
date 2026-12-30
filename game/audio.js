// 100% Procedural Web Audio API synthesizer:
// granite-on-pebble rumble, rhythmic broom swish, resonant granite clack & scoring brass bell.

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.rumbleGain = null; this.rumbleFilter = null;
    this.sweepGain = null; this.sweepFilter = null;
    this.sweepPhase = 0;
  }

  unlock() {
    if (this.muted) return;
    if (!this.ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      this.ctx = new Ctx();
      this.initNodes();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  initNodes() {
    const ctx = this.ctx, len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate), ch = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      last = (last + 0.04 * w) / 1.04;
      ch[i] = last * 2.8 + w * 0.25;
    }

    const mkLoop = (freq, q) => {
      const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
      const flt = ctx.createBiquadFilter(); flt.type = 'bandpass'; flt.frequency.value = freq; flt.Q.value = q;
      const g = ctx.createGain(); g.gain.value = 0;
      src.connect(flt).connect(g).connect(ctx.destination); src.start();
      return [flt, g];
    };
    [this.rumbleFilter, this.rumbleGain] = mkLoop(115, 1.6);
    [this.sweepFilter, this.sweepGain] = mkLoop(1850, 1.4);
  }

  updateMotion(maxSpeed, sweepIntensity, polishLevel, dt) {
    if (!this.ctx || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime, spd = Math.min(1, maxSpeed / 3.4);
    const rVol = spd > 0.02 ? (0.04 + spd * 0.16) * (1 - polishLevel * 0.28) : 0;
    this.rumbleGain.gain.setTargetAtTime(rVol, now, 0.05);
    this.rumbleFilter.frequency.setTargetAtTime(85 + spd * 130 + polishLevel * 45, now, 0.06);

    this.sweepPhase += dt * (11 + sweepIntensity * 11);
    const stroke = 0.45 + 0.55 * Math.abs(Math.sin(this.sweepPhase));
    this.sweepGain.gain.setTargetAtTime(sweepIntensity > 0.04 ? sweepIntensity * stroke * 0.18 : 0, now, 0.03);
    this.sweepFilter.frequency.setTargetAtTime(1450 + stroke * 1200, now, 0.03);
  }

  playClack(impactSpeed = 1.5) {
    if (!this.ctx || this.muted || this.ctx.state !== 'running') return;
    const ctx = this.ctx, now = ctx.currentTime, p = Math.min(1, Math.max(0.18, impactSpeed / 2.8));
    [1180 + Math.random() * 140, 2420 + Math.random() * 240].forEach((f, i) => {
      const osc = ctx.createOscillator(), g = ctx.createGain();
      osc.type = i ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.62, now + 0.09);
      g.gain.setValueAtTime(p * (i ? 0.16 : 0.28), now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
      osc.connect(g).connect(ctx.destination); osc.start(now); osc.stop(now + 0.1);
    });
  }

  playScoreBell(points = 1) {
    if (!this.ctx || this.muted || this.ctx.state !== 'running') return;
    const ctx = this.ctx, now = ctx.currentTime;
    (points >= 2 ? [523.25, 659.25, 783.99] : [523.25, 659.25]).forEach((f, i) => {
      const t = now + i * 0.11, osc = ctx.createOscillator(), g = ctx.createGain();
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.16, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.65);
      osc.connect(g).connect(ctx.destination); osc.start(t); osc.stop(t + 0.68);
    });
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted && this.rumbleGain && this.sweepGain && this.ctx) {
      this.rumbleGain.gain.setValueAtTime(0, this.ctx.currentTime);
      this.sweepGain.gain.setValueAtTime(0, this.ctx.currentTime);
    }
    return this.muted;
  }
}
