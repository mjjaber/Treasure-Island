import * as THREE from 'three';
import { Rng } from '../core/rng';
import { clamp, damp, TAU, wrapPi } from '../core/math';
import { crabModel } from './beasts';
import { critterMat } from './critter';
import { whaleMat } from './hunt';
import { G } from './materials';
import { add, Col, cross, curve, K, loft, mix, mul, P3, path, rgb, Skin, ss, steps, unit } from './skin';

/** The dangerous ones: sharks, the giant shark, the kraken with its arms, and cross beach crabs. */
const PI = Math.PI, WHITE: Col = [1, 1, 1], BONE = rgb(0xfff6df), GUM = rgb(0x8a2434), THROAT = rgb(0x3a0c18);
const geos: Record<string, THREE.BufferGeometry> = {}; const once = (k: string, f: () => THREE.BufferGeometry) => (geos[k] ??= f());

/** A burning eye: dark red at the rim, gold round an upright slit. */
function fireEye(g: Skin, e: P3, m: P3, q: number, rim: Col) {
  const night = rgb(0x06040c), amber = rgb(0xffc648); g.as(K.eye).knob(e, m, [[q * 1.16, -q * 0.1, rim], [q * 1.02, q * 0.24, rgb(0x5a1610), 0.1], [q * 0.86, q * 0.45, rgb(0xc8401a), 0.3], [q * 0.6, q * 0.62, rgb(0xff9a24), 0.5], [q * 0.36, q * 0.7, amber, 0.7], [0.0005, q * 0.74, amber, 0.7]], q > 0.2 ? 20 : 12);
  g.knob(add(e, m, q * 0.68), m, [[q * 0.27, -q * 0.12, night], [q * 0.13, q * 0.08, night], [0.0005, q * 0.1, night]], 12, 2.5); g.knob(add(add(e, m, q * 0.68), [-0.24 * q, 0.34 * q, 0]), m, [[q * 0.13, 0, WHITE, 0.5], [0.0004, q * 0.04, WHITE, 0.5]], 6);
}

// ---------------------------------------------------------------- sharks: nose at z = -1.55, tail tip at z = 1.95
function shark(big: boolean) {
  const g = new Skin().as(K.wet), r = new Rng(big ? 5 : 3), back = rgb(big ? 0x282238 : 0x2c4453), side = rgb(big ? 0x4a3f60 : 0x547484), belly = rgb(big ? 0xb0a09c : 0xe6eae4), hot = rgb(0xff8a3c);
  const line = (s: number) => 1.72 + 0.1 * Math.sin(s * 17) + 0.06 * Math.sin(s * 41) - 0.3 * ss(0.5, 0.95, s);
  const C = (s: number, a: number): Col => { const L = line(s), mouth = ss(0.055, 0.075, s) * ss(0.245, 0.215, s) * ss(2.18, 2.34, a); let c = mix(mix(mul(back, 0.8), mix(back, side, 0.5), ss(0, 1.1, a)), side, ss(1.0, L - 0.05, a)); c = mix(c, belly, ss(L - 0.07, L + 0.07, a)); if (big) c = mix(c, mul(back, 0.55), 0.55 * ss(0.35, 0.8, Math.sin(s * 34 + Math.sin(a * 3) * 1.3)) * ss(1.5, 0.9, a)); c = mix(c, mul(back, 0.7), ss(0.93, 0.985, s)); return mix(c, mix(GUM, THROAT, ss(2.4, 3, a)), mouth); };
  const B = loft(g, { st: [0, 0.02, 0.06, 0.1, 0.155, 0.21, 0.26, 0.35, 0.5, 0.64, 0.78, 0.9, 1], top: [0.03, 0.072, 0.118, 0.155, 0.205, 0.252, 0.288, 0.33, 0.318, 0.24, 0.15, 0.095, 0.08], bot: [0.0, -0.036, -0.07, -0.084, -0.092, -0.135, -0.24, -0.315, -0.3, -0.205, -0.105, -0.045, -0.03], wid: [0.012, 0.075, 0.13, 0.172, 0.222, 0.265, 0.3, 0.345, 0.325, 0.22, 0.115, 0.052, 0.03], z0: -1.55, len: 3.1, sq: 0.92 }, big ? [0, 0.012, 0.03, 0.055, 0.075, 0.1, 0.13, 0.165, 0.2, 0.225, 0.25, 0.29, 0.34, 0.4, 0.47, 0.54, 0.61, 0.68, 0.75, 0.82, 0.89, 0.95, 1] : [0, 0.014, 0.04, 0.07, 0.105, 0.15, 0.195, 0.225, 0.255, 0.31, 0.38, 0.47, 0.56, 0.65, 0.74, 0.83, 0.92, 1], big ? 22 : 16, C);
  g.ball(0, 0.015, -1.546, 0.013, 0.016, 0.016, mix(mul(back, 0.8), belly, 0.35), 4, 8);
  // lower jaw: a trough from the chin back into the throat. It hinges below the eyes: the weight is 0 behind the hinge, so it never parts from the body
  const hinge = (z: number): [number, number, number] => [Math.max(0, (-0.8 - z) / 0.46), -1, 0], open = big ? 0.085 : 0.04;
  const T = [0, 0.12, 0.3, 0.55, 0.8, 1], jz = curve([0, 0.04, 0.3, 0.65, 1], [-1.285, -1.272, -1.12, -0.82, -0.5]), jw = curve(T, [0.03, 0.098, 0.15, 0.19, 0.222, 0.24]), rim = curve(T, [-0.128, -0.126, -0.12, -0.116, -0.14, -0.19]), keel = curve(T, [-0.142, -0.178, -0.212, -0.245, -0.278, -0.292]), low = (y: number, z: number) => y - open * hinge(z)[0];
  const JT = [0, 0.03, 0.08, 0.15, 0.25, 0.37, 0.5, 0.64, 0.8, 1], N = 8, jaw = (t: number, j: number): P3 => { const out = j <= N, a = out ? (j / N) * PI : ((2 * N - j) / N) * PI, c = Math.cos(a), e = Math.pow(Math.sin(a), 0.8), z = jz(t); return [c * jw(t) * (out ? 1 : 0.82), low(rim(t) - e * (rim(t) - keel(t)) * (out ? 1 : 0.5) + (out ? 0 : 0.004), z), z]; };
  g.grid(JT.length - 1, N * 2, (i, j) => jaw(JT[i], j), (i, j) => (j > N ? mix(GUM, THROAT, ss(0.15, 0.65, JT[i])) : mix(mix(side, belly, 0.4), belly, ss(0.05, 0.35, Math.sin((j / N) * PI)))), { loop: true, ani: (i) => hinge(jz(JT[i])) });
  g.grid(7, 6, (i, j) => { const a = (j / 6) * PI, t = 0.14 + 0.085 * i, z = jz(t), h = i === 0 ? 0.25 : 1; return [Math.cos(a) * jw(t) * 0.5 * (i === 0 ? 0.5 : 1), low(rim(t) - 0.4 * (rim(t) - keel(t)) + Math.sin(a) * 0.035 * h, z), z]; }, (i) => mix(rgb(0xc05a68), THROAT, ss(2, 7, i)), { ani: (i) => hinge(jz(0.14 + 0.085 * i)) }); // tongue
  // teeth are flat blades: three sharp points to every blunt one would be a comb, so their length goes up and down
  g.as(K.eye); const tooth = (p: P3, along: P3, d: P3, l: number, w: number, k?: [number, number, number]) => { const t = unit(along), n = unit(cross(t, d)), m = unit(d); g.grid(3, 4, (i, j) => { const h = [-0.25, 0.3, 0.7, 1][i], q = [1, 0.74, 0.36, 0.01][i] * w, c = [1, 0, -1, 0][j % 4], e = [0, 1, 0, -1][j % 4]; return add(add(add(p, m, l * h), t, c * q), n, e * q * 0.5); }, (i) => (i ? BONE : mix(BONE, GUM, 0.5)), { loop: true, ani: () => k ?? [0, 0, 0] }); };
  for (const q of [1, -1]) {
    const m = big ? 9 : 8; for (let i = 0; i < m; i++) { const u = (i + 0.35) / m, s = 0.066 + 0.15 * Math.pow(u, 0.85), a = q * (2.3 - 0.05 * u), L = (big ? 0.118 : 0.078) * (1 - 0.45 * u) * (i % 2 ? 0.74 : 1); tooth(B.at(s, a, -0.004), sub3(B.at(s + 0.01, a), B.at(s - 0.01, a)), [q * -0.16, -1, 0.3], L, L * 0.34); }
    for (let i = 0; i < m; i++) { const u = (i + 0.5) / m, t = 0.05 + 0.5 * u, z = jz(t), L = (big ? 0.098 : 0.062) * (1 - 0.4 * u) * (i % 2 ? 1 : 0.7); for (let b = 0; b < (big && i % 2 ? 2 : 1); b++) tooth([q * (jw(t) * 0.93 - b * 0.035), low(rim(t), z), z + b * 0.03], [jw(t + 0.03) - jw(t) > 0 ? q * (jw(t + 0.03) - jw(t)) : 0, 0, jz(t + 0.03) - jz(t)], [q * 0.12, 1, 0.22], L * (b ? 0.8 : 1), L * 0.32, hinge(z)); }
  }
  // gills, nostrils, the sensing pits on the snout, and the eyes
  g.as(K.wet); for (let i = 0; i < 5; i++) { const s = 0.285 + i * 0.021, h = 0.04 * i * (i > 2 ? 0.6 : 0.3); B.draw([[s, 1.12 + h], [s + 0.01, 1.5], [s - 0.002, 1.98 - h]], 0.0085, mul(back, 0.3), { up: 0.003 }); B.draw([[s + 0.0055, 1.14 + h], [s + 0.0155, 1.5], [s + 0.0035, 1.96 - h]], 0.005, mix(side, belly, 0.35), { up: 0.005 }); }
  for (const q of [1, -1]) { g.knob(B.at(0.045, q * 1.95, 0.001), B.normal(0.045, q * 1.95), [[0.014, 0, mul(back, 0.35)], [0.0005, 0.002, mul(back, 0.2)]], 7, 1.7); for (let i = 0; i < 9; i++) { const p: [number, number] = [0.022 + 0.008 * i, q * (1.25 + 0.3 * Math.sin(i * 2.1))]; g.knob(B.at(...p, 0.001), B.normal(...p), [[0.0055, 0, mul(back, 0.45)], [0.0005, 0.001, mul(back, 0.3)]], 5); } }
  for (const q of [1, -1]) {
    const s = 0.135, a = q * 1.12, n = B.normal(s, a), p = B.at(s, a, -0.012); if (big) fireEye(g, p, unit(add(n, [0, 0, -0.35])), 0.05, mul(back, 0.3)); else g.eye(p, add(n, [0, 0, -0.3]), 0.036, rgb(0x2c3540), mul(back, 0.45), { fine: true, glint: [0, 0.3, -0.3] });
    // a heavy brow makes the look
    g.as(K.wet); const m = 7; g.grid(m, 2, (i, j) => { const t = i / m, ss0 = s - 0.03 + t * 0.062, aa = Math.abs(a) - 0.17 - 0.05 * t + [0, 0.085, 0.15][j] + 0.07 * (1 - t); const e = Math.sin(PI * (0.08 + 0.84 * t)); return B.at(ss0, aa * q, [0.0, 0.03, 0.012][j] * e * (big ? 1.5 : 1)); }, () => mul(back, 0.72), { flip: q > 0 });
  }
  // fins
  const fc = (u: number, v: number): Col => mix(mix(back, side, 0.25), mul(back, 0.55), ss(0.6, 1, v) * 0.8 + 0.1 * u), sickle = (s0: number, s1: number, h: number, sweep: number, notch: number, dir: 1 | -1, th: number) => { const n = big ? 12 : 8, b: P3[] = [], e: P3[] = []; for (let i = 0; i <= n; i++) { const u = i / n, p = B.at(s0 + (s1 - s0) * u, dir > 0 ? 0 : PI, -0.02), y = Math.sin(Math.min(1, u * 1.45 + 0.02) * PI * 0.5) * (1 - Math.pow(ss(0.55, 1, u), 1.3) * 0.86), bite = notch && Math.abs(u - 0.78) < 0.1 ? 0.84 : 1; b.push(p); e.push([0, p[1] + dir * h * y * bite, p[2] + sweep * Math.pow(u, 0.75) * (0.55 + 0.45 * y)]); } g.fin(b, e, [1, 0, 0], { rows: 3, th, c: fc, w: () => 0 }); };
  sickle(0.37, 0.52, big ? 0.56 : 0.5, 0.3, big ? 1 : 0, 1, 0.04); sickle(0.8, 0.86, 0.13, 0.1, 0, 1, 0.014); sickle(0.8, 0.86, 0.12, 0.1, 0, -1, 0.014);
  for (const q of [1, -1]) { // long stiff side fins, pale below
    const o = B.at(0.335, q * 1.98, -0.02), l = path([o, add(o, [0.22 * q, -0.08, 0.1]), add(o, [0.46 * q, -0.17, 0.3]), add(o, [0.62 * q, -0.235, 0.52])], 9), t = path([add(o, [0, 0.0, 0.34]), add(o, [0.17 * q, -0.07, 0.37]), add(o, [0.38 * q, -0.15, 0.46]), add(o, [0.605 * q, -0.23, 0.56])], 9); if (big) for (const i of [4, 6]) t[i] = add(t[i], [0, 0, -0.05]);
    g.fin(l, t, [0.3 * q, 1, 0], { rows: 3, th: 0.04, lens: true, body: (u) => 1.2 - u * 0.9, c: (u, v) => mix(fc(u, v), belly, q * 0 + 0.12), w: (u) => u, id: [1, q] }); const p = B.at(0.66, q * 2.3, -0.01); g.fin(path([p, add(p, [0.09 * q, -0.07, 0.07]), add(p, [0.15 * q, -0.12, 0.2])], 5), path([add(p, [0, 0, 0.16]), add(p, [0.06 * q, -0.05, 0.18]), add(p, [0.145 * q, -0.115, 0.22])], 5), [0.5 * q, 0.8, 0], { rows: 2, th: 0.018, lens: true, c: fc, w: (u) => u * 0.5, id: [1, q] });
  }
  { const n = big ? 18 : 12, b: P3[] = [], e: P3[] = []; for (let i = 0; i <= n; i++) { const u = (i / n) * 2 - 1, v = Math.abs(u), up = u < 0; b.push([0, 0.025 + (up ? 0.05 : -0.05) * v, 1.5 - 0.06 * (1 - v)]); const y = up ? 0.74 * Math.pow(v, 0.92) : -0.42 * Math.pow(v, 0.95), cut = up && v > 0.86 ? 0.07 * ((v - 0.86) / 0.14) : 0; e.push([0, 0.03 + y, 1.63 + (up ? 0.34 * Math.pow(v, 1.5) : 0.2 * Math.pow(v, 1.4)) + cut - (big && (i === 5 || i === 12) ? 0.045 : 0)]); } g.fin(b, e, [1, 0, 0], { rows: 3, th: 0.035, c: fc, w: () => 0 }); }
  // old fights
  for (const [s, a, l, t] of big ? [[0.2, 0.55, 0.1, 0.5], [0.22, 0.62, 0.1, 0.5], [0.24, 0.69, 0.09, 0.5], [0.4, 0.95, 0.12, -0.3], [0.56, 0.7, 0.09, 0.5], [0.59, 0.72, 0.08, 0.5], [0.13, 0.35, 0.07, -0.6], [0.7, 1, 0.07, 0.3]] : [[0.42, 0.9, 0.05, 0.3], [0.44, 0.96, 0.045, 0.3], [0.1, 0.5, 0.03, 0.5]]) B.draw([[s, a], [s + l * 0.5, a + t * 0.45], [s + l, a + t]], big ? 0.011 : 0.007, mix(side, mix(WHITE, rgb(0xffb0a8), 0.4), 0.6), { one: true, up: 0.002 });
  if (big) { // embers under the skin, horns along the back, barnacles and two broken harpoons
    for (const q of [1, -1]) { for (let i = 0; i < 17; i++) { const s = 0.31 + i * 0.039, a = q * (1.34 + 0.13 * Math.sin(i * 0.62)), k = 0.021 * (0.55 + 0.45 * Math.sin(i * 1.9 + 1)) * (1 - i * 0.028); g.knob(B.at(s, a, 0.002), B.normal(s, a), [[k * 1.7, 0, mul(back, 0.5), 0.1], [k, 0.004, hot, 0.9], [0.001, 0.008, hot, 1]], 7, 0.7); } }
    for (const q of [1, -1]) for (let i = 0; i < 7; i++) { // cracked skin: short forked lines, no two alike
      const s0 = 0.3 + i * 0.085, a = 0.75 + 0.6 * ((i * 0.618) % 1), k = r.range(0.035, 0.06), e = r.range(-0.22, 0.22), P: [number, number][] = [[s0, q * a], [s0 + k * 0.4, q * (a + e)], [s0 + k * 0.7, q * (a + e * 0.3)], [s0 + k * 1.3, q * (a + e * 1.2)]]; B.draw(P, 0.0048, hot, { glow: 0.6, up: 0.002, n: 9 }); B.draw([P[1], [s0 + k * 0.65, q * (a + e * 2.1)], [s0 + k * 0.8, q * (a + e * 3)]], 0.0034, hot, { glow: 0.5, up: 0.002, n: 6 }); } g.as(K.wet);
    g.as(K.shell); for (let i = 0; i < 9; i++) { const s = 0.17 + i * 0.022 + (i > 7 ? 0.37 : 0), h = 0.09 + 0.05 * Math.sin((i / 8) * PI); for (const a of i % 2 ? [0.32, -0.32] : [0]) { const p = B.at(s, a, -0.02), n = unit(add(B.normal(s, a), [0, 0, 0.7])); g.tube([p, add(p, n, h * 0.55), add(add(p, n, h), [0, 0, 0.03])], [0.038, 0.024, 0.002], 6, (t) => mix(mul(back, 0.6), rgb(0xe8c0a0), t)); } }
    for (let i = 0; i < 26; i++) { const s = r.range(0.2, 0.85), a = r.range(0.5, 1.5) * (i % 2 ? 1 : -1), q = r.range(0.012, 0.024), c = rgb(0xc8bca4); g.knob(B.at(s, a, -0.002), B.normal(s, a), [[q, 0, mul(c, 0.55)], [q * 0.6, q * 0.9, c], [q * 0.4, q * 0.85, c], [0.0005, q * 0.3, mul(c, 0.25)]], 6); }
    for (const [s, a, d] of [[0.43, 0.5, [0.42, 0.9, 0.35]], [0.6, -0.45, [-0.35, 0.9, 0.55]]] as [number, number, P3][]) { const p = B.at(s, a, -0.03), n = unit(d); g.tube([p, add(p, n, 0.3), add(p, n, 0.58)], [0.017, 0.016, 0.015], 6, () => rgb(0x8a6a48)); g.tube([add(p, n, 0.58), add(p, add(n, [0.03, 0, 0.02]), 0.65)], [0.015, 0.002], 5, () => rgb(0xb89468)); g.tube(path([add(p, n, 0.3), add(p, [n[0] * 0.3 + 0.1, 0.16, 0.3]), add(p, [n[0] * 0.2, 0.06, 0.62])], 8), steps(0.008, 0.006, 7), 4, () => rgb(0xd8c8a0)); }
  } return g.build();
}
export const sharkGeo = (big: boolean) => once(big ? 'mega' : 'shark', () => shark(big));

// ---------------------------------------------------------------- the kraken's head: water line at y = 0, face towards -z
function kraken() {
  const g = new Skin(), r = new Rng(9), deep = rgb(0x28163e), plum = rgb(0x552650), rose = rgb(0xa84a5e), pale = rgb(0xe8ac9c), amber = rgb(0xffc648), ember = rgb(0xff8a4a), sea = rgb(0x6affe0);
  const Y = [0, 0.16, 0.28, 0.38, 0.47, 0.535, 0.6, 0.7, 0.8, 0.9, 0.97, 1], py = curve(Y, [-5, -1.5, 0.8, 2.6, 4.2, 5.4, 6.5, 8.2, 9.9, 11.6, 12.6, 12.85]), pz = curve(Y, [0.4, 0.1, -0.05, 0, 0.1, 0.35, 0.85, 1.6, 2.7, 4.3, 5.7, 6.3]), pr = curve(Y, [3.5, 3.9, 3.95, 3.7, 3.75, 3.75, 3.45, 3.5, 3.1, 2.1, 0.9, 0.03]);
  const surf = (s: number, a: number): P3 => { // a = 0 looks to -z
    const y = py(s); let R = pr(s); const q = Math.abs(a), ga = (c: number, w: number) => Math.exp(-(((q - c) / w) ** 2)), gy = (c: number, w: number) => Math.exp(-(((y - c) / w) ** 2)); R += 0.75 * ga(0.55, 0.34) * gy(5.5, 0.75) - 0.35 * ga(0.5, 0.3) * gy(4.1, 0.8) + 0.3 * ga(0, 0.3) * gy(5.0, 1.4) + 0.35 * ga(0, 0.55) * gy(1.2, 1.1) + 0.16 * Math.cos(a * 7 + Math.sin(y)) * ss(5.6, 7.5, y) * ss(12.6, 9.5, y) + 0.1 * Math.cos(a * 11) * ss(0.5, -1, y); return [Math.sin(a) * R * 1.06, y, pz(s) - Math.cos(a) * R * 0.96]; };
  const nrm = (s: number, a: number): P3 => unit(cross(sub3(surf(Math.min(1, s + 0.01), a), surf(Math.max(0, s - 0.01), a)), sub3(surf(s, a + 0.03), surf(s, a - 0.03)))), on = (s: number, a: number, up = 0) => (up ? add(surf(s, a), nrm(s, a), up) : surf(s, a));
  const S = [0, 0.14, 0.22, 0.27, 0.31, 0.35, 0.39, 0.43, 0.465, 0.495, 0.52, 0.545, 0.575, 0.61, 0.66, 0.71, 0.76, 0.81, 0.86, 0.91, 0.95, 0.98, 1], N = 40;
  g.as(K.mosaic).grid(S.length - 1, N, (i, j) => surf(S[i], (j / N) * TAU - PI), (i, j) => { const a = (j / N) * TAU - PI, y = py(S[i]), f = Math.exp(-((a / 0.9) ** 2)); let c = mix(plum, deep, ss(4, 11, y) * 0.8 + 0.25 * (1 - f)); c = mix(c, rose, f * ss(4.2, 1.5, y) * 0.75); c = mix(c, mul(deep, 0.75), 0.4 * ss(0.2, 0.9, Math.sin(a * 7 + y * 0.9 + Math.sin(y * 1.3)))); return c; }, { loop: true, uv: (i, j) => [S[i] * 4.4, (j / N) * 4] });
  // eyes under heavy lids, a third one in the brow
  const eye = (x: number, y: number, z: number, R: number, n: P3, tilt: number) => {
    const c: P3 = [x, y, z]; g.as(K.wet).ball(x, y, z + R * 0.12, R * 1.2, R * 1.12, R * 0.95, mul(deep, 0.5), 7, 12); fireEye(g, add(c, unit(n), R * 0.42), unit(n), R * 0.94, mul(deep, 0.35));
    for (const up of [1, -1]) { const ax = unit([tilt * (up > 0 ? 1 : -0.3), up, -0.3]), u = unit(cross(ax, [0, 0, 1])), v = cross(ax, u), m = up > 0 ? 1.13 : 0.86; g.as(K.mosaic).grid(5, 16, (i, j) => { const t = (i / 5) * m, a = (j / 16) * TAU, k = R * (1.3 + (i === 5 ? 0.1 : 0.05 * Math.sin(t * 3))), e = Math.max(0.01, Math.sin(t)); return add(add(add(c, ax, Math.cos(t) * k), u, Math.cos(a) * e * k), v, Math.sin(a) * e * k); }, (i) => mix(plum, i > 3 ? rose : deep, i > 3 ? 0.5 : 0.35), { loop: true, uv: (i, j) => [i * 0.12, j / 16] }); }
  };
  eye(-1.72, 4.15, -3.1, 1.02, [-0.34, 0.02, -1], 0.5); eye(1.72, 4.15, -3.1, 1.02, [0.34, 0.02, -1], -0.5); eye(0, 6.35, -2.75, 0.6, [0, 0.12, -1], 0);
  // the mouth: a ring of fangs round a horned beak
  g.as(K.wet); const M: P3 = [0, 1.25, -3.75]; g.grid(5, 22, (i, j) => { const a = (j / 22) * TAU, k = [1.62, 1.42, 1.12, 0.8, 0.02][Math.min(4, i)] ?? 0.02, z = [0.25, -0.28, -0.2, 0.3, 0.9, 1][i]; return [Math.cos(a) * k * 1.12, M[1] + Math.sin(a) * k * 0.95, M[2] + z]; }, (i) => [plum, rose, GUM, THROAT, THROAT, THROAT][i], { loop: true, glow: (i) => (i > 3 ? 0.16 : 0) });
  g.as(K.eye); for (const [n, k, l, w, z] of [[17, 1.3, 0.95, 0.15, -0.2], [13, 1.0, 0.7, 0.11, 0.05]]) for (let i = 0; i < n; i++) { const a = ((i + (n & 2 ? 0.5 : 0)) / n) * TAU, c = Math.cos(a), s = Math.sin(a), p: P3 = [c * k * 1.12, M[1] + s * k * 0.95, M[2] + z], L = l * (0.75 + 0.35 * r.next()); g.tube([p, add(p, [-c * L * 0.35, -s * L * 0.35, -L * 0.35]), add(p, [-c * L * 0.85, -s * L * 0.8, -L * 0.42])], [w, w * 0.66, 0.01], 6, (t) => mix(mix(BONE, rose, 0.45), BONE, t * 2)); }
  g.as(K.wet); for (const up of [1, -1]) g.tube(path([[0, M[1] + up * 0.62, M[2] + 0.5], [0, M[1] + up * 0.5, M[2] - 0.15], [0, M[1] + up * 0.16, M[2] - 0.55], [0, M[1] - up * 0.12, M[2] - 0.62]], 8), [[0.55, 0.3], [0.5, 0.28], [0.44, 0.25], [0.36, 0.22], [0.27, 0.17], [0.18, 0.12], [0.1, 0.07], [0.01, 0.01]], 8, (t) => mix(rgb(0x2a1a24), rgb(0x8a6a5a), t)); // beak
  // beard of short arms
  for (let i = 0; i < 11; i++) { const a = -1.75 + i * 0.35, c = Math.sin(a), d = -Math.cos(a), id = i * 1.3, l = 4.6 + 1.3 * Math.cos(i * 2.2), y0 = 0.35 - 0.5 * Math.cos(a * 1.1) * (Math.abs(i - 5) < 2 ? 1.3 : 0.4), P = path([[c * 3.7, y0, d * 3.5], [c * (3.7 + l * 0.35), y0 + 0.9, d * (3.5 + l * 0.35)], [c * (3.7 + l * 0.72), y0 + 0.2, d * (3.5 + l * 0.72)], [c * (3.7 + l), y0 + 0.8 + 0.5 * Math.sin(i * 2), d * (3.5 + l)]], 11), R = steps(0, 1, 10).map((t) => 0.62 * Math.pow(1 - t, 0.75) + 0.03);
    g.as(K.mosaic).tube(P, R, 7, (t, b) => (Math.cos(b) < -0.3 ? pale : mix(plum, deep, 0.5 + 0.5 * Math.sin(t * 17))), { up: [0, 1, 0], us: 2, ani: (t) => [t, id, 0], glow: (t) => ss(0.86, 1, t) * 0.8 }); g.as(K.wet); for (let k = 1; k < 7; k++) { const t = 0.1 + k * 0.1, n = Math.round(t * 10), p = P[n], q = R[n]; g.limb = [t, id, 0]; for (const e of [1, -1]) g.knob(add(add(p, [-d, 0, c], e * q * 0.45), [0, -q * 0.84, 0]), [0, -1, 0], [[q * 0.38, 0, mix(pale, WHITE, 0.4)], [0.002, q * 0.08, mix(GUM, pale, 0.3)]], 6); } g.limb = [0, 0, 0]; }
  // what a diver sees: the body narrows below and long arms trail down into the dark
  const low: [number, number][] = [[-4.2, 3.42], [-6.2, 3.3], [-7.4, 2.7], [-8.4, 1.7], [-9, 0.05]]; g.as(K.mosaic).grid(4, 20, (i, j) => { const a = -(j / 20) * TAU, [y, R] = low[i]; return [Math.sin(a) * R * 1.06, y, 0.4 - Math.cos(a) * R * 0.96]; }, (i, j) => mix(mix(plum, rose, 0.7 * Math.exp(-((Math.min(j, 20 - j) * 0.35) ** 2))), deep, i / 4), { loop: true, uv: (i, j) => [-i * 0.3, (j / 20) * 4] });
  for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU + 0.3, c = Math.sin(a), d = Math.cos(a), id = 20 + i * 1.7, l = 11 + 3 * Math.sin(i * 2.6), P = path([[c * 2.3, -6.2, 0.4 + d * 2.1], [c * 3.9, -6.4 - l * 0.3, 0.4 + d * 3.7], [c * 3.2, -6.4 - l * 0.68, 0.6 + d * 3], [c * 4.6, -6.4 - l, 1.2 + d * 4.4]], 11), Q = steps(0, 1, 10).map((t) => 1.05 * Math.pow(1 - t, 0.8) + 0.04); g.tube(P, Q, 7, (t, b) => (Math.cos(b) < -0.2 ? mix(pale, plum, 0.3) : mix(plum, deep, 0.4 + 0.5 * t)), { up: [c, 0, d], us: 2, ani: (t) => [t, id, 0], glow: (t) => ss(0.88, 1, t) * 0.9 }); } g.limb = [0, 0, 0];
  // wide side fins, soft horns over the brow and along the mantle, lamps under the skin
  for (const q of [1, -1]) { const n = 12, b: P3[] = [], e: P3[] = []; for (let i = 0; i <= n; i++) { const u = i / n, s = 0.66 + u * 0.3, p = on(s, q * 1.75, -0.1), w = 3.1 * Math.sin(PI * Math.pow(u, 0.7)) * (1 - 0.15 * (i % 2)) + 0.05; b.push(p); e.push(add(p, [q * w, 0.35 * w - 0.3, 0.45 * w])); } g.as(K.fin).fin(b, e, [0.3 * q, 0.5, -1], { rows: 5, th: 0.16, rays: 11, c: (_u, v) => mix(mix(plum, rose, v), ember, ss(0.82, 1, v) * 0.8), glow: (_u: number, v: number) => ss(0.9, 1, v) * 0.35, w: (_u, v) => v, id: [-1, q] }); }
  g.as(K.wet); for (const q of [1, -1]) for (let i = 0; i < 7; i++) { const s = [0.525, 0.53, 0.53, 0.6, 0.68, 0.76, 0.84][i], a = q * [0.3, 0.62, 0.95, 0.75, 0.62, 0.55, 0.5][i], p = on(s, a, -0.15), m = nrm(s, a), h = [1.5, 2.1, 1.5, 1.1, 1.0, 0.85, 0.7][i], t1 = add(add(p, m, h * 0.6), [0, h * 0.35, 0]), t2 = add(add(p, m, h * 0.75), [q * 0.1, h * 0.95, h * 0.1]); g.tube(path([p, t1, t2], 6), [0.34, 0.27, 0.2, 0.14, 0.08, 0.015].map((v) => v * (0.6 + h * 0.3)), 7, (t) => mix(deep, ember, ss(0.35, 1, t)), { glow: (t) => ss(0.55, 1, t) * 0.55 }); }
  for (const q of [1, -1]) for (let i = 0; i < 12; i++) { const s = 0.56 + i * 0.033, a = q * (0.25 + 0.1 * Math.sin(i * 0.8)), k = 0.16 * (1 - i * 0.045); g.knob(on(s, a, 0.01), nrm(s, a), [[k * 1.7, 0, deep], [k, 0.05, sea, 1], [0.002, 0.09, sea, 1]], 8); if (i < 9) { const a2 = q * (1.25 + 0.14 * Math.sin(i)); g.knob(on(s, a2, 0.01), nrm(s, a2), [[k * 1.3, 0, deep], [k * 0.75, 0.04, sea, 0.9], [0.002, 0.07, sea, 0.9]], 7); } }
  g.as(K.shell); for (let i = 0; i < 34; i++) { const s = r.range(0.27, 0.72), a = (i % 2 ? 1 : -1) * r.range(1.05, 2.9), q = r.range(0.12, 0.27), c = rgb(0xb8a8a0); g.knob(on(s, a, -0.02), nrm(s, a), [[q, 0, mul(c, 0.5)], [q * 0.62, q * 0.9, c], [q * 0.42, q * 0.85, c], [0.004, q * 0.3, mul(c, 0.2)]], 7); } return g.build();
}
const sub3 = (a: P3, b: P3): P3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const squidGeo = () => once('kraken', kraken);
export const crabGeo = () => once('crab', () => crabModel(0xd84a34, 0xf06c3c));

/** Calls `f` once per picture, just before drawing, with the seconds since the last time. */
function tick(m: THREE.Mesh, f: (dt: number, m: THREE.Mesh) => void) { let last = -1; m.onBeforeRender = () => { const now = G.uFogP.value.w; if (now === last) return; const d = last < 0 ? 0 : (now - last + 3600) % 3600; last = now; f(d > 0.25 ? 0.25 : d, m); }; return m; }
const WET = { frag: 'if(vK.z<.5||vK.z>5.5) gloss=.52;' }, ZERO = new THREE.Vector4();
/** A cross crab. Its legs keep time with the ground it covers. */
export function crabMesh() {
  const an = new THREE.Vector4(Math.random() * 9, 0, 1, 0), p = new THREE.Vector3(NaN), q = new THREE.Vector3(), x = new THREE.Vector3();
  return tick(new THREE.Mesh(crabGeo(), critterMat('crab', an)), (dt, m) => { q.setFromMatrixPosition(m.matrixWorld); if (!Number.isNaN(p.x) && dt > 0) { const e = q.clone().sub(p); x.setFromMatrixColumn(m.matrixWorld, 0); const v = Math.min(4, Math.hypot(e.x, e.z) / dt), s = (e.x * x.x + e.z * x.z) / dt; an.y = damp(an.y, 0.12 + Math.min(1, v * 0.9), 8, dt); an.x += dt * (1.6 + v * 11); if (v > 0.1) an.z = damp(an.z, clamp(s / v, -1, 1), 6, dt); } p.copy(q); });
}
export function krakenMesh() { const an = new THREE.Vector4(Math.random() * 9, 1, 0, 0); return tick(new THREE.Mesh(squidGeo(), critterMat('kraken', an, WET)), (dt) => { an.x += dt; }); }

// ---------------------------------------------------------------- arms of the kraken
const LONG = 20, thick = (t: number) => 0.12 + Math.pow(1 - t, 0.8) * 0.88;
/** A straight arm first, as long and thick as in life, so that light falls on it correctly; then the lengths are divided out, because the shader bends and sizes it. Suckers face +z. */
const tentGeo = () => once('tent', () => {
  const g = new Skin(), deep = rgb(0x28163e), plum = rgb(0x5c2a58), pale = rgb(0xe8ac9c), sea = rgb(0x7affe4), T = steps(0, 1, 28).map((t) => 1 - Math.pow(1 - t, 1.12)), R = 1.1, M = 10;
  g.as(K.mosaic).grid(T.length - 1, M, (i, j) => { const a = (j / M) * TAU, t = T[i], k = R * (i === T.length - 1 ? 0.02 : thick(t)) * (1 - 0.16 * Math.max(0, Math.cos(a)) + 0.03 * Math.cos(t * 150)); return [Math.sin(a) * k, t * LONG, Math.cos(a) * k]; }, (i, j) => { const a = (j / M) * TAU, c = Math.cos(a), t = T[i]; return mix(mix(mix(plum, deep, 0.5 + 0.5 * Math.sin(t * 46 + Math.cos(a * 2) * 1.5)), pale, ss(0.35, 0.72, c)), sea, ss(0.93, 1, t)); }, { loop: true, uv: (i, j) => [T[i] * 8, (j / M) * 1.5], glow: (i) => ss(0.9, 1, T[i]), flip: true });
  g.as(K.wet); let t = 0.02, n = 0; while (t < 0.965) { const k = thick(t) * R, q = k * 0.36; for (const s of [1, -1]) { const a = s * 0.44, d: P3 = [Math.sin(a), 0, Math.cos(a)], p: P3 = [d[0] * k * 0.855, (t + (s > 0 ? 0 : q / LONG)) * LONG, d[2] * k * 0.855]; g.knob(p, d, [[q * 0.94, -q * 0.3, mix(pale, plum, 0.5)], [q, 0.02 * q, mix(pale, plum, 0.3)], [q * 0.84, q * 0.36, mix(pale, WHITE, 0.45)], [q * 0.44, q * 0.1, rgb(0xb04a5e)], [0.002, q * 0.05, rgb(0x6a1f38)]], k > 0.6 ? 8 : k > 0.3 ? 6 : 5); } if (n++ % 2 === 0) for (const s of [1, -1]) { const a = s * 1.5, d: P3 = [Math.sin(a), 0, Math.cos(a)]; g.knob([d[0] * k * 0.99, t * LONG, d[2] * k * 0.99], d, [[k * 0.13, 0, deep], [k * 0.07, k * 0.04, sea, 0.95], [0.002, k * 0.06, sea, 0.95]], 6); } t += (q * 2.15) / LONG; }
  const b = g.build(), p = b.attributes.position as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) { const y = p.getY(i) / LONG, k = R * thick(Math.min(1, Math.max(0, y))); p.setXYZ(i, p.getX(i) / k, y, p.getZ(i) / k); } p.needsUpdate = true; b.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5); return b;
});
const ARM = /* glsl */ `
  vK=vec4(uv,ani.yx); float tt=clamp(position.y,0.,1.),it=1.-tt; vec3 c=uP[0]*it*it*it+3.*uP[1]*it*it*tt+3.*uP[2]*it*tt*tt+uP[3]*tt*tt*tt;
  vec3 tg=normalize(3.*(uP[1]-uP[0])*it*it+6.*(uP[2]-uP[1])*it*tt+3.*(uP[3]-uP[2])*tt*tt+vec3(0.,.001,0.));
  // the suckers look at the ship, and down when the arm lies across it
  vec3 sd=vec3(uFace.y,0.,-uFace.x); sd=normalize(sd-tg*dot(sd,tg)+vec3(.0001)); vec3 ud=cross(sd,tg);
  float squeeze=sin(tt*24.-t*2.6+uP[0].x); float rr=uRad*(.12+pow(it,.8)*.88)*(1.+.045*squeeze*(1.-tt)); float q=smoothstep(.6,1.,tt);
  p=c+(sd*position.x+ud*position.z)*rr+(ud*sin(t*1.9+tt*5.+uP[0].z)*.8+sd*sin(t*1.4+tt*4.+uP[0].x)*.7)*q*q; n=normalize(sd*normal.x+ud*normal.z+tg*normal.y); tint=mix(vec3(1.),vec3(2.2,.7,.7),uHurt);
`;
const armMat = (uniforms: Record<string, { value: unknown }>) => critterMat('octopus', ZERO, { vhead: 'attribute vec4 ani; varying vec4 vK; uniform vec3 uP[4]; uniform vec2 uFace; uniform float uRad,uHurt;', vert: ARM, frag: WET.frag, uniforms });
/** One material of each sort used here. Drawing something tiny with them early on gets the shaders ready before a fight begins. */
export const enemyMats = () => [whaleMat(), critterMat('shark', ZERO, WET), critterMat('crab', ZERO), armMat({ uP: { value: [0, 1, 2, 3].map((i) => new THREE.Vector3(0, -60 - i * 0.01, 0)) }, uRad: { value: 0.01 }, uHurt: { value: 0 }, uFace: { value: new THREE.Vector2(0, -1) } })];
/** Models to build ahead, so that the first fight does not begin with a stutter. */
export const enemyModels: (() => unknown)[] = [crabGeo, () => sharkGeo(false), tentGeo, squidGeo, () => sharkGeo(true)];
export class Tentacle {
  mesh: THREE.Mesh; p = [0, 1, 2, 3].map(() => new THREE.Vector3()); hurt = { value: 0 }; rad = { value: 1.1 }; /** horizontal direction towards the ship */ face = { value: new THREE.Vector2(0, -1) }; private set = false;
  constructor() {
    this.mesh = new THREE.Mesh(tentGeo(), armMat({ uP: { value: this.p }, uRad: this.rad, uHurt: this.hurt, uFace: this.face })); this.mesh.frustumCulled = false;
    // at rest the arm leans back two metres from the ship before it curls forward: that tells which way the ship lies
    tick(this.mesh, (dt) => { const [a, b] = this.p, x = a.x - b.x, z = a.z - b.z, l = Math.hypot(x, z), f = this.face.value; if (Math.abs(l - 2) > 0.02) return; if (!this.set) { f.set(x / l, z / l); this.set = true; return; } const y = Math.atan2(f.y, f.x), w = y + wrapPi(Math.atan2(z, x) - y) * (1 - Math.exp(-3 * dt)); f.set(Math.cos(w), Math.sin(w)); });
  }
  /** Point on the curve, for hits and grabs. */
  at(t: number, o: THREE.Vector3) { const i = 1 - t, [a, b, c, d] = this.p; return o.set(0, 0, 0).addScaledVector(a, i * i * i).addScaledVector(b, 3 * i * i * t).addScaledVector(c, 3 * i * t * t).addScaledVector(d, t * t * t); }
  dispose() { this.mesh.removeFromParent(); (this.mesh.material as THREE.Material).dispose(); }
}
/**
 * A shark that swims by itself: it beats harder when it hurries, curls into its turns and opens its mouth now and then.
 * rate = tail beats (radians per second) at ease, amp = sideways swing of the tail in model units.
 */
export const swimmer = (g: THREE.BufferGeometry, rate: number, amp: number, bend: number, tail: number) => {
  const an = new THREE.Vector4(Math.random() * 9, amp * 0.31, 0, 0), p = new THREE.Vector3(NaN), q = new THREE.Vector3(), d = new THREE.Vector3(); let yaw = 0, v = 0, cruise = 3; void tail;
  return tick(new THREE.Mesh(g, critterMat('shark', an, WET)), (dt, m) => {
    const e = m.matrixWorld; q.setFromMatrixPosition(e); d.setFromMatrixColumn(e, 2); const y = Math.atan2(d.x, d.z); if (!Number.isNaN(p.x) && dt > 0.001) { const s = Math.min(14, q.distanceTo(p) / dt), w = wrapPi(y - yaw) / dt; v = damp(v, s, 4, dt); cruise = damp(cruise, Math.max(3, v), 0.05, dt); an.z = damp(an.z, clamp(-w * 0.42 * bend, -1.5, 1.5), 3, dt); an.y = damp(an.y, amp * 0.31 * clamp(0.55 + v * 0.12, 0.6, 1.6), 3, dt); an.w = damp(an.w, v > 7.5 ? 1 : 0.25 + 0.25 * Math.sin(an.x * 0.13), 3, dt); } an.x += dt * rate * clamp(0.5 + v * 0.11, 0.6, 1.5); p.copy(q); yaw = y;
  });
};
