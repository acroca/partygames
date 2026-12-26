// Genera dist/ con un único HTML autosuficiente. 404.html es una copia: GitHub Pages la sirve
// para /partygames/12345, y así la dirección de la tele se escribe sin símbolos raros. tv.html es otra copia, para /partygames/tv.
import { build } from 'esbuild';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));

export async function make() {
  const out = await build({
    absWorkingDir: root, entryPoints: ['src/main.js'], bundle: true, minify: true, write: false, outdir: 'dist',
    format: 'iife', target: 'chrome53', charset: 'utf8', loader: { '.woff2': 'dataurl' }, logLevel: 'warning',
  });
  const file = (ext) => out.outputFiles.find((f) => f.path.endsWith(ext)).text;
  const html = readFileSync(root + 'src/index.html', 'utf8')
    .replace('/*CSS*/', () => file('.css'))
    .replace('/*JS*/', () => file('.js').replace(/<\/script/g, '<\\/script'));
  rmSync(root + 'dist', { recursive: true, force: true });
  mkdirSync(root + 'dist');
  for (const name of ['index.html', '404.html', 'tv.html']) writeFileSync(root + 'dist/' + name, html);
  writeFileSync(root + 'dist/.nojekyll', '');
  return html;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const html = await make();
  console.log('dist/index.html', Math.round(Buffer.byteLength(html) / 1024) + ' kB');
}
