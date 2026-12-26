// Los seis juegos a la vez, cada uno con su tele y sus móviles (Chromium), contra el broker local.
// CHROME=/ruta/a/chrome npm run test:e2e [minoria disimula apuestas regata ingenio ojo]
import assert from 'node:assert/strict';
import { existsSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { serve } from '../scripts/dev.mjs';

const executablePath = [process.env.CHROME, '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', '/usr/bin/google-chrome'].find((p) => p && existsSync(p));
const shots = fileURLToPath(new URL('./shots/', import.meta.url));
mkdirSync(shots, { recursive: true });
const NAMES = ['Marta', 'Leo', 'Abuela Carmen', 'Ñaki', 'Sofía'];
const HOME = 'http://localhost:8090/partygames/';
// Lo que deja ver Safari con sus barras en un iPhone normal; los demás móviles, de estrecho a ancho.
const PHONE = { width: 390, height: 664 };
const SIZES = [[320, 454], [360, 640], [375, 553], [412, 780], [430, 740]].map((s) => ({ width: s[0], height: s[1] }));
const TV = { width: 1920, height: 1080 };
const stop = await serve(8090);
const browser = await chromium.launch({ executablePath });
const errors = [];

// En un móvil todo cabe siempre: nada se sale de ancho, nada obliga a bajar y no hace falta reducirlo mucho.
const fits = () => setInterval(() => {
  const h1 = document.querySelector('h1'), root = document.documentElement, main = document.querySelector('main');
  const fail = (why) => console.log('NO CABE ' + screen.width + 'x' + screen.height + ' «' + (h1 ? h1.textContent : '') + '» ' + why);
  if (!main || !main.classList.contains('still') && main.classList.contains('in') && main.getAnimations({ subtree: true }).length) return;
  if (root.scrollHeight > root.clientHeight + 1) fail('de alto: ' + root.scrollHeight);
  if (root.scrollWidth > screen.width + 1) fail('de ancho: ' + root.scrollWidth);
  if (/dark|paper/.test(main.className) && !main.querySelector('.corner') && main.firstChild.getBoundingClientRect().top > (innerHeight - main.lastChild.getBoundingClientRect().bottom) + 60) fail('descentrado');
  if (main.style.zoom && main.style.zoom < 0.8) fail('sin reducirlo a ' + main.style.zoom);
  [].forEach.call(document.querySelectorAll('#app *'), (el) => {
    if (el.closest('svg') && el.tagName !== 'svg') return;
    const r = el.getBoundingClientRect(), out = r.right > screen.width + 1 || r.left < -1 || r.bottom > innerHeight + 1 || r.top < -1;
    const cut = el.clientWidth && (el.scrollWidth > el.clientWidth + 1 || (el.tagName === 'BUTTON' && el.scrollHeight > el.clientHeight + 1));
    if (r.width && (out || cut)) fail((out ? 'fuera: ' : 'cortado: ') + el.tagName + '.' + el.className + ' ' + el.textContent.slice(0, 40));
  });
}, 150);

async function open(url, size, init, arg) {
  const mobile = size !== TV;
  const ctx = await browser.newContext({ viewport: size, hasTouch: mobile, isMobile: mobile });
  const page = await ctx.newPage();
  page.setDefaultTimeout(20000);
  page.on('pageerror', (e) => errors.push(url + ' ' + e.message));
  if (mobile) {
    await page.addInitScript(fits);
    page.on('console', (m) => { if (/^NO CABE/.test(m.text()) && errors.indexOf(m.text()) < 0) errors.push(m.text()); });
  }
  if (init) await page.addInitScript(init, arg);
  await page.goto(url);
  return page;
}
const text = (page, t) => page.getByText(t).first().waitFor();
// Las capturas esperan a que acaben las animaciones de entrada.
const snap = async (page, name) => { await page.waitForTimeout(350); await page.screenshot({ path: shots + name + '.png' }); };
// El reloj de la tele va 4 veces más rápido.
const fast = () => { const now = Date.now.bind(Date), t0 = now(); Date.now = () => t0 + (now() - t0) * 4; };
// Un móvil con mala conexión: todo lo que envía y recibe llega `lag` ms tarde (±20 %) y en orden.
const slow = (lag) => {
  const Raw = window.WebSocket;
  const pipe = (fn) => {
    const queue = []; let last = 0;
    const run = () => { while (queue.length && queue[0][0] <= performance.now()) fn(queue.shift()[1]); if (queue.length) setTimeout(run, Math.max(1, queue[0][0] - performance.now())); };
    return (x) => { last = Math.max(last, performance.now() + lag * (0.8 + Math.random() * 0.4)); queue.push([last, x]); if (queue.length === 1) setTimeout(run, last - performance.now()); };
  };
  window.WebSocket = function (url, protocols) {
    const ws = new Raw(url, protocols), send = ws.send.bind(ws); let handler = null;
    ws.send = pipe((x) => { if (ws.readyState === 1) send(x); });
    ws.addEventListener('message', pipe((e) => handler && handler(e)));
    Object.defineProperty(ws, 'onmessage', { set(f) { handler = f; }, get() { return handler; } });
    return ws;
  };
};
const code = (s) => { const n = Number(s.slice(1)); return s[0] + String((n + 1) % 10000).padStart(4, '0'); };

// La tele abre la sala y nadie escribe nada en ella: el primer móvil elige el juego.
async function room(game, speed = fast, lag = 0) {
  const tv = await open(HOME + 'tv', TV, speed);
  await tv.waitForSelector('.lobby .qr');
  const id = await tv.textContent('.scan p b:last-child');
  if (game === 'disimula') await snap(tv, 't0-tele');
  const enter = async (name, k) => {
    const p = await open(HOME + '?j=' + id, k ? SIZES[k - 1] : PHONE, lag * k ? slow : null, lag * k);
    await p.fill('#name', name);
    await p.click('text=Entrar');
    await text(p, /Hola, |A qué jugamos/);
    return p;
  };
  // Normalmente dirige Albert. En Disimula escanea antes Marta y le cede el mando.
  const early = game === 'disimula' ? [await enter(NAMES[0], 1)] : [], albert = await enter('Albert', 0);
  let host = early[0] || albert;
  await text(host, '¿A qué jugamos?'); await text(tv, (early[0] ? NAMES[0] : 'Albert') + ' elige el juego');
  if (early[0]) {
    await text(albert, 'Hola, ');
    await snap(host, 't1-elegir'); await snap(tv, 't2-eligiendo');
    // Recargar la tele vuelve a la misma sala, y quien dirige puede ceder el mando.
    await tv.reload();
    await text(tv, NAMES[0] + ' elige el juego');
    assert.equal(await tv.textContent('.scan p b:last-child'), id);
    await host.click('text=Que dirija otra persona');
    await text(tv, 'Que alguien pulse'); await snap(tv, 't3-sin-direccion');
    await albert.click('text=Dirigir yo la partida');
    await text(albert, '¿A qué jugamos?');
    host = albert;
  }
  await host.click('[data-game=' + game + ']');
  await tv.waitForSelector('.lobby.' + game);
  const phones = [albert].concat(early, await Promise.all(NAMES.slice(early.length).map((name, i) => enter(name, i + 1 + early.length))));
  await tv.waitForFunction(() => document.querySelectorAll('#people li').length === 6);
  await tv.waitForTimeout(400);
  await snap(tv, game + '-0-sala');
  return { id, host, tv, phones };
}
async function begin(host, tv, game) {
  // El vídeo solo sale si se pide.
  if (game === 'disimula') { await host.click('[data-do=start]'); return; }
  await host.click('text=Ver cómo se juega');
  await tv.waitForSelector('.intro.' + game); await tv.waitForTimeout(150);
  await tv.waitForFunction(() => document.querySelector('#cap').textContent);
  if (game === 'apuestas') {
    // El vídeo se para con la pausa y sigue después.
    const frame = () => tv.evaluate(() => document.querySelector('.film').innerHTML);
    await host.click('text=Pausar el vídeo'); await tv.waitForSelector('.paused');
    await tv.waitForTimeout(150); const still = await frame(); await tv.waitForTimeout(500);
    assert.ok(await frame() === still, 'el vídeo sigue moviéndose en pausa');
    await host.click('text=Seguir con el vídeo'); await tv.waitForSelector('#app:not(.paused)');
    await tv.waitForFunction((old) => document.querySelector('.film').innerHTML !== old, still);
  }
  await snap(tv, game + '-0b-explicacion');
  if (game === 'minoria') await snap(host, 'mc-explicacion');
  if (game === 'regata') { await host.click('text=Quitar el vídeo'); await tv.waitForSelector('.lobby.regata'); }
  await host.click('[data-do=start]');
}
const each = (list, fn) => Promise.all(list.map(fn));

const PLAY = {
  async minoria() {
    await each([PHONE].concat(SIZES), async (size) => {
      const p = await open(HOME, size);
      await text(p, 'Escanead el QR'); await p.waitForTimeout(600);
      if (size === PHONE) await snap(p, 'm0-portada');
      await p.fill('#code', '99999'); await p.click('text=Entrar');
      assert.ok(await p.evaluate(() => document.querySelector('#code').validationMessage), 'acepta un código imposible');
      await p.context().close();
    });
    const { id, host, tv, phones } = await room('minoria');
    const lost = await open(HOME + code(id), TV);
    await text(lost, 'No encuentro la partida');
    await lost.context().close();
    await tv.reload();
    await tv.waitForFunction(() => document.querySelectorAll('#people li').length === 6);
    await begin(host, tv, 'minoria');
    await tv.waitForSelector('.play .clock'); await tv.waitForTimeout(300); await snap(tv, 'minoria-1-hablar');
    for (let round = 1; round <= 3; round++) {
      await each(phones, (p) => p.waitForSelector('.ballot'));
      if (round === 1) { await snap(tv, 'minoria-2-votar'); await snap(host, 'm2-votar'); }
      await each(phones, (p, i) => p.click(i < 1 ? '.a' : '.b'));
      await tv.waitForSelector('.reveal');
      await Promise.all([text(phones[3], round < 3 ? 'Pierdes una vida' : 'Sin vidas'), text(host, '¡En minoría!')]);
      await tv.waitForTimeout(900); await snap(tv, 'minoria-3-resultado-' + round);
      if (round === 1) await snap(phones[3], 'm2b-vida');
      await tv.waitForSelector('.play .clock, .end');
    }
    await text(tv, '¡Gana Albert!'); await text(host, '¡Has ganado!');
    await tv.waitForTimeout(700); await snap(tv, 'minoria-4-final'); await snap(host, 'm3-final');

    // Cambiar de juego sin volver a escanear, conservando los puntos.
    await host.click('text=Cambiar de juego'); await snap(host, 'm4-elegir');
    await host.click('[data-game=regata]');
    await tv.waitForSelector('.lobby.regata');
    assert.equal(await tv.locator('#people li').count(), 6);
    // Un móvil que recarga conserva su sitio; una segunda tele toma el relevo.
    await phones[4].reload(); await text(phones[4], 'Hola, ');
    await snap(phones[4], 'm4b-sala');
    const look = () => phones[4].evaluate(() => document.querySelector('.face').innerHTML), first = await look();
    await phones[4].click('text=Cambiar de personaje');
    await phones[4].waitForFunction((old) => document.querySelector('.face').innerHTML !== old, first);
    const tv2 = await open(HOME + id, TV);
    await tv2.waitForSelector('.lobby.regata');
    await tv2.waitForFunction(() => document.querySelectorAll('#people li').length === 6);
    await text(tv, 'La partida sigue en otra pantalla');
    await tv2.context().close();
    await text(host, 'La tele no responde');
  },

  async disimula() {
    const { id, host, tv, phones } = await room('disimula');
    await begin(host, tv, 'disimula');
    for (let round = 1; round <= 4; round++) {
      await text(tv, 'Mirad el móvil');
      await each(phones, (p) => p.waitForSelector('.paper h1'));
      if (round === 2) {
        await host.click('text=Opciones'); await snap(host, 'md-opciones'); await host.click('text=Pausar');
        await tv.waitForSelector('.paused'); await text(phones[2], 'En pausa'); await tv.waitForTimeout(3500);
        await snap(tv, 'disimula-6-pausa');
        await host.click('text=Seguir jugando'); await tv.waitForSelector('#app:not(.paused)');
        await each(phones, (p) => p.waitForFunction(() => !/En pausa/.test(document.body.innerText)));
      }
      const read = await each(phones, (p) => p.textContent('h1'));
      const imp = read.findIndex((t) => t.startsWith('Disimula'));
      assert.ok(imp >= 0 && read.filter((t) => t.startsWith('Disimula')).length === 1);
      assert.equal(new Set(read).size, 2);
      if (round === 1) { await snap(tv, 'disimula-1-mirad'); await snap(phones[(imp + 1) % 6], 'm5-escena'); await snap(phones[imp], 'm6-impostor'); }
      await text(tv, '¡Actuad!');
      if (round === 1) await snap(tv, 'disimula-2-actuad');
      await each(phones, (p) => p.waitForSelector('.roster'));
      if (round === 1) { await snap(tv, 'disimula-3-votad'); await snap(host, 'm7-acusar'); }
      const name = ['Albert'].concat(NAMES)[imp];
      await each(phones, (p, i) => (i === imp ? p.locator('.roster button').first().click() : p.click('.roster button:has-text("' + name + '")')));
      await text(tv, 'Vuestras sospechas'); await tv.waitForTimeout(300); if (round === 1) await snap(tv, 'disimula-3b-sospechas');
      await text(tv, '¡' + name + '!'); await text(tv, '¡Le habéis pillado!'); await text(phones[imp], 'Te han pillado');
      await tv.waitForTimeout(500);
      if (round === 1) await snap(tv, 'disimula-4-resultado');
    }
    await tv.waitForSelector('.end'); await tv.waitForTimeout(800); await snap(tv, 'disimula-5-final');
    await host.click('text=Terminar por hoy'); await host.click('text=Toca otra vez');
    await text(tv, '¡Hasta la próxima!'); await each(phones, (p) => text(p, '¡Hasta la próxima!'));
    // OK en el mando deja la tele lista con una sala nueva.
    await text(tv, '¡Hasta la próxima!'); await tv.keyboard.press('Enter');
    await tv.waitForSelector('.lobby .qr');
    assert.notEqual(await tv.textContent('.scan p b:last-child'), id);
    // La sala nueva recuerda las cuatro escenas que ya han salido.
    assert.equal(await tv.evaluate(() => { const get = (k) => JSON.parse(localStorage.getItem('partygames2:' + k)); return get('tv:' + get('tv')).used.disimula.length; }), 4);
  },

  async apuestas() {
    const { host, tv, phones } = await room('apuestas');
    await begin(host, tv, 'apuestas');
    for (let round = 1; round <= 3; round++) {
      await tv.waitForSelector('.topic');
      await each(phones, (p) => p.waitForFunction(() => /Te toca|Eres el jurado|¿Quién ganará/.test(document.body.innerText)));
      const role = await each(phones, (p) => p.evaluate(() => (/Te toca/.test(document.body.innerText) ? 'duo' : /Eres el jurado/.test(document.body.innerText) ? 'judge' : 'bet')));
      assert.deepEqual(role.slice().sort(), ['bet', 'bet', 'bet', 'duo', 'duo', 'judge']);
      if (round === 1) { await snap(tv, 'apuestas-1-apostad'); await snap(phones[role.indexOf('bet')], 'm8-apostar'); await snap(phones[role.indexOf('duo')], 'm9-duelo'); }
      let first = true;
      for (const [i, p] of phones.entries()) if (role[i] === 'bet') { await p.click(first ? '.a' : '.b'); first = false; }
      const judge = phones[role.indexOf('judge')];
      await tv.waitForSelector('#secs'); await tv.waitForTimeout(600);
      if (round === 1) { await judge.waitForSelector('.more'); await snap(judge, 'm9b-juez'); }
      if (round === 1) await snap(tv, 'apuestas-2-duelo');
      await judge.click('.a');
      await tv.waitForSelector('.reveal'); await text(tv, 'Apuesta doble');
      await Promise.all([text(phones[role.indexOf('bet')], '¡Acertaste!'), text(phones[role.lastIndexOf('bet')], 'Has fallado')]);
      await tv.waitForTimeout(700); if (round === 1) await snap(tv, 'apuestas-3-resultado');
      await tv.waitForSelector('.topic, .end');
    }
    await tv.waitForSelector('.end'); await tv.waitForTimeout(800); await snap(tv, 'apuestas-4-final');
    // Quien dirige se queda sin batería: otra persona coge el relevo y sigue la fiesta.
    await host.context().close();
    await phones[1].click('text=Dirigir yo la partida');
    await phones[1].click('text=Cambiar de juego'); await phones[1].click('[data-game=minoria]');
    await tv.waitForSelector('.lobby.minoria');
    // Dejar a medias una partida devuelve a la sala.
    await phones[1].click('[data-do=start]');
    await tv.waitForSelector('.play .clock');
    await phones[1].click('text=Opciones'); await phones[1].click('text=Dejar esta partida');
    await tv.waitForSelector('.lobby.minoria');
  },

  // A velocidad real y con móviles que tardan de 0 a 500 ms: cuenta cuándo se toca, no cuándo llega.
  async regata() {
    const { host, tv, phones } = await room('regata', null, 100);
    await begin(host, tv, 'regata');
    await tv.waitForSelector('.lanes .crowd'); await snap(tv, 'regata-1-equipos');
    await each(phones, (p) => p.waitForSelector('.oar')); await snap(host, 'ma-equipo');
    const team = await each(phones, (p) => p.getAttribute('main', 'class'));
    const mine = team[0], good = phones.filter((_, i) => team[i] === mine), bad = phones.filter((_, i) => team[i] !== mine);
    assert.equal(good.length, 3);
    await each(phones, (p) => p.waitForSelector('[data-tap]'));
    await snap(host, 'mb-remar');
    await tv.waitForTimeout(3300);
    // Un equipo rema a la vez; en el otro, uno va por libre.
    const row = (list, every) => each(list, (p) => p.evaluate((ms) => {
      const hit = () => { const el = document.querySelector('[data-tap]'); if (el) el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); };
      const next = Math.ceil((Date.now() + 200) / 1000) * 1000 - Date.now();
      setTimeout(() => { hit(); setInterval(hit, ms); }, next);
    }, every));
    await Promise.all([row(good, 900), row(bad.slice(0, 2), 900), row(bad.slice(2), 230)]);
    await tv.waitForTimeout(9000); await snap(tv, 'regata-2-carrera');
    const x = await tv.evaluate(() => [0, 1].map((i) => parseFloat(document.getElementById('boat' + i).style.left)));
    const [a, b] = mine.includes(' c') ? x : x.reverse();
    assert.ok(a > 15 && a > b * 1.4, 'avance ' + x);
    await tv.waitForFunction(() => /¡Gana el equipo/.test(document.body.innerText), null, { timeout: 40000 });
    await snap(tv, 'regata-3-meta'); await text(host, '¡Carrera ganada!');
    await text(tv, 'Carrera 2.'); await snap(tv, 'regata-4-revancha');
  },

  async ingenio() {
    const { host, tv, phones } = await room('ingenio');
    await begin(host, tv, 'ingenio');
    const SAY = ['Un pulpo', 'Mi hermana en pijama y con patines', 'Electroencefalografistas submarinos a pie', 'Una ñu', '¿Yo qué sé? <b>Nada</b> & punto', 'Una croqueta gigante que canta ópera :)'];
    for (let round = 1; round <= 4; round++) {
      await each(phones, (p) => p.waitForSelector('#text'));
      if (round === 1) { await snap(phones[1], 'mi-escribir-pequeno'); await snap(host, 'mi-escribir'); }
      // Uno se queda a medias y otro pide ayuda a la tele; lo escrito aguanta aunque se repinte la pantalla.
      await each(phones, async (p, i) => {
        if (i === 5 && round === 1) { await p.click('text=Que conteste la tele'); return; }
        await p.fill('#text', SAY[i]);
        if (i === 4 && round === 1) return;
        if (i === 0) await p.press('#text', 'Enter'); else await p.click('text=Enviar');
        await text(p, 'Hecho');
      });
      if (round === 1) { await tv.waitForFunction(() => /Falta Ñaki/.test(document.body.innerText)); await snap(tv, 'ingenio-1-escribid'); assert.equal(await phones[4].inputValue('#text'), SAY[4]); }
      if (round === 4) await snap(tv, 'ingenio-5-ultima');
      for (let duel = 1; duel <= (round < 4 ? 3 : 1); duel++) {
        await tv.waitForSelector('.band.hot');
        const seen = await tv.textContent('main');
        if (round === 1 && duel === 1) await snap(tv, 'ingenio-2-votad');
        if (round === 4) { await each(phones, (p) => p.waitForSelector('.choices')); await tv.waitForTimeout(500); await snap(tv, 'ingenio-6-todos'); await snap(host, 'mj-todos'); await snap(phones[1], 'mj-todos-pequeno'); assert.equal(await host.locator('.choices button').count(), 5); }
        const roles = await each(phones, async (p) => { await p.waitForFunction(() => /Es tu duelo/.test(document.body.innerText) || document.querySelector('.ballot, .choices')); return (await p.locator('.ballot, .choices').count()) > 0; });
        assert.equal(roles.filter((x) => x).length, round < 4 ? 4 : 6);
        if (round === 1 && duel === 1) await snap(phones[roles.indexOf(true)], 'mj-votar');
        await each(phones.filter((_, i) => roles[i]), (p, i) => p.locator('.ballot button, .choices button').nth(round < 4 ? (i ? 1 : 0) : 0).click());
        await tv.waitForFunction(() => document.querySelector('.by'));
        assert.ok(seen && !/undefined|null/.test(await tv.textContent('main')));
        await tv.waitForTimeout(600); if (round === 1 && duel < 3) await snap(tv, 'ingenio-3-resultado-' + duel); if (round === 4) await snap(tv, 'ingenio-7-resultado');
        if (round === 1 && duel === 1) await text(phones[roles.indexOf(false)], /Has ganado|Otra vez será/);
        await tv.waitForFunction(() => !document.querySelector('.by'));
      }
      if (round < 4) { await text(tv, 'Así vais'); if (round === 1) await snap(tv, 'ingenio-4-asi-vais'); }
    }
    await tv.waitForSelector('.end'); await tv.waitForTimeout(700); await snap(tv, 'ingenio-8-final');
  },

  async ojo() {
    const { host, tv, phones } = await room('ojo');
    await begin(host, tv, 'ojo');
    const SAY = ['250', '12', '1300000', '90', '7', '0'];
    for (let round = 1; round <= 7; round++) {
      await each(phones, (p) => p.waitForSelector('#text'));
      if (round === 1) {
        await snap(phones[1], 'mk-numero-pequeno');
        // Solo entran cifras y los miles se separan solos.
        await host.locator('#text').pressSequentially('1a2,3456'); assert.equal(await host.inputValue('#text'), '123.456');
        await snap(host, 'mk-numero'); await host.fill('#text', '');
      }
      // En la primera, uno se queda a medias: vale lo que haya escrito.
      await each(phones, async (p, i) => {
        await p.fill('#text', SAY[i]);
        if (i === 4 && round === 1) return;
        if (i === 0) await p.press('#text', 'Enter'); else await p.click('text=Enviar');
        await text(p, 'Hecho');
      });
      if (round === 1) { await tv.waitForFunction(() => /Falta Ñaki/.test(document.body.innerText)); await snap(tv, 'ojo-1-pregunta'); }
      await tv.waitForSelector('.said'); assert.equal(await tv.locator('.said li').count(), 6);
      if (round === 1) { await snap(tv, 'ojo-2-dicho'); await text(host, 'Mira la tele'); }
      await tv.waitForSelector('.podium');
      if (round === 1) { await tv.waitForTimeout(600); await snap(tv, 'ojo-3-respuesta'); }
      const said = await each(phones, async (p) => { await text(p, /Clavado|Qué buen ojo|Casi|Otra vez será/); return p.textContent('h1'); });
      assert.ok(said.some((t) => /Clavado|Qué buen ojo/.test(t)));
      if (round === 1) { await snap(phones[said.findIndex((t) => /Clavado|Qué buen ojo/.test(t))], 'ml-acierto'); await snap(phones[said.findIndex((t) => /Otra vez/.test(t))], 'ml-fallo'); }
      if (round === 3) { await text(tv, 'Así vais'); await snap(tv, 'ojo-4-asi-vais'); }
      await tv.waitForFunction(() => !document.querySelector('.podium'));
    }
    await tv.waitForSelector('.end'); await tv.waitForTimeout(700); await snap(tv, 'ojo-5-final');
  },
};

const wanted = process.argv.slice(2).filter((k) => PLAY[k]);
let failed = 0;
try {
  await each(wanted.length ? wanted : Object.keys(PLAY), (k) => PLAY[k]().then(() => console.log('ok ' + k), (e) => { failed++; console.log('FALLA ' + k + ': ' + e.stack.split('\n').slice(0, 6).join('\n')); }));
  if (errors.length) { failed++; console.log(errors.join('\n')); }
} finally {
  await browser.close();
  stop();
}
process.exit(failed ? 1 : 0);
