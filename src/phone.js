// Pantalla del móvil. Pinta lo que dice la tele y manda, como mucho, un toque por paso.
import { connect, validRoom, uid } from './net.js';
import { GAMES } from './room.js';
import { digits } from './games/kit.js';
import { VIEWS } from './views/index.js';
import { dark, paper } from './views/kit.js';
import { face } from './views/face.js';
import { $, esc, plural, tvUrl, pretty, BASE, store } from './util.js';

export function startPhone(room) {
  const root = $('#app');
  let me = null, net = null, st = null, tvOn = false, up = false, closed = false, seen = false, picking = false, shown = '', lock = null, heard = 0, options = 0, buzzed = '';
  // Identifica esta conexión: el aviso tardío de una anterior no nos echa.
  const conn = uid();
  // Lo último que ha tocado esta persona y cómo estaba el juego justo antes del resultado.
  let sent = null, before = null;
  // Lo que está escribiendo y en qué paso, para no perderlo si se repinta la pantalla.
  let draft = null, drafted = null;

  // Últimas medidas del reloj de la tele: [lo que tardó en ir y volver, diferencia con el nuestro].
  const clocks = [];

  document.documentElement.className = 'phone';
  const back = () => { if (!document.hidden) { awake(); if (net && !closed) net.nudge(); } };
  document.addEventListener('visibilitychange', back);
  addEventListener('pageshow', back);
  addEventListener('online', back);
  setInterval(sync, 1500);

  function awake() {
    if (!navigator.wakeLock || document.hidden || !net || (lock && !lock.released)) return;
    navigator.wakeLock.request('screen').then((l) => { lock = l; }, () => {});
  }

  // Pinta una pantalla entera: el fondo llega a los bordes y, si algo no cabe a lo alto, se reduce hasta que quepa.
  function paint(html) {
    root.innerHTML = html;
    const main = getComputedStyle(root.firstChild).backgroundColor, clear = !main || main === 'transparent' || /, 0\)$/.test(main);
    document.body.style.background = clear ? '' : main;
    $('meta[name=theme-color]').setAttribute('content', clear ? '#20123A' : main);
    fit();
  }
  function fit() {
    const page = document.documentElement, main = root.firstChild;
    if (!main) return;
    const over = () => page.scrollHeight > page.clientHeight + 1;
    main.style.zoom = '';
    for (let z = 95; over() && z >= 50; z -= 5) main.style.zoom = z / 100;
    // Solo si de verdad no cabe (un navegador sin zoom, letra enorme) se puede desplazar.
    page.style.overflow = over() ? '' : 'hidden';
  }
  // Con el teclado abierto no se toca nada: la pantalla encoge un momento y vuelve.
  addEventListener('resize', () => { const el = document.activeElement; if (!el || !/^(INPUT|TEXTAREA)$/.test(el.tagName)) fit(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);

  // ---------- Portada y entrada ----------
  function page(html) { shown = ''; paint(html); }
  const field = () => '<label for="name">Tu nombre</label><input id="name" maxlength="14" autocomplete="given-name" required value="' + esc(store.get('name') || '') + '">';
  const menu = (current) => '<div class="menu">' + Object.keys(GAMES).map((k) => '<button class="' + k + '" data-game="' + k + '"' + (k === current ? ' aria-current="true"' : '') + '><b>' +
    esc(GAMES[k].name) + '<small>Desde ' + GAMES[k].min + ' personas</small></b><span>' + esc(GAMES[k].short) + '</span></button>').join('') + '</div>';

  function home() {
    page('<main class="paper"><h1>Party Games</h1><ol class="steps">' +
      '<li>Abre <b>' + esc(pretty(tvUrl('tv'))).replace(/\//g, '/<wbr>') + '</b> en la tele.</li>' +
      '<li>Escanead el QR con los móviles.</li><li>Quien entra primero elige el juego.</li></ol>' +
      '<form id="old"><label for="code">¿No puedes escanearlo? Escribe el código</label><input id="code" inputmode="numeric" pattern="[0-9]{5}" maxlength="5" autocomplete="off" required>' +
      '<button>Entrar</button></form><a class="btn big" href="' + BASE + 'tv">Esta pantalla es la tele</a></main>');
    $('#old').addEventListener('submit', (e) => {
      e.preventDefault();
      const code = $('#code').value.trim();
      if (!validRoom(code)) { $('#code').setCustomValidity('Ese código no es válido'); $('#code').reportValidity(); return; }
      location.href = BASE + '?j=' + code;
    });
    $('#code').addEventListener('input', () => $('#code').setCustomValidity(''));
  }

  function nameForm() {
    page('<main class="paper"><h1>Party Games</h1><form id="join">' + field() + '<button class="go">Entrar</button></form></main>');
    $('#join').addEventListener('submit', (e) => { e.preventDefault(); const name = $('#name').value.trim(); if (!name) return; remember({ id: uid(), name, owner: false }); enter(); });
  }

  // La identidad se guarda por sala para poder recargar sin perder el sitio.
  function remember(who) {
    me = who;
    store.set('name', me.name);
    store.set('me:' + room, me);
  }

  // ---------- Partida ----------
  function enter() {
    net = connect(room[0], {
      will: { topic: room + '/in', data: { t: 'bye', id: me.id, c: conn } },
      onUp(api) {
        up = true;
        ['state', 'tv', 'ask', 'pong/' + me.id].forEach((t) => api.sub(room + '/' + t));
        if (me.owner) vouch(); else api.pub(room + '/ask', {});
        render();
      },
      onDown() { up = false; render(); },
      onMessage(topic, d) {
        if (!d) return;
        if (topic === room + '/ask') { if (me.owner || (st && st.host === me.id)) vouch(); return; }
        if (topic === room + '/pong/' + me.id) { clock(d); return; }
        if (topic === room + '/tv') { if (!d.on && st && st.tv === d.inst) tvOn = false; }
        else if (topic === room + '/state') {
          if (d.end) { finish(); return; }
          tvOn = true; heard = Date.now();
          if (st && st.step !== d.step && st.n === d.n) before = st.x;
          if (d.phase === 'play' || d.phase === 'intro') picking = false; else options = 0;
          // Un menú olvidado no tapa lo siguiente que haya que tocar.
          if (st && st.step !== d.step && Date.now() - options > 6000) options = 0;
          st = d;
          // La sala la abrió la tele y este móvil fue el primero: a partir de ahora responde por ella.
          if (d.owner === me.id && !me.owner) { me.owner = true; store.set('me:' + room, me); }
        }
        sync(); render();
      },
    });
    awake();
    render();
  }

  const mine = () => (st ? st.players.filter((p) => p[0] === me.id)[0] : null);
  const send = (d) => net.pub(room + '/in', Object.assign({ id: me.id }, d));
  // El primer móvil que entró, o el que dirige ahora, responde por ella: permite abrir o cambiar de tele.
  function vouch() { net.pub(room + '/host', { id: me.owner ? me.id : st.owner, st: st && { game: st.blank ? null : st.game, n: st.n, host: st.host, players: st.players } }); }
  const pending = () => sent && sent.n === st.n && sent.step === st.step;

  // La medida más rápida es la más fiable: el error es, como mucho, la mitad de lo que tardó.
  function clock(d) {
    const now = Date.now(), trip = now - d.at;
    if (!(trip >= 0 && trip < 5000)) return;
    clocks.push([trip, d.now + trip / 2 - now]);
    if (clocks.length > 12) clocks.shift();
  }
  const tvTime = () => (clocks.length ? Math.round(Date.now() + clocks.slice().sort((a, b) => a[0] - b[0])[0][1]) : undefined);

  // Reenvía lo que la tele aún no refleja: así no importa si se pierde un mensaje.
  function sync() {
    if (!net || !up || closed) return;
    if (tvOn && Date.now() - heard > 15000) { tvOn = false; render(); }
    if (!st || !tvOn) return;
    const p = mine();
    if (!p || !p[3]) send({ t: 'join', name: me.name, c: conn });
    if (p) seen = true;
    if (st.phase === 'play' && VIEWS[st.game].timed) send({ t: 'ping', at: Date.now() });
    if (p && pending() && !p[4]) send(Object.assign({ t: 'act', n: st.n }, sent.d));
  }

  function finish() {
    closed = true;
    store.del('me:' + room);
    net.close();
    page(dark('¡Hasta la próxima!', 'Gracias por jugar. Para otra partida, escanea el QR nuevo de la tele.'));
  }
  function quit() {
    closed = true;
    send({ t: 'quit' });
    store.del('me:' + room);
    setTimeout(() => { net.close(); location.href = BASE + '?j=' + room; }, 200);
  }

  function waiting() {
    if (!up) return dark('Conectando…');
    if (!me.owner && !(st && st.host === me.id)) return dark(seen ? 'La tele no responde' : 'Esperando a la tele…', seen ? 'La partida sigue en cuanto vuelva.' : 'Si no aparece, escanea otra vez el QR.');
    return '<main class="paper"><h1>' + (seen ? 'La tele no responde' : 'Esperando a la tele…') + '</h1>' +
      '<p class="url">' + esc(pretty(tvUrl(''))).replace(/\//g, '/<wbr>') + '<b>' + room + '</b></p>' +
      '<p class="lead">Abre esta dirección en la tele y seguís donde estabais.</p>' +
      '<button class="go" data-do="share">Compartir enlace</button></main>';
  }

  const pair = (a, b) => '<div class="pair">' + a + b + '</div>';
  const button = (what, label, cls) => '<button data-do="' + what + '"' + (cls ? ' class="' + cls + '"' : '') + '>' + label + '</button>';

  function screen() {
    if (!st || !tvOn) return waiting();
    const p = mine();
    if (!p) return dark('Entrando…');
    const boss = st.host === me.id, mute = button('mute', st.mute ? 'Activar el sonido' : 'Quitar el sonido');
    // Quien dirige lleva un rato sin conexión: cualquiera puede coger el relevo.
    const relay = !boss && st.vacant ? button('claim', 'Dirigir yo la partida') : '';
    // El personaje acompaña a su dueño en las pantallas de espera.
    const own = (html) => html.replace(/^<main class="(dark|paper)">/, (m) => m + face(p[5]));
    const missing = GAMES[st.game].min - st.players.filter((q) => q[3]).length, end = st.phase === 'end';
    const go = (label) => '<button class="go" data-do="start"' + (missing > 0 ? ' disabled' : '') + '>' + (missing > 0 ? (missing === 1 ? 'Falta 1 persona' : 'Faltan ' + missing + ' personas') : label) + '</button>';
    const begin = () => go('Empezar con ' + plural(st.players.length, 'persona', 'personas'));
    if (st.phase === 'intro') {
      return own(dark(st.paused ? 'En pausa' : 'Mira la tele', st.paused ? '' : 'Ahí explica cómo se juega.', boss ? begin() + button('pause', st.paused ? 'Seguir con el vídeo' : 'Pausar el vídeo') + button('skip', 'Quitar el vídeo') : relay));
    }
    if (st.phase === 'play') {
      if (boss && options) return dark('Opciones', '', button('pause', st.paused ? 'Seguir jugando' : 'Pausar', 'go') + mute + button('abort', 'Dejar esta partida') + button('options', 'Volver', 'quiet'));
      const more = boss ? button('options', 'Opciones', 'quiet corner') : '';
      const add = (html) => (boss && /^<main class="(dark|paper)/.test(html) ? html.replace(/^<main class="/, '$&boss ').replace(/<\/main>$/, more + '</main>') : html);
      if (st.paused) return add(own(dark('En pausa', boss ? '' : 'Enseguida seguimos.', boss ? button('pause', 'Seguir jugando', 'go') : relay)));
      if (p[4] || pending()) return add(own(dark('Hecho', 'Mira la tele.')));
      return add(own(VIEWS[st.game].phone({ st, id: me.id, before, mine: sent && sent.n === st.n ? sent.d : null, name: (id) => (st.players.filter((q) => q[0] === id)[0] || [])[1] || '' })));
    }
    if (boss && (picking || st.blank)) return '<main class="paper pick"><h1>¿A qué jugamos?</h1>' + menu(st.blank ? '' : st.game) + (st.blank ? '' : button('pick', 'Volver')) + button('resign', 'Que dirija otra persona', 'quiet') + '</main>';
    if (!end) {
      return own(dark('Hola, ' + esc(p[1]), 'Este es tu personaje. Mira la tele.', boss ? begin() + pair(button('video', 'Ver cómo se juega'), button('pick', 'Cambiar de juego')) + pair(button('look', 'Cambiar de personaje'), mute) : relay + button('look', 'Cambiar de personaje') + button('quit', 'Salir', 'quiet')));
    }
    const won = st.winners.indexOf(me.id) >= 0;
    return own((won ? paper : dark)(won ? '¡Has ganado!' : 'Fin de la partida', 'Llevas ' + plural(p[2], 'punto', 'puntos') + '.', boss ? go('Otra partida') + button('pick', 'Cambiar de juego') + button('close', 'Terminar por hoy', 'quiet') : relay));
  }

  function render() {
    if (closed || !net) return;
    const html = screen() + (up || !st ? '' : '<p class="off">Reconectando…</p>');
    if (html === shown) return;
    // Solo se anima al cambiar de pantalla, no cuando cambia un número.
    const same = title(html) === title(shown), typing = document.activeElement && document.activeElement.id === 'text';
    paint(html);
    const box = $('#text');
    if (box && draft && draft.n === st.n) { box.value = draft.text; if (typing) box.focus(); }
    root.firstChild.classList.add(same ? 'still' : 'in');
    shown = html;
    // Un toque de atención cuando hay que hacer algo (iPhone no lo permite desde la web).
    const call = /class="(ballot|roster|[a-z ]*write)/.test(html) ? st.n + st.step : '';
    if (call && call !== buzzed && navigator.vibrate) navigator.vibrate(80);
    if (call) buzzed = call;
  }
  const title = (html) => (html.match(/<h1>.*?<\/h1>/) || [''])[0];

  function target(e, attr) {
    let el = e.target;
    while (el && el !== root && !(el.getAttribute && el.getAttribute(attr))) el = el.parentNode;
    return el && el !== root && el.getAttribute(attr) ? el : null;
  }

  // El remo responde al apoyar el dedo, no al levantarlo.
  root.addEventListener(window.PointerEvent ? 'pointerdown' : 'touchstart', (e) => {
    const el = target(e, 'data-tap');
    if (!el || !st) return;
    send({ t: 'act', n: st.n, at: tvTime() });
    el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit');
  });

  // Respuestas escritas: lo que hay a medias llega a la tele por si se acaba el tiempo.
  root.addEventListener('input', (e) => {
    if (e.target.id !== 'text' || !st) return;
    // En las respuestas con número solo entran cifras, y se separan los miles según se escriben.
    const size = Number(e.target.getAttribute('data-digits')), raw = e.target.value;
    if (size) { const only = raw.replace(/\D/g, '').slice(0, size), text = only && digits(Number(only)); if (text !== raw) e.target.value = text; }
    draft = { n: st.n, text: e.target.value };
    if (!drafted) drafted = setTimeout(() => { drafted = null; if (st && draft.n === st.n && !pending()) send({ t: 'act', n: draft.n, draft: draft.text }); }, 600);
  });
  function answer() {
    const text = $('#text').value.trim();
    if (!text) { $('#text').focus(); return; }
    sent = { n: st.n, step: st.step, d: { text } };
    $('#text').blur();
    sync(); render();
  }
  root.addEventListener('submit', (e) => { if (e.target.id === 'answer') { e.preventDefault(); answer(); } });
  root.addEventListener('keydown', (e) => { if (e.target.id === 'text' && e.key === 'Enter' && !e.isComposing) { e.preventDefault(); answer(); } });
  // Al cerrar el teclado, el iPhone puede dejar la página desplazada.
  root.addEventListener('focusout', () => setTimeout(() => scrollTo(0, 0), 50));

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
      else if (what === 'close') { if (cmd.getAttribute('data-sure')) send({ t: 'close' }); else { cmd.setAttribute('data-sure', '1'); cmd.textContent = 'Toca otra vez para cerrar la sala'; } }
      else if (what === 'resign') { picking = false; send({ t: 'resign' }); }
      else if (what === 'options') { options = options ? 0 : Date.now(); render(); }
      else if (what === 'pause' || what === 'abort') { options = 0; send({ t: what }); render(); }
      else if (['video', 'skip', 'mute', 'look', 'claim'].indexOf(what) >= 0) send({ t: what });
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
