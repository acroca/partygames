import './style.css';
import { validRoom } from './net.js';
import { startTv } from './tv.js';
import { startPhone } from './phone.js';

// /partygames/12345 es la tele; /partygames/?j=12345 es un jugador; /partygames/ es la portada.
const path = location.pathname.match(/(\d{5})\/?$/);
const code = path ? path[1] : location.hash.slice(1);
const player = (location.search.match(/[?&]j=(\d{5})/) || [])[1];

if (validRoom(code)) startTv(code);
else startPhone(player && validRoom(player) ? player : null);
