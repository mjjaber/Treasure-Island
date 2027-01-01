import * as THREE from 'three';
import { joints, Joints } from '../rig';
import { PLAIN, Recipe } from '../people/assemble';
import type { Dye, Feel, Tint } from '../people/skin';
import { NMB } from './bones';

/** One of the four (same order as FOLK in world/folk.ts). */
export interface Who {
  key: string; /** height against the modelling size */ size: number; /** how deep the chest and how strong the arms are, 1 = as modelled */ arm: number; girth: number;
  /** of the sculpted face (tools/sculpt/parts/mer/people.ts): scale of the head, middle of the eye (x, y, forward) in its own cm, angle of a blink, height of the brows, of the mouth, how wide the sculpted mouth stands open */
  k: number; eye: [number, number, number]; blink: number; brow: number; mouth: number; shut: number;
  prop: 'spear' | 'harp' | 'jelly' | ''; parts: string[]; dyes: Partial<Record<Tint, Dye>>; mood: number; /** 0..1 */ shy: number; /** how quickly they move and breathe */ tempo: number;
}
const lin = (h: number) => new THREE.Color(((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255).convertSRGBToLinear();
const dye = (h: number, feel: Feel, k = 1, glow = 0): Dye => ({ c: lin(h).multiplyScalar(k), feel, glow });
const body = (n: string, more: string[] = [], fore = ['mer.armfins']) => [`mer.head.${n}`, `mer.eye.${n}`, `mer.teeth.${n}`, 'mer.arm', 'mer.tail', `mer.hair.${n}`, `mer.wear.${n}`, ...more, /* last, because one sees through them */ ...fore, 'mer.fins'];
/** Colours everybody has. */
const all: Partial<Record<Tint, Dye>> = { white: dye(0xe6ece6, 'shell', 0.8), dark: dye(0x140c12, 'dull', 0.5), metal: dye(0xd09a48, 'metal', 0.9), gold: dye(0xe0a850, 'metal', 0.85), pearl: dye(0xf2ece6, 'nacre', 0.85), coral: dye(0xd8503c, 'shell', 0.85), cord: dye(0xc9ad7c, 'cloth', 0.7), leather: dye(0x6a4630, 'leather', 0.75), net: dye(0x8a7650, 'cloth', 0.6), shell: dye(0xe8bda0, 'shell', 0.8), glow: dye(0x9ff2dc, 'shell', 0.9, 0.55) };

export const WHO: Who[] = [
  { key: 'ondri', size: 0.88, arm: 0.86, girth: 0.93, k: 1.06, eye: [3.35, 0, 6.85], blink: 0.74, brow: 2.15, mouth: -6.0, shut: 0.088, prop: '', parts: body('ondri'), mood: 0.45, shy: 0.1, tempo: 1.25, dyes: { ...all,
    skin: dye(0xa9714e, 'skin', 0.8), blush: dye(0xa84a38, 'skin', 0.75), hair: dye(0x3a2230, 'hair', 0.62), hair2: dye(0xc2624a, 'hair', 0.62), iris: dye(0xd09a3a, 'shell', 0.78), scale: dye(0x1fa396, 'scale', 0.9), belly: dye(0xc4dcae, 'sheen', 0.62), dapple: dye(0x11576a, 'scale', 0.85), fin: dye(0x35b7a8, 'fin', 0.85), rim: dye(0xff7a52, 'fin', 0.95), kelp: dye(0x6d7a2c, 'leather', 0.66), kelp2: dye(0xa8923a, 'leather', 0.72), sash: dye(0xb8402e, 'cloth', 0.72) } },
  { key: 'kessrin', size: 1.03, arm: 1.02, girth: 1.0, k: 1.08, eye: [3.4, 0, 6.85], blink: 0.6, brow: 2.1, mouth: -6.55, shut: 0.084, prop: 'spear', parts: body('kessrin', ['mer.cape.kessrin', 'mer.spear']), mood: -0.05, shy: 0, tempo: 0.95, dyes: { ...all,
    skin: dye(0x7a4c39, 'skin', 0.86), blush: dye(0x8a3a34, 'skin', 0.8), hair: dye(0x1d1524, 'hair', 0.7), hair2: dye(0x4a2a5c, 'hair', 0.6), iris: dye(0x9ad0e8, 'shell', 0.9), scale: dye(0x5a3fa6, 'scale', 0.85), belly: dye(0xc79cca, 'sheen', 0.6), dapple: dye(0x1b1c58, 'scale', 0.85), fin: dye(0x6a4cc0, 'fin', 0.8), rim: dye(0xf2b04a, 'fin', 0.95), nacre: dye(0xd6cfe6, 'nacre', 0.62), leather: dye(0x2f3e5c, 'leather', 0.75), silk: dye(0x8f7fd0, 'silk', 0.6), net: dye(0xd6b57a, 'cloth', 0.6) } },
  { key: 'sellin', size: 1.0, arm: 0.92, girth: 0.97, k: 1.12, eye: [3.35, -0.05, 6.85], blink: 0.54, brow: 2.35, mouth: -6.9, shut: 0.08, prop: 'harp', parts: body('sellin', ['mer.harp'], []), mood: 0.3, shy: 0, tempo: 0.8, dyes: { ...all,
    skin: dye(0xc7a791, 'skin', 0.76), blush: dye(0xb0625a, 'skin', 0.7), hair: dye(0x98a3b0, 'hair', 0.72), hair2: dye(0xd6dee4, 'hair', 0.76), iris: dye(0x6fb0b4, 'shell', 0.95), scale: dye(0x47749a, 'scale', 0.85), belly: dye(0xa9c6d8, 'sheen', 0.62), dapple: dye(0x24405f, 'scale', 0.85), fin: dye(0x6f9fc4, 'fin', 0.8), rim: dye(0xd6ecf2, 'fin', 0.85), silk: dye(0x3f7f86, 'silk', 0.62), trim: dye(0xd8c49a, 'silk', 0.66), coral: dye(0xc98a86, 'shell', 0.8) } },
  { key: 'pim', size: 0.97, arm: 1.07, girth: 1.14, k: 1.12, eye: [3.5, 0, 6.95], blink: 0.71, brow: 2.4, mouth: -6.4, shut: 0.088, prop: 'jelly', parts: body('pim', ['mer.jelly']), mood: 0.2, shy: 0.9, tempo: 0.9, dyes: { ...all,
    skin: dye(0x77492f, 'skin', 0.86), blush: dye(0x94402e, 'skin', 0.8), hair: dye(0x2a1a14, 'hair', 0.7), hair2: dye(0x7c4a2a, 'hair', 0.6), iris: dye(0x7fb45a, 'shell', 0.85), scale: dye(0xee7026, 'scale', 0.95), belly: dye(0xf2b478, 'sheen', 0.72), dapple: dye(0xa02c34, 'scale', 0.85), fin: dye(0xf08a5a, 'fin', 0.85), rim: dye(0x5fd6c0, 'fin', 0.9), knit: dye(0xd8c8a4, 'cloth', 0.72), knit2: dye(0x3a7a7c, 'cloth', 0.7), leather2: dye(0x5b4636, 'leather', 0.72), coral: dye(0xff8f7a, 'shell', 0.85) } },
];
export const recipeOf = (w: Who): Recipe => ({ sets: ['mer'], parts: w.parts, dyes: w.dyes, shape: PLAIN, mood: w.mood });
/** Joints in metres. The same back and arms as sailors, the head by the face. */
export function merJoints(w: Who): Joints { const K = w.k / 100, Y = 1.655; return joints({ hips: [0, 0.9, 0], waist: [0, 1.03, 0.008], chest: [0, 1.223, 0.012], head: [0, 1.493, 0.012], sho: [0.195, 1.408, 0.012], elb: [0.195, 1.128, 0.012], wri: [0.195, 0.878, 0.012], knu: [0.195, 0.786, 0.012], beard: [0, Y - 9 * K, -6.5 * K], jaw: [0, Y - 1.6 * K, -0.7 * K], brow: [0, Y + w.brow * K, -8 * K], eye: [w.eye[0] * K, Y + w.eye[1] * K, -w.eye[2] * K], blink: w.blink, shut: w.shut }); }
/** Bones of everybody. */
export const BONES = NMB;
