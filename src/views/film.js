// Motor de los vídeos explicativos. Un vídeo es un SVG de 1600 x 700 y una lista de movimientos:
// cada fotograma depende solo del segundo en que está, así que se puede pausar, retomar o exportar.
import { figure } from './face.js';

export const INK = '#20123A', A = '#FF6B4A', B = '#55C1FF', PALE = '#FFF6DC', SUN = '#FFD23F';
export const box = (x, y, w, h, fill, more) => '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + fill + '" ' + (more || '') + '/>';
export const dot = (x, y, r, fill, more) => '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + fill + '" ' + (more || '') + '/>';
export const line = (d, w, color) => '<path d="' + d + '" fill="none" stroke="' + (color || INK) + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"/>';
export const word = (x, y, size, text, fill) => '<text x="' + x + '" y="' + y + '" font-size="' + size + '" fill="' + (fill || INK) + '" text-anchor="middle" font-family="Passion, Impact, sans-serif" font-weight="700">' + text + '</text>';
export const part = (id, inner) => '<g id="f-' + id + '">' + inner + '</g>';

const EASE = {
  out: (p) => 1 - Math.pow(1 - p, 3),
  back: (p) => 1 + 2.7 * Math.pow(p - 1, 3) + 1.7 * Math.pow(p - 1, 2),
  in: (p) => p * p,
  both: (p) => (p < 0.5 ? 2 * p * p : 1 - Math.pow(2 - 2 * p, 2) / 2),
  line: (p) => p,
};
const START = { x: 0, y: 0, s: 1, r: 0, o: 1 };

// `script(f)` se ejecuta una vez y apunta qué hay en escena y qué pasa en cada segundo.
export function film(script) {
  const parts = {}, says = [], cues = [];
  let svg = '', extra = 0;
  const f = {
    // Declara una pieza ya dibujada con part() y dónde empieza.
    at(id, from) { const p = parts[id] = { now: {}, keys: [], waves: [] }; for (const k in START) p.now[k] = from && k in from ? from[k] : START[k]; p.from = Object.assign({}, p.now); },
    add(id, inner, from) { svg += part(id, inner); f.at(id, from); },
    now: (id) => parts[id].now,
    to(t, id, goal, time, ease) { for (const k in goal) { parts[id].keys.push([t, time === undefined ? 0.35 : time, k, goal[k], ease || 'out']); parts[id].now[k] = goal[k]; } },
    wave(t, end, id, k, size, speed) { parts[id].waves.push([t, end, k, size, speed]); },
    say(t, html) { says.push([t, html]); },
    cue(t, name) { cues.push([t, name]); },

    show(t, id, s) { f.to(t, id, { o: 1 }, 0.01); f.to(t, id, { s: s || 1 }, 0.4, 'back'); },
    hide(t, id) { f.to(t, id, { s: 0.01 }, 0.2, 'in'); f.to(t + 0.2, id, { o: 0 }, 0.01); },
    hop(t, id, h) { const y = f.now(id).y; f.to(t, id, { y: y - (h || 45) }, 0.17); f.to(t + 0.17, id, { y }, 0.2, 'in'); },
    // Un personaje con brazos (-ai, -ad), piernas (-pi, -pd), móvil (-m) y nombre.
    person(id, look, name, from, screen) {
      const limb = (k) => part(id + '-' + k, line('M0 0v46', 22, PALE) + line('M0 0v46', 12));
      f.add(id, limb('pi') + limb('pd') + limb('ai') + limb('ad') + '<g transform="scale(2.2) translate(-32 -32)">' + figure(look) + '</g>' +
        part(id + '-h', hug) + (name ? word(0, 142, 34, name) : '') + part(id + '-m', phone(screen || '')), from);
      f.at(id + '-pi', { x: -22, y: 58 }); f.at(id + '-pd', { x: 22, y: 58 });
      f.at(id + '-ai', { x: -60, y: 16, r: 30 }); f.at(id + '-ad', { x: 60, y: 16, r: -30 });
      f.at(id + '-h', { o: 0 }); f.at(id + '-m', { x: 92, y: 26, s: 0.01, o: 0 });
    },
    arms(t, id, angle, time) { f.to(t, id + '-ai', { r: angle }, time); f.to(t, id + '-ad', { r: -angle }, time); },
    cheer(t, id) { f.arms(t, id, 155, 0.2); f.hop(t, id); f.hop(t + 0.42, id, 30); },
    // Tirita abrazándose hasta el segundo `end`.
    shiver(t, end, id) {
      f.to(t, id + '-h', { o: 1 }, 0.01); f.to(end, id + '-h', { o: 0 }, 0.01);
      ['-ai', '-ad'].forEach((k) => { f.to(t, id + k, { o: 0 }, 0.01); f.to(end, id + k, { o: 1 }, 0.01); });
      f.wave(t, end, id, 'x', 7, 9);
    },
    // Bocadillo cuyo pico queda en (x, y).
    bubble(t, end, x, y, text) {
      const id = 'b' + extra++, w = text.length * 17 + 56;
      f.add(id, '<path d="M-14 -34l14 34l18 -34z" fill="' + PALE + '" stroke="' + INK + '" stroke-width="6" stroke-linejoin="round"/>' + box(-w / 2, -104, w, 72, PALE, 'rx="24" stroke="' + INK + '" stroke-width="6"') +
        '<path d="M-10 -38l10 26l13 -26z" fill="' + PALE + '"/>' + word(0, -55, 38, text), { x, y, s: 0.01, o: 0 });
      f.show(t, id); f.hide(end, id);
    },
    // Una ficha que vuela de un sitio a otro.
    throw(t, from, to, inner, stay) {
      const id = 'v' + extra++;
      f.add(id, inner, { x: from[0], y: from[1], s: 0.01, o: 0 });
      f.show(t, id); f.to(t + 0.35, id, { x: to[0], y: to[1] }, 0.6, 'both');
      if (stay) f.hide(stay, id);
    },
    confetti(t) {
      for (let i = 0; i < 44; i++) {
        const id = 'c' + i, w = 0.1 * ((i * 7) % 13);
        f.add(id, box(-8, -13, 16, 26, [A, '#fff', '#B9A2FF', PALE, INK][i % 5]), { x: ((i * 397) % 1600), y: -40, o: 0 });
        f.to(t + w, id, { o: 1 }, 0.01); f.to(t + w, id, { y: 760, r: 500 + (i % 5) * 120 }, 2.6 + (i % 4) * 0.5, 'line');
      }
    },
    // La tele de la escena; sus pantallas son piezas que se encienden y se apagan.
    tv(screens, from) {
      f.add('tv', box(-60, 168, 120, 26, INK) + box(-340, -172, 680, 344, INK, 'rx="22"') + box(-322, -154, 644, 308, PALE) + Object.keys(screens).map((k) => part('tv-' + k, screens[k])).join(''), from || { x: 800, y: 190 });
      Object.keys(screens).forEach((k) => f.at('tv-' + k, { o: 0 }));
    },
    screen(t, k) { for (const id in parts) if (/^tv-/.test(id) && parts[id].now.o && id !== 'tv-' + k) f.to(t, id, { o: 0 }, 0.01); f.to(t, 'tv-' + k, { o: 1 }, 0.01); f.to(t, 'tv', { s: 1.05 }, 0.08); f.to(t + 0.08, 'tv', { s: 1 }, 0.25); },
  };
  script(f);
  for (const id in parts) parts[id].keys.sort((p, q) => p[0] - q[0]);
  return { svg: '<svg class="film" viewBox="0 0 1600 700" aria-hidden="true">' + svg + '</svg>', parts, says, cues };
}

const cold = 'M-104 -44l12 14l-12 14l12 14M104 -44l-12 14l12 14l-12 14', arms = 'M-62 16Q-44 66 36 50M62 16Q44 66 -36 50';
const hug = line(arms, 22, PALE) + line(arms, 12) + line(cold, 7);

export function phone(screen) {
  return box(-37, -62, 74, 124, INK, 'rx="12" stroke="' + PALE + '" stroke-width="5"') + box(-29, -50, 58, 96, PALE) + screen;
}

function place(p, t) {
  const v = Object.assign({}, p.from);
  for (let i = 0; i < p.keys.length && p.keys[i][0] <= t; i++) {
    const [at, time, k, goal, ease] = p.keys[i];
    v[k] = at + time <= t ? goal : v[k] + (goal - v[k]) * EASE[ease]((t - at) / time);
  }
  p.waves.forEach(([at, end, k, size, speed]) => {
    // Entra y sale poco a poco para que no dé un salto.
    if (t > at && t < end) v[k] += size * Math.sin((t - at) * speed * 2 * Math.PI) * Math.min(1, (t - at) * 5, (end - t) * 5);
  });
  return v;
}

// Prepara un vídeo ya puesto en la página. Devuelve la función que lo coloca en el segundo `t`
// y dice qué efectos de sonido tocan desde la vez anterior.
export function mount(movie, root) {
  const els = {}, was = {}, cap = root.querySelector('#cap');
  let last = 0, said = '';
  for (const id in movie.parts) els[id] = root.querySelector('#f-' + id);
  return (t) => {
    for (const id in movie.parts) {
      const v = place(movie.parts[id], t), seen = v.o > 0.01;
      const now = seen ? 'translate(' + v.x.toFixed(1) + ' ' + v.y.toFixed(1) + ') rotate(' + v.r.toFixed(1) + ') scale(' + Math.max(0.01, v.s).toFixed(3) + ')|' + Math.min(1, v.o).toFixed(2) : '';
      if (was[id] === now) continue;
      was[id] = now;
      els[id].style.display = seen ? '' : 'none';
      if (seen) { const [move, o] = now.split('|'); els[id].setAttribute('transform', move); els[id].setAttribute('opacity', o); }
    }
    let html = '';
    movie.says.forEach((s) => { if (s[0] <= t) html = s[1]; });
    if (html !== said) { said = html; cap.innerHTML = html; }
    const due = t - last < 1 ? movie.cues.filter((c) => c[0] > last && c[0] <= t).map((c) => c[1]) : [];
    last = t;
    return due;
  };
}
