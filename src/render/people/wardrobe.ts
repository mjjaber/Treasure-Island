import * as THREE from 'three';
import { COATS, Look } from '../sailor';
import { joints, Joints } from '../rig';
import type { V3 } from '../sculpt';
import { GROW, PLAIN, Recipe, RISE, Shape, WIDER } from './assemble';
import { buildOf, coloursOf, fitOf, setsFor, wornBy } from './outfits';
import type { Dye, Feel, Ink, Tint } from './skin';
import { FACE_LIST, HeadChoice, headOf } from './looks';

/**
 * From the choices of a player (Look) to baked parts, colours and the shape of body and face. The people on land have
 * their own list, folk.ts, and the drifters theirs, drifter.ts; all three end in a Recipe.
 */
const mod = (v: number, m: number) => ((v % m) + m) % m;
/** sRGB hex to the linear colours of the shaders. */
export const lin = (h: number) => new THREE.Color(((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255).convertSRGBToLinear();
export const dye = (h: number, feel: Feel, k = 1, glow = 0): Dye => ({ c: lin(h).multiplyScalar(k), feel, glow });
/** Dyes of their time: salt and sun take the edge off every colour. */
export const faded = (h: number, feel: Feel, k = 0.66, grey = 0.24): Dye => { const c = lin(h), l = c.r * 0.3 + c.g * 0.55 + c.b * 0.15; return { c: new THREE.Color(l * 1.05, l, l * 0.9).lerp(c, 1 - grey).multiplyScalar(k), feel }; };
/** Every skin with its own undertone: the skin itself, the blood that shows through it, and its freckles and spots. In the order of SKINS. */
export const TONES: [number, number, number][] = [[0xddb9a2, 0xc26c5e, 0xa47254], [0xbc9276, 0x9e5244, 0x7c523c], [0xa0745a, 0x844334, 0x5a3a28], [0x7c5844, 0x66322a, 0x3e281e], [0x60463a, 0x522d28, 0x2f1e18], [0xd5a692, 0xbc5b52, 0x98624e]];
/** Skin of one of the six tones, and ink under it. */
export function skinDyes(tone: number, tattooed = false): Recipe['dyes'] { const [a, b, c] = TONES[mod(tone, TONES.length)], skin = lin(a); return { skin: { c: skin, feel: 'skin' }, blush: dye(b, 'skin'), mole: dye(c, 'skin'), ink: { c: tattooed ? new THREE.Color(0.012, 0.022, 0.03).lerp(skin, 0.13) : skin, feel: 'skin' } }; }
const IRIS = [0x5a7884, 0x7c5230, 0x5a6e4e, 0x56381f, 0x66767e, 0x86663a], DARK_IRIS = [0x5a3a20, 0x6e4828, 0x46301e, 0x52381f, 0x6b5430, 0x4e3420];

/** How much larger than life heads are. */
export const HEAD_UP = 0.14;
/** Joints of everybody made from the baked parts (metres). */
export function personJoints(shape: number | Partial<Shape> = 0): Joints {
  const s: Partial<Shape> = typeof shape === 'number' ? { fat: shape } : shape, t = s.tall ?? 0, h = 1 + (s.head ?? 0), sx = 0.195 + WIDER(s), up = (p: V3, arm = false): V3 => [p[0], p[1] + RISE(t, p[1], arm), p[2]], big = (p: V3): V3 => up([p[0] * h, GROW.y + (p[1] - GROW.y) * h, GROW.z + (p[2] - GROW.z) * h]);
  return joints({ hips: up([0, 0.9, 0]), waist: up([0, 1.03, 0.008]), chest: up([0, 1.223, 0.012]), head: up([0, 1.493, 0.012]), sho: up([sx, 1.408, 0.012], true), elb: up([sx, 1.128, 0.012], true), wri: up([sx, 0.878, 0.012], true), knu: up([sx, 0.786, 0.012], true), thi: up([0.092, 0.86, 0]), kne: up([0.092, 0.475, 0]), ank: up([0.092, 0.105, 0.01]), tail: up([0.08, 0.99, 0.1]), plume: big([0, 1.68, 0.15]), beard: up([0, 1.44, -0.1]), swing: up([0.14, 0.98, -0.06]), jaw: big([0, 1.638, -0.008]), brow: big([0, 1.69, -0.1]), eye: big([0.03786, 1.655, -0.0808]), blink: 0.62, shut: 0.084 });
}

/** Colours of skin and clothes. */
export function bodyDyes(l: Look): Recipe['dyes'] {
  const o = coloursOf(l), f = fitOf(l), D: Recipe['dyes'] = skinDyes(l[0], f.ink), d = (k: Tint, v: Dye) => { D[k] = v; }, coat: Feel = f.waxed ? 'waxed' : 'cloth';
  d('white', dye(0xe6dccd, 'shell')); d('dark', dye(0x1c1210, 'dull'));
  d('shirt', faded(o.shirt, 'cloth', 0.58)); d('main', faded(o.main, coat)); d('lining', faded(o.lining, 'cloth', 0.6, 0.35)); d('trim', faded(o.trim, 'cloth', 0.75)); d('vest', faded(o.under || o.main, 'cloth')); d('vest2', faded(o.under ? o.main : o.lining, 'cloth', 0.6, 0.35));
  d('metal', dye(f.metal ?? 0xd9a24a, 'metal')); d('leather', dye(0x7a4c2e, 'leather')); d('leather2', dye(0x4a2e1e, 'leather')); d('pants', faded(o.pants, 'cloth', 0.9)); d('boots', dye(o.boots, 'leather')); d('stocking', faded(f.stocking ?? 0xe6dcc4, 'cloth', 0.66)); d('sash', faded(o.scarf || o.sash || 0x2f7f86, 'cloth')); d('thread', dye(0xe0cfa8, 'cloth')); d('rope', dye(0xa08a5e, 'cloth'));
  const stripe = o.stripe === 'navy' ? 0x3a4c78 : o.stripe === 'red' ? 0xa8483a : 0; d('extra1', stripe ? faded(stripe, 'cloth', 0.7) : D.shirt!); d('extra2', faded(f.patch ?? (o.main === COATS[1] ? 0x2f7f86 : 0xc8402f), 'cloth')); return D;
}

/** In the order of STYLES in looks.ts. */
const HAIR_PARTS = ['hair.wind', 'hair.tail', 'hair.waves', 'hair.crop', 'hair.dreads', 'hair.plait', 'hair.curls', 'hair.undercut', 'hair.bun'];
/** Hair that is combed back comes in two pieces: the cap of strands on the head, and what hangs from the tie. */
export const hairParts = (hair: string) => (hair === 'hair.tail' || hair === 'hair.plait' || hair === 'hair.dreads' ? ['comb.low', hair] : hair === 'hair.bun' ? ['comb.high', hair] : [hair]);
/** A beard that ends in braids is two parts: the beard, and the braids that hang from it. */
export const beardParts = (beard: string) => (beard === 'beard.long' ? ['beard.full', beard] : beard === 'beard.braided' ? ['beard.knot', beard] : [beard]);
const BEARD_PARTS = ['', 'beard.short', 'beard.moustache', 'beard.long', 'beard.braided', 'beard.goatee', 'beard.whiskers'];
/** Where the skin is dark with the roots of each beard, see Recipe.shadow. */
const SHADOW = [0, 1, 4, 1, 1, 2, 3];
export const shadowOf = (beard = '') => SHADOW[BEARD_PARTS.indexOf(beard)] ?? 0;
/** In the order of HATS: the crab sits on a crown, the captain has a feather. */
const HAT_PARTS: string[][] = [[], ['hat.scarf'], ['hat.wool'], ['hat.straw'], ['hat.captain', 'hat.feather'], ['hat.lantern'], ['hat.crab']];
const RING_PARTS = [[], ['ring.r'], ['ring.r', 'ring.l'], ['ring.r', 'ring.pearl']];
/** Where scars and tattoos lie, in the order of SCARS and TATTOOS. Metres from between the eyes, +x = their right. */
const on = (part: string, at: number[], right: number[], up: number[], scar = false, deep = 0.03): Ink => ({ part, at, right, up, deep, scar });
export const SCAR_INK = [on('ink.brow', [0.04, 0.012, -0.093], [-0.0165, 0, -0.005], [0, 0.0385, 0], true), on('ink.cheek', [-0.054, -0.047, -0.08], [-0.028, 0, 0.022], [0, 0.0253, 0], true), on('ink.chin', [0.012, -0.112, -0.11], [-0.0165, 0, -0.002], [0, 0.0198, 0], true), on('ink.nose', [0, -0.017, -0.12], [-0.0275, 0, 0], [0, 0.0132, 0], true)];
const TATTOO_INK = [on('ink.anchor', [0.062, -0.1, 0.012], [-0.003, 0, -0.019], [0.003, 0.0235, 0]), on('ink.swallow', [-0.06, -0.099, 0.008], [-0.004, 0, 0.0255], [-0.003, 0.02, 0]), on('ink.star', [0.062, -0.045, -0.055], [-0.0135, 0, -0.0135], [0, 0.019, 0]), on('ink.waves', [-0.066, -0.047, -0.045], [-0.022, 0, 0.032], [0, 0.0108, 0]), on('ink.drops', [-0.046, -0.026, -0.088], [-0.0115, 0, 0.005], [0, 0.0125, 0])];
/** Everything on the shoulders upwards for one choice of head: parts, pictures on the skin, and how the face rests. For sailors, traders and anybody else. */
export function headParts(h: HeadChoice, hat = 0): { parts: string[]; ink: Ink[]; mood: number; skew: number; lid: number; shadow: number } {
  const F = FACE_LIST[h.face], parts = [F.part, 'eye.b', 'teeth.b', 'bust', ...hairParts(HAIR_PARTS[h.hair]), ...(h.beard ? beardParts(BEARD_PARTS[h.beard]) : []), ...HAT_PARTS[hat], ...(h.patch ? h.patch === 1 ? ['patch.r', 'cord.r'] : ['patch.l', 'cord.l'] : []), ...RING_PARTS[h.rings]], ink = [...(h.scar ? [SCAR_INK[h.scar - 1]] : []), ...(h.tattoo ? [TATTOO_INK[h.tattoo - 1]] : [])];
  return { parts, ink, mood: F.mood, skew: F.skew, lid: F.lid, shadow: SHADOW[h.beard] };
}
/** Felt, wool, straw, brass, and what is red on a crab: the two colours of each hat. */
const HAT_DYES: ([number, Feel, number, Feel] | null)[] = [null, null, [0x46566a, 'cloth', 0xb4553a, 'cloth'], [0xc4a872, 'straw', 0x8f4034, 'cloth'], [0x2e3340, 'cloth', 0xb03a2c, 'cloth'], [0x8fa79a, 'dull', 0x5a8a80, 'dull'], [0xc2452b, 'shell', 0xc2452b, 'shell']];
/** The hair colours of the mirror menu, as they look in the sun: the grey is warmer, or brows turn blue. */
const HAIR_DYES = [0x3a2a24, 0x74482c, 0xb87a42, 0xdcc8a0, 0x969089, 0xa03e2a];
/** Colours of skin, hair and eyes for a Look. */
export function headDyes(l: Look): Recipe['dyes'] { const h = headOf(l), H = HAT_DYES[mod(l[3], 7)]; return { ...(H ? { hat: faded(H[0], H[1], 0.7), hat2: faded(H[2], H[3], 0.7) } : {}), glow: dye(0xffc470, 'shell', 1, 1.6), hair: faded(HAIR_DYES[mod(l[2], 6)], 'hair', 0.62, 0.22), white: dye(0xcfc4b6, 'shell'), iris: dye((mod(l[0], 6) > 1 && mod(l[0], 6) < 5 ? DARK_IRIS : IRIS)[FACE_LIST[h.face].iris ?? mod(l[0] + l[2] * 2 + l[5] + h.face, 6)], 'dull'), dark: dye(0x1c1210, 'dull') }; }

/** Everybody has a recipe: what a player chose, from head to foot. */
export function recipe(l: Look): Recipe {
  const worn = wornBy(l), H = headParts(headOf(l), mod(l[3], 7));
  return { sets: ['heads', ...setsFor(worn)], parts: [...H.parts, ...worn], dyes: { ...bodyDyes(l), ...headDyes(l) }, shape: { ...PLAIN, head: HEAD_UP, skew: H.skew, ...buildOf(l) }, mood: H.mood, lid: H.lid, shadow: H.shadow, ink: H.ink };
}
