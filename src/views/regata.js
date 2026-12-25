import { TEAMS, TIMES, COUNTDOWN } from '../games/regata.js';
import { esc, names } from '../util.js';
import { nameOf, clock, facts, band, say, play, dark, paper } from './kit.js';

const crew = (g, t) => names(t.ids.map((id) => nameOf(g, id)));
const lanes = (g, inner) => '<section class="lanes n' + g.r.teams.length + '">' + g.r.teams.map((t, i) =>
  '<div class="lane ' + TEAMS[i][1] + '">' + inner(t, i) + '</div>').join('') + '</section>';
const race = (g) => lanes(g, (t, i) => '<span class="team">' + TEAMS[i][0] + '</span><div class="water"><div class="boat" id="boat' + i + '"><i></i></div></div><b class="sync" id="sync' + i + '"></b>');

export default {
  tv: {
    teams: (g) => play(lanes(g, (t, i) => '<span class="team">' + TEAMS[i][0] + '</span><p class="crew">' + esc(crew(g, t)) + '</p>'),
      band(clock + say('Sentaos con vuestro equipo y elegid quién marca el ritmo.') + facts('Primera barca', 'en la meta'))),
    race: (g) => play(race(g), band('<b id="gun" class="clock"></b>' + say('<b>Tocad todos a la vez.</b> Marcad el ritmo a gritos: aporrear el botón no sirve.'), 'hot')),
    finish: (g) => play(race(g), band(say('Gana el equipo ' + TEAMS[g.r.first][0] + (g.r.late ? ', por tiempo.' : '.'), true))),
  },
  live(g, now, $) {
    if (g.step !== 'race' && g.step !== 'finish') return;
    g.r.teams.forEach((t, i) => {
      const boat = $('#boat' + i), sync = $('#sync' + i);
      if (!boat) return;
      boat.style.left = t.x * 100 + '%';
      const text = t.last ? t.last.hit + ' de ' + t.last.of : '';
      if (sync.textContent !== text) sync.textContent = text;
    });
    const gun = $('#gun');
    if (!gun) return;
    const left = g.deadline - now, row = TIMES.race - COUNTDOWN, s = String(Math.max(0, Math.ceil((left > row ? left - row : left) / 1000)));
    if (gun.textContent !== s) gun.textContent = s;
  },
  cue: (g) => ({ teams: 'calm', race: 'count', finish: 'win' }[g.step]),
  phone(c) {
    const x = c.st.x;
    let i = 0;
    while (i < x.teams.length && x.teams[i].indexOf(c.id) < 0) i++;
    if (i === x.teams.length) return dark('Mira la tele');
    const [name, cls] = TEAMS[i];
    if (c.st.step === 'finish') return x.first === i ? paper('Habéis ganado') : dark('Otra vez será');
    if (c.st.step === 'teams') return '<main class="oar ' + cls + '"><h1>Equipo ' + name + '</h1><p>Busca a tu equipo. Tocaréis todos a la vez.</p></main>';
    return '<main class="oar ' + cls + '" data-tap="1"><h1>Rema</h1><p>Toca donde sea, mirando a la tele.</p></main>';
  },
};
