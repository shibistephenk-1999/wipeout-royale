// Wipeout Royale 3D — Procedural Game-Show Web Audio Engine

class WipeoutAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.master = null;
    this.noiseBuffer = null;
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.55;
      this.master.connect(this.ctx.destination);
      this._buildNoiseBuffer();
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
  }

  setMuted(flag) {
    this.muted = !!flag;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.55, this.ctx.currentTime, 0.02);
    }
  }

  _buildNoiseBuffer() {
    if (!this.ctx) return;
    const len = this.ctx.sampleRate * 1.5;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
  }

  _ready() {
    if (this.muted) return false;
    if (!this.ctx) this.unlock();
    return !!(this.ctx && this.master && this.ctx.state !== "closed");
  }

  _osc(type, f1, f2, dur, gain = 0.25, delay = 0) {
    if (!this._ready()) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f1, t);
    if (f2 !== f1) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + dur);
    }
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  _noise(dur, filterFreq, q = 1.0, filterType = "bandpass", gain = 0.28, delay = 0) {
    if (!this._ready() || !this.noiseBuffer) return;
    const t = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const flt = this.ctx.createBiquadFilter();
    flt.type = filterType;
    flt.frequency.setValueAtTime(filterFreq, t);
    flt.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(flt);
    flt.connect(g);
    g.connect(this.master);
    src.start(t);
    src.stop(t + dur + 0.03);
  }

  playCountdown(num) {
    if (num > 0) {
      this._osc("triangle", 520, 500, 0.16, 0.28);
      this._osc("sine", 260, 250, 0.16, 0.18);
    } else {
      // Big TV Airhorn GO!
      this._osc("sawtooth", 392, 415, 0.55, 0.22);
      this._osc("sawtooth", 523.25, 554, 0.55, 0.18);
      this._osc("square", 784, 784, 0.45, 0.12);
      this.playCrowdCheer(0.5);
    }
  }

  playJump() {
    this._osc("sine", 210, 540, 0.15, 0.2);
    this._osc("triangle", 150, 320, 0.12, 0.12);
  }

  playDive() {
    this._osc("triangle", 480, 180, 0.18, 0.22);
    this._noise(0.16, 1600, 1.2, "bandpass", 0.18);
  }

  playBoing() {
    // Classic Wipeout Big Red Ball bounce!
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(140, t);
    osc.frequency.exponentialRampToValueAtTime(480, t + 0.12);
    osc.frequency.exponentialRampToValueAtTime(220, t + 0.22);
    osc.frequency.exponentialRampToValueAtTime(390, t + 0.34);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.36, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + 0.44);
    this._osc("triangle", 95, 55, 0.14, 0.25);
  }

  playSlap() {
    // Comic Sucker-Punch / Sweeper Arm WHACK!
    this._osc("sawtooth", 210, 48, 0.24, 0.34);
    this._noise(0.18, 1200, 0.7, "lowpass", 0.42);
    this._osc("square", 640, 190, 0.16, 0.16, 0.03);
  }

  playBonk() {
    // Solid Takeshi's Castle Fake Door BONK!
    this._osc("triangle", 260, 110, 0.18, 0.36);
    this._osc("sine", 145, 70, 0.22, 0.3);
    this._noise(0.08, 600, 2.0, "bandpass", 0.22);
  }

  playDoorSmash() {
    // Breakable styrofoam door SMASH!
    this._noise(0.28, 900, 0.8, "bandpass", 0.38);
    this._noise(0.22, 2400, 1.1, "highpass", 0.24, 0.03);
    this._osc("triangle", 190, 80, 0.16, 0.24);
  }

  playGlassSafe() {
    this._osc("sine", 880, 1320, 0.14, 0.16);
    this._osc("triangle", 1760, 1760, 0.12, 0.08, 0.03);
  }

  playGlassShatter() {
    this._noise(0.35, 3600, 0.9, "highpass", 0.35);
    const freqs = [1800, 2450, 3100, 2100, 2780];
    freqs.forEach((f, i) => {
      this._osc("sine", f, f * 0.72, 0.14, 0.1, i * 0.025);
    });
  }

  playHexTile() {
    this._osc("sine", 540, 390, 0.1, 0.12);
  }

  playSplash(withTrombone = false) {
    // Dramatic lakeside splash!
    this._noise(0.55, 750, 0.6, "lowpass", 0.45);
    this._noise(0.4, 2100, 1.0, "bandpass", 0.28, 0.04);
    this._osc("sine", 190, 62, 0.32, 0.26);
    if (withTrombone) {
      // Hilarious mini "wah-wah" trombone!
      this._osc("sawtooth", 293.66, 277.18, 0.24, 0.13, 0.18);
      this._osc("sawtooth", 261.63, 215.0, 0.38, 0.14, 0.44);
    }
  }

  playCheckpoint() {
    this._osc("triangle", 523.25, 523.25, 0.1, 0.2, 0);
    this._osc("triangle", 659.25, 659.25, 0.1, 0.2, 0.08);
    this._osc("triangle", 783.99, 783.99, 0.18, 0.22, 0.16);
  }

  playBuzzerWin() {
    // Giant Red Championship Buzzer + Fanfare!
    this._osc("sawtooth", 440, 440, 0.22, 0.22, 0);
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this._osc("triangle", n, n, 0.28, 0.22, 0.12 + i * 0.09);
      this._osc("sawtooth", n * 0.5, n * 0.5, 0.28, 0.1, 0.12 + i * 0.09);
    });
    this.playCrowdCheer(0.95);
  }

  playCrowdCheer(duration = 0.8) {
    if (!this._ready()) return;
    this._noise(duration, 1050, 0.9, "bandpass", 0.22);
    this._noise(duration * 0.85, 1900, 1.4, "bandpass", 0.14, 0.06);
  }

  playWarningBeep() {
    this._osc("square", 880, 660, 0.12, 0.14);
  }
}

export const audio = new WipeoutAudio();
