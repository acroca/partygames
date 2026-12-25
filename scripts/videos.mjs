// Exporta los vídeos explicativos (src/views/films.js) a MP4. Necesita Chromium y ffmpeg.
// node scripts/videos.mjs <carpeta> [juego...]            node scripts/videos.mjs <carpeta> <juego> --at 3,8.5   (fotos sueltas)
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { build } from 'esbuild';
import { chromium } from 'playwright-core';
import { INTRO, GAMES } from '../src/room.js';

const FPS = 30, WORKERS = 3, SECONDS = INTRO / 1000;
const args = process.argv.slice(2), k = args.indexOf('--at'), at = k < 0 ? null : args.splice(k, 2)[1].split(',').map(Number);
const dir = args.shift(), games = args.length ? args : Object.keys(GAMES);
mkdirSync(dir, { recursive: true });

const root = new URL('..', import.meta.url).pathname;
const out = await build({
  absWorkingDir: root, bundle: true, write: false, outdir: 'x', format: 'iife', globalName: 'pg', loader: { '.woff2': 'dataurl' },
  stdin: { resolveDir: root + 'src', contents: `import './style.css'; export { intro, rolling } from './views/intro.js'; export { movie } from './views/films.js'; export { record } from './sound.js';` },
});
const file = (ext) => out.outputFiles.find((f) => f.path.endsWith(ext)).text;
const browser = await chromium.launch({ executablePath: process.env.CHROME || '/opt/pw-browsers/chromium' });

async function stage(game) {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await page.setContent('<!doctype html><html class="tv"><head><style>' + file('.css') + '</style></head><body><div id="app"></div></body></html>');
  await page.addScriptTag({ content: file('.js') });
  await page.evaluate(async (game) => {
    document.documentElement.style.setProperty('--u', '12px');
    const app = document.querySelector('#app');
    app.innerHTML = pg.intro({ game }, ' ').replace('</footer>', '<p class="facts"><b>acroca.com/partygames</b></p></footer>');
    await document.fonts.load('700 40px Passion'); await document.fonts.load('700 40px Archivo'); await document.fonts.load('500 40px Archivo'); await document.fonts.ready;
    // La franja entra con una animación CSS; aquí manda el segundo que se pide.
    document.getAnimations().forEach((a) => a.finish());
    window.show = pg.rolling(game, app);
  }, game);
  const shoot = async (t) => { await page.evaluate((t) => window.show(t), t); return page.screenshot({ type: 'jpeg', quality: 92 }); };
  return { page, shoot };
}

async function sound(page, game) {
  const pcm = await page.evaluate(async ({ game, seconds }) => {
    const data = await pg.record(new OfflineAudioContext(1, 44100 * seconds, 44100), 'talk', pg.movie(game).cues);
    const v = data.getChannelData(0), n = 44100;
    let s = '';
    for (let i = 0; i < v.length; i++) { const x = Math.max(-1, Math.min(1, v[i] * Math.min(1, (v.length - i) / n))) * 32767; s += String.fromCharCode(x & 255, (x >> 8) & 255); }
    return btoa(s);
  }, { game, seconds: SECONDS });
  const raw = `${dir}/${game}.pcm`;
  writeFileSync(raw, Buffer.from(pcm, 'base64'));
  return raw;
}

for (const game of games) {
  if (at) {
    const s = await stage(game);
    for (const t of at) writeFileSync(`${dir}/${game}-${String(t).padStart(4, '0')}.jpg`, await s.shoot(t));
    continue;
  }
  const stages = await Promise.all(Array.from({ length: WORKERS }, () => stage(game)));
  const raw = await sound(stages[0].page, game);
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(FPS), '-i', '-', '-f', 's16le', '-ar', '44100', '-ac', '1', '-i', raw,
    '-c:v', 'libx264', '-preset', 'fast', '-crf', '20', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '128k', '-af', 'loudnorm=I=-18:TP=-2', '-ar', '44100', '-movflags', '+faststart', '-shortest', `${dir}/${game}.mp4`], { stdio: ['pipe', 'inherit', 'inherit'] });
  const total = SECONDS * FPS;
  for (let i = 0; i < total; i += WORKERS) {
    const shots = await Promise.all(stages.map((s, j) => (i + j < total ? s.shoot((i + j) / FPS) : null)));
    for (const b of shots) if (b && !ff.stdin.write(b)) await new Promise((r) => ff.stdin.once('drain', r));
  }
  ff.stdin.end();
  await new Promise((ok, no) => ff.on('close', (c) => (c ? no(new Error('ffmpeg ' + c)) : ok())));
  await Promise.all(stages.map((s) => s.page.close()));
  rmSync(raw);
  console.log(`${dir}/${game}.mp4`);
}
await browser.close();
