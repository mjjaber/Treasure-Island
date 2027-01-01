/** Checks on the treasure lying on the sea floor. */
import { coinsNear } from '../src/world/coins';
import { LOOT } from '../src/render/items';
import type { Ev, PlayerS } from '../src/sim/types';
import type { Sim } from '../src/sim/sim';
import { deepGap, deeps, deepsNear, gape, HOARDS } from '../src/world/deep';
import { DIVES } from '../src/world/layout';
import { ground, solidsNear } from '../src/world/world';

interface Kit { ok: (c: unknown, m: string) => void; test: (n: string, f: () => void) => void; mk: () => { s: Sim; p: PlayerS }; run: (s: Sim, sec: number, f?: () => boolean | void) => Ev[]; }
export function deepTests({ ok, test, mk, run }: Kit) {
  const D = deeps(), to = (p: PlayerS, q: { x: number; y: number; z: number }) => Object.assign(p, { space: 0, x: q.x + 1, y: q.y + 0.4, z: q.z, carry: 0, st: '' });
  test('treasure on the sea floor can be reached', () => {
    ok(D.filter((q) => q.k === 'clam').length > 25, 'clams'); ok(D.filter((q) => q.k === 'chest').length > 30, 'chests'); ok(D.filter((q) => q.k === 'hoard').length === HOARDS.length, 'hoards');
    for (const q of D) { ok(D[q.id] === q, 'numbered'); ok(ground(q.x, q.z) < -3 && ground(q.x, q.z) > -25, `${q.k} ${q.id} depth ${ground(q.x, q.z).toFixed(1)}`); if (q.k !== 'hoard') ok(LOOT[q.loot], q.loot); ok(!solidsNear(q.x, q.z).some((s) => Math.hypot(s.x - q.x, s.z - q.z) < s.r), `${q.k} ${q.id} inside something`); ok(deepGap(q.x, q.z) < 0, 'room'); ok(deepsNear(q.x + 5, q.z, 9).includes(q), 'found again'); }
    for (const q of D) for (const o of D) if (o.id > q.id && Math.hypot(o.x - q.x, o.z - q.z) < 2.5) ok(false, `${q.id} and ${o.id} on top of each other`);
  });
  test('a clam opens and shuts, and its pearl can be taken once', () => {
    const { s, p } = mk(), q = D.find((k) => k.k === 'clam')!; to(p, q); let open = 0, shut = 0; for (let t = 0; t < 40; t += 0.1) { const a = gape(q, t); ok(a >= 0 && a <= 1, 'range'); if (a > 0.5) open++; if (a === 0) shut++; } ok(open > 120 && shut > 80, `open ${open} shut ${shut}`);
    while (gape(q, s.env.t) > 0) s.step(1 / 30); s.act(1, ['deep', q.id]); ok(!p.carry, 'shut'); while (gape(q, s.env.t) < 0.5) s.step(1 / 30); to(p, { ...q, x: q.x + 20 }); s.act(1, ['deep', q.id]); ok(!p.carry, 'too far'); to(p, q); s.act(1, ['deep', q.id]); ok(p.carry, 'pearl'); ok(s.items.find((i) => i.id === p.carry)?.k === q.loot, 'the right one'); ok(s.env.deep === String(q.id), 'noted');
    p.carry = 0; const n = s.items.length; s.act(1, ['deep', q.id]); ok(!p.carry && s.items.length === n, 'only once'); to(p, { x: q.x + 400, y: 0, z: q.z }); s.quiet = true; s.env.t += 1600; s.quiet = false; run(s, 3); ok(!s.env.deep, 'grows back');
  });
  test('an air bag carries loot to the surface', () => {
    const { s, p } = mk(), q = D.find((k) => k.k === 'chest' && k.of < 0 && k.y < -8)!; to(p, q); s.act(1, ['deep', q.id]); const i = s.items.find((k) => k.id === p.carry)!; ok(i, 'pulled free'); s.act(1, ['float', p.x, p.y + 0.5, p.z]); ok(!p.carry && i.bag && !i.fl, 'on its way'); run(s, 12); ok(i.fl && i.bag, 'afloat'); s.act(1, ['pick', i.id]); ok(p.carry === i.id && !i.bag, 'picked up');
  });
  test('hoards are guarded', () => {
    for (const h of D.filter((q) => q.k === 'hoard')) { const C = D.filter((q) => q.of === h.id); ok(C.length === 3, 'three chests'); const { s, p } = mk(); to(p, C[0]); s.act(1, ['deep', C[0].id]); const n = s.mobs.filter((m) => m.type === 's').length; ok(n >= 1, 'sharks'); p.carry = 0; to(p, C[1]); s.act(1, ['deep', C[1].id]); ok(s.mobs.filter((m) => m.type === 's').length === n, 'only once'); }
  });
  test('coins lie on the sea floor', () => { const { s } = mk(), d = DIVES[0], L = coinsNear(d.x, d.z, s.env, 34); ok(L.length > 8, `coins ${L.length}`); for (const c of L) ok(c.y < -2 && c.worth > 0, c.id); ok(new Set(L.map((c) => c.id)).size === L.length, 'all different'); });
}
