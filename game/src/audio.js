// Synthesized sound: every effect is built from oscillators and filtered noise at play time,
// so the game ships no audio files. The context wakes on the first user gesture; until then
// (and in staged screenshot scenes) every call is a silent no-op.

let ctx = null;
let master = null;
let windNode = null;

export function initAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return;
  }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = 0.35;
    master.connect(ctx.destination);
  } catch {
    ctx = null;
  }
}

function tone(freqA, freqB, seconds, type = 'sine', gain = 0.5, delay = 0) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqA, t0);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqB), t0 + seconds);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
  osc.connect(amp).connect(master);
  osc.start(t0);
  osc.stop(t0 + seconds + 0.02);
}

function noiseBurst(seconds, filterFreq, gain = 0.5, delay = 0, type = 'lowpass') {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * seconds));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = filterFreq;
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
  src.connect(filter).connect(amp).connect(master);
  src.start(t0);
}

export const sfx = {
  chop() { noiseBurst(0.08, 900, 0.5); tone(180, 90, 0.07, 'triangle', 0.25); },
  mine() { noiseBurst(0.06, 2400, 0.4, 0, 'highpass'); tone(320, 160, 0.05, 'square', 0.12); },
  gather() { tone(520, 760, 0.09, 'sine', 0.3); tone(760, 980, 0.08, 'sine', 0.2, 0.06); },
  eat() { noiseBurst(0.12, 500, 0.3); tone(240, 180, 0.1, 'sine', 0.2, 0.05); },
  drink() { tone(300, 520, 0.16, 'sine', 0.25); },
  craft() { tone(660, 660, 0.05, 'square', 0.15); tone(660, 660, 0.05, 'square', 0.15, 0.12); noiseBurst(0.05, 1500, 0.2, 0.22); },
  build() { noiseBurst(0.16, 300, 0.6); tone(120, 70, 0.16, 'triangle', 0.4); },
  hurt() { tone(220, 110, 0.18, 'sawtooth', 0.3); },
  swing() { noiseBurst(0.09, 1800, 0.18, 0, 'bandpass'); },
  kill() { tone(340, 60, 0.3, 'triangle', 0.35); noiseBurst(0.2, 400, 0.3); },
  discover() { tone(587, 587, 0.1, 'sine', 0.25); tone(880, 880, 0.14, 'sine', 0.25, 0.09); },
  achieve() { tone(523, 523, 0.09, 'triangle', 0.3); tone(659, 659, 0.09, 'triangle', 0.3, 0.09); tone(784, 1046, 0.16, 'triangle', 0.3, 0.18); },
  goal() { tone(440, 660, 0.12, 'sine', 0.3); tone(660, 880, 0.14, 'sine', 0.25, 0.1); },
  thunder() { noiseBurst(1.1, 160, 0.8); noiseBurst(0.5, 90, 0.6, 0.15); },
  growl() { tone(82, 65, 0.5, 'sawtooth', 0.22); tone(90, 70, 0.4, 'sawtooth', 0.15, 0.1); },
  sleep() { tone(392, 392, 0.2, 'sine', 0.2); tone(330, 330, 0.2, 'sine', 0.2, 0.2); tone(262, 262, 0.3, 'sine', 0.2, 0.4); },
  splash() { noiseBurst(0.25, 1200, 0.3); },
  sting() { tone(1200, 900, 0.08, 'square', 0.15); tone(1200, 900, 0.08, 'square', 0.15, 0.12); },
};

/** A soft wind bed whose gain follows the weather's wind; started once, on first gesture. */
export function setWindLevel(level) {
  if (!ctx) return;
  if (!windNode) {
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let v = 0;
    for (let i = 0; i < len; i += 1) {
      v = v * 0.98 + (Math.random() * 2 - 1) * 0.02; // brownish, gusty
      data[i] = v * 8;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    windNode = ctx.createGain();
    windNode.gain.value = 0;
    src.connect(filter).connect(windNode).connect(master);
    src.start();
  }
  windNode.gain.setTargetAtTime(level * 0.14, ctx.currentTime, 0.8);
}
