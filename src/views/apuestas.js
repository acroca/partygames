import { esc } from '../util.js';
import { nameOf, clock, facts, band, say, fit, half, halves, play, tally, side, dark, paper, ballot } from './kit.js';

const info = (g) => facts('Duelo ' + g.r.round + ' de ' + g.r.total);
const duo = (g, i) => nameOf(g, g.r.duo[i]);

export default {
  tv: {
    bet: (g) => play('<p class="topic">' + esc(g.r.duel.text) + '</p>' + halves(half('a', duo(g, 0)), half('b', duo(g, 1))),
      band(clock + say('<b>Apostad en el móvil.</b> Han apostado <span id="voted"></span><br>Arbitra ' + esc(nameOf(g, g.r.judge))) + info(g), 'hot'), 'topical'),
    duel: (g) => play('<section class="stage">' + fit('h1', g.r.duel.text) + '<p><b>' + esc(duo(g, 0)) + '</b> contra <b>' + esc(duo(g, 1)) + '</b></p></section>',
      band('<b id="secs" class="clock"></b>' + say('<b>' + esc(nameOf(g, g.r.judge)) + '</b> decide quién gana desde su móvil.') + info(g)), 'green'),
    result(g) {
      const r = g.r.result, s = (k, i) => half(k, duo(g, i), tally(g, r[k]), side(r.win, k));
      const few = r.win && r[r.win].length < r[r.win === 'a' ? 'b' : 'a'].length && r[r.win].length;
      return play(halves(s('a', 0), s('b', 1)), band(say(esc(!r.win ? 'Sin veredicto. Nadie puntúa.' : 'Gana ' + duo(g, r.win === 'a' ? 0 : 1) + '.' + (few ? ' Apuesta doble.' : '')), true) + info(g)), 'reveal');
    },
  },
  voted: (g) => [Object.keys(g.r.bets).length, g.order.length - 3],
  live(g, now, $) {
    const el = $('#secs');
    if (!el) return;
    // Pasado el tiempo del reto queda un margen para que el juez decida.
    const s = String(Math.max(0, Math.ceil((g.deadline - 30000 - now) / 1000)));
    if (el.textContent !== s) el.textContent = s;
  },
  cue: (g) => ({ bet: 'vote', duel: 'calm', result: 'win' }[g.step]),
  phone(c) {
    const x = c.st.x, s = c.st.step, i = x.duo.indexOf(c.id), n = x.duo.map((id) => c.name(id));
    if (s === 'bet') {
      if (i >= 0) return paper('Te toca', 'Sal a la pista contra ' + esc(n[1 - i]) + '. Reto: ' + esc(x.duel) + '.');
      if (x.judge === c.id) return paper('Arbitras tú', 'Al acabar el duelo eliges aquí quién gana.');
      return ballot('¿Quién ganará?', n[0], n[1]);
    }
    if (s === 'duel') return x.judge === c.id ? ballot('Juez: ¿quién ha ganado?', n[0], n[1]) : dark(i >= 0 ? '¡A por ello!' : 'Mira el duelo');
    if (i >= 0) return x.win === (i ? 'b' : 'a') ? paper('Has ganado', '+2 puntos') : dark(x.win ? 'Has perdido' : 'Sin veredicto');
    if (x.judge === c.id) return dark('Buen arbitraje');
    if (!c.mine || !x.win) return dark('Mira la tele');
    return c.mine.opt === x.win ? paper('¡Acertaste!') : dark('Has fallado');
  },
};
