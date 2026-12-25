import { go, shuffle, finish, isOn } from './kit.js';

export const TIMES = { teams: 15000, again: 6000, race: 93000, finish: 6000 };
export const COUNTDOWN = 3000;
// Una palada dura WINDOW desde el primer toque; luego hay REST de pausa. Tocar en la pausa
// o dos veces en la misma palada descuenta: aporrear el botón no sirve.
export const WINDOW = 450, REST = 350;
// Paladas perfectas para llegar a la meta.
export const STROKES = 30;
// Gana la regata el primer equipo que gane dos carreras.
export const WINS = 2;
export const TEAMS = [['Coral', 'c'], ['Azul', 'b'], ['Sol', 's'], ['Menta', 'm']];

export const teamCount = (n) => (n < 10 ? 2 : n < 16 ? 3 : 4);
export const teamOf = (g, id) => { for (let i = 0; i < g.r.teams.length; i++) if (g.r.teams[i].ids.indexOf(id) >= 0) return i; return -1; };

function closeStroke(g, t) {
  const c = t.stroke;
  const crew = t.ids.filter((id) => isOn(g, id) || c.taps[id]);
  const ids = crew.filter((id) => c.taps[id] === 1 && !t.foul[id]), hit = ids.length;
  t.foul = {};
  t.x += Math.pow(hit / crew.length, 1.5) / STROKES;
  if (t.x > 0.999) t.x = 1;
  t.last = { hit, of: crew.length, ids };
  t.strokes++;
  c.closed = true;
}

// Llegadas y paladas se resuelven con el reloj de la tele.
function advance(g, now) {
  const r = g.r;
  r.teams.forEach((t) => { if (t.stroke && !t.stroke.closed && now - t.stroke.at >= WINDOW) closeStroke(g, t); });
  if (r.first === null) {
    const best = Math.max.apply(null, r.teams.map((t) => t.x));
    if (best >= 1) r.first = r.teams.map((t) => t.x).indexOf(best);
  }
}

export default {
  id: 'regata', name: 'Regata', min: 4,
  short: 'Remad en equipo: la barca avanza si tocáis a la vez.',
  rule: 'El móvil es un remo. La barca avanza si todo el equipo toca a la vez, así que marcad el ritmo a gritos. Aporrear no sirve.',
  start(g, now, rnd) {
    const n = teamCount(g.order.length), teams = [];
    for (let i = 0; i < n; i++) teams.push({ ids: [], wins: 0, x: 0, stroke: null, foul: {}, last: null, strokes: 0 });
    shuffle(g.order, rnd).forEach((id, i) => teams[i % n].ids.push(id));
    g.r = { teams, first: null, race: 1 };
    g.serial++;
    go(g, 'teams', now, TIMES.teams);
  },
  joined(g, id) { g.r.teams.slice().sort((x, y) => x.ids.length - y.ids.length)[0].ids.push(id); },
  // Devuelve false a propósito: una palada no se publica a los móviles, solo se ve en la tele.
  act(g, id, d, now) {
    const i = teamOf(g, id);
    if (g.step !== 'race' || i < 0 || g.r.first !== null || now < g.deadline - TIMES.race + COUNTDOWN) return false;
    const t = g.r.teams[i];
    advance(g, now);
    if (!t.stroke || now - t.stroke.at >= WINDOW + REST) t.stroke = { at: now, taps: {}, closed: false };
    if (t.stroke.closed) t.foul[id] = true;
    else t.stroke.taps[id] = (t.stroke.taps[id] || 0) + 1;
    return false;
  },
  acted: () => false,
  early(g, now) { if (g.step === 'race') advance(g, now); return g.step === 'race' && g.r.first !== null; },
  next(g, now) {
    if (g.step === 'teams') go(g, 'race', now, TIMES.race);
    else if (g.step === 'race') {
      if (g.r.first === null) { const xs = g.r.teams.map((t) => t.x); g.r.first = xs.indexOf(Math.max.apply(null, xs)); g.r.late = true; }
      g.r.teams[g.r.first].wins++;
      go(g, 'finish', now, TIMES.finish);
    } else {
      const t = g.r.teams[g.r.first];
      if (t.wins >= WINS) { finish(g, t.ids.slice(), 'Equipo ' + TEAMS[g.r.first][0] + ', con ' + t.wins + ' carreras ganadas.'); return; }
      g.r.teams.forEach((o) => { o.x = 0; o.stroke = null; o.foul = {}; o.last = null; o.strokes = 0; });
      g.r.first = null; g.r.late = false; g.r.race++;
      g.serial++;
      go(g, 'teams', now, TIMES.again);
    }
  },
  pub: (g) => ({ teams: g.r.teams.map((t) => t.ids), first: g.step === 'finish' || g.phase === 'end' ? g.r.first : null }),
};
