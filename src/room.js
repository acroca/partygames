// La sala: jugadores, puntos y el juego en marcha. Lógica pura; la tele es quien la ejecuta.
import { list } from './games/kit.js';
import minoria from './games/minoria.js';
import disimula from './games/disimula.js';
import apuestas from './games/apuestas.js';
import regata from './games/regata.js';
import ingenio from './games/ingenio.js';
import ojo from './games/ojo.js';

export const GAMES = { minoria, disimula, apuestas, regata, ingenio, ojo };
export const gameOf = (g) => GAMES[g.game];
export { list };

// Lo que dura el vídeo que explica cada juego.
export const INTRO = 30000;
// Personajes distintos posibles (ver views/face.js).
export const LOOKS = 64;
// Cuánto tiene que faltar quien dirige para que otra persona pueda coger el relevo.
export const RELAY = 8000;
const idle = (g) => g.phase === 'lobby' || g.phase === 'end';

// `owner` es el primer móvil que entró y no cambia;
// `hostId`, quien la dirige ahora. `blank`: aún no se ha elegido juego.
export function newRoom(code, owner, game) {
  return {
    code, owner, hostId: owner, blank: !GAMES[game], game: GAMES[game] ? game : 'minoria', phase: 'lobby', step: 'lobby', serial: 0, deadline: 0, span: 0,
    paused: null, players: {}, order: [], used: {}, pts: {}, winners: [], why: '', r: null, played: false,
  };
}

export const cleanName = (raw) => String(raw == null ? '' : raw).replace(/\s+/g, ' ').trim().slice(0, 14);

function freeLook(g, from) {
  const taken = list(g).map((p) => p.look);
  // 9 y 64 no comparten divisores: recorre todos los personajes cambiando color y forma a la vez.
  for (let k = 0, look = from % LOOKS; k < LOOKS; k++, look = (look + 9) % LOOKS) if (taken.indexOf(look) < 0) return look;
  return from % LOOKS;
}

// `conn` identifica la conexión del móvil: un aviso tardío de una conexión vieja no le desconecta.
export function join(g, id, rawName, conn) {
  const known = g.players[id];
  if (known) { known.online = true; known.conn = conn; return known; }
  const base = cleanName(rawName) || 'Sin nombre';
  const taken = list(g).map((p) => p.name.toLowerCase());
  let name = base;
  for (let n = 2; taken.indexOf(name.toLowerCase()) >= 0; n++) name = base + ' ' + n;
  g.players[id] = { id, name, look: freeLook(g, Number(g.code) || 0), online: true, conn, active: false, score: 0, away: 0 };
  g.order.push(id);
  if (!g.owner) { g.owner = id; g.hostId = id; }
  // Quien llega con la partida empezada se incorpora cuando el juego lo permita.
  if (g.phase === 'play' && gameOf(g).joined) gameOf(g).joined(g, id);
  return g.players[id];
}

// Un móvil bloqueado pierde la conexión, pero su dueño sigue en la sala: no se le echa.
export function drop(g, id, conn, now) {
  const p = g.players[id];
  if (p && p.online && p.conn === conn) { p.online = false; p.away = now || 0; }
}

export function quit(g, id) {
  if (!g.players[id] || g.phase === 'play') return;
  delete g.players[id];
  g.order = g.order.filter((x) => x !== id);
  g.winners = g.winners.filter((x) => x !== id);
}

export function changeLook(g, id) {
  if (g.players[id]) g.players[id].look = freeLook(g, g.players[id].look + 9);
}

// Si quien dirige se queda sin batería, cualquiera puede coger el relevo.
export function vacant(g, now) {
  const host = g.players[g.hostId];
  return !host || (!host.online && now - host.away >= RELAY);
}
export function claim(g, id, now) {
  if (!g.players[id] || id === g.hostId || !vacant(g, now)) return false;
  g.hostId = id;
  return true;
}

// Quien dirige lo deja y lo coge la primera persona que lo pida.
export function resign(g, id) {
  if (id !== g.hostId || !idle(g)) return false;
  g.hostId = null;
  return true;
}

export const online = (g) => list(g).filter((p) => p.online).length;
export const canStart = (g) => !g.blank && (idle(g) || g.phase === 'intro') && online(g) >= gameOf(g).min;

export function choose(g, game) {
  if (!idle(g) || !GAMES[game]) return false;
  g.game = game; g.blank = false; g.phase = 'lobby'; g.step = 'lobby'; g.r = null;
  return true;
}

export function start(g, now, rnd = Math.random) {
  if (!canStart(g)) return false;
  // Se descarta a quien ya no está y no hizo nada en toda la partida anterior.
  if (g.played) list(g).forEach((p) => { if (!p.online && !p.active) quit(g, p.id); });
  list(g).forEach((p) => { p.active = false; });
  g.pts = {}; g.winners = []; g.why = ''; g.paused = null; g.played = true;
  g.phase = 'play';
  gameOf(g).start(g, now, rnd);
  return true;
}

// El vídeo de cómo se juega solo sale si lo pone quien dirige. Al acabar se vuelve a la sala.
export function explain(g, now) {
  if (g.phase !== 'lobby' || g.blank) return false;
  g.phase = 'intro'; g.step = 'intro'; g.deadline = now + INTRO; g.span = INTRO; g.serial++;
  return true;
}
export const endIntro = (g) => g.phase === 'intro' && abort(g);

export function pause(g, now) {
  if (idle(g)) return false;
  if (g.paused === null) g.paused = Math.max(0, g.deadline - now);
  // Al volver se dan al menos tres segundos para mirar a la tele.
  else { g.deadline = now + Math.max(3000, g.paused); g.paused = null; }
  return true;
}

// Deja la partida a medias. Los puntos ya ganados se quedan.
export function abort(g) {
  if (idle(g)) return false;
  g.phase = 'lobby'; g.step = 'lobby'; g.r = null; g.paused = null;
  return true;
}

export function act(g, id, d, now) {
  if (g.phase !== 'play' || g.paused !== null || !g.players[id] || d.n !== g.serial) return false;
  g.players[id].active = true;
  return gameOf(g).act(g, id, d, now);
}

// Avanza cuando toca. Devuelve true si ha cambiado de paso.
export function tick(g, now, rnd = Math.random) {
  if (idle(g) || g.paused !== null) return false;
  if (g.phase === 'intro') return now >= g.deadline && endIntro(g);
  const early = gameOf(g).early(g, now);
  if (now < g.deadline && !early) return false;
  gameOf(g).next(g, now, rnd);
  return true;
}

export function publicState(g) {
  const live = g.phase === 'play';
  return {
    game: g.game, blank: g.blank ? 1 : 0, phase: g.phase, step: g.step, n: g.serial, owner: g.owner, host: g.hostId, winners: g.winners, paused: g.paused !== null ? 1 : 0,
    players: list(g).map((p) => [p.id, p.name, p.score, p.online ? 1 : 0, live && gameOf(g).acted(g, p.id) ? 1 : 0, p.look]),
    x: live ? gameOf(g).pub(g) : null,
  };
}
