import type { Look } from '../sailor';
/**
 * The choices for head and face. A Look is a list of numbers: [skin, outfit, hair colour, hat, beard, build] in every
 * save so far, then the entries below. Old saves are simply shorter: what is missing is worked out from the first six,
 * always in the same way, so nobody wakes up as somebody else.
 */
export const AT = { face: 6, hair: 7, patch: 8, rings: 9, scar: 10, tattoo: 11 } as const;
/** Faces, in the order of the menu; `part` as in tools/sculpt/parts/faces.ts. `mood`: the mouth at rest, -1 grim .. 1 beaming. */
export const FACE_LIST: { name: string; part: string; mood: number; skew: number; /** how heavy the upper lids hang at rest, 0..1 */ lid: number; iris?: number }[] = [
  { name: 'Mate', part: 'head.b', mood: 0.28, skew: 0.7, lid: 0.16 }, { name: 'Lad', part: 'head.c', mood: 0.3, skew: -0.4, lid: 0.15 }, { name: 'Bruiser', part: 'head.d', mood: 0.02, skew: -1.3, lid: 0.14 }, { name: 'Captain', part: 'head.e', mood: 0.05, skew: 0.6, lid: 0.16 }, { name: 'Cook', part: 'head.f', mood: 0.5, skew: 0.5, lid: 0.1 },
  { name: 'Sea dog', part: 'head.g', mood: 0.15, skew: 1, lid: 0.17 }, { name: 'Bosun', part: 'head.h', mood: 0.35, skew: -0.5, lid: 0.18 }, { name: 'Navigator', part: 'head.i', mood: 0.25, skew: 0.4, lid: 0.17 }, { name: 'Gunner', part: 'head.j', mood: 0.18, skew: -0.6, lid: 0.13 }, { name: 'Grandmother', part: 'head.k', mood: 0.42, skew: 0.7, lid: 0.12 }];
export const STYLES = ['Windblown', 'Ribboned tail', 'Long waves', 'Cropped', 'Dreadlocks', 'Long plait', 'Curls', 'Undercut', 'Bun'];
export const BEARDS = ['None', 'Short', 'Moustache', 'Long', 'Braided', 'Goatee', 'Whiskers'];
export const PATCHES = ['None', 'Right eye', 'Left eye'], RINGS = ['None', 'One ring', 'Two rings', 'Ring and pearl'];
export const SCARS = ['None', 'Brow', 'Cheek', 'Chin', 'Nose'], TATTOOS = ['None', 'Anchor', 'Swallow', 'Compass star', 'Waves', 'Three drops'];
const mod = (v: number, m: number) => ((Math.round(v) % m) + m) % m, or = (v: number | undefined, d: number, n: number) => (typeof v === 'number' && Number.isFinite(v) ? mod(v, n) : d);
export interface HeadChoice { face: number; hair: number; beard: number; patch: number; rings: number; scar: number; tattoo: number; }
/** What a Look means for the head. Old hair colours came with a style of their own (the third line). */
export function headOf(l: Look): HeadChoice {
  const n = (i: number) => or(l[i], 0, 1e6);
  return { face: or(l[AT.face], mod(n(0) * 7 + n(1) * 3 + n(2) * 5 + n(5), FACE_LIST.length), FACE_LIST.length), beard: or(l[4], 0, BEARDS.length),
    hair: or(l[AT.hair], [0, 1, 2, 1, 0, 2][mod(n(2), 6)], STYLES.length), patch: or(l[AT.patch], 0, PATCHES.length), rings: or(l[AT.rings], 0, RINGS.length), scar: or(l[AT.scar], 0, SCARS.length), tattoo: or(l[AT.tattoo], 0, TATTOOS.length) };
}
/** Writes down everything a shorter list leaves open (an old save), so that later changes of skin or hair colour do not change the face too. */
export function complete(l: Look): Look { const h = headOf(l), q = [...l] as Look; for (const k of Object.keys(AT) as (keyof typeof AT)[]) q[AT[k]] = h[k]; return q; }
/** Somebody new. Trinkets are rare, so that they stay special. */
export function anybody(): Look {
  const r = (n: number) => Math.floor(Math.random() * n), face = r(FACE_LIST.length), rare = (p: number, n: number) => (Math.random() < p ? 1 + r(n - 1) : 0), rough = face < 6 && face !== 1;
  return [r(6), r(8), r(6), 1, rough ? rare(0.7, BEARDS.length) : 0, 0, face, r(STYLES.length), rare(0.06, PATCHES.length), rare(0.35, RINGS.length), rare(0.25, SCARS.length), rare(0.25, TATTOOS.length)];
}
/** Changes one of the choices. Everything before it is written down too, so that lists never have holes. */
export function choose(l: Look, k: keyof typeof AT, v: number) { const h = headOf(l); for (const n of Object.keys(AT) as (keyof typeof AT)[]) if (AT[n] <= AT[k] || l[AT[n]] === undefined) l[AT[n]] = h[n]; l[AT[k]] = v; }
