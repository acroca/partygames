// Avisos sonoros de la tele. Si el navegador bloquea el audio sin gesto previo, no suenan.
let ctx = null;
export function unlock() {
  try { ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); } catch (e) { ctx = null; }
}
function tone(freq, at, len, type, vol) {
  if (!ctx || ctx.state !== 'running') return;
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
  o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + len);
}
export const sound = {
  tick: () => tone(880, 0, 0.08, 'square', 0.08),
  vote: () => { tone(523, 0, 0.18, 'triangle', 0.3); tone(784, 0.14, 0.3, 'triangle', 0.3); },
  count: () => { for (let i = 0; i < 12; i++) tone(140 + i * 14, i * 0.22, 0.12, 'triangle', 0.25); },
  fall: () => { tone(330, 0, 0.25, 'sawtooth', 0.15); tone(196, 0.2, 0.6, 'sawtooth', 0.15); },
  calm: () => { tone(440, 0, 0.2, 'triangle', 0.25); tone(440, 0.25, 0.3, 'triangle', 0.25); },
  win: () => { [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.13, 0.4, 'triangle', 0.3)); },
};
