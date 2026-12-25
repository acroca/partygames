import { bettors, TIMES } from '../games/apuestas.js';
import { esc } from '../util.js';
import { nameOf, faceOf, clock, facts, band, say, fit, halves, play, count, crowd, side, dark, paper, ballot } from './kit.js';

const info = (g) => facts('Duelo ' + g.r.round, 'de ' + g.r.total);
const duo = (g, i) => nameOf(g, g.r.duo[i]);
const topic = (g) => '<section class="topic"><span>Reto</span>' + fit('h1', g.r.duel.text) + '</section>';
const corner = (g, k, i, fans) => '<section class="half corner ' + k + '"><header>' + faceOf(g, g.r.duo[i], 'giant') + fit('h2', duo(g, i)) + '</header>' + (fans ? crowd(g, fans) : '') + '</section>';

export default {
  tv: {
    bet: (g) => play(topic(g) + halves(corner(g, 'a', 0), corner(g, 'b', 1)),
      band(clock + say('<b>Apostad en el móvil</b> por quién ganará. Jurado: <b>' + esc(nameOf(g, g.r.judge)) + '</b>. <span id="voted"></span>') + info(g), 'hot'), 'topical'),
    duel(g) {
      const fans = (k) => bettors(g).filter((id) => g.r.bets[id] === k);
      return play(topic(g) + halves(corner(g, 'a', 0, fans('a')), corner(g, 'b', 1, fans('b'))),
        band('<b id="secs" class="clock"></b>' + say('<b>¡A la pista! Animad a quien habéis apostado.</b> El jurado, ' + esc(nameOf(g, g.r.judge)) + ', decide en su móvil.') + info(g)), 'topical');
    },
    result(g) {
      const r = g.r.result, s = (k, i) => count(g, k, duo(g, i), r[k], side(r.win, k));
      const few = r.win && r[r.win].length < r[r.win === 'a' ? 'b' : 'a'].length && r[r.win].length;
      const text = r.win ? '¡Gana ' + duo(g, r.win === 'a' ? 0 : 1) + '!' + (few ? ' Apuesta doble.' : '') : r.tie ? 'Empate. Nadie puntúa.' : 'Sin veredicto. Nadie puntúa.';
      return play(halves(s('a', 0), s('b', 1)), band(say(esc(text), true) + info(g)), 'reveal');
    },
  },
  voted: (g) => { const b = bettors(g); return [b.filter((id) => g.r.bets[id]).length, b.length, b.filter((id) => !g.r.bets[id])]; },
  live(g, now, $) {
    const el = $('#secs');
    if (!el) return;
    // Pasado el tiempo del reto queda un margen para que el jurado decida.
    const s = String(Math.max(0, Math.ceil((g.deadline - TIMES.grace - now) / 1000)));
    if (el.textContent === s) return;
    el.textContent = s;
    return s === '0' ? 'gong' : Number(s) <= 5 ? 'tick' : null;
  },
  music: (g) => ({ bet: 'talk', duel: 'vote' }[g.step]),
  cue: (g) => ({ bet: 'open', duel: 'go', result: g.r.result && g.r.result.win ? 'good' : 'calm' }[g.step]),
  phone(c) {
    const x = c.st.x, s = c.st.step, i = x.duo.indexOf(c.id), n = x.duo.map((id) => c.name(id));
    if (s === 'bet') {
      if (i >= 0) return paper('¡Te toca!', 'Sal a la pista contra ' + esc(n[1 - i]) + '.<br>Reto: ' + esc(x.duel) + '.');
      if (x.judge === c.id) return paper('Eres el jurado', 'En este duelo no apuestas. Cuando acaben, decide aquí quién lo ha hecho mejor.');
      return ballot('¿Quién ganará?', n[0], n[1]);
    }
    if (s === 'duel') return x.judge === c.id ? ballot('Cuando acaben, decide quién gana', n[0], n[1], 'Empate') : dark(i >= 0 ? '¡A por ello!' : 'Mira el duelo', i >= 0 ? '' : 'Y anima, que se note.');
    if (i >= 0) return x.win === (i ? 'b' : 'a') ? paper('¡Has ganado!', '+2 puntos') : dark(x.win ? 'Otra vez será' : 'Nadie puntúa');
    if (x.judge === c.id) return dark('Decisión tomada');
    if (!c.mine || !x.win) return dark('Mira la tele');
    return c.mine.opt === x.win ? paper('¡Acertaste!') : dark('Has fallado');
  },
};
