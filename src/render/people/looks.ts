import type { Look } from '../sailor';
/**
 * The choices for head and face. A Look is a list of numbers: [skin, outfit, hair colour, hat, beard, build] in every
 * save so far, then the entries below. Old saves are simply shorter: what is missing is worked out from the first six,
 * always in the same way, so nobody wakes up as somebody else.
 */
export const AT = { face: 6, hair: 7, patch: 8, rings: 9, scar: 10, tattoo: 11 } as const;
/** Faces, in the order of the menu; `part` as in tools/sculpt/parts/faces.ts. `mood`: the face at rest, -1 grim .. 1 beaming. */
export const FACE_LIST: { name: string; part: string; mood: number; skew: number; iris?: number }[] = [
  { name: 'Mate', part: 'head.b', mood: 0.28, skew: 0.7 }, { name: 'Lad', part: 'head.c', mood: 0.3, skew: -0.4 }, { name: 'Bruiser', part: 'head.d', mood: 0.02, skew: -1.3 }, { name: 'Captain', part: 'head.e', mood: 0.05, skew: 0.6 }, { name: 'Cook', part: 'head.f', mood: 0.5, skew: 0.5 },
  { name: 'Sea dog', part: 'head.g', mood: 0.15, skew: 1 }, { name: 'Bosun', part: 'head.h', mood: 0.35, skew: -0.5 }, { name: 'Navigator', part: 'head.i', mood: 0.25, skew: 0.4 }, { name: 'Gunner', part: 'head.j', mood: 0.18, skew: -0.6 }, { name: 'Grandmother', part: 'head.k', mood: 0.42, skew: 0.7 }];
export const STYLES = ['Windblown', 'Ribboned tail', 'Long waves', 'Cropped', 'Dreadlocks', 'Long plait', 'Curls', 'Undercut', 'Bun'];
export const BEARDS = ['None', 'Short', 'Moustache', 'Long', 'Braided', 'Goatee', 'Whiskers'];
export const PATCHES = ['None', 'Right eye', 'Left eye'], RINGS = ['None', 'One ring', 'Two rings', 'Ring and pearl'];
export const SCARS = ['None', 'Brow', 'Cheek', 'Chin', 'Nose'], TATTOOS = ['None', 'Anchor', 'Swallow', 'Compass star', 'Waves', 'Three drops'];
const mod = (v: number, m: number) => ((Math.round(v) % m) + m) % m, or = (v: number | undefined, d: number, n: number) => (typeof v === 'number' && Number.isFinite(v) ? mod(v, n) : d);
export interface HeadChoice { face: number; hair: number; beard: number; patch: number; rings: number; scar: number; tattoo: number; }
/** What a Look means for the head. Old hair colours came with a style of their own (the third line). */
export function headOf(l: Look): HeadChoice {
  return { face: or(l[AT.face], mod(l[0] * 7 + l[1] * 3 + l[2] * 5 + l[5], FACE_LIST.length), FACE_LIST.length), beard: mod(l[4] || 0, BEARDS.length),
    hair: or(l[AT.hair], [0, 1, 2, 1, 0, 2][mod(l[2], 6)], STYLES.length), patch: or(l[AT.patch], 0, PATCHES.length), rings: or(l[AT.rings], 0, RINGS.length), scar: or(l[AT.scar], 0, SCARS.length), tattoo: or(l[AT.tattoo], 0, TATTOOS.length) };
}
/** Changes one of the choices. Everything before it is written down too, so that lists never have holes. */
export function choose(l: Look, k: keyof typeof AT, v: number) { const h = headOf(l); for (const n of Object.keys(AT) as (keyof typeof AT)[]) if (AT[n] <= AT[k] || l[AT[n]] === undefined) l[AT[n]] = h[n]; l[AT[k]] = v; }
