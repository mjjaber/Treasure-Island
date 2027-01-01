/** What cargo fetches, and where. The host pays by it; the cards and buttons of every player read it beforehand. */
import { hyp } from '../core/math';
import { LOOT } from '../render/items';
import { islands, nearestIsland } from '../world/world';
import type { Item, ShipS, Voyage } from './types';

/** A crate of the contract that is running: somebody is waiting for it. */
export const promised = (i: Item | undefined, v: Voyage | null) => !!i?.voy && v?.kind === 'haul' && v.id === i.voy;
/** Crates under contract are paid for where they are expected and nowhere else. The name of that haven, if it is not this one. */
export function elsewhere(i: Item | undefined, v: Voyage | null, x: number, z: number) { return promised(i, v) && nearestIsland(x, z, (q) => q.type === 'haven').id !== v!.isl ? islands[v!.isl].name : ''; }
/** A hold that is sold all at once pays better: there is a reason to stay out a little longer. */
const HOLDS = [{ n: 9, more: 1.5, name: 'a brimming hold' }, { n: 6, more: 1.3, name: 'a full hold' }, { n: 3, more: 1.15, name: 'a good haul' }];
export const holdPays = (n: number) => HOLDS.find((h) => n >= h.n) ?? { n: 0, more: 1, name: '' };
export const percent = (h: { more: number }) => `${Math.round((h.more - 1) * 100)}%`;
/** What the harbourmaster would buy from a ship that lies here, and what has to stay aboard for another haven. */
export function alongside(items: Item[], s: ShipS, v: Voyage | null) {
  const d = nearestIsland(s.x, s.z, (q) => q.type === 'haven').dock, x = d.x + d.dx * d.len * 0.6, z = d.z + d.dz * d.len * 0.6, moored = hyp(s.x - x, s.z - z) < 75;
  const here = items.filter((i) => !i.holder && LOOT[i.k]?.value && ((i.space === s.id && moored) || (!i.space && hyp(i.x - x, i.z - z) < 42))), stay = here.filter((i) => elsewhere(i, v, s.x, s.z)), sold = here.filter((i) => !stay.includes(i));
  // crates have their own price, so they do not count as treasure in the hold
  return { sold, stay, loot: sold.filter((i) => !promised(i, v)).length, moored };
}
