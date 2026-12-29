/** Every sound, made on the spot: no files. Nothing is heard before someone has touched the page, which is a rule of the browser. */
let on: AudioContext | undefined, out: GainNode | undefined, hiss: AudioBuffer | undefined, muted = false;
export const hush = (is: boolean) => { muted = is; if (out && on) out.gain.setTargetAtTime(is ? 0 : 0.5, on.currentTime, 0.03); };
/** Call it from a press. */
export function wakeSound() {
  if (on) { if (on.state === 'suspended') void on.resume(); return; }
  try { on = new AudioContext(); } catch { return; }
  out = on.createGain(); out.gain.value = muted ? 0 : 0.5; const soft = on.createDynamicsCompressor(); out.connect(soft).connect(on.destination);
  hiss = on.createBuffer(1, on.sampleRate * 2, on.sampleRate); const data = hiss.getChannelData(0); for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
}
export const endSound = () => { void on?.close(); on = out = hiss = undefined; loop = undefined; };
const shape = (gain: GainNode, at: number, loud: number, rise: number, fall: number) => { gain.gain.setValueAtTime(0.0001, at); gain.gain.exponentialRampToValueAtTime(loud, at + rise); gain.gain.exponentialRampToValueAtTime(0.0001, at + rise + fall); };
function tone(from: number, to: number, long: number, loud: number, { kind = 'sine' as OscillatorType, wait = 0, rise = 0.004 } = {}) {
  if (!on || !out || on.state !== 'running') return; const at = on.currentTime + wait, voice = on.createOscillator(), gain = on.createGain(); voice.type = kind; voice.frequency.setValueAtTime(from, at); voice.frequency.exponentialRampToValueAtTime(Math.max(20, to), at + long); shape(gain, at, loud, rise, long); voice.connect(gain).connect(out); voice.start(at); voice.stop(at + long + rise + 0.05);
}
function air(from: number, to: number, long: number, loud: number, { kind = 'bandpass' as BiquadFilterType, q = 1, wait = 0, rise = 0.004 } = {}) {
  if (!on || !out || !hiss || on.state !== 'running') return; const at = on.currentTime + wait, voice = on.createBufferSource(), pass = on.createBiquadFilter(), gain = on.createGain(); voice.buffer = hiss; voice.loop = true; pass.type = kind; pass.Q.value = q; pass.frequency.setValueAtTime(from, at); pass.frequency.exponentialRampToValueAtTime(Math.max(30, to), at + long); shape(gain, at, loud, rise, long); voice.connect(pass).connect(gain).connect(out); voice.start(at, Math.random()); voice.stop(at + long + rise + 0.05);
}
const some = (from: number, to: number) => from + Math.random() * (to - from);
export const sounds = {
  shake: () => air(some(1800, 2600), 700, 0.09, 0.16),
  drop: () => { tone(some(500, 700), 260, 0.06, 0.1, { kind: 'triangle' }); air(1500, 500, 0.05, 0.08); },
  land: (hard: number) => { tone(some(150, 210), 85, 0.09, 0.2 * hard); air(900, 300, 0.05, 0.1 * hard); },
  clink: () => { const f = some(620, 760); tone(f, f * 0.99, 0.5, 0.12); tone(f * 2.76, f * 2.7, 0.3, 0.06); tone(f * 5.4, f * 5.3, 0.12, 0.03); },
  splash: () => { tone(some(240, 320), some(620, 800), 0.13, 0.4); air(1100, 300, 0.32, 0.32, { q: 0.7 }); tone(180, 420, 0.1, 0.2, { wait: 0.11 }); },
  blip: (heat: number) => { const f = some(150, 330) * (1 + heat * 0.7); tone(f, f * 1.9, 0.06, 0.04 + heat * 0.07); },
  turn: (n: number) => { const f = 196 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16, 19, 21][Math.min(n, 9)]! / 12); tone(f, f, 0.35, 0.13, { kind: 'triangle' }); tone(f * 2, f * 2, 0.2, 0.04); },
  /** There is something in it. The same for good and bad. */
  something: () => { [1318, 1567, 1865, 2489].forEach((f, i) => tone(f, f * 1.01, 0.8, 0.055, { wait: i * 0.07 })); tone(98, 92, 1, 0.16, { kind: 'triangle', rise: 0.1 }); },
  over: () => { air(200, 1400, 1.1, 0.5, { kind: 'lowpass' }); tone(70, 38, 1, 0.5); for (let i = 0; i < 14; i++) tone(some(160, 420), some(400, 900), 0.08, 0.1, { wait: i * 0.06 }); },
  fill: (share: number) => { const f = 220 + share * share * 760; tone(f, f * 1.25, 0.07, 0.09); air(900 + share * 1600, 800, 0.1, 0.07); },
  cork: () => { tone(190, 120, 0.08, 0.35); air(700, 300, 0.06, 0.2); },
  squeak: (pull: number) => { const f = 420 + pull * 620 + some(-40, 40); tone(f, f * 1.18, 0.07, 0.05, { kind: 'sawtooth' }); air(f * 3, f * 3.4, 0.06, 0.05, { q: 6 }); },
  slip: () => { tone(520, 180, 0.2, 0.12, { kind: 'triangle' }); tone(60, 45, 0.7, 0.4); },
  pop: () => { tone(420, 90, 0.1, 0.9); air(2400, 500, 0.09, 0.8, { q: 0.6 }); air(5200, 2600, 1.6, 0.16, { kind: 'highpass', wait: 0.05 }); },
  plain: () => [523, 659, 784].forEach((f, i) => tone(f, f, 0.6, 0.11, { kind: 'triangle', wait: 0.25 + i * 0.08 })),
  rare: () => { [523, 659, 784, 1047, 1319, 1568, 2093].forEach((f, i) => { tone(f, f, 1.4, 0.11, { kind: 'triangle', wait: 0.2 + i * 0.075 }); tone(f * 2.01, f * 2.01, 0.8, 0.035, { wait: 0.2 + i * 0.075 }); }); [262, 392, 523].forEach((f) => tone(f, f, 2.4, 0.09, { kind: 'triangle', wait: 0.75, rise: 0.12 })); },
  cursed: () => { [311, 294, 277, 208].forEach((f, i) => tone(f, f * 0.94, i === 3 ? 1.3 : 0.24, 0.13, { kind: 'triangle', wait: 0.25 + i * 0.22 })); tone(52, 47, 1.8, 0.3, { wait: 0.9, rise: 0.1 }); },
  boing: () => tone(some(160, 200), some(420, 520), 0.16, 0.16),
  keep: () => { tone(300, 160, 0.1, 0.22); tone(1200, 1190, 0.3, 0.05, { wait: 0.03 }); },
};
/** The pot itself: a low rumble that comes up as it gets hotter. */
let loop: { gain: GainNode; pass: BiquadFilterNode } | undefined;
export function rumble(heat: number) {
  if (!on || !out || !hiss || on.state !== 'running') return;
  if (!loop) { const voice = on.createBufferSource(), pass = on.createBiquadFilter(), gain = on.createGain(); voice.buffer = hiss; voice.loop = true; pass.type = 'lowpass'; gain.gain.value = 0; voice.connect(pass).connect(gain).connect(out); voice.start(); loop = { gain, pass }; }
  loop.gain.gain.setTargetAtTime(heat * heat * 0.55, on.currentTime, 0.15); loop.pass.frequency.setTargetAtTime(90 + heat * 360, on.currentTime, 0.15);
}
