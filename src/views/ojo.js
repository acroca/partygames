import { last, sorted, DIGITS, ROUNDS } from '../games/ojo.js';
import { digits } from '../games/kit.js';
import { esc, names, plural } from '../util.js';
import { nameOf, clock, facts, band, say, fit, play, crowd, dark, paper } from './kit.js';

const info = (g) => facts(last(g) ? 'Última pregunta' : 'Pregunta ' + g.r.round + ' de ' + ROUNDS, last(g) ? 'Vale el doble' : '');
const topic = (g) => '<section class="topic">' + fit('h1', g.r.q.q) + '</section>';
const tag = (text) => '<em class="tag">' + text + '</em>';

function verdict(g) {
  const { first, exact } = g.r.result, who = first.length > 3 ? first.length + ' personas' : names(first.map((id) => nameOf(g, id)));
  if (!first.length) return 'No ha contestado nadie. Nadie puntúa.';
  if (exact) return (first.length > 1 ? '¡Lo clavan ' : '¡Lo clava ') + who + '!';
  return first.length > 1 ? '¡Empate entre ' + who + '!' : '¡Qué buen ojo tiene ' + who + '!';
}

export default {
  tv: {
    ask: (g) => play(topic(g) + '<section class="stage writers"><h2 class="sub">¿Cuánto dirías?</h2>' + crowd(g, g.order) + '</section>',
      band(clock + say('<b>Escribid un número en el móvil</b>, sin decirlo en voz alta. <span id="voted"></span>') + info(g), 'hot'), 'ojo'),
    said(g) {
      const ids = sorted(g);
      return play(topic(g) + '<section class="stage said">' + (ids.length ? crowd(g, ids, (id) => tag(digits(g.r.says[id]))) : '<h2 class="sub">Nadie se ha atrevido</h2>') + '</section>',
        band(say('Y la respuesta es…', true) + info(g)), 'ojo');
    },
    reveal(g) {
      const r = g.r, res = r.result;
      // Si son muchos o lo han clavado, sobra repetir el número de cada uno.
      const row = (ids, title, cls) => (ids.length ? '<div class="near ' + cls + ' n' + Math.min(3, ids.length) + '"><h3>' + title + '<br>+' + res.pts[ids[0]] + '</h3>' +
        crowd(g, ids, ids.length > 4 || (res.exact && cls === 'first') ? null : (id) => tag(digits(r.says[id]))) + '</div>' : '');
      return play(topic(g) + '<div class="answer"><section class="fact">' + fit('h2', digits(r.q.n)) + '<p>' + esc(r.q.unit) + '</p></section>' +
        (res.first.length ? '<section class="podium">' + row(res.first, res.exact ? '¡Clavado!' : 'Más cerca', 'first') + row(res.second, 'Después', 'second') + '</section>' : '') + '</div>',
      band(say(esc(verdict(g)), true) + info(g)), 'ojo');
    },
    score(g) {
      const top = g.order.slice().sort((a, b) => (g.pts[b] || 0) - (g.pts[a] || 0)).slice(0, 8);
      return play('<section class="stage"><h2 class="sub">Así vais</h2>' + crowd(g, top, (id) => tag(plural(g.pts[id] || 0, 'punto', 'puntos'))) + '</section>',
        band(say(g.r.round + 1 === ROUNDS ? 'Queda la última. ¡Vale el doble!' : 'Preparad los móviles…', true)), 'ojo');
    },
  },
  voted: (g) => { const did = (id) => g.r.says[id] !== undefined; return [g.order.filter(did).length, g.order.length, g.order.filter((id) => !did(id)), 'contestado']; },
  // Quien ya ha contestado se pone a botar.
  live(g, now, $) {
    const box = g.step === 'ask' && $('.writers .crowd');
    if (box) g.order.forEach((id, i) => { const c = g.r.says[id] !== undefined ? 'ready' : '', el = box.children[i]; if (el && el.className !== c) el.className = c; });
  },
  music: (g) => ({ ask: 'vote' }[g.step]),
  cue: (g) => ({ ask: 'open', said: 'roll', reveal: g.r.result && g.r.result.first.length ? 'good' : 'calm', score: 'gong' }[g.step]),
  phone(c) {
    const x = c.st.x, s = c.st.step;
    if (s === 'ask') {
      // Siete cifras con sus dos puntos de millar.
      return '<main class="paper write guess"><h1>' + esc(x.q) + '</h1><form id="answer"><input id="text" data-digits="' + DIGITS + '" inputmode="numeric" pattern="[0-9.]*" maxlength="' + (DIGITS + 2) + '" placeholder="Tu número" aria-label="Tu número" autocomplete="off" enterkeyhint="send">' +
        '<p class="unit">' + esc(x.unit) + '</p><button class="go">Enviar</button></form></main>';
    }
    if (s !== 'reveal') return dark('Mira la tele');
    const mine = x.says[c.id], won = x.pts[c.id];
    if (mine === undefined) return dark('Sin respuesta', 'En la siguiente, di un número aunque sea a voleo.');
    const off = mine - x.n, by = digits(Math.abs(off)), gap = !off ? '' : off > 0 ? 'Te has pasado por ' + by + '.' : off === -1 ? 'Te ha faltado 1.' : 'Te han faltado ' + by + '.';
    if (!won) return dark('Otra vez será', gap);
    const best = Math.max.apply(null, Object.keys(x.pts).map((id) => x.pts[id]));
    return paper(!off ? '¡Clavado!' : won === best ? '¡Qué buen ojo!' : '¡Casi!', '+' + plural(won, 'punto', 'puntos') + '. ' + gap);
  },
};
