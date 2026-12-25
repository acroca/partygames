// Pantalla de la tele. Es la que manda: guarda el estado, lleva el reloj y publica a los móviles.
import qrcode from 'qrcode-generator';
import { connect, uid } from './net.js';
import * as R from './room.js';
import { VIEWS } from './views/index.js';
import { fit, nameOf } from './views/kit.js';
import { intro } from './views/intro.js';
import { $, esc, plural, names, joinUrl, pretty, BASE, store } from './util.js';
import { sound, unlock } from './sound.js';

export function startTv(code) {
  const root = $('#app'), inst = uid();
  let g = null, net = null, host = null, stopped = false, shown = '', lastSec = -1, pubTimer = null, wait = null;

  document.documentElement.className = 'tv';
  const size = () => {
    document.documentElement.style.setProperty('--u', Math.min(innerWidth / 160, innerHeight / 90) + 'px');
    fitAll();
  };
  addEventListener('resize', size);
  addEventListener('keydown', (e) => {
    unlock();
    // El botón OK del mando también sirve para empezar y para saltar la explicación.
    if (e.key === 'Enter' && g && !stopped && (R.skipIntro(g, Date.now()) || R.start(g, Date.now()))) { cue(); changed(); }
  });
  addEventListener('click', unlock);
  unlock();
  message('Conectando…', '');
  size();

  net = connect(code[0], {
    will: { topic: code + '/tv', data: { inst, on: false } },
    onUp(api) {
      ['ask', 'host', 'tv', 'in'].forEach((t) => api.sub(code + '/' + t));
      root.classList.remove('offline');
      if (g) { announce(); publish(); } else { ask(); clearTimeout(wait); wait = setTimeout(begin, 2500); }
    },
    onDown() { root.classList.add('offline'); },
    onMessage(topic, d) {
      const t = topic.split('/')[1];
      if (stopped) return;
      if (t === 'ask') publish();
      else if (t === 'host' && d) {
        host = d;
        // Un código reutilizado por otra sala deja sin valor lo que esta tele recordaba.
        if (g && g.hostId !== d.id) g = null;
        if (!g) begin();
      } else if (t === 'tv' && g && d) {
        if (d.inst !== inst && d.on) stop('La partida sigue en otra pantalla', 'Recarga esta página para traerla aquí.');
      } else if (t === 'in' && g && d) input(d);
    },
  });
  setInterval(loop, 100);
  // Latido: repara mensajes perdidos y dice a los móviles que la tele sigue viva.
  setInterval(() => { if (g) publish(); else if (!stopped) ask(); }, 4000);

  function announce() { net.pub(code + '/tv', { inst, on: true }); }
  function ask() { net.pub(code + '/ask', {}); }

  function begin() {
    if (g || stopped) return;
    const saved = store.get('tv:' + code);
    if (saved && (host ? saved.hostId === host.id : Date.now() - saved.at < 3600000)) g = saved;
    else if (!host) {
      message('No encuentro la partida ' + code, 'Comprueba el código y deja abierto el móvil que la ha creado.');
      return;
    } else {
      const old = host.st;
      g = R.newRoom(code, host.id, old ? old.game : host.game);
      // Si se cambia de tele, el móvil que creó la sala trae a los jugadores y sus puntos.
      if (old) { old.players.forEach((p) => { R.join(g, p[0], p[1]).score = p[2]; }); g.serial = old.n; }
    }
    shown = '';
    // Un paso caducado mientras la tele estaba cerrada recupera unos segundos.
    if ((g.phase === 'play' || g.phase === 'intro') && g.deadline < Date.now()) g.deadline = Date.now() + 5000;
    announce();
    changed();
  }

  function input(d) {
    const id = String(d.id || '').slice(0, 24), mine = id === g.hostId, now = Date.now();
    if (!id) return;
    if (d.t === 'act') { if (!R.act(g, id, d, now)) return; }
    else if (d.t === 'join') R.join(g, id, d.name);
    else if (d.t === 'bye') R.drop(g, id);
    else if (d.t === 'quit') R.quit(g, id);
    else if (d.t === 'start' && mine) { if (!R.start(g, now)) return; cue(); }
    else if (d.t === 'skip' && mine) { if (!R.skipIntro(g, now)) return; cue(); }
    else if (d.t === 'game' && mine) { if (!R.choose(g, d.game)) return; }
    else if (d.t === 'close' && mine) {
      net.pub(code + '/state', { end: true });
      store.del('tv:' + code);
      stop('Partida terminada', 'Crea otra desde el móvil en ' + pretty(location.origin + BASE));
      return;
    } else return;
    changed();
  }

  function stop(title, text) { stopped = true; message(title, text); }

  function changed() {
    g.at = Date.now();
    store.set('tv:' + code, g);
    render();
    // Con mucha gente tocando a la vez, un envío cada 250 ms basta.
    if (!pubTimer) pubTimer = setTimeout(() => { pubTimer = null; publish(); }, 250);
  }
  function publish() { if (g && !stopped) net.pub(code + '/state', Object.assign({ tv: inst }, R.publicState(g))); }

  function loop() {
    if (!g || stopped) return;
    const now = Date.now();
    if (R.tick(g, now)) { cue(); changed(); }
    if (g.phase !== 'play' && g.phase !== 'intro') return;
    const v = VIEWS[g.game], el = $('#clock');
    if (g.phase === 'play' && v.live) v.live(g, now, $);
    if (!el) return;
    const s = Math.max(0, Math.ceil((g.deadline - now) / 1000));
    if (s !== lastSec) { lastSec = s; el.textContent = s; if ($('#voted') && s <= 5 && s > 0) sound.tick(); }
  }
  function cue() {
    const name = g.phase === 'end' ? 'win' : g.phase === 'intro' ? 'calm' : VIEWS[g.game].cue(g);
    if (name) sound[name]();
  }

  // ---------- Pintado ----------
  function message(title, text) {
    root.innerHTML = '<main class="msg"><h1>' + esc(title) + '</h1><p>' + esc(text) + '</p></main>';
  }

  function render() {
    const key = [g.phase, g.step, g.game, g.serial].join(':');
    if (key !== shown) {
      shown = key; lastSec = -1;
      root.innerHTML = g.phase === 'lobby' ? lobby() : g.phase === 'end' ? end() : g.phase === 'intro' ? intro(g) : VIEWS[g.game].tv[g.step](g);
      fitAll();
    }
    if (g.phase === 'lobby') lobbyLive();
    const el = $('#voted');
    if (el) el.textContent = VIEWS[g.game].voted(g).join(' de ');
  }

  const hostName = () => nameOf(g, g.hostId) || 'quien ha creado la partida';

  function lobby() {
    const qr = qrcode(0, 'M'), game = R.gameOf(g);
    qr.addData(joinUrl(code)); qr.make();
    return '<main class="lobby ' + g.game + '"><div class="scan"><div class="qr">' + qrSvg(qr) + '</div>' +
      '<p>' + esc(pretty(location.origin + BASE)) + '<br>Código <b>' + code + '</b></p></div>' +
      '<div class="who">' + fit('h1', game.name) + '<p class="rule">' + esc(game.rule) + '</p>' +
      '<ul id="people" class="people"></ul><p id="status" class="status"></p></div></main>';
  }

  function lobbyLive() {
    const ps = R.list(g), missing = R.gameOf(g).min - R.online(g), box = $('#people'), have = {};
    box.className = 'people' + (ps.length > 21 ? ' many' : ps.length > 9 ? ' some' : '');
    // Solo se añaden o quitan nodos sueltos para que cada llegada tenga su animación.
    [].slice.call(box.children).forEach((el) => {
      if (!g.players[el.getAttribute('data-id')]) box.removeChild(el); else have[el.getAttribute('data-id')] = el;
    });
    ps.forEach((p) => {
      let el = have[p.id];
      if (!el) { el = document.createElement('li'); el.setAttribute('data-id', p.id); box.appendChild(el); }
      el.textContent = p.name;
    });
    $('#status').textContent = missing > 0
      ? (missing === 1 ? 'Falta 1 persona para empezar' : 'Faltan ' + missing + ' personas para empezar')
      : plural(ps.length, 'persona', 'personas') + '. Empieza ' + hostName() + ' desde su móvil';
  }

  function end() {
    const w = g.winners.map((id) => nameOf(g, id));
    const top = R.list(g).slice().sort((x, y) => y.score - x.score).slice(0, 8);
    const title = !w.length ? 'No gana nadie' : (w.length === 1 ? 'Gana ' : 'Ganan ') + (w.length > 4 ? w.length : names(w));
    return '<main class="end ' + g.game + '"><div class="champ">' + fit('h1', title) + '<p>' + esc(g.why) + '</p>' +
      '<p class="status">Otra partida o cambio de juego: desde el móvil de ' + esc(hostName()) + '</p></div>' +
      '<ol class="board">' + top.map((p) => '<li><span>' + esc(p.name) + '</span><b>' + p.score + '</b></li>').join('') + '</ol></main>';
  }
}

function qrSvg(qr) {
  const n = qr.getModuleCount();
  let d = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.isDark(y, x)) d += 'M' + x + ' ' + y + 'h1v1h-1z';
  return '<svg viewBox="-4 -4 ' + (n + 8) + ' ' + (n + 8) + '" shape-rendering="crispEdges" role="img" aria-label="QR para entrar"><path d="' + d + '"/></svg>';
}

// Ajusta los textos grandes a su caja: van de «Perro» a «Aparcar siempre a la primera».
function shrink(el) {
  const span = el.firstChild;
  let s = 25;
  for (; s > 4; s -= 0.5) {
    el.style.fontSize = 'calc(var(--u) * ' + s + ')';
    if (span.offsetWidth <= el.clientWidth && span.offsetHeight <= el.clientHeight) break;
  }
  return s;
}
function fitAll() {
  const els = [].slice.call(document.querySelectorAll('.fit')), sizes = els.map(shrink);
  // Las dos opciones van al mismo tamaño para no sugerir que una pesa más.
  els.forEach((el) => { el.style.fontSize = 'calc(var(--u) * ' + Math.min.apply(null, sizes) + ')'; });
}
if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitAll);
