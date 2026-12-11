// Kevyet ääniefektit Web Audio -syntetisaattorilla (ei äänitiedostoja).
let ctx: AudioContext | null = null;
let enabled = localStorage.getItem('aurora_sound') !== 'off';

export const sound = {
  get enabled() { return enabled; },
  toggle() { enabled = !enabled; localStorage.setItem('aurora_sound', enabled ? 'on' : 'off'); return enabled; },
  tick() { tone(1200, 0.03, 'square', 0.03); },
  click() { tone(520, 0.06, 'triangle', 0.08); },
  chip() { tone(880, 0.05, 'sine', 0.08); tone(1320, 0.05, 'sine', 0.05, 0.03); },
  card() { noise(0.06, 0.08); },
  stop() { tone(220, 0.08, 'triangle', 0.1); },
  lose() { tone(300, 0.15, 'sine', 0.06); tone(220, 0.2, 'sine', 0.06, 0.12); },
  win(big = false) {
    const notes = big ? [523, 659, 784, 1047, 1319] : [659, 784, 1047];
    notes.forEach((f, i) => tone(f, 0.18, 'triangle', 0.09, i * 0.09));
  },
};

function ac() {
  if (!ctx) ctx = new AudioContext();
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function tone(freq: number, dur: number, type: OscillatorType, vol: number, delay = 0) {
  if (!enabled) return;
  try {
    const c = ac();
    const t = c.currentTime + delay;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(c.destination);
    o.start(t); o.stop(t + dur + 0.02);
  } catch { /* ääni ei ole saatavilla */ }
}

function noise(dur: number, vol: number) {
  if (!enabled) return;
  try {
    const c = ac();
    const buf = c.createBuffer(1, Math.floor(c.sampleRate * dur), c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    const s = c.createBufferSource();
    const g = c.createGain();
    g.gain.value = vol; s.buffer = buf;
    const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 2000;
    s.connect(f).connect(g).connect(c.destination);
    s.start();
  } catch { /* ääni ei ole saatavilla */ }
}
