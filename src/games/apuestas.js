import { go, pick, shuffle, award, finish, leaders, isOn } from './kit.js';
import { DUELS } from './apuestas.data.js';

export const TIMES = { bet: 20000, grace: 30000, result: 9000 };
export const rounds = (n) => Math.max(3, Math.min(8, Math.ceil(n / 2)));

function round(g, now, rnd) {
  const r = g.r, on = g.order.filter((id) => isOn(g, id));
  const by = (key) => (x, y) => (r[key][x] || 0) - (r[key][y] || 0);
  // Compite quien menos ha competido y arbitra quien menos ha arbitrado.
  const pool = shuffle(on.length >= 4 ? on : g.order, rnd).sort(by('duels'));
  r.duo = pool.slice(0, 2);
  r.judge = pool.slice(2).sort(by('judged'))[0];
  r.duo.forEach((id) => { r.duels[id] = (r.duels[id] || 0) + 1; });
  r.judged[r.judge] = (r.judged[r.judge] || 0) + 1;
  const d = pick(g, 'apuestas', DUELS, rnd);
  r.duel = { text: d[0], secs: d[1] };
  r.round++; r.bets = {}; r.result = null; r.verdict = null;
  g.serial++;
  go(g, 'bet', now, TIMES.bet);
}

export const bettors = (g) => g.order.filter((id) => g.r.duo.indexOf(id) < 0 && id !== g.r.judge);

export function resolve(g) {
  const r = g.r, side = { a: [], b: [] };
  Object.keys(r.bets).forEach((id) => side[r.bets[id]].push(id));
  const win = r.verdict === 'x' ? null : r.verdict;
  if (win) {
    const lose = win === 'a' ? 'b' : 'a';
    // Acertar contra la mayoría vale el doble.
    side[win].forEach((id) => award(g, id, side[win].length < side[lose].length ? 2 : 1));
    award(g, r.duo[win === 'a' ? 0 : 1], 2);
  }
  r.result = { a: side.a, b: side.b, win, tie: r.verdict === 'x' };
}

export default {
  id: 'apuestas', name: 'Hagan apuestas', min: 4,
  short: 'Duelos de verdad en la sala. Los demás apuestan.',
  rule: 'La tele saca a dos personas a un duelo de verdad. Los demás apuestan por una. Acertar contra la mayoría vale el doble.',
  start(g, now, rnd) {
    g.r = { round: 0, total: rounds(g.order.length), duels: {}, judged: {}, bets: {} };
    round(g, now, rnd);
  },
  act(g, id, d) {
    const r = g.r;
    if (['a', 'b', 'x'].indexOf(d.opt) < 0) return false;
    if (g.step === 'bet' && d.opt !== 'x' && bettors(g).indexOf(id) >= 0 && !r.bets[id]) { r.bets[id] = d.opt; return true; }
    if (g.step === 'duel' && id === r.judge && !r.verdict) { r.verdict = d.opt; return true; }
    return false;
  },
  acted: (g, id) => (g.step === 'bet' && !!g.r.bets[id]) || (g.step === 'duel' && id === g.r.judge && !!g.r.verdict),
  early: (g) => g.step === 'duel' && !!g.r.verdict,
  next(g, now, rnd) {
    if (g.step === 'bet') go(g, 'duel', now, g.r.duel.secs * 1000 + TIMES.grace);
    else if (g.step === 'duel') { resolve(g); go(g, 'result', now, TIMES.result); }
    else if (g.r.round < g.r.total) round(g, now, rnd);
    else finish(g, leaders(g), 'Más puntos entre duelos y apuestas.');
  },
  pub: (g) => ({ duo: g.r.duo, judge: g.r.judge, duel: g.r.duel.text, win: g.r.result ? g.r.result.win : null }),
};
