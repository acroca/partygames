import { group, last, voters, MAX } from '../games/ingenio.js';
import { esc, names, plural } from '../util.js';
import { nameOf, faceOf, clock, facts, band, say, fit, half, halves, play, crowd, dark, paper, ballot, choices } from './kit.js';

const info = (g) => facts(last(g) ? 'Última ronda' : 'Ronda ' + g.r.round + ' de ' + g.r.total, last(g) ? 'Vale el doble' : '');
// El hueco nunca se queda solo en una línea.
const glue = (q) => q.replace(/ ____/g, '\u00a0____');
const topic = (q) => '<section class="topic">' + fit('h1', glue(q)) + '</section>';
const cards = (g, card) => { const ids = group(g).ids; return '<ul class="cards n' + ids.length + '">' + ids.map((id, i) => card(id, i)).join('') + '</ul>'; };
const by = (g, id) => faceOf(g, id) + '<b>' + esc(nameOf(g, id)) + (g.r.auto[id] ? ' (con ayuda de la tele)' : '') + '</b>' + (g.r.result.pts[id] ? '<em class="tag">+' + g.r.result.pts[id] + '</em>' : '');
const won = (g, id) => (g.r.result.win.indexOf(id) >= 0 ? 'win' : 'lose');

function verdict(g) {
  const { win } = g.r.result, who = names(win.map((id) => nameOf(g, id)));
  if (!win.length) return 'No ha votado nadie. Nadie puntúa.';
  if (win.length > 1) return win.length > 3 ? '¡Empate a ' + win.length + '!' : '¡Empate entre ' + who + '!';
  const all = Object.keys(g.r.votes).length;
  return all > 2 && g.r.result.tally[win[0]] === all ? '¡Pleno de ' + who + '!' : '¡Gana ' + who + '!';
}

export default {
  tv: {
    write(g) {
      const one = g.r.groups.length === 1, title = last(g) ? 'Todos contra todos' : 'Escribid algo gracioso';
      return play((one ? topic(g.r.groups[0].q) : '') + '<section class="stage writers"><h2 class="sub">' + title + '</h2>' + crowd(g, g.r.cast) + '</section>',
        band(clock + say('<b>Completad la frase en el móvil</b>, sin enseñarla. <span id="voted"></span>') + info(g)), 'ingenio');
    },
    vote(g) {
      const ids = group(g).ids, t = g.r.texts, foot = band(clock + say('<b>Leedlas en voz alta y votad</b> la más graciosa. <span id="voted"></span>') + info(g), 'hot');
      if (ids.length === 2) return play(topic(group(g).q) + halves(half('a', t[ids[0]]), half('b', t[ids[1]])), foot, 'topical');
      return play(topic(group(g).q) + cards(g, (id, i) => '<li style="animation-delay:' + i * 120 + 'ms">' + fit('h2', t[id]) + '</li>'), foot, 'ingenio');
    },
    result(g) {
      const r = g.r, res = r.result, ids = group(g).ids, foot = band(say(esc(verdict(g)), true) + info(g));
      const side = (k, id) => '<section class="half score duel ' + k + ' ' + (res.win.length ? won(g, id) : '') + '"><header><strong class="num">' + res.tally[id] + '</strong>' + fit('h2', r.texts[id]) + '</header><p class="by">' + by(g, id) + '</p>' +
        crowd(g, g.order.filter((v) => r.votes[v] === id)) + '</section>';
      if (ids.length === 2) return play(topic(group(g).q) + halves(side('a', ids[0]), side('b', ids[1])), foot, 'reveal');
      return play(topic(group(g).q) + cards(g, (id) => '<li class="' + (res.win.length ? won(g, id) : '') + '"><strong class="num">' + res.tally[id] + '</strong><div>' + fit('h2', r.texts[id]) + '<p class="by">' + by(g, id) + '</p></div></li>'), foot, 'ingenio');
    },
    score(g) {
      const top = g.order.slice().sort((a, b) => (g.pts[b] || 0) - (g.pts[a] || 0)).slice(0, 8);
      return play('<section class="stage"><h2 class="sub">Así vais</h2>' + crowd(g, top, (id) => '<em class="tag">' + plural(g.pts[id] || 0, 'punto', 'puntos') + '</em>') + '</section>',
        band(say(g.r.round + 1 === g.r.total ? 'Queda la última ronda. ¡Vale el doble!' : 'Preparad los móviles…', true)), 'ingenio');
    },
  },
  voted(g) {
    const r = g.r, write = g.step === 'write', ids = write ? r.cast : voters(g), did = (id) => (write ? r.texts[id] || r.auto[id] : r.votes[id]);
    return [ids.filter(did).length, ids.length, ids.filter((id) => !did(id)), write ? 'contestado' : 'votado'];
  },
  // Quien ya ha contestado se pone a botar.
  live(g, now, $) {
    const box = g.step === 'write' && $('.writers .crowd');
    if (!box) return;
    g.r.cast.forEach((id, i) => { const c = g.r.texts[id] || g.r.auto[id] ? 'ready' : '', el = box.children[i]; if (el && el.className !== c) el.className = c; });
  },
  music: (g) => ({ write: 'talk', vote: 'vote' }[g.step]),
  cue: (g) => ({ write: 'open', vote: 'vote', result: g.r.result && g.r.result.win.length ? 'good' : 'calm', score: 'gong' }[g.step]),
  phone(c) {
    const x = c.st.x, s = c.st.step;
    if (s === 'write') {
      if (x.mine[c.id] === undefined) return dark('Mira la tele', 'Esta ronda solo votas. En la siguiente escribes.');
      return '<main class="paper write"><h1>' + esc(glue(x.qs[x.mine[c.id]])) + '</h1><form id="answer"><textarea id="text" rows="2" maxlength="' + MAX + '" placeholder="Tu respuesta" aria-label="Tu respuesta" autocomplete="off" enterkeyhint="send"></textarea>' +
        '<button class="go">Enviar</button></form><button class="quiet" data-act="' + esc('{"auto":1}') + '">Que conteste la tele (vale la mitad)</button></main>';
    }
    if (s === 'score') return dark('Mira la tele');
    const mine = x.opts.filter((o) => o[0] === c.id).length > 0;
    if (s === 'vote') {
      if (x.opts.length > 2) return choices('¿Cuál es la más graciosa?', x.opts.filter((o) => o[0] !== c.id));
      return mine ? paper('¡Es tu duelo!', 'Pon cara de póker y mira la tele.') : ballot('¿Cuál es la más graciosa?', x.opts[0][1], x.opts[1][1]);
    }
    if (!mine) return dark('Mira la tele');
    const won = x.pts[c.id];
    if (won === undefined) return dark('Otra vez será');
    return paper(Object.keys(x.pts).length > 1 ? '¡Empate!' : '¡Has ganado!', won ? '+' + plural(won, 'punto', 'puntos') : 'Era de la tele, así que no suma.');
  },
};
