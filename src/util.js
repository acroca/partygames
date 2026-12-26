export const $ = (sel, root) => (root || document).querySelector(sel);
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);
export const names = (arr) => (arr.length < 2 ? arr.join('') : arr.slice(0, -1).join(', ') + ' y ' + arr[arr.length - 1]);

// La app cuelga de una subcarpeta en GitHub Pages; el código de sala o «tv» van al final de la ruta.
export const BASE = location.pathname.replace(/index\.html$/, '').replace(/(\d{5}|\/tv(\.html)?)\/?$/i, '').replace(/\/?$/, '/');
export const tvUrl = (room) => location.origin + BASE + room;
export const joinUrl = (room) => location.origin + BASE + '?j=' + room;
export const pretty = (url) => url.replace(/^https?:\/\//, '');

export const store = {
  get(k) { try { return JSON.parse(localStorage.getItem('partygames2:' + k)); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem('partygames2:' + k, JSON.stringify(v)); } catch (e) { /* modo privado */ } },
  del(k) { try { localStorage.removeItem('partygames2:' + k); } catch (e) { /* modo privado */ } },
};
