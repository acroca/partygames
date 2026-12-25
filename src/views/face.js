// Los personajes de los jugadores: 64 combinaciones de forma y color, con ojos y boca.
// El borde claro de pegatina los separa de cualquier fondo, también del oscuro del móvil.
const INK = '#20123A';
const COLORS = ['#FF6B4A', '#55C1FF', '#FFD23F', '#7EDB8F', '#FF9CCB', '#B9A2FF', '#FFA94D', '#FFF6DC'];

function blob(waves, depth) {
  let d = '';
  for (let i = 0; i <= 72; i++) {
    const a = (i / 72) * Math.PI * 2, r = 24 + depth * Math.cos(waves * a);
    d += (i ? 'L' : 'M') + (32 + r * Math.sin(a)).toFixed(1) + ' ' + (32 - r * Math.cos(a)).toFixed(1);
  }
  return d + 'z';
}
// [contorno, cuánto bajan los ojos]
const SHAPES = [
  ['M6 32a26 26 0 0 1 52 0a26 26 0 0 1 -52 0z', 0],
  ['M20 7h24a13 13 0 0 1 13 13v24a13 13 0 0 1 -13 13h-24a13 13 0 0 1 -13 -13v-24a13 13 0 0 1 13 -13z', 0],
  ['M32 6c4 0 6 2 8 6l17 33c3 7 0 13 -7 13h-36c-7 0 -10 -6 -7 -13l17 -33c2 -4 4 -6 8 -6z', 7],
  [blob(6, 3.5), 0],
  ['M10 58v-29a22 22 0 0 1 44 0v29l-7 -6l-7.5 6l-7.5 -6l-7.5 6l-7.5 -6z', -2],
  ['M9 7l14 9h18l14 -9v30a23 21 0 0 1 -46 0z', 1],
  [blob(5, 4.5), 1],
  ['M32 5l24 14v26l-24 14l-24 -14v-26z', 0],
];
const pair = (f) => f(23) + f(41);
const ink = (d, w) => '<path d="' + d + '" fill="none" stroke="' + INK + '" stroke-width="' + (w || 3) + '" stroke-linecap="round" stroke-linejoin="round"/>';
const dot = (x, y, r, fill) => '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + (fill || INK) + '"/>';
const EYES = [
  () => pair((x) => dot(x, 29, 3.4)),
  () => pair((x) => dot(x, 28, 7, '#fff') + dot(x + 1.5, 29, 3.4)),
  () => pair((x) => ink('M' + (x - 4) + ' 30a4 4 0 0 1 8 0')),
  () => dot(32, 27, 9.5, '#fff') + dot(33, 28, 4.5),
  () => dot(23, 29, 3.4) + ink('M37 29h8'),
];
const MOUTHS = [
  () => ink('M25 41q7 7 14 0'),
  () => '<path d="M24 40h16a8 8 0 0 1 -16 0z" fill="' + INK + '"/>',
  () => ink('M26 42h12'),
  () => ink('M25 41h14') + '<path d="M29 41h6v5h-6z" fill="#fff" stroke="' + INK + '" stroke-width="2"/>',
  () => dot(32, 43, 3.6),
];

// El dibujo suelto, en un lienzo de 64 x 64, para meterlo en otros SVG.
export function figure(look) {
  const n = (look || 0) % 64, shape = SHAPES[(n + Math.floor(n / 8)) % 8], fill = COLORS[n % 8];
  return '<path d="' + shape[0] + '" fill="none" stroke="#FFF6DC" stroke-width="8" stroke-linejoin="round"/><path d="' + shape[0] + '" fill="' + fill + '" stroke="' + INK + '" stroke-width="3.5" stroke-linejoin="round"/>' +
    '<g transform="translate(0 ' + shape[1] + ')">' + EYES[n % 5]() + MOUTHS[(n * 2 + Math.floor(n / 5)) % 5]() + '</g>';
}
export const face = (look, cls) => '<svg class="face ' + (cls || '') + '" viewBox="-1 -1 66 66" aria-hidden="true">' + figure(look) + '</svg>';
