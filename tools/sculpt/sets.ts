import type { Part } from './part';
import { eyeA, headA, teethA } from './parts/head';
import { hairShort } from './parts/hair';
import { belt, shirt, sleeve, waistcoat } from './parts/clothes';
import { boot, trousers } from './parts/legs';
import { handA } from './parts/hand';
import { headscarf, kerchief, sash } from './parts/extras';
import { driftArm, driftHeart, driftLeg, driftSkull, driftTrunk } from './parts/drift';
import { WEAR } from './parts/driftwear';
import { FOLK } from './parts/folk';
import { MER_PARTS, MER_PAGES } from './parts/mer';
/** Every part the sculptor knows, by name. */
export const PARTS: Record<string, () => Part> = { 'head.a': headA, 'eye.a': eyeA, 'teeth.a': teethA, 'hair.short': hairShort, 'hand.a': handA, shirt, 'sleeve.roll': sleeve, waistcoat, belt, trousers, boot, headscarf, kerchief, sash,
  'drift.trunk': driftTrunk, 'drift.heart': driftHeart, 'drift.arm': driftArm, 'drift.leg': driftLeg, 'drift.skull': driftSkull, ...WEAR, ...FOLK, ...MER_PARTS };
/** Sets and their pages. Everything on one page shares 1024 x 1024 texels. */
export const SETS: Record<string, string[][]> = { sailor: [['head.a', 'eye.a', 'teeth.a', 'hair.short', 'hand.a', 'headscarf', 'kerchief'], ['shirt', 'sleeve.roll', 'waistcoat', 'trousers', 'boot', 'belt', 'sash']],
  drifter: [['drift.trunk', 'drift.heart', 'drift.arm', 'drift.leg', 'drift.skull', 'drift.skirt'], ['drift.rags', 'drift.splint', 'drift.helm', 'drift.stump', 'drift.yoke', 'drift.hoops', 'drift.gun', 'drift.crown', 'drift.coat', 'drift.cuff']],
  folk: [Object.keys(FOLK)], mer: MER_PAGES };
/** How carefully the pictures of a set are packed, 0..1 (default: see pack.ts). Wood and cloth forgive more than faces. */
export const QUALITY: Record<string, number> = { drifter: 0.38, folk: 0.55 };
