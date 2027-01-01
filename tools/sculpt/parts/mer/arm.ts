import { bell, cross, dot, egg, fbm, mix, noise, rod, sat, Sdf, smin, smax, smooth, sub, unit, V3 } from '../../kit';
import type { Part } from '../../part';
import { around, flat, sixWays } from '../../unwrap';
import { B } from '../../../../src/render/bones';
import { armBind, J, limb } from '../../body';
import { handA, handSkin } from '../hand';
import { scaleAt, scaleUp } from './scales';

const X = J.wri[0], Z = J.wri[2], at = (u: number, v: number, w: number): V3 => [X - u, J.wri[1] - v, Z - w];
/** Upper arm with shoulder and biceps, joining the forearm of the sailors' hand. */
const upper = (() => { const t = limb([[102, 3.6, 3.9, X, Z + 0.1], [108, 3.95, 4.2, X, Z + 0.1], [114, 4.35, 4.6, X, Z], [120, 4.5, 5.1, X, Z - 0.1], [127, 4.7, 5.4, X - 0.1, Z - 0.1], [134, 5.1, 5.6, X - 0.4, Z], [140, 5.5, 5.8, X - 1.0, Z + 0.1], [145, 4.4, 4.8, X - 2.0, Z + 0.2], [147, 2.5, 3, X - 2.6, Z + 0.2]]), bi = egg([X - 0.2, 123.5, Z - 2.6], [3.2, 7.2, 3.0]), tri = egg([X + 0.2, 126, Z + 2.2], [3.2, 8, 3.0]), del = egg([X + 0.6, 138.5, Z], [4.9, 6.8, 5.5]); return (x: number, y: number, z: number) => smin(smin(smin(t(x, y, z), bi(x, y, z), 2), tri(x, y, z), 2), del(x, y, z), 2); })();
/** Skin between the fingers, as far as the middle joint, a little slack. */
const webs = (() => { const w = [3.15, 1.02, -1.1, -3.05], L = [8.1, 9.0, 8.4, 6.7], lean = [-0.02, -0.01, 0.015, 0.045], on = (i: number, a: number): V3 => { const s = L[i] * a, b = 0.2 + 0.5 * a; return at(-0.35 + Math.sin(b) * s * 0.75, 8.4 + Math.cos(b) * s, w[i] + lean[i] * s); }, T: [V3, V3, V3][] = []; for (let i = 0; i < 3; i++) { const a = on(i, -0.05), b = on(i + 1, -0.05), c = on(i, 0.56), d = on(i + 1, 0.56), m: V3 = [(c[0] + d[0]) / 2 + 0.1, (c[1] + d[1]) / 2 + 1.3, (c[2] + d[2]) / 2]; T.push([a, b, m], [a, m, c], [b, d, m]); } T.push([at(0.3, 3.4, 3.4), at(1.2, 6.6, 5.5), at(-0.2, 7.6, 3.6)]);
  const tri = ([a, b, c]: [V3, V3, V3]): Sdf => { const ba = sub(b, a), cb = sub(c, b), ac = sub(a, c), n = cross(ba, ac), n1 = cross(ba, n), n2 = cross(cb, n), n3 = cross(ac, n), l = dot(n, n); return (x, y, z) => { const p: V3 = [x, y, z], pa = sub(p, a), pb = sub(p, b), pc = sub(p, c), ins = Math.sign(dot(n1, pa)) + Math.sign(dot(n2, pb)) + Math.sign(dot(n3, pc)), e = (d: V3, q: V3) => { const t = sat(dot(d, q) / dot(d, d)); return (q[0] - d[0] * t) ** 2 + (q[1] - d[1] * t) ** 2 + (q[2] - d[2] * t) ** 2; }; return Math.sqrt(Math.abs(ins) >= 2 ? dot(n, pa) ** 2 / l : Math.min(e(ba, pa), e(cb, pb), e(ac, pc))) - 0.13; }; };
  const F = T.map(tri); return (x: number, y: number, z: number) => { if (y > 86 || y < 70) return 9; let d = 9; for (const f of F) d = smin(d, f(x, y, z), 0.05); return d; }; })();
void unit; void rod;
const skin: Sdf = (x, y, z) => { if (y > 116) return upper(x, y, z); let d = handSkin(x, y, z); if (y > 106) d = mix(d, upper(x, y, z), smooth(106, 116, y)); return y < 88 ? smin(d, webs(x, y, z), 0.45) : d; };
/** Scales run down the outside of the forearm onto the back of the hand, and lie on the shoulder. */
const SC = 1.02, where = (x: number, y: number, z: number) => { const a = Math.atan2(x - X, -(z - Z) + 0.3), out = Math.cos(a - 1.95), fore = smooth(83, 88.5, y) * smooth(121, 110, y) * smooth(0.1, 0.95, out + 0.25 * smooth(90, 100, y)), sh = smooth(122, 133, y) * smooth(0.0, 0.9, out + 0.35); return Math.max(fore, sh * 0.95); };
const scale = (x: number, y: number, z: number) => { if (y < 82) return null; const a = Math.atan2(x - X, -(z - Z)), q = scaleAt((a * 4.1) / SC + 20, (150 - y) / (SC * 0.72)), cy = 150 - (q.j + 0.7) * SC * 0.72, ca = ((q.i + (q.j & 1 ? 0.5 : 0) - 20) * SC) / 4.1, r = Math.hypot(x - X, z - Z), m = where(X + Math.sin(ca) * r, cy, Z - Math.cos(ca) * r); return m > 0.14 + 0.84 * q.r ? { q, m } : null; };
const full: Sdf = (x, y, z) => { const d = skin(x, y, z); if (Math.abs(d) > 0.7) return d; const s = scale(x, y, z); return s ? d - 0.13 * scaleUp(s.q) * smooth(0.1, 0.4, s.m) : d; };

export function arm(): Part { const old = handA(), paint = old.layers[0].paint!, cut = (y: number) => y > 92.5; return {
  name: 'mer.arm', mirror: true, lo: [11, 66, -8], hi: [27, 149, 9], cell: 0.15, tris: [900, 250, 70], texel: 7, slots: ['skin', 'blush', 'scale', 'white'], hull: skin, keep: (_x, y) => y < 146,
  layers: [{ f: full, paint: (o, x, y, z, n) => { paint(o, x, y, z, n); o.c = 0; if (y > 108) { o.b = 0.1 + 0.2 * fbm(x * 0.6, y * 0.6, z * 0.6, 3) + 0.25 * bell(y - 112, 3) * smooth(0, 3, z - Z); o.shade = 0.92 + 0.14 * (fbm(x, y, z, 3) - 0.5); o.gloss = 0.3; } const w = y < 88 && webs(x, y, z) < handSkin(x, y, z) ? 1 : 0; if (w) { o.c = 0.8; o.b = 0.2; o.shade = 1.0 + 0.3 * noise(x * 3, y * 1.2, z * 3); o.gloss = 0.6; }
    const s = scale(x, y, z); if (s && o.d < 0.05) { o.c = (0.5 + 0.5 * s.m) * smooth(0, 0.1, s.q.e); o.b *= 1 - o.c; o.shade *= (0.74 + 0.36 * s.q.t) * (0.84 + 0.34 * s.q.r); o.gloss = 0.7; } o.c = sat(o.c); void mix; void smax; } }],
  under: { 'mer.wear.ondri': (_x, y) => 126 - y, 'mer.wear.kessrin': (x, y) => Math.min(x > 15.5 ? 131 - y : 139 - y, Math.max(y - 105.5, 93.5 - y)), 'mer.wear.sellin': (_x, y) => 103 - y, 'mer.wear.pim': (_x, y) => 107 - y },
  bind: (x, y, z) => (y > 86 ? armBind(y > 119 ? x + 3.5 : x, y) : old.bind(x, y, z)), focus: (_x, y) => (y < 86 ? 1.5 : y > 120 ? 0.5 : 0.8),
  charts: [around([X, 100, Z], 4.4, 270, { where: (_x, y) => cut(y), scale: 0.8 }), flat([1, 0, 0], [0, 1, 0], { where: (_x, y) => !cut(y), bias: 0.15, scale: 1.1 }), flat([-1, 0, 0], [0, 1, 0], { where: (_x, y) => !cut(y), bias: 0.15, scale: 0.9 }), ...sixWays({ where: (_x, y) => !cut(y), scale: 0.9 })] }; }
void B;
