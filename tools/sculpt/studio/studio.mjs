// Pictures of people in an empty place, close up and in every move: quicker to judge than the game. See docs/CHARACTERS.md.
//   node tools/sculpt/studio/studio.mjs <out dir> [close,bust,moves] [--sheets my.mjs]
// Uses the real materials, sky and post-processing of the game, and the .bin files as they are now.
// Shares the lock of tests/shots.mjs: at most two picture runs at once on one computer, so it may have to wait.
import { createRequire } from 'module'; import fs from 'fs'; import http from 'http'; import os from 'os'; import path from 'path'; import { pathToFileURL } from 'url';
import { launch, ROOT } from '../../../tests/lib.mjs';
const A = process.argv.slice(2), opt = (k, d) => { const i = A.indexOf('--' + k); return i < 0 ? d : A.splice(i, 2)[1]; }, here = path.dirname(new URL(import.meta.url).pathname), file = path.resolve(opt('sheets', path.join(here, 'sheets.mjs'))), [out = 'shots', list = ''] = A;
const sheets = (await import(pathToFileURL(file))).default, names = list ? list.split(',') : Object.keys(sheets); for (const n of names) if (!sheets[n]) { console.log(`no sheet "${n}"; have ${Object.keys(sheets).join(' ')}`); process.exit(1); }

const dir = path.join(here, '../.cache', `studio-${process.pid}`), mods = path.join(ROOT, 'node_modules'); fs.mkdirSync(dir, { recursive: true }); fs.mkdirSync(out, { recursive: true }); process.on('exit', () => fs.rmSync(dir, { recursive: true, force: true }));
// vite's "?url" imports, for esbuild
const url = { name: 'url', setup(b) { b.onResolve({ filter: /\?url$/ }, (a) => ({ path: path.resolve(a.resolveDir, a.path.slice(0, -4)), namespace: 'url' })); b.onLoad({ filter: /.*/, namespace: 'url' }, (a) => ({ contents: fs.readFileSync(a.path), loader: 'file' })); } };
fs.writeFileSync(path.join(dir, 'index.html'), '<body style="margin:0;background:#000"><canvas id="c"></canvas><script type="module" src="studio.js"></script>');

const slot = () => { for (const i of [0, 1]) { const f = path.join(os.tmpdir(), 'saltlight-shots-' + i); try { process.kill(+fs.readFileSync(f, 'utf8'), 0); continue; } catch (e) { if (e.code === 'ESRCH') fs.rmSync(f, { force: true }); } try { fs.writeFileSync(f, String(process.pid), { flag: 'wx' }); process.on('exit', () => fs.rmSync(f, { force: true })); return true; } catch { /* somebody was faster */ } } return false; };
if (!slot()) { console.log('two picture runs are busy; waiting'); while (!slot()) await new Promise((r) => setTimeout(r, 500)); }
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => process.exit(1));
// built only now: what was baked while it waited is in the picture
await createRequire(path.join(ROOT, 'package.json'))('esbuild').build({ entryPoints: [path.join(here, 'studio.ts')], bundle: true, publicPath: '/', assetNames: '[name]', plugins: [url], format: 'esm', outfile: path.join(dir, 'studio.js'), alias: { 'three/examples': path.join(mods, 'three/examples'), three: path.join(mods, 'three/build/three.module.js') }, logLevel: 'error' });

const s = http.createServer((q, a) => { const f = path.join(dir, q.url === '/' ? 'index.html' : q.url); if (!fs.existsSync(f)) { a.writeHead(404); a.end(); return; } a.writeHead(200, { 'content-type': f.endsWith('js') ? 'text/javascript' : f.endsWith('html') ? 'text/html' : 'application/octet-stream' }); fs.createReadStream(f).pipe(a); }); await new Promise((r) => s.listen(0, r));
const b = await launch(), p = await b.newPage(); let bad = 0; p.on('pageerror', (e) => { bad++; console.log('ERROR', e.stack ?? e.message); }); p.on('console', (m) => { if (m.type() === 'error' && !/favicon|404/.test(m.text())) { bad++; console.log('ERROR', m.text().slice(0, 1500)); } });
await p.goto(`http://localhost:${s.address().port}/`); await p.waitForFunction(() => window.studio, null, { timeout: 120000 });
for (const n of names) { const r = await p.evaluate((q) => window.studio(q), sheets[n]), d = await p.evaluate(() => document.getElementById('c').toDataURL('image/png')); fs.writeFileSync(path.join(out, n + '.png'), Buffer.from(d.split(',')[1], 'base64')); console.log(n.padEnd(10), `people of ${[...new Set(r.people)].join(', ')} triangles; whole picture ${r.calls} draws, ${r.tris} triangles${r.load > 5 ? `; people loaded in ${r.load.toFixed(0)} ms` : ''}`); }
await b.close(); s.close(); process.exit(bad ? 1 : 0);
