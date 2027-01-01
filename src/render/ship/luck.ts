import type { Feats, ShipS } from '../../sim/types';

/** Four random numbers, 0..1, that make one ship different from the next. Shaders read them as `uSeed`, builders as `y.seed`. */
export type Seed = [number, number, number, number];
/** What a ship model needs to know about the ship besides her kind and paint. */
export interface Luck { n: number; seed: Seed; feats: Feats; name: string; }

const mix = (n: number) => { n = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d); n = Math.imul(n ^ (n >>> 12), 0x297a2d39); return (n ^ (n >>> 15)) >>> 0; };
const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
/** A repeatable row of random numbers. Whole-number arithmetic only, so every device gets the same. */
export const dice = (n: number) => { let k = mix(n + 0x9e3779b9); return () => { k = (k + 0x6d2b79f5) >>> 0; return mix(k) / 4294967296; }; };
export const seedOf = (n: number): Seed => { const r = dice(n); return [r(), r(), r(), r()]; };
/** Used when nobody says which ship it is. */
export const ANY: Luck = { n: 0, seed: [0.3, 0.6, 0.1, 0.8], feats: [0, 0, 0, 0], name: '' };
/** Raiders come in a handful of makes, so that they can share their shapes. Older hosts do not send a seed: then the name decides. */
export function luckOf(s: ShipS): Luck {
  const n = s.team ? 1 + (s.id % 4) : s.seed || 1 + (hash(s.name) % 65521); return { n, seed: seedOf(n), feats: s.team ? ANY.feats : s.feats ?? ANY.feats, name: s.name };
}
/** Trophies grow in steps, and only a new step changes the ship: [kraken arms, maw teeth, size of the shark jaw, stolen lanterns, tally flags]. */
export const steps = ([k, m, s, d]: Feats) => [k >= 8 ? 3 : k >= 3 ? 2 : k ? 1 : 0, Math.min(5, m), s >= 20 ? 3 : s >= 6 ? 2 : s ? 1 : 0, d ? Math.min(8, 1 + Math.floor((d - 1) / 3)) : 0, Math.min(14, d)];
