import { hyp } from '../core/math';
import type { Item, Voyage } from '../sim/types';
import { LOOT } from '../render/items';
import { DIRS } from '../sim/voyages';
import { Island, islands } from '../world/world';

/** Small helps for people who are new here. No browser parts, so the rule tests can use them. */

/** Treasure that lies or floats about and that nobody has picked up yet: the nearest piece and how many there are. What lies on the sea floor does not count, it may be out of reach. */
export function loose(items: Item[], x: number, z: number) {
  const L = items.filter((i) => !i.holder && !i.space && !(i.voy && i.k === 'crate') && i.k !== 'soup' && LOOT[i.k]?.value && (i.fl || i.y > -1) && hyp(i.x - x, i.z - z) < (i.fl ? 150 : 90)).sort((a, b) => hyp(a.x - x, a.z - z) - hyp(b.x - x, b.z - z));
  return L.length ? { at: L[0], name: LOOT[L[0].k].name, n: L.length } : null;
}

/** Riddles count in paces of one metre: how far we are from the landmark the riddle starts at, and in which direction. */
export function paces(v: Voyage, x: number, z: number): string {
  if (v.kind !== 'riddle' || v.isl < 0) return ''; const line = v.text.split('\n')[1] ?? '', l = islands[v.isl].landmarks.find((q) => line.includes(q.label)); if (!l) return '';
  const d = hyp(x - l.x, z - l.z), n = Math.round(d); if (d > 34) return ''; if (n < 3) return `You are at ${l.label}.`; return `You are ${n} paces ${DIRS[(Math.round((Math.atan2(x - l.x, l.z - z) / (Math.PI * 2)) * 8) + 8) % 8]} of it.`;
}

/** The two ladders of a pier (see render/town/pier.ts): their foot in the water and the planks at the top. */
export function ladders(i: Island) {
  const d = i.dock, at = (x: number, z: number) => ({ x: d.x - d.dz * x + d.dx * z, z: d.z + d.dx * x + d.dz * z });
  return ([[7.3, d.len - 5.3, 5.9], [-2.4, d.len * 0.42 + 1.9, -1.2]] as const).map(([x, z, top]) => ({ ...at(x, z), top: at(top, z), y: d.y }));
}
