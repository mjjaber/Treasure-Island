/** What a harbour has to say about your cargo: before it is sold, and before the ship is moved from under it. */
import type { Game } from '../game';
import { LOOT } from '../render/items';
import { hyp } from '../core/math';
import { inReach } from '../sim/berth';
import { alongside, elsewhere, holdPays, percent, promised } from '../sim/trade';
import type { Item, ShipS } from '../sim/types';
import { type Island, nearestIsland } from '../world/world';

const inHands = (g: Game) => g.items.find((i) => i.id === g.player.carry);
/** In the hands: a crate that is expected somewhere else. Takes the place of the button that sells it. */
export function misplaced(g: Game, x: number, z: number) {
  const to = elsewhere(inHands(g), g.voyage, x, z); return to ? { d: 3, label: `This is for ${to}`, icon: 'map', run: () => g.hud.toast(`Load it aboard and sell it in ${to}. Nobody pays for it here.`) } : null;
}
/** Who waits for the crate in our hands, if it is one that is not ours to give away. */
export const owed = (g: Game) => (promised(inHands(g), g.voyage) ? g.voyage!.where : '');
/** Treasure on air bags, for the compass: everything close by, and the nearest wherever it is, so that what a ship left behind can be found again. */
export function floats(items: Item[], x: number, z: number) {
  const L = items.filter((i) => i.bag && i.fl && !i.holder).map((i) => ({ x: i.x, z: i.z, d: hyp(i.x - x, i.z - z) })).sort((a, b) => a.d - b.d); return L.filter((i, n) => !n || i.d < 220);
}
const worthy = (g: Game, s: ShipS) => g.items.filter((i) => i.space === s.id && !i.holder && LOOT[i.k]?.value);
/** Fetching the ship to this harbour, or fitting out another one, would leave her treasure afloat: near which island? */
export function leftBehind(g: Game, h: Island): string { const s = g.myShip(); return s && !s.sink && !inReach(s, h) && worthy(g, s).length ? nearestIsland(s.x, s.z).name : ''; }
/** The harbourmaster looks over your shoulder at the ship. */
export function appraisal(g: Game, h: Island): string {
  const s = g.myShip(), L: string[] = [], full = 'Three pieces sold together pay 15% more, six 30%, nine 50%.'; if (!s) return full;
  const { sold, stay, loot, moored } = alongside(g.items, s, g.voyage), here = nearestIsland(s.x, s.z, (i) => i.type === 'haven') === h, pay = holdPays(loot), next = [3, 6, 9].find((n) => n > loot), due = sold.length - loot;
  // she lies out in the bay, and what is aboard would not be sold
  const far = leftBehind(g, h), out = !(here && moored) && inReach(s, h) && worthy(g, s).some((i) => !elsewhere(i, g.voyage, h.x, h.z));
  const gee = g.voyage?.cargo; if (here && due) L.push(gee ? 'So that is Gerald. He looks like an admiral already. Let me have him, and mind the beak.' : `${due} crate${due > 1 ? 's' : ''} of spice, just as it was promised. Let me have ${due > 1 ? 'them' : 'it'}.`);
  if (here && loot) L.push(`${loot} piece${loot > 1 ? 's' : ''} to sell.${pay.n ? ` I call that ${pay.name} and pay ${percent(pay)} more.` : ''}${next ? ` Bring me ${next} at once and I pay ${percent(holdPays(next))} more.` : ''}`);
  if (out) L.push('You have treasure aboard, but your ship lies too far out to unload. I can bring her round, treasure and all.'); else if (far) L.push(`Your ship is a long way off. I can send for her, but not for her treasure: that would be left afloat near ${far}.`);
  if (here && stay.length) L.push(gee ? `The goose stays aboard. He is expected in ${g.voyage!.where}.` : stay.length > 1 ? `The crates of spice I leave alone. Those are for ${g.voyage!.where}.` : `The crate of spice I leave alone. That one is for ${g.voyage!.where}.`); return L.join(' ') || full;
}
