import * as THREE from 'three';
import { Bind, Sculpt, V3 } from './sculpt';
import { arm, B, Figure, joints, leg, Side } from './rig';
import { PLAIN, Recipe, WIDER } from './people/assemble';
import type { Dye, Feel } from './people/skin';

/**
 * Drifters: what the sea makes of a wreck. Twisted roots for a spine, branches for ribs, a stolen lantern where the
 * heart should be. Five kinds: 0 rags, 1 diver, 2 brute, 3 gunner, 4 captain. Their bodies are sculpted in
 * tools/sculpt/parts/drift.ts and driftwear.ts and arrive as the set 'drifter'; until then a plain stand-in walks about.
 */
const kind = (v: number) => (v === 5 ? 5 : ((v % 5) + 5) % 5), GREEN = 0x7affb0, EMBER = 0xff8a5a, MORN = 0xffc860;
export const isCaptain = (v: number) => kind(v) >= 4;
export const glowOf = (v: number) => (kind(v) === 5 ? MORN : isCaptain(v) ? EMBER : GREEN);
const lin = (h: number) => new THREE.Color().setHex(h, THREE.LinearSRGBColorSpace).convertSRGBToLinear(), dye = (h: number, feel: Feel, k = 1, glow = 0): Dye => ({ c: lin(h).multiplyScalar(k), feel, glow });
/** What differs: wood, its wet side, growth, cloth, iron, rust and how broad they are. */
const KINDS = [
  { parts: ['drift.skull', 'drift.splint', 'drift.skirt', 'drift.rags'], wood: 0xb5a78f, wet: 0x54463a, moss: 0x6a7a44, cloth: 0xb9ab8e, stain: 0x6b5f4b, metal: 0x6a625a, rust: 0x7a4a30, fat: 0 },
  { parts: ['drift.helm', 'drift.skirt'], wood: 0xa2a394, wet: 0x465048, moss: 0x4f7550, cloth: 0x8c9488, stain: 0x46524e, metal: 0xb0743f, rust: 0x5d8a78, fat: 0.45 },
  { parts: ['drift.stump', 'drift.yoke', 'drift.hoops', 'drift.skirt'], wood: 0xa08a6c, wet: 0x4b3a2a, moss: 0x6f8f3a, cloth: 0x8a7a5e, stain: 0x54452f, metal: 0x6e6a66, rust: 0x7e4a2e, fat: 3 },
  { parts: ['drift.skull', 'drift.gun', 'drift.skirt'], wood: 0xa39c8c, wet: 0x4a4440, moss: 0x66704a, cloth: 0x7f6a5c, stain: 0x45362f, metal: 0x857c70, rust: 0x80492c, fat: -0.5 },
  { parts: ['drift.skull', 'drift.crown', 'drift.coat', 'drift.cuff'], wood: 0x988778, wet: 0x43342f, moss: 0x5f6a48, cloth: 0xa59a86, stain: 0x5a4c3e, metal: 0xd8a552, rust: 0x8f4a28, fat: 0.25 },
  // Captain Halcyon Reed: bleached by three hundred years of moonlight, and she still keeps her coat brushed
  { parts: ['drift.skull', 'drift.crown', 'drift.coat', 'drift.cuff'], wood: 0xe6dcc4, wet: 0x6f7f8c, moss: 0xe8b04a, cloth: 0xb02f3e, stain: 0x4a1a2c, metal: 0xffc860, rust: 0xd89a3c, fat: -0.5 },
];
export function driftRecipe(v: number): Recipe { const k = kind(v), o = KINDS[k], cap = k >= 4; return {
  sets: ['drifter'], parts: ['drift.trunk', 'drift.heart', 'drift.arm', 'drift.leg', ...o.parts], shape: { ...PLAIN, fat: o.fat }, mood: 0,
  dyes: { main: dye(o.wood, 'dull', 0.82), lining: dye(o.wet, 'leather', 0.75), trim: dye(o.moss, 'dull', 0.7), shirt: dye(o.cloth, 'cloth', 0.75), metal: dye(o.metal, 'brass'), leather: dye(o.rust, 'dull', 0.85), thread: dye(0xb89c6a, 'cloth', 0.8), white: dye(0xcfc4a8, 'shell', 0.8), glow: dye(glowOf(v), 'dull', 0.9, 2.1),
    extra1: dye(k === 1 ? o.rust : 0xd9744e, 'dull', k === 1 ? 0.9 : 0.95), extra2: dye(0xc2a05c, 'cloth', 0.7), leather2: dye(cap ? 0x3c3533 : 0x3f3229, 'leather'), sash: dye(0x7d2f33, 'cloth', 0.85) } }; }

const J = (fat: number) => { const sx = 0.215 + WIDER({ fat }); return joints({ hips: [0, 0.88, 0], waist: [0, 0.98, 0.02], chest: [0, 1.14, 0.05], head: [0, 1.4, 0.03], sho: [sx, 1.335, 0.02], elb: [sx, 1.05, 0.02], wri: [sx, 0.785, 0.02], knu: [sx, 0.7, 0.02], tail: [0.07, 0.94, 0.09], plume: [0, 1.72, 0.06], beard: [0, 1.47, -0.13], swing: [0, 1.36, 0.03], jaw: [0, 1.53, -0.01], eye: [0.056, 1.6, -0.115] }); };
/** Joints, and the few hundred triangles you see until the real one has been fetched. */
export function drifter(v: number): Figure { const o = KINDS[kind(v)], j = J(o.fat); let g: THREE.BufferGeometry | null = null; const make = () => (g ??= standIn(v, j)); return { near: make, far: make, j, swingOn: 'chest', beardOn: 'jaw', plumeUp: true }; }
function standIn(v: number, j: ReturnType<typeof J>) {
  const g = new Sculpt(0.5), o = KINDS[kind(v)], at = (b: number): Bind => [b, b, 0], wood = () => g.mat('wood', 3).color(o.wood); wood(); g.tube([[0, 0.84, 0.05], [0.01, 1.0, 0.07], [0, 1.2, 0.07], [0, 1.44, 0.04]], [0.06, 0.05, 0.05, 0.05], 6, { bind: (i) => at([B.hips, B.waist, B.chest, B.chest][i]) }); g.tube([[-0.23, 1.32, 0.01], [0, 1.37, 0.06], [0.23, 1.32, 0.01]], [0.05, 0.05, 0.05], 6, { bind: () => at(B.chest) }); g.bone(B.hips).ball(0, 0.9, 0, 0.16, 0.06, 0.1, 8);
  for (const y of [1.06, 1.18, 1.29]) for (const s of [-1, 1]) g.tube([[0, y + 0.02, 0.1], [s * 0.17, y, 0.04], [s * 0.15, y - 0.04, -0.1], [s * 0.06, y - 0.05, -0.14]], [0.018, 0.018, 0.016, 0.01], 4, { bind: () => at(B.chest) });
  for (const s of [-1, 1] as Side[]) { const a = arm(s), l = leg(s), x = s * j.sho[0], X = s * 0.092, P = (px: number, y: number, z = 0.02): V3 => [px, y, z]; g.tube([P(x, 1.35), P(x, 1.2), P(x, 1.05), P(x, 0.9), P(x, 0.78), P(x, 0.6)], [0.05, 0.045, 0.036, 0.04, 0.03, 0.016], 5, { bind: (i) => at([a.u, a.u, a.f, a.f, a.h, a.h][i]) }); g.tube([P(X, 0.9, 0), P(X, 0.7, 0), P(X, 0.475, 0), P(X, 0.28, 0), P(X, 0.05, 0), P(X, 0.02, -0.14)], [0.06, 0.06, 0.045, 0.045, 0.045, 0.02], 5, { bind: (i) => at([l.t, l.t, l.s, l.s, l.f, l.f][i]) }); }
  if (kind(v) === 1) g.mat('metal', 3).color(o.metal); g.bone(B.head).ball(0, 1.6, -0.01, 0.1, 0.14, 0.12, 8); g.mat('plain', 1).color(glowOf(v), 1); for (const s of [-1, 1]) g.ball(s * 0.044, 1.6, -0.115, 0.017, 0.015, 0.015, 5); g.bone(B.swing).ball(0, 1.14, -0.03, 0.055, 0.07, 0.055, 7);
  return g.build(true); }
