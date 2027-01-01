import type { Part } from './part';
import { eyeA, headA, teethA } from './parts/head';
import { hairShort } from './parts/hair';
import { belt, shirt, sleeve, waistcoat } from './parts/clothes';
import { boot, trousers } from './parts/legs';
import { handA } from './parts/hand';
/** Every part the sculptor knows, by name. */
export const PARTS: Record<string, () => Part> = { 'head.a': headA, 'eye.a': eyeA, 'teeth.a': teethA, 'hair.short': hairShort, 'hand.a': handA, shirt, 'sleeve.roll': sleeve, waistcoat, belt, trousers, boot };
/** Sets and their pages. Everything on one page shares 1024 x 1024 texels. */
export const SETS: Record<string, string[][]> = { sailor: [['head.a', 'eye.a', 'teeth.a', 'hair.short', 'hand.a'], ['shirt', 'sleeve.roll', 'waistcoat', 'trousers', 'boot', 'belt']] };
