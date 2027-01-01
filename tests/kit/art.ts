import type { IsleArt } from '../../src/render/isles/kit';
import { lively, Stuff } from '../../src/render/isles/stuff';
import { putOn } from '../../src/world/isles/stuff';
import { memo } from '../../src/player/deeds';
// pictures can pull levers, and read how long each piece took
const log: [string, number][] = []; Object.assign(globalThis, { kitMemo: memo, kitLog: log });
export const SHALLOWS_ART: Record<string, IsleArt> = {
  Hushwater: {
    far(k) { const s = new Stuff(k); for (const _ of s.all('far')); for (const _ of s.done()); },
    // all at once here, so that no picture is taken before everything stands; a real island is a generator: `*near(k) { const s = new Stuff(k); yield* s.all(); yield* s.done(); }`
    near(k) { const s = new Stuff(k), P = putOn(k.isl).put; let t = performance.now(), n = 0; log.length = 0; const time = function* (g: Generator<unknown, void>, w: string) { for (const _ of g) { log.push([w + n++, performance.now() - t]); yield; t = performance.now(); } }; for (const _ of time(s.all(), 'piece ')); for (const _ of time(s.done(), 'mesh ')); void P; let T = 0; k.group.traverse((o) => { const g = (o as unknown as { geometry?: { index?: { count: number }; instanceCount?: number } }).geometry; if (g?.index) T += (g.index.count / 3) * (g.instanceCount ?? 1); }); Object.assign(globalThis, { kitSize: { draws: k.group.children.length, triangles: T } }); },
    live: lively,
  },
};
