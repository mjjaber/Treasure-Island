import { hyp } from '../core/math';
import type { Chapter } from './tales';
import { ground, islands } from './world';

/** Soup for a Kraken: the other tale. */
export const ONIONS = 0, COOK = 1, CARRY = 2, DINNER = 3, FULL = 4;
export const SOUP: Chapter[] = [
  { title: 'Fire onions', text: 'They grow on Kettle Isle, where the ground is warm. Pull up three.', say: [['The keeper', 'Everybody brings that animal cannonballs. Nobody ever thinks to bring it lunch.']] },
  { title: 'Three fish, any kind', text: 'Catch three, and take it all to the keeper of any tavern.', say: [['', 'The onions are warm. One of them is humming.']] },
  { title: 'Mind the soup', text: 'Carry the pot aboard and sail to the Inkwell. Steep waves spill it.', say: [['The keeper', 'Keep it level! Storms and soup do not mix. Well. They do, and that is the trouble.']] },
  { title: 'Dinner', text: 'Sit still. Put your hands where it can see them.', say: [] },
  { title: 'A full kraken', text: '', say: [] },
];
let spots: { x: number; y: number; z: number }[] | null = null;
/** Where the three fire onions grow. Needs the finished world. */
export function onionSpots() {
  if (spots) return spots; const k = islands.find((i) => i.name === 'Kettle Isle')!, D = k.digs.map((d) => ({ ...d, y: ground(d.x, d.z) })).filter((d) => d.y > 1.6), L = [D[0]];
  // well apart, so that there is something to walk for
  while (L.length < 3) { let b = D[0], bd = -1; for (const d of D) { const q = Math.min(...L.map((o) => hyp(o.x - d.x, o.z - d.z))); if (q > bd && q < 90) { bd = q; b = d; } } L.push(b); }
  return (spots = L);
}
