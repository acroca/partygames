import { alive, lives } from '../games/minoria.js';
import { esc } from '../util.js';
import { nameOf, faceOf, clock, facts, band, say, half, halves, play, count, side, dark, paper, ballot } from './kit.js';

const info = (g) => facts('Ronda ' + g.r.round, 'Quedan ' + alive(g).length);
const pair = (g) => halves(half('a', g.r.q.a), half('b', g.r.q.b));
const dots = (left, total) => { let s = ''; for (let i = 0; i < total; i++) s += '<i class="' + (i < left ? 'on' : '') + '"></i>'; return '<em class="lives">' + s + '</em>'; };

function verdict(g) {
  const r = g.r.result;
  if (!(r.a.length + r.b.length)) return 'No ha votado nadie. Os libráis.';
  if (!r.minority && !r.silent.length) return r.a.length === r.b.length ? '¡Empate! Nadie pierde vidas.' : '¡Todos lo mismo! Nadie pierde vidas.';
  if (r.dead.length) return r.dead.length === 1 ? nameOf(g, r.dead[0]) + ' se queda sin vidas.' : r.dead.length + ' personas se quedan sin vidas.';
  return r.minority ? 'La mayoría pierde una vida.' : 'Quien no vota pierde una vida.';
}

export default {
  tv: {
    talk: (g) => play(pair(g), band(clock + faceOf(g, g.r.speaker, 'talker') + say('<b>' + esc(nameOf(g, g.r.speaker)) + '</b>, di en voz alta qué vas a votar. Puedes mentir.') + info(g))),
    vote: (g) => play(pair(g), band(clock + say('<b>Votad en el móvil</b> lo que votará menos gente. <span id="voted"></span>') + info(g), 'hot')),
    count: (g) => play(pair(g), band(say('¿Quién está en minoría?', true)), 'counting'),
    reveal(g) {
      const r = g.r.result, total = lives(g.order.length);
      const s = (k) => count(g, k, g.r.q[k], r[k], side(r.minority, k), (id) => dots(g.r.lives[id], total) + (g.r.lives[id] ? '' : '<u data-out></u>'));
      const silent = r.silent.length ? facts('Sin votar:', r.silent.slice(0, 2).map((id) => esc(nameOf(g, id))).join(', ') + (r.silent.length > 2 ? '…' : '')) : info(g);
      return play(halves(s('a'), s('b')), band(say(esc(verdict(g)), true) + silent), 'reveal');
    },
  },
  voted: (g) => { const a = alive(g).map((p) => p.id); return [a.filter((id) => g.r.votes[id]).length, a.length, a.filter((id) => !g.r.votes[id])]; },
  music: (g) => ({ talk: 'talk', vote: 'vote' }[g.step]),
  cue: (g) => ({ talk: 'open', vote: 'vote', count: 'roll', reveal: g.r.result && g.r.result.out.length ? 'fall' : 'calm' }[g.step]),
  phone(c) {
    const x = c.st.x, left = x.lives[c.id] || 0, hearts = 'Te ' + (left === 1 ? 'queda 1 vida' : 'quedan ' + left + ' vidas') + '.';
    if (c.st.step === 'talk') {
      if (x.sp === c.id) return paper('Te toca hablar', 'Di en voz alta qué vas a votar. Puedes mentir.');
      return dark('Mira la tele', left ? hearts : 'Eres fantasma. Aún puedes liarla y sumar puntos.');
    }
    if (c.st.step === 'vote') return ballot((left ? '' : 'Fantasma: ') + '¿' + (left ? 'Q' : 'q') + 'ué votará menos gente?', x.q.a, x.q.b);
    if (c.st.step === 'count') return dark('Mira la tele');
    if (x.min && c.mine && c.mine.opt === x.min) return paper(left ? '¡En minoría!' : 'Bien visto', '+1 punto. ' + (left ? hearts : ''));
    const had = c.before && c.before.lives ? c.before.lives[c.id] || 0 : left;
    if (left && had > left) return dark('Pierdes una vida', hearts);
    if (left) return dark('Te libras', hearts);
    return had ? dark('Sin vidas', 'Ahora eres fantasma: suma puntos adivinando la minoría.') : dark('Mira la tele', 'Sigue sumando puntos como fantasma.');
  },
};
