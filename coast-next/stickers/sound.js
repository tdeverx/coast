// What vinyl sounds like, made on the spot out of noise and a few tones. Nothing is loaded.
let ctx, out, noise;
export const sound = {
  on: true,
  /** Browsers only let a sound out after a press. */
  wake() {
    if (ctx) { if (ctx.state === 'suspended') void ctx.resume(); return; }
    try { ctx = new AudioContext(); } catch { return; }
    out = ctx.createDynamicsCompressor(); const loud = ctx.createGain(); loud.gain.value = 0.7; out.connect(loud).connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const data = noise.getChannelData(0); for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  },
  hiss(kind, from, to, q, loud, long, late = 0) {
    if (!ctx || !this.on) return; const at = ctx.currentTime + late, source = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
    source.buffer = noise; filter.type = kind; filter.Q.value = q; filter.frequency.setValueAtTime(from, at); filter.frequency.exponentialRampToValueAtTime(to, at + long);
    gain.gain.setValueAtTime(loud, at); gain.gain.exponentialRampToValueAtTime(0.0001, at + long); source.connect(filter).connect(gain).connect(out); source.start(at, Math.random() * 0.7, long + 0.02);
  },
  tone(from, to, loud, long, late = 0) {
    if (!ctx || !this.on) return; const at = ctx.currentTime + late, source = ctx.createOscillator(), gain = ctx.createGain();
    source.frequency.setValueAtTime(from, at); source.frequency.exponentialRampToValueAtTime(to, at + long); gain.gain.setValueAtTime(loud, at); gain.gain.exponentialRampToValueAtTime(0.0001, at + long);
    source.connect(gain).connect(out); source.start(at); source.stop(at + long + 0.02);
  },
  /** The glue letting go, one little bit. */
  tick(hard) { this.hiss('bandpass', 1500 + Math.random() * 1800 + hard * 1200, 900, 1.6, 0.12 + hard * 0.3, 0.018 + Math.random() * 0.03); },
  pop() { this.hiss('bandpass', 1400, 5200, 0.9, 0.55, 0.08); this.tone(320, 720, 0.28, 0.07, 0.02); },
  /** hard: 0 to 1 */
  slap(hard) { this.hiss('lowpass', 5200, 500, 0.4, 0.5 + hard * 0.9, 0.05 + hard * 0.05); this.tone(170, 58, 0.4 + hard * 0.6, 0.12 + hard * 0.05); this.hiss('highpass', 3200, 2600, 0.5, 0.14 * hard, 0.03); },
  pat() { this.hiss('lowpass', 2600, 500, 0.5, 0.3, 0.05); this.tone(140, 80, 0.2, 0.06); },
  bubble() { this.tone(420, 1500, 0.24, 0.055); this.hiss('bandpass', 3800, 2000, 2, 0.16, 0.04); },
  slide() { this.hiss('bandpass', 700, 900, 0.7, 0.07, 0.22); },
};
