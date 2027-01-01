/** npm test: builds the game and runs every check, a few at a time. `node tests/run.mjs sim` runs only the quick ones. */
import { spawn, execSync } from 'child_process'; import { build } from 'esbuild'; import fs from 'fs'; import os from 'os'; import path from 'path';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'), only = process.argv[2]; const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'saltlight-'));
const run = (name, args, env = {}) => new Promise((r) => { const c = spawn('node', args, { cwd: root, env: { ...process.env, ...env } }); let o = ''; c.stdout.on('data', (d) => (o += d)); c.stderr.on('data', (d) => (o += d)); const t = setTimeout(() => c.kill(), 600000); c.on('close', (code) => { clearTimeout(t); console.log(`\n── ${name} ${code ? 'FAILED' : 'passed'}\n${o.trim()}`); r(code ? 1 : 0); }); });
await build({ entryPoints: [path.join(root, 'tests/sim.ts')], bundle: true, platform: 'node', format: 'esm', outfile: path.join(tmp, 'sim.mjs'), logLevel: 'error', loader: { '.bin': 'empty' }, alias: { 'three/examples': path.join(root, 'node_modules/three/examples'), three: path.join(root, 'node_modules/three/build/three.module.js') } });
const sim = run('simulation', [path.join(tmp, 'sim.mjs')]), quick = [run('what is kept', ['tests/keep.mjs'])]; if (only !== 'sim') quick.push(run('lines that drop', ['tests/net.mjs'])); let close = () => {}, bad = 0;
if (only !== 'sim') {
  execSync('npm run build', { cwd: root, stdio: 'inherit' }); const { serve } = await import('./lib.mjs'); const s = await serve(); close = s.close;
  // browsers without a graphics card are heavy: a few at a time, or the slow ones starve
  const todo = [['two players', 'crew'], ['phone layouts', 'ui'], ['a phone’s own ways', 'phone'], ['every quality level', 'levels'], ['fired from a cannon', 'gun'], ['the blade', 'blade'], ['the great whale', 'hunt'], ['birds', 'birds'], ['strange ones', 'foes'], ['great hunt', 'saga'], ['a tale for two', 'pals'], ['closed and opened again', 'back'], ['without a network', 'offline'], ['a whole voyage', 'play'], ['a day of fishing', 'fish'], ['a diver’s day', 'deep'], ['the ninth lamp', 'tale'], ['soup for a kraken', 'soup']];
  const turn = async () => { for (let t; (t = todo.shift()); ) bad += await run(t[0], [`tests/${t[1]}.mjs`], { URL: s.url }); }; await Promise.all(Array.from({ length: Math.max(1, Math.min(4, os.availableParallelism() >> 1)) }, turn));
}
bad += await sim; for (const q of quick) bad += await q; close(); fs.rmSync(tmp, { recursive: true }); process.exit(bad ? 1 : 0);
