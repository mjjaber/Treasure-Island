/** What a harbour has to say about your cargo: before it is sold, and before the ship is moved from under it. */
import type { Game } from '../game';
import { LOOT } from '../render/items';
import { inReach } from '../sim/berth';
import { alongside, elsewhere, holdPays, percent } from '../sim/trade';
import { type Island, nearestIsland } from '../world/world';

/** In the hands: a crate that is expected somewhere else. Takes the place of the button that sells it. */
export function misplaced(g: Game, x: number, z: number) {
  const to = elsewhere(g.items.find((i) => i.id === g.player.carry), g.voyage, x, z); return to ? { d: 3, label: `This is for ${to}`, icon: 'map', run: () => g.hud.toast(`Load it aboard and sell it in ${to}. Nobody pays for it here.`) } : null;
}
/** The harbourmaster looks over your shoulder at the ship. */
export function appraisal(g: Game, h: Island): string {
  const s = g.myShip(), L: string[] = [], full = 'Three pieces sold together pay 15% more, six 30%, nine 50%.'; if (!s) return full;
  const { sold, stay, loot } = alongside(g.items, s, g.voyage), here = nearestIsland(s.x, s.z, (i) => i.type === 'haven') === h, aboard = g.items.filter((i) => i.space === s.id && !i.holder && LOOT[i.k]?.value).length, pay = holdPays(loot), next = [3, 6, 9].find((n) => n > loot), due = sold.length - loot;
  if (here && due) L.push(`${due} crate${due > 1 ? 's' : ''} of spice, just as it was promised. Let me have ${due > 1 ? 'them' : 'it'}.`);
  if (here && loot) L.push(`${loot} piece${loot > 1 ? 's' : ''} to sell.${pay.n ? ` I call that ${pay.name} and pay ${percent(pay)} more.` : ''}${next ? ` Bring me ${next} at once and I pay ${percent(holdPays(next))} more.` : ''}`);
  else if (aboard && !(here && (sold.length || stay.length))) L.push(inReach(s, h) ? 'You have treasure aboard, but your ship lies too far out to unload. I can bring her round, treasure and all.' : `Your ship is a long way off. I can send for her, but not for her treasure: that would be left afloat near ${nearestIsland(s.x, s.z).name}.`);
  if (here && stay.length) L.push(`The crate${stay.length > 1 ? 's' : ''} of spice I leave alone. Those are for ${g.voyage!.where}.`); return L.join(' ') || full;
}
