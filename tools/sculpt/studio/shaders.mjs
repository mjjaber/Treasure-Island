// Do the shaders of sailors, drifters and stand-ins compile, on every quality level? node tools/sculpt/studio/shaders.mjs
// The preview without a browser never sees a shader, so run this after every change in people/skin.ts. Takes seconds and draws nothing, so it needs no turn in the queue for pictures.
import { createRequire } from 'module'; import fs from 'fs'; import path from 'path';
import { launch, ROOT } from '../../../tests/lib.mjs';
const here = path.dirname(new URL(import.meta.url).pathname), mods = path.join(ROOT, 'node_modules'), url = { name: 'url', setup(b) { b.onResolve({ filter: /\?url$/ }, (a) => ({ path: a.path, namespace: 'url' })); b.onLoad({ filter: /.*/, namespace: 'url' }, () => ({ contents: '', loader: 'text' })); } };
const js = (await createRequire(path.join(ROOT, 'package.json'))('esbuild').build({ entryPoints: [path.join(here, 'shaders.ts')], bundle: true, write: false, format: 'iife', plugins: [url], alias: { 'three/examples': path.join(mods, 'three/examples'), three: path.join(mods, 'three/build/three.module.js') }, logLevel: 'error' })).outputFiles[0].text;
const b = await launch(), p = await b.newPage(); let bad = 0; p.on('pageerror', (e) => { bad++; console.log('ERROR', e.stack ?? e.message); });
await p.setContent('<canvas id="c"></canvas>'); await p.addScriptTag({ content: js }); for (const l of await p.evaluate(() => window.shaders())) { if (l.startsWith('FAIL')) bad++; console.log(l); } await b.close(); process.exit(bad ? 1 : 0);
