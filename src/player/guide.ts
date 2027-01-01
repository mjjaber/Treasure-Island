import { hyp } from '../core/math';
import type { Item, Voyage } from '../sim/types';
import { LOOT } from '../render/items';
import { holdPays, percent } from '../sim/trade';
import { DIRS } from '../sim/voyages';
import { Island, islands, nearestIsland } from '../world/world';

/** Small helps for people who are new here. No browser parts, so the rule tests can use them. */

/** Treasure that lies or floats about and that nobody has picked up yet: the nearest piece and how many there are. What lies on the sea floor does not count, it may be out of reach. */
export function loose(items: Item[], x: number, z: number) {
  const L = items.filter((i) => !i.holder && !i.space && !(i.voy && (i.k === 'crate' || i.k === 'goose')) && i.k !== 'soup' && LOOT[i.k]?.value && (i.fl || i.y > -1) && hyp(i.x - x, i.z - z) < (i.fl ? 150 : 90)).sort((a, b) => hyp(a.x - x, a.z - z) - hyp(b.x - x, b.z - z));
  return L.length ? { at: L[0], name: LOOT[L[0].k].name, n: L.length } : null;
}

/** Treasure on air bags out of sight, for instance what a ship left behind when she was fetched: where to go for it. */
export function adrift(items: Item[], x: number, z: number) {
  const L = items.filter((i) => i.bag && i.fl && !i.holder && LOOT[i.k]?.value).sort((a, b) => hyp(a.x - x, a.z - z) - hyp(b.x - x, b.z - z)), at = L[0]; if (!at) return null;
  const near = nearestIsland(at.x, at.z).name, n = L.filter((i) => hyp(i.x - at.x, i.z - at.z) < 120).length; return { at, near, n, text: n > 1 ? `${n} treasures float on air bags near ${near}.` : `It floats on an air bag near ${near}.` };
}

/** What a hold of n treasures is good for: a reason to sell now, or to stay out a little longer. */
export function holdText(n: number, home: boolean, haven: string) {
  const pay = holdPays(n), next = [3, 6, 9].find((k) => k > n), more = pay.n ? ` ${pay.name[0].toUpperCase() + pay.name.slice(1)} pays ${percent(pay)} more.` : next ? ` ${next} at once pay ${percent(holdPays(next))} more.` : '';
  return (home ? 'The harbourmaster on the dock buys everything.' : `Sail to ${haven} and sell.`) + more;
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
