import { ROUNDS, ACTING } from '../games/disimula.js';
import { esc, names } from '../util.js';
import { nameOf, clock, facts, band, say, fit, play, dark, paper, roster } from './kit.js';

const info = (g) => facts('Ronda ' + g.r.round + ' de ' + ROUNDS, g.r.imp.length === 1 ? 'Hay 1 impostor' : 'Hay ' + g.r.imp.length + ' impostores');
const stage = (g, title, sub, foot, cls) => play('<section class="stage">' + fit('h1', title) + (sub ? '<p>' + sub + '</p>' : '') + '</section>', foot, 'pink ' + (cls || ''));
const who = (g, ids) => names(ids.map((id) => nameOf(g, id)));

export default {
  tv: {
    peek: (g) => stage(g, 'Mirad el móvil', '', band(clock + say('Leed vuestra escena en secreto y poned el móvil boca abajo.') + info(g))),
    act: (g) => play('<section class="stage center"><h1 id="cue" class="cue"></h1></section>', band(say('Actuad todos a la vez, sin hablar. Y fijaos en los demás.') + info(g)), 'pink'),
    accuse: (g) => stage(g, '¿Quién disimulaba?', 'La escena era: <b>' + esc(g.r.scene) + '</b>', band(clock + say('<b>Discutid y votad en el móvil.</b> Han votado <span id="voted"></span>') + info(g), 'hot')),
    reveal(g) {
      const r = g.r.result, imp = g.r.imp, free = imp.filter((id) => r.caught.indexOf(id) < 0);
      const rank = g.r.cast.filter((id) => r.tally[id]).sort((a, b) => r.tally[b] - r.tally[a]).slice(0, 6);
      const verdict = !free.length ? (imp.length === 1 ? 'Pillado.' : 'Pillados todos.') : !r.caught.length ? (imp.length === 1 ? 'Se ha librado.' : 'Se han librado todos.') : 'Se libra ' + who(g, free) + '.';
      return stage(g, (imp.length === 1 ? 'Era ' : 'Eran ') + who(g, imp),
        rank.map((id) => '<span class="vote' + (imp.indexOf(id) >= 0 ? ' hit' : '') + '">' + esc(nameOf(g, id)) + ' <b>' + r.tally[id] + '</b></span>').join(''),
        band(say(esc(verdict), true) + info(g)));
    },
  },
  voted: (g) => [Object.keys(g.r.votes).length, g.r.cast.length],
  live(g, now, $) {
    const el = $('#cue');
    if (!el) return;
    const left = g.deadline - now, text = left > ACTING ? String(Math.ceil((left - ACTING) / 1000)) : '¡Actuad!';
    if (el.textContent !== text) el.textContent = text;
  },
  cue: (g) => ({ peek: 'calm', act: 'count', accuse: 'vote', reveal: g.r.result && g.r.result.caught.length ? 'win' : 'fall' }[g.step]),
  phone(c) {
    const x = c.st.x, s = c.st.step, inGame = x.cast.indexOf(c.id) >= 0;
    if (!inGame) return dark('Mira la tele', 'Entras en la próxima ronda.');
    // Misma pantalla para todos: de reojo no se distingue al impostor.
    if (s === 'peek') return x.imp.indexOf(c.id) >= 0 ? paper('Disimula', 'No tienes escena. Imita a los demás y que no se note.') : paper(esc(x.scene), 'Actúalo cuando lo diga la tele, sin hablar.');
    if (s === 'act') return dark('Mira a la gente');
    if (s === 'accuse') return roster('¿Quién disimulaba?', c.st.players.filter((p) => p[0] !== c.id && x.cast.indexOf(p[0]) >= 0));
    if (x.imp.indexOf(c.id) >= 0) return x.caught.indexOf(c.id) >= 0 ? dark('Te han pillado') : paper('Te has librado', '+2 puntos');
    return x.right.indexOf(c.id) >= 0 ? paper('Buen ojo', '+1 punto') : dark('Has fallado');
  },
};
