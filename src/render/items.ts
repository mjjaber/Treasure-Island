import * as THREE from 'three';
import { GB } from './geo';
import { GOODS } from './goods';
import { Sculpt } from './sculpt';
const cache = new Map<string, THREE.BufferGeometry>();
/** Kept for tackle and fish; everything in GOODS has a newer model there. */
const B: Record<string, (g: GB) => void> = {
  rod: (g) => { g.color(0x8a5c3c).cyl([0, 0, 0.25], [0, 0, -0.1], 0.024, 0.02, 6).cyl([0, 0, -0.1], [0, 0.18, -1.7], 0.016, 0.006, 5); g.color(0xe0b050).push(0, -0.05, -0.03).cyl([-0.03, 0, 0], [0.03, 0, 0], 0.05, 0.05, 8).pop(); },
  fish: (g) => { g.color(0x6fb8c8).ball(0, 0, -0.1, 0.05, 0.09, 0.22, 1); g.color(0xf0c060); g.tri([0, 0, 0.09], [0, 0.1, 0.22], [0, -0.1, 0.22]).tri([0, -0.1, 0.22], [0, 0.1, 0.22], [0, 0, 0.09]); g.color(0x22242c); for (const a of [-1, 1]) g.ball(a * 0.04, 0.03, -0.24, 0.015, 0.015, 0.015, 0); },
};
/** The model of a thing. `low`: a lighter version for hands that are far away, and for the lowest quality level. */
export const itemGeo = (k: string, low = false) => {
  const id = low && GOODS[k] ? k + '-' : k; let g = cache.get(id); if (g) return g; if (GOODS[k]) { const m = new Sculpt(low ? 0.55 : 1); GOODS[k](m); g = m.build(); } else if (B[k]) { const b = new GB(); b.jit = 0.03; B[k](b); g = b.build(); } else return null;
  cache.set(id, g); return g;
};
/** What loot is worth and which trader cares. */
export const LOOT: Record<string, { name: string; value: number; rep: 'map' | 'lamp' | 'tide' | 'any' }> = {
  chest0: { name: "Castaway's chest", value: 90, rep: 'map' }, chest1: { name: "Mariner's chest", value: 180, rep: 'map' }, chest2: { name: "Admiral's chest", value: 340, rep: 'map' }, chest3: { name: 'Royal coffer', value: 620, rep: 'map' }, chest4: { name: 'Lightbearer coffer', value: 1300, rep: 'map' },
  core: { name: 'Stolen light', value: 110, rep: 'lamp' }, bosscore: { name: "Captain's flame", value: 420, rep: 'lamp' }, relic: { name: 'Drowned urn', value: 210, rep: 'tide' }, relic2: { name: 'Choir bell', value: 380, rep: 'tide' }, idol: { name: 'Listening idol', value: 300, rep: 'tide' },
  crate: { name: 'Crate of spice', value: 120, rep: 'any' }, keg: { name: 'Powder keg', value: 150, rep: 'any' }, pearl: { name: "Kraken's pearl", value: 1500, rep: 'tide' }, maw: { name: "Gallowmaw's jaw", value: 1200, rep: 'tide' }, bottle: { name: 'Sealed bottle', value: 0, rep: 'any' }, fish: { name: 'Fish', value: 40, rep: 'any' },
};
/** How a thing sits in the hand: turn around X, shift, both hands, width that stretches with the hands, length of a blade. */
export interface Grip { rx: number; y: number; z: number; two?: boolean; stretch?: number; blade?: number; tip?: number; }
const GUN: Grip = { rx: -Math.PI / 2, y: 0, z: 0, tip: 0.4 };
const GRIPS: Record<string, Grip> = { sword: { rx: 0, y: 0, z: 0, blade: 0.82 }, pistol: GUN, scatter: GUN, spyglass: GUN, rod: { ...GUN, rx: 0, tip: 2 }, shovel: { rx: 0, y: 0, z: -0.24 }, mug: { rx: -Math.PI / 2, y: 0, z: 0 }, squeezebox: { rx: 0, y: 0, z: 0, two: true, stretch: 0.38 } };
for (const k of ['chest0', 'chest1', 'chest2', 'chest3', 'chest4', 'crate', 'keg', 'maw']) GRIPS[k] = { rx: 0, y: 0.1, z: -0.07, two: true };
for (const k of ['relic', 'relic2', 'idol', 'pearl', 'core', 'bosscore', 'bottle']) GRIPS[k] = { rx: 0, y: 0.06, z: -0.03, two: true };
const NO: Grip = { rx: 0, y: 0, z: 0 };
export const gripOf = (k: string): Grip => GRIPS[k] ?? NO;
