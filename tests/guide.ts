/** Checks on the small helps for new players: ladders, riddles in paces, treasure left lying about, tales put away. */
import type { Ev, PlayerS, Voyage } from '../src/sim/types';
import type { Sim } from '../src/sim/sim';
import { adrift, holdText, ladders, loose, paces } from '../src/player/guide';
import { Body, stepBody } from '../src/player/physics';
import { riddle } from '../src/sim/voyages';
import { ground, islands } from '../src/world/world';
import { hyp } from '../src/core/math';
import { Rng } from '../src/core/rng';

interface Kit { ok: (c: unknown, m: string) => void; test: (n: string, f: () => void) => void; mk: () => { s: Sim; p: PlayerS }; run: (s: Sim, sec: number, f?: () => boolean | void) => Ev[]; }
export function guideTests({ ok, test, mk, run }: Kit) {
  test('pier ladders start in the water and end on the planks', () => { for (const h of islands.filter((i) => i.type === 'haven')) ladders(h).forEach((q, k) => { const n = `${h.name} ${k}`; ok(ground(q.x, q.z) < -1.2, `${n}: water under it, ground ${ground(q.x, q.z).toFixed(1)}`); ok(hyp(q.x - q.top.x, q.z - q.top.z) < 1.6, `${n}: one step up`); const b: Body = { x: q.top.x, y: q.y + 0.05, z: q.top.z, vx: 0, vy: 0, vz: 0, ground: false }; for (let i = 0; i < 40; i++) stepBody(b, 1 / 30, null); ok(Math.abs(b.y - q.y) < 0.06 && hyp(b.x - q.top.x, b.z - q.top.z) < 0.05, `${n}: stands on the pier, y ${b.y.toFixed(2)}`); }); });
  test('the goal names the island where treasure was left afloat', () => {
    const { s } = mk(), q = s.mine!, i = islands.find((k) => k.type === 'jungle')!; ok(adrift(s.items, q.x, q.z) === null, 'nothing is adrift at first'); const L = [0, 1, 2].map((k) => s.spawnItem('chest1', i.x + i.r + 60 + k * 3, 0, i.z, 0)); for (const k of L.slice(0, 2)) { k.fl = k.bag = true; } L[2].fl = true;
    const a = adrift(s.items, q.x, q.z)!; ok(a.near === i.name && a.n === 2 && a.text.includes(i.name), `${a.text}`); L[0].holder = 1; L[1].bag = false; ok(adrift(s.items, q.x, q.z) === null, 'not what somebody holds, and not what has no air bag');
  });
  test('the goal says what a full hold is worth', () => { ok(holdText(1, true, 'X').includes('3 at once pay 15% more'), holdText(1, true, 'X')); ok(holdText(4, false, 'Gullsrest') === 'Sail to Gullsrest and sell. A good haul pays 15% more.', holdText(4, false, 'Gullsrest')); ok(holdText(9, true, 'X').endsWith('A brimming hold pays 50% more.'), holdText(9, true, 'X')); });
  test('riddles can be walked with the counter', () => { const r = new Rng(5); let n = 0; for (const i of islands.filter((q) => q.landmarks.length > 1)) for (let k = 0; k < 6; k++) { const v: Voyage = riddle(r, i, 0), q = v.pts[0], m = /Walk (\d+) paces ([a-z-]+)/.exec(v.text)!, t = paces(v, q.x, q.z), g = /You are (\d+) paces ([a-z-]+) of it/.exec(t); n++; if (!g || Math.abs(+g[1] - +m[1]) > 1 || g[2] !== m[2]) ok(false, `${i.name}: "${m[0]}" but "${t}"`); } ok(n > 60, `${n} riddles`); });
  test('treasure left lying about', () => { const { s } = mk(), i = islands.find((q) => q.type === 'jungle')!, x = i.x + 400; s.items = []; ok(!loose(s.items, i.x, i.z), 'nothing'); s.spawnItem('chest1', i.x + 30, i.height(i.x + 30, i.z) + 0.3, i.z, 0); const a = s.spawnItem('chest0', i.x + 8, i.height(i.x + 8, i.z) + 0.3, i.z, 0); ok(loose(s.items, i.x, i.z)?.at === a && loose(s.items, i.x, i.z)?.n === 2, 'the nearest of two'); a.holder = 1; ok(loose(s.items, i.x, i.z)?.n === 1, 'not what somebody carries'); ok(!loose(s.items, x, i.z), 'not far away'); s.items = []; const u = s.spawnItem('relic', i.x, -12, i.z, 0); u.fl = false; u.y = -12; ok(!loose(s.items, i.x, i.z), 'not on the sea floor'); });
  test('a tale that is put away says so', () => { const { s } = mk(); for (const [w, a] of [['tale', ['tale', 'begin', 0]], ['soup', ['soup', 'begin', 0]]] as const) { s.act(1, [...a]); run(s, 0.2); ok(!!s.env.tale, `${w} is open`); s.events.length = 0; s.act(1, [w, 'stop']); ok(!s.env.tale && s.events.some((e) => e[0] === 'tale' && e[2] === 'stop'), `${w} is put away and everybody hears it`); s.events.length = 0; s.act(1, [w, 'stop']); ok(!s.events.some((e) => e[2] === 'stop'), 'once'); } });
}
