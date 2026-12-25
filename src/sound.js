// Todo el sonido sale de la tele y se genera aquí, sin archivos. Los navegadores lo bloquean
// hasta que alguien pulsa algo, así que la sala invita a pulsar OK.
let ctx = null, out = null, song = null, songAt = 0, songStep = 0, quiet = false;

function plug(target) {
  ctx = target;
  const comp = ctx.createDynamicsCompressor();
  out = ctx.createGain(); out.gain.value = quiet ? 0 : 0.8;
  out.connect(comp); comp.connect(ctx.destination);
}
export function unlock() {
  try {
    if (!ctx) {
      plug(new (window.AudioContext || window.webkitAudioContext)());
      setInterval(schedule, 100);
    }
    if (ctx.state === 'suspended') ctx.resume();
  } catch (e) { ctx = null; }
}
export const audible = () => !!ctx && ctx.state === 'running';
export function mute(on) { quiet = on; if (out) out.gain.value = on ? 0 : 0.8; }

const hz = (n) => 440 * Math.pow(2, (n - 69) / 12);
// Nota MIDI con ataque corto y caída suave.
function note(n, at, len, type, vol, bend) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(hz(n), at);
  if (bend) o.frequency.exponentialRampToValueAtTime(hz(n + bend), at + len);
  g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  o.connect(g); g.connect(out); o.start(at); o.stop(at + len + 0.02);
}
let noise = null;
function hiss(at, len, vol, freq) {
  if (!noise) { noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noise; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 0.8;
  g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  s.connect(f); f.connect(g); g.connect(out); s.start(at, Math.random() * 0.5, len + 0.02);
}

// ---------- Música: bucles de 16 semicorcheas sobre cuatro acordes ----------
const CHORDS = [[45, 60, 64, 69], [41, 60, 65, 69], [48, 60, 64, 67], [43, 59, 62, 67]];
const SONGS = {
  lobby: { bpm: 100, bass: '0..0..0...0.0...', pluck: '..1.2..3..2.1...', hat: '..x...x...x...x.' },
  talk: { bpm: 104, bass: '0.....0.0.......', pluck: '....1.......2...', hat: '....x.......x...' },
  vote: { bpm: 126, bass: '0.0.0.0.0.0.0.0.', pluck: '3..2..1.3..2..1.', hat: 'x...x...x...x.x.' },
};
export function music(name) {
  if (song === name) return;
  song = name || null; songStep = 0; songAt = 0;
}
function schedule() {
  if (!song || !audible() || quiet) { songAt = 0; return; }
  const now = ctx.currentTime;
  if (songAt < now) songAt = now + 0.05;
  score(now + 0.35);
}
// Escribe la música que falta hasta el segundo `end`.
function score(end) {
  const s = SONGS[song], len = 60 / s.bpm / 4;
  while (songAt < end) {
    const chord = CHORDS[Math.floor(songStep / 16) % 4], i = songStep % 16;
    if (s.bass[i] !== '.') note(chord[0], songAt, 0.22, 'triangle', 0.2);
    if (s.pluck[i] !== '.') note(chord[Number(s.pluck[i])], songAt, 0.28, 'triangle', 0.07);
    if (s.hat[i] === 'x') hiss(songAt, 0.04, 0.035, 7000);
    songAt += len; songStep++;
  }
}

export const EFFECTS = {
  tick: (t) => note(81, t, 0.09, 'square', 0.13),
  open: (t) => { note(64, t, 0.16, 'triangle', 0.22); note(71, t + 0.1, 0.25, 'triangle', 0.22); },
  vote: (t) => { [72, 76, 79].forEach((n, i) => note(n, t + i * 0.09, 0.22, 'triangle', 0.26)); },
  go: (t) => { note(76, t, 0.5, 'square', 0.1); note(83, t, 0.5, 'triangle', 0.25); hiss(t, 0.25, 0.12, 3000); },
  gong: (t) => { note(45, t, 1.4, 'triangle', 0.4); note(52, t, 1.1, 'sine', 0.25); },
  roll: (t) => { for (let i = 0; i < 40; i++) hiss(t + i * 0.08, 0.07, 0.1 + i * 0.008, 260 + i * 6); },
  fall: (t) => { [67, 63, 60, 55].forEach((n, i) => note(n, t + i * 0.13, 0.3, 'sawtooth', 0.09)); },
  calm: (t) => { note(69, t, 0.2, 'triangle', 0.22); note(69, t + 0.22, 0.35, 'triangle', 0.22); },
  good: (t) => { [60, 64, 67, 72].forEach((n, i) => note(n, t + i * 0.08, 0.35, 'triangle', 0.24)); },
  win: (t) => { [60, 64, 67, 72, 67, 72, 76].forEach((n, i) => note(n, t + i * 0.13, i === 6 ? 0.9 : 0.25, 'triangle', 0.28)); [48, 55, 60].forEach((n) => note(n, t + 0.78, 1.2, 'triangle', 0.16)); },
  splash: (t) => { hiss(t, 0.22, 0.3, 1400); note(79, t, 0.14, 'triangle', 0.2); },
};
let pops = 0;
export function play(name) {
  if (!audible() || quiet) return;
  // Cada llegada suena un poco más aguda que la anterior.
  if (name === 'pop') { note(60 + [0, 2, 4, 7, 9, 12][pops++ % 6], ctx.currentTime, 0.18, 'triangle', 0.26, 5); return; }
  if (EFFECTS[name]) EFFECTS[name](ctx.currentTime + 0.01);
}

// Para exportar los vídeos: graba la música y los efectos de [segundo, nombre] sin que suenen.
export function record(offline, name, cues) {
  plug(offline); music(name); songAt = 0.05; score(offline.length / offline.sampleRate - 0.5);
  cues.forEach((c) => (c[1] === 'pop' ? note(72, c[0], 0.18, 'triangle', 0.26, 5) : EFFECTS[c[1]](c[0])));
  return offline.startRendering();
}
