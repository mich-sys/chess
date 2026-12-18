// Synthesized Web Audio API sound effects for Atelier Monopoly (zero external audio files).

export class MonopolyAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
  }

  _ensureCtx() {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  _tone(freq, dur, type = 'sine', gainPeak = 0.14, delay = 0, endFreq = null) {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(gainPeak, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  playDiceRoll() {
    for (let i = 0; i < 4; i++) {
      this._tone(160 + i * 35, 0.045, 'triangle', 0.1, i * 0.045, 95);
    }
  }

  playTokenHop(stepIndex = 0) {
    const base = 330 + (stepIndex % 5) * 28;
    this._tone(base, 0.055, 'sine', 0.09, 0, base * 1.15);
  }

  playCash() {
    this._tone(880, 0.11, 'triangle', 0.14, 0);
    this._tone(1318.5, 0.22, 'triangle', 0.16, 0.07);
  }

  playRent() {
    this._tone(392, 0.12, 'sawtooth', 0.07, 0, 293.66);
    this._tone(261.63, 0.2, 'triangle', 0.1, 0.1);
  }

  playBuild() {
    this._tone(220, 0.08, 'square', 0.08, 0, 140);
    this._tone(523.25, 0.14, 'triangle', 0.13, 0.06);
  }

  playCard() {
    this._tone(620, 0.07, 'sine', 0.1, 0, 780);
  }

  playGavel() {
    this._tone(130, 0.09, 'triangle', 0.22, 0, 70);
    this._tone(140, 0.11, 'triangle', 0.22, 0.13, 68);
  }

  playJail() {
    this._tone(293.66, 0.16, 'sawtooth', 0.09, 0);
    this._tone(220, 0.28, 'sawtooth', 0.1, 0.14);
  }

  playVictory() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, idx) => {
      this._tone(f, 0.26, 'triangle', 0.16, idx * 0.11);
    });
  }
}
