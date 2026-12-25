// Pantalla del móvil. Pinta lo que dice la tele y manda, como mucho, un toque por paso.
import { connect, createRoom, validRoom, uid } from './net.js';
import { GAMES } from './room.js';
import { VIEWS } from './views/index.js';
import { dark, paper } from './views/kit.js';
import { $, esc, plural, tvUrl, pretty, BASE, store } from './util.js';

export function startPhone(room) {
  const root = $('#app');
  let me = null, net = null, st = null, tvOn = false, up = false, closed = false, seen = false, picking = false, shown = '', lock = null, heard = 0;
  // Lo último que ha tocado esta persona y cómo estaba el juego justo antes del resultado.
  let sent = null, before = null;

  document.documentElement.className = 'phone';
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { awake(); if (net) net.nudge(); } });
  setInterval(sync, 1500);

  function awake() {
    if (!navigator.wakeLock || document.hidden || !net || (lock && !lock.released)) return;
    navigator.wakeLock.request('screen').then((l) => { lock = l; }, () => {});
  }

  // ---------- Portada y entrada ----------
  function page(html) { shown = ''; root.innerHTML = html; }
  const field = () => '<label for="name">Tu nombre</label><input id="name" maxlength="14" autocomplete="given-name" required value="' + esc(store.get('name') || '') + '">';
  const menu = (current) => '<div class="menu">' + Object.keys(GAMES).map((k) => '<button class="' + k + '" data-game="' + k + '"' + (k === current ? ' aria-current="true"' : '') + '><b>' +
    esc(GAMES[k].name) + '</b><span>' + esc(GAMES[k].short) + ' Desde ' + GAMES[k].min + ' personas.</span></button>').join('') + '</div>';

  function home(error) {
    page('<main class="paper"><h1>Party Games</h1><p class="lead">Una tele, y cada uno con su móvil.</p>' +
      '<form id="new">' + field() + (error ? '<p class="error" role="alert">' + esc(error) + '</p>' : '') +
      '<h2>Crea una partida</h2>' + menu() + '</form>' +
      '<form id="old"><h2>O entra en una</h2><label for="code">Código de la partida</label><input id="code" inputmode="numeric" pattern="[0-9]{5}" maxlength="5" required>' +
      '<div class="pair"><button value="play">Jugar</button><button value="tv">Usar como tele</button></div></form></main>');
    let game = 'minoria', mode = 'play';
    [].forEach.call(root.querySelectorAll('.menu button'), (b) => b.addEventListener('click', () => { game = b.getAttribute('data-game'); }));
    [].forEach.call(root.querySelectorAll('#old button'), (b) => b.addEventListener('click', () => { mode = b.value; }));
    $('#new').addEventListener('submit', (e) => { e.preventDefault(); create($('#name').value.trim(), game); });
    $('#old').addEventListener('submit', (e) => {
      e.preventDefault();
      const code = $('#code').value.trim();
      if (!validRoom(code)) { $('#code').setCustomValidity('Ese código no es válido'); $('#code').reportValidity(); return; }
      location.href = BASE + (mode === 'tv' ? code : '?j=' + code);
    });
    $('#code').addEventListener('input', () => $('#code').setCustomValidity(''));
  }

  function nameForm() {
    page('<main class="paper"><h1>Party Games</h1><form id="join">' + field() + '<button class="go">Entrar</button></form></main>');
    $('#join').addEventListener('submit', (e) => { e.preventDefault(); remember({ id: uid(), name: $('#name').value.trim(), host: false }); enter(); });
  }

  // La identidad se guarda por sala para poder recargar sin perder el sitio.
  function remember(who) {
    me = who;
    store.set('name', me.name);
    store.set('me:' + room, me);
  }

  function create(name, game) {
    if (!name) return;
    const id = uid();
    page(dark('Creando partida…'));
    createRoom().then((code) => {
      room = code;
      remember({ id, name, host: true, game });
      history.replaceState(null, '', BASE + '?j=' + room);
      enter();
    }, () => home('No se ha podido conectar. Revisa la conexión y vuelve a intentarlo.'));
  }

  // ---------- Partida ----------
  function enter() {
    net = connect(room[0], {
      will: { topic: room + '/in', data: { t: 'bye', id: me.id } },
      onUp(api) {
        up = true;
        ['state', 'tv'].concat(me.host ? 'ask' : []).forEach((t) => api.sub(room + '/' + t));
        if (me.host) vouch(); else api.pub(room + '/ask', {});
        render();
      },
      onDown() { up = false; render(); },
      onMessage(topic, d) {
        if (!d) return;
        if (topic === room + '/ask') { vouch(); return; }
        if (topic === room + '/tv') { if (!d.on && st && st.tv === d.inst) tvOn = false; }
        else if (topic === room + '/state') {
          if (d.end) { finish(); return; }
          tvOn = true; heard = Date.now();
          if (st && st.step !== d.step && st.n === d.n) before = st.x;
          if (d.phase === 'play' || d.phase === 'intro') picking = false;
          st = d;
        }
        sync(); render();
      },
    });
    awake();
    render();
  }

  const mine = () => (st ? st.players.filter((p) => p[0] === me.id)[0] : null);
  const send = (d) => net.pub(room + '/in', Object.assign({ id: me.id }, d));
  // El móvil que creó la sala responde por ella: es lo que permite abrir o cambiar de tele.
  function vouch() { net.pub(room + '/host', { id: me.id, game: me.game, st: st && { game: st.game, n: st.n, players: st.players } }); }
  const pending = () => sent && sent.n === st.n && sent.step === st.step;

  // Reenvía lo que la tele aún no refleja: así no importa si se pierde un mensaje.
  function sync() {
    if (!net || !up || closed) return;
    if (tvOn && Date.now() - heard > 15000) { tvOn = false; render(); }
    if (!st || !tvOn) return;
    const p = mine();
    if (!p || !p[3]) send({ t: 'join', name: me.name });
    if (p) seen = true;
    if (p && pending() && !p[4]) send(Object.assign({ t: 'act', n: st.n }, sent.d));
  }

  function finish() {
    closed = true;
    store.del('me:' + room);
    net.close();
    page(dark('Partida terminada', 'Gracias por jugar.', '<a class="btn" href="' + BASE + '">Crear otra</a>'));
  }
  function quit() {
    closed = true;
    send({ t: 'quit' });
    store.del('me:' + room);
    setTimeout(() => { net.close(); location.href = BASE + '?j=' + room; }, 200);
  }

  function waiting() {
    if (!up) return dark('Conectando…');
    if (!me.host) return dark(seen ? 'La tele se ha desconectado' : 'Esperando a la tele…', seen ? 'La partida sigue en cuanto vuelva.' : 'Si no aparece, escanea otra vez el QR.');
    return '<main class="paper"><h1>' + (seen ? 'La tele se ha desconectado' : 'Abre esto en la tele') + '</h1>' +
      '<p class="url">' + esc(pretty(tvUrl(''))).replace(/\//g, '/<wbr>') + '<b>' + room + '</b></p>' +
      '<p class="lead">Escríbelo en el navegador de la tele. Allí saldrá el QR para que entre todo el mundo.</p>' +
      '<button class="go" data-do="share">Compartir enlace</button></main>';
  }

  function screen() {
    if (!st || !tvOn) return waiting();
    const p = mine();
    if (!p) return dark('Entrando…');
    if (st.phase === 'play') {
      const acted = p[4] || pending();
      if (acted) return dark('Hecho', 'Mira la tele.');
      return VIEWS[st.game].phone({ st, id: me.id, before, mine: sent && sent.n === st.n ? sent.d : null, name: (id) => (st.players.filter((q) => q[0] === id)[0] || [])[1] || '' });
    }
    if (st.phase === 'intro') return dark('Mira la tele', 'Ahí explica cómo se juega.', me.host ? '<button data-do="skip">Saltar explicación</button>' : '');
    const missing = GAMES[st.game].min - st.players.filter((q) => q[3]).length, end = st.phase === 'end';
    if (me.host && picking) return '<main class="paper"><h1>Elige juego</h1>' + menu(st.game) + '<button class="quiet" data-do="pick">Volver</button></main>';
    const go = (label) => '<button class="go" data-do="start"' + (missing > 0 ? ' disabled' : '') + '>' + (missing > 0 ? (missing === 1 ? 'Falta 1 persona' : 'Faltan ' + missing + ' personas') : label) + '</button>' +
      '<button data-do="pick">Cambiar de juego</button>' + (end ? '<button class="quiet" data-do="close">Terminar</button>' : '');
    if (!end) return dark('Estás dentro, ' + esc(p[1]), 'Mira la tele.', me.host ? go('Empezar con ' + plural(st.players.length, 'persona', 'personas')) : '<button class="quiet" data-do="quit">Salir</button>');
    const won = st.winners.indexOf(me.id) >= 0;
    return (won ? paper : dark)(won ? '¡Has ganado!' : 'Fin de la partida', plural(p[2], 'punto', 'puntos') + ' en total.', me.host ? go('Otra partida') : '');
  }

  function render() {
    if (closed || !net) return;
    const html = screen() + (up || !st ? '' : '<p class="off">Reconectando…</p>');
    if (html === shown) return;
    root.innerHTML = html;
    shown = html;
  }

  function target(e, attr) {
    let el = e.target;
    while (el && el !== root && !(el.getAttribute && el.getAttribute(attr))) el = el.parentNode;
    return el && el !== root && el.getAttribute(attr) ? el : null;
  }

  // El remo responde al apoyar el dedo, no al levantarlo.
  root.addEventListener(window.PointerEvent ? 'pointerdown' : 'touchstart', (e) => {
    const el = target(e, 'data-tap');
    if (!el || !st) return;
    send({ t: 'act', n: st.n });
    el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit');
  });

  root.addEventListener('click', (e) => {
    if (!net) return;
    awake();
    const act = target(e, 'data-act'), game = target(e, 'data-game'), cmd = target(e, 'data-do');
    if (act) { sent = { n: st.n, step: st.step, d: JSON.parse(act.getAttribute('data-act')) }; sync(); render(); }
    else if (game) { picking = false; send({ t: 'game', game: game.getAttribute('data-game') }); render(); }
    else if (cmd) {
      const what = cmd.getAttribute('data-do');
      if (what === 'start') { cmd.disabled = true; send({ t: 'start' }); setTimeout(() => { cmd.disabled = false; }, 2000); }
      else if (what === 'pick') { picking = !picking; render(); }
      else if (what === 'quit') quit();
      else if (what === 'close') send({ t: 'close' });
      else if (what === 'skip') send({ t: 'skip' });
      else if (what === 'share') share(cmd);
    }
  });

  function share(btn) {
    const url = tvUrl(room);
    if (navigator.share) navigator.share({ title: 'Party Games en la tele', url }).catch(() => {});
    else if (navigator.clipboard) navigator.clipboard.writeText(url).then(() => { btn.textContent = 'Enlace copiado'; }, () => {});
  }

  const saved = room && store.get('me:' + room);
  if (saved) { me = saved; enter(); }
  else if (room) nameForm();
  else home();
}
