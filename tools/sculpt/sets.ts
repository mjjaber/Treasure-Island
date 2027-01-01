import type { Part } from './part';
import { eyeA, headA, teethA } from './parts/head';
import { hairShort } from './parts/hair';
import { laces, shirt, waistcoat } from './parts/clothes';
import { boot, footPart, shoe, skirt, trousers, trousersRoll } from './parts/legs';
import { hand, trinkets } from './parts/hand';
import { sleeveFull, sleeveRoll } from './parts/linen';
import { coat, frill, jacket, jersey, oilskin, sleeveCoat, sleeveJacket, sleeveJersey, sleeveOil } from './parts/coats';
import { belt, gearBelt, gearSea } from './parts/gear';
import { headscarf, kerchief, sash } from './parts/extras';
/** Every part the sculptor knows, by name. */
export const PARTS: Record<string, () => Part> = { 'head.a': headA, 'eye.a': eyeA, 'teeth.a': teethA, 'hair.short': hairShort, hand, trinkets, shirt, laces, waistcoat, trousers, boot, headscarf, kerchief, sash, 'sleeve.full': sleeveFull, 'sleeve.roll': sleeveRoll, coat, 'sleeve.coat': sleeveCoat, frill, oilskin, 'sleeve.oil': sleeveOil, jacket, 'sleeve.jacket': sleeveJacket, jersey, 'sleeve.jersey': sleeveJersey, 'trousers.roll': trousersRoll, skirt, foot: footPart, shoe, belt, 'gear.belt': gearBelt, 'gear.sea': gearSea };
/**
 * Sets and their pages. Everything on one page shares 1024 x 1024 texels. A set is one download, and is only fetched when
 * somebody is seen who wears something from it: `sailor` heads, `wear` what most people have on, `coats` the long garments.
 */
export const SETS: Record<string, string[][]> = {
  sailor: [['head.a', 'eye.a', 'teeth.a', 'hair.short', 'headscarf']],
  wear: [['hand', 'trinkets', 'shirt', 'laces', 'sleeve.full', 'sleeve.roll', 'waistcoat', 'kerchief', 'sash', 'belt', 'gear.belt', 'gear.sea'], ['trousers', 'trousers.roll', 'boot', 'shoe', 'foot', 'skirt', 'jersey', 'sleeve.jersey']],
  coats: [['coat', 'sleeve.coat', 'frill', 'jacket', 'sleeve.jacket', 'oilskin', 'sleeve.oil']],
};
