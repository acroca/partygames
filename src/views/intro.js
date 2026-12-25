// «Cómo se juega»: lo que enseña la tele la primera vez que se juega a algo en una sala.
import { GAMES } from '../room.js';
import { esc } from '../util.js';
import { clock, band, say } from './kit.js';

const INK = '#20123A', A = '#FF6B4A', B = '#55C1FF', PALE = '#FFF6DC', SUN = '#FFD23F';
const box = (x, y, w, h, fill, more) => '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + fill + '" ' + (more || '') + '/>';
const dot = (x, y, r, fill) => '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + fill + '"/>';
const line = (d, w) => '<path d="' + d + '" fill="none" stroke="' + INK + '" stroke-width="' + (w || 4) + '" stroke-linecap="round" stroke-linejoin="round"/>';
const word = (x, y, size, text, fill) => '<text x="' + x + '" y="' + y + '" font-size="' + size + '" fill="' + (fill || INK) + '" text-anchor="middle" font-family="Passion, Impact, sans-serif" font-weight="700">' + text + '</text>';
const person = (x, y, fill) => dot(x, y, 7, fill) + '<path d="M' + (x - 11) + ' ' + (y + 28) + 'v-8a11 11 0 0 1 22 0v8z" fill="' + fill + '"/>';
const phone = (x, y, inner) => box(x, y, 26, 44, INK, 'rx="4"') + box(x + 3, y + 5, 20, 34, PALE) + (inner || '');
const cross = (x, y) => line('M' + (x - 9) + ' ' + (y - 6) + 'l18 26m0 -26l-18 26', 4);
const boat = (x, y, fill, oars) => '<path d="M' + x + ' ' + y + 'h70a16 12 0 0 1 -16 14h-46z" fill="' + fill + '"/>' + (oars || '');

// [dibujo de 120 x 72, frase]
const GUIDE = {
  minoria: {
    steps: [
      [box(6, 8, 54, 44, A) + box(60, 8, 54, 44, B) + dot(33, 30, 10, INK) + box(78, 21, 18, 18, INK) + line('M50 62h20'), 'Salen dos opciones. Hablad, prometed y mentid.'],
      [phone(47, 12, box(50, 17, 20, 17, A) + box(50, 34, 20, 17, B)) + line('M30 60l14 -14m0 10v-10h-10', 5), 'Votad en secreto con un toque.'],
      [[16, 40, 64].map((x) => person(x, 24, A) + cross(x, 30)).join('') + person(100, 24, B), 'La mayoría pierde una vida. Ganan los últimos en pie.'],
    ],
    points: '<b>1 punto</b> por acertar la minoría y <b>3 más</b> por ganar. Quien no vota también pierde una vida. Sin vidas, sigues como fantasma.',
  },
  disimula: {
    steps: [
      [phone(14, 14, word(27, 40, 11, '¡Ay!')) + phone(47, 14, word(60, 40, 11, '¡Ay!')) + phone(80, 14, word(93, 42, 24, '?', A)), 'El móvil os da a todos la misma escena. A los impostores, no.'],
      [[24, 60, 96].map((x, i) => person(x, 28, i === 2 ? A : INK) + line('M' + (x - 10) + ' 46l-7 -16m27 16l7 -16')).join('') + word(60, 16, 16, '3, 2, 1…'), 'A la de tres, actuad a la vez y sin hablar.'],
      [person(24, 30, INK) + person(50, 30, INK) + person(100, 30, A) + line('M64 40h18m-7 -7l7 7l-7 7', 5), 'Discutid y votad quién estaba disimulando.'],
    ],
    points: '<b>1 punto</b> por descubrir a un impostor y <b>2</b> si eres impostor y te libras. Son 4 rondas, y ganar da <b>3 más</b>.',
  },
  apuestas: {
    steps: [
      [person(30, 28, A) + person(90, 28, B) + word(60, 48, 24, 'VS'), 'La tele saca a dos personas y les pone un reto.'],
      [phone(47, 12, box(50, 17, 20, 17, A) + box(50, 34, 20, 17, B)) + dot(24, 34, 11, SUN) + word(24, 40, 17, '1') + dot(96, 34, 11, SUN) + word(96, 40, 17, '2'), 'Los demás apostáis con un toque por quien creáis que ganará.'],
      [person(28, 28, A) + '<path d="M18 16l5 5l5 -8l5 8l5 -5v-0v9h-20z" fill="' + SUN + '" transform="translate(0 -9)"/>' + person(92, 28, INK) + line('M76 40h-26m7 -7l-7 7l7 7', 5), 'Hacen el duelo, y quien arbitra elige al ganador en su móvil.'],
    ],
    points: '<b>1 punto</b> por acertar, o <b>2</b> si aciertas contra la mayoría. Ganar el duelo da <b>2</b>, y la partida, <b>3 más</b>.',
  },
  regata: {
    steps: [
      [boat(22, 44, INK) + [36, 53, 70].map((x) => dot(x, 34, 7, PALE)).join('') + line('M8 66h104', 4), 'Cada equipo es una barca y cada móvil es un remo.'],
      [[14, 47, 80].map((x) => phone(x, 18, dot(x + 13, 40, 7, A))).join('') + word(60, 14, 16, '¡YA!'), 'Tocad todos a la vez, mirando a la tele. Así avanza la barca.'],
      [[14, 47, 80].map((x, i) => phone(x, 18, dot(x + 13, 40, i === 2 ? 3 : 7, i === 2 ? INK : A))).join('') + cross(93, 33), 'Quien va por libre o aporrea no suma.'],
    ],
    points: 'Elegid a alguien que marque el ritmo en voz alta. Gana el equipo que llegue primero <b>dos veces</b>: <b>3 puntos</b> por persona.',
  },
};

export function intro(g) {
  const guide = GUIDE[g.game];
  return '<main class="play intro ' + g.game + '"><h1>' + esc(GAMES[g.game].name) + '</h1><ol class="steps">' +
    guide.steps.map((s) => '<li><svg viewBox="0 0 120 72" aria-hidden="true">' + s[0] + '</svg><p>' + s[1] + '</p></li>').join('') +
    '</ol>' + band(clock + say(guide.points)) + '</main>';
}
