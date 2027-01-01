/** What a good name with each company is worth. The contracts in voyages.ts keep to this list, and the tests hold them to it. */
import type { Fac, Voyage } from './types';

/** Gold that every level adds to every contract of that company. */
export const RAISE = 15;
export const reward = (v: Voyage) => 60 + v.tier * 50 + RAISE * ((v.lv ?? 1) - 1);
/** And what some levels bring besides. */
export const GIFTS: Record<Fac, [number, string][]> = {
  map: [[3, 'richer chests wherever there are two or three crosses'], [4, 'an Admiral’s chest under every lone cross'], [6, 'a Royal coffer at the end of every riddle'], [8, 'a Royal coffer under every lone cross'], [9, 'Royal coffers under all the crosses there are']],
  lamp: [4, 8, 12, 16, 20].map((l) => [l, 'captains with a higher price on their heads']),
  tide: [[3, 'a fourth crate on every cargo run'], [4, 'the wreck in The Maw, for those who dare'], [5, 'a fourth urn in every wreck'], [8, 'a third bell in every ruin']],
};
/** A line for the board: what is still to come. */
export const ahead = (f: Fac, l: number) => { const g = GIFTS[f].find((q) => q[0] > l); return l >= 20 ? 'They trust nobody more than you.' : `Each level adds ${RAISE} gold to every contract.${g ? ` At level ${g[0]}: ${g[1]}.` : ''}`; };
/** A line for the moment a level is reached. One good sale can lift you over several: the best gift on the way counts. */
export const praise = (f: Fac, l: number, from = l - 1) => { const g = GIFTS[f].filter((q) => q[0] > from && q[0] <= l).pop()?.[1]; return g ? g[0].toUpperCase() + g.slice(1) : { map: 'The Mapwrights know your name', lamp: 'The Lamplighters raise a wick to you', tide: 'The Tidekeepers nod as you pass' }[f] + `, and pay ${RAISE} gold more`; };
