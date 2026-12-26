import { list, go, pick, shuffle, award, finish, leaders, isOn } from './kit.js';
import { PROMPTS, SPARES } from './ingenio.data.js';

export const TIMES = { write: 80000, duel: 22000, many: 35000, result: 9000, score: 8000 };
// Lo que cabe en una respuesta, en respuestas a la vez en la tele y en duelos por ronda.
export const MAX = 40;
const CROWD = 6, DUELS = 6;
// Quien lleva más de un minuto sin conexión no recibe frase; un móvil que se acaba de bloquear, sí.
const GONE = 60000;
// Rondas de duelos; después viene la última, de todos contra todos.
export const rounds = (n) => (n <= 6 ? 3 : 2);
export const last = (g) => g.r.round === g.r.total;
export const group = (g) => g.r.groups[g.r.at];

export const clean = (raw) => Array.from(String(raw == null ? '' : raw).replace(/\s+/g, ' ').trim()).slice(0, MAX).join('').trim();

// Reparte a la gente en `k` grupos lo más iguales posible.
function split(ids, k) {
  const out = [];
  for (let i = 0; i < k; i++) out.push([]);
  ids.forEach((id, i) => out[i % k].push(id));
  return out;
}
const key = (a, b) => (a < b ? a + '|' + b : b + '|' + a);
const rivals = (ids) => { const out = []; ids.forEach((a, i) => ids.slice(i + 1).forEach((b) => out.push(key(a, b)))); return out; };

function round(g, now, rnd) {
  const r = g.r, here = list(g).filter((p) => p.online || now - p.away < GONE).map((p) => p.id);
  r.cast = here.length >= 3 ? here : g.order.slice();
  r.round++;
  const n = r.cast.length, many = Math.ceil(n / CROWD), k = last(g) ? many : Math.max(1, many, Math.min(DUELS, Math.floor(n / 2)));
  // De varios repartos al azar, el que menos repite rivales.
  let best = null, least = Infinity;
  for (let i = 0; i < 12 && least > 0; i++) {
    const teams = split(shuffle(r.cast, rnd), k), again = teams.reduce((s, t) => s + rivals(t).reduce((m, x) => m + (r.met[x] || 0), 0), 0);
    if (again < least) { best = teams; least = again; }
  }
  best.forEach((t) => rivals(t).forEach((x) => { r.met[x] = (r.met[x] || 0) + 1; }));
  r.groups = best.map((ids) => ({ q: pick(g, 'ingenio', PROMPTS, rnd), ids }));
  r.texts = {}; r.drafts = {}; r.auto = {}; r.votes = {}; r.at = 0; r.result = null;
  g.serial++;
  go(g, 'write', now, TIMES.write);
}

// Lo escrito a medias vale. Quien no ha puesto nada juega con una respuesta de la tele.
function close(g, rnd) {
  const r = g.r;
  r.cast.forEach((id) => {
    if (r.texts[id]) return;
    if (!r.auto[id] && r.drafts[id]) { r.texts[id] = r.drafts[id]; return; }
    r.auto[id] = 1; r.texts[id] = pick(g, 'comodines', SPARES, rnd);
  });
}

function show(g, now) {
  g.r.votes = {}; g.r.result = null;
  g.serial++;
  go(g, 'vote', now, group(g).ids.length === 2 ? TIMES.duel : TIMES.many);
}

// En un duelo no votan sus dos autores. Si hay más respuestas votan todos, pero nunca la suya.
export const voters = (g) => { const ids = group(g).ids; return g.order.filter((id) => ids.length > 2 || ids.indexOf(id) < 0); };

export const prize = (g, tie, auto) => { const p = (tie ? 1 : 2) * (last(g) ? 2 : 1); return auto ? Math.floor(p / 2) : p; };

export function resolve(g) {
  const r = g.r, ids = group(g).ids, tally = {}, pts = {};
  ids.forEach((id) => { tally[id] = 0; });
  Object.keys(r.votes).forEach((id) => { tally[r.votes[id]]++; });
  const top = Math.max.apply(null, ids.map((id) => tally[id])), win = top ? ids.filter((id) => tally[id] === top) : [];
  win.forEach((id) => { pts[id] = prize(g, win.length > 1, r.auto[id]); if (pts[id]) award(g, id, pts[id]); });
  r.result = { tally, win, pts };
}

export default {
  id: 'ingenio', name: 'Duelo de ingenio', min: 3,
  short: 'Completa la frase y que voten la tuya.',
  rule: 'Completa en el móvil la frase que te toque con lo más gracioso que se te ocurra. La tele enfrenta las respuestas y votáis la mejor.',
  start(g, now, rnd) {
    g.r = { round: 0, total: rounds(g.order.length) + 1, met: {} };
    round(g, now, rnd);
  },
  act(g, id, d) {
    const r = g.r;
    if (g.step === 'write') {
      if (r.cast.indexOf(id) < 0 || r.texts[id] || r.auto[id]) return false;
      // Lo que va escribiendo se guarda por si se acaba el tiempo, sin avisar a nadie.
      if (d.draft !== undefined) { r.drafts[id] = clean(d.draft); return false; }
      if (d.auto) { r.auto[id] = 1; return true; }
      const text = clean(d.text);
      if (!text) return false;
      r.texts[id] = text;
      return true;
    }
    if (g.step !== 'vote' || r.votes[id] || voters(g).indexOf(id) < 0) return false;
    const ids = group(g).ids, who = d.opt === 'a' ? ids[0] : d.opt === 'b' ? ids[1] : d.who;
    if (ids.indexOf(who) < 0 || who === id) return false;
    r.votes[id] = who;
    return true;
  },
  acted: (g, id) => (g.step === 'write' && !!(g.r.texts[id] || g.r.auto[id])) || (g.step === 'vote' && !!g.r.votes[id]),
  early(g) {
    const r = g.r;
    if (g.step === 'write') return r.cast.every((id) => r.texts[id] || r.auto[id] || !isOn(g, id)) && r.cast.some((id) => r.texts[id] || r.auto[id]);
    return g.step === 'vote' && Object.keys(r.votes).length > 0 && voters(g).every((id) => r.votes[id] || !isOn(g, id));
  },
  next(g, now, rnd) {
    const r = g.r;
    if (g.step === 'write') { close(g, rnd); show(g, now); }
    else if (g.step === 'vote') { resolve(g); go(g, 'result', now, TIMES.result); }
    else if (g.step === 'result' && r.at + 1 < r.groups.length) { r.at++; show(g, now); }
    else if (g.step === 'result' && !last(g)) go(g, 'score', now, TIMES.score);
    else if (g.step === 'score') round(g, now, rnd);
    else finish(g, leaders(g), 'Más puntos con ' + r.total + ' frases.');
  },
  // Los autores van en el estado para que nadie vote lo suyo, pero el móvil no los enseña.
  pub(g) {
    const r = g.r;
    if (g.step === 'write') { const mine = {}; r.groups.forEach((t, i) => t.ids.forEach((id) => { mine[id] = i; })); return { qs: r.groups.map((t) => t.q), mine }; }
    if (g.step === 'score') return {};
    return { q: group(g).q, opts: group(g).ids.map((id) => [id, r.texts[id]]), pts: g.step === 'result' ? r.result.pts : null };
  },
};
