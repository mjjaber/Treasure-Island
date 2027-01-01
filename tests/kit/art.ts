import type { BufferGeometry, Mesh } from 'three';
import type { IsleArt } from '../../src/render/isles/kit';
import { lively, Stuff } from '../../src/render/isles/stuff';
import { rigOf } from '../../src/render/isles/stuff/move';
import { memo } from '../../src/player/deeds';
// Pictures can pull levers (kitMemo); the scene `measure` reads what everything costs: triangles of each block, the slowest steps in ms, and the whole island.
const count = (g: BufferGeometry) => (g.index ? g.index.count : (g.getAttribute('position')?.count ?? 0)) / 3, cost: Record<string, number> = {}, slow: [string, number][] = [], far = { draws: 0, triangles: 0 };
const size = (o: { traverse(f: (o: unknown) => void): void }) => { const r = { draws: 0, triangles: 0 }; o.traverse((m) => { const g = (m as Mesh).geometry as BufferGeometry & { instanceCount?: number }; if (g) { r.draws++; r.triangles += count(g) * (g.instanceCount ?? 1); } }); return r; };
Object.assign(globalThis, { kitMemo: memo, kitCost: cost, kitSlow: slow, kitFar: far });
export const SHALLOWS_ART: Record<string, IsleArt> = {
  Hushwater: {
    far(k) { const s = new Stuff(k); for (const _ of s.all('far')); for (const _ of s.done()); Object.assign(far, size(k.group)); },
    // all at once here, so that no picture is taken before everything stands; a real island is a generator: `*near(k) { const s = new Stuff(k); yield* s.all(); yield* s.done(); }`
    near(k) {
      const s = new Stuff(k), rig = rigOf(k), now = () => { let n = s.leaves.tris; for (const L of (s as unknown as { bags: Map<string, BufferGeometry[]> }).bags.values()) for (const g of L) n += count(g); for (const g of rig.geos) n += count(g); return Math.round(n); };
      slow.length = 0; let t = performance.now(), what = ''; const draw = s.draw.bind(s), tick = () => { slow.push([what, +(performance.now() - t).toFixed(1)]); t = performance.now(); };
      s.draw = ((kind, p) => { what = kind + ((p as { k?: string }).k ? ' ' + (p as { k?: string }).k : ''); const name = what, a = now(), w = draw(kind, p); const add = () => { cost[name] = Math.max(cost[name] ?? 0, now() - a); }; if (!w) { add(); return; } return (function* () { yield* w; add(); })(); }) as typeof s.draw;
      for (const _ of s.all()) tick(); what = 'mesh'; for (const _ of s.done()) tick(); slow.sort((a, b) => b[1] - a[1]); slow.length = Math.min(slow.length, 14); Object.assign(globalThis, { kitSize: size(k.group) });
    },
    live(k) { const f = lively(k); let n = 0; return (c) => { f(c); if (++n === 2) { const t = performance.now(); for (let q = 0; q < 1000; q++) f(c); Object.assign(globalThis, { kitLive: `${((performance.now() - t) / 1000).toFixed(4)} ms a frame` }); } }; },
  },
};
