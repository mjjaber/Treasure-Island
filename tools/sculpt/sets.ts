import type { Part } from './part';
import { eyeA, headA, teethA } from './parts/head';
import { hairShort } from './parts/hair';
import { laces, shirt, waistcoat } from './parts/clothes';
import { boot, trousers } from './parts/legs';
import { handA } from './parts/hand';
import { sleeveFull, sleeveRoll } from './parts/linen';
import { coat, frill, sleeveCoat } from './parts/coats';
import { headscarf, kerchief, sash } from './parts/extras';
/** Every part the sculptor knows, by name. */
export const PARTS: Record<string, () => Part> = { 'head.a': headA, 'eye.a': eyeA, 'teeth.a': teethA, 'hair.short': hairShort, 'hand.a': handA, shirt, laces, waistcoat, trousers, boot, headscarf, kerchief, sash, 'sleeve.full': sleeveFull, 'sleeve.roll': sleeveRoll, coat, 'sleeve.coat': sleeveCoat, frill };
/** Sets and their pages. Everything on one page shares 1024 x 1024 texels. */
export const SETS: Record<string, string[][]> = { sailor: [['head.a', 'eye.a', 'teeth.a', 'hair.short', 'hand.a', 'headscarf', 'kerchief'], ['shirt', 'sleeve.roll', 'waistcoat', 'trousers', 'boot', 'belt', 'sash']] };
