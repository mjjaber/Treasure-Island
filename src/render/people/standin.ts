import * as THREE from 'three';
import { arm, B, Figure, Joints, leg, Side } from '../rig';
import { Bind, Sculpt, V3 } from '../sculpt';
import type { Recipe } from './assemble';

/**
 * Who you see for the second or two before the baked people have been fetched: the same height, colours and joints,
 * a few hundred triangles, just eyes and a nose.
 */
export function standIn(r: Recipe, j: Joints): Figure {
  let g: THREE.BufferGeometry | null = null; const make = () => (g ??= build(r, j)); return { near: make, far: make, j, beardOn: 'chest' };
}
function build(r: Recipe, j: Joints) {
  const g = new Sculpt(0.7), hex = (k: keyof Recipe['dyes']) => r.dyes[k]!.c.clone().convertLinearToSRGB().getHex(THREE.LinearSRGBColorSpace) /* as it is: turned into screen colours once, not twice */, f = 1 + r.shape.fat * 0.08, at = (b: number): Bind => [b, b, 0];
  g.mat('plain', 1, 'skin').color(hex('skin')).bone(B.head).ball(0, 1.655, -0.005, 0.088, 0.135, 0.11, 10); g.ball(0, 1.635, -0.112, 0.014, 0.024, 0.02, 6); g.color(0x21160f); for (const s of [-1, 1]) g.ball(s * 0.034, 1.66, -0.107, 0.011, 0.009, 0.006, 6); g.color(hex('skin')).loft([{ y: 1.4, x: 0.06, b: at(B.chest) }, { y: 1.55, x: 0.056, b: at(B.head) }], 7); g.mat('plain', 1, 'hair').color(hex('hair')).ball(0, 1.71, 0.018, 0.098, 0.1, 0.115, 9);
  g.mat('cloth', 9).color(hex('main')).loft([{ y: 0.94, x: 0.15 * f, z: 0.115 * f, b: at(B.hips) }, { y: 1.08, x: 0.145 * f, z: 0.115 * f, b: at(B.waist) }, { y: 1.26, x: 0.175 * f, z: 0.125 * f, b: at(B.chest) }, { y: 1.38, x: 0.165 * f, z: 0.11 * f, b: at(B.chest) }, { y: 1.45, x: 0.065, z: 0.065, b: at(B.chest) }], 12); g.color(hex('pants')).loft([{ y: 0.84, x: 0.05, b: at(B.hips) }, { y: 0.88, x: 0.15 * f, z: 0.115 * f, b: at(B.hips) }, { y: 0.97, x: 0.15 * f, z: 0.115 * f, b: at(B.hips) }], 12);
  for (const s of [-1, 1] as Side[]) { const a = arm(s), l = leg(s), x = s * j.sho[0], X = s * j.thi[0], P = (px: number, y: number, z = 0.01): V3 => [px, y, z]; g.mat('cloth', 9).color(hex('shirt')).bone(B.chest).ball(x * 0.82, 1.375, 0.01, 0.075 * f, 0.062, 0.066, 7); /* a shoulder, or a raised arm floats */ g.mat('cloth', 9).color(hex('shirt')).tube([P(x * 0.86, 1.4), P(x, 1.33), P(x, 1.2), P(x, j.elb[1]), P(x, 1.0)], [0.055, 0.064 * f, 0.056 * f, 0.05 * f, 0.048 * f], 7, { bind: (i) => [a.u, a.f, [0, 0, 0, 0.5, 1][i]] }); g.mat('plain', 1, 'skin').color(hex('skin')).tube([P(x, 1.02), P(x, j.wri[1]), P(x, 0.8), P(x, 0.7)], [0.042, 0.03, [0.026, 0.045], [0.014, 0.03]], 6, { up: [0, 0, 1], bind: (i) => at(i < 1 ? a.f : a.h) });
    g.mat('cloth', 9).color(hex('pants')).tube([P(X, 0.9), P(X, 0.75), P(X, j.kne[1]), P(X, 0.36)], [0.09 * f, 0.088 * f, 0.064 * f, 0.062 * f], 8, { bind: (i) => [l.t, l.s, [0, 0, 0.5, 1][i]] }); g.mat('plain', 1, 'leather').color(hex('boots')).tube([P(X, 0.4), P(X, 0.22), P(X, 0.07)], [0.07, 0.056, 0.05], 8, { bind: (i) => [l.s, l.f, i === 2 ? 0.7 : 0] }); g.bone(l.f).ball(X, 0.045, -0.05, 0.05, 0.045, 0.13, 8); }
  return g.build(true);
}
