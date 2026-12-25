import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../src/room.js';
import * as M from '../src/games/minoria.js';
import * as D from '../src/games/disimula.js';
import * as A from '../src/games/apuestas.js';
import * as B from '../src/games/regata.js';

const rnd = () => 0;
function setup(game, n, random = rnd) {
  const g = R.newRoom('10001', 'p0', game);
  for (let i = 0; i < n; i++) R.join(g, 'p' + i, 'J' + i);
  const s = { g, now: 0 };
  assert.equal(R.start(g, 0, random), true);
  assert.equal(g.phase, 'intro');
  assert.equal(R.skipIntro(g, 0, random), true);
  s.to = (step) => { assert.equal(R.tick(g, (s.now = g.deadline), random), true); assert.equal(g.step, step); };
  s.act = (id, d) => R.act(g, id, Object.assign({ n: g.serial }, d), s.now);
  return s;
}
const votes = (s, v) => Object.keys(v).forEach((id) => s.act(id, { opt: v[id] }));
function minoria(s, v, then) { s.to('vote'); votes(s, v); s.to('count'); s.to('reveal'); const r = s.g.r.result; s.to(then); return r; }
const live = (g) => M.alive(g).map((p) => p.id);

test('minoría: sobrevive la minoría y quien no vota cae', () => {
  const s = setup('minoria', 7);
  const r = minoria(s, { p0: 'a', p1: 'a', p2: 'a', p3: 'b', p4: 'b', p5: 'a' }, 'end');
  assert.equal(r.minority, 'b');
  assert.deepEqual(r.silent, ['p6']);
  assert.deepEqual(s.g.winners, ['p3', 'p4']);
  assert.equal(s.g.players.p3.score, 4);
  assert.equal(s.g.players.p0.score, 0);
});

test('minoría: ni empate, ni unanimidad, ni silencio total eliminan; a la tercera, pacto', () => {
  const s = setup('minoria', 4);
  assert.equal(minoria(s, { p0: 'a', p1: 'a', p2: 'b', p3: 'b' }, 'talk').minority, null);
  assert.equal(minoria(s, { p0: 'a', p1: 'a', p2: 'a', p3: 'a' }, 'talk').minority, null);
  minoria(s, {}, 'end');
  assert.equal(s.g.winners.length, 4);
});

test('minoría: el fantasma puntúa pero no decide', () => {
  const s = setup('minoria', 9);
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
  s.to('reveal'); const r = s.g.r.result; s.to(then); return r;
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
  s.to('reveal');
  for (let i = 1; i < D.ROUNDS; i++) { s.to('peek'); s.to('act'); s.to('accuse'); s.to('reveal'); }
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
  while (s.g.step === 'race') {
    for (let k = 0; k < 10; k++) {
      if (k === 0) good.ids.forEach((id) => s.act(id));
      bad.ids.forEach((id) => s.act(id));
      s.now += 100;
      R.tick(s.g, s.now, rnd);
    }
  }
  assert.equal(good.x, 1);
  assert.equal(good.strokes, B.STROKES);
  assert.equal(bad.x, 0, 'aporrear no avanza');
  s.to('end');
  assert.deepEqual(s.g.winners.slice().sort(), good.ids.slice().sort());
});

test('regata: remar descoordinados avanza menos; al agotar el tiempo gana quien va delante', () => {
  const s = setup('regata', 4), [t0, t1] = s.g.r.teams;
  s.to('race'); s.now += B.COUNTDOWN;
  for (let i = 0; i < 10; i++) { t0.ids.forEach((id) => s.act(id)); s.act(t1.ids[0]); s.now += 900; R.tick(s.g, s.now, rnd); }
  assert.ok(t0.x > t1.x * 2 && t1.x > 0);
  s.to('finish'); s.to('end');
  assert.deepEqual(s.g.winners.slice().sort(), t0.ids.slice().sort());
});

test('sala: nombres repetidos, salidas, bloqueos y mínimos', () => {
  const g = R.newRoom('10001', 'x', 'no-existe');
  assert.equal(g.game, 'minoria');
  assert.equal(R.join(g, 'x', ' Ana ').name, 'Ana');
  assert.equal(R.join(g, 'y', 'ana').name, 'ana 2');
  assert.equal(R.start(g, 0, rnd), false);
  R.join(g, 'z', 'Leo'); R.join(g, 'k', 'Kim'); R.drop(g, 'k');
  assert.equal(R.start(g, 0, rnd), true);
  assert.equal(R.tick(g, R.INTRO, rnd), true);
  assert.equal(g.r.alive.k, true, 'un móvil bloqueado sigue jugando');
  R.join(g, 'w', 'Tarde');
  assert.equal(!!g.r.alive.w, false);
  assert.equal(R.choose(g, 'regata'), false, 'no se cambia a media partida');
});

test('sala: cambiar de juego conserva gente y puntos; la revancha descarta ausentes', () => {
  const s = setup('minoria', 5);
  R.drop(s.g, 'p4');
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

test('la explicación sale una vez por juego y sala, y se puede saltar', () => {
  const s = setup('minoria', 5);
  assert.equal(R.skipIntro(s.g, 0, rnd), false, 'ya en juego, no hay nada que saltar');
  minoria(s, { p0: 'a', p1: 'b', p2: 'b', p3: 'b' }, 'end');
  R.start(s.g, 0, rnd); assert.equal(s.g.phase, 'play', 'la revancha empieza directa');
  s.g.phase = 'end'; R.choose(s.g, 'regata');
  R.start(s.g, 0, rnd); assert.equal(s.g.phase, 'intro');
  assert.equal(R.start(s.g, 0, rnd), false);
  R.quit(s.g, 'p1'); assert.ok(s.g.players.p1);
  R.join(s.g, 'new', 'Tarde');
  assert.equal(R.publicState(s.g).x, null);
  assert.equal(R.tick(s.g, R.INTRO - 1, rnd), false);
  assert.equal(R.tick(s.g, R.INTRO, rnd), true);
  assert.equal(s.g.r.teams[0].ids.length + s.g.r.teams[1].ids.length, 6, 'quien llega durante la explicación juega');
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
