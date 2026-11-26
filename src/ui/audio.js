// Synthesized acoustic chess sound engine powered by Web Audio API (zero external audio files).

export class ChessAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
  }

  _ensureContext() {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  _woodTap(timeOffset = 0, pitch = 155, crispness = 950, gainPeak = 0.22) {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime + timeOffset;

    // 1. Short wooden body resonance
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(pitch, t);
    osc.frequency.exponentialRampToValueAtTime(pitch * 0.45, t + 0.065);
    oscGain.gain.setValueAtTime(gainPeak, t);
    oscGain.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
    osc.connect(oscGain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.075);

    // 2. Filtered tactile click transient
    const bufferSize = Math.floor(ctx.sampleRate * 0.03);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.22));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(crispness, t);
    filter.Q.setValueAtTime(2.4, t);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(gainPeak * 0.85, t);
    nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.03);

    noise.connect(filter).connect(nGain).connect(ctx.destination);
    noise.start(t);
  }

  _tone(freq, duration, timeOffset = 0, type = 'sine', gainPeak = 0.12) {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime + timeOffset;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(gainPeak, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0008, t + duration);
    osc.connect(g).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + duration + 0.01);
  }

  playMove() {
    this._woodTap(0, 152, 920, 0.2);
  }

  playCapture() {
    this._woodTap(0, 118, 1450, 0.3);
    this._woodTap(0.018, 195, 1850, 0.16);
  }

  playCastle() {
    this._woodTap(0, 150, 900, 0.2);
    this._woodTap(0.085, 178, 1080, 0.18);
  }

  playCheck() {
    this._woodTap(0, 160, 1300, 0.2);
    this._tone(659.25, 0.18, 0.02, 'triangle', 0.11);
    this._tone(880.0, 0.22, 0.06, 'sine', 0.09);
  }

  playPromotion() {
    this._woodTap(0, 165, 1100, 0.2);
    this._tone(523.25, 0.15, 0.02, 'triangle', 0.1);
    this._tone(659.25, 0.16, 0.09, 'triangle', 0.1);
    this._tone(783.99, 0.24, 0.16, 'triangle', 0.12);
  }

  playStart() {
    this._tone(392.0, 0.16, 0, 'triangle', 0.09);
    this._tone(523.25, 0.24, 0.08, 'triangle', 0.1);
  }

  playVictory() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this._tone(n, 0.34, idx * 0.085, 'triangle', 0.12);
    });
  }

  playGameOverNeutral() {
    this._tone(440.0, 0.22, 0, 'sine', 0.09);
    this._tone(349.23, 0.32, 0.12, 'sine', 0.09);
  }

  playHint() {
    this._tone(587.33, 0.14, 0, 'sine', 0.07);
    this._tone(880.0, 0.2, 0.06, 'sine', 0.08);
  }
}
