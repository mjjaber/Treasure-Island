import * as THREE from 'three';
import { Rng } from '../core/rng';
import { GB } from './geo';
import type { Move } from './critter';
import { add, Col, curve, K, loft, mix, mul, P3, path, rgb, Skin, ss, steps, unit } from './skin';

/** Models of the large and the curious: turtles, rays, dolphins, whales and the small folk of the sea floor. Built when first needed. */
const PI = Math.PI, TAU = PI * 2, WHITE: Col = [1, 1, 1], INK = rgb(0x1a1e2a);

// ---------------------------------------------------------------- sea turtle: 1 unit nose to tail, front flippers 1.5 across
function turtle() {
  const g = new Skin(), skin = rgb(0x6f8f5a), pale = rgb(0xefe6b8), shellA = rgb(0x9a5a2c), shellB = rgb(0xd89a4a), belly = rgb(0xf6e6ae);
  const rim = (a: number) => { const s = Math.sin(a), c = Math.cos(a); return [s * 0.265 * (1 - 0.1 * c), c > 0 ? c * 0.36 * (1 - 0.1 * s * s) : c * 0.3] as const; }; // a = 0 points to the tail
  const shell = (r: number, a: number, top: boolean): P3 => { const [x, z] = rim(a), q = Math.sqrt(Math.max(0, 1 - r * r)); return [x * r, top ? 0.035 + q * 0.135 * (1 + 0.1 * Math.cos(a) * r * -1) - 0.02 * ss(0.85, 1, r) : 0.03 - q * 0.075, z * r + 0.02]; };
  const R = [0.02, 0.2, 0.38, 0.55, 0.7, 0.82, 0.92, 1];
  g.as(K.scute).grid(R.length - 1, 22, (i, j) => shell(R[i], (j / 22) * TAU, true), (i) => mix(shellB, shellA, ss(0.1, 1, R[i]) * 0.75), { loop: true, uv: (i, j) => { const p = shell(R[i], (j / 22) * TAU, true); return [p[0], p[2]]; } });
  const B = [0.02, 0.4, 0.75, 0.93, 1]; g.as(K.mosaic).grid(B.length - 1, 22, (i, j) => shell(B[i], (j / 22) * TAU, false), (i) => mix(belly, mul(belly, 0.72), ss(0.6, 1, B[i])), { loop: true, flip: true, uv: (i, j) => [B[i] * 0.5, j / 22] });
  g.as(K.shell).grid(22, 3, (i, j) => { const a = (i / 22) * TAU, p = shell(1, a, true), k = [0, 1.06, 1.06, 0.98][j], saw = 1 + 0.02 * (i % 2); return [p[0] * (j ? k * saw : 1), [0.032, 0.03, 0.008, 0.006][j], (p[2] - 0.02) * (j ? k * saw : 1) + 0.02]; }, (i, j) => (j < 2 ? mix(shellA, shellB, i % 2 ? 0.55 : 0.1) : belly), { flip: true }); // rim plates
  // head and neck
  const hx: [number, number, number] = [0.7, -1, 0], H = loft(g.as(K.mosaic), { st: [0, 0.05, 0.16, 0.34, 0.52, 0.7, 1], top: [0.018, 0.042, 0.072, 0.088, 0.078, 0.06, 0.06], bot: [0.004, -0.018, -0.034, -0.04, -0.042, -0.05, -0.06], wid: [0.008, 0.03, 0.05, 0.063, 0.058, 0.052, 0.07], z0: -0.535, len: 0.28 }, [0, 0.03, 0.09, 0.18, 0.3, 0.44, 0.6, 0.8, 1], 12, (s, a) => mix(mix(skin, mul(skin, 0.7), ss(0.9, 0.1, a) * ss(0.7, 0.2, s)), pale, ss(1.5, 2.3, a)), { ani: (s) => [1 - s, -1, 0], us: 0.6 });
  g.limb = hx; H.draw([[0.02, 2.0], [0.1, 1.95], [0.22, 1.8], [0.3, 1.72]], 0.004, mul(skin, 0.35)); for (const a of [1, -1]) g.eye(H.at(0.24, a * 1.18, -0.002), [a, 0.35, -0.3], 0.021, rgb(0x6a4a20), mul(pale, 0.8), { fine: true });
  g.limb = [0, 0, 0];
  // front flippers: long wings with a cream edge and dark mosaic
  const fl = (u: number, v: number): Col => mix(mix(mul(skin, 0.82), skin, v), pale, Math.max(ss(0.72, 1, v), ss(0.12, 0, v), ss(0.92, 1, u)) * 0.8);
  for (const s of [1, -1]) {
    g.as(K.mosaic); const n = 9, lead = path([[0.15 * s, 0.005, -0.235], [0.32 * s, 0, -0.315], [0.5 * s, -0.01, -0.285], [0.66 * s, -0.02, -0.17], [0.765 * s, -0.03, -0.01]], n + 1), trail = path([[0.19 * s, 0, -0.1], [0.3 * s, -0.005, -0.17], [0.44 * s, -0.012, -0.155], [0.6 * s, -0.022, -0.075], [0.757 * s, -0.03, 0.005]], n + 1);
    g.fin(lead, trail, [0, 1, 0], { rows: 4, th: 0.02, lens: true, body: (u) => 1.25 - u * 0.85, rays: 1.6, c: fl, w: (u) => u, id: [1, s] });
    const l2 = path([[0.13 * s, 0.0, 0.2], [0.22 * s, -0.01, 0.27], [0.27 * s, -0.018, 0.375]], 6), t2 = path([[0.06 * s, 0, 0.27], [0.12 * s, -0.01, 0.345], [0.235 * s, -0.018, 0.405]], 6); g.fin(l2, t2, [0, 1, 0], { rows: 3, th: 0.016, lens: true, body: (u) => 1.2 - u * 0.7, rays: 0.8, c: fl, w: (u) => u, id: [2, s] });
  }
  g.tube([[0, 0.005, 0.32], [0, 0, 0.4], [0, -0.01, 0.455]], [0.032, 0.018, 0.002], 6, () => mix(skin, pale, 0.3)); return g.build();
}

// ---------------------------------------------------------------- rays: half span 1, nose near z = -0.4
interface RaySpec { lead: P3[]; /** trailing edge as [x, _, z] */ trail: P3[]; thick: number; top: (x: number, v: number) => Col; under: (x: number, v: number) => Col; kind: number; }
function wings(g: Skin, r: RaySpec) {
  const lx = r.lead.map((p) => p[0]), L = curve(lx, r.lead.map((p) => p[2])), T = curve(r.trail.map((p) => p[0]), r.trail.map((p) => p[2])), X = [-1, -0.94, -0.84, -0.7, -0.55, -0.4, -0.27, -0.17, -0.08, 0, 0.08, 0.17, 0.27, 0.4, 0.55, 0.7, 0.84, 0.94, 1], V = [0, 0.08, 0.22, 0.42, 0.64, 0.84, 1];
  for (const up of [1, -1]) g.as(up > 0 ? r.kind : K.wet).grid(X.length - 1, V.length - 1, (i, j) => { const x = X[i], a = Math.abs(x), v = V[j], h = r.thick * (Math.pow(1 - a, 1.5) * 0.9 + 0.07 * (1 - a * a) + 0.015) * Math.sin(PI * Math.pow(v, 0.62)) * (1 + 0.9 * ss(0.3, 0, a)); return [x, up > 0 ? h : -h * 0.62, L(a) + (T(a) - L(a)) * v]; }, (i, j) => (up > 0 ? r.top : r.under)(X[i], V[j]), { flip: up > 0, uv: (i, j) => [X[i], L(Math.abs(X[i])) + (T(Math.abs(X[i])) - L(Math.abs(X[i]))) * V[j]] });
}
const whip = (g: Skin, z0: number, len: number, r: number, c: Col, e: Col) => g.as(K.wet).tube(steps(0, 1, 9).map((t) => [0, 0.01 - t * 0.02, z0 + t * len] as P3), steps(0, 1, 9).map((t) => r * Math.pow(1 - t, 0.8) + 0.0015), 5, (t) => mix(c, e, t), { ani: (t) => [t, 0, 0] });
function manta() {
  const g = new Skin(), back = rgb(0x24364e), pale = rgb(0xdfe9f0), mid = rgb(0x5a7488);
  const lead: P3[] = [[0, 0, -0.345], [0.13, 0, -0.35], [0.22, 0, -0.29], [0.4, 0, -0.19], [0.62, 0, -0.085], [0.84, 0, 0.05], [1, 0, 0.215]], trail: P3[] = [[0, 0, 0.36], [0.07, 0, 0.34], [0.2, 0, 0.225], [0.45, 0, 0.15], [0.7, 0, 0.145], [0.88, 0, 0.185], [1, 0, 0.24]];
  wings(g, { lead, trail, thick: 0.1, kind: K.wet, top: (x, v) => { const a = Math.abs(x), chev = ss(0.1, 0.02, Math.abs(v - 0.3 - a * 0.55)) * ss(0.08, 0.16, a) * ss(0.52, 0.34, a); return mix(mix(back, mid, ss(0.72, 1, a) * 0.5 + ss(0.9, 1, v) * 0.3), pale, chev * 0.9); }, under: (x, v) => { const a = Math.abs(x); return mix(mix(pale, WHITE, 0.3), rgb(0x3c4c60), ss(0.62, 1, a) * 0.85 * ss(0.3, 1, v) + ss(0.06, 0, v) * 0.4); } });
  // mouth between two rolled horns, gill slits and dark spots underneath, each manta's signature
  g.as(K.wet).grid(8, 2, (i, j) => { const x = (i / 8 - 0.5) * 0.25; return [x, 0.018 - j * 0.02, -0.352 + 0.006 * j + Math.abs(x) * 0.06]; }, () => rgb(0x141a26), { flip: true });
  for (const s of [1, -1]) {
    g.tube(path([[0.135 * s, 0.006, -0.3], [0.15 * s, 0.006, -0.38], [0.148 * s, -0.008, -0.46], [0.118 * s, -0.03, -0.515]], 8), [[0.05, 0.03], [0.048, 0.024], [0.042, 0.02], [0.038, 0.018], [0.034, 0.016], [0.028, 0.013], [0.02, 0.01], [0.004, 0.003]], 7, (_t, a) => (Math.cos(a) > 0 ? back : mix(pale, back, 0.35)));
    g.eye([0.185 * s, 0.022, -0.275], [s, 0.35, -0.35], 0.017, rgb(0x2a2c34), mid); for (let i = 0; i < 5; i++) g.line(steps(0, 1, 4).map((t) => [s * (0.07 + 0.075 * t + i * 0.002), -0.056 + 0.014 * t, -0.16 + i * 0.05 - 0.02 * Math.sin(t * PI)] as P3), steps(0, 1, 4).map(() => [0, -1, 0] as P3), (t) => 0.007 * Math.sin(PI * (0.1 + 0.8 * t)), rgb(0x4a5a6c));
  }
  const r = new Rng(31); for (let i = 0; i < 9; i++) { const x = r.range(-0.2, 0.2), z = r.range(0.06, 0.2); g.knob([x, -0.047 + Math.abs(x) * 0.1 + z * 0.05, z], [0, -1, 0], [[r.range(0.012, 0.028), 0, back], [0.0005, 0.003, back]], 7); }
  g.as(K.fin).fin([[0, 0.04, 0.27], [0, 0.03, 0.36]], [[0, 0.085, 0.35], [0, 0.06, 0.385]], [1, 0, 0], { rows: 1, th: 0.008, c: () => back }); whip(g, 0.34, 0.72, 0.013, back, mid); return g.build();
}
function eagleRay() {
  const g = new Skin(), back = rgb(0x2c4a68), pale = rgb(0xeaf2f4), snout = rgb(0x46688a);
  const lead: P3[] = [[0, 0, -0.27], [0.1, 0, -0.26], [0.2, 0, -0.19], [0.45, 0, -0.09], [0.75, 0, 0.055], [1, 0, 0.2]], trail: P3[] = [[0, 0, 0.3], [0.1, 0, 0.27], [0.25, 0, 0.165], [0.5, 0, 0.115], [0.78, 0, 0.15], [1, 0, 0.225]];
  wings(g, { lead, trail, thick: 0.12, kind: K.spots, top: (x, v) => mix(back, mul(back, 0.75), ss(0.9, 1, v) * 0.4 + ss(0.6, 1, Math.abs(x)) * 0.3), under: (x) => mix(pale, rgb(0x5a7690), ss(0.75, 1, Math.abs(x)) * 0.7) });
  const H = loft(g.as(K.wet), { st: [0, 0.06, 0.2, 0.42, 0.7, 1], top: [0.006, 0.014, 0.035, 0.078, 0.094, 0.07], bot: [-0.006, -0.012, -0.02, -0.04, -0.05, -0.05], wid: [0.012, 0.045, 0.06, 0.088, 0.108, 0.1], z0: -0.455, len: 0.34 }, [0, 0.02, 0.07, 0.15, 0.27, 0.42, 0.6, 0.8, 1], 12, (s, a) => mix(mix(snout, back, ss(0.2, 0.5, s)), pale, ss(1.55, 2, a)));
  H.draw([[0.05, 2.3], [0.14, 2.2], [0.24, 2.1]], 0.005, mul(snout, 0.5)); for (const s of [1, -1]) g.eye(H.at(0.44, s * 1.25), [s, 0.3, -0.25], 0.021, rgb(0x3a3020), back, { fine: true });
  for (const s of [1, -1]) g.as(K.fin).fin([[0.02 * s, 0.01, 0.25], [0.085 * s, 0, 0.25]], [[0.03 * s, 0, 0.36], [0.1 * s, -0.01, 0.34]], [0, 1, 0], { rows: 2, th: 0.01, c: () => back }); whip(g, 0.28, 1.35, 0.016, back, rgb(0x16283c)); return g.build();
}

// ---------------------------------------------------------------- dolphins and whales: 1 unit long
/** Flat tail of a sea mammal. */
function flukes(g: Skin, z: number, y: number, half: number, len: number, c: (u: number, v: number) => Col, notch = 0.35) { const n = 14, base: P3[] = [], edge: P3[] = []; for (let i = 0; i <= n; i++) { const u = (i / n) * 2 - 1, a = Math.abs(u); base.push([half * u, y, z + len * (0.05 + 0.75 * Math.pow(a, 1.25))]); edge.push([half * u * 0.985, y, z + len * (0.55 + 0.33 * Math.pow(a, 1.6) + (1 - a) * 0.28 * ss(0, notch, a) - 0.12 * ss(notch, 0, a))]); } g.fin(base, edge, [0, 1, 0], { rows: 3, th: 0.012, lens: true, body: (u) => 1.5 - Math.abs(u * 2 - 1) * 1.2, c, w: () => 0 }); }
function dolphin() {
  const g = new Skin().as(K.wet), back = rgb(0x46586c), side = rgb(0x93a5b4), belly = rgb(0xeeeae2);
  const C = (s: number, a: number): Col => { const sw = a + 0.35 * Math.sin(s * 5.2 - 0.6); return mix(mix(back, side, ss(0.95, 1.25, sw)), belly, ss(1.55, 1.95, sw - 0.15 * Math.sin(s * 9))); };
  const D = loft(g, { st: [0, 0.03, 0.08, 0.118, 0.145, 0.2, 0.3, 0.44, 0.58, 0.72, 0.86, 0.95, 1], top: [0.004, 0.013, 0.018, 0.026, 0.056, 0.079, 0.094, 0.104, 0.094, 0.068, 0.038, 0.022, 0.016], bot: [-0.002, -0.011, -0.016, -0.022, -0.034, -0.058, -0.082, -0.092, -0.08, -0.056, -0.032, -0.02, -0.015], wid: [0.003, 0.012, 0.017, 0.022, 0.044, 0.068, 0.085, 0.089, 0.076, 0.05, 0.023, 0.012, 0.01], z0: -0.5, len: 0.9 }, [0, 0.01, 0.03, 0.07, 0.11, 0.128, 0.15, 0.18, 0.23, 0.3, 0.39, 0.48, 0.57, 0.66, 0.75, 0.84, 0.92, 1], 14, C);
  D.draw([[0.008, 1.9], [0.05, 1.75], [0.1, 1.72], [0.135, 1.85], [0.165, 1.72]], 0.004, mul(back, 0.45)); for (const s of [1, -1]) g.eye(D.at(0.178, s * 1.5, -0.001), [s, 0.1, -0.12], 0.012, rgb(0x3a2c20), mul(back, 0.6), { fine: true });
  const P = D.at(0.14, 0); g.knob(add(P, [0, 0.022, 0.045]), [0, 1, 0.05], [[0.008, 0, INK], [0.0005, 0.002, INK]], 7);
  const n = 7, base: P3[] = [], edge: P3[] = []; for (let i = 0; i <= n; i++) { const u = i / n, s = 0.46 + u * 0.16; base.push(add(D.at(s, 0), [0, -0.008, 0])); edge.push([0, 0.1 + 0.105 * Math.sin(Math.min(1, u * 1.5 + 0.02) * 1.57) * (1 - 0.72 * ss(0.5, 1, u)), -0.5 + s * 0.9 + 0.075 * Math.pow(Math.min(1, u * 1.3), 0.7) * (1 - 0.35 * u)]); } g.fin(base, edge, [1, 0, 0], { rows: 3, th: 0.013, c: () => mul(back, 0.85), w: () => 0 });
  for (const s of [1, -1]) { const q = D.at(0.27, s * 2.1), l = path([q, add(q, [0.055 * s, -0.045, 0.03]), add(q, [0.085 * s, -0.085, 0.105])], 6), t = path([add(q, [-0.004 * s, -0.004, 0.065]), add(q, [0.045 * s, -0.045, 0.085]), add(q, [0.084 * s, -0.084, 0.112])], 6); g.fin(l, t, [0.6 * s, 0.7, 0], { rows: 2, th: 0.011, lens: true, c: () => mul(back, 0.9), w: (u) => u, id: [1, s] }); }
  flukes(g, 0.375, 0, 0.145, 0.15, () => mul(back, 0.85)); return g.build();
}
function whale() {
  const g = new Skin().as(K.wet), back = rgb(0x2f4458), side = rgb(0x4f6c82), belly = rgb(0xe4e8e4), r = new Rng(8);
  const C = (s: number, a: number): Col => { const k = a + 0.2 * Math.sin(s * 8), pleat = a > 1.8 && s > 0.03 && s < 0.52 ? 0.5 + 0.5 * Math.cos(a * 46) : 1; return mul(mix(mix(back, side, ss(0.9, 1.6, k)), belly, ss(1.75, 2.15, k) * (s < 0.72 ? 1 : 1 - ss(0.72, 0.9, s))), 0.72 + 0.28 * pleat); };
  const W = loft(g, { st: [0, 0.02, 0.07, 0.15, 0.26, 0.38, 0.5, 0.63, 0.76, 0.88, 0.96, 1], top: [0.004, 0.018, 0.034, 0.055, 0.084, 0.1, 0.1, 0.082, 0.058, 0.034, 0.02, 0.015], bot: [-0.01, -0.03, -0.062, -0.094, -0.114, -0.112, -0.096, -0.072, -0.046, -0.026, -0.016, -0.013], wid: [0.008, 0.03, 0.057, 0.081, 0.1, 0.106, 0.098, 0.074, 0.045, 0.022, 0.012, 0.009], z0: -0.5, len: 0.9, sq: 0.94 }, [0, 0.008, 0.025, 0.055, 0.1, 0.15, 0.2, 0.26, 0.33, 0.4, 0.47, 0.54, 0.61, 0.68, 0.76, 0.84, 0.91, 0.96, 1], 34, C);
  W.draw([[0.012, 1.62], [0.06, 1.5], [0.12, 1.42], [0.18, 1.48], [0.215, 1.75]], 0.0035, mul(back, 0.4), { n: 14 }); for (const s of [1, -1]) g.eye(W.at(0.208, s * 1.42, -0.001), [s, -0.05, -0.1], 0.0075, rgb(0x6a4a2c), mul(side, 0.6), { fine: true });
  g.as(K.shell); for (let i = 0; i < 24; i++) { const s = 0.02 + r.next() * 0.16, a = (i % 2 ? 1 : -1) * r.range(0.1, 1.25), q = r.range(0.0035, 0.006); g.knob(W.at(s, a, -0.001), W.normal(s, a), [[q, 0, side], [q * 0.6, q * 0.5, side], [0.0004, q * 0.7, mix(side, WHITE, 0.2)]], 6); } // knobbly brow
  for (let i = 0; i < 26; i++) { const k = i < 12 ? 0.05 + r.next() * 0.05 : r.range(0.2, 0.8), s = k, a = i < 12 ? PI - r.range(0.3, 0.9) * (i % 2 ? 1 : -1) : r.range(-1.3, 1.3), q = r.range(0.003, 0.0055), c = rgb(0xd8d0bc); g.knob(W.at(s, a, -0.001), W.normal(s, a), [[q, 0, mul(c, 0.6)], [q * 0.55, q * 0.8, c], [q * 0.4, q * 0.8, c], [0.0004, q * 0.3, mul(c, 0.3)]], 6); } // barnacles
  g.as(K.wet); for (const [s, a, l] of [[0.42, 0.9, 0.05], [0.45, 0.95, 0.06], [0.6, 1.2, 0.05]]) W.draw([[s, a], [s + l * 0.5, a + 0.16], [s + l, a + 0.2]], 0.0016, mix(side, WHITE, 0.55)); // old scars
  const hole = W.at(0.17, 0); g.knob(add(hole, [0, -0.001, 0]), [0, 1, 0], [[0.012, 0, mul(back, 0.8)], [0.007, 0.006, back], [0.004, 0.0055, INK], [0.0004, 0.002, INK]], 8);
  const n = 6, base: P3[] = [], edge: P3[] = []; for (let i = 0; i <= n; i++) { const u = i / n, s = 0.64 + u * 0.1; base.push(add(W.at(s, 0), [0, -0.005, 0])); edge.push([0, 0.078 + 0.036 * Math.sin(Math.min(1, u * 1.4) * 1.57) * (1 - 0.9 * ss(0.45, 1, u)), -0.5 + s * 0.9 + 0.03 * u]); } g.fin(base, edge, [1, 0, 0], { rows: 2, th: 0.01, c: () => mul(back, 0.9), w: () => 0 });
  for (const s of [1, -1]) { // very long flippers with a scalloped front edge
    const q = W.at(0.29, s * 2.0, -0.006), m = 11, l: P3[] = [], t: P3[] = [], L = path([q, add(q, [0.08 * s, -0.045, 0.02]), add(q, [0.165 * s, -0.09, 0.085]), add(q, [0.21 * s, -0.115, 0.185])], m + 1), T = path([add(q, [0, 0, 0.058]), add(q, [0.06 * s, -0.04, 0.075]), add(q, [0.135 * s, -0.082, 0.13]), add(q, [0.207 * s, -0.113, 0.19])], m + 1); for (let i = 0; i <= m; i++) { l.push(add(L[i], [0, 0, -0.006 * (i % 2)])); t.push(T[i]); }
    g.fin(l, t, [0.5 * s, 0.85, 0], { rows: 3, th: 0.012, lens: true, c: (u, v) => mix(mix(belly, side, ss(0.3, 0, u)), side, 0.25 + 0.3 * v), w: (u) => u, id: [1, s] });
  }
  flukes(g, 0.372, 0, 0.185, 0.16, (u, v) => mix(mul(back, 0.95), mix(side, belly, 0.4), ss(0.8, 1, v) * 0.6 + ss(0.86, 1, Math.abs(u * 2 - 1)) * 0.4)); return g.build();
}

// ---------------------------------------------------------------- small folk of the sea floor
/** Shared by the harmless crabs and the cross ones on the beach: shell half a metre across. */
export function crabModel(shell = 0xe8604a, claw = 0xf07a52, fine = true) {
  const g = new Skin(), red = rgb(shell), cl = rgb(claw), cream = rgb(0xffe6c4), dark = mul(red, 0.62), J = fine ? 20 : 12, S = (n: number) => (fine ? n : Math.max(4, n - 2)), P7 = (n: number) => (fine ? n : n - 2);
  const ring = (i: number, a: number, top: boolean): P3 => { const r = [0.02, 0.35, 0.65, 0.88, 1][i], x = Math.sin(a), z = Math.cos(a), w = 0.27 * (1 + 0.1 * Math.max(0, -z) * Math.abs(x)) * (1 + 0.03 * Math.cos(a * 9) * (i === 4 ? 1 : 0)), q = Math.sqrt(1 - r * r); return [x * r * w, 0.2 + (top ? q * 0.115 + 0.012 * Math.cos(r * 7) * (1 - r) : -q * 0.07), z * r * 0.2]; };
  g.as(K.shell).grid(4, J, (i, j) => ring(i, (j / J) * TAU, true), (i, j) => { const z = Math.cos((j / J) * TAU); return mix(mix(red, mix(red, cream, 0.35), i === 0 ? 1 : 0.35 * (1 - i / 4)), dark, i === 4 ? 0.5 : 0.25 * Math.max(0, z)); }, { loop: true, uv: (i, j) => [i * 0.12, j / J] });
  g.as(K.wet).grid(4, J, (i, j) => ring(i, (j / J) * TAU, false), () => cream, { loop: true, flip: true }); for (const [x, z] of [[-0.1, 0.02], [0.1, 0.02], [0, -0.06], [-0.05, 0.1], [0.05, 0.1]]) g.as(K.shell).knob([x, 0.3 - Math.abs(x) * 0.12 - Math.abs(z) * 0.1, z], [x, 1, z], [[0.022, 0, mix(red, cream, 0.55)], [0.0005, 0.006, mix(red, cream, 0.75)]], 7);
  for (const s of [1, -1]) {
    for (let i = 0; i < 4; i++) { const f = (i - 1.35) * 0.42, d: P3 = [Math.cos(f) * s, 0, Math.sin(f)], b: P3 = [0.21 * s * Math.cos(f * 0.6), 0.18, 0.15 * Math.sin(f) + 0.02], id = i * 2 + (s > 0 ? 1 : 2), P = path([b, add(add(b, d, 0.1), [0, 0.055, 0]), add(add(b, d, 0.2), [0, 0.02, 0]), add(add(b, d, 0.275), [0, -0.176, 0])], fine ? 7 : 4); g.as(K.shell).tube(P, fine ? [0.03, 0.034, 0.029, 0.025, 0.022, 0.014, 0.003] : [0.03, 0.03, 0.023, 0.003], S(6), (t) => mix(mix(red, cl, 0.4), t > 0.8 ? dark : cream, t > 0.8 ? 0.6 : 0.3 * (t > 0.45 && t < 0.62 ? 1 : 0)), { ani: (t) => [t, id, s] }); }
    // claw: upper arm, palm and two fingers
    g.limb = [0.5, 9, s]; g.tube(path([[0.17 * s, 0.19, -0.13], [0.29 * s, 0.235, -0.2], [0.33 * s, 0.25, -0.28]], 5), [0.035, 0.042, 0.045, 0.04, 0.034], S(7), () => mix(red, cl, 0.5), { ani: (t) => [t * 0.5, 9, s] }); const big = s > 0 ? 1.18 : 0.92;
    g.ball(0.35 * s, 0.27, -0.35, 0.078 * big, 0.062 * big, 0.1 * big, (p) => mix(cl, cream, Math.max(0, -p[1]) * 0.7), P7(7), P7(10)); g.tube(path([[0.375 * s, 0.285, -0.4], [0.385 * s, 0.3, -0.49], [0.345 * s, 0.285, -0.56]], 6), [0.05 * big, 0.046 * big, 0.038 * big, 0.027 * big, 0.016 * big, 0.002], S(7), (t) => mix(cl, cream, ss(0.45, 1, t))); g.tube(path([[0.315 * s, 0.245, -0.39], [0.285 * s, 0.24, -0.47], [0.3 * s, 0.25, -0.535]], 5), [0.036 * big, 0.032 * big, 0.024 * big, 0.014 * big, 0.002], S(7), (t) => mix(cl, cream, ss(0.45, 1, t))); g.limb = [0, 0, 0];
    g.as(K.wet).tube([[0.07 * s, 0.27, -0.17], [0.078 * s, 0.33, -0.19], [0.08 * s, 0.365, -0.195]], [0.017, 0.014, 0.017], 6, () => red); g.eye([0.08 * s, 0.385, -0.195], [0.25 * s, 0.15, -1], 0.036, rgb(0x4a3020), cream); g.ball(0.08 * s, 0.386, -0.186, 0.035, 0.036, 0.032, mix(red, cream, 0.35), P7(5), P7(8));
  }
  g.as(K.wet).line(steps(-1, 1, 6).map((t) => [t * 0.05, 0.196 - 0.014 * (1 - t * t), -0.203 + 0.02 * t * t] as P3), steps(0, 1, 6).map(() => [0, 0.1, -1] as P3), () => 0.006, dark); return g.build();
}
function lobster() {
  const g = new Skin(), blue = rgb(0x2f5a8c), or = rgb(0xe8864a), dark = mul(blue, 0.55), cream = rgb(0xffdcb0);
  const B = loft(g.as(K.shell), { st: [0, 0.05, 0.16, 0.34, 0.44, 0.5, 0.58, 0.66, 0.74, 0.82, 0.9, 1], top: [0.13, 0.155, 0.2, 0.225, 0.2, 0.205, 0.2, 0.198, 0.19, 0.182, 0.168, 0.14], bot: [0.115, 0.1, 0.082, 0.075, 0.085, 0.085, 0.088, 0.09, 0.092, 0.094, 0.1, 0.11], wid: [0.006, 0.035, 0.066, 0.082, 0.07, 0.074, 0.072, 0.069, 0.064, 0.058, 0.05, 0.03], z0: -0.3, len: 0.72, warp: (p, s) => { const k = s > 0.44 ? 1 + 0.045 * Math.sin(s * 78) : 1; return [p[0] * k, p[1], p[2]]; } }, [0, 0.03, 0.09, 0.17, 0.27, 0.36, 0.43, 0.46, 0.5, 0.54, 0.58, 0.62, 0.66, 0.7, 0.74, 0.78, 0.82, 0.86, 0.9, 0.95, 1], 12, (s, a) => mix(mix(blue, or, ss(1.3, 2.2, a) * 0.85), dark, s > 0.44 && Math.sin(s * 78) < -0.55 ? 0.6 : 0), { us: 1.2 });
  for (let i = -2; i <= 2; i++) { const a = i * 0.42; g.as(K.fin).fin(steps(-1, 1, 3).map((t) => [Math.sin(a) * 0.02 + t * 0.012, 0.125, 0.41] as P3), steps(-1, 1, 3).map((t) => [Math.sin(a) * 0.15 + t * 0.036 * Math.cos(a), 0.085 + 0.02 * Math.abs(t), 0.42 + Math.cos(a) * 0.14 - 0.014 * t * t] as P3), [0, 1, 0], { rows: 2, th: 0.008, c: (_u, v) => mix(blue, or, v) }); }
  for (const s of [1, -1]) {
    for (let i = 0; i < 4; i++) { const f = (i - 1.2) * 0.34, d: P3 = [Math.cos(f) * s, 0, Math.sin(f)], b: P3 = [0.062 * s, 0.1, -0.12 + i * 0.05], id = i * 2 + (s > 0 ? 1 : 2); g.as(K.shell).tube(path([b, add(add(b, d, 0.08), [0, 0.035, 0]), add(add(b, d, 0.15), [0, -0.01, 0]), add(add(b, d, 0.2), [0, -0.1, 0])], 6), [0.013, 0.014, 0.012, 0.01, 0.007, 0.002], 5, (t) => mix(blue, or, t), { ani: (t) => [t, id, s] }); }
    const k = s > 0 ? 1.15 : 0.95; g.as(K.shell).tube(path([[0.06 * s, 0.13, -0.19], [0.14 * s, 0.13, -0.25], [0.155 * s, 0.13, -0.33]], 5), [0.018, 0.02, 0.022, 0.022, 0.02], 6, () => blue, { ani: (t) => [t * 0.5, 9, s] }); g.limb = [0.5, 9, s]; g.ball(0.16 * s, 0.135, -0.41, 0.044 * k, 0.032 * k, 0.082 * k, (p) => mix(blue, or, 0.25 + 0.5 * Math.max(0, -p[1])), 7, 9); g.tube(path([[0.175 * s, 0.14, -0.46], [0.182 * s, 0.14, -0.54], [0.158 * s, 0.138, -0.595]], 5), [0.03 * k, 0.027 * k, 0.02 * k, 0.012 * k, 0.002], 6, (t) => mix(blue, cream, ss(0.3, 1, t))); g.tube(path([[0.145 * s, 0.13, -0.46], [0.132 * s, 0.13, -0.53], [0.146 * s, 0.132, -0.58]], 4), [0.019 * k, 0.017 * k, 0.01 * k, 0.002], 6, (t) => mix(blue, cream, ss(0.3, 1, t))); g.limb = [0, 0, 0];
    g.as(K.wet).tube(path([[0.022 * s, 0.14, -0.28], [0.06 * s, 0.22, -0.42], [0.14 * s, 0.3, -0.6], [0.24 * s, 0.27, -0.78]], 9), steps(0, 1, 8).map((t) => 0.006 * (1 - t) + 0.0014), 4, (t) => mix(or, rgb(0xb04a2a), t), { ani: (t) => [t, -1, s] }); g.eye([0.03 * s, 0.172, -0.258], [0.6 * s, 0.3, -1], 0.014, rgb(0x30241c), blue);
  } void B; return g.build();
}
/** Arms lie along the ground to a radius of 1; the head stands 0.75 high and looks towards -z. */
function octopus() {
  const g = new Skin(), skin = rgb(0xd8643e), pale = rgb(0xffd8b0), deep = rgb(0x93304a), C = (y: number, k: number) => mix(mix(skin, deep, 0.5 * k), pale, ss(0.3, -0.2, y) * 0.35);
  g.as(K.mosaic).grid(13, 16, (i, j) => { const s = i / 13, a = (j / 16) * TAU, r = curve([0, 0.1, 0.22, 0.32, 0.42, 0.6, 0.78, 0.92, 1], [0.235, 0.2, 0.165, 0.15, 0.165, 0.215, 0.205, 0.12, 0.004])(s), y = 0.02 + s * 0.72, lean = 0.24 * ss(0.3, 1, s); return [Math.sin(a) * r, y - 0.1 * ss(0.75, 1, s) * 0.3, Math.cos(a) * r + lean]; }, (i, j) => C(0.5, 0.3 + 0.35 * Math.sin(i * 1.1 + Math.cos((j / 16) * TAU) * 2)), { loop: true, flip: true, uv: (i, j) => [i / 13, j / 16] });
  for (const s of [1, -1]) { g.ball(0.1 * s, 0.3, -0.085, 0.072, 0.075, 0.075, mix(skin, deep, 0.15), 6, 10); g.eye([0.128 * s, 0.318, -0.13], [0.75 * s, 0.25, -0.75], 0.05, rgb(0xffcf5a), pale, { fine: true, slit: 0.34 }); }
  for (let k = 0; k < 8; k++) {
    const a = ((k + 0.5) / 8) * TAU, d: P3 = [Math.cos(a), 0, Math.sin(a)], sd: P3 = [-Math.sin(a), 0, Math.cos(a)], n = 11, P = steps(0, 1, n).map((t) => octoArm(t, d, sd)), R = steps(0, 1, n).map((t) => 0.085 * Math.pow(1 - t, 0.85) + 0.005);
    g.as(K.mosaic).tube(P, R, 8, (t, b) => (Math.cos(b) < -0.35 ? pale : C(0.4, 0.5 + 0.5 * Math.sin(t * 22))), { up: [0, 1, 0], ani: (t) => [Math.max(0.001, t), a, 0], us: 0.8 });
    g.as(K.wet); for (let i = 1; i < 8; i++) { const t = 0.08 + i * 0.1, r = 0.085 * Math.pow(1 - t, 0.85), p = octoArm(t, d, sd); g.limb = [t, a, 0]; for (const q of [1, -1]) g.knob(add(add(p, sd, q * r * 0.45), [0, -r * 0.88, 0]), [0, -1, 0], [[r * 0.38, 0, mix(pale, WHITE, 0.4)], [0.0005, r * 0.1, mix(pale, deep, 0.35)]], 6); } g.limb = [0, 0, 0];
  }
  return g.build();
}
/** The resting line of an arm; critter.ts knows the same formula. */
const octoArm = (t: number, d: P3, s: P3): P3 => { const r = 0.13 + 0.87 * t, c = 0.22 * t * t; return [d[0] * r + s[0] * c, 0.07 + 0.13 * (1 - t) * (1 - t) - 0.03 * t, d[2] * r + s[2] * c]; };
/** One unit high, looking towards -z, tail curled. */
function seahorse() {
  const g = new Skin(), gold = rgb(0xf0a83a), pale = rgb(0xffeab0), rose = rgb(0xe0604a), curl = steps(0, 1, 12).map((t) => { const a = t * 6.6, r = 0.105 * (1 - t * 0.78); return [0, -0.395 - Math.sin(a) * r, 0.0 - 0.105 + Math.cos(a) * r] as P3; });
  const P = [...path([[0, 0.335, -0.06], [0, 0.35, 0.03], [0, 0.27, 0.075], [0, 0.16, 0.04], [0, 0.04, -0.02], [0, -0.1, -0.01], [0, -0.22, 0.045], [0, -0.32, 0.03]], 23), ...curl], n = P.length, W = curve([0, 0.06, 0.12, 0.2, 0.33, 0.45, 0.6, 0.72, 1], [0.05, 0.07, 0.055, 0.048, 0.085, 0.09, 0.05, 0.032, 0.006]);
  g.as(K.wet).tube(P, P.map((_, i) => { const t = i / (n - 1), r = W(t) * (1 + (i % 2 ? 0.09 : -0.05)); return [r * 0.72, r] as [number, number]; }), 9, (t, a) => mix(mix(gold, rose, ss(0.2, 0.9, Math.cos(a) * -0.5 + 0.5) * 0.35 + 0.35 * ss(0.5, 1, t)), pale, Math.round(t * (n - 1)) % 2 ? 0.45 : 0.05), { up: [0, 0, 1] });
  g.tube([[0, 0.335, -0.05], [0, 0.318, -0.12], [0, 0.302, -0.19], [0, 0.3, -0.215]], [0.038, 0.02, 0.019, 0.026], 8, (t) => mix(gold, pale, t)); g.ball(0, 0.3, -0.214, 0.024, 0.024, 0.008, mul(rose, 0.5), 4, 8);
  for (const s of [1, -1]) g.eye([0.046 * s, 0.35, -0.055], [s, 0.1, -0.35], 0.03, rgb(0x5a3a20), pale, { fine: true });
  for (let i = 0; i < 5; i++) { const a = -0.7 + i * 0.35; g.tube([[0, 0.385, -0.01 + i * 0.012], [0, 0.43 + 0.02 * Math.cos(a * 2), -0.01 + Math.sin(a) * 0.05 + i * 0.012]], [0.016, 0.002], 5, (t) => mix(gold, rose, t)); } // crown
  g.as(K.fin).fin(steps(0, 1, 6).map((t) => [0, 0.12 - t * 0.17, 0.075 - Math.sin(t * 2.2) * 0.02] as P3), steps(0, 1, 6).map((t) => [0, 0.13 - t * 0.19, 0.17 - 0.05 * Math.abs(t - 0.5)] as P3), [1, 0, 0], { rows: 2, th: 0.006, rays: 9, c: (_u, v) => mix(pale, rose, v * 0.4), w: (_u, v) => v }); for (const s of [1, -1]) g.fin([[0.05 * s, 0.275, 0.0], [0.05 * s, 0.24, 0.005]], [[0.1 * s, 0.29, 0.05], [0.1 * s, 0.225, 0.05]], [0.6 * s, 0, -0.6], { rows: 1, th: 0.004, rays: 4, c: () => pale, w: (_u, v) => v }); return g.build();
}
/** Runs from the snout at z = -0.05 back to z = 1; it lives in `den()`. */
function moray() {
  const g = new Skin(), yel = rgb(0x8a6a34), dark = rgb(0x4a3420), pale = rgb(0xf0dfa8), M = (_s: number, a: number): Col => mix(mix(dark, yel, ss(0.3, 1.5, a)), pale, ss(1.9, 2.8, a) * 0.8);
  const B = loft(g.as(K.mosaic), { st: [0, 0.02, 0.05, 0.09, 0.14, 0.22, 0.5, 0.85, 1], top: [0.008, 0.02, 0.034, 0.055, 0.07, 0.075, 0.07, 0.045, 0.02], bot: [-0.002, -0.006, -0.01, -0.03, -0.062, -0.07, -0.065, -0.04, -0.02], wid: [0.006, 0.018, 0.027, 0.036, 0.043, 0.046, 0.044, 0.028, 0.012], z0: -0.06, len: 1.06 }, [0, 0.008, 0.02, 0.04, 0.065, 0.095, 0.13, 0.17, 0.22, 0.29, 0.37, 0.46, 0.56, 0.68, 0.82, 1], 11, M, { us: 3.2 });
  g.as(K.wet);
  g.limb = [1, 1, 0]; g.tube([[0, -0.03, 0.055], [0, -0.022, 0.02], [0, -0.015, -0.02], [0, -0.01, -0.045]], [[0.034, 0.02], [0.028, 0.014], [0.02, 0.01], [0.004, 0.003]], 8, (_t, a) => (Math.cos(a) > 0.2 ? rgb(0xf0a0a0) : mix(yel, pale, 0.5)), { ani: (t) => [0.3 + 0.7 * t, 1, 0] }); g.as(K.eye); for (const s of [1, -1]) for (let i = 0; i < 5; i++) { const z = -0.04 + i * 0.018; g.tube([[s * (0.006 + i * 0.0045), -0.004, z], [s * (0.006 + i * 0.0045), 0.011 - (i % 2) * 0.005, z]], [0.0035, 0.0006], 4, () => rgb(0xfffbe8)); } g.limb = [0, 0, 0];
  for (const s of [1, -1]) { g.eye(B.at(0.068, s * 1.0, -0.001), [s, 0.35, -0.3], 0.0135, rgb(0xfff0b8), dark, { fine: true }); g.as(K.wet).tube([[0.011 * s, 0.014, -0.05], [0.014 * s, 0.022, -0.064]], [0.004, 0.003], 5, () => yel); }
  g.as(K.fin).fin(steps(0, 1, 16).map((t) => add(B.at(0.16 + t * 0.8, 0), [0, -0.005, 0])), steps(0, 1, 16).map((t) => add(B.at(0.16 + t * 0.8, 0), [0, 0.035 * Math.sin(Math.min(1, t * 5 + 0.1) * 1.57), 0.02])), [1, 0, 0], { rows: 1, th: 0.006, rays: 30, c: (_u, v) => mix(yel, dark, 0.3 + v * 0.5), w: () => 0 }); return g.build();
}
/** A mossy boulder with a round hole facing -z, for the moray. Drawn with the ordinary rock material. */
function den() {
  const g = new GB(); g.mat('rock').grad = { y0: -0.5, y1: 1, amt: 0.35 }; g.jit = 0.08; const r = new Rng(12); for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU, q = 0.44 + r.range(0, 0.08), s = r.range(0.25, 0.37) * (Math.sin(a) < -0.3 ? 1.15 : 1); g.color([0x8a8474, 0x7a7a6c, 0x948a78][i % 3]).ball(Math.cos(a) * q, 0.34 + Math.sin(a) * q * 0.85, 0.05 + r.range(-0.08, 0.1), s, s * 0.9, s * 1.1, 1, 0.12); }
  g.color(0x7a7568).ball(0.1, 0.4, 0.75, 0.75, 0.72, 0.6, 2, 0.1).ball(-0.6, 0.05, 0.5, 0.5, 0.42, 0.5, 1, 0.12).ball(0.72, 0.0, 0.35, 0.42, 0.36, 0.46, 1, 0.12); g.color(0x1a1c22).ball(0, 0.34, 0.34, 0.3, 0.28, 0.2, 1); g.mat('coral').color(0xd87a9a).ball(-0.5, 0.85, 0.25, 0.14, 0.1, 0.14, 1, 0.1).ball(-0.34, 0.95, 0.4, 0.11, 0.09, 0.11, 1, 0.1).color(0xe8b04a).ball(0.55, 0.72, 0.3, 0.13, 0.11, 0.13, 1, 0.1).color(0x7ab86a).ball(0.2, 1.06, 0.6, 0.2, 0.1, 0.2, 1, 0.12); return g.build({ smooth: 65 });
}
/** Thin neighbours that stand in the sand and look into the current. Height 1, y = 0 at the sand. */
function gardenEel() {
  const g = new Skin().as(K.wet), W: Col = rgb(0xfff6e0), D = rgb(0x3a3038), n = 9; g.tube([...steps(0, 1, n).map((t) => [0, t * 0.9, -0.06 * ss(0.75, 1, t)] as P3), [0, 0.945, -0.1], [0, 0.955, -0.15], [0, 0.95, -0.185]], [...steps(0, 1, n).map((t) => 0.024 - 0.006 * t), 0.021, 0.016, 0.004], 6, (t) => mix(W, rgb(0xe8a04a), Math.round(t * (n + 3)) % 2 ? 0.75 : 0.05), { up: [0, 0, 1], ani: (t) => [t, 0, 0] }); 
  for (const s of [1, -1]) { g.limb = [0.97, 0, 0]; g.as(K.eye).knob([s * 0.016, 0.962, -0.125], [s, 0.3, -0.2], [[0.0115, 0, W], [0.008, 0.005, D], [0.0004, 0.006, D]], 6); g.limb = [0.69, 0, 0]; g.as(K.wet).knob([s * 0.019, 0.74, 0], [s, 0, 0], [[0.012, 0.002, D], [0.0004, 0.004, D]], 5); } return g.build();
}
/** Seen skipping ahead of the bow: a small silver fish with four wings. */
function flyingFish() {
  const g = new Skin(), b = rgb(0x2a5a9a), w = rgb(0xf2f8fa), L = loft(g.as(K.scale), { st: [0, 0.06, 0.2, 0.45, 0.75, 1], top: [0.003, 0.03, 0.055, 0.06, 0.035, 0.018], bot: [-0.003, -0.025, -0.05, -0.058, -0.032, -0.016], wid: [0.003, 0.025, 0.045, 0.048, 0.024, 0.008], z0: -0.5, len: 0.82 }, [0, 0.05, 0.14, 0.28, 0.45, 0.62, 0.8, 1], 8, (_s, a) => mix(b, w, ss(0.9, 1.6, a)));
  for (const s of [1, -1]) { g.eye(L.at(0.12, s * 1.3), [s, 0.1, -0.2], 0.03, rgb(0xd8b860), w); g.as(K.fin); g.fin(path([[0.04 * s, 0.02, -0.24], [0.25 * s, 0.1, -0.2], [0.5 * s, 0.14, -0.02]], 7), path([[0.04 * s, 0.02, -0.14], [0.2 * s, 0.07, 0.0], [0.47 * s, 0.135, 0.02]], 7), [0, 1, 0], { rows: 2, th: 0.005, rays: 9, c: (_u, v) => mix(rgb(0x6aa8d8), w, v), w: (u) => u, id: [1, s] }); g.fin(path([[0.03 * s, -0.02, 0.05], [0.13 * s, 0.0, 0.1], [0.2 * s, 0.01, 0.2]], 5), path([[0.03 * s, -0.02, 0.11], [0.1 * s, -0.01, 0.17], [0.19 * s, 0.01, 0.22]], 5), [0, 1, 0], { rows: 1, th: 0.004, rays: 5, c: () => w, w: (u) => u * 0.5, id: [1, s] }); }
  g.as(K.fin).fin(steps(-1, 1, 8).map((t) => [0, t * 0.016, 0.31] as P3), steps(-1, 1, 8).map((t) => [0, t * (t < 0 ? 0.2 : 0.13), 0.34 + 0.15 * Math.pow(Math.abs(t), 1.4)] as P3), [1, 0, 0], { rows: 2, th: 0.006, rays: 8, c: () => mix(b, w, 0.3), w: (_u, v) => v * 0.4 }); void unit; return g.build();
}
/** How each animal is built and moves. `beat` is the usual strength, `rate` beats per second times 2 pi. */
export const MODELS: Record<string, { geo: () => THREE.BufferGeometry; move: Move; beat: number; rate: number }> = {
  turtle: { geo: turtle, move: 'turtle', beat: 1, rate: 2.1 }, manta: { geo: manta, move: 'ray', beat: 0.62, rate: 1.9 }, eagle: { geo: eagleRay, move: 'ray', beat: 0.7, rate: 3.2 }, dolphin: { geo: dolphin, move: 'dolphin', beat: 0.07, rate: 7 }, whale: { geo: whale, move: 'dolphin', beat: 0.05, rate: 1.5 },
  crab: { geo: () => crabModel(0xe8604a, 0xf07a52, false), move: 'crab', beat: 1, rate: 9 }, lobster: { geo: lobster, move: 'crab', beat: 1, rate: 6 }, octopus: { geo: octopus, move: 'octopus', beat: 1, rate: 1.6 }, seahorse: { geo: seahorse, move: 'seahorse', beat: 1, rate: 2.4 }, moray: { geo: moray, move: 'eel', beat: 1, rate: 2.2 }, garden: { geo: gardenEel, move: 'garden', beat: 1, rate: 1.4 }, flying: { geo: flyingFish, move: 'fish', beat: 0.03, rate: 26 },
};
const cache: Record<string, THREE.BufferGeometry> = {};
export const beastGeo = (k: string): THREE.BufferGeometry => (cache[k] ??= MODELS[k].geo());
export const denGeo = (): THREE.BufferGeometry => (cache.den ??= den());
