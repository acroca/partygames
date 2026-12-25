import { ROUNDS, ACTING } from '../games/disimula.js';
import { esc, names } from '../util.js';
import { nameOf, faceOf, clock, facts, band, say, fit, play, crowd, dark, paper, roster } from './kit.js';

const info = (g) => facts('Ronda ' + g.r.round + ' de ' + ROUNDS, g.r.imp.length === 1 ? 'Hay 1 impostor' : 'Hay ' + g.r.imp.length + ' impostores');
const stage = (title, sub, foot, cls) => play('<section class="stage">' + fit('h1', title) + (sub || '') + '</section>', foot, 'pink ' + (cls || ''));
const who = (g, ids) => names(ids.map((id) => nameOf(g, id)));

export default {
  tv: {
    peek: (g) => stage('Mirad el móvil', '<p>Leed vuestra escena en secreto. Nadie la dice en voz alta.</p>', band(clock + say('Luego, <b>móvil boca abajo</b> y ojos en la gente.') + info(g))),
    act: (g) => play('<section class="stage center"><h1 id="cue" class="cue"></h1></section>', band(clock + say('<b>Actuad todos a la vez, sin hablar.</b> Y fijaos en los demás.') + info(g)), 'pink'),
    accuse: (g) => stage('¿Quién disimulaba?', '<p>La escena era: <b>' + esc(g.r.scene) + '</b></p>', band(clock + say('<b>Discutid y votad en el móvil.</b> <span id="voted"></span>') + info(g), 'hot')),
    drum(g) {
      const t = g.r.result.tally, top = g.r.cast.filter((id) => t[id]).sort((a, b) => t[b] - t[a]).slice(0, 8);
      return play('<section class="stage"><h2 class="sub">Vuestras sospechas</h2>' + crowd(g, top, (id) => '<em class="tag">' + t[id] + (t[id] === 1 ? ' voto' : ' votos') + '</em>') + '</section>',
        band(say(g.r.imp.length === 1 ? 'Quien disimulaba era…' : 'Quienes disimulaban eran…', true)), 'pink');
    },
    reveal(g) {
      const r = g.r.result, imp = g.r.imp, free = imp.filter((id) => r.caught.indexOf(id) < 0);
      const verdict = !free.length ? (imp.length === 1 ? '¡Le habéis pillado!' : '¡Pillados todos!') : !r.caught.length ? (imp.length === 1 ? '¡Se ha librado!' : '¡Se han librado todos!') : 'Se libra ' + who(g, free) + '.';
      return play('<section class="stage reveal-who"><div class="bigfaces">' + imp.map((id) => faceOf(g, id)).join('') + '</div>' + fit('h1', '¡' + who(g, imp) + '!') + '</section>',
        band(say(esc(verdict), true) + info(g)), 'pink');
    },
  },
  voted: (g) => [Object.keys(g.r.votes).length, g.r.cast.length, g.r.cast.filter((id) => !g.r.votes[id])],
  live(g, now, $) {
    const el = $('#cue');
    if (!el) return;
    const left = g.deadline - now, text = left > ACTING ? String(Math.ceil((left - ACTING) / 1000)) : '¡Actuad!';
    if (el.textContent === text) return;
    el.textContent = text;
    el.classList.remove('beat'); void el.offsetWidth; el.classList.add('beat');
    return text === '¡Actuad!' ? 'go' : 'tick';
  },
  music: (g) => ({ peek: 'talk', accuse: 'vote' }[g.step]),
  cue: (g) => ({ peek: 'open', accuse: 'vote', drum: 'roll', reveal: g.r.result && g.r.result.caught.length ? 'good' : 'fall' }[g.step]),
  phone(c) {
    const x = c.st.x, s = c.st.step, inGame = x.cast.indexOf(c.id) >= 0;
    if (!inGame) return dark('Mira la tele', 'Entras en la próxima ronda.');
    // Misma pantalla para todos: de reojo no se distingue al impostor.
    if (s === 'peek') return x.imp.indexOf(c.id) >= 0 ? paper('Disimula: no tienes escena', 'Imita a los demás y que no se note.') : paper(esc(x.scene), 'Actúalo cuando lo diga la tele, sin hablar.');
    if (s === 'act') return dark('Mira a la gente');
    if (s === 'accuse') return roster('¿Quién disimulaba?', c.st.players.filter((p) => p[0] !== c.id && x.cast.indexOf(p[0]) >= 0));
    if (s === 'drum') return dark('Mira la tele');
    if (x.imp.indexOf(c.id) >= 0) return x.caught.indexOf(c.id) >= 0 ? dark('Te han pillado') : paper('¡Te has librado!', '+2 puntos');
    return x.right.indexOf(c.id) >= 0 ? paper('Buen ojo', '+1 punto') : dark('Te la han colado');
  },
};
