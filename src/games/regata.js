import { go, shuffle, finish, isOn } from './kit.js';

export const TIMES = { teams: 15000, again: 6000, race: 93000, finish: 6000 };
export const COUNTDOWN = 3000;
// Una palada dura WINDOW desde el primer toque; luego hay REST de pausa. Quien toca dos veces en la
// misma palada no suma, y si repite en la pausa pierde la siguiente: aporrear no sirve.
export const WINDOW = 450, REST = 350;
// Cada toque trae la hora a la que se hizo (`at`, en el reloj de la tele), así que da igual lo que
// tarde en llegar. Se aceptan retrasos de hasta LATE.
export const LATE = 1500;
// Paladas perfectas para llegar a la meta.
export const STROKES = 30;
// Gana la regata el primer equipo que gane dos carreras.
export const WINS = 2;
export const TEAMS = [['Coral', 'c'], ['Azul', 'b'], ['Sol', 's'], ['Menta', 'm']];

export const teamCount = (n) => (n < 10 ? 2 : n < 16 ? 3 : 4);
export const teamOf = (g, id) => { for (let i = 0; i < g.r.teams.length; i++) if (g.r.teams[i].ids.indexOf(id) >= 0) return i; return -1; };

// Calcula lo que vale una palada. Se puede repetir si después llega un toque rezagado.
function settle(g, t, c) {
  const crew = t.ids.filter((id) => isOn(g, id) || c.taps[id]);
  const ids = crew.filter((id) => c.taps[id] && c.taps[id].length === 1 && c.taps[id][0] <= c.at + WINDOW && !c.foul[id]);
  const gain = Math.pow(ids.length / Math.max(1, crew.length), 1.5) / STROKES;
  t.x += gain - (c.gain || 0);
  if (t.x > 0.999) t.x = 1;
  c.gain = gain;
  if (!c.closed) { c.closed = true; t.strokes++; }
  if (c === t.stroke) t.last = { hit: ids.length, of: crew.length, ids };
}

// Una palada se cierra cuando han tocado todos o cuando ya puede empezar la siguiente.
function advance(g, now) {
  const r = g.r;
  r.teams.forEach((t) => {
    const c = t.stroke;
    if (c && !c.closed && (now - c.at >= WINDOW + REST || t.ids.every((id) => c.taps[id] || !isOn(g, id)))) settle(g, t, c);
  });
  if (r.first === null) {
    const best = Math.max.apply(null, r.teams.map((t) => t.x));
    if (best >= 1) r.first = r.teams.map((t) => t.x).indexOf(best);
  }
}

function tap(g, t, id, at) {
  const c = t.stroke, prev = t.prev;
  if (!c || at >= c.at + WINDOW + REST) {
    if (c && !c.closed) settle(g, t, c);
    t.prev = c;
    t.stroke = { at, taps: { [id]: [at] }, foul: t.foul, closed: false };
    t.foul = {};
    return;
  }
  // El primero en tocar puede ser el último en llegar: entonces la palada empezó antes.
  if (at < c.at && at >= c.at - WINDOW && (!prev || at >= prev.at + WINDOW + REST)) c.at = at;
  const s = at >= c.at ? c : prev && at >= prev.at ? prev : null;
  if (!s) return;
  if (at <= s.at + WINDOW) (s.taps[id] = s.taps[id] || []).push(at);
  else if (at < s.at + WINDOW + REST && s.taps[id]) { if (s === c) t.foul[id] = true; else c.foul[id] = true; }
  if (s.closed) settle(g, t, s);
  if (s === prev && c.closed) settle(g, t, c);
}

export default {
  id: 'regata', name: 'Regata', min: 4,
  short: 'Remad en equipo: la barca avanza si tocáis a la vez.',
  rule: 'El móvil es un remo. La barca avanza si todo el equipo toca a la vez, así que marcad el ritmo a gritos. Aporrear no sirve.',
  start(g, now, rnd) {
    const n = teamCount(g.order.length), teams = [];
    for (let i = 0; i < n; i++) teams.push({ ids: [], wins: 0, x: 0, stroke: null, prev: null, foul: {}, last: null, strokes: 0 });
    shuffle(g.order, rnd).forEach((id, i) => teams[i % n].ids.push(id));
    g.r = { teams, first: null, race: 1 };
    g.serial++;
    go(g, 'teams', now, TIMES.teams);
  },
  joined(g, id) { g.r.teams.slice().sort((x, y) => x.ids.length - y.ids.length)[0].ids.push(id); },
  // Devuelve false a propósito: una palada no se publica a los móviles, solo se ve en la tele.
  act(g, id, d, now) {
    const i = teamOf(g, id);
    const at = typeof d.at === 'number' ? Math.min(now, Math.max(now - LATE, d.at)) : now;
    if (g.step !== 'race' || i < 0 || g.r.first !== null || at < g.deadline - TIMES.race + COUNTDOWN) return false;
    tap(g, g.r.teams[i], id, at);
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
      g.r.teams.forEach((o) => { o.x = 0; o.stroke = null; o.prev = null; o.foul = {}; o.last = null; o.strokes = 0; });
      g.r.first = null; g.r.late = false; g.r.race++;
      g.serial++;
      go(g, 'teams', now, TIMES.again);
    }
  },
  pub: (g) => ({ teams: g.r.teams.map((t) => t.ids), first: g.step === 'finish' || g.phase === 'end' ? g.r.first : null }),
};
