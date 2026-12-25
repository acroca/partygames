import { list, go, pick, award, finish } from './kit.js';
import { QUESTIONS } from './minoria.data.js';

export const TIMES = { talk: 20000, vote: 15000, count: 3500, reveal: 9000 };
// Con una vida, cinco personas acaban en una ronda; así salen entre 4 y 7 (simulado).
export const lives = (n) => (n <= 8 ? 3 : 2);
// Rondas seguidas sin que caiga nadie antes de dar la partida por pactada.
export const MAX_STALL = 3;

export const alive = (g) => list(g).filter((p) => g.r.lives[p.id] > 0);

function round(g, now, rnd) {
  const r = g.r, q = pick(g, 'minoria', QUESTIONS, rnd);
  const live = alive(g), others = live.filter((p) => p.id !== r.speaker), pool = others.length ? others : live;
  r.q = { a: q[0], b: q[1] };
  r.speaker = pool[Math.floor(rnd() * pool.length)].id;
  r.round++; r.votes = {}; r.result = null;
  g.serial++;
  go(g, 'talk', now, TIMES.talk);
}

export function resolve(g) {
  const r = g.r, side = { a: [], b: [] }, silent = [];
  alive(g).forEach((p) => { (r.votes[p.id] ? side[r.votes[p.id]] : silent).push(p.id); });
  const a = side.a.length, b = side.b.length;
  const minority = a && b && a !== b ? (a < b ? 'a' : 'b') : null;
  const out = minority ? side[minority === 'a' ? 'b' : 'a'].slice() : [];
  // No votar también cuesta una vida, salvo que no haya votado nadie.
  if (a + b > 0) silent.forEach((id) => out.push(id));
  out.forEach((id) => { r.lives[id]--; });
  r.stall = out.length ? 0 : r.stall + 1;
  if (minority) g.order.forEach((id) => { if (r.votes[id] === minority) award(g, id, 1); });
  r.result = { a: side.a, b: side.b, silent, minority, out, dead: out.filter((id) => !r.lives[id]) };
}

export default {
  id: 'minoria', name: 'Minoría', min: 3,
  short: 'Vota lo que votará menos gente. La mayoría pierde una vida.',
  rule: 'Vota lo que creas que votará menos gente. Quien esté en la mayoría pierde una vida.',
  start(g, now, rnd) {
    g.r = { round: 0, stall: 0, lives: {}, votes: {}, speaker: null };
    g.order.forEach((id) => { g.r.lives[id] = lives(g.order.length); });
    round(g, now, rnd);
  },
  act(g, id, d) {
    if (g.step !== 'vote' || g.r.votes[id] || (d.opt !== 'a' && d.opt !== 'b')) return false;
    g.r.votes[id] = d.opt;
    return true;
  },
  acted: (g, id) => g.step === 'vote' && !!g.r.votes[id],
  // Se cierra antes si ya han votado los vivos y los fantasmas conectados.
  early: (g) => g.step === 'vote' && list(g).every((p) => g.r.votes[p.id] || (!p.online && !g.r.lives[p.id])),
  next(g, now, rnd) {
    if (g.step === 'talk') go(g, 'vote', now, TIMES.vote);
    else if (g.step === 'vote') go(g, 'count', now, TIMES.count);
    else if (g.step === 'count') { resolve(g); go(g, 'reveal', now, TIMES.reveal); }
    else {
      const live = alive(g);
      // Con dos ya no hay minoría posible, así que ganan juntos.
      if (g.r.stall >= MAX_STALL) finish(g, live.map((p) => p.id), 'Tres rondas seguidas sin que nadie pierda vidas: pacto perfecto.');
      else if (live.length <= 2) finish(g, live.map((p) => p.id), g.r.round === 1 ? 'En una sola ronda.' : 'Aguantando ' + g.r.round + ' rondas en minoría.');
      else round(g, now, rnd);
    }
  },
  // El sentido del voto no se publica nunca; la opción ganadora, solo cuando ya está en la tele.
  pub: (g) => ({ q: g.r.q, sp: g.r.speaker, lives: g.r.lives, min: g.step === 'reveal' ? g.r.result.minority : null }),
};
