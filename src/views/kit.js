import { esc } from '../util.js';
import { face } from './face.js';

// ---------- Tele ----------
export const nameOf = (g, id) => (g.players[id] ? g.players[id].name : '');
export const faceOf = (g, id, cls) => (g.players[id] ? face(g.players[id].look, cls) : '');
export const shape = (k) => '<i class="shape ' + k + '"></i>';
const SHAPES = { a: 'round', b: 'square' };

export const clock = '<b id="clock" class="clock"></b>';
export const facts = (one, two) => '<p class="facts">' + one + (two ? '<br>' + two : '') + '</p>';
// `timed`: la franja lleva encima una barra que se vacía con el tiempo del paso.
export const band = (inner, cls) => '<footer class="band ' + (cls || '') + '">' + (inner.indexOf('class="clock"') >= 0 ? '<i id="bar" class="bar"></i>' : '') + inner + '</footer>';
export const say = (html, big) => '<p class="say' + (big ? ' big' : '') + '">' + html + '</p>';
export const fit = (tag, text) => '<' + tag + ' class="fit"><span>' + esc(text) + '</span></' + tag + '>';

export function half(k, title, inner, cls) {
  return '<section class="half ' + k + ' ' + (cls || '') + '">' + shape(SHAPES[k]) + fit('h2', title) + (inner || '') + '</section>';
}
export const play = (body, foot, cls) => '<main class="play ' + (cls || '') + '">' + body + foot + '</main>';
export const halves = (a, b) => '<div class="halves">' + a + b + '</div>';
export const side = (win, k) => (!win ? '' : win === k ? 'win' : 'lose');

// Grupo de personajes con su nombre; el tamaño depende de cuántos sean.
export function crowd(g, ids, extra) {
  const size = ids.length <= 4 ? 'l' : ids.length <= 9 ? 'm' : ids.length <= 18 ? 's' : 'xs';
  return '<ul class="crowd ' + size + '">' + ids.map((id, i) => {
    const more = extra ? extra(id) : '';
    return '<li style="animation-delay:' + Math.min(i * 60, 900) + 'ms"' + (more.indexOf('data-out') >= 0 ? ' class="out"' : '') + '>' + faceOf(g, id) + '<b>' + esc(nameOf(g, id)) + '</b>' + more + '</li>';
  }).join('') + '</ul>';
}
// Resultado de una opción: cuántos, qué y quiénes.
export const count = (g, k, title, ids, cls, extra) => '<section class="half score ' + k + ' ' + cls + '"><header><strong class="num">' + ids.length + '</strong>' + fit('h2', title) + '</header>' + crowd(g, ids, extra) + '</section>';

export function confetti() {
  const colors = ['a', 'b', 's', 'p', 'i'];
  let out = '';
  for (let i = 0; i < 60; i++) {
    out += '<i class="' + colors[i % 5] + '" style="left:' + (Math.random() * 100).toFixed(1) + '%;animation-delay:' + (Math.random() * 2.5).toFixed(2) + 's;animation-duration:' + (2.8 + Math.random() * 2.4).toFixed(2) + 's"></i>';
  }
  return '<div class="confetti" aria-hidden="true">' + out + '</div>';
}

// ---------- Móvil ----------
export const dark = (title, text, extra) => '<main class="dark"><h1>' + title + '</h1>' + (text ? '<p>' + text + '</p>' : '') + (extra || '') + '</main>';
export const paper = (title, text, extra) => '<main class="paper"><h1>' + title + '</h1>' + (text ? '<p class="lead">' + text + '</p>' : '') + (extra || '') + '</main>';
const act = (d) => ' data-act="' + esc(JSON.stringify(d)) + '"';

export function ballot(question, a, b, more) {
  const opt = (k, text) => '<button class="' + k + '"' + act({ opt: k }) + '>' + shape(SHAPES[k]) + '<span>' + esc(text) + '</span></button>';
  return '<main class="ballot"><p>' + question + '</p>' + opt('a', a) + opt('b', b) + (more ? '<button class="more"' + act({ opt: 'x' }) + '>' + more + '</button>' : '') + '</main>';
}
export function roster(question, people) {
  return '<main class="roster"><h1>' + question + '</h1><div>' + people.map((p) => '<button' + act({ who: p[0] }) + '>' + face(p[5]) + '<span>' + esc(p[1]) + '</span></button>').join('') + '</div></main>';
}
// Varias respuestas escritas por la gente, una por fila.
export const choices = (question, opts) => '<main class="roster choices"><h1>' + question + '</h1><div>' + opts.map((o) => '<button' + act({ who: o[0] }) + '><span>' + esc(o[1]) + '</span></button>').join('') + '</div></main>';
