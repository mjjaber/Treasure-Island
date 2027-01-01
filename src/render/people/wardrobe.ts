import * as THREE from 'three';
import { COATS, HAIRS, Look, OUTFITS, Role, SKINS } from '../sailor';
import { joints, Joints } from '../rig';
import { PLAIN, Recipe, Shape, WIDER } from './assemble';
import type { Dye, Feel, Tint } from './skin';
import { sat } from '../../core/math';

/**
 * From the choices of a player (Look) or the trade of a trader to baked parts, colours and the shape of body and face.
 * Returns null for anything that has no baked parts yet; character.ts then draws the older model, so every option always works.
 */
const mod = (v: number, m: number) => ((v % m) + m) % m;
/** sRGB hex to the linear colours of the shaders. */
export const lin = (h: number) => new THREE.Color(((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255).convertSRGBToLinear();
export const dye = (h: number, feel: Feel, k = 1, glow = 0): Dye => ({ c: lin(h).multiplyScalar(k), feel, glow });
/** Dyes of their time: salt and sun take the edge off every colour. */
export const faded = (h: number, feel: Feel, k = 0.66, grey = 0.24): Dye => { const c = lin(h), l = c.r * 0.3 + c.g * 0.55 + c.b * 0.15; return { c: new THREE.Color(l * 1.05, l, l * 0.9).lerp(c, 1 - grey).multiplyScalar(k), feel }; };
/** Blood under the skin: redder and darker, in step with the skin itself. */
export const blush = (c: THREE.Color) => { const l = (c.r + c.g + c.b) / 3; return new THREE.Color(c.r * 0.84 + 0.035, c.g * 0.4, c.b * 0.34 + l * 0.02); };
const IRIS = [0x5f8ea0, 0x8a5a30, 0x5d7a52, 0x5a3a22, 0x6a7f8c, 0x9a7238];
/** Faces: small changes to the sculpted head that make strangers of brothers. */
const FACES: Partial<Shape>[] = [{}, { jaw: 0.7, nose: 0.7, brow: 0.6, chin: 0.5 }, { jaw: -0.8, nose: -0.6, hook: 0.5, cheek: 0.4, chin: -0.2 }, { nose: 0.4, hook: 1, cheek: 0.7, chin: 0.6 }, { jaw: 0.4, nose: -0.8, cheek: 0.9, chin: -0.5, brow: 0.3 }, { jaw: -0.3, nose: 1, brow: 0.9, chin: 0.9 }];

/** Joints of everybody made from the baked parts (metres). Taller shoulders and a smaller head than the older bodies. */
export function personJoints(fat = 0): Joints { const sx = 0.195 + WIDER(fat); return joints({ hips: [0, 0.9, 0], waist: [0, 1.03, 0.008], chest: [0, 1.223, 0.012], head: [0, 1.493, 0.012], sho: [sx, 1.408, 0.012], elb: [sx, 1.128, 0.012], wri: [sx, 0.878, 0.012], knu: [sx, 0.786, 0.012], tail: [0.08, 0.99, 0.1], plume: [0, 1.68, 0.15], beard: [0, 1.44, -0.1], swing: [0.14, 0.98, -0.06], jaw: [0, 1.638, -0.008], brow: [0, 1.69, -0.1], eye: [0.03786, 1.655, -0.0808], blink: 0.62, shut: 0.084 }); }

export function recipe(l: Look, role: Role = ''): Recipe | null {
  const skin = SKINS[mod(l[0], 6)], hair = HAIRS[mod(l[2], 6)], o = OUTFITS[mod(l[1], 8)], hat = mod(l[3], 7), beard = mod(l[4], 4), fat = [0, 1, -0.6][mod(l[5], 3)], face = mod(l[0] * 5 + l[2] * 3 + l[5], FACES.length);
  // what has been sculpted so far; take conditions away here as parts are added
  if (role || o.cut !== 'vest' || hat > 1 || beard) return null;
  const dyes: Recipe['dyes'] = {}, d = (k: Tint, v: Dye) => { dyes[k] = v; }; const tan = lin(skin), lum = tan.g; tan.multiply(new THREE.Color(1 - 0.24 * lum, 1 - 0.42 * lum, 1 - 0.56 * lum)); tan.multiplyScalar(1 + 0.45 * sat(1 - lum / 0.16)); /* the darkest skins a little lighter, or their faces are lost against a bright sky */ d('skin', { c: tan, feel: 'skin' }); d('blush', { c: blush(tan), feel: 'skin' }); /* pale skin has seen the sun */ d('hair', faded(hair, 'hair', 0.62, 0.3)); d('white', dye(0xe6dccd, 'shell')); d('iris', dye(IRIS[mod(l[0] + l[2] * 2 + l[5], 6)], 'dull')); d('dark', dye(0x1c1210, 'dull')); d('shirt', faded(o.shirt, 'cloth', 0.58)); d('main', faded(o.main, 'cloth')); d('lining', faded(o.lining, 'cloth', 0.6, 0.35)); d('trim', faded(o.trim, 'cloth', 0.75)); d('metal', dye(0xd9a24a, 'metal')); d('leather', dye(0x7a4c2e, 'leather')); d('leather2', dye(0x4a2e1e, 'leather')); d('pants', faded(o.pants, 'cloth', 0.9)); d('boots', dye(o.boots, 'leather')); d('sash', faded(o.sash || o.main, 'cloth')); d('thread', dye(0xe0cfa8, 'cloth'));
  const stripe = o.stripe === 'navy' ? 0x3a4c78 : o.stripe === 'red' ? 0xa8483a : 0; d('extra1', stripe ? faded(stripe, 'cloth', 0.7) : dyes.shirt!); d('extra2', faded(o.main === COATS[1] ? 0x2f7f86 : 0xc8402f, 'cloth')); if (o.scarf) d('sash', faded(o.scarf, 'cloth'));
  return { parts: ['head.a', 'eye.a', 'teeth.a', 'hair.short', 'hand.a', 'shirt', 'sleeve.roll', 'waistcoat', 'trousers', 'boot', o.sash ? 'sash' : 'belt', ...(o.scarf ? ['kerchief'] : []), ...(hat === 1 ? ['headscarf'] : [])], dyes, shape: { ...PLAIN, ...FACES[face], fat }, mood: 0.25 };
}
