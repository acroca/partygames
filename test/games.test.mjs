import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../src/room.js';
import { pick, digits } from '../src/games/kit.js';
import { QUESTIONS } from '../src/games/minoria.data.js';
import { SCENES } from '../src/games/disimula.data.js';
import { DUELS } from '../src/games/apuestas.data.js';
import * as M from '../src/games/minoria.js';
import * as D from '../src/games/disimula.js';
import * as A from '../src/games/apuestas.js';
import * as B from '../src/games/regata.js';
import * as I from '../src/games/ingenio.js';
import { PROMPTS, SPARES } from '../src/games/ingenio.data.js';
import * as O from '../src/games/ojo.js';
import { FACTS } from '../src/games/ojo.data.js';
import { movie } from '../src/views/films.js';
import { EFFECTS } from '../src/sound.js';

const rnd = () => 0;
function setup(game, n, random = rnd) {
  const g = R.newRoom('10001', 'p0', game);
  for (let i = 0; i < n; i++) R.join(g, 'p' + i, 'J' + i);
  const s = { g, now: 0 };
  assert.equal(R.start(g, 0, random), true);
  assert.equal(g.phase, 'play');
  s.to = (step) => { assert.equal(R.tick(g, (s.now = g.deadline), random), true); assert.equal(g.step, step); };
  s.act = (id, d) => R.act(g, id, Object.assign({ n: g.serial }, d), s.now);
  return s;
}
const votes = (s, v) => Object.keys(v).forEach((id) => s.act(id, { opt: v[id] }));
function minoria(s, v, then) { s.to('vote'); votes(s, v); s.to('count'); s.to('reveal'); const r = s.g.r.result; s.to(then); return r; }
const live = (g) => M.alive(g).map((p) => p.id);

// Con pocas personas hay tres vidas; para probar el final basta con dejar una.
const lastLife = (s) => s.g.order.forEach((id) => { s.g.r.lives[id] = 1; });

test('minoría: la mayoría y quien no vota pierden una vida', () => {
  const s = setup('minoria', 7);
  assert.equal(s.g.r.lives.p0, 3);
  const r = minoria(s, { p0: 'a', p1: 'a', p2: 'a', p3: 'b', p4: 'b', p5: 'a' }, 'talk');
  assert.equal(r.minority, 'b');
  assert.deepEqual(r.silent, ['p6']);
  assert.deepEqual(r.dead, []);
  assert.deepEqual(s.g.order.map((id) => s.g.r.lives[id]), [2, 2, 2, 3, 3, 2, 2]);
  assert.equal(M.lives(9), 2);
});

test('minoría: ganan los últimos en pie', () => {
  const s = setup('minoria', 7); lastLife(s);
  minoria(s, { p0: 'a', p1: 'a', p2: 'a', p3: 'b', p4: 'b', p5: 'a' }, 'end');
  assert.deepEqual(s.g.winners, ['p3', 'p4']);
  assert.equal(s.g.players.p3.score, 4);
  assert.equal(s.g.players.p0.score, 0);
});

test('minoría: ni empate, ni unanimidad, ni silencio total quitan vidas; a la tercera, pacto', () => {
  const s = setup('minoria', 4);
  assert.equal(minoria(s, { p0: 'a', p1: 'a', p2: 'b', p3: 'b' }, 'talk').minority, null);
  assert.equal(minoria(s, { p0: 'a', p1: 'a', p2: 'a', p3: 'a' }, 'talk').minority, null);
  minoria(s, {}, 'end');
  assert.equal(s.g.winners.length, 4);
});

test('minoría: el fantasma puntúa pero no decide', () => {
  const s = setup('minoria', 9); lastLife(s);
  minoria(s, { p0: 'a', p1: 'a', p2: 'a', p3: 'a', p4: 'b', p5: 'b', p6: 'b', p7: 'a', p8: 'a' }, 'talk');
  assert.deepEqual(live(s.g), ['p4', 'p5', 'p6']);
  minoria(s, { p4: 'a', p5: 'b', p6: 'b', p0: 'a', p1: 'a', p2: 'a' }, 'end');
  assert.deepEqual(s.g.winners, ['p4']);
  assert.equal(s.g.players.p0.score, 1);
});

test('minoría: voto único, cierre anticipado y nada publicado antes de tiempo', () => {
  const s = setup('minoria', 3);
  s.to('vote');
  assert.equal(s.act('p0', { opt: 'a' }), true);
  assert.equal(s.act('p0', { opt: 'b' }), false);
  const pub = R.publicState(s.g);
  assert.equal(pub.players[0][4], 1);
  assert.equal(pub.x.min, null);
  assert.equal(JSON.stringify(pub).includes('votes'), false);
  s.act('p1', { opt: 'a' });
  assert.equal(R.tick(s.g, s.now + 1), false);
  s.act('p2', { opt: 'b' });
  assert.equal(R.tick(s.g, s.now + 2), true);
});

function disimula(s, v, then) {
  s.to('act'); s.to('accuse');
  Object.keys(v).forEach((id) => assert.equal(s.act(id, { who: v[id] }), true));
  s.to('drum'); assert.deepEqual(R.publicState(s.g).x.caught, []); s.to('reveal'); const r = s.g.r.result; s.to(then); return r;
}
test('disimula: pillar al impostor puntúa a quien acierta', () => {
  const s = setup('disimula', 5), imp = s.g.r.imp[0];
  assert.equal(s.g.r.imp.length, 1);
  const rest = s.g.order.filter((id) => id !== imp), v = { [imp]: rest[0] };
  rest.forEach((id) => { v[id] = imp; });
  const r = disimula(s, v, 'peek');
  assert.deepEqual(r.caught, [imp]);
  assert.equal(s.g.players[imp].score, 0);
  rest.forEach((id) => assert.equal(s.g.players[id].score, 1));
  assert.notEqual(s.g.r.imp[0], imp, 'no repite impostor');
});

test('disimula: un empate en votos libra al impostor', () => {
  const s = setup('disimula', 4), imp = s.g.r.imp[0], [a, b, c] = s.g.order.filter((id) => id !== imp);
  const r = disimula(s, { [a]: imp, [b]: imp, [c]: a, [imp]: a }, 'peek');
  assert.deepEqual(r.caught, []);
  assert.equal(s.g.players[imp].score, 2);
  assert.equal(s.g.players[a].score, 1);
});

test('disimula: votos inválidos, número de impostores y final', () => {
  const s = setup('disimula', 13);
  assert.equal(new Set(s.g.r.imp).size, 3);
  s.to('act'); assert.equal(s.act('p0', { who: 'p1' }), false);
  assert.deepEqual(R.publicState(s.g).x.imp, []);
  s.to('accuse');
  assert.equal(s.act('p0', { who: 'p0' }), false);
  assert.equal(s.act('p0', { who: 'nadie' }), false);
  s.to('drum'); s.to('reveal');
  for (let i = 1; i < D.ROUNDS; i++) { s.to('peek'); s.to('act'); s.to('accuse'); s.to('drum'); s.to('reveal'); }
  s.to('end');
  assert.ok(s.g.winners.length > 0);
});

test('apuestas: acertar contra la mayoría vale doble y nadie apuesta por sí mismo', () => {
  const s = setup('apuestas', 7), r = s.g.r;
  const crowd = s.g.order.filter((id) => r.duo.indexOf(id) < 0 && id !== r.judge);
  assert.equal(crowd.length, 4);
  assert.equal(s.act(r.duo[0], { opt: 'a' }), false);
  assert.equal(s.act(r.judge, { opt: 'a' }), false);
  s.act(crowd[0], { opt: 'b' }); crowd.slice(1).forEach((id) => s.act(id, { opt: 'a' }));
  s.to('duel');
  assert.equal(s.act(crowd[0], { opt: 'b' }), false);
  assert.equal(s.act(r.judge, { opt: 'b' }), true);
  assert.equal(R.tick(s.g, s.now + 1, rnd), true);
  assert.equal(s.g.step, 'result');
  assert.equal(s.g.players[crowd[0]].score, 2);
  assert.equal(s.g.players[crowd[1]].score, 0);
  assert.equal(s.g.players[r.duo[1]].score, 2);
});

test('apuestas: el juez puede dar empate y nadie puntúa', () => {
  const s = setup('apuestas', 5), bet = A.bettors(s.g)[0];
  assert.equal(s.act(bet, { opt: 'x' }), false);
  s.act(bet, { opt: 'a' }); s.to('duel');
  assert.equal(s.act(s.g.r.judge, { opt: 'x' }), true);
  assert.equal(R.tick(s.g, s.now + 1, rnd), true);
  assert.equal(s.g.r.result.tie, true);
  assert.ok(s.g.order.every((id) => s.g.players[id].score === 0));
});

test('apuestas: sin juez no puntúa nadie, y todos acaban compitiendo', () => {
  const s = setup('apuestas', 8), seen = new Set();
  for (let i = 0; i < 4; i++) {
    s.g.r.duo.forEach((id) => seen.add(id));
    s.to('duel'); s.to('result'); s.to(i < 3 ? 'bet' : 'end');
  }
  assert.equal(seen.size, 8);
  assert.deepEqual(s.g.winners, []);
  assert.equal(A.rounds(30), 8);
});

test('regata: remar a la vez gana a remar mal y a aporrear', () => {
  const s = setup('regata', 8), [good, bad] = s.g.r.teams;
  assert.deepEqual([good.ids.length, bad.ids.length], [4, 4]);
  s.to('race');
  s.act(good.ids[0]); assert.equal(good.stroke, null, 'no se rema durante la cuenta atrás');
  s.now += B.COUNTDOWN;
  const row = () => {
    while (s.g.step === 'race') {
      for (let k = 0; k < 10; k++) {
        if (k === 0) good.ids.forEach((id) => s.act(id));
        bad.ids.forEach((id) => s.act(id));
        s.now += 100;
        R.tick(s.g, s.now, rnd);
      }
    }
  };
  row();
  assert.ok(good.x > 0.999);
  assert.equal(good.strokes, B.STROKES);
  assert.equal(bad.x, 0, 'aporrear no avanza');
  s.to('teams');
  assert.deepEqual([good.wins, bad.wins, good.x], [1, 0, 0]);
  s.to('race'); s.now += B.COUNTDOWN; row(); s.to('end');
  assert.deepEqual(s.g.winners.slice().sort(), good.ids.slice().sort());
});

test('regata: remar descoordinados avanza menos; al agotar el tiempo gana quien va delante', () => {
  const s = setup('regata', 4), [t0, t1] = s.g.r.teams;
  s.to('race'); s.now += B.COUNTDOWN;
  for (let i = 0; i < 10; i++) { t0.ids.forEach((id) => s.act(id)); s.act(t1.ids[0]); s.now += 900; R.tick(s.g, s.now, rnd); }
  assert.ok(t0.x > t1.x * 2 && t1.x > 0);
  s.to('finish'); assert.equal(s.g.r.first, 0); t0.wins = B.WINS; s.to('end');
  assert.deepEqual(s.g.winners.slice().sort(), t0.ids.slice().sort());
});

test('regata: cuenta cuándo se toca, no cuándo llega', () => {
  const s = setup('regata', 8), t = s.g.r.teams[0], [a, b, c, d] = t.ids;
  const send = (id, at, delay) => ({ id, at, now: at + delay });
  const deliver = (list) => list.sort((x, y) => x.now - y.now).forEach((m) => { s.now = m.now; R.tick(s.g, m.now, rnd); R.act(s.g, m.id, { n: s.g.serial, at: m.at }, m.now); R.tick(s.g, m.now, rnd); });
  s.to('race'); const go = s.now + B.COUNTDOWN;
  // Todos tocan casi a la vez, pero los avisos llegan con retrasos de 30 a 900 ms y desordenados.
  const msgs = [];
  for (let k = 0; k < 10; k++) { const at = go + 100 + k * 1000; msgs.push(send(a, at, 900), send(b, at + 60, 30), send(c, at + 90, 300), send(d, at + 120, 600)); }
  deliver(msgs);
  assert.ok(Math.abs(t.x - 10 / B.STROKES) < 1e-9, 'avance ' + t.x);
  assert.equal(t.last.hit, 4);
  // Un móvil sin reloj ajustado sigue valiendo, y uno que dice tocar en el futuro o hace mucho no hace trampa.
  const x = t.x;
  s.now += 3000; R.act(s.g, a, { n: s.g.serial }, s.now); R.act(s.g, b, { n: s.g.serial, at: s.now + 9999 }, s.now); R.act(s.g, c, { n: s.g.serial, at: 0 }, s.now); R.act(s.g, d, { n: s.g.serial }, s.now);
  R.tick(s.g, s.now + 800, rnd);
  assert.equal(t.last.hit, 3); assert.ok(t.x > x);
});

test('regata: llegar tarde a una palada no castiga la siguiente, pero aporrear sí', () => {
  const s = setup('regata', 8), t = s.g.r.teams[0], [a, b, c, d] = t.ids;
  s.to('race'); s.now += B.COUNTDOWN;
  [a, b, c].forEach((id) => s.act(id)); s.now += B.WINDOW + 50; s.act(d); s.act(a);
  s.now += B.REST; R.tick(s.g, s.now, rnd); assert.equal(t.last.hit, 3);
  [a, b, c, d].forEach((id) => s.act(id)); R.tick(s.g, s.now, rnd);
  assert.deepEqual(t.last.ids.slice().sort(), [b, c, d].sort());
});

test('ingenio: parejas, votos sin los autores, puntos y ronda final doble', () => {
  const s = setup('ingenio', 6), r = s.g.r;
  assert.deepEqual(r.groups.map((t) => t.ids.length), [2, 2, 2]);
  s.g.order.forEach((id) => assert.equal(s.act(id, { text: '  Un   pato ' + id + ' ' }), true));
  assert.equal(r.texts.p0, 'Un pato p0');
  assert.equal(s.act('p0', { text: 'otra' }), false);
  assert.equal(R.tick(s.g, s.now + 1, rnd), true, 'se cierra cuando contestan todos');
  assert.equal(s.g.step, 'vote');
  const [a, b] = r.groups[0].ids, rest = s.g.order.filter((id) => id !== a && id !== b);
  assert.equal(s.act(a, { opt: 'b' }), false, 'los autores no votan');
  assert.equal(R.publicState(s.g).x.pts, null);
  rest.forEach((id, i) => assert.equal(s.act(id, { opt: i ? 'b' : 'a' }), true));
  assert.equal(R.tick(s.g, s.now + 2, rnd), true);
  assert.deepEqual(r.result.win, [b]);
  assert.deepEqual([s.g.players[a].score, s.g.players[b].score], [0, 2]);
  s.to('vote'); s.to('result'); s.to('vote'); s.to('result'); s.to('score');
  while (!I.last(s.g)) { s.to('write'); if (I.last(s.g)) break; s.to('vote'); s.to('result'); s.to('vote'); s.to('result'); s.to('vote'); s.to('result'); s.to('score'); }
  assert.equal(r.groups.length, 1); assert.equal(r.groups[0].ids.length, 6);
  s.g.order.forEach((id) => s.act(id, { text: id }));
  s.to('vote');
  assert.equal(s.act('p0', { who: 'p0' }), false, 'nadie vota lo suyo');
  ['p1', 'p2', 'p3'].forEach((id) => assert.equal(s.act(id, { who: 'p0' }), true));
  const before = s.g.players.p0.score;
  s.to('result'); assert.equal(s.g.players.p0.score, before + 4);
  s.to('end');
});

test('ingenio: lo escrito a medias vale, el comodín vale la mitad y no hay respuestas vacías', () => {
  const s = setup('ingenio', 4), r = s.g.r, [a, b] = r.groups[0].ids, [c, d] = r.groups[1].ids;
  assert.equal(s.act(a, { draft: 'Un moco a med' }), false);
  assert.equal(s.act(b, { text: '   ' }), false);
  assert.equal(s.act(b, { auto: 1 }), true);
  assert.equal(R.publicState(s.g).players.filter((p) => p[4]).length, 1);
  s.act(c, { text: 'x'.repeat(200) });
  s.to('vote');
  assert.equal(r.texts[a], 'Un moco a med'); assert.ok(SPARES.includes(r.texts[b])); assert.ok(r.texts[d]);
  assert.equal(r.texts[c].length, I.MAX);
  s.act(c, { opt: 'b' }); s.act(d, { opt: 'b' }); s.to('result');
  assert.equal(s.g.players[b].score, 1);
  s.to('vote'); s.act(a, { opt: 'a' }); s.act(b, { opt: 'b' }); s.to('result');
  assert.deepEqual([s.g.players[c].score, s.g.players[d].score], [1, 1 >> 1]);
});

test('ingenio: con 3 votan todos lo de los demás; con mucha gente no se eterniza; quien se fue no juega', () => {
  const s = setup('ingenio', 3);
  assert.equal(s.g.r.groups.length, 1); s.to('vote');
  assert.equal(I.voters(s.g).length, 3);
  for (const n of [5, 13, 24, 40]) {
    const { g } = setup('ingenio', n, Math.random), sizes = g.r.groups.map((t) => t.ids.length);
    assert.equal(sizes.reduce((x, y) => x + y), n);
    assert.ok(Math.min(...sizes) >= 2 && Math.max(...sizes) <= 6 && sizes.length <= 7, sizes.join());
  }
  const g = R.newRoom('10001', 'p0', 'ingenio');
  for (let i = 0; i < 5; i++) R.join(g, 'p' + i, 'J' + i, 'c');
  R.drop(g, 'p3', 'c', 1); R.drop(g, 'p4', 'c', 100000);
  R.start(g, 100001, rnd);
  assert.deepEqual(g.r.cast, ['p0', 'p1', 'p2', 'p4']);
});

test('ingenio: huecos bien escritos y comodines que caben', () => {
  PROMPTS.forEach((q) => assert.ok(!/_{5}|[^_]_{1,3}[^_]/.test(q), q));
  SPARES.forEach((t) => assert.equal(I.clean(t), t));
});

test('a ojo: 2 puntos a quien más se acerca, 1 a la segunda distancia, y los empates puntúan igual', () => {
  const s = setup('ojo', 6), r = s.g.r, n = r.q.n = 100;
  const say = (v) => Object.keys(v).forEach((id) => assert.equal(s.act(id, { text: String(v[id]) }), true));
  say({ p0: n + 5, p1: n - 5, p2: n + 9, p3: 5000, p4: 0 });
  assert.equal(s.act('p0', { text: '100' }), false, 'solo vale la primera respuesta');
  assert.equal(R.tick(s.g, s.now + 1, rnd), false, 'falta una persona');
  s.to('said'); s.to('reveal');
  assert.deepEqual(r.result, { first: ['p1', 'p0'], second: ['p2'], exact: false, pts: { p0: 2, p1: 2, p2: 1 } });
  s.to('ask'); r.q.n = 100;
  say({ p0: 100, p1: 101, p2: 102, p3: 103, p4: 104, p5: 105 });
  assert.equal(R.tick(s.g, s.now + 1, rnd), true, 'se cierra cuando contestan todos');
  s.to('reveal');
  assert.deepEqual(r.result.pts, { p0: 3, p1: 1 }, 'clavarlo da uno más');
  s.to('ask'); s.to('said'); s.to('reveal');
  assert.deepEqual(r.result.pts, {}, 'sin respuestas nadie puntúa');
  s.to('score'); s.to('ask');
  for (let i = 4; i < 6; i++) { s.to('said'); s.to('reveal'); s.to('ask'); }
  s.to('said'); s.to('reveal'); s.to('score'); s.to('ask');
  assert.equal(O.last(s.g), true); r.q.n = 100;
  say({ p4: 100, p5: 90 }); s.to('said'); s.to('reveal');
  assert.deepEqual(r.result.pts, { p4: 6, p5: 2 }, 'la última vale el doble');
  s.to('end');
  assert.deepEqual(s.g.winners, ['p4']);
});

test('a ojo: vale lo escrito a medias, solo números, y la respuesta no sale antes que en la tele', () => {
  const s = setup('ojo', 4), r = s.g.r;
  r.q.n = 7654321;
  assert.equal(s.act('p0', { text: 'ni idea' }), false);
  assert.equal(s.act('p0', { text: '12.500' }), true);
  assert.equal(s.act('p1', { draft: '34' }), false);
  s.act('p2', { draft: '3' }); s.act('p2', { draft: '' });
  const hidden = () => { const x = JSON.stringify(R.publicState(s.g).x); return !/7654321|12500|34/.test(x); };
  assert.ok(hidden()); s.to('said'); assert.ok(hidden());
  assert.deepEqual(r.says, { p0: 12500, p1: 34 });
  s.to('reveal'); assert.equal(R.publicState(s.g).x.n, 7654321);
  assert.deepEqual([O.parse('0'), O.parse('007'), O.parse(''), O.parse(null), O.parse('123456789')], [0, 7, null, null, 1234567]);
  assert.deepEqual([0, 8849, 10000, 384400, 1300000].map(digits), ['0', '8849', '10.000', '384.400', '1.300.000']);
  // Quien llega a media pregunta puede contestarla.
  s.to('ask'); R.join(s.g, 'tarde', 'Tarde'); assert.equal(s.act('tarde', { text: '5' }), true);
});

test('a ojo: preguntas con respuesta entera que se puede escribir', () => {
  FACTS.forEach(([q, n, unit]) => {
    assert.ok(Number.isInteger(n) && n > 1 && String(n).length <= O.DIGITS, q);
    assert.ok(/^(¿|[A-Z].*¿).*\?$/.test(q) && unit && unit.length <= 22, q);
  });
});

test('sala: nombres repetidos, salidas, bloqueos y mínimos', () => {
  const g = R.newRoom('10001', 'x', 'minoria');
  assert.equal(R.join(g, 'x', ' Ana ').name, 'Ana');
  assert.equal(R.join(g, 'y', 'ana').name, 'ana 2');
  assert.equal(R.start(g, 0, rnd), false);
  R.join(g, 'z', 'Leo'); R.join(g, 'k', 'Kim'); R.drop(g, 'k', undefined, 0);
  assert.equal(R.start(g, 0, rnd), true);
  assert.equal(g.r.lives.k, 3, 'un móvil bloqueado sigue jugando');
  R.join(g, 'w', 'Tarde');
  assert.equal(!!g.r.lives.w, false);
  assert.equal(R.choose(g, 'regata'), false, 'no se cambia a media partida');
});

test('sala: cambiar de juego conserva gente y puntos; la revancha descarta ausentes', () => {
  const s = setup('minoria', 5); lastLife(s);
  R.drop(s.g, 'p4', undefined, 0);
  minoria(s, { p0: 'a', p1: 'b', p2: 'b', p3: 'b' }, 'end');
  assert.equal(R.choose(s.g, 'disimula'), true);
  assert.equal(s.g.phase, 'lobby');
  assert.equal(s.g.players.p0.score, 4);
  R.choose(s.g, 'minoria'); s.g.phase = 'end';
  assert.equal(R.start(s.g, 0, rnd), true);
  assert.deepEqual(s.g.order, ['p0', 'p1', 'p2', 'p3']);
});

test('«ya ha tocado» solo cuenta durante la votación, no en el resultado', () => {
  const s = setup('minoria', 3);
  s.to('vote'); s.act('p0', { opt: 'a' });
  assert.equal(R.publicState(s.g).players[0][4], 1);
  s.to('count'); s.to('reveal');
  assert.equal(R.publicState(s.g).players[0][4], 0);
});

test('el vídeo solo sale si se pide, se puede quitar y no deja la sala a medias', () => {
  const g = R.newRoom('10001', 'p0', 'regata');
  for (let i = 0; i < 3; i++) R.join(g, 'p' + i, 'J' + i);
  assert.equal(R.explain(g, 0), true, 'se puede ver aunque aún falte gente');
  assert.equal(R.explain(g, 0), false);
  assert.equal(R.start(g, 0, rnd), false);
  R.join(g, 'p3', 'Tarde');
  assert.equal(R.publicState(g).x, null);
  assert.equal(R.pause(g, 10000), true);
  assert.equal(R.tick(g, 999999, rnd), false);
  R.pause(g, 50000);
  assert.equal(R.tick(g, 50000 + R.INTRO - 10001, rnd), false);
  assert.equal(R.tick(g, 50000 + R.INTRO - 10000, rnd), true);
  assert.equal(g.phase, 'lobby', 'al acabar se vuelve a la sala');
  R.explain(g, 0); assert.equal(R.endIntro(g), true); assert.equal(g.phase, 'lobby');
  // También se puede empezar sin esperar a que termine.
  R.explain(g, 0); R.pause(g, 5); assert.equal(R.start(g, 10, rnd), true);
  assert.deepEqual([g.phase, g.paused], ['play', null]);
  assert.equal(R.endIntro(g), false); assert.equal(R.explain(g, 0), false);
  assert.equal(g.r.teams[0].ids.length + g.r.teams[1].ids.length, 4);
});

test('sala: relevo cuando quien dirige se va, y avisos viejos que no desconectan', () => {
  const g = R.newRoom('10001', 'p0', 'minoria');
  ['p0', 'p1', 'p2'].forEach((id) => R.join(g, id, id, 'c1'));
  assert.equal(R.claim(g, 'p1', 0), false, 'con el director presente no hay relevo');
  R.join(g, 'p0', 'p0', 'c2'); R.drop(g, 'p0', 'c1', 1000);
  assert.equal(g.players.p0.online, true);
  R.drop(g, 'p0', 'c2', 1000);
  assert.equal(R.claim(g, 'p1', 1000 + R.RELAY - 1), false);
  assert.equal(R.claim(g, 'p1', 1000 + R.RELAY), true);
  assert.deepEqual([g.hostId, g.owner], ['p1', 'p0']);
});

test('sala abierta desde la tele: dirige quien entra primero, elige juego y puede ceder el mando', () => {
  const g = R.newRoom('10001', null, null);
  assert.equal(R.vacant(g, 0), true);
  ['a', 'b', 'c'].forEach((id) => R.join(g, id, id, 'c1'));
  assert.deepEqual([g.owner, g.hostId, R.publicState(g).blank], ['a', 'a', 1]);
  assert.equal(R.start(g, 0, rnd), false, 'sin juego elegido no se empieza');
  assert.equal(R.explain(g, 0), false);
  assert.equal(R.resign(g, 'b'), false);
  assert.equal(R.resign(g, 'a'), true);
  R.join(g, 'd', 'd', 'c1'); assert.equal(g.hostId, null);
  assert.equal(R.claim(g, 'b', 0), true);
  assert.deepEqual([g.owner, g.hostId], ['a', 'b']);
  assert.equal(R.choose(g, 'minoria'), true);
  assert.equal(R.start(g, 0, rnd), true);
  assert.equal(R.resign(g, 'b'), false, 'a media partida no se deja');
});

test('sala: pausar congela el tiempo y los toques; dejar la partida conserva los puntos', () => {
  const s = setup('minoria', 4);
  s.to('vote'); s.now += 4000; R.pause(s.g, s.now);
  assert.equal(s.act('p0', { opt: 'a' }), false);
  assert.equal(R.tick(s.g, s.now + 999999, rnd), false);
  s.now += 60000; R.pause(s.g, s.now);
  assert.equal(s.g.deadline, s.now + M.TIMES.vote - 4000);
  assert.equal(s.act('p0', { opt: 'a' }), true);
  s.g.players.p0.score = 5;
  assert.equal(R.abort(s.g), true);
  assert.deepEqual([s.g.phase, s.g.players.p0.score, R.pause(s.g, 0)], ['lobby', 5, false]);
});

test('sala: cada persona tiene un personaje distinto, también al cambiarlo', () => {
  const g = R.newRoom('17777', 'p0', 'minoria');
  for (let i = 0; i < 40; i++) R.join(g, 'p' + i, 'J' + i);
  const first = g.players.p3.look;
  R.changeLook(g, 'p3');
  assert.notEqual(g.players.p3.look, first);
  assert.equal(new Set(g.order.map((id) => g.players[id].look)).size, 40);
});

test('todos los juegos terminan solos aunque nadie toque nada', () => {
  for (const id of Object.keys(R.GAMES)) for (const n of [R.GAMES[id].min, 9, 31]) {
    const g = R.newRoom('10001', 'p0', id);
    for (let i = 0; i < n; i++) R.join(g, 'p' + i, 'J' + i);
    R.start(g, 0);
    let steps = 0;
    while (g.phase !== 'end') { R.publicState(g); R.tick(g, g.deadline); assert.ok(++steps < 200, id); }
    assert.equal(g.phase, 'end');
  }
});

test('vídeos: duran lo que la explicación, da tiempo a leerlos y sus sonidos existen', () => {
  for (const id of Object.keys(R.GAMES)) {
    const { says, cues, parts } = movie(id), end = R.INTRO / 1000;
    says.forEach(([t, html], i) => {
      const time = (i + 1 < says.length ? says[i + 1][0] : end) - t, text = html.replace(/<[^>]+>/g, '');
      assert.ok(text.length <= 95 && text.length / time <= 23, id + ': «' + text + '» en ' + time.toFixed(1) + ' s');
    });
    cues.forEach(([t, name]) => assert.ok(t < end && (name === 'pop' || EFFECTS[name]), id + ': ' + name));
    // Fuera del confeti, todo ha terminado de moverse antes de que empiece la partida.
    for (const k in parts) if (!/^c\d+$/.test(k)) parts[k].keys.forEach((m) => assert.ok(m[0] + m[1] <= end, id + ': ' + k));
  }
});

test('contenido: hay de sobra, sin repetidos, se lee desde el sofá y es apto desde 8 años', () => {
  // [elementos, textos, cuántos gasta como mucho una partida normal, largo máximo]
  const sets = {
    minoria: [QUESTIONS, QUESTIONS.reduce((all, q) => all.concat(q), []), 7, 27],
    disimula: [SCENES, SCENES, D.ROUNDS, 48],
    apuestas: [DUELS, DUELS.map((d) => d[0]), A.rounds(10), 58],
    // Con 12 personas: dos rondas de seis duelos y dos grupos en la última.
    ingenio: [PROMPTS, PROMPTS, 14, 75],
    ojo: [FACTS, FACTS.map((f) => f[0]), O.ROUNDS, 76],
    comodines: [SPARES, SPARES, 2, I.MAX],
  };
  const adult = /\b(vino|cerveza|copas?|alcohol|borrach\w*|resaca|fum\w*|tabaco|cigarr\w*|ex|novi[oa]s?|bes[oa]\w*|sex\w*|desnud\w*|boda|divorcio|hipoteca|funeral|misa|muert\w*|matar|pistola|sangre|lotería|gasolina|tatuaje|idiota|tont[oa]s? del|culo|mierda)\b/i;
  for (const id in sets) {
    const [items, texts, perGame, max] = sets[id];
    assert.ok(items.length >= perGame * 25, id + ': solo hay ' + items.length);
    assert.equal(new Set(texts.map((t) => t.toLowerCase())).size, texts.length, id + ' repite');
    texts.forEach((t) => { assert.ok(t.length <= max, t); assert.ok(!adult.test(t), t); });
  }
});

test('contenido: no se repite hasta agotarlo, y lo último en salir tarda en volver', () => {
  const g = { used: { x: [0, 1, 'ya no existe'] } }, items = Array.from({ length: 20 }, (_, i) => ['a' + i, i]);
  const first = items.map(() => pick(g, 'x', items, Math.random)[0]);
  assert.equal(new Set(first).size, 20);
  const next = Array.from({ length: 10 }, () => pick(g, 'x', items, Math.random)[0]);
  assert.deepEqual(next.slice().sort(), first.slice(0, 10).sort());
  assert.equal(pick({ used: {} }, 'x', ['solo'], Math.random), 'solo');
});
