// «Cómo se juega»: el vídeo que pone la tele la primera vez que se juega a algo en una sala.
import { GAMES } from '../room.js';
import { esc } from '../util.js';
import { clock, band, say } from './kit.js';
import { mount } from './film.js';
import { movie } from './films.js';

export const intro = (g, first) => '<main class="play intro ' + g.game + '"><h1>' + esc(GAMES[g.game].name) + '</h1>' + movie(g.game).svg + band((first || clock) + say('<span id="cap"></span>')) + '</main>';
export const rolling = (game, root) => mount(movie(game), root);
