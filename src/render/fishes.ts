import type * as THREE from 'three';
import { SPECIES } from '../world/fish';
import type { Body } from '../world/fish';
import { Rng } from '../core/rng';
import { add, Col, cross, curve, K, mix, mul, P3, path, rgb, Skin, ss, sub, unit } from './skin';

/**
 * Fish models, one per species, built from a few measurements per body type plus the quirks of each species.
 * Every fish is 1 unit long, centred, nose towards -z. Draw them with `critterMat()` from critter.ts to get scales,
 * shine, glassy fins and swimming; they also look right with the plain `M.base`. Vertex colour alpha = glow.
 */
const PI = Math.PI, TAU = PI * 2;
/** Where the measurements below are taken, 0 = nose, 1 = root of the tail. */
const AT = [0, 0.02, 0.07, 0.16, 0.3, 0.47, 0.64, 0.82, 0.94, 1];
type Tail = 'fork' | 'moon' | 'fan' | 'round' | 'wisp' | 'shark' | 'none';
interface FinSpec { /** start and end along the body */ a: number; b: number; /** height along the fin, evenly spaced */ h: number[]; /** how far it leans back */ lean?: number; /** sharp tips between the rays */ spiky?: number; n?: number; }
interface Build {
  top: number[]; bot: number[]; wid: number[]; /** body length without the tail */ len: number; tail: Tail; tailH: number; dorsal: FinSpec[]; anal: FinSpec[];
  /** side fins: length, width; belly fins: length */ pec: [number, number]; belly: number; eye: { s: number; a: number; r: number }; /** roundness of the cross-section, below 1 is boxy, above is lens-like */ sq: number; mouth: number;
}
const SHAPES: Record<Exclude<Body, 'squid'>, Build> = {
  slim: { top: [0.0015, 0.022, 0.05, 0.078, 0.098, 0.098, 0.078, 0.042, 0.025, 0.024], bot: [-0.0015, -0.02, -0.046, -0.078, -0.108, -0.11, -0.084, -0.042, -0.024, -0.022], wid: [0.0015, 0.016, 0.034, 0.05, 0.06, 0.058, 0.044, 0.022, 0.011, 0.008], len: 0.8, tail: 'fork', tailH: 0.15, dorsal: [{ a: 0.36, b: 0.62, h: [0.02, 0.085, 0.06, 0.035, 0.02], lean: 0.5 }], anal: [{ a: 0.62, b: 0.84, h: [0.015, 0.06, 0.035, 0.016], lean: 0.5 }], pec: [0.13, 0.05], belly: 0.07, eye: { s: 0.105, a: 1.22, r: 0.03 }, sq: 1, mouth: 0.05 },
  round: { top: [0.0015, 0.04, 0.09, 0.14, 0.178, 0.178, 0.142, 0.076, 0.046, 0.044], bot: [-0.0015, -0.03, -0.072, -0.118, -0.156, -0.162, -0.128, -0.066, -0.042, -0.04], wid: [0.0015, 0.026, 0.052, 0.077, 0.092, 0.088, 0.068, 0.034, 0.017, 0.012], len: 0.8, tail: 'fan', tailH: 0.15, dorsal: [{ a: 0.27, b: 0.86, h: [0.03, 0.095, 0.1, 0.085, 0.08, 0.1, 0.095, 0.03], lean: 0.35, spiky: 0.2 }], anal: [{ a: 0.6, b: 0.87, h: [0.02, 0.085, 0.085, 0.03], lean: 0.5 }], pec: [0.17, 0.085], belly: 0.12, eye: { s: 0.15, a: 1.16, r: 0.04 }, sq: 1, mouth: 0.06 },
  tall: { top: [0.0015, 0.045, 0.12, 0.215, 0.29, 0.288, 0.215, 0.09, 0.05, 0.046], bot: [-0.0015, -0.034, -0.095, -0.185, -0.275, -0.285, -0.212, -0.085, -0.046, -0.042], wid: [0.0015, 0.021, 0.042, 0.061, 0.069, 0.063, 0.047, 0.023, 0.013, 0.01], len: 0.82, tail: 'fan', tailH: 0.16, dorsal: [{ a: 0.24, b: 0.93, h: [0.02, 0.07, 0.09, 0.1, 0.12, 0.13, 0.03], lean: 0.5 }], anal: [{ a: 0.45, b: 0.93, h: [0.02, 0.08, 0.11, 0.13, 0.03], lean: 0.5 }], pec: [0.15, 0.08], belly: 0.12, eye: { s: 0.19, a: 1.1, r: 0.042 }, sq: 1.12, mouth: 0.045 },
  flat: { top: [0.0015, 0.03, 0.055, 0.075, 0.078, 0.066, 0.05, 0.036, 0.028, 0.026], bot: [-0.0015, -0.024, -0.036, -0.044, -0.046, -0.042, -0.034, -0.028, -0.024, -0.022], wid: [0.0015, 0.05, 0.1, 0.135, 0.13, 0.094, 0.06, 0.034, 0.02, 0.015], len: 0.8, tail: 'fan', tailH: 0.11, dorsal: [{ a: 0.24, b: 0.4, h: [0.03, 0.17, 0.12, 0.02], lean: 0.7, spiky: 0.3 }, { a: 0.46, b: 0.85, h: [0.03, 0.11, 0.1, 0.09, 0.03], lean: 0.6 }], anal: [{ a: 0.6, b: 0.86, h: [0.015, 0.05, 0.05, 0.015], lean: 0.5 }], pec: [0.3, 0.2], belly: 0.12, eye: { s: 0.17, a: 0.72, r: 0.036 }, sq: 0.9, mouth: 0.07 },
  eel: { top: [0.0015, 0.012, 0.02, 0.026, 0.03, 0.03, 0.027, 0.018, 0.009, 0.004], bot: [-0.0015, -0.011, -0.019, -0.026, -0.031, -0.031, -0.027, -0.018, -0.009, -0.004], wid: [0.0015, 0.009, 0.015, 0.019, 0.021, 0.021, 0.018, 0.012, 0.006, 0.003], len: 0.975, tail: 'wisp', tailH: 0.02, dorsal: [{ a: 0.13, b: 0.995, h: [0.01, 0.026, 0.03, 0.03, 0.03, 0.028, 0.024, 0.018, 0.008], lean: 0.2, n: 22 }], anal: [{ a: 0.4, b: 0.995, h: [0.006, 0.02, 0.022, 0.02, 0.016, 0.008], lean: 0.2, n: 15 }], pec: [0.045, 0.028], belly: 0, eye: { s: 0.036, a: 1.05, r: 0.0085 }, sq: 1, mouth: 0.035 },
  puff: { top: [0.0015, 0.062, 0.122, 0.182, 0.218, 0.208, 0.158, 0.078, 0.048, 0.045], bot: [-0.0015, -0.052, -0.112, -0.182, -0.234, -0.226, -0.16, -0.07, -0.044, -0.04], wid: [0.0015, 0.058, 0.112, 0.16, 0.184, 0.17, 0.12, 0.05, 0.022, 0.016], len: 0.8, tail: 'round', tailH: 0.12, dorsal: [{ a: 0.62, b: 0.86, h: [0.03, 0.1, 0.1, 0.03], lean: 0.6 }], anal: [{ a: 0.66, b: 0.87, h: [0.03, 0.085, 0.08, 0.03], lean: 0.6 }], pec: [0.14, 0.11], belly: 0, eye: { s: 0.17, a: 1.0, r: 0.05 }, sq: 0.94, mouth: 0.05 },
  long: { top: [0.0015, 0.016, 0.034, 0.053, 0.068, 0.072, 0.062, 0.038, 0.025, 0.024], bot: [-0.0015, -0.014, -0.032, -0.052, -0.068, -0.07, -0.058, -0.034, -0.023, -0.022], wid: [0.0015, 0.014, 0.029, 0.042, 0.052, 0.05, 0.04, 0.022, 0.012, 0.009], len: 0.84, tail: 'fork', tailH: 0.12, dorsal: [{ a: 0.5, b: 0.74, h: [0.02, 0.075, 0.06, 0.03, 0.015], lean: 0.5 }], anal: [{ a: 0.64, b: 0.84, h: [0.015, 0.06, 0.04, 0.015], lean: 0.5 }], pec: [0.12, 0.05], belly: 0.07, eye: { s: 0.12, a: 1.12, r: 0.022 }, sq: 1, mouth: 0.07 },
};
/** A fish under construction, handed to the quirk functions. */
interface Kit {
  g: Skin; /** level of detail: 2 in the hand, 1 swimming close by, 0 in a school */ q: number; /** q > 0 */ near: boolean; b: Build; back: Col; belly: Col; mark: Col; finC: Col; r: Rng;
  /** the mouth line as [s, a], t = 0 under the nose .. 1 at its corner */ lips(t: number): [number, number]; /** Point on the skin: s along the body, a around it (0 = back, PI/2 = right side), lifted by `up`. */
  at(s: number, a: number, up?: number): P3; normal(s: number, a: number): P3;
  /** painted line through points given as [s, a] */ draw(pts: [number, number][], w: number, c: Col, glow?: number, both?: boolean): void;
  dot(s: number, a: number, r: number, c: Col, glow?: number): void; /** larger patch with a wavy edge that follows the skin; size along and around the body */ blob(s: number, a: number, rs: number, ra: number, c: Col, wave?: number): void; spine(s: number, a: number, h: number, r: number, c: Col, lean?: number): void;
}
interface Quirk {
  /** changes to the measurements */ shape?: (b: Build) => void; /** colour of the skin; `c` is the normal colour there */ paint?: (s: number, a: number, c: Col, k: Kit) => Col; glow?: (s: number, a: number) => number;
  /** edges of bands along the body: rings are doubled here so that colours change sharply */ cuts?: number[]; /** the same around the body, as angles from the back */ seams?: number[];
  more?: (k: Kit) => void; /** edge colour of the fins */ rim?: number; /** dark line, spot or spine pattern on the fins */ finPaint?: (u: number, v: number, c: Col, which: string) => Col;
}
const inside = (v: number, list: number[]) => { let n = 0; for (const e of list) if (v > e) n++; return n % 2 === 1; };
const DARK = rgb(0x171a24), WHITE: Col = [1, 1, 1];

const QUIRKS: Record<string, Quirk> = {
  'Tinpot Sprat': { shape: (b) => { b.eye.r = 0.036; }, seams: [1.05, 1.3], paint: (s, a, c, k) => (s > 0.2 && a > 1.05 && a < 1.3 ? mix(k.mark, WHITE, 0.35) : c) },
  'Buttered Wrasse': {
    shape: (b) => { b.top = b.top.map((v) => v * 0.9); b.bot = b.bot.map((v) => v * 0.9); b.mouth = 0.045; }, rim: 0xff9a5c,
    paint: (s, a, c, k) => (s < 0.3 ? mix(k.mark, c, ss(0.14, 0.3, s + a * 0.03)) : s > 0.9 ? mix(c, k.mark, ss(0.9, 0.97, s)) : c),
    more: (k) => { for (const a of [0.85, 1.55, 1.95]) k.draw([[0.05, a * 0.55 + 0.6], [0.12, a], [0.2, a + 0.05], [0.27, a - 0.08]], 0.006, rgb(0x3fb8c8)); k.dot(0.55, 0.5, 0.028, DARK); },
  },
  'Dockside Gudgeon': { shape: (b) => { b.top[2] += 0.008; b.top[3] += 0.01; b.eye.a = 0.86; b.eye.r = 0.028; b.tail = 'fan'; b.dorsal = [{ a: 0.34, b: 0.5, h: [0.02, 0.1, 0.07, 0.02], lean: 0.4 }]; }, more: (k) => { blotches(k, 11, 0.02, [0.5, 1.5], 0.16, 0.94); barbels(k, 0.03, 0.08); } },
  'Pennant Goby': {
    shape: (b) => { b.top = b.top.map((v) => v * 1.1); b.bot = b.bot.map((v) => v * 0.95); b.tail = 'round'; b.tailH = 0.11; b.dorsal = [{ a: 0.24, b: 0.4, h: [0.05, 0.3, 0.2, 0.06], lean: 0.75 }, { a: 0.46, b: 0.88, h: [0.03, 0.1, 0.1, 0.1, 0.09, 0.02], lean: 0.45 }]; b.eye = { s: 0.1, a: 0.95, r: 0.04 }; b.anal = [{ a: 0.54, b: 0.88, h: [0.02, 0.07, 0.07, 0.07, 0.02], lean: 0.4 }]; },
    cuts: [0.235, 0.3, 0.48, 0.55, 0.73, 0.79], paint: (s, _a, c, k) => (inside(s, [0.235, 0.3, 0.48, 0.55, 0.73, 0.79]) ? k.mark : c), rim: 0xffffff,
  },
  'Parrot Lantern': {
    shape: (b) => { b.top[1] += 0.014; b.top[2] += 0.016; b.bot[1] -= 0.01; b.wid[1] += 0.008; b.eye.r = 0.034; }, rim: 0xff8a6a,
    paint: (s, a, c, k) => mix(mix(c, rgb(0xffd46a), 0.5 * ss(0.5, 0.95, s) * ss(1.9, 1, a)), k.mark, ss(0.2, 0.06, s + Math.abs(a - 1.9) * 0.08) * 0.9),
    more: (k) => { for (const a of [1.0, 1.42, 1.8]) k.draw([[0.05, a * 0.6 + 0.45], [0.12, a], [0.215, a + 0.02]], 0.006, k.mark); k.g.as(K.eye); const p = k.at(0.02, 0, -0.03); k.g.ball(0, p[1] - 0.005, p[2] - 0.006, 0.022, 0.018, 0.022, rgb(0xeafff4), 4, 8); k.g.as(K.scale); for (let i = 0; i < 7; i++) k.dot(0.32 + i * 0.09, 1.28 + Math.sin(i * 1.3) * 0.1, 0.009, rgb(0xff9ab0)); },
  },
  'Sailcloth Angel': {
    shape: (b) => { b.dorsal = [{ a: 0.26, b: 0.92, h: [0.03, 0.12, 0.2, 0.3, 0.44, 0.26, 0.1], lean: 0.95 }]; b.anal = [{ a: 0.42, b: 0.92, h: [0.04, 0.18, 0.34, 0.24, 0.1], lean: 0.95 }]; b.belly = 0.24; b.tailH = 0.13; },
    cuts: [0.135, 0.215, 0.43, 0.56, 0.86, 0.93], paint: (s, _a, c, k) => (inside(s, [0.135, 0.215, 0.43, 0.56, 0.86, 0.93]) ? k.mark : c), finPaint: (u, v, c, w) => (w === 'dorsal' && u > 0.28 && u < 0.5 ? mix(c, rgb(0x2a3350), 0.9) : v > 0.85 ? mix(c, WHITE, 0.7) : c),
  },
  'Cobalt Tang': {
    shape: (b) => { b.top = b.top.map((v) => v * 0.78); b.bot = b.bot.map((v) => v * 0.78); b.dorsal[0].h = [0.02, 0.05, 0.06, 0.065, 0.07, 0.065, 0.02]; b.anal[0].h = [0.02, 0.055, 0.06, 0.06, 0.02]; b.tail = 'fork'; b.tailH = 0.19; }, rim: 0x141a3a,
    cuts: [0.17, 0.93], seams: [0.66], paint: (s, a, c, k) => (s > 0.93 ? k.finC : s > 0.17 && a < 0.66 ? k.mark : c),
    finPaint: (_u, _v, c, w) => (w === 'tail' ? rgb(0xffd23a) : w === 'pec' ? rgb(0xffd23a) : mix(c, rgb(0x2a66e0), 0.75)), more: (k) => { if (k.near) k.draw([[0.17, 0.62], [0.24, 0.86], [0.34, 1.22], [0.5, 1.36], [0.68, 1.22], [0.82, 0.9], [0.93, 0.6]], 0.034, k.mark); },
  },
  'Rosy Snapper': { seams: [0.95, 1.08, 1.42, 1.55, 1.9, 2.03], paint: (s, a, c, k) => (s > 0.24 && inside(a, [0.95, 1.08, 1.42, 1.55, 1.9, 2.03]) ? mix(k.mark, WHITE, 0.25) : c), shape: (b) => { b.dorsal[0].spiky = 0.34; b.tail = 'fork'; b.mouth = 0.08; }, rim: 0xffd0c0 },
  'Nettle Puffer': {
    shape: (b) => { b.eye = { s: 0.2, a: 0.95, r: 0.062 }; b.len = 0.82; }, paint: (s, a, c) => c,
    more: (k) => { blotches(k, 12, 0.03, [0.1, 1.25], 0.3, 0.86); const n = k.q > 1 ? 60 : k.near ? 34 : 12; for (let i = 0; i < n; i++) { const s = 0.26 + 0.6 * ((i + 0.5) / n), a = ((i * 2.39996) % TAU); if (Math.abs(Math.cos(a)) > 0.985 && s > 0.6) continue; k.spine(s, a, 0.045, 0.007, mix(k.belly, WHITE, 0.4), 0.5); } },
  },
  'Opal Triggerfish': {
    shape: (b) => { b.top[1] -= 0.012; b.top[2] -= 0.01; b.dorsal = [{ a: 0.33, b: 0.42, h: [0.03, 0.14, 0.03], lean: 0.8, n: 4 }, { a: 0.58, b: 0.93, h: [0.03, 0.17, 0.12, 0.08, 0.03], lean: 0.6 }]; b.anal = [{ a: 0.6, b: 0.93, h: [0.03, 0.16, 0.11, 0.08, 0.03], lean: 0.6 }]; b.eye = { s: 0.3, a: 0.84, r: 0.034 }; b.belly = 0; b.mouth = 0.03; b.tailH = 0.17; }, rim: 0xff9ae0,
    paint: (s, a, c) => mix(mix(c, rgb(0xb0a0ff), ss(0.25, 0.75, s) * 0.75), rgb(0xff9ae0), ss(0.8, 1, s) * 0.8 + ss(1.9, 2.8, a) * 0.3),
    more: (k) => { k.draw([[0.03, 1.5], [0.12, 1.62], [0.24, 1.72], [0.34, 1.62]], 0.008, k.mark, 0.7); k.draw([[0.05, 1.95], [0.15, 2.05], [0.28, 2.1]], 0.007, rgb(0x8afff0), 0.7); for (let i = 0; i < 9; i++) k.dot(0.46 + (i % 3) * 0.14 + (i > 5 ? 0.07 : 0), 0.95 + Math.floor(i / 3) * 0.42, 0.014, i % 2 ? k.mark : rgb(0xa0fff0), 0.75); },
  },
  'Silver Runner': { shape: (b) => { b.tailH = 0.18; b.pec = [0.16, 0.04]; b.top = b.top.map((v) => v * 0.94); b.bot = b.bot.map((v) => v * 0.94); }, seams: [1.0, 1.16], paint: (s, a, c, k) => (a > 1 && a < 1.16 && s > 0.16 ? rgb(0xffd870) : s > 0.96 ? k.finC : c), finPaint: (_u, v, c, w) => (w === 'tail' ? mix(c, rgb(0xffe08a), 0.55 + v * 0.3) : c), more: (k) => finlets(k, 0.72, 4) },
  'Brigand Mackerel': {
    shape: (b) => { b.dorsal = [{ a: 0.33, b: 0.47, h: [0.02, 0.09, 0.05, 0.015], lean: 0.5, spiky: 0.15 }, { a: 0.58, b: 0.68, h: [0.02, 0.055, 0.02], lean: 0.6 }]; },
    cuts: [0.24, 0.275, 0.33, 0.365, 0.42, 0.455, 0.51, 0.545, 0.6, 0.635, 0.69, 0.725, 0.78, 0.81], seams: [1.32], paint: (s, a, c, k) => (a < 1.32 && inside(s, [0.24, 0.275, 0.33, 0.365, 0.42, 0.455, 0.51, 0.545, 0.6, 0.635, 0.69, 0.725, 0.78, 0.81]) ? k.mark : s < 0.2 && a < 0.8 ? mix(c, k.mark, 0.5) : c), more: (k) => finlets(k, 0.72, 5),
  },
  'Ribbon Oarfish': {
    shape: (b) => { b.top = b.top.map((v) => v * 1.15); b.bot = b.bot.map((v) => v * 1.15); b.wid = b.wid.map((v) => v * 0.55); b.dorsal = [{ a: 0.03, b: 0.995, h: [0.05, 0.034, 0.03, 0.032, 0.03, 0.032, 0.03, 0.026, 0.02, 0.008], lean: 0.25, n: 30, spiky: 0.12 }]; b.anal = []; b.eye = { s: 0.032, a: 1.25, r: 0.0125 }; }, rim: 0xffa08a,
    more: (k) => { // a crown of long rays, and a row of night lights
      for (let i = 0; i < 6; i++) { const p = k.at(0.035 + i * 0.008, 0), q: P3 = [0, 0.13 - i * 0.014, 0.02 + i * 0.014]; k.g.as(K.fin).tube([p, add(p, q, 0.5), add(p, q)], [0.002, 0.0016, 0.0011], k.near ? 4 : 3, () => k.finC, { ani: (t) => [t * 0.5, 0, 0] }); const e = add(p, q); k.g.ball(e[0], e[1], e[2], 0.0045, 0.006, 0.0045, mix(k.mark, WHITE, 0.2), 4, 6, 0.5); }
      for (const a of [-1, 1]) { const p = k.at(0.075, a * 2.5), q: P3 = [a * 0.03, -0.12, 0.08]; k.g.tube([p, add(p, q, 0.55), add(p, q)], [0.002, 0.0016, 0.001], 3, () => k.finC, { ani: (t) => [t * 0.5, 0, 0] }); k.g.ball(p[0] + q[0], p[1] + q[1], p[2] + q[2], 0.005, 0.008, 0.005, k.mark, 4, 6, 0.4); }
      k.g.as(K.scale); for (let i = 0; i < 17; i++) k.dot(0.1 + i * 0.05, 1.45, 0.0048, rgb(0x9fe8ff), 0.9); for (let i = 0; i < 15; i++) k.draw([[0.12 + i * 0.054, 0.75], [0.125 + i * 0.054, 1.15]], 0.0018, rgb(0x6a7c98)); },
  },
  'Sunward Tuna': { shape: (b) => { b.tail = 'moon'; b.tailH = 0.2; b.top = b.top.map((v, i) => v * (i > 6 ? 0.72 : 0.92)); b.bot = b.bot.map((v, i) => v * (i > 6 ? 0.72 : 0.96)); b.wid = b.wid.map((v, i) => v * (i > 6 ? 1 : 1.12)); b.dorsal = [{ a: 0.3, b: 0.48, h: [0.03, 0.1, 0.055, 0.02], lean: 0.5, spiky: 0.15 }, { a: 0.54, b: 0.62, h: [0.03, 0.19, 0.03], lean: 1.15 }]; b.anal = [{ a: 0.6, b: 0.68, h: [0.03, 0.18, 0.03], lean: 1.15 }]; b.pec = [0.24, 0.05]; b.belly = 0.07; b.eye.r = 0.03; }, seams: [1.25, 1.36], paint: (s, a, c, k) => (a > 1.25 && a < 1.36 && s > 0.14 ? k.mark : c), finPaint: (_u, _v, c, w) => (w === 'tail' ? rgb(0x24406a) : c), more: (k) => finlets(k, 0.7, 7) },
  'Moonlit Sailfish': {
    shape: (b) => { b.tail = 'moon'; b.tailH = 0.17; b.len = 0.86; b.top = [0.003, 0.004, 0.007, 0.02, 0.055, 0.058, 0.048, 0.028, 0.017, 0.016]; b.bot = [-0.003, -0.004, -0.006, -0.02, -0.05, -0.054, -0.044, -0.026, -0.016, -0.015]; b.wid = [0.003, 0.004, 0.006, 0.018, 0.036, 0.038, 0.03, 0.018, 0.01, 0.008]; b.dorsal = [{ a: 0.27, b: 0.8, h: [0.05, 0.16, 0.2, 0.22, 0.225, 0.2, 0.13, 0.04], lean: 0.25, n: 15, spiky: 0.06 }]; b.anal = [{ a: 0.66, b: 0.78, h: [0.02, 0.07, 0.02], lean: 0.7 }]; b.pec = [0.13, 0.03]; b.belly = 0.17; b.eye = { s: 0.215, a: 1.2, r: 0.017 }; b.mouth = 0.17; }, rim: 0x8ab0ff,
    paint: (s, a, c, k) => (a < 1.5 && s > 0.3 && s < 0.9 && Math.sin(s * 92) > 0.45 ? mix(c, k.mark, 0.65 * ss(1.5, 1.2, a)) : c), finPaint: (u, v, c, w) => (w === 'dorsal' ? (Math.sin(u * 40 + v * 3) * Math.sin(v * 11 + u * 9) > 0.35 ? rgb(0x1a2260) : mix(rgb(0x3a4ad0), rgb(0x7a90ff), v)) : c),
  },
  'Gloamfish': {
    shape: (b) => { b.eye = { s: 0.17, a: 1.05, r: 0.064 }; b.mouth = 0.11; b.dorsal = [{ a: 0.42, b: 0.88, h: [0.03, 0.1, 0.11, 0.09, 0.03], lean: 0.4 }]; b.top[2] += 0.015; b.top[3] += 0.012; }, rim: 0x7affe0,
    more: (k) => { lure(k, 0.13, [[0, 0.1, -0.03], [0, 0.17, -0.1], [0, 0.15, -0.17]], 0.028); for (let i = 0; i < 9; i++) k.dot(0.3 + i * 0.068, 1.75 + Math.sin(i * 0.7) * 0.12, 0.013, k.mark, 1); for (let i = 0; i < 5; i++) k.dot(0.36 + i * 0.11, 1.05, 0.009, k.mark, 0.9); fangs(k, 5, 0.018); },
  },
  'Vicar Eel': {
    shape: (b) => { b.top = b.top.map((v, i) => v * (i < 4 ? 1.35 : 1.15)); b.bot = b.bot.map((v, i) => v * (i < 4 ? 1.3 : 1.1)); b.wid = b.wid.map((v) => v * 1.35); b.eye = { s: 0.038, a: 0.95, r: 0.0125 }; b.mouth = 0.05; b.pec = [0, 0]; },
    cuts: [0.115, 0.148], paint: (s, a, c, k) => (s > 0.115 && s < 0.148 ? k.mark : s < 0.06 && a > 1.75 ? mix(c, k.belly, 0.5) : c), finPaint: (_u, v, c) => (v > 0.9 ? rgb(0xbfb8b0) : c), more: (k) => fangs(k, 5, 0.007),
  },
  'Anvil Grouper': { shape: (b) => { b.wid = b.wid.map((v) => v * 0.78); b.mouth = 0.14; b.eye = { s: 0.19, a: 0.9, r: 0.03 }; b.bot[1] -= 0.014; b.bot[2] -= 0.02; b.dorsal = [{ a: 0.28, b: 0.86, h: [0.04, 0.1, 0.11, 0.09, 0.09, 0.11, 0.1, 0.03], lean: 0.35, spiky: 0.3 }]; b.belly = 0.11; }, more: (k) => { blotches(k, 20, 0.03, [0.15, 1.85], 0.26, 0.95); k.draw([[0.17, 2.0], [0.24, 1.7], [0.3, 1.2]], 0.006, k.mark); } },
  'The Old Lamplighter': {
    shape: (b) => { b.mouth = 0.2; b.eye = { s: 0.2, a: 0.78, r: 0.036 }; b.len = 0.84; b.wid = b.wid.map((v) => v * 1.02); b.top = b.top.map((v, i) => v * (i > 5 ? 0.9 : 1.02)); b.bot[1] -= 0.03; b.bot[2] -= 0.05; b.bot[3] -= 0.035; b.wid[1] += 0.03; b.wid[2] += 0.03; b.dorsal = [{ a: 0.55, b: 0.86, h: [0.03, 0.12, 0.1, 0.07, 0.02], lean: 0.7, spiky: 0.4 }]; b.tailH = 0.16; }, rim: 0xffd070,
    more: (k) => { lure(k, 0.2, [[0, 0.16, 0.0], [0, 0.3, -0.1], [0, 0.29, -0.25], [0, 0.22, -0.33]], 0.05); fangs(k, 9, 0.042); blotches(k, 15, 0.02, [0.2, 1.7], 0.3, 0.9, mix(k.back, DARK, 0.5)); for (let i = 0; i < 10; i++) k.dot(0.34 + i * 0.058, 1.95 + Math.sin(i) * 0.12, 0.011, k.mark, 1);
      for (let i = 0; i < 9; i++) { const a = PI + (i - 4) * 0.27, p = k.at(0.07, a), l = 0.13 + 0.05 * Math.cos(i * 1.9); k.g.as(K.fin).tube([p, add(p, [Math.sin(a) * 0.03, -l * 0.5, 0.0]), add(p, [Math.sin(a) * 0.05, -l, 0.05])], [0.009, 0.006, 0.002], 4, (t) => mix(rgb(0xcfc6c0), rgb(0x8a7a90), t), { ani: (t) => [t * 0.6, 0, 0] }); } k.g.as(K.scale); for (const a of [0.45, 0.62]) k.draw([[0.13, a + 0.1], [0.19, a - 0.12], [0.27, a + 0.05]], 0.012, mix(k.belly, WHITE, 0.25)); },
  },
  'Squall Pike': { shape: (b) => { b.top[1] = 0.012; b.top[2] = 0.018; b.top[3] = 0.036; b.bot[1] = -0.012; b.bot[2] = -0.02; b.bot[3] = -0.036; b.wid[1] = 0.022; b.wid[2] = 0.026; b.dorsal = [{ a: 0.72, b: 0.9, h: [0.03, 0.1, 0.085, 0.03], lean: 0.5 }]; b.anal = [{ a: 0.73, b: 0.9, h: [0.03, 0.09, 0.07, 0.03], lean: 0.5 }]; b.mouth = 0.13; b.eye = { s: 0.17, a: 0.95, r: 0.022 }; }, paint: (s, a, c, k) => (a < 2 && s > 0.2 && Math.sin(s * 62 + Math.cos(a) * 3.2) > 0.5 ? mix(c, k.mark, 0.8 * ss(2, 1.3, a)) : c), more: (k) => { fangs(k, 7, 0.012); k.draw([[0.2, 1.6], [0.4, 1.5], [0.6, 1.58], [0.8, 1.5], [0.96, 1.55]], 0.005, rgb(0xd8ffff), 0.5); } },
  'Thunderjack': {
    shape: (b) => { b.tail = 'moon'; b.tailH = 0.2; b.top[2] += 0.02; b.top[3] += 0.014; b.dorsal = [{ a: 0.26, b: 0.44, h: [0.03, 0.15, 0.11, 0.03], lean: 0.6, spiky: 0.4 }, { a: 0.5, b: 0.88, h: [0.04, 0.16, 0.08, 0.05, 0.02], lean: 0.9 }]; b.anal = [{ a: 0.55, b: 0.88, h: [0.03, 0.14, 0.07, 0.02], lean: 0.9 }]; b.eye.r = 0.036; }, rim: 0xfff07a,
    more: (k) => { const z: [number, number][] = [[0.24, 1.0], [0.36, 1.35], [0.38, 1.02], [0.54, 1.5], [0.56, 1.14], [0.72, 1.66], [0.74, 1.3], [0.93, 1.55]]; k.draw(z, 0.01, k.mark, 1); k.draw([[0.36, 1.35], [0.41, 1.72], [0.46, 1.66]], 0.006, k.mark, 1); k.draw([[0.54, 1.5], [0.59, 1.95], [0.65, 1.86]], 0.006, k.mark, 1); k.draw([[0.12, 0.6], [0.16, 0.72], [0.2, 0.62]], 0.008, k.mark, 0.8); },
  },
  'Petal Koi': { shape: (b) => { b.tail = 'fork'; b.tailH = 0.19; b.len = 0.74; b.pec = [0.2, 0.13]; b.belly = 0.17; b.wid = b.wid.map((v) => v * 1.12); b.top = b.top.map((v) => v * 0.86); b.bot = b.bot.map((v) => v * 0.88); b.dorsal[0] = { a: 0.33, b: 0.74, h: [0.03, 0.13, 0.12, 0.1, 0.08, 0.03], lean: 0.6 }; b.mouth = 0.03; }, paint: (s, a, c, k) => (k.near ? c : s > 0.12 && Math.sin(s * 10) > 0 && a < 1.2 ? k.mark : c), finPaint: (_u, v, c) => mix(c, WHITE, v * 0.6), more: (k) => { if (k.near) { const d = mix(k.mark, rgb(0xff4058), 0.45); k.blob(0.13, 0, 0.075, 0.62, d, 0.2); k.blob(0.4, 0.25, 0.12, 1.1, k.mark, 0.26); k.blob(0.66, -0.35, 0.09, 1.05, d, 0.22); k.blob(0.86, 0.3, 0.05, 1.1, k.mark, 0.2); } barbels(k, 0.025, 0.06); }, rim: 0xffffff },
  'Saffron Sturgeon': {
    shape: (b) => { b.tail = 'shark'; b.tailH = 0.15; b.top[1] = 0.012; b.top[2] = 0.024; b.top[3] = 0.05; b.bot[1] = -0.016; b.bot[2] = -0.03; b.wid = b.wid.map((v) => v * 1.12); b.dorsal = [{ a: 0.76, b: 0.9, h: [0.03, 0.09, 0.05, 0.02], lean: 0.7 }]; b.anal = [{ a: 0.79, b: 0.89, h: [0.02, 0.07, 0.02], lean: 0.7 }]; b.eye = { s: 0.13, a: 1.0, r: 0.018 }; b.pec = [0.14, 0.07]; },
    cuts: [0.3, 0.36, 0.48, 0.54, 0.66, 0.72], paint: (s, a, c, k) => (a < 1.5 && inside(s, [0.3, 0.36, 0.48, 0.54, 0.66, 0.72]) ? mix(c, k.mark, 0.75) : c),
    more: (k) => { // bony shields along the back and sides
      const n = k.near ? 13 : 6; for (const a of [0, 1.35, -1.35]) for (let i = 0; i < n; i++) { const s = 0.2 + (i / n) * 0.68, r = 0.016 * (1 - 0.45 * (i / n)); k.g.as(K.shell); const c = mix(k.finC, WHITE, 0.35); k.g.knob(k.at(s, a, -0.002), k.normal(s, a), [[r * 1.2, 0, mul(c, 0.7)], [r * 0.6, r * 0.55, c], [0.001, r * 0.95, c]], 5, 1.5); } k.g.as(K.scale); barbels(k, 0.05, 0.05); },
  },
  'Cinder Cod': { shape: (b) => { b.dorsal = [{ a: 0.24, b: 0.42, h: [0.03, 0.12, 0.09, 0.03], lean: 0.4, spiky: 0.35 }, { a: 0.46, b: 0.66, h: [0.03, 0.1, 0.08, 0.03], lean: 0.4 }, { a: 0.7, b: 0.9, h: [0.03, 0.09, 0.06, 0.03], lean: 0.4 }]; b.mouth = 0.09; b.top = b.top.map((v) => v * 0.86); b.bot = b.bot.map((v) => v * 0.9); }, rim: 0xff8a3a, more: (k) => { const r = k.r; for (let i = 0; i < 9; i++) { let s = 0.26 + i * 0.072, a = r.range(0.35, 1.7); const p: [number, number][] = [[s, a]]; for (let j = 0; j < 3; j++) { s += r.range(0.012, 0.04); a += r.range(-0.38, 0.38); p.push([s, a]); } k.draw(p, 0.0065, i % 2 ? k.mark : rgb(0xffc060), 1); } barbels(k, 0.03, 0.07); } },
  'Kettle Dragonet': {
    shape: (b) => { b.tailH = 0.13; }, rim: 0xffd060, paint: (s, a, c, k) => (Math.sin(s * 30 + Math.cos(a * 2) * 2.4) > 0.55 && a < 1.9 ? mix(c, k.mark, 0.7) : c),
    finPaint: (u, v, c, w) => (w === 'pec' ? (Math.abs(v - 0.62) < 0.13 ? rgb(0xffd060) : v > 0.8 ? rgb(0x7a1a2a) : mix(rgb(0xd8402c), rgb(0xff8a3a), Math.sin(u * 20) * 0.5 + 0.5)) : Math.sin(u * 17 + v * 6) > 0.4 ? mix(c, rgb(0xffd060), 0.7) : c),
    more: (k) => { for (let i = 0; i < 8; i++) k.dot(0.3 + i * 0.075, 1.3, 0.012, k.mark, 1); for (const a of [-0.5, 0.5]) k.spine(0.2, a, 0.07, 0.008, k.mark, 0.4); },
  },
  'Lantern Sea Bass': {
    shape: (b) => { b.mouth = 0.11; b.dorsal = [{ a: 0.25, b: 0.52, h: [0.04, 0.13, 0.15, 0.12, 0.06], lean: 0.4, spiky: 0.3 }, { a: 0.55, b: 0.88, h: [0.05, 0.13, 0.11, 0.08, 0.02], lean: 0.5 }]; b.tailH = 0.19; b.pec = [0.19, 0.1]; }, rim: 0xffd070,
    paint: (s, a, c, k) => mix(c, k.finC, 0.55 * ss(0.5, 1, s) * ss(2, 1.2, a)),
    more: (k) => { for (let i = 0; i < 11; i++) { const s = 0.26 + i * 0.064, a = 1.38 + 0.12 * Math.sin(i * 0.55), r = 0.019 * (1 - i * 0.035); k.dot(s, a, r * 1.45, mix(k.finC, k.back, 0.3)); k.dot(s, a, r, k.mark, 1); } k.draw([[0.03, 1.5], [0.11, 1.62], [0.2, 1.75], [0.235, 1.6]], 0.006, k.finC, 0.4); fangs(k, 4, 0.012); },
  },
};
/** Darker round patches scattered over the skin. */
function blotches(k: Kit, n: number, r: number, around: [number, number], s0: number, s1: number, c = k.mark) { const g = k.r; for (let i = 0; i < n; i++) { const a = g.range(...around), q = r * g.range(0.6, 1.15), s = s0 + (s1 - s0) * ((i + g.range(0.2, 0.8)) / n); k.dot(s, a, q * (1 - 0.4 * ss(0.6, 1, s)), c); } }
/** Little triangular fins between the dorsal fin and the tail of fast swimmers. */
function finlets(k: Kit, from: number, n: number) { if (!k.near) return; k.g.as(K.fin); for (let i = 0; i < n; i++) for (const a of [0, PI]) { const s = from + (i / n) * (0.97 - from), p = k.at(s, a, -0.003), q = k.at(s + 0.018, a, -0.003), y = a ? -1 : 1; k.g.fin([p, q], [add(q, [0, 0.02 * y, 0.016]), add(q, [0, 0.006 * y, 0.02])], [1, 0, 0], { rows: 1, th: 0.003, c: () => rgb(0xffd24a) }); } k.g.as(K.scale); }
function barbels(k: Kit, s: number, l: number) { if (!k.near) return; k.g.as(K.wet); for (const a of [-1, 1]) for (const q of [0.55, 1]) { const p = k.at(s, PI - a * q, -0.002); k.g.tube([p, add(p, [a * l * 0.3, -l * 0.45, -l * 0.1]), add(p, [a * l * 0.45, -l * 0.85, l * 0.25])], [0.005, 0.0035, 0.001], 4, () => mix(k.back, k.belly, 0.35)); } k.g.as(K.scale); }
function lure(k: Kit, s: number, by: P3[], r: number) {
  const p = k.at(s, 0, -0.004), pts = path([p, ...by.map((q) => add(p, q))], k.q > 1 ? 11 : k.near ? 7 : 4), e = pts[pts.length - 1]; k.g.as(K.wet).tube(pts, pts.map((_, i) => 0.011 - 0.006 * (i / (pts.length - 1))), k.near ? 5 : 3, (t) => mix(k.back, k.mark, t * 0.5), { glow: (t) => t * t * 0.4, ani: (t) => [t * t * 0.8, 0, 0] });
  k.g.limb = [0.8, 0, 0]; k.g.ball(e[0], e[1] - r * 0.7, e[2], r, r * 1.15, r, (q) => mix(k.mark, WHITE, 0.45 + q[1] * 0.3), k.q > 1 ? 6 : 3, k.q > 1 ? 10 : 5, 1); k.g.limb = [0, 0, 0]; k.g.as(K.scale);
}
/** Teeth of the lower jaw, standing in front of the upper lip. */
function fangs(k: Kit, n: number, h: number) { if (!k.near) return; k.g.as(K.eye); for (const a of [-1, 1]) for (let i = 0; i < n; i++) { const t = 0.12 + 0.82 * ((i + 0.4) / n), [s, q] = k.lips(t), p = k.at(s, a * q, 0.002), m = k.normal(s, a * q), l = h * (i % 2 ? 0.65 : 1), up = i % 3 === 1 ? -0.8 : 1; k.g.tube([add(p, [0, -l * 0.3 * up, 0]), add(p, [m[0] * 0.003, l * 0.7 * up, m[2] * 0.003])], [l * 0.24, l * 0.03], 4, () => rgb(0xfffbe8)); } k.g.as(K.scale); }
function tailEdge(kind: Tail, H: number, L: number, root: number, n: number): { base: P3[]; edge: P3[] } {
  const base: P3[] = [], edge: P3[] = []; for (let i = 0; i <= n; i++) {
    const u = (i / n) * 2 - 1, v = Math.abs(u), up = u < 0 ? 1 : -1; let y: number, z: number;
    if (kind === 'fork') { y = H * Math.pow(v, 0.9); z = L * (0.4 + 0.6 * Math.pow(v, 1.5)); } else if (kind === 'moon') { y = H * Math.pow(v, 0.8); z = L * (0.34 + 0.66 * Math.pow(v, 2.4)); }
    else if (kind === 'round') { y = H * Math.sin(v * 1.5); z = L * (0.35 + 0.65 * Math.cos(v * 1.25)); } else if (kind === 'wisp') { y = H * v * 0.5; z = L * (1 - v * v * 0.7); } else if (kind === 'shark') { y = u < 0 ? H * v : H * 0.55 * v; z = L * (0.42 + (u < 0 ? 0.58 : 0.2) * Math.pow(v, 1.4)); }
    else { y = H * Math.pow(v, 0.85); z = L * (0.9 - 0.16 * Math.cos(v * 9) * 0.3 + 0.1 * v * v - 0.25 * Math.pow(v, 6)); }
    base.push([0, root * v * up, 0]); edge.push([0, y * up, z]);
  } return { base, edge };
}

function make(id: number, q: number): THREE.BufferGeometry {
  const near = q > 0, tiny = q < 0, sp = SPECIES[id], g = new Skin(); if (sp.body === 'squid') return glassSquid(g, near, sp.col.map(rgb));
  const S0 = SHAPES[sp.body], Q = QUIRKS[sp.name] ?? {}, b: Build = { ...S0, top: [...S0.top], bot: [...S0.bot], wid: [...S0.wid], dorsal: S0.dorsal.map((d) => ({ ...d })), anal: S0.anal.map((d) => ({ ...d })), pec: [...S0.pec], eye: { ...S0.eye } }; Q.shape?.(b);
  const [back, belly, mark, finC] = sp.col.map(rgb), top = curve(AT, b.top), bot = curve(AT, b.bot), wid = curve(AT, b.wid), eel = sp.body === 'eel', TL = 1 - b.len;
  // rings bow a little, so bands hug the body instead of cutting it like a slice of bread
  const bow = (s: number, a: number) => s + 0.045 * Math.sin(PI * s) * (Math.cos(a) ** 2 - 0.5) * (eel ? 0.1 : 1);
  const raw = (s: number, a: number): P3 => { const q = bow(s, a), t = top(q), o = bot(q), y = (t + o) / 2, h = (t - o) / 2, sn = Math.sin(a), gill = eel ? 1 : 1 + 0.055 * ss(0.12, 0.235, q) * (1 - ss(0.24, 0.27, q)); return [Math.sign(sn) * Math.pow(Math.abs(sn), b.sq) * wid(q) * gill, y + Math.cos(a) * h, -0.5 + q * b.len]; };
  const normal = (s: number, a: number): P3 => { const e = 0.01; const p = Math.max(0.002, s - e); return unit(cross(sub(raw(s + e, a), raw(p, a)), sub(raw(s, a + 0.06), raw(s, a - 0.06)))); };
  const at = (s: number, a: number, up = 0): P3 => (up ? add(raw(s, a), normal(s, a), up) : raw(s, a));
  // the mouth starts under the tip of the nose and rises towards its corner: everybody smiles a little
  const lips = (t: number): [number, number] => { const s = 0.004 + Math.pow(t, 1.25) * b.mouth, m = b.mouth, h = (top(s) - bot(s)) / 2, y = (top(s) + bot(s)) / 2, H = (top(m) - bot(m)) / 2, Y = (top(m) + bot(m)) / 2; const want = Y - H * (0.42 - 0.34 * t * t); return [s, Math.acos(Math.max(-0.92, Math.min(0.5, (want - y) / h)))]; };
  const sz = eel ? 0.35 : 1, hand = q > 1;
  const k: Kit = {
    g, q, near, b, back, belly, mark, finC, r: new Rng(id * 977 + 13), at, normal, lips,
    draw: (pts, w, c, glow = 0, both = true) => { if (!near && !glow) return; const n = hand ? Math.max(4, pts.length * 3) : near ? pts.length + 1 : pts.length, f = curve(pts.map((_, i) => i), pts.map((p) => p[0])), h = curve(pts.map((_, i) => i), pts.map((p) => p[1])); for (const d of both ? [1, -1] : [1]) { const P: P3[] = [], N: P3[] = []; for (let i = 0; i < n; i++) { const t = (i / (n - 1)) * (pts.length - 1), s = f(t), a = h(t) * d; P.push(at(s, a, 0.0035 * sz)); N.push(normal(s, a)); } g.line(P, N, (t) => w * (0.35 + 0.65 * Math.sin(PI * Math.min(1, t * 0.9 + 0.1))), c, glow); } },
    dot: (s, a, r, c, glow = 0) => { for (const d of a === 0 ? [1] : [1, -1]) { const p = at(s, a * d, 0.0012 * sz), m = normal(s, a * d), rings: [number, number, Col, number?][] = hand ? [[r, 0, c, glow], [r * 0.6, Math.min(0.004, r * 0.16), c, glow], [0.0005, Math.min(0.005, r * 0.2), c, glow]] : [[r * 1.1, 0.002, c, glow], [0.0005, 0.003, c, glow]]; g.knob(p, m, rings, hand ? 9 : near ? 6 : 4, 0.9); } },
    blob: (s, a, rs, ra, c, wave = 0.15) => { const n = hand ? 18 : 10, m = hand ? 3 : 2, w = s * 40; g.grid(m, n, (i, j) => { const t = (j / n) * TAU, r = Math.max(0.05, 1 - i / m) * (1 + wave * Math.sin(t * 3 + w) + wave * 0.6 * Math.sin(t * 5 + w * 2)); return at(Math.max(0.004, Math.min(0.99, s + Math.cos(t) * rs * r)), a + Math.sin(t) * ra * r, 0.003); }, () => c, { loop: true, flip: true, uv: (i, j) => { const t = (j / n) * TAU, r = 1 - i / m; return [s + Math.cos(t) * rs * r, (a + Math.sin(t) * ra * r) / TAU]; } }); },
    spine: (s, a, h, r, c, lean = 0.3) => { const p = at(s, a, -0.003), m = unit(add(normal(s, a), [0, 0, lean])); g.tube([p, add(p, m, h)], [r, 0.0008], hand ? 5 : 3, (t) => mix(mix(back, belly, 0.3), c, t * 1.4)); },
  };
  // --- body ---
  const E = 0.0022, bands = Q.cuts && !tiny && (near || Q.cuts.length < 7) ? Q.cuts : [], rings = (tiny && !eel ? [0.004, 0.14, 0.36, 0.68, 1] : q === 1 && !eel ? [0, 0.04, 0.12, 0.22, 0.36, 0.52, 0.7, 0.86, 1] : near ? (eel ? Array.from({ length: 27 }, (_, i) => (i < 6 ? [0, 0.01, 0.026, 0.05, 0.08, 0.115][i] : 0.115 + ((i - 5) / 21) * 0.885)) : [0, 0.014, 0.04, 0.08, 0.125, 0.175, 0.222, 0.25, 0.31, 0.385, 0.465, 0.55, 0.635, 0.72, 0.805, 0.885, 0.95, 1]) : eel ? [0, 0.03, 0.1, 0.28, 0.46, 0.64, 0.82, 1] : [0, 0.05, 0.17, 0.36, 0.58, 0.8, 1]).filter((s, i) => (!bands.length || !bands.some((c) => Math.abs(c - s) < 0.014)) && !(eel && q === 1 && i > 6 && i % 2));
  for (const c of bands) rings.push(c - E, c + E); rings.sort((x, y) => x - y);
  const seg = hand ? 14 : near ? 8 : tiny ? 4 : 6, seams = near ? (Q.seams ?? []) : [], half = Array.from({ length: seg / 2 + 1 }, (_, i) => (i / (seg / 2)) * PI).filter((a) => !seams.some((c) => Math.abs(c - a) < 0.09)); for (const c of seams) half.push(c - 0.014, c + 0.014); half.sort((x, y) => x - y);
  const ang = [...half, ...half.slice(1, -1).reverse().map((a) => TAU - a)];
  const skin = (s: number, a0: number): Col => {
    const a = a0 > PI ? TAU - a0 : a0, y = Math.cos(a), flank = mix(back, belly, 0.42);
    let c = y > 0.1 ? mix(flank, back, ss(0.1, 0.72, y)) : mix(flank, belly, ss(0.1, -0.5, y)); c = mul(c, 0.94 + 0.08 * Math.sin(s * 11 + a * 3)); c = mix(c, mul(back, 0.72), ss(0.82, 1, y) * 0.55); if (sp.marks === 'glow') c = mix(c, mul(back, 0.6), 0.15); if (Q.paint && (near || !(sp.marks === 'stripes' && Q.seams))) c = Q.paint(s, a, c, k);
    return mul(c, 1 - 0.12 * ss(0.03, 0, s));
  };
  g.as(K.scale); g.grid(rings.length - 1, ang.length, (i, j) => raw(rings[i], ang[j]), (i, j) => skin(rings[i], ang[j % ang.length]), { loop: true, uv: (i, j) => [rings[i], (j === ang.length ? TAU : ang[j]) / TAU] });
  // --- fins ---
  const rim = rgb(Q.rim ?? 0xffffff), F = (which: string) => (u: number, v: number): Col => { let c = mix(mix(back, finC, 0.45 + v * 0.55), rim, v > 0.95 ? (Q.rim ? 0.75 : 0.25) : 0); if (Q.finPaint) c = Q.finPaint(u, v, c, which); return c; };
  const rows = hand ? 2 : 1, one = !hand; g.as(K.fin);
  const sail = (d: FinSpec, dir: 1 | -1, which: string) => {
    const n = near ? Math.round((d.n ?? Math.max(6, Math.round((d.b - d.a) * 20))) * (hand ? 1 : 0.5)) : Math.max(2, Math.round((d.n ?? 4) / 4)), h = curve(d.h.map((_, i) => i / (d.h.length - 1)), d.h), base: P3[] = [], edge: P3[] = [];
    for (let i = 0; i <= n; i++) { const u = i / n, s = d.a + (d.b - d.a) * u, p = raw(s, dir > 0 ? 0 : PI), H = h(near ? u : Math.min(0.96, Math.max(0.12, u))) * (1 - (d.spiky && hand ? d.spiky * (i % 2) : 0)); base.push([0, p[1] - dir * 0.008 * sz, p[2]]); edge.push([0, p[1] + dir * H, p[2] + H * (d.lean ?? 0.3) * (0.5 + u * 0.7)]); }
    g.fin(base, edge, [1, 0, 0], { rows, one, th: 0.007 * sz, rays: n, c: F(which), w: (_u, v) => v * 0.6 });
  };
  for (const d of b.dorsal) sail(d, 1, 'dorsal'); for (const d of b.anal) sail(d, -1, 'anal');
  if (b.tail !== 'none') { const e = tailEdge(b.tail, b.tailH, TL + 0.02, (top(1) - bot(1)) * 0.46, hand ? 14 : near ? 8 : tiny ? 2 : 4), y = (top(1) + bot(1)) / 2, z = -0.5 + b.len - 0.02; for (const p of [...e.base, ...e.edge]) { p[1] += y; p[2] += z; } g.fin(e.base, e.edge, [1, 0, 0], { rows: hand ? 3 : 1, one, th: wid(1) * 0.8, rays: 12, c: F('tail'), w: (_u, v) => v * 0.4 }); }
  if (near) for (const a of [1, -1]) {
    const [L, W] = b.pec; if (L) { // side fins: a fan that stands off the body
      const s = eel ? 0.1 : 0.285, where = sp.body === 'flat' ? 1.45 : 1.85, r = raw(s, where * a), m = normal(s, where * a), out = sp.body === 'flat' ? 0.95 : 0.6, n = hand ? 7 : 4, base: P3[] = [], edge: P3[] = [];
      for (let i = 0; i <= n; i++) { const u = i / n, f = (u - 0.5) * 1.35, l = L * (0.72 + 0.28 * Math.sin(PI * (u * 0.8 + 0.2))); base.push(add(r, [m[0] * -0.006, (0.5 - u) * W * 0.55, (u - 0.5) * W * 0.25])); edge.push(add(r, [a * l * out * Math.cos(f * 0.6), (0.5 - u) * W * 1.9 - l * 0.18, l * Math.sqrt(1 - out * out * 0.75) + Math.cos(f) * L * 0.06])); }
      g.fin(base, edge, [a * 0.6, 0.35, -0.7], { rows: hand ? 2 : 1, one, th: 0.005, rays: 7, c: F('pec'), w: (_u, v) => v, id: [1, a] });
    }
    if (b.belly) { const s = 0.33, l = b.belly, p = raw(s, a * 2.75), n = 3, base: P3[] = [], edge: P3[] = []; for (let i = 0; i <= n; i++) { const u = i / n; base.push(add(p, [0, 0.006, u * 0.045])); edge.push(add(p, [a * l * 0.22, -l * (0.8 - u * 0.5), l * (0.45 + u * 0.35)])); } g.fin(base, edge, [a, -0.2, 0], { rows, one, th: 0.005, rays: 4, c: F('belly'), w: (_u, v) => v * 0.6, id: [1, a] }); }
  }
  // --- face ---
  const e = b.eye, iris = mix(mix(finC, rgb(0xffd870), 0.55), WHITE, 0.1);
  for (const a of [1, -1]) {
    const p = at(e.s, e.a * a, -e.r * 0.12), m = unit(add(normal(e.s, e.a * a), [a * 0.55, 0.1, -0.12])), r = e.r; g.as(K.eye);
    if (tiny) { g.knob(p, m, [[r * 1.15, 0.003, DARK], [0.001, r * 0.6, DARK]], 4); continue; }
    if (!near) { g.knob(p, m, [[r * 1.3, 0.002, mix(iris, WHITE, 0.35)], [r * 0.75, r * 0.5, DARK], [0.001, r * 0.6, DARK]], 5); continue; }
    if (!hand) { g.knob(p, m, [[r * 1.12, 0, mix(iris, WHITE, 0.5)], [r * 0.92, r * 0.42, iris], [r * 0.64, r * 0.6, DARK], [0.0005, r * 0.72, DARK]], 7); g.knob(add(add(p, m, r * 0.72), [0, r * 0.3, -r * 0.24]), m, [[0.24 * r, 0, WHITE, 0.55], [0.0004, r * 0.05, WHITE, 0.55]], 4); continue; }
    g.knob(p, m, [[r * 1.16, -r * 0.1, mul(mix(back, belly, 0.3), 0.55)], [r * 1.04, r * 0.24, mix(iris, WHITE, 0.55)], [r * 0.9, r * 0.44, iris], [r * 0.66, r * 0.6, mul(iris, 0.72)], [r * 0.62, r * 0.615, DARK], [r * 0.3, r * 0.7, DARK], [0.0005, r * 0.72, DARK]], 14);
    const u = unit(cross([0, 1, 0], m)), w = cross(m, u), hi = (x: number, y: number, q: number, l: number) => g.knob(add(add(add(p, m, r * l), u, x * r), w, y * r), m, [[q * r, 0, WHITE, 0.55], [0.0004, q * r * 0.25, WHITE, 0.55]], 7); hi(a * 0.24, 0.3, 0.22, 0.64); hi(-a * 0.22, -0.26, 0.1, 0.69);
  }
  g.as(K.scale);
  if (near) { const n = hand ? 8 : 4, lip = mul(mix(back, belly, 0.35), 0.42), P: P3[] = [], N: P3[] = []; for (let i = -n; i <= n; i++) { const [s, a0] = lips(Math.max(0.03, Math.abs(i) / n)), a = (i < 0 ? -1 : 1) * a0; if (i) { P.push(at(s, a, 0.0035 * sz)); N.push(normal(s, a)); } } g.line(P, N, (t) => 0.0065 * (eel ? 0.3 : 1) * (0.3 + 0.7 * Math.sin(PI * (0.08 + t * 0.84))), lip); if (!eel && sp.name !== 'Moonlit Sailfish') k.draw([[0.19, 0.72], [0.226, 1.05], [0.24, 1.5], [0.228, 1.95], [0.19, 2.4]], 0.005, mul(mix(back, belly, 0.3), 0.55)); }
  Q.more?.(k); return g.build();
}
/** See-through, with a row of lamps and eight short arms. Swims backwards, like all squid. */
function glassSquid(g: Skin, near: boolean, [back, belly, mark, finC]: Col[]) {
  const n = near ? 14 : 5, seg = near ? 12 : 6, R = curve([0, 0.03, 0.12, 0.3, 0.55, 0.8, 0.92, 1], [0.004, 0.022, 0.05, 0.078, 0.084, 0.07, 0.058, 0.05]); g.as(K.wet);
  g.grid(n, seg, (i, j) => { const s = i / n, a = (j / seg) * TAU, r = R(s); return [Math.sin(a) * r, Math.cos(a) * r * 0.9, -0.5 + s * 0.52]; }, (i, j) => { const y = Math.cos((j / seg) * TAU), s = i / n; return mix(mix(belly, back, 0.35 + 0.4 * y), mark, 0.18 * Math.max(0, Math.sin(s * 26))); }, { loop: true, glow: (i) => 0.06 + 0.1 * Math.max(0, Math.sin((i / n) * 26)), uv: (i, j) => [i / n, j / seg] });
  g.ball(0, 0, 0.055, 0.05, 0.046, 0.05, (p) => mix(back, belly, 0.5 - p[1] * 0.5), near ? 6 : 3, seg); g.as(K.fin);
  for (const a of [1, -1]) { const m = near ? 7 : 2, base: P3[] = [], edge: P3[] = []; for (let i = 0; i <= m; i++) { const u = i / m, s = 0.04 + u * 0.44, r = R(s); base.push([a * r * 0.9, 0.012, -0.5 + s * 0.52]); edge.push([a * (r * 0.9 + 0.13 * Math.sin(PI * Math.pow(u, 0.8))), 0.02, -0.5 + s * 0.52 + 0.02]); } g.fin(base, edge, [0, 1, 0], { rows: near ? 2 : 1, one: !near, th: 0.006, rays: 9, c: (_u, v) => mix(back, finC, v), w: (_u, v) => v, id: [1, a] }); }
  g.as(K.wet); const arms = near ? 8 : 4; for (let i = 0; i < arms; i++) { const a = (i / arms) * TAU + 0.39, l = i === 2 || i === 6 ? 0.42 : 0.3, x = Math.sin(a), y = Math.cos(a), m = near ? 6 : 2; g.tube(Array.from({ length: m + 1 }, (_, j) => { const t = j / m, w = 0.03 + 0.035 * Math.sin(t * 2.4); return [x * w, y * w, 0.085 + t * l] as P3; }), Array.from({ length: m + 1 }, (_, j) => 0.013 * (1 - 0.86 * (j / m))), near ? 5 : 3, (t) => mix(belly, mark, t * 0.8), { glow: (t) => t * t * 0.7, ani: (t) => [t * 0.7, 0, 0] }); }
  for (const a of [1, -1]) { const p: P3 = [a * 0.046, 0.006, 0.055], r = 0.034; g.as(K.eye); if (!near) { g.knob(p, [a, 0.1, 0], [[r * 1.2, 0, belly], [r * 0.7, r * 0.5, DARK], [0.001, r * 0.6, DARK]], 5); continue; } g.knob(p, [a, 0.15, -0.1], [[r * 1.15, -0.004, back], [r, r * 0.3, WHITE], [r * 0.85, r * 0.5, mark], [r * 0.6, r * 0.62, mul(mark, 0.6)], [r * 0.56, r * 0.64, DARK], [0.0005, r * 0.74, DARK]], 14); g.knob([p[0] + a * r * 0.68, p[1] + r * 0.3, p[2] - r * 0.25], [a, 0.1, 0], [[r * 0.22, 0, WHITE, 0.6], [0.0004, 0.002, WHITE, 0.6]], 7); }
  g.as(K.wet); const q = near ? 7 : 3; for (const a of [1, -1]) for (let i = 0; i < q; i++) { const s = 0.2 + (i / q) * 0.78, r = R(s); g.knob([a * r * 0.86, -r * 0.42, -0.5 + s * 0.52], [a * 0.85, -0.5, 0], [[0.0085, 0, mark, 1], [0.0005, 0.005, WHITE, 1]], near ? 7 : 4); } return g.build();
}
const cache: Record<string, THREE.BufferGeometry> = {}, get = (id: number, q: number) => (cache[id + '.' + q] ??= make(id, q));
/** Model of one species, 1 unit long, nose towards -z, centred. Vertex colour alpha = glow. Cached. Made to be held in the hand. */
export const speciesGeo = (id: number): THREE.BufferGeometry => get(id, 2);
/** The same fish with a third of the detail, for the ones that swim past. */
export const speciesMid = (id: number): THREE.BufferGeometry => get(id, 1);
/** Small groups: 130 to 270 triangles. All but the hand model have one-sided fins and need a double-sided material. */
export const speciesLod = (id: number): THREE.BufferGeometry => get(id, 0);
/** Fifty triangles, for clouds of hundreds. */
export const speciesTiny = (id: number): THREE.BufferGeometry => get(id, SPECIES[id].body === 'squid' || SPECIES[id].body === 'eel' ? 0 : -1);
