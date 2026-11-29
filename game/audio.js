// Audio — tiny WebAudio synth for thuds, creaks, boings and pops.
// No audio files: every sound is an oscillator/noise burst made at runtime.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.lastThud = 0;
  }
  ensure() {
    if (!this.ctx) {
      try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { /* no audio */ }
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }
  tone(freq, dur, type, vol, slideTo) {
    if (!this.enabled || !this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(vol || 0.15, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.ctx.destination);
    o.start(t); o.stop(t + dur + 0.02);
  }
  thud(power) {
    const now = performance.now();
    if (now - this.lastThud < 70) return;
    this.lastThud = now;
    const v = Math.min(0.25, 0.04 + power / 2500);
    this.tone(90 + Math.random() * 30, 0.14, 'sine', v, 45);
  }
  creak() {
    this.tone(180 + Math.random() * 80, 0.25, 'sawtooth', 0.04, 120);
  }
  boing() { this.tone(320, 0.22, 'sine', 0.16, 640); }
  pop() { this.tone(500, 0.1, 'square', 0.1, 900); }
  snap() { this.tone(220, 0.08, 'square', 0.14, 90); }
  win() {
    [523, 659, 784, 1047].forEach((f, i) => {
      setTimeout(() => this.tone(f, 0.25, 'triangle', 0.16), i * 110);
    });
  }
  click() { this.tone(700, 0.05, 'square', 0.06); }
}
