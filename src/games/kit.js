// Piezas comunes a las reglas de todos los juegos. Sin DOM, sin red y con el reloj como parámetro.
export const list = (g) => g.order.map((id) => g.players[id]);
export const isOn = (g, id) => !!g.players[id] && g.players[id].online;

export function go(g, step, now, ms) { g.step = step; g.deadline = now + ms; g.span = ms; }

// Elige sin repetir hasta agotar la lista. Recuerda los textos, no su posición, para poder ampliar las listas;
// la tele guarda esa memoria de una sala a otra (ver `used` en tv.js).
export function pick(g, key, items, rnd) {
  const all = items.map(String);
  let used = (g.used[key] || []).filter((x) => all.indexOf(x) >= 0);
  // Cuando ya ha salido todo, vuelve a la rueda la mitad que hace más que salió.
  if (used.length >= all.length) used = used.slice(Math.ceil(used.length / 2));
  const free = items.filter((_, i) => used.indexOf(all[i]) < 0);
  const item = free[Math.floor(rnd() * free.length)];
  g.used[key] = used.concat(String(item));
  return item;
}

export function shuffle(arr, rnd) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; }
  return a;
}

export function award(g, id, points) {
  g.players[id].score += points;
  g.pts[id] = (g.pts[id] || 0) + points;
}

// Quienes más puntos llevan en esta partida.
export function leaders(g) {
  const best = Math.max.apply(null, g.order.map((id) => g.pts[id] || 0));
  return best > 0 ? g.order.filter((id) => g.pts[id] === best) : [];
}

export function finish(g, winners, why) {
  winners.forEach((id) => award(g, id, 3));
  g.phase = 'end'; g.step = 'end'; g.winners = winners; g.why = why;
}

// Como se escribe en español: 8849, pero 10.000.
export const digits = (n) => (n < 10000 ? String(n) : String(n).replace(/\B(?=(\d{3})+$)/g, '.'));
