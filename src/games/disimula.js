import { go, pick, shuffle, award, finish, leaders, isOn } from './kit.js';
import { SCENES } from './disimula.data.js';

export const ACTING = 7000;
export const TIMES = { peek: 10000, act: 3000 + ACTING, accuse: 45000, drum: 4000, reveal: 10000 };
export const ROUNDS = 4;

export const impostors = (n) => (n <= 6 ? 1 : n <= 12 ? 2 : 3);

function round(g, now, rnd) {
  const r = g.r, on = g.order.filter((id) => isOn(g, id));
  r.cast = g.order.slice();
  // Que no repita el impostor de la ronda anterior si hay gente de sobra.
  const n = impostors(r.cast.length), last = r.imp || [];
  const pool = shuffle(on.length > n ? on : r.cast, rnd);
  const fresh = pool.filter((id) => last.indexOf(id) < 0);
  r.imp = fresh.concat(pool.filter((id) => last.indexOf(id) >= 0)).slice(0, n);
  r.scene = pick(g, 'disimula', SCENES, rnd);
  r.round++; r.votes = {}; r.result = null;
  g.serial++;
  go(g, 'peek', now, TIMES.peek);
}

export function resolve(g) {
  const r = g.r, tally = {};
  r.cast.forEach((id) => { tally[id] = 0; });
  Object.keys(r.votes).forEach((id) => { tally[r.votes[id]]++; });
  // Pillado si está entre los más votados sin empate que lo salve.
  const caught = r.imp.filter((id) => tally[id] > 0 && r.cast.filter((x) => tally[x] >= tally[id]).length <= r.imp.length);
  const right = r.cast.filter((id) => r.imp.indexOf(r.votes[id]) >= 0 && r.imp.indexOf(id) < 0);
  right.forEach((id) => award(g, id, 1));
  r.imp.forEach((id) => { if (caught.indexOf(id) < 0) award(g, id, 2); });
  r.result = { tally, caught, right };
}

export default {
  id: 'disimula', name: 'Disimula', min: 4,
  short: 'Todos actuáis la misma escena, menos los impostores.',
  rule: 'El móvil os da una escena en secreto y la actuáis a la vez. A los impostores solo les dice que disimulen. Descubridlos.',
  start(g, now, rnd) { g.r = { round: 0, votes: {}, imp: [] }; round(g, now, rnd); },
  act(g, id, d) {
    const r = g.r;
    if (g.step !== 'accuse' || r.votes[id] || r.cast.indexOf(id) < 0 || r.cast.indexOf(d.who) < 0 || d.who === id) return false;
    r.votes[id] = d.who;
    return true;
  },
  acted: (g, id) => g.step === 'accuse' && !!g.r.votes[id],
  early: (g) => g.step === 'accuse' && g.r.cast.every((id) => g.r.votes[id] || !isOn(g, id)) && Object.keys(g.r.votes).length > 0,
  next(g, now, rnd) {
    if (g.step === 'peek') go(g, 'act', now, TIMES.act);
    else if (g.step === 'act') go(g, 'accuse', now, TIMES.accuse);
    else if (g.step === 'accuse') { resolve(g); go(g, 'drum', now, TIMES.drum); }
    else if (g.step === 'drum') go(g, 'reveal', now, TIMES.reveal);
    else if (g.r.round < ROUNDS) round(g, now, rnd);
    else finish(g, leaders(g), 'Quien más ha engañado o descubierto en ' + ROUNDS + ' rondas.');
  },
  pub: (g) => ({
    cast: g.r.cast, imp: g.step === 'peek' || g.step === 'reveal' ? g.r.imp : [],
    scene: g.r.scene, caught: g.step === 'reveal' ? g.r.result.caught : [], right: g.step === 'reveal' ? g.r.result.right : [],
  }),
};
