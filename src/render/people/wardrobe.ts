import * as THREE from 'three';
import { COATS, HAIRS, Look, Role, SKINS } from '../sailor';
import { joints, Joints } from '../rig';
import type { V3 } from '../sculpt';
import { PLAIN, Recipe, RISE, Shape, WIDER } from './assemble';
import { buildOf, coloursOf, fitOf, setsFor, wornBy } from './outfits';
import type { Dye, Feel, Tint } from './skin';
import { sat } from '../../core/math';

/**
 * From the choices of a player (Look) or the trade of a trader to baked parts, colours and the shape of body and face.
 * Returns null for anything that has no baked parts yet; character.ts then draws the older model, so every option always works.
 */
const mod = (v: number, m: number) => ((v % m) + m) % m;
/** sRGB hex to the linear colours of the shaders. */
const lin = (h: number) => new THREE.Color(((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255).convertSRGBToLinear();
const dye = (h: number, feel: Feel, k = 1, glow = 0): Dye => ({ c: lin(h).multiplyScalar(k), feel, glow });
/** Dyes of their time: salt and sun take the edge off every colour. */
const faded = (h: number, feel: Feel, k = 0.66, grey = 0.24): Dye => { const c = lin(h), l = c.r * 0.3 + c.g * 0.55 + c.b * 0.15; return { c: new THREE.Color(l * 1.05, l, l * 0.9).lerp(c, 1 - grey).multiplyScalar(k), feel }; };
/** Blood under the skin: redder and darker, in step with the skin itself. */
const blush = (c: THREE.Color) => { const l = (c.r + c.g + c.b) / 3; return new THREE.Color(c.r * 0.84 + 0.035, c.g * 0.4, c.b * 0.34 + l * 0.02); };
const IRIS = [0x5f8ea0, 0x8a5a30, 0x5d7a52, 0x5a3a22, 0x6a7f8c, 0x9a7238];
/** Faces: small changes to the sculpted head that make strangers of brothers. */
const FACES: Partial<Shape>[] = [{}, { jaw: 0.7, nose: 0.7, brow: 0.6, chin: 0.5 }, { jaw: -0.8, nose: -0.6, hook: 0.5, cheek: 0.4, chin: -0.2 }, { nose: 0.4, hook: 1, cheek: 0.7, chin: 0.6 }, { jaw: 0.4, nose: -0.8, cheek: 0.9, chin: -0.5, brow: 0.3 }, { jaw: -0.3, nose: 1, brow: 0.9, chin: 0.9 }];

/** Joints of everybody made from the baked parts (metres). Taller shoulders and a smaller head than the older bodies. */
export function personJoints(shape: number | Partial<Shape> = 0): Joints {
  const s: Partial<Shape> = typeof shape === 'number' ? { fat: shape } : shape, t = s.tall ?? 0, sx = 0.195 + WIDER(s), up = (p: V3, arm = false): V3 => [p[0], p[1] + RISE(t, p[1], arm), p[2]];
  return joints({ hips: up([0, 0.9, 0]), waist: up([0, 1.03, 0.008]), chest: up([0, 1.223, 0.012]), head: up([0, 1.493, 0.012]), sho: up([sx, 1.408, 0.012], true), elb: up([sx, 1.128, 0.012], true), wri: up([sx, 0.878, 0.012], true), knu: up([sx, 0.786, 0.012], true), thi: up([0.092, 0.86, 0]), kne: up([0.092, 0.475, 0]), ank: up([0.092, 0.105, 0.01]), tail: up([0.08, 0.99, 0.1]), plume: up([0, 1.68, 0.15]), beard: up([0, 1.44, -0.1]), swing: up([0.14, 0.98, -0.06]), jaw: up([0, 1.638, -0.008]), brow: up([0, 1.69, -0.1]), eye: up([0.03786, 1.655, -0.0808]), blink: 0.62, shut: 0.084 });
}

/** Colours of skin and clothes. */
export function bodyDyes(l: Look): Recipe['dyes'] {
  const o = coloursOf(l), f = fitOf(l), D: Recipe['dyes'] = {}, d = (k: Tint, v: Dye) => { D[k] = v; }, skin = lin(SKINS[mod(l[0], 6)]), lum = skin.g, coat: Feel = f.waxed ? 'waxed' : 'cloth';
  skin.multiply(new THREE.Color(1 - 0.24 * lum, 1 - 0.42 * lum, 1 - 0.56 * lum)); /* pale skin has seen the sun */ skin.multiplyScalar(1 + 0.45 * sat(1 - lum / 0.16)); /* the darkest skins a little lighter, or their faces are lost against a bright sky */
  d('skin', { c: skin, feel: 'skin' }); d('blush', { c: blush(skin), feel: 'skin' }); d('white', dye(0xe6dccd, 'shell')); d('dark', dye(0x1c1210, 'dull')); d('ink', { c: f.ink ? new THREE.Color(0.012, 0.022, 0.03).lerp(skin, 0.13) : skin, feel: 'skin' });
  d('shirt', faded(o.shirt, 'cloth', 0.58)); d('main', faded(o.main, coat)); d('lining', faded(o.lining, 'cloth', 0.6, 0.35)); d('trim', faded(o.trim, 'cloth', 0.75)); d('vest', faded(o.under || o.main, 'cloth')); d('vest2', faded(o.under ? o.main : o.lining, 'cloth', 0.6, 0.35));
  d('metal', dye(f.metal ?? 0xd9a24a, 'metal')); d('leather', dye(0x7a4c2e, 'leather')); d('leather2', dye(0x4a2e1e, 'leather')); d('pants', faded(o.pants, 'cloth', 0.9)); d('boots', dye(o.boots, 'leather')); d('stocking', faded(f.stocking ?? 0xe6dcc4, 'cloth', 0.66)); d('sash', faded(o.scarf || o.sash || 0x2f7f86, 'cloth')); d('thread', dye(0xe0cfa8, 'cloth')); d('rope', dye(0xa08a5e, 'cloth'));
  const stripe = o.stripe === 'navy' ? 0x3a4c78 : o.stripe === 'red' ? 0xa8483a : 0; d('extra1', stripe ? faded(stripe, 'cloth', 0.7) : D.shirt!); d('extra2', faded(f.patch ?? (o.main === COATS[1] ? 0x2f7f86 : 0xc8402f), 'cloth')); return D;
}

export function recipe(l: Look, role: Role = ''): Recipe | null {
  const hair = HAIRS[mod(l[2], 6)], hat = mod(l[3], 7), beard = mod(l[4], 4), face = mod(l[0] * 5 + l[2] * 3 + l[5], FACES.length), worn = wornBy(l);
  // what has been sculpted so far; take conditions away here as parts are added
  if (role || hat > 1 || beard) return null;
  const dyes = bodyDyes(l); dyes.hair = faded(hair, 'hair', 0.62, 0.3); dyes.iris = dye(IRIS[mod(l[0] + l[2] * 2 + l[5], 6)], 'dull');
  return { sets: ['sailor', ...setsFor(worn)], parts: ['head.a', 'eye.a', 'teeth.a', 'hair.short', ...worn, ...(hat === 1 ? ['headscarf'] : [])], dyes, shape: { ...PLAIN, ...FACES[face], ...buildOf(l) }, mood: 0.25 };
}
