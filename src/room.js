// La sala: jugadores, puntos y el juego en marcha. Lógica pura; la tele es quien la ejecuta.
import { list } from './games/kit.js';
import minoria from './games/minoria.js';
import disimula from './games/disimula.js';
import apuestas from './games/apuestas.js';
import regata from './games/regata.js';

export const GAMES = { minoria, disimula, apuestas, regata };
export const gameOf = (g) => GAMES[g.game];
// Lo que dura la explicación de cada juego; solo sale la primera vez en cada sala.
export const INTRO = 30000;
const idle = (g) => g.phase === 'lobby' || g.phase === 'end';
export { list };

export function newRoom(code, hostId, game) {
  return {
    code, hostId, game: GAMES[game] ? game : 'minoria', phase: 'lobby', step: 'lobby', serial: 0, deadline: 0,
    players: {}, order: [], used: {}, pts: {}, winners: [], why: '', r: null, seen: {},
  };
}

export const cleanName = (raw) => String(raw == null ? '' : raw).replace(/\s+/g, ' ').trim().slice(0, 14);

export function join(g, id, rawName) {
  if (g.players[id]) { g.players[id].online = true; return g.players[id]; }
  const base = cleanName(rawName) || 'Sin nombre';
  const taken = list(g).map((p) => p.name.toLowerCase());
  let name = base;
  for (let n = 2; taken.indexOf(name.toLowerCase()) >= 0; n++) name = base + ' ' + n;
  g.players[id] = { id, name, online: true, active: false, score: 0 };
  g.order.push(id);
  // Quien llega con la partida empezada se incorpora cuando el juego lo permita.
  if (g.phase === 'play' && gameOf(g).joined) gameOf(g).joined(g, id);
  return g.players[id];
}

// Un móvil bloqueado pierde la conexión, pero su dueño sigue en la sala: no se le echa.
export function drop(g, id) { if (g.players[id]) g.players[id].online = false; }

export function quit(g, id) {
  if (!g.players[id] || !idle(g)) return;
  delete g.players[id];
  g.order = g.order.filter((x) => x !== id);
  g.winners = g.winners.filter((x) => x !== id);
}

export const online = (g) => list(g).filter((p) => p.online).length;
export const canStart = (g) => idle(g) && online(g) >= gameOf(g).min;

export function choose(g, game) {
  if (!idle(g) || !GAMES[game]) return false;
  g.game = game; g.phase = 'lobby'; g.step = 'lobby'; g.r = null;
  return true;
}

export function start(g, now, rnd = Math.random) {
  if (!canStart(g)) return false;
  // En la revancha se descarta a quien ya no está y no hizo nada en toda la partida anterior.
  if (g.phase === 'end') list(g).forEach((p) => { if (!p.online && !p.active) quit(g, p.id); });
  list(g).forEach((p) => { p.active = false; });
  g.pts = {}; g.winners = []; g.why = '';
  g.seen = g.seen || {};
  if (g.seen[g.game]) { launch(g, now, rnd); return true; }
  g.seen[g.game] = true;
  g.phase = 'intro'; g.step = 'intro'; g.r = null; g.deadline = now + INTRO; g.serial++;
  return true;
}

function launch(g, now, rnd) { g.phase = 'play'; gameOf(g).start(g, now, rnd); }

export function skipIntro(g, now, rnd = Math.random) {
  if (g.phase !== 'intro') return false;
  launch(g, now, rnd);
  return true;
}

export function act(g, id, d, now) {
  if (g.phase !== 'play' || !g.players[id] || d.n !== g.serial) return false;
  g.players[id].active = true;
  return gameOf(g).act(g, id, d, now);
}

// Avanza cuando toca. Devuelve true si ha cambiado de paso.
export function tick(g, now, rnd = Math.random) {
  if (g.phase === 'intro') return now >= g.deadline && skipIntro(g, now, rnd);
  if (g.phase !== 'play') return false;
  const early = gameOf(g).early(g, now);
  if (now < g.deadline && !early) return false;
  gameOf(g).next(g, now, rnd);
  return true;
}

export function publicState(g) {
  const live = g.phase === 'play';
  return {
    game: g.game, phase: g.phase, step: g.step, n: g.serial, host: g.hostId, winners: g.winners,
    players: list(g).map((p) => [p.id, p.name, p.score, p.online ? 1 : 0, live && gameOf(g).acted(g, p.id) ? 1 : 0]),
    x: live ? gameOf(g).pub(g) : null,
  };
}
