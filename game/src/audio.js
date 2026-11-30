// Tiny procedural sound kit: every effect is synthesized with WebAudio oscillators and
// filtered noise — no audio files. Sounds start on the first user gesture (browser policy).

export class SoundKit {
  constructor() {
    this.ctx = null;
    this.master = null;
  }
  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.35;
      this.master.connect(this.ctx.destination);
    } catch { this.ctx = null; }
  }
  tone(freq, dur, type = 'sine', vol = 0.5, slide = 0, delay = 0) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain); gain.connect(this.master);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }
  noise(dur, vol = 0.4, freq = 800, delay = 0) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = freq;
    const gain = this.ctx.createGain();
    gain.gain.value = vol;
    src.connect(filter); filter.connect(gain); gain.connect(this.master);
    src.start(t0);
  }
  play(name) {
    if (!this.ctx) return;
    switch (name) {
      case 'chop': this.noise(0.09, 0.5, 500); this.tone(140, 0.07, 'triangle', 0.3, -60); break;
      case 'mine': this.tone(2100, 0.05, 'square', 0.12); this.noise(0.05, 0.25, 2400); break;
      case 'gather': this.tone(520, 0.08, 'sine', 0.25, 160); break;
      case 'pickup': this.tone(660, 0.07, 'sine', 0.3); this.tone(880, 0.09, 'sine', 0.3, 0, 0.06); break;
      case 'hit': this.noise(0.08, 0.5, 700); this.tone(180, 0.08, 'sawtooth', 0.2, -80); break;
      case 'hurt': this.tone(220, 0.18, 'sawtooth', 0.3, -120); break;
      case 'kill': this.tone(320, 0.12, 'triangle', 0.3, -140); this.tone(160, 0.2, 'triangle', 0.3, -60, 0.08); break;
      case 'craft': this.tone(1200, 0.04, 'square', 0.14); this.tone(1200, 0.04, 'square', 0.14, 0, 0.09); this.tone(1500, 0.06, 'square', 0.16, 0, 0.18); break;
      case 'build': this.noise(0.12, 0.4, 600); this.tone(240, 0.1, 'triangle', 0.3, -40, 0.05); break;
      case 'eat': this.noise(0.07, 0.3, 900); this.noise(0.07, 0.25, 700, 0.12); break;
      case 'drink': this.tone(400, 0.12, 'sine', 0.2, 220); break;
      case 'equip': this.tone(500, 0.06, 'triangle', 0.25, 120); break;
      case 'feat': [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.14, 'triangle', 0.3, 0, i * 0.09)); break;
      case 'day': [880, 990, 1174].forEach((f, i) => this.tone(f, 0.09, 'sine', 0.16, 60, i * 0.13)); break;
      case 'sleep': [392, 330, 262].forEach((f, i) => this.tone(f, 0.22, 'sine', 0.2, 0, i * 0.16)); break;
      case 'cast': this.noise(0.16, 0.16, 3000); break;
      case 'error': this.tone(160, 0.12, 'square', 0.16); break;
      default: break;
    }
  }
}
