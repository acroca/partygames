// Pantalla de la tele. Es la que manda: guarda el estado, lleva el reloj y publica a los móviles.
import qrcode from 'qrcode-generator';
import { connect, createRoom, uid } from './net.js';
import * as R from './room.js';
import { VIEWS } from './views/index.js';
import { fit, nameOf, faceOf, confetti } from './views/kit.js';
import { intro, rolling } from './views/intro.js';
import { $, esc, plural, names, joinUrl, pretty, BASE, store } from './util.js';
import * as sound from './sound.js';

// Cuánto recuerda la tele una sala sin ayuda de ningún móvil: da para apagarla y seguir después de comer.
const KEEP = 3 * 3600000;
const page = (title, text) => '<main class="msg"><h1>' + esc(title) + '</h1><p>' + esc(text) + '</p></main>';

// La tele abre la sala y la dirige quien escanee primero. Si se recarga, vuelve a la misma.
export function openTv() {
  const last = store.get('tv'), saved = last && store.get('tv:' + last);
  if (saved && Date.now() - saved.at < KEEP) { startTv(last); return; }
  document.documentElement.className = 'tv';
  document.documentElement.style.setProperty('--u', Math.min(innerWidth / 160, innerHeight / 90) + 'px');
  $('#app').innerHTML = page('Preparando la sala…', '');
  createRoom().then((code) => { store.set('tv', code); startTv(code, true); }, () => {
    $('#app').innerHTML = page('Sin conexión', 'Reintentando…');
    setTimeout(openTv, 3000);
  });
}

// `fresh`: sala nueva, abierta desde la tele. Si no, ya estaba en marcha.
export function startTv(code, fresh) {
  const root = $('#app'), inst = uid();
  let g = null, net = null, host = null, stopped = false, over = false, round = -1, shown = '', lastSec = -1, pubTimer = null, wait = null, lock = null;

  document.documentElement.className = 'tv';
  const size = () => {
    document.documentElement.style.setProperty('--u', Math.min(innerWidth / 160, innerHeight / 90) + 'px');
    fitAll();
  };
  addEventListener('resize', size);
  const again = () => { if (over) location.href = BASE + 'tv'; return over; };
  addEventListener('click', () => { if (!again()) wake(); });
  addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && again()) return;
    const first = !sound.audible();
    wake();
    // La primera pulsación solo activa el sonido. Después, OK empieza la partida o quita el vídeo.
    if (e.key === 'Enter' && !first && g && !stopped && (R.endIntro(g) || R.start(g, Date.now()))) { cue(); changed(); }
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { awake(); if (net) net.nudge(30000); } });
  sound.unlock();
  awake();
  message('Conectando…', '');
  size();

  function wake() {
    sound.unlock();
    awake();
    const el = document.documentElement, full = el.requestFullscreen || el.webkitRequestFullscreen;
    if (full && !document.fullscreenElement && !document.webkitFullscreenElement) try { const p = full.call(el); if (p && p.catch) p.catch(() => {}); } catch (e) { /* sin pantalla completa */ }
  }
  // Que no salte el salvapantallas a media partida.
  function awake() {
    if (!navigator.wakeLock || document.hidden || (lock && !lock.released)) return;
    navigator.wakeLock.request('screen').then((l) => { lock = l; }, () => {});
  }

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
        if (g && g.owner && g.owner !== d.id) g = null;
        if (!g) begin();
      } else if (t === 'tv' && g && d) {
        if (d.inst !== inst && d.on) stop('La partida sigue en otra pantalla', 'Recarga esta página para traerla aquí.');
      } else if (t === 'in' && g && d) input(d);
    },
  });
  if (fresh) { g = R.newRoom(code, null, null); recall(); changed(); }
  setInterval(loop, 100);
  // Latido: repara mensajes perdidos y dice a los móviles que la tele sigue viva.
  setInterval(() => { if (g) { publish(); if (g.phase === 'lobby' && !stopped) lobbyLive(); } else if (!stopped) ask(); }, 4000);

  function announce() { net.pub(code + '/tv', { inst, on: true }); }
  function ask() { net.pub(code + '/ask', {}); }

  function begin() {
    if (g || stopped) return;
    const saved = store.get('tv:' + code), now = Date.now();
    if (saved && (host ? saved.owner === host.id : now - saved.at < KEEP)) g = saved;
    else if (!host) {
      message('No encuentro la partida ' + code, 'Comprueba el código y deja abierto el móvil de quien dirige. Para empezar otra, abre ' + pretty(location.origin + BASE) + 'tv');
      return;
    } else {
      const old = host.st;
      g = R.newRoom(code, host.id, old ? old.game : host.game);
      // Si se cambia de tele, el móvil que dirige trae a los jugadores y sus puntos.
      if (old) {
        old.players.forEach((p) => { const q = R.join(g, p[0], p[1]); q.score = p[2]; q.look = p[5]; });
        g.serial = old.n;
        if (g.players[old.host]) g.hostId = old.host;
      }
    }
    recall();
    shown = '';
    // Un paso caducado mientras la tele estaba cerrada recupera unos segundos.
    if ((g.phase === 'play' || g.phase === 'intro') && g.deadline < now) g.deadline = now + 5000;
    announce();
    changed();
  }

  function input(d) {
    const id = String(d.id || '').slice(0, 24), mine = id === g.hostId, now = Date.now();
    if (!id) return;
    // Con esto cada móvil calcula qué hora es en la tele (ver phone.js).
    if (d.t === 'ping') { net.pub(code + '/pong/' + id, { at: d.at, now }); return; }
    if (d.t === 'act') { if (!R.act(g, id, d, now)) return; }
    else if (d.t === 'join') { const fresh = !g.players[id]; R.join(g, id, d.name, d.c); if (fresh) sound.play('pop'); }
    else if (d.t === 'bye') R.drop(g, id, d.c, now);
    else if (d.t === 'quit') R.quit(g, id);
    else if (d.t === 'look') { R.changeLook(g, id); sound.play('pop'); }
    else if (d.t === 'claim') { if (!R.claim(g, id, now)) return; }
    else if (!mine) return;
    else if (d.t === 'resign') { if (!R.resign(g, id)) return; }
    else if (d.t === 'start') { if (!R.start(g, now)) return; cue(); }
    else if (d.t === 'video') { if (!R.explain(g, now)) return; }
    else if (d.t === 'skip') { if (!R.endIntro(g)) return; }
    else if (d.t === 'game') { if (!R.choose(g, d.game)) return; sound.play('open'); }
    else if (d.t === 'pause') { if (!R.pause(g, now)) return; }
    else if (d.t === 'abort') { if (!R.abort(g)) return; }
    else if (d.t === 'mute') { g.mute = !g.mute; }
    else if (d.t === 'close') {
      net.pub(code + '/state', { end: true });
      store.del('tv:' + code);
      over = true;
      stop('¡Hasta la próxima!', 'Para jugar otra vez, pulsa OK.');
      return;
    } else return;
    changed();
  }

  function stop(title, text) { stopped = true; sound.music(null); message(title, text); }

  // Lo que ya ha salido en cada juego es de la tele y no de la sala: así no se repite otro día.
  function recall() { g.used = store.get('used') || g.used; }

  function changed() {
    g.at = Date.now();
    store.set('tv:' + code, g);
    if (g.serial !== round) { round = g.serial; store.set('used', g.used); }
    render();
    // Con mucha gente tocando a la vez, un envío cada 250 ms basta.
    if (!pubTimer) pubTimer = setTimeout(() => { pubTimer = null; publish(); }, 250);
  }
  function publish() { if (g && !stopped) net.pub(code + '/state', Object.assign({ tv: inst, mute: g.mute ? 1 : 0, vacant: R.vacant(g, Date.now()) ? 1 : 0 }, R.publicState(g))); }

  function loop() {
    if (!g || stopped) return;
    const now = Date.now();
    if (R.tick(g, now)) { cue(); changed(); }
    const hint = $('#hint');
    if (hint) hint.style.visibility = sound.audible() ? 'hidden' : 'visible';
    if (g.paused !== null || (g.phase !== 'play' && g.phase !== 'intro')) return;
    const v = VIEWS[g.game], el = $('#clock'), bar = $('#bar');
    if (g.phase === 'play' && v.live) { const c = v.live(g, now, $); if (c) sound.play(c); }
    if (bar) bar.style.transform = 'scaleX(' + Math.max(0, Math.min(1, (g.deadline - now) / (g.span || 1))) + ')';
    if (!el) return;
    const s = Math.max(0, Math.ceil((g.deadline - now) / 1000));
    if (s === lastSec) return;
    lastSec = s; el.textContent = s;
    const hurry = $('#voted') && s <= 5 && s > 0;
    el.className = 'clock' + (hurry ? ' hurry' + (s % 2) : '');
    if (hurry) sound.play('tick');
  }
  function cue() {
    const name = g.phase === 'end' ? 'win' : g.phase === 'play' ? VIEWS[g.game].cue(g) : null;
    if (name) sound.play(name);
  }

  // ---------- Pintado ----------
  function message(title, text) {
    root.innerHTML = page(title, text);
  }

  function render() {
    const key = [g.phase, g.step, g.game, g.serial, g.blank ? 1 : 0].join(':');
    if (key !== shown) {
      shown = key; lastSec = -1;
      root.innerHTML = g.phase === 'lobby' ? lobby() : g.phase === 'end' ? end() : g.phase === 'intro' ? intro(g) : VIEWS[g.game].tv[g.step](g);
      fitAll();
      if (g.phase === 'intro') roll(key);
    }
    if (g.phase === 'lobby') lobbyLive();
    const el = $('#voted');
    if (el) {
      const v = VIEWS[g.game].voted(g), few = v[0] && v[2].length && v[2].length <= 3;
      el.textContent = few ? (v[2].length === 1 ? 'Falta ' : 'Faltan ') + names(v[2].map((id) => nameOf(g, id))) + '.' : 'Han ' + (v[3] || 'votado') + ' ' + v[0] + ' de ' + v[1] + '.';
    }
    const foot = $('#director');
    if (foot) foot.textContent = hostName();
    root.classList[g.paused !== null ? 'add' : 'remove']('paused');
    sound.mute(!!g.mute);
    sound.music(g.paused !== null ? null : g.phase === 'lobby' ? 'lobby' : g.phase === 'intro' ? 'talk' : g.phase === 'play' ? VIEWS[g.game].music(g) : null);
  }

  // El vídeo explicativo va con el reloj del paso, así que se para con la pausa.
  function roll(key) {
    const show = rolling(g.game, root);
    (function frame() {
      if (shown !== key || stopped) return;
      const left = g.paused !== null ? g.paused : g.deadline - Date.now();
      show(Math.max(0, (g.span - left) / 1000)).forEach(sound.play);
      requestAnimationFrame(frame);
    })();
  }

  const hostName = () => nameOf(g, g.hostId) || 'quien dirija la partida';

  function lobby() {
    const qr = qrcode(0, 'M'), game = g.blank ? { name: 'Party Games', rule: 'Escanead el QR con el móvil. La primera persona que entra elige el juego.' } : R.gameOf(g);
    qr.addData(joinUrl(code)); qr.make();
    return '<main class="lobby ' + g.game + '"><div class="scan"><div class="qr">' + qrSvg(qr) + '</div>' +
      '<p><b>Escanea para entrar</b><br>o ve a ' + esc(pretty(location.origin + BASE)) + '<br>con el código <b>' + code + '</b></p></div>' +
      '<div class="who">' + fit('h1', game.name) + '<p class="rule">' + esc(game.rule) + '</p>' +
      '<ul id="people" class="people"></ul><p id="status" class="status"></p><p id="hint" class="hint">Pulsa OK en el mando para poner sonido y pantalla completa</p></div></main>';
  }

  function lobbyLive() {
    const ps = R.list(g), missing = R.gameOf(g).min - R.online(g), box = $('#people'), have = {};
    box.className = 'people' + (ps.length > 18 ? ' xs' : ps.length > 10 ? ' s' : ps.length > 5 ? ' m' : ' l');
    // Solo se añaden o quitan nodos sueltos para que cada llegada tenga su animación.
    [].slice.call(box.children).forEach((el) => {
      if (!g.players[el.getAttribute('data-id')]) box.removeChild(el); else have[el.getAttribute('data-id')] = el;
    });
    ps.forEach((p) => {
      let el = have[p.id];
      if (!el) { el = document.createElement('li'); el.setAttribute('data-id', p.id); box.appendChild(el); }
      if (el.getAttribute('data-look') !== String(p.look)) { el.setAttribute('data-look', p.look); el.innerHTML = faceOf(g, p.id) + '<b>' + esc(p.name) + '</b>'; }
      el.className = p.online ? '' : 'away';
    });
    $('#status').textContent = !ps.length ? ''
      : R.vacant(g, Date.now()) ? 'Que alguien pulse «Dirigir yo la partida» en su móvil'
      : g.blank ? hostName() + ' elige el juego en su móvil'
      : missing > 0
      ? (missing === 1 ? 'Falta 1 persona para empezar' : 'Faltan ' + missing + ' personas para empezar')
      : plural(ps.length, 'persona', 'personas') + '. Empieza ' + hostName() + ' desde su móvil';
  }

  function end() {
    const w = g.winners, wn = w.map((id) => nameOf(g, id));
    const top = R.list(g).slice().sort((x, y) => y.score - x.score).slice(0, 7);
    const title = !w.length ? 'No gana nadie' : (w.length === 1 ? '¡Gana ' : '¡Ganan ') + (w.length > 4 ? w.length : names(wn)) + '!';
    return '<main class="end ' + g.game + '">' + (w.length ? confetti() : '') + '<div class="champ"><div class="bigfaces n' + Math.min(6, w.length) + '">' + w.slice(0, 10).map((id) => faceOf(g, id)).join('') + '</div>' +
      fit('h1', title) + '<p>' + esc(g.why) + '</p><p class="status">Para repetir o cambiar de juego: el móvil de <span id="director"></span></p></div>' +
      '<div class="board"><h2>Marcador</h2><ol>' + top.map((p) => '<li>' + faceOf(g, p.id) + '<span>' + esc(p.name) + '</span>' + (g.pts[p.id] ? '<em>+' + g.pts[p.id] + '</em>' : '') + '<b>' + p.score + '</b></li>').join('') + '</ol></div></main>';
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
  for (; s > 3; s -= 0.5) {
    el.style.fontSize = 'calc(var(--u) * ' + s + ')';
    if (span.offsetWidth <= el.clientWidth && span.offsetHeight <= el.clientHeight) break;
  }
  return s;
}
function fitAll() {
  [].forEach.call(document.querySelectorAll('h1.fit'), shrink);
  const els = [].slice.call(document.querySelectorAll('h2.fit')), sizes = els.map(shrink);
  // Las dos opciones van al mismo tamaño para no sugerir que una pesa más.
  els.forEach((el) => { el.style.fontSize = 'calc(var(--u) * ' + Math.min.apply(null, sizes) + ')'; });
}
if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitAll);
