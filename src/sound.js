// Rich Balatro-inspired Web Audio API synthesizer with mobile gesture unlock

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.noiseBuf = null;
    this.lastPlayedAt = new Map();
    this.pendingTimers = new Set();
    this.setupUnlock();
  }

  canPlay(key, minGapMs = 220) {
    if (this.muted) return false;
    const now = performance.now ? performance.now() : Date.now();
    const prev = this.lastPlayedAt.get(key) || 0;
    if (now - prev < minGapMs) return false;
    this.lastPlayedAt.set(key, now);
    return true;
  }

  cancelPending() {
    for (const id of this.pendingTimers) {
      clearTimeout(id);
    }
    this.pendingTimers.clear();
  }

  setupUnlock() {
    if (typeof window === 'undefined') return;
    const unlock = () => {
      const ctx = this.ensureCtx(true);
      if (ctx && ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('touchstart', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
  }

  ensureCtx(force = false) {
    if (this.muted && !force) return null;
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

  getNoiseBuffer(ctx) {
    if (this.noiseBuf) return this.noiseBuf;
    const length = Math.floor(ctx.sampleRate * 0.25);
    const buf = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuf = buf;
    return buf;
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
  }

  tone({ freq = 440, endFreq = null, duration = 0.1, type = 'triangle', gain = 0.18, delay = 0 }) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), now + duration);
    }
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(gain, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  noise({ filterFreq = 1600, q = 1.4, duration = 0.08, gain = 0.14, delay = 0 }) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.Q.setValueAtTime(q, now);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(gain, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    src.connect(filter);
    filter.connect(g);
    g.connect(ctx.destination);
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  _emitChip() {
    this.tone({ freq: 1850, endFreq: 2100, duration: 0.055, type: 'sine', gain: 0.16 });
    this.tone({ freq: 2480, endFreq: 2220, duration: 0.065, type: 'triangle', gain: 0.14, delay: 0.038 });
    this.tone({ freq: 3120, endFreq: 2880, duration: 0.05, type: 'sine', gain: 0.09, delay: 0.075 });
  }

  playButton() {
    if (!this.canPlay('button', 80)) return;
    this.tone({ freq: 580, endFreq: 420, duration: 0.055, type: 'square', gain: 0.09 });
  }

  playCardFlip() {
    if (!this.canPlay('card', 140)) return;
    this.noise({ filterFreq: 2400, q: 1.2, duration: 0.065, gain: 0.22 });
    this.tone({ freq: 720, endFreq: 1320, duration: 0.065, type: 'triangle', gain: 0.16 });
    this.tone({ freq: 380, endFreq: 220, duration: 0.045, type: 'sine', gain: 0.1, delay: 0.02 });
  }

  playDealCascade(count = 3) {
    if (!this.canPlay('deal', 320)) return;
    this.cancelPending();
    for (let i = 0; i < count; i++) {
      const d = i * 0.085;
      this.noise({ filterFreq: 2200 + i * 220, q: 1.3, duration: 0.06, gain: 0.18, delay: d });
      this.tone({ freq: 640 + i * 110, endFreq: 1100 + i * 120, duration: 0.06, type: 'triangle', gain: 0.14, delay: d });
    }
  }

  playChip() {
    if (!this.canPlay('chip', 220)) return;
    this._emitChip();
  }

  playCheck() {
    if (!this.canPlay('check', 240)) return;
    this.tone({ freq: 210, endFreq: 95, duration: 0.075, type: 'sine', gain: 0.26 });
    this.noise({ filterFreq: 520, q: 1.8, duration: 0.04, gain: 0.14 });
    this.tone({ freq: 235, endFreq: 105, duration: 0.075, type: 'sine', gain: 0.22, delay: 0.1 });
    this.noise({ filterFreq: 560, q: 1.8, duration: 0.04, gain: 0.12, delay: 0.1 });
  }

  playFold() {
    if (!this.canPlay('fold', 240)) return;
    this.noise({ filterFreq: 1100, q: 0.9, duration: 0.12, gain: 0.15 });
    this.tone({ freq: 340, endFreq: 130, duration: 0.15, type: 'triangle', gain: 0.14 });
  }

  playRaise() {
    if (!this.canPlay('raise', 240)) return;
    this._emitChip();
    this.tone({ freq: 440, endFreq: 659.25, duration: 0.095, type: 'square', gain: 0.11, delay: 0.03 });
    this.tone({ freq: 659.25, endFreq: 987.77, duration: 0.14, type: 'triangle', gain: 0.16, delay: 0.09 });
  }

  playAllIn() {
    if (!this.canPlay('allin', 320)) return;
    this.tone({ freq: 140, endFreq: 55, duration: 0.28, type: 'sawtooth', gain: 0.2 });
    const notes = [330, 440, 554.37, 659.25, 880, 1108.73];
    notes.forEach((f, idx) => {
      this.tone({
        freq: f,
        endFreq: f * 1.04,
        duration: 0.2,
        type: 'sawtooth',
        gain: 0.1,
        delay: idx * 0.045,
      });
    });
  }

  playYourTurn() {
    if (!this.canPlay('your_turn', 400)) return;
    this.tone({ freq: 659.25, endFreq: 665, duration: 0.09, type: 'triangle', gain: 0.16 });
    this.tone({ freq: 880, endFreq: 890, duration: 0.16, type: 'triangle', gain: 0.18, delay: 0.08 });
  }

  playTimebank() {
    if (!this.canPlay('timebank', 280)) return;
    this.tone({ freq: 587.33, endFreq: 783.99, duration: 0.09, type: 'triangle', gain: 0.16 });
    this.tone({ freq: 880, endFreq: 1174.66, duration: 0.14, type: 'sine', gain: 0.17, delay: 0.085 });
  }

  playTimeoutWarn() {
    if (!this.canPlay('timeout_warn', 850)) return;
    this.tone({ freq: 920, endFreq: 860, duration: 0.075, type: 'triangle', gain: 0.12 });
  }

  playWishCard() {
    if (!this.canPlay('wish', 300)) return;
    const notes = [523.25, 739.99, 880, 1174.66, 1567.98];
    notes.forEach((f, idx) => {
      this.tone({
        freq: f,
        endFreq: f * 1.02,
        duration: 0.24,
        type: idx % 2 === 0 ? 'sine' : 'triangle',
        gain: 0.15,
        delay: idx * 0.055,
      });
    });
    this.noise({ filterFreq: 3800, q: 2.2, duration: 0.18, gain: 0.1, delay: 0.05 });
  }

  playWishFail() {
    if (!this.canPlay('wish_fail', 300)) return;
    this.tone({ freq: 440, endFreq: 210, duration: 0.18, type: 'sawtooth', gain: 0.14 });
    this.tone({ freq: 277.18, endFreq: 110, duration: 0.28, type: 'sawtooth', gain: 0.16, delay: 0.12 });
    this.noise({ filterFreq: 1800, q: 0.9, duration: 0.18, gain: 0.18, delay: 0.08 });
  }

  playWin() {
    if (!this.canPlay('win', 450)) return;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
    notes.forEach((f, idx) => {
      this.tone({
        freq: f,
        endFreq: f * 1.01,
        duration: idx === notes.length - 1 ? 0.42 : 0.14,
        type: 'triangle',
        gain: 0.18,
        delay: idx * 0.07,
      });
    });
    const tid = setTimeout(() => {
      this.pendingTimers.delete(tid);
      this._emitChip();
    }, 240);
    this.pendingTimers.add(tid);
  }

  playDiceRoll() {
    if (!this.canPlay('dice_roll', 350)) return;
    const offsets = [0, 0.065, 0.135, 0.215, 0.305, 0.41, 0.53];
    offsets.forEach((delay, idx) => {
      const pitch = 780 + (idx % 3) * 190 + idx * 35;
      this.tone({
        freq: pitch,
        endFreq: pitch * 0.62,
        duration: 0.045,
        type: 'triangle',
        gain: 0.13,
        delay,
      });
      this.noise({
        filterFreq: 2600 + idx * 140,
        q: 1.8,
        duration: 0.032,
        gain: 0.12,
        delay,
      });
    });
  }

  playDiceWin() {
    if (!this.canPlay('dice_win', 350)) return;
    const notes = [587.33, 880, 1174.66, 1479.98, 1760];
    notes.forEach((f, idx) => {
      this.tone({
        freq: f,
        endFreq: f * 1.015,
        duration: idx === notes.length - 1 ? 0.34 : 0.12,
        type: idx % 2 === 0 ? 'triangle' : 'sine',
        gain: 0.17,
        delay: idx * 0.055,
      });
    });
  }
}

export const sfx = new SoundEngine();
