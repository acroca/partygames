import { esc } from '../util.js';

// ---------- Tele ----------
export const nameOf = (g, id) => (g.players[id] ? g.players[id].name : '');
export const shape = (k) => '<i class="shape ' + k + '"></i>';
const SHAPES = { a: 'round', b: 'square' };

export const clock = '<b id="clock" class="clock"></b>';
export const facts = (one, two) => '<p class="facts">' + one + (two ? '<br>' + two : '') + '</p>';
export const band = (inner, cls) => '<footer class="band ' + (cls || '') + '">' + inner + '</footer>';
export const say = (html, big) => '<p class="say' + (big ? ' big' : '') + '">' + html + '</p>';
export const fit = (tag, text) => '<' + tag + ' class="fit"><span>' + esc(text) + '</span></' + tag + '>';

export function half(k, title, inner, cls) {
  return '<section class="half ' + k + ' ' + (cls || '') + '">' + shape(SHAPES[k]) + fit('h2', title) + (inner || '') + '</section>';
}
export const play = (body, foot, cls) => '<main class="play ' + (cls || '') + '">' + body + foot + '</main>';
export const halves = (a, b) => '<div class="halves">' + a + b + '</div>';
export const tally = (g, ids) => '<strong class="num">' + ids.length + '</strong><p class="names' + (ids.length > 16 ? ' many' : '') + '">' +
  ids.map((id) => esc(nameOf(g, id))).join(', ') + '</p>';
export const side = (win, k) => (!win ? '' : win === k ? 'win' : 'lose');

// ---------- Móvil ----------
export const dark = (title, text, extra) => '<main class="dark"><h1>' + title + '</h1>' + (text ? '<p>' + text + '</p>' : '') + (extra || '') + '</main>';
export const paper = (title, text, extra) => '<main class="paper"><h1>' + title + '</h1>' + (text ? '<p class="lead">' + text + '</p>' : '') + (extra || '') + '</main>';
const act = (d) => ' data-act="' + esc(JSON.stringify(d)) + '"';

export function ballot(question, a, b) {
  const opt = (k, text) => '<button class="' + k + '"' + act({ opt: k }) + '>' + shape(SHAPES[k]) + '<span>' + esc(text) + '</span></button>';
  return '<main class="ballot"><p>' + question + '</p>' + opt('a', a) + opt('b', b) + '</main>';
}
export function roster(question, people) {
  return '<main class="roster"><h1>' + question + '</h1><div>' + people.map((p) => '<button' + act({ who: p[0] }) + '>' + esc(p[1]) + '</button>').join('') + '</div></main>';
}
