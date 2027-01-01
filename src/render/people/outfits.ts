import { COATS, dyed, Look, OUTFITS } from '../sailor';
import type { Shape } from './assemble';

/**
 * What people wear below the chin: one entry for every outfit in the menu, in the order of OUTFITS in sailor.ts (which
 * holds the colours). Saves only keep the number, so add new ones at the end and never move the old ones.
 */
export interface Fit { name: string; /** baked parts, see tools/sculpt/sets.ts */ wear: string[]; /** pictures on the forearms */ ink?: boolean; /** rings, cords and a cuff at the wrist */ jewels?: boolean; stocking?: number; /** buttons and buckles, if not brass */ metal?: number; /** patches */ patch?: number; /** waxed cloth shines */ waxed?: boolean; }
const COAT = ['shirt', 'waistcoat', 'coat', 'sleeve.coat', 'frill', 'belt', 'trousers', 'boot'], VEST = ['shirt', 'waistcoat', 'trousers', 'boot'];
export const FITS: Fit[] = [
  { name: 'Harbour coat', wear: COAT, jewels: true },
  { name: 'Red waistcoat', wear: [...VEST, 'laces', 'sleeve.full', 'sash'], jewels: true },
  { name: 'Plum coat', wear: [...COAT, 'kerchief'], jewels: true },
  { name: 'Amber jacket', wear: ['jersey', 'jacket', 'sleeve.jacket', 'sash', 'trousers', 'boot'] },
  { name: 'Green waistcoat', wear: [...VEST, 'sleeve.roll', 'belt', 'gear.belt', 'kerchief'], ink: true, jewels: true },
  { name: "Captain's coat", wear: COAT, jewels: true },
  { name: 'Rose jacket', wear: ['shirt', 'laces', 'jacket', 'sleeve.jacket', 'sash', 'trousers', 'boot'], jewels: true },
  { name: 'Brown waistcoat', wear: [...VEST, 'sleeve.roll', 'belt', 'gear.sea', 'kerchief'], ink: true, jewels: true },
  { name: 'Storm oilskin', wear: ['jersey', 'oilskin', 'sleeve.oil', 'trousers', 'boot'], waxed: true },
  { name: 'Striped jersey', wear: ['jersey', 'sleeve.jersey', 'belt', 'gear.sea', 'trousers.roll', 'foot'], ink: true, jewels: true, patch: 0x8a5a3a },
  { name: 'Linen and laces', wear: ['shirt', 'laces', 'sleeve.full', 'belt', 'gear.belt', 'trousers', 'boot'], jewels: true },
  { name: 'Skirt and boots', wear: ['shirt', 'laces', 'sleeve.roll', 'waistcoat', 'sash', 'skirt', 'boot'], ink: true, jewels: true, patch: 0xd8c49a },
  { name: 'Patched jacket', wear: ['shirt', 'kerchief', 'jacket', 'sleeve.jacket', 'belt', 'trousers.roll', 'shoe'], stocking: 0xe6dcc4, metal: 0xb8b4a8, patch: 0xa8543c },
  { name: 'Midnight coat', wear: COAT, jewels: true, metal: 0xcfd2d6 },
];
if (FITS.length !== OUTFITS.length || FITS.length !== COATS.length) throw new Error('every outfit needs colours and parts');

/** Builds, in the order of the menu. The first three are as old as the saves. */
export const BUILDS: { name: string; shape: Partial<Shape> }[] = [
  { name: 'Steady', shape: {} }, { name: 'Stout', shape: { fat: 1 } }, { name: 'Lean', shape: { fat: -1 } }, { name: 'Strong', shape: { strong: 1 } }, { name: 'Tall', shape: { fat: -0.35, tall: 1 } },
];
const pick = <T>(a: T[], v: number) => a[((v % a.length) + a.length) % a.length] ?? a[0];
export const fitOf = (l: Look) => pick(FITS, l[1]), coloursOf = (l: Look) => dyed(pick(OUTFITS, l[1]), l), buildOf = (l: Look) => pick(BUILDS, l[5]).shape;
/** Everything somebody wears, hands included. */
export const wornBy = (l: Look) => { const f = fitOf(l); return ['hand', ...(f.jewels ? ['trinkets'] : []), ...f.wear]; };
/** The files those parts come from. */
const COATY = new Set(['coat', 'sleeve.coat', 'frill', 'jacket', 'sleeve.jacket', 'oilskin', 'sleeve.oil']);
export const setsFor = (parts: string[]) => ['wear', ...(parts.some((p) => COATY.has(p)) ? ['coats'] : [])];
