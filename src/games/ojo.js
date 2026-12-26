import { go, pick, award, finish, leaders, isOn } from './kit.js';
import { FACTS } from './ojo.data.js';

export const TIMES = { ask: 35000, said: 6000, reveal: 9000, score: 7000 };
// Tres preguntas, marcador, otras tres, marcador y la última, que vale el doble.
export const ROUNDS = 7;
export const DIGITS = 7;
export const last = (g) => g.r.round === ROUNDS;

// Número escrito en el móvil, con o sin puntos. Si no hay ninguna cifra, null.
export function parse(raw) {
  const digits = String(raw == null ? '' : raw).replace(/\D/g, '').slice(0, DIGITS);
  return digits ? Number(digits) : null;
}

function round(g, now, rnd) {
  const r = g.r, f = pick(g, 'ojo', FACTS, rnd);
  r.q = { q: f[0], n: f[1], unit: f[2] };
  r.round++; r.says = {}; r.drafts = {}; r.result = null;
  g.serial++;
  go(g, 'ask', now, TIMES.ask);
}

// De menor a mayor, para que la tele los enseñe en fila.
export const sorted = (g) => g.order.filter((id) => g.r.says[id] !== undefined).sort((a, b) => g.r.says[a] - g.r.says[b]);

// Quien más se acerca gana 2 puntos y la segunda distancia, 1. Clavarlo da 1 más. Los empates puntúan igual.
export function resolve(g) {
  const r = g.r, ids = sorted(g), off = (id) => Math.abs(r.says[id] - r.q.n);
  const near = ids.map(off).filter((d, i, all) => all.indexOf(d) === i).sort((a, b) => a - b);
  const at = (k) => ids.filter((id) => off(id) === near[k]), pts = {}, times = last(g) ? 2 : 1;
  const first = at(0), second = at(1), exact = near[0] === 0;
  first.forEach((id) => { pts[id] = (exact ? 3 : 2) * times; });
  second.forEach((id) => { pts[id] = times; });
  for (const id in pts) award(g, id, pts[id]);
  r.result = { first, second, exact, pts };
}

export default {
  id: 'ojo', name: 'A ojo', min: 3,
  short: 'Di un número. Gana quien más se acerque.',
  rule: 'La tele pregunta por un número que casi nadie sabe. Escribe en el móvil el que te parezca: puntúa quien más se acerque.',
  start(g, now, rnd) {
    g.r = { round: 0 };
    round(g, now, rnd);
  },
  act(g, id, d) {
    const r = g.r;
    if (g.step !== 'ask' || r.says[id] !== undefined) return false;
    // Lo que va escribiendo se guarda por si se acaba el tiempo, sin avisar a nadie.
    if (d.draft !== undefined) { r.drafts[id] = parse(d.draft); return false; }
    const n = parse(d.text);
    if (n === null) return false;
    r.says[id] = n;
    return true;
  },
  acted: (g, id) => g.step === 'ask' && g.r.says[id] !== undefined,
  early: (g) => g.step === 'ask' && Object.keys(g.r.says).length > 0 && g.order.every((id) => g.r.says[id] !== undefined || !isOn(g, id)),
  next(g, now, rnd) {
    const r = g.r;
    if (g.step === 'ask') {
      g.order.forEach((id) => { if (r.says[id] === undefined && typeof r.drafts[id] === 'number') r.says[id] = r.drafts[id]; });
      go(g, 'said', now, TIMES.said);
    } else if (g.step === 'said') { resolve(g); go(g, 'reveal', now, TIMES.reveal); }
    else if (g.step === 'reveal' && last(g)) finish(g, leaders(g), 'Más puntos con ' + ROUNDS + ' preguntas.');
    else if (g.step === 'reveal' && r.round % 3 === 0) go(g, 'score', now, TIMES.score);
    else round(g, now, rnd);
  },
  // La respuesta no se publica hasta que está en la tele; lo que ha dicho cada uno, tampoco.
  pub(g) {
    const r = g.r;
    if (g.step === 'ask') return { q: r.q.q, unit: r.q.unit };
    return g.step === 'reveal' ? { n: r.q.n, unit: r.q.unit, says: r.says, pts: r.result.pts } : {};
  },
};
