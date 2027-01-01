// Walks over the kit's pieces on its sample island with the game's own physics: node tests/kit/walk.mjs
import { build } from 'esbuild'; import fs from 'fs'; import os from 'os'; import path from 'path'; import { pathToFileURL } from 'url';
const here = import.meta.dirname, root = path.resolve(here, '../..'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kit-walk-')), out = path.join(tmp, 'w.mjs');
await build({ stdin: { contents: "export * from './src/world/world'; export * from './src/player/physics'; export { putOn } from './src/world/isles/stuff';", resolveDir: root, loader: 'ts' }, bundle: true, platform: 'node', format: 'esm', outfile: out, logLevel: 'error', alias: { three: path.join(root, 'node_modules/three/build/three.module.js') }, plugins: [{ name: 'kit', setup(b) { b.onResolve({ filter: /\/shallows$/ }, () => ({ path: path.join(here, 'world.ts') })); } }] });
const { buildWorld, islands, stepBody, ground, putOn } = await import(pathToFileURL(out).href); buildWorld(); fs.rmSync(tmp, { recursive: true });
const i = islands.find((q) => q.name === 'Hushwater'); let bad = 0;
/** Go from point to point [x, z] (metres from the middle); returns where one ends up and how high one got. */
const go = (from, ...to) => { const b = { x: i.x + from[0], y: from[2] ?? ground(i.x + from[0], i.z + from[1]), z: i.z + from[1], vx: 0, vy: 0, vz: 0, ground: false }; let top = b.y, low = 1e9; for (const [x, z] of to) for (let k = 0; k < 900; k++) { const dx = i.x + x - b.x, dz = i.z + z - b.z, d = Math.hypot(dx, dz); if (d < 0.25) break; b.vx = (dx / d) * 4; b.vz = (dz / d) * 4; for (const q of i.zones) if (q.k === 'lift' && Math.hypot(b.x - q.x, b.z - q.z) < q.r && b.y > q.y0 && b.y < q.y1) b.vy = q.p; stepBody(b, 1 / 60, null); top = Math.max(top, b.y); low = Math.min(low, b.y); } return { x: b.x - i.x, z: b.z - i.z, y: b.y, top, low }; };
const say = (n, r, f) => { const ok = f(r); bad += +!ok; console.log(`${ok ? 'ok  ' : 'FAIL'} ${n}: ends at ${r.x.toFixed(1)}, ${r.z.toFixed(1)}, ${r.y.toFixed(2)} m high (${r.low.toFixed(2)} to ${r.top.toFixed(2)})`); }, near = (r, x, z) => Math.hypot(r.x - x, r.z - z) < 0.6;
say('up the stairs to the round floor', go([-28, -21], [-28, -28.4]), (r) => near(r, -28, -28.4) && r.y > 4.2);
say('through the gate', go([-35.5, -21], [-35.5, -29]), (r) => near(r, -35.5, -29));
say('not through a wall', go([-43, -22], [-43, -29]), (r) => r.z > -26);
say('through the natural arch', go([-37, -39.5], [-35.2, -48.5]), (r) => near(r, -35.2, -48.5));
say('up the ladder', go([-18, -5.6], [-18, -8.6]), (r) => r.y > 4.6);
say('over the rope bridge', go([-17, -9, 4.8], [-3, -9]), (r) => near(r, -3, -9) && r.low > 3.6 && r.y > 4.8);
say('along the planks', go([0, -5.6, 2.9], [1, -6], [5, -8], [10, -8]), (r) => near(r, 10, -8) && r.y > 2.7);
say('into the cave, to its end', go([20, -14], [26, -14], [33, -14], [40, -13], [46, -11.6]), (r) => r.x > 43 && r.top < 3.6);
const door = putOn(i).gates.find((g) => g.key === 'kit.door'); say('through the open door', go([8, 9], [8, 2]), (r) => near(r, 8, 2)); door.solid.y1 = door.top; say('not through the closed door', go([8, 9], [8, 2]), (r) => r.z > 6);
console.log(`${i.solids.length} solids on the island`); process.exit(bad ? 1 : 0);
