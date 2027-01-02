import * as THREE from 'three';
import { kindOf } from '../world/legends';
import { GOODS } from './goods';
import { Sculpt } from './sculpt';
import { anyFish, rodGeo } from './rods';
const cache = new Map<string, THREE.BufferGeometry>();
/** The model of a thing: tackle and fish from rods.ts, everything else from goods.ts. `low`: a lighter version for hands that are far away, and for the lowest quality level. */
export const itemGeo = (k: string, low = false) => {
  const id = low && GOODS[k] ? k + '-' : k; let g = cache.get(id); if (g) return g; if (GOODS[k]) { const m = new Sculpt(low ? 0.55 : 1); GOODS[k](m); g = m.build(); } else if (k === 'rod') g = rodGeo(0); else if (k === 'fish') g = anyFish(); else return null;
  cache.set(id, g); return g;
};
/** What loot is worth and which trader cares. */
export const LOOT: Record<string, { name: string; value: number; rep: 'map' | 'lamp' | 'tide' | 'any' }> = {
  chest0: { name: "Castaway's chest", value: 90, rep: 'map' }, chest1: { name: "Mariner's chest", value: 180, rep: 'map' }, chest2: { name: "Admiral's chest", value: 340, rep: 'map' }, chest3: { name: 'Royal coffer', value: 620, rep: 'map' }, chest4: { name: 'Lightbearer coffer', value: 1300, rep: 'map' },
  core: { name: 'Stolen light', value: 110, rep: 'lamp' }, bosscore: { name: "Captain's flame", value: 420, rep: 'lamp' }, relic: { name: 'Drowned urn', value: 210, rep: 'tide' }, relic2: { name: 'Choir bell', value: 380, rep: 'tide' }, idol: { name: 'Listening idol', value: 300, rep: 'tide' },
  crate: { name: 'Crate of spice', value: 120, rep: 'any' }, goose: { name: 'Gerald', value: 260, rep: 'map' }, keg: { name: 'Powder keg', value: 150, rep: 'any' }, pearl: { name: "Kraken's pearl", value: 1500, rep: 'tide' }, moonpearl: { name: 'Moon pearl', value: 190, rep: 'tide' }, nightpearl: { name: 'Night pearl', value: 460, rep: 'tide' }, ambergris: { name: 'Singing ambergris', value: 2200, rep: 'tide' }, maw: { name: "Gallowmaw's jaw", value: 1200, rep: 'tide' }, gem0: { name: 'Sea emerald', value: 90, rep: 'any' }, gem1: { name: 'Ember ruby', value: 220, rep: 'any' }, gem2: { name: 'Star diamond', value: 600, rep: 'any' }, bottle: { name: 'Sealed bottle', value: 0, rep: 'any' }, soup: { name: 'the soup', value: 0, rep: 'any' }, fish: { name: 'Fish', value: 40, rep: 'any' },
};
/** How a thing sits in the hand: turn around X, shift, both hands, width that stretches with the hands, length of a blade. */
export interface Grip { rx: number; y: number; z: number; two?: boolean; stretch?: number; blade?: number; tip?: number; }
const GUN: Grip = { rx: -Math.PI / 2, y: 0, z: 0, tip: 0.4 };
const GRIPS: Record<string, Grip> = { sword: { rx: 0, y: 0, z: 0, blade: 0.82 }, pistol: GUN, scatter: GUN, spyglass: GUN, rod: { ...GUN, rx: 0, tip: 2 }, shovel: { rx: 0, y: 0, z: -0.24 }, mug: { rx: -Math.PI / 2, y: 0, z: 0 }, squeezebox: { rx: 0, y: 0, z: 0, two: true, stretch: 0.38 } };
for (const k of ['chest0', 'chest1', 'chest2', 'chest3', 'chest4', 'crate', 'goose', 'keg', 'maw', 'soup', 'ambergris']) GRIPS[k] = { rx: 0, y: 0.1, z: -0.07, two: true };
for (const k of ['relic', 'relic2', 'idol', 'pearl', 'moonpearl', 'nightpearl', 'core', 'bosscore', 'bottle', 'gem0', 'gem1', 'gem2']) GRIPS[k] = { rx: 0, y: 0.06, z: -0.03, two: true };
for (const k of ['netting', 'knitting', 'plane', 'tankard', 'smallamp', 'newshirt']) GRIPS[k] = { rx: 0, y: 0, z: 0, two: true }; GRIPS.newshirt.stretch = 0.4; // work of the people on land
const NO: Grip = { rx: 0, y: 0, z: 0 };
export const gripOf = (k: string): Grip => GRIPS[k] ?? GRIPS[kindOf(k)] ?? NO;
