import type { Part } from './part';
import { eyeA, headA, teethA } from './parts/head';
import { hairShort } from './parts/hair';
import { belt, shirt, sleeve, waistcoat } from './parts/clothes';
import { boot, trousers } from './parts/legs';
import { handA } from './parts/hand';
import { headscarf, kerchief, sash } from './parts/extras';
import { bust, eyeB, face, FACES, teethB } from './parts/faces';
import { STRIPS } from './parts/strips';
import { HAIR, hairPart } from './parts/hairs';
import { BEARD, beardPart } from './parts/beards';
import { feather, HATS3, strapOver } from './parts/hats';
import { hand, headF } from './parts/hairs';
import { TRINKETS } from './parts/trinkets';
const strap = () => strapOver(headF);
/** Every part the sculptor knows, by name. */
export const PARTS: Record<string, () => Part> = { 'head.a': headA, 'eye.a': eyeA, 'teeth.a': teethA, 'hair.short': hairShort, 'hand.a': handA, shirt, 'sleeve.roll': sleeve, waistcoat, belt, trousers, boot, headscarf, kerchief, sash, 'eye.b': eyeB, 'teeth.b': teethB, bust, ...Object.fromEntries(Object.keys(FACES).map((n) => [n, () => face(n)])), ...STRIPS, ...Object.fromEntries(Object.keys(HAIR).map((n) => [n, () => hairPart(n)])), ...Object.fromEntries(Object.keys(BEARD).map((n) => [n, () => beardPart(n)])), ...Object.fromEntries(Object.keys(HATS3).map((n) => [n, () => HATS3[n](strap())])), ...TRINKETS, 'hat.feather': () => hand('hat.feather', feather, { slots: ['hat', 'metal', 'thread', 'dark'] }) };
/** Sets and their pages. Everything on one page shares 1024 x 1024 texels. */
export const SETS: Record<string, string[][]> = { sailor: [['head.a', 'eye.a', 'teeth.a', 'hair.short', 'hand.a', 'headscarf', 'kerchief'], ['shirt', 'sleeve.roll', 'waistcoat', 'trousers', 'boot', 'belt', 'sash']],
  heads: [[...Object.keys(FACES), 'eye.b', 'teeth.b', 'bust'], [...Object.keys(STRIPS), ...Object.keys(HAIR), ...Object.keys(BEARD), ...Object.keys(HATS3), 'hat.feather', ...Object.keys(TRINKETS)]] };
