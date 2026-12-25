import { TEAMS, TIMES, COUNTDOWN, WINS } from '../games/regata.js';
import { esc } from '../util.js';
import { faceOf, nameOf, clock, facts, band, say, play, crowd, dark, paper } from './kit.js';

const cups = (t) => { let s = ''; for (let i = 0; i < WINS; i++) s += '<i class="' + (i < t.wins ? 'on' : '') + '"></i>'; return '<em class="lives">' + s + '</em>'; };
const label = (t, i) => '<span class="team">' + TEAMS[i][0] + cups(t) + '</span>';
const lanes = (g, inner) => '<section class="lanes n' + g.r.teams.length + '">' + g.r.teams.map((t, i) =>
  '<div class="lane ' + TEAMS[i][1] + '">' + label(t, i) + inner(t, i) + '</div>').join('') + '</section>';
const boat = (g, t, i) => '<div class="boat" id="boat' + i + '" style="left:' + t.x * 100 + '%"><div class="rowers c' + Math.min(9, t.ids.length) + '">' +
  t.ids.map((id) => '<span class="rower" data-id="' + esc(id) + '">' + faceOf(g, id) + '<i class="oar-stick"></i></span>').join('') + '</div><div class="hull"></div></div>';
const race = (g) => lanes(g, (t, i) => '<div class="water">' + boat(g, t, i) + '</div><i class="goal"></i><b class="sync" id="sync' + i + '"></b>');
const seen = {};

export default {
  // Cada toque lleva la hora a la que se hizo.
  timed: true,
  tv: {
    teams: (g) => play(lanes(g, (t) => crowd(g, t.ids)),
      band(clock + say(g.r.race === 1 ? '<b>Sentaos con vuestro equipo</b> y elegid quién marca el ritmo.' : '<b>Carrera ' + g.r.race + '.</b> Coged aire, que volvéis a salir.') + facts('Gana quien llegue', 'primero dos veces'))),
    race: (g) => play(race(g), band('<b id="gun" class="clock"></b>' + say('<b>Tocad todos a la vez.</b> Marcad el ritmo a gritos: aporrear no sirve.') + facts('Carrera ' + g.r.race), 'hot')),
    finish: (g) => play(race(g), band(say('¡Gana el equipo ' + TEAMS[g.r.first][0] + (g.r.late ? ', por tiempo!' : '!'), true))),
  },
  live(g, now, $) {
    if (g.step !== 'race' && g.step !== 'finish') return;
    let cue = null;
    g.r.teams.forEach((t, i) => {
      const el = $('#boat' + i), sync = $('#sync' + i);
      if (!el) return;
      el.style.left = t.x * 100 + '%';
      // Cada remero se enciende al tocar, y al cerrar la palada se ve quién ha entrado a tiempo.
      const open = t.stroke && !t.stroke.closed;
      [].forEach.call(el.querySelectorAll('.rower'), (r) => {
        const id = r.getAttribute('data-id');
        r.className = 'rower' + ((open ? t.stroke.taps[id] : t.last && t.stroke && now - t.stroke.at < 800 && t.last.ids.indexOf(id) >= 0) ? ' hit' : '');
      });
      const key = g.serial + ':' + t.strokes + ':' + (t.last && t.last.hit);
      if (seen[i] === key) return;
      seen[i] = key;
      const all = t.last && t.last.hit === t.last.of;
      sync.textContent = !t.last ? '' : all ? '¡Todos!' : t.last.hit + ' de ' + t.last.of;
      sync.className = 'sync';
      if (t.last) { void sync.offsetWidth; sync.className = 'sync beat' + (all ? ' all' : ''); if (all) cue = 'splash'; }
    });
    const gun = $('#gun');
    if (!gun) return cue;
    const left = g.deadline - now, row = TIMES.race - COUNTDOWN, s = String(Math.max(0, Math.ceil((left > row ? left - row : left) / 1000)));
    if (gun.textContent !== s) { gun.textContent = s; if (left > row) cue = 'tick'; else if (s === String(row / 1000)) cue = 'go'; }
    return cue;
  },
  music: (g) => ({ teams: 'talk' }[g.step]),
  cue: (g) => ({ teams: 'open', finish: 'good' }[g.step]),
  phone(c) {
    const x = c.st.x;
    let i = 0;
    while (i < x.teams.length && x.teams[i].indexOf(c.id) < 0) i++;
    if (i === x.teams.length) return dark('Mira la tele');
    const [name, cls] = TEAMS[i];
    if (c.st.step === 'finish') return x.first === i ? paper('¡Carrera ganada!') : dark('Esta se escapa');
    if (c.st.step === 'teams') return '<main class="oar ' + cls + '"><h1>Equipo ' + name + '</h1><p>Busca a tu equipo. Tocaréis todos a la vez.</p></main>';
    return '<main class="oar ' + cls + '" data-tap="1"><h1>Rema</h1><p>Toca donde sea, mirando a la tele.</p></main>';
  },
};
