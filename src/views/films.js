// Los vídeos explicativos: 30 segundos por juego (INTRO en room.js), con personajes que juegan
// una partida. Si cambian las reglas o los puntos de un juego, se cambia aquí su guion.
import { figure } from './face.js';
import { film, phone, box, dot, line, word, part, INK, A, B, PALE, SUN } from './film.js';

const LOOK = { lola: 12, paco: 14, nuria: 3, teo: 1, carmen: 2, hugo: 13 };
const NAME = { lola: 'Lola', paco: 'Paco', nuria: 'Nuria', teo: 'Teo', carmen: 'Carmen', hugo: 'Hugo' };
const floor = (f) => f.add('floor', box(-2000, 575, 5600, 1000, INK, 'opacity=".12"'));
const ballot = box(-29, -50, 58, 48, A) + box(-29, -2, 58, 48, B) + dot(0, -26, 11, INK) + box(-10, 12, 20, 20, INK);
const done = box(-29, -50, 58, 96, INK) + line('M-14 0l10 11l19 -22', 8, SUN);
const crown = line('M-44 0v-48l22 20l22 -34l22 34l22 -20v48z', 17, PALE) + '<path d="M-44 0v-48l22 20l22 -34l22 34l22 -20v48z" fill="' + SUN + '" stroke="' + INK + '" stroke-width="7" stroke-linejoin="round"/>';
const choice = (a, b) => box(-322, -154, 322, 308, A) + box(0, -154, 322, 308, B) + dot(-161, -62, 40, INK) + box(125, -98, 72, 72, INK) + word(-161, 70, 74, a) + word(161, 70, 74, b);
const coin = (text) => dot(0, 0, 34, SUN, 'stroke="' + INK + '" stroke-width="6"') + word(0, 14, 40, text);

// Pone a varias personas con el móvil listo para votar.
function crew(f, at) {
  Object.keys(at).forEach((id) => {
    f.person(id, LOOK[id], NAME[id], at[id], part(id + '-si', ballot) + part(id + '-ya', done));
    f.at(id + '-si'); f.at(id + '-ya', { o: 0 });
  });
}
function vote(f, t, id) {
  f.to(t, id + '-m', { s: 0.85 }, 0.08); f.to(t + 0.08, id + '-m', { s: 1 }, 0.2, 'back');
  f.to(t + 0.08, id + '-ya', { o: 1 }, 0.01); f.cue(t + 0.08, 'pop');
}

const FILMS = {
  minoria(f) {
    const row = ['lola', 'paco', 'nuria', 'teo', 'carmen'], at = {};
    row.forEach((id, i) => { at[id] = { x: 180 + i * 310, y: 460 }; });
    floor(f);
    f.tv({ ask: choice('Playa', 'Montaña'), who: box(-322, -154, 644, 308, INK) + word(0, -10, 76, '¿Quién está', PALE) + word(0, 70, 76, 'en minoría?', PALE),
      count: choice('Playa', 'Montaña') + box(-322, -154, 322, 308, '#3A2B57') + word(-161, 10, 170, '3', '#CFC4E4') + word(-161, 90, 60, 'Playa', '#CFC4E4') + box(1, -154, 321, 308, B) + word(161, 10, 170, '2') + word(161, 90, 60, 'Montaña') });
    crew(f, at);
    // Las tres vidas de cada uno, debajo del nombre.
    row.forEach((id) => {
      f.add(id + '-v', [0, 1, 2].map((k) => dot(k * 34 - 34, 0, 12, 'none', 'stroke="' + INK + '" stroke-width="5"') + part(id + k, dot(k * 34 - 34, 0, 12, INK))).join(''), { x: at[id].x, y: 636 });
      [0, 1, 2].forEach((k) => f.at(id + k));
    });
    const walk = (t, id, x) => { f.to(t, id, { x }, 0.8, 'both'); f.to(t, id + '-v', { x }, 0.8, 'both'); };
    const hurt = (t, id, k) => { f.to(t, id + k, { o: 0 }, 0.3); f.wave(t, t + 0.8, id, 'x', 12, 6); };

    f.say(0, 'La tele enseña <b>dos opciones</b>. Hay que votar la que creas que votará <b>menos gente</b>.');
    f.screen(0.5, 'ask'); f.cue(0.5, 'open');
    row.forEach((id, i) => f.hop(1 + i * 0.12, id, 25));
    f.say(5, 'Antes, <b>hablad, prometed y mentid</b> todo lo que queráis.');
    f.bubble(5.4, 9.8, 200, 370, '¡Yo voto playa!'); f.wave(5.4, 7.4, 'lola', 'r', 6, 2.5); f.cue(5.4, 'pop');
    f.bubble(7.2, 10.4, 1385, 370, 'Y yo, ¡lo juro!'); f.wave(7.2, 9.2, 'carmen', 'r', 6, 2.5); f.cue(7.2, 'pop');
    f.say(10.8, '<b>Votad en el móvil</b>, en secreto y con un solo toque.');
    f.cue(10.8, 'vote');
    row.forEach((id, i) => { f.show(10.9 + i * 0.1, id + '-m'); f.to(10.9, id + '-ad', { r: -65 }); vote(f, 12.4 + [0.9, 0, 1.4, 0.4, 1.9][i], id); });
    f.screen(15.2, 'who'); f.cue(15.2, 'roll');
    f.say(15.2, 'Y se descubre el pastel…');
    row.forEach((id) => { f.hide(15.4, id + '-m'); f.to(15.4, id + '-ad', { r: -30 }); });
    walk(16.2, 'lola', 130); walk(16.2, 'paco', 340); walk(16.2, 'nuria', 550); walk(16.2, 'teo', 1130); walk(16.2, 'carmen', 1400);
    f.screen(18, 'count'); f.cue(18, 'fall');
    f.say(18, 'La <b>mayoría pierde una vida</b>. Y quien no vota, también.');
    ['lola', 'paco', 'nuria'].forEach((id) => hurt(18.4, id, 2));
    f.cheer(18.3, 'carmen'); f.cheer(18.5, 'teo'); f.bubble(18.9, 22, 1385, 340, '¡Era mentira!');
    f.say(22.2, 'Sin vidas te conviertes en <b>fantasma</b>: sigues votando y sumando puntos.');
    hurt(22.6, 'paco', 1); hurt(23.2, 'paco', 0); f.cue(23.2, 'calm');
    f.to(23.6, 'paco', { o: 0.45, y: 430 }, 0.6); f.wave(23.8, 30, 'paco', 'y', 14, 0.5);
    f.arms(22.3, 'carmen', 30); f.arms(22.3, 'teo', 30);
    f.say(26, '<b>Ganan los últimos en pie.</b> 1 punto por acertar la minoría y 3 más por ganar.');
    ['teo', 'carmen'].forEach((id) => { f.add(id + '-c', crown, { x: f.now(id).x, y: 384, s: 0.01, o: 0 }); f.show(26.2, id + '-c'); f.arms(26.3, id, 155); });
    f.cue(26.2, 'good'); f.confetti(26.2);
  },

  disimula(f) {
    const row = ['lola', 'paco', 'nuria', 'carmen', 'teo'];
    const x = (i) => 180 + i * 310;
    floor(f);
    f.tv({ n3: word(0, 90, 260, '3'), n2: word(0, 90, 260, '2'), n1: word(0, 90, 260, '1'), go: box(-322, -154, 644, 308, SUN) + word(0, 45, 150, '¡Actuad!'),
      who: word(0, -10, 88, '¿Quién') + word(0, 80, 88, 'disimulaba?'), drum: box(-322, -154, 644, 308, INK) + word(0, 35, 100, 'Era…', PALE), teo: box(-322, -154, 644, 308, SUN) + word(0, 60, 180, '¡Teo!') }, { x: 800, y: 190, s: 0.01, o: 0 });
    row.forEach((id, i) => f.person(id, LOOK[id], NAME[id], { x: x(i), y: 460 }));
    // Aquí los móviles se ven grandes, porque lo que importa es qué pone en cada uno.
    row.forEach((id, i) => {
      const spy = id === 'teo', text = (a, b, c, fill) => word(0, -30, 46, a, fill) + word(0, 18, 46, b, fill) + word(0, 66, 46, c, fill);
      f.add(id + '-g', box(-88, -122, 176, 244, INK, 'rx="24" stroke="' + PALE + '" stroke-width="6"') + box(-72, -100, 144, 200, spy ? A : PALE) + (spy ? word(0, 0, 96, '?') + word(0, 62, 38, 'Disimula') : text('Tienes', 'mucho', 'frío')), { x: x(i), y: 256, s: 0.01, o: 0 });
    });

    f.say(0, 'El móvil os da a todos <b>la misma escena</b>, en secreto.');
    row.forEach((id, i) => { if (id !== 'teo') { f.show(0.7 + i * 0.25, id + '-g'); f.cue(0.7 + i * 0.25, 'pop'); } });
    f.say(4.8, 'A todos menos a los <b>impostores</b>, que no saben cuál es y tienen que disimular.');
    f.show(5.2, 'teo-g'); f.cue(5.2, 'calm'); f.wave(5.6, 7.2, 'teo', 'x', 9, 5); f.arms(5.6, 'teo', 110); f.arms(8, 'teo', 30);
    f.say(9.6, 'A la de tres, <b>actuad todos a la vez y sin hablar</b>.');
    row.forEach((id) => f.hide(9.4, id + '-g'));
    f.show(9.8, 'tv'); [['n3', 10.1], ['n2', 11], ['n1', 11.9]].forEach((n) => { f.screen(n[1], n[0]); f.cue(n[1], 'tick'); });
    f.screen(12.8, 'go'); f.cue(12.8, 'go');
    row.slice(0, 4).forEach((id, i) => f.shiver(12.9 + i * 0.06, 17.2, id));
    // Teo no sabe qué hacer, baila y acaba copiando a los demás.
    f.bubble(13.1, 14.3, 1420, 372, '¿¿??');
    f.arms(14.3, 'teo', 140); f.wave(14.3, 15.4, 'teo', 'r', 14, 2.5); f.arms(15.5, 'teo', 30, 0.1); f.shiver(15.6, 17.2, 'teo');
    f.say(17.6, 'Luego <b>discutid y votad</b> en el móvil quién estaba disimulando.');
    f.screen(17.6, 'who'); f.cue(17.6, 'vote');
    f.bubble(18, 21, 205, 370, '¡Teo iba tarde!'); f.wave(18, 19.6, 'lola', 'r', 6, 2.5); f.cue(18, 'pop');
    f.bubble(19.4, 21.8, 1400, 370, '¿Yo? ¡Qué va!'); f.wave(19.4, 21, 'teo', 'r', 6, 2.5); f.cue(19.4, 'pop');
    row.forEach((id, i) => { const k = i === 4; f.throw(21.8 + i * 0.12, [x(i), 440], k ? [490, 366] : [1330 + i * 60, 366], dot(0, 0, 24, A, 'stroke="' + INK + '" stroke-width="6"'), 27.6); f.cue(21.8 + i * 0.12, 'pop'); });
    f.screen(23.2, 'drum'); f.cue(23.2, 'roll');
    f.screen(24.6, 'teo'); f.cue(24.6, 'good'); f.arms(24.7, 'teo', 155); f.hop(24.7, 'teo');
    ['lola', 'paco', 'nuria', 'carmen'].forEach((id, i) => f.cheer(24.8 + i * 0.08, id));
    f.say(24.6, '<b>1 punto</b> por descubrir a un impostor. Si se libra, el impostor gana <b>2</b>.');
    f.say(27.8, 'Son <b>4 rondas</b>, y ganar la partida da <b>3 puntos más</b>.');
  },

  apuestas(f) {
    const row = ['lola', 'hugo', 'paco', 'carmen', 'nuria', 'teo'], X = [130, 370, 640, 960, 1230, 1470], at = {};
    row.forEach((id, i) => { at[id] = { x: X[i], y: 460 }; });
    floor(f);
    f.add('da', dot(0, 0, 112, A, 'stroke="' + INK + '" stroke-width="8"'), { x: 640, y: 455, s: 0.01, o: 0 });
    f.add('db', box(-104, -104, 208, 208, B, 'stroke="' + INK + '" stroke-width="8"'), { x: 960, y: 455, s: 0.01, o: 0 });
    const secs = (n) => word(0, 90, 250, n);
    f.tv({ dare: word(0, -60, 44, 'RETO') + word(0, 14, 80, 'Aguantar a') + word(0, 96, 80, 'la pata coja'), s3: secs('27'), s2: secs('26'), s1: secs('25'), s0: secs('24'), win: box(-322, -154, 644, 308, SUN) + word(0, -10, 92, '¡Gana') + word(0, 88, 110, 'Paco!') });
    crew(f, at);

    f.say(0, 'La tele saca a <b>dos personas</b> y les pone un <b>reto</b>.');
    f.screen(0.5, 'dare'); f.cue(0.5, 'open');
    f.show(1.6, 'da'); f.cheer(1.6, 'paco'); f.show(2.2, 'db'); f.cheer(2.2, 'carmen'); f.cue(1.6, 'pop'); f.cue(2.2, 'pop');
    f.arms(3.8, 'paco', 30); f.arms(3.8, 'carmen', 30);
    f.say(4.4, 'Otra persona es el <b>jurado</b>: no compite ni apuesta.');
    f.add('jury', box(-78, -27, 156, 54, INK, 'rx="27"') + word(0, 13, 38, 'Jurado', SUN), { x: 1470, y: 640, s: 0.01, o: 0 });
    f.show(4.7, 'jury'); f.cheer(4.7, 'teo'); f.arms(6.8, 'teo', 30); f.cue(4.7, 'calm');
    f.say(7.8, 'Los demás <b>apostáis en el móvil</b> por quien creáis que ganará.');
    f.cue(7.8, 'vote');
    [['lola', 0], ['hugo', 0.4], ['nuria', 0.8]].forEach(([id, d]) => { f.show(8, id + '-m'); f.to(8, id + '-ad', { r: -65 }); vote(f, 9.1 + d, id); f.hide(11.8, id + '-m'); f.to(11.8, id + '-ad', { r: -30 }); });
    f.throw(9.9, [130, 440], [900, 640], coin('1')); f.throw(10.3, [370, 440], [980, 640], coin('1')); f.throw(10.7, [1230, 440], [640, 640], coin('1'));
    f.say(12.2, '<b>¡A la pista!</b> El duelo es de verdad: en la sala, no en el móvil.');
    f.cue(12.2, 'go');
    ['paco', 'carmen'].forEach((id) => { f.to(12.5, id + '-pd', { r: -80 }); f.arms(12.5, id, 95); });
    [['s3', 12.7], ['s2', 13.8], ['s1', 14.9], ['s0', 16]].forEach((n) => { f.screen(n[1], n[0]); f.cue(n[1], 'tick'); });
    f.wave(12.7, 17.9, 'paco', 'r', 5, 0.9); f.wave(12.7, 15, 'carmen', 'r', 7, 1.1); f.wave(15, 16.8, 'carmen', 'r', 17, 1.5);
    f.bubble(13, 15.8, 215, 370, '¡Vamos, Carmen!'); f.cheer(13, 'lola'); f.cheer(14.4, 'hugo'); f.arms(17, 'lola', 30); f.arms(17, 'hugo', 30);
    f.to(16.8, 'carmen', { r: 88, y: 520, x: 990 }, 0.45, 'in'); f.cue(16.9, 'fall');
    f.say(18, 'El <b>jurado</b> decide quién lo ha hecho mejor y lo marca en su móvil.');
    f.show(18.2, 'teo-m'); f.to(18.2, 'teo-m', { x: -92 }, 0.01); f.to(18.2, 'teo-ai', { r: 65 }); vote(f, 19.6, 'teo'); f.bubble(19.8, 22, 1440, 370, '¡Paco!'); f.hide(21.8, 'teo-m'); f.to(21.8, 'teo-ai', { r: 30 });
    f.to(18, 'paco-pd', { r: 0 }); f.arms(18, 'paco', 30); f.to(18.4, 'carmen', { r: 0, y: 460, x: 960 }, 0.5); f.to(18.4, 'carmen-pd', { r: 0 }); f.arms(18.4, 'carmen', 30);
    f.add('crown', crown, { x: 640, y: 384, s: 0.01, o: 0 });
    f.screen(20.1, 'win'); f.cue(20.1, 'good'); f.show(20.2, 'crown'); f.arms(20.2, 'paco', 155);
    f.say(22.4, 'Acertar da <b>1 punto</b>, o <b>2</b> si ibas contra la mayoría.');
    f.cheer(22.7, 'nuria'); f.throw(22.7, [1230, 440], [1230, 330], coin('+2')); f.cue(22.7, 'vote');
    f.say(26, 'Ganar el duelo da <b>2 puntos</b>, y ganar la partida, <b>3 más</b>.');
    f.throw(26.3, [640, 420], [500, 350], coin('+2')); f.cue(26.3, 'good'); f.confetti(26.3);
  },

  regata(f) {
    const teams = [['c', ['nuria', 'paco', 'lola'], 130, A], ['z', ['hugo', 'teo', 'carmen'], 415, '#2F9FE0']];
    teams.forEach(([k, ids, y, color]) => {
      f.add('l' + k, box(-2000, y, 5600, 285, color) + box(-2000, y + 200, 5600, 85, INK, 'opacity=".16"') + box(1330, y, 30, 285, PALE) + [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => box(1330 + (i % 2) * 15, y + i * 32, 15, 29, INK)).join('') +
        dot(1420, y + 235, 14, 'none', 'stroke="' + INK + '" stroke-width="6"') + dot(1466, y + 235, 14, 'none', 'stroke="' + INK + '" stroke-width="6"') + part(k + 'w', dot(1420, y + 235, 14, INK)));
      f.at(k + 'w', { o: 0 });
      f.add('b' + k, ids.map((id, i) => part(id, '<g transform="scale(1.6) translate(-32 -32)">' + figure(LOOK[id]) + '</g>' + part(id + '-r', line('M0 0v92', 20, PALE) + line('M0 0v92', 11)) + part(id + '-m', '<g transform="scale(.7)">' + phone(part(id + '-t', box(-29, -50, 58, 96, SUN))) + '</g>'))).join('') +
        '<path d="M-210 36h430q-10 66 -76 66h-290q-50 0 -64 -66z" fill="' + INK + '"/>', { x: -300, y: y + 150 });
      ids.forEach((id, i) => { f.at(id, { x: -130 + i * 125, y: -8 }); f.at(id + '-r', { x: 30, y: 40, r: 35 }); f.at(id + '-m', { x: 0, y: -92, s: 0.01, o: 0 }); f.at(id + '-t', { o: 0 }); });
    });
    const tap = (t, id) => { f.to(t, id + '-t', { o: 1 }, 0.01); f.to(t + 0.22, id + '-t', { o: 0 }, 0.15); f.to(t, id + '-r', { r: -35 }, 0.15); f.to(t + 0.3, id + '-r', { r: 35 }, 0.3); f.to(t, id, { y: -20 }, 0.12); f.to(t + 0.15, id, { y: -8 }, 0.2); };
    let labels = 0;
    const label = (t, y, text) => { const id = 'n' + labels++; f.add(id, word(0, 0, 64, text), { x: 1480, y, s: 0.01, o: 0 }); f.show(t, id); f.hide(t + 0.95, id); };
    const together = (t, step) => { teams[0][1].forEach((id) => tap(t, id)); f.to(t + 0.05, 'bc', { x: f.now('bc').x + step }, 0.6); f.cue(t, 'splash'); label(t + 0.1, 250, '¡Todos!'); };

    f.say(0, 'Cada equipo es una <b>barca</b> y cada móvil es un <b>remo</b>.');
    f.to(0.4, 'bc', { x: 240 }, 1.4); f.to(0.7, 'bz', { x: 240 }, 1.4); f.cue(0.4, 'open');
    teams.forEach((t) => t[1].forEach((id, i) => { f.show(2.4 + i * 0.2, id + '-m'); f.cue(2.4 + i * 0.2, 'pop'); }));
    f.say(5, 'Tocad <b>todos a la vez</b> y la barca avanza. Que alguien marque el ritmo a gritos.');
    [6, 7.5, 9, 10.5].forEach((t) => { f.bubble(t - 0.25, t + 0.6, f.now('bc').x + 160, 88 + 65, '¡Ya!'); together(t, 125); });
    f.say(12, 'Si cada uno va <b>por libre</b>, no se mueve. Y <b>aporrear</b> tampoco sirve.');
    [12.4, 13.5, 14.6, 15.7].forEach((t) => { tap(t, 'teo'); tap(t + 0.5, 'carmen'); f.to(t, 'bz', { x: f.now('bz').x + 14 }, 0.5); label(t + 0.1, 535, '1 de 3'); });
    for (let t = 12.3; t < 16.6; t += 0.42) tap(t, 'hugo');
    f.wave(12.4, 16.8, 'bz', 'r', 2.5, 1.7); f.cue(12.6, 'calm');
    f.say(17.2, 'No hace falta mirar el móvil: <b>ojos en la tele</b> y oídos en quien manda.');
    [17.8, 19, 20.2, 21.4].forEach((t) => { f.bubble(t - 0.2, t + 0.55, f.now('bc').x + 160, 153, '¡Ya!'); together(t, 95); });
    f.to(23, 'cw', { o: 1 }, 0.1); f.cue(23, 'good'); f.confetti(23); [0, 0.45, 0.9].forEach((d) => teams[0][1].forEach((id, i) => f.hop(23.1 + d + i * 0.07, id, 22)));
    f.say(23, 'Gana el equipo que llegue primero <b>dos veces</b>: <b>3 puntos</b> por persona.');
  },

  ingenio(f) {
    const row = ['lola', 'paco', 'nuria', 'teo', 'carmen'], at = {};
    row.forEach((id, i) => { at[id] = { x: 180 + i * 310, y: 460 }; });
    const ask = (y) => box(-322, -154, 644, 84, PALE) + word(0, y, 42, 'Debajo de mi cama vive…');
    const answers = box(-322, -70, 322, 224, A) + box(0, -70, 322, 224, B) + word(-161, 62, 60, 'Un calcetín') + word(161, 62, 60, 'Un pulpo');
    const card = (x, y, text) => box(x - 150, y - 38, 300, 76, PALE, 'stroke="' + INK + '" stroke-width="5"') + word(x, y + 14, 38, text);
    floor(f);
    f.tv({ hush: word(0, -10, 84, 'Escribid algo') + word(0, 74, 84, 'gracioso'), duel: ask(-98) + answers,
      win: ask(-98) + box(-322, -70, 322, 224, '#3A2B57') + word(-161, 50, 120, '1', '#CFC4E4') + word(-161, 116, 44, 'Un calcetín', '#CFC4E4') + box(0, -70, 322, 224, B) + word(161, 50, 120, '2') + word(161, 116, 44, 'Un pulpo'),
      all: box(-322, -154, 644, 308, '#B9A2FF') + word(0, -92, 52, 'Todos contra todos') + card(-160, -20, 'Un yogur') + card(160, -20, 'Tres patos') + card(-160, 80, 'El wifi') + card(160, 80, 'Un moco') });
    crew(f, at);
    // Los móviles, en grande: la frase a medias y lo que escribe cada uno.
    const big = (id, x, text) => {
      f.add(id + '-g', box(-128, -122, 256, 244, INK, 'rx="24" stroke="' + PALE + '" stroke-width="6"') + box(-112, -100, 224, 200, '#B9A2FF') + word(0, -58, 36, 'Debajo de mi') + word(0, -20, 36, 'cama vive…') + box(-98, 6, 196, 74, '#fff', 'stroke="' + INK + '" stroke-width="5"') + part(id + '-t', word(0, 55, 36, text)), { x, y: 262, s: 0.01, o: 0 });
      f.at(id + '-t', { o: 0 });
    };
    big('lola', 180, 'Un calcetín'); big('carmen', 1420, 'Un pulpo');

    f.say(0, 'En el móvil te sale <b>una frase a medias</b>. A otra persona le toca <b>la misma</b>.');
    f.screen(0.5, 'hush'); f.cue(0.5, 'open');
    f.show(1.2, 'lola-g'); f.cue(1.2, 'pop'); f.show(1.7, 'carmen-g'); f.cue(1.7, 'pop');
    f.say(5, 'Complétala con <b>lo más gracioso</b> que se te ocurra. ¡Y que no te la vean!');
    f.wave(5.2, 7, 'lola', 'r', 5, 2); f.to(6.6, 'lola-t', { o: 1 }, 0.1); f.cue(6.6, 'pop'); f.hop(6.7, 'lola', 25);
    f.wave(5.6, 8, 'carmen', 'r', 5, 2); f.to(7.8, 'carmen-t', { o: 1 }, 0.1); f.cue(7.8, 'pop'); f.hop(7.9, 'carmen', 25);
    f.hide(9.8, 'lola-g'); f.hide(9.8, 'carmen-g');
    f.say(10, 'La tele <b>enfrenta las dos respuestas</b>, sin decir de quién son.');
    f.screen(10.2, 'duel'); f.cue(10.2, 'go');
    ['paco', 'nuria', 'teo'].forEach((id, i) => { f.wave(11 + i * 0.2, 13.6, id, 'r', 8, 2.5); f.hop(11.2 + i * 0.3, id, 30); }); f.bubble(11.2, 13.8, 490, 370, '¡Ja, ja, ja!'); f.cue(11.2, 'pop');
    f.say(14.4, 'Los demás <b>votáis en el móvil</b> la que más gracia os haga.');
    f.cue(14.4, 'vote');
    ['paco', 'nuria', 'teo'].forEach((id, i) => { f.show(14.6, id + '-m'); f.to(14.6, id + '-ad', { r: -65 }); vote(f, 16 + i * 0.5, id); f.hide(18.4, id + '-m'); f.to(18.4, id + '-ad', { r: -30 }); });
    f.screen(19, 'win'); f.cue(19, 'good'); f.cheer(19.1, 'carmen'); f.bubble(19.4, 22.6, 1385, 340, '¡Era la mía!');
    f.say(19, 'Ganar un duelo da <b>2 puntos</b>. Si hay empate, <b>1</b> para cada uno.');
    f.throw(20, [1420, 420], [1230, 350], coin('+2'), 23.4); f.arms(22.8, 'carmen', 30);
    f.say(24, 'Al final, <b>todos contra todos</b>: vale el <b>doble</b>. Ganar la partida da <b>3 más</b>.');
    f.screen(24.2, 'all'); f.cue(24.2, 'open');
    f.add('crown', crown, { x: 800, y: 384, s: 0.01, o: 0 });
    f.show(26.2, 'crown'); f.arms(26.2, 'nuria', 155); f.cue(26.2, 'good'); f.confetti(26.2);
  },

  ojo(f) {
    const row = ['lola', 'paco', 'nuria', 'teo', 'carmen'], SAYS = { lola: '3', paco: '25', nuria: '8', teo: '100', carmen: '12' }, x = (i) => 180 + i * 310;
    floor(f);
    f.tv({ ask: word(0, -66, 62, '¿Cuántos huesos hay') + word(0, 10, 62, 'en el cuello de') + word(0, 86, 62, 'una jirafa?'),
      drum: box(-322, -154, 644, 308, INK) + word(0, -50, 84, 'Y la respuesta', PALE) + word(0, 32, 84, 'es…', PALE),
      seven: box(-322, -154, 644, 308, SUN) + word(0, 10, 200, '7') + word(0, 74, 60, 'huesos') });
    row.forEach((id, i) => {
      f.person(id, LOOK[id], NAME[id], { x: x(i), y: 460 });
      // El móvil, en grande, con el número que escribe cada uno.
      f.add(id + '-g', box(-88, -122, 176, 244, INK, 'rx="24" stroke="' + PALE + '" stroke-width="6"') + box(-72, -100, 144, 200, '#D3EE5A') + word(0, -48, 30, '¿Cuántos?') + box(-60, -22, 120, 92, '#fff', 'stroke="' + INK + '" stroke-width="5"') + part(id + '-t', word(0, 48, 72, SAYS[id])), { x: x(i), y: 262, s: 0.01, o: 0 });
      f.at(id + '-t', { o: 0 });
    });

    f.say(0, 'La tele pregunta por <b>un número</b> que casi nadie sabe.');
    f.screen(0.5, 'ask'); f.cue(0.5, 'open');
    row.forEach((id, i) => f.wave(1.4 + i * 0.15, 3.6, id, 'r', 7, 1.2)); f.bubble(2, 4.4, 1400, 370, '¡Ni idea!'); f.cue(2, 'pop');
    f.say(4.8, 'Escribe en el móvil <b>el que te parezca</b>. No hace falta acertar.');
    f.cue(4.8, 'vote'); f.to(4.8, 'tv', { o: 0 }, 0.2);
    row.forEach((id, i) => { f.show(5.2 + i * 0.1, id + '-g'); const t = 6.8 + [0.6, 1.5, 0, 2.1, 2.7][i]; f.to(t, id + '-t', { o: 1 }, 0.1); f.hop(t + 0.1, id, 25); f.cue(t, 'pop'); });
    row.forEach((id) => f.hide(11.2, id + '-g'));
    f.say(11.6, 'La tele enseña lo que ha dicho <b>todo el mundo</b>…');
    f.to(11.5, 'tv', { o: 1 }, 0.2); f.screen(11.8, 'drum'); f.cue(12.6, 'roll');
    row.forEach((id, i) => f.bubble(12 + i * 0.15, 15.8, x(i), 372, SAYS[id]));
    f.say(15.8, '…y la respuesta. Gana <b>quien más se acerque</b>.');
    f.screen(15.9, 'seven'); f.cue(15.9, 'good'); f.cheer(16.1, 'nuria'); f.arms(18.6, 'nuria', 30);
    f.say(19.2, 'Son <b>2 puntos</b> para quien más se acerca y <b>1</b> para el siguiente. Clavarlo da <b>1 más</b>.');
    f.throw(19.6, [x(2), 440], [x(2), 345], coin('+2'), 24.2); f.cue(19.6, 'pop'); f.throw(20.8, [x(0), 440], [x(0), 345], coin('+1'), 24.2); f.cue(20.8, 'pop'); f.hop(20.9, 'lola');
    f.say(24.6, 'Son <b>7 preguntas</b>, y la última vale el doble. Ganar la partida da <b>3 puntos más</b>.');
    f.add('crown', crown, { x: x(2), y: 384, s: 0.01, o: 0 });
    f.show(26.2, 'crown'); f.arms(26.2, 'nuria', 155); f.cue(26.2, 'good'); f.confetti(26.2);
  },
};

const made = {};
export const movie = (game) => made[game] || (made[game] = film(FILMS[game]));
