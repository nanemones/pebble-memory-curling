// 100% Procedural Web Audio API synthesizer for curling soundscape:
// granite-on-pebble rumble, rhythmic broom swish, sharp granite clack, brass bell & applause.

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.rumbleGain = null;
    this.rumbleFilter = null;
    this.sweepGain = null;
    this.sweepFilter = null;
    this.noiseBuffer = null;
    this.sweepPhase = 0;
  }

  unlock() {
    if (this.muted) return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.initContinuousNodes();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  initContinuousNodes() {
    const ctx = this.ctx;
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.04 * white) / 1.04;
      data[i] = last * 2.8 + white * 0.25;
    }
    this.noiseBuffer = buf;

    // Continuous low granite-on-pebble rumble
    const rumbleSrc = ctx.createBufferSource();
    rumbleSrc.buffer = buf;
    rumbleSrc.loop = true;
    this.rumbleFilter = ctx.createBiquadFilter();
    this.rumbleFilter.type = 'bandpass';
    this.rumbleFilter.frequency.value = 115;
    this.rumbleFilter.Q.value = 1.6;
    this.rumbleGain = ctx.createGain();
    this.rumbleGain.gain.value = 0;
    rumbleSrc.connect(this.rumbleFilter).connect(this.rumbleGain).connect(ctx.destination);
    rumbleSrc.start();

    // Continuous rhythmic broom-on-ice swish
    const sweepSrc = ctx.createBufferSource();
    sweepSrc.buffer = buf;
    sweepSrc.loop = true;
    this.sweepFilter = ctx.createBiquadFilter();
    this.sweepFilter.type = 'bandpass';
    this.sweepFilter.frequency.value = 1850;
    this.sweepFilter.Q.value = 1.4;
    this.sweepGain = ctx.createGain();
    this.sweepGain.gain.value = 0;
    sweepSrc.connect(this.sweepFilter).connect(this.sweepGain).connect(ctx.destination);
    sweepSrc.start();
  }

  /** Update continuous granite glide rumble and rhythmic broom sweeping. */
  updateMotion(maxSpeed, sweepIntensity, polishLevel, dt) {
    if (!this.ctx || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    // Granite rumble drops slightly in roughness on mirror-polished Pebble Memory tracks!
    const normSpd = Math.min(1, maxSpeed / 3.4);
    const rumbleVol = normSpd > 0.02 ? (0.04 + normSpd * 0.16) * (1 - polishLevel * 0.28) : 0;
    this.rumbleGain.gain.setTargetAtTime(rumbleVol, now, 0.05);
    this.rumbleFilter.frequency.setTargetAtTime(85 + normSpd * 130 + polishLevel * 45, now, 0.06);

    // Rhythmic back-and-forth broom swishing
    this.sweepPhase += dt * (11 + sweepIntensity * 11);
    const stroke = 0.45 + 0.55 * Math.abs(Math.sin(this.sweepPhase));
    const swVol = sweepIntensity > 0.04 ? sweepIntensity * stroke * 0.18 : 0;
    this.sweepGain.gain.setTargetAtTime(swVol, now, 0.03);
    this.sweepFilter.frequency.setTargetAtTime(1450 + stroke * 1200, now, 0.03);
  }

  /** Crisp Scottish granite-on-granite clack. */
  playClack(impactSpeed = 1.5) {
    if (!this.ctx || this.muted || this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const power = Math.min(1, Math.max(0.18, impactSpeed / 2.8));

    // Dual resonant ceramic/granite ping + crisp transient click
    const freqs = [1180 + Math.random() * 140, 2420 + Math.random() * 240];
    for (let i = 0; i < freqs.length; i++) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = i === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freqs[i], now);
      osc.frequency.exponentialRampToValueAtTime(freqs[i] * 0.62, now + 0.09);
      gain.gain.setValueAtTime(power * (i === 0 ? 0.28 : 0.16), now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.1);
    }
  }

  /** Warm club brass bell & brief applause on End score. */
  playScoreBell(points = 1) {
    if (!this.ctx || this.muted || this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const notes = points >= 2 ? [523.25, 659.25, 783.99] : [523.25, 659.25];
    notes.forEach((freq, idx) => {
      const t = now + idx * 0.11;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.16, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.65);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.68);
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
