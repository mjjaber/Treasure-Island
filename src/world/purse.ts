import type { Save } from '../core/save';
import type { Rng } from '../core/rng';

/**
 * What gold is for: people to hire, ships to build up, and what is inside a chest. Only lists and sums, no pictures, so that
 * the host, the cards and the tests read the same numbers.
 */
export type Role = 'gun' | 'carp' | 'rig' | 'cook' | 'purser';
/** `name` is also the face: render/people/folk.ts. The place in the list is what saves and messages carry; a gunner's place is the number of the gun. */
export interface HandKind { name: string; role: Role; title: string; cost: number; who: string; does: [string, string, string]; }
const shot = ['Fires about every seven seconds.', 'Fires about every five seconds, and aims better.', 'Fires about every four seconds, and hardly ever misses.'] as [string, string, string];
export const CREW: HandKind[] = [
  { name: 'Bess Hollis', role: 'gun', title: 'Gunner', cost: 400, who: 'Lost her eyebrows in the trade, and does not miss them.', does: shot },
  { name: 'Otto Brandt', role: 'gun', title: 'Gunner', cost: 550, who: 'Counts to three, then fires on two.', does: shot },
  { name: 'Ruby Sparks', role: 'gun', title: 'Gunner', cost: 750, who: 'That is her real name. She checked.', does: shot },
  { name: 'Silent Hugo', role: 'gun', title: 'Gunner', cost: 1000, who: 'Has not heard a word since the last ship. Smiles a lot.', does: shot },
  { name: 'Anneke Rook', role: 'gun', title: 'Gunner', cost: 1400, who: 'Can put a ball through a porthole, and will bet on it.', does: shot },
  { name: 'Big Tam Crow', role: 'gun', title: 'Gunner', cost: 1900, who: 'Used to carry the cannon to the fight.', does: shot },
  { name: 'Mags Tiller', role: 'carp', title: 'Ship’s carpenter', cost: 300, who: 'Talks to wood. It behaves.', does: ['Patches holes and bails, without being asked.', 'Works half as fast again.', 'Works twice as fast, and wastes no plank.'] },
  { name: 'Nils Topmast', role: 'rig', title: 'Rigger', cost: 700, who: 'Afraid of the ground.', does: ['Your ship sails 5% faster.', 'Your ship sails 9% faster.', 'Your ship sails 13% faster.'] },
  { name: 'Ma Dumpling', role: 'cook', title: 'Ship’s cook', cost: 450, who: 'One pot, no questions.', does: ['You heal slowly aboard, all the way up.', 'You heal faster, and she finds fruit for the barrel.', 'You heal fast. There is pudding.'] },
  { name: 'Percival Ledger', role: 'purser', title: 'Purser', cost: 900, who: 'Has never lost a coin or won a friend.', does: ['Harbours pay you 5% more.', 'Harbours pay you 10% more.', 'Harbours pay you 15% more.'] },
];
export const GUNNERS = 6, CARP = 6, RIG = 7, COOK = 8, PURSER = 9, TOP = 3;
/** What it costs to raise somebody from level `lv` to the next. */
export const training = (n: number, lv: number) => Math.round((CREW[n].cost * (lv === 1 ? 1.5 : 3)) / 50) * 50;

export interface Fitting { name: string; what: string; cost: [number, number, number]; }
export const FITTINGS: Fitting[] = [
  { name: 'Iron plating', what: 'Water comes in more slowly through every hole.', cost: [500, 1600, 4200] },
  { name: 'Storm canvas', what: 'Finer sails: 5% faster with each level.', cost: [600, 1800, 4500] },
  { name: 'Rifled guns', what: 'Cannons load faster and hit beasts harder.', cost: [700, 2200, 5200] },
  { name: 'Velvet hold', what: 'Nothing gets scratched: 4% more for your cargo with each level.', cost: [650, 2000, 4800] },
];
export const HULL = 0, CANVAS = 1, GUNS = 2, HOLD = 3, BRIG = 1500;
/** What the bird seller asks, by the number of the bird. The two legends are not for sale. */
export const BIRDS = [0, 400, 600, 600, 700, 1200, 800, 800, 1500, 1500];
/** What an outfit costs, in the order of FITS. */
export const WARDROBE = [300, 0, 650, 250, 200, 1500, 450, 0, 800, 0, 0, 0, 0, 2500];
export const hasFit = (s: Save, n: number) => !WARDROBE[n] || s.own.fit.includes(n);
/** Of this pirate: the level of everybody who is aboard (0: not hired, or on leave), and the level of the fittings. */
export const kitOf = (s: Save) => [...CREW.map((_, n) => Math.max(0, s.crew[n] ?? 0)), ...FITTINGS.map((_, n) => s.up[n] ?? 0)];

// ───────────── rank ─────────────
export const RANKS: [number, string][] = [[0, 'Castaway'], [400, 'Deckhand'], [1500, 'Boatswain'], [4000, 'Captain'], [9000, 'Commodore'], [18000, 'Sea baron'], [32000, 'Lord of the lanterns']];
/** Everything spent on things that last. */
export function worth(s: Save, paint = 0) { let v = paint; CREW.forEach((c, n) => { const l = Math.abs(s.crew[n] ?? 0); if (l) v += c.cost; for (let k = 1; k < l; k++) v += training(n, k); }); FITTINGS.forEach((f, n) => { for (let k = 0; k < (s.up[n] ?? 0); k++) v += f.cost[k]; }); if (s.own.ship.includes('brig')) v += BRIG; for (const n of s.own.fit) v += WARDROBE[n] ?? 0; for (const n of s.pets) v += BIRDS[n] ?? 2000; return v; }
export const rankAt = (v: number) => { let r = 0; while (r + 1 < RANKS.length && v >= RANKS[r + 1][0]) r++; return r; };
export interface Wish { name: string; cost: number; where: string; }
/** The next good thing to save for: whoever keeps the ship afloat first, then guns, then comfort. */
export function wish(s: Save): Wish | null {
  const hire = (n: number): Wish | null => (s.crew[n] ? null : { name: `${CREW[n].name}, ${CREW[n].title.toLowerCase()}`, cost: CREW[n].cost, where: 'the tavern' }), fit = (n: number, l: number): Wish | null => ((s.up[n] ?? 0) >= l ? null : { name: `${FITTINGS[n].name} ${'I'.repeat(l)}`, cost: FITTINGS[n].cost[l - 1], where: 'the shipwright' }), up = (n: number, l: number): Wish | null => (Math.abs(s.crew[n] ?? 0) >= l ? null : { name: `Training for ${CREW[n].name}`, cost: training(n, l - 1), where: 'the tavern' }), ship = (): Wish | null => (s.own.ship.includes('brig') ? null : { name: 'The brigantine', cost: BRIG, where: 'the shipwright' });
  for (const f of [() => hire(CARP), () => hire(0), () => hire(COOK), () => hire(1), () => fit(HULL, 1), () => hire(RIG), () => hire(2), () => fit(CANVAS, 1), () => hire(3), () => hire(PURSER), () => fit(GUNS, 1), ship, () => up(CARP, 2), () => hire(4), () => fit(HOLD, 1), () => hire(5), ...[0, 1, 2, 3].map((n) => () => fit(n, 2)), ...CREW.map((_, n) => () => up(n, 2)), ...[0, 1, 2, 3].map((n) => () => fit(n, 3)), ...CREW.map((_, n) => () => up(n, 3))]) { const w = f(); if (w) return w; } return null;
}

// ───────────── chests ─────────────
export const CHESTS = 5, VALUE = [90, 180, 340, 620, 1300], chestTier = (k: string) => (/^chest[0-4]$/.test(k) ? +k[5] : -1);
/** What comes out. gold: for everybody in the crew. gems: 0..2, lying there to be carried home. find: a piece of clothing or paint, if there is one left to find. */
export interface Spill { gold: number; jackpot: boolean; gems: number[]; balls: number; planks: number; food: number; find: boolean; trap: '' | 'gas' | 'ghosts'; }
export function spill(r: Rng, tier: number, ashore: boolean): Spill {
  const V = VALUE[tier], jackpot = r.chance(0.06), trap = tier < 4 && r.chance(0.13) ? (ashore && r.chance(0.6) ? 'ghosts' : 'gas') : '', gems: number[] = []; let n = r.chance([0.3, 0.5, 0.75, 1, 1][tier]) ? 1 : 0; if (tier > 2) n += r.int(0, tier - 2); for (let i = 0; i < n; i++) gems.push(r.chance(0.08 * tier) ? 2 : r.chance(0.12 + 0.14 * tier) ? 1 : 0);
  return { gold: Math.round((V * r.range(0.65, 1.25) * (jackpot ? 4 : 1) * (trap ? 1.5 : 1)) / 5) * 5, jackpot, gems, balls: r.chance(0.6) ? r.int(3, 6 + tier * 2) : 0, planks: r.chance(0.4) ? r.int(1, 2 + tier) : 0, food: r.chance(0.35) ? r.int(1, 3) : 0, find: r.chance([0.06, 0.1, 0.17, 0.3, 0.55][tier]), trap };
}
