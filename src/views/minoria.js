import { alive } from '../games/minoria.js';
import { esc, names } from '../util.js';
import { nameOf, clock, facts, band, say, half, halves, play, tally, side, dark, paper, ballot } from './kit.js';

const info = (g) => facts('Ronda ' + g.r.round, 'Quedan ' + alive(g).length);
const pair = (g) => halves(half('a', g.r.q.a), half('b', g.r.q.b));

function verdict(g) {
  const r = g.r.result, total = r.a.length + r.b.length;
  if (!total) return 'No ha votado nadie. No cae nadie.';
  const silent = r.silent.length ? ' Sin votar: ' + names(r.silent.slice(0, 3).map((id) => nameOf(g, id))) + (r.silent.length > 3 ? '…' : '') + '.' : '';
  if (r.minority) return (r.out.length === 1 ? 'Cae 1.' : 'Caen ' + r.out.length + '.') + silent;
  return (r.a.length === r.b.length ? 'Empate a ' + r.a.length + '.' : 'Todos habéis votado lo mismo.') + (r.out.length ? silent : ' No cae nadie.');
}

export default {
  tv: {
    talk: (g) => play(pair(g), band(clock + say('<b>' + esc(nameOf(g, g.r.speaker)) + '</b>, di en voz alta qué vas a votar. Puedes mentir.') + info(g))),
    vote: (g) => play(pair(g), band(clock + say('<b>Votad en el móvil.</b> Han votado <span id="voted"></span>') + info(g), 'hot')),
    count: (g) => play(pair(g), band(say('¿Quién es minoría?', true)), 'counting'),
    reveal(g) {
      const r = g.r.result, s = (k) => half(k, g.r.q[k], tally(g, r[k]), side(r.minority, k));
      return play(halves(s('a'), s('b')), band(say(esc(verdict(g)), true) + info(g)), 'reveal');
    },
  },
  voted: (g) => [alive(g).filter((p) => g.r.votes[p.id]).length, alive(g).length],
  cue: (g) => ({ vote: 'vote', count: 'count', reveal: g.r.result && g.r.result.out.length ? 'fall' : 'calm' }[g.step]),
  phone(c) {
    const x = c.st.x, live = x.live.indexOf(c.id) >= 0;
    if (c.st.step === 'talk') {
      if (x.sp === c.id) return paper('Te toca hablar', 'Di en voz alta qué vas a votar. Puedes mentir.');
      return dark('Mira la tele', live ? 'Habla, promete, miente.' : 'Eres fantasma: puedes liarla y acertar puntos.');
    }
    if (c.st.step === 'vote') return ballot((live ? '' : 'Fantasma: ') + '¿' + (live ? 'Q' : 'q') + 'ué votará menos gente?', x.q.a, x.q.b);
    if (c.st.step === 'count') return dark('Mira la tele');
    if (x.min && c.mine && c.mine.opt === x.min) return paper(live ? 'Sigues dentro' : 'Bien visto', '+1 punto');
    if (live) return dark('Sigues dentro', 'Esta ronda no te ha tocado caer.');
    return dark(c.before && c.before.live.indexOf(c.id) >= 0 ? 'Has caído' : 'Eres fantasma', 'Aún puedes sumar puntos adivinando la minoría.');
  },
};
