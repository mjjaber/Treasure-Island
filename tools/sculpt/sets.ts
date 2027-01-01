import type { Part } from './part';
import { laces, shirt, waistcoat } from './parts/clothes';
import { boot, footPart, shoe, skirt, trousers, trousersRoll } from './parts/legs';
import { hand, trinkets } from './parts/hand';
import { sleeveFull, sleeveRoll } from './parts/linen';
import { coat, frill, jacket, jersey, oilskin, sleeveCoat, sleeveJacket, sleeveJersey, sleeveOil } from './parts/coats';
import { belt, gearBelt, gearSea } from './parts/gear';
import { kerchief, sash } from './parts/extras';
import { driftArm, driftHeart, driftLeg, driftSkull, driftTrunk } from './parts/drift';
import { WEAR } from './parts/driftwear';
import { FOLK } from './parts/folk';
import { MER_PARTS, MER_PAGES } from './parts/mer';
import { bust, eyeB, face, FACES, teethB } from './parts/faces';
import { STRIPS } from './parts/strips';
import { HAIR, hairPart, wavesPart } from './parts/hairs';
import { COMBED, cropPart, curlsPart, undercutPart, windPart } from './parts/curls';
import { BEARD, beardPart, BEARDS } from './parts/beards';
import { feather, HATS3, strapOver } from './parts/hats';
import { hand as byHand, headF } from './parts/hairs';
import { TRINKETS } from './parts/trinkets';
const strap = () => strapOver(headF);
const named = (names: object, f: (n: string) => Part) => Object.fromEntries(Object.keys(names).map((n) => [n, () => f(n)]));
/** What is worn below the chin. */
const CLOTHES = { hand, trinkets, shirt, laces, waistcoat, trousers, boot, kerchief, sash, 'sleeve.full': sleeveFull, 'sleeve.roll': sleeveRoll, coat, 'sleeve.coat': sleeveCoat, frill, oilskin, 'sleeve.oil': sleeveOil, jacket, 'sleeve.jacket': sleeveJacket, jersey, 'sleeve.jersey': sleeveJersey, 'trousers.roll': trousersRoll, skirt, foot: footPart, shoe, belt, 'gear.belt': gearBelt, 'gear.sea': gearSea };
/** Everything on the shoulders: faces, hair, beards, hats, trinkets, and the pictures of strands they share. */
const HEADS = { 'eye.b': eyeB, 'teeth.b': teethB, bust, ...named(FACES, face), ...STRIPS, ...named(HAIR, hairPart), 'hair.curls': curlsPart, 'hair.crop': cropPart, 'hair.wind': windPart, 'hair.undercut': undercutPart, 'hair.waves': wavesPart, ...COMBED, ...named(BEARD, beardPart), ...BEARDS, ...named(HATS3, (n) => HATS3[n](strap())), ...TRINKETS, 'hat.feather': () => byHand('hat.feather', feather, { slots: ['hat', 'metal', 'thread', 'dark'] }) };
/** Every part the sculptor knows, by name. */
export const PARTS: Record<string, () => Part> = { ...CLOTHES, ...HEADS, 'drift.trunk': driftTrunk, 'drift.heart': driftHeart, 'drift.arm': driftArm, 'drift.leg': driftLeg, 'drift.skull': driftSkull, ...WEAR, ...FOLK, ...MER_PARTS };
/**
 * Sets and their pages. Everything on one page shares 1024 x 1024 texels. A set is one download, and is only fetched when
 * somebody is seen who wears something from it: `heads` and `wear` are what everybody has, `coats` the long garments,
 * `folk` the tools and aprons of the people on land.
 */
export const SETS: Record<string, string[][]> = {
  heads: [[...Object.keys(FACES), 'eye.b', 'teeth.b', 'bust'], [...Object.keys(STRIPS), ...Object.keys(HAIR), ...Object.keys(BEARD), 'beard.short', 'beard.moustache', 'beard.goatee', ...Object.keys(HATS3), 'hat.feather', ...Object.keys(TRINKETS)], ['hair.crop', 'hair.curls', 'hair.wind', 'hair.undercut', 'hair.waves', ...Object.keys(COMBED), 'beard.whiskers', 'beard.full', 'beard.knot']],
  wear: [['hand', 'trinkets', 'shirt', 'laces', 'sleeve.full', 'sleeve.roll', 'waistcoat', 'kerchief', 'sash', 'belt', 'gear.belt', 'gear.sea'], ['trousers', 'trousers.roll', 'boot', 'shoe', 'foot', 'skirt', 'jersey', 'sleeve.jersey']],
  coats: [['coat', 'sleeve.coat', 'frill', 'jacket', 'sleeve.jacket', 'oilskin', 'sleeve.oil']],
  folk: [Object.keys(FOLK)],
  drifter: [['drift.trunk', 'drift.heart', 'drift.arm', 'drift.leg', 'drift.skull', 'drift.skirt'], ['drift.rags', 'drift.splint', 'drift.helm', 'drift.stump', 'drift.yoke', 'drift.hoops', 'drift.gun', 'drift.crown', 'drift.coat', 'drift.cuff']],
  mer: MER_PAGES,
};
/**
 * How carefully the pictures of a set are packed (q, 0..1) and the texels along a page in the file. Phones show 768 even at
 * level 2, so only faces, which people look at from close by, are kept finer for the best level. All files together should
 * stay near 4 MB.
 */
export const QUALITY: Record<string, { q: number; size: number }> = { heads: { q: 0.55, size: 1024 }, wear: { q: 0.6, size: 768 }, coats: { q: 0.6, size: 768 }, folk: { q: 0.55, size: 768 }, drifter: { q: 0.42, size: 768 }, mer: { q: 0.6, size: 768 } };
