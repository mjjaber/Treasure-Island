import { pistol, scatter } from './goods';
import { mixHex, Sculpt, tone, V3 } from './sculpt';
import { lerp, sat, smooth, TAU } from '../core/math';

/**
 * Blades, from the rusty cutlass everybody owns to the ones with names (see world/legends.ts), and two guns with a temper.
 * Like all tools they are gripped at the origin and point along -Z; the cutting edge looks towards -Y.
 */
const MET = 0.25, Z0 = -0.07;
const hash = (a: number, b: number) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5; return s - Math.floor(s); };
/** Soft blotches, 0..1. */
const blot = (x: number, y: number) => { const i = Math.floor(x), j = Math.floor(y), u = smooth(0, 1, x - i), v = smooth(0, 1, y - j); return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v); };

interface Blade { /** length */ L: number; /** the middle line, and half the width, along the blade: t = 0 at the guard, 1 at the point */ c: (t: number) => number; w: (t: number) => number; /** the cutting edge and the back moved out (+) or in */ edge?: (t: number) => number; back?: (t: number) => number; /** half the thickness */ th?: number; /** colour: along, across (0 edge .. 1 back), 0 = bevel, 1 = flat, 2 = groove */ col: (t: number, v: number, part: number) => number; /** light of its own, by part */ glow?: [number, number, number]; groove?: boolean; n?: number; surf?: 'metal' | 'plain' | 'rock' | 'plaster'; }
/** Gives back the functions that say where things lie on it, for what is set into the blade. */
function blade(g: Sculpt, b: Blade) {
  const n = b.n ?? 26, T = b.th ?? 0.006, z = (t: number) => Z0 - t * b.L, lo = (t: number) => b.c(t) - b.w(t) - (b.edge?.(t) ?? 0), hi = (t: number) => b.c(t) + b.w(t) + (b.back?.(t) ?? 0), th = (t: number) => T * (1 - t * 0.35) * (1 - 0.96 * sat((t - 0.93) * 14)), y = (t: number, v: number) => lo(t) + (hi(t) - lo(t)) * v;
  // edge, bevel, flat, groove, flat, back
  const P: [number, number, number][] = b.groove === false ? [[0, 0.03, 0], [0.36, 1, 1], [0.72, 1, 1], [1, 0.45, 1]] : [[0, 0.03, 0], [0.32, 1, 1], [0.52, 0.96, 2], [0.62, 0.36, 2], [0.74, 0.96, 1], [1, 0.6, 1]];
  for (const s of [-1, 1]) for (let k = 0; k < P.length - 1; k++) { const p = P[k], q = P[k + 1], part = p[2] === 2 && q[2] !== 0 ? 2 : p[2]; g.mat(b.surf ?? 'metal', b.surf ? 3 : MET); const fade = (t: number) => (t < 0.06 || t > 0.8 ? 0 : 1); g.patch((t, u) => { const v = p[0] + (q[0] - p[0]) * u, d = p[1] + (q[1] - p[1]) * u, e = part === 2 ? lerp(0.96, d, fade(t)) : d; return [s * e * th(t), y(t, v), z(t)]; }, n, 1, { flip: s > 0, along: true, glow: b.glow?.[part], col: (t, u) => b.col(t, p[0] + (q[0] - p[0]) * u, part) }); }
  g.patch((t, u) => [(u - 0.5) * 1.2 * th(t), hi(t), z(t)], n, 1, { glow: b.glow?.[1], col: (t) => b.col(t, 1, 1) });
  return { z, lo, hi, th, y, /** a line of light let into both sides */ inlay: (pts: [number, number][], r: number, hex: number, glow: number) => { for (const s of [-1, 1]) g.mat('plain').color(hex, glow).tube(pts.map(([t, v]): V3 => [s * (th(t) * 0.96 + r * 0.25), y(t, v), z(t)]), pts.map((_, i) => r * (i === 0 || i === pts.length - 1 ? 0.35 : 1)), 4); }, stud: (t: number, v: number, r: number, hex: number, glow = 0, seg = 9) => { for (const s of [-1, 1]) g.color(hex, glow).stud([s * th(t) * 0.94, y(t, v), z(t)], [s, 0, 0], r, r * 0.5, seg); } };
}
/** A wound handle: `hex` the cord, `k` how lumpy. */
function grip(g: Sculpt, hex: number, k = 0.14, r = 0.0155, ry = 0.019, surf: 'bark' | 'thatch' | 'cloth' | 'metal' = 'bark', n = 22) {
  const P: V3[] = [], R: [number, number][] = []; for (let i = 0; i <= n; i++) { const t = i / n, q = 1 + 0.16 * Math.sin(t * Math.PI) + (i % 2 ? k : 0) * 0.5; P.push([0, 0, 0.078 - 0.142 * t]); R.push([r * q, ry * q]); } g.mat(surf, 4).tube(P, R, 10, { up: [0, 1, 0], col: (i, j) => tone(hex, (i % 2 ? 1.1 : 0.62) * (0.85 + 0.3 * hash(i, j))) });
}
const arc = (n: number, f: (t: number) => V3): V3[] => Array.from({ length: n + 1 }, (_, i) => f(i / n));
/** Thick at the root, thin at the tip. */
const taper = (n: number, a: number, b: number): number[] => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * (i / n));
const horn = (g: Sculpt, p: V3[], r: number, seg = 7) => g.tube(p, taper(p.length - 1, r, r * 0.12), seg);

/** The cutlass everybody starts with. It has been in the sea, in a barrel, in an argument and in the sea again. */
function rusty(g: Sculpt) {
  const IR = 0x5f5a58, RUST = 0x8f4722, DEEP = 0x5a2b1a, EDGE = 0xd4dce0;
  grip(g, 0x6b4a30, 0.3, 0.0155, 0.0195, 'thatch'); g.mat('bark', 4).color(0x7a2f24); for (const z of [0.05, 0.043, 0.036]) g.push(0, 0, z, 0, Math.PI / 2).turn([[0.019, -0.004], [0.0215, 0], [0.019, 0.004]], 10).pop();
  // pommel: a lump of iron with a worn coin hammered onto it
  g.mat('metal', MET).color(IR).push(0, 0, 0.086, 0, Math.PI / 2).turn([[0.014, -0.012], [0.02, -0.004, 1], [0.0255, 0.008], [0.0235, 0.021], [0.016, 0.027], [0, 0.028]], 10, { shape: (a) => 1 + 0.05 * Math.cos(a * 3 + 1) }).color(0xc08c3e).turn([[0.0155, 0.026], [0.016, 0.0295, 1], [0.012, 0.0305], [0, 0.0303]], 12).pop();
  // a rag somebody tied there once, and never took off
  for (const [a, w, l] of [[0.25, 0.016, 0.15], [-0.35, 0.012, 0.11]]) g.mat('cloth', 4).patch((u, v) => { const q = v * l; return [(u - 0.5) * w * (1 - v * 0.35) + Math.sin(a) * q * 0.5 + 0.006 * Math.sin(v * 8 + a * 5), -0.02 - q, 0.077 + 0.014 * Math.sin(v * 7 + a * 9) + q * 0.16]; }, 3, 9, { thick: 0.0018, col: (u, v) => tone(0xb0342a, (v > 0.85 ? 0.62 : 0.95) * (0.8 + 0.35 * blot(u * 3, v * 7 + a))) }); g.color(0x9c2c24).push(0, 0, 0.075, 0, Math.PI / 2).turn([[0.0185, -0.006], [0.0225, 0], [0.0185, 0.006]], 9, { shape: (a) => 1 + 0.07 * Math.cos(a * 4) }).pop();
  // guard: half a bowl beaten out of an old pan, dented, bitten and patched
  const old = (u: number, v: number) => { const q = blot(u * 9 + 3, v * 5 + 1); return q > 0.56 ? mixHex(RUST, DEEP, blot(u * 17, v * 9)) : tone(IR, 0.75 + 0.6 * blot(u * 13 + 8, v * 8)); };
  g.mat('metal', MET).patch((u, v) => { const a = (u - 0.5) * 4.3, bite = v > 0.85 && Math.abs(u - 0.68) < 0.05 ? 0.012 : 0, r = 0.016 + v * 0.066 - bite + 0.0024 * Math.sin(a * 5) * v, dent = 0.008 * Math.exp(-(((u - 0.34) * 9) ** 2) - ((v - 0.6) * 5) ** 2); return [Math.sin(a) * r * 0.84, -Math.cos(a) * r - 0.006 * v, Z0 + 0.006 + 0.04 * v * v + dent]; }, 30, 6, { thick: 0.0035, flip: true, back: DEEP, col: (u, v) => (v > 0.93 ? tone(0x8d8a86, 1.1) : old(u, v)) });
  for (const u of [0.24, 0.3, 0.27]) { const a = (u - 0.5) * 4.3, r = 0.05 + (u === 0.27 ? 0.012 : 0); g.color(0x9a948c).stud([Math.sin(a) * r * 0.84, -Math.cos(a) * r, Z0 + 0.018], [0, 0, -1], 0.0034, 0.0026, 6); }
  g.mat('metal', MET).tube([[0, -0.08, -0.03], [0, -0.09, 0.0], [0, -0.084, 0.04], [0, -0.055, 0.075], [0, -0.02, 0.09]], [[0.009, 0.004], [0.0075, 0.0045], [0.007, 0.004], [0.007, 0.004], [0.006, 0.004]], 7, { up: [0, 0, 1], col: (i, j) => (hash(i, j + 2) > 0.55 ? RUST : IR) }); horn(g.color(IR), [[0, 0.014, Z0], [0, 0.05, Z0 - 0.008], [0, 0.08, Z0 + 0.004], [0, 0.088, Z0 + 0.026]], 0.0095); g.color(tone(IR, 1.15)).box(0, 0.002, Z0 + 0.002, 0.032, 0.058, 0.014, 0.004);
  // blade: broad, heavy at the point, eaten by salt at the root, notched by other people's blades, and ground bright again and again
  const N = [0.2, 0.33, 0.37, 0.56, 0.71, 0.78], nick = (t: number) => N.reduce((m, q, i) => Math.max(m, (1 - Math.abs(t - q) / (0.011 + 0.006 * (i % 3))) * (0.006 + 0.004 * (i % 2))), 0);
  const B = blade(g, { L: 0.75, n: 56, th: 0.0062, c: (t) => t * t * 0.125 + 0.004, w: (t) => 0.025 + 0.014 * smooth(0.2, 0.82, t) - 0.039 * smooth(0.9, 1, t) ** 2, edge: (t) => -nick(t), back: (t) => (t > 0.76 ? -0.05 * smooth(0.76, 1, t) + 0.006 * Math.sin((t - 0.76) * 26) : 0), col: (t, v, part) => { const bare = tone(EDGE, 0.82 + 0.3 * blot(t * 40, v * 3)); if (part === 0) return v < 0.1 && nick(t) > 0.001 ? 0x8b8f90 : mixHex(bare, RUST, 0.55 * smooth(0.25, 0, t)); const q = blot(t * 15 + 2, v * 4 + part) * 0.65 + blot(t * 38, v * 9) * 0.35, r = smooth(0.66 - 0.42 * (1 - t) ** 2 - (part === 2 ? 0.16 : 0), 0.78 - 0.25 * (1 - t), q); return mixHex(tone(0x959a9c, 0.72 + 0.4 * blot(t * 26 + 7, v * 6)), q > 0.7 ? DEEP : RUST, r); } });
  g.mat('metal', MET); for (let i = 0; i < 3; i++) B.stud(0.045 + i * 0.045, 0.56, 0.0055 - i * 0.0008, 0xb98a40); // brass plugs where a maker's mark used to be
  g.mat('thatch', 6).color(0xa88c62); for (let i = 0; i < 3; i++) g.push(0, 0.006, Z0 - 0.012 - i * 0.008, 0, Math.PI / 2, 0, [0.34, 1, 1]).turn([[0.031, -0.0035], [0.034, 0], [0.031, 0.0035]], 10).pop(); // twine, because the blade is loose
}

/** Undertow: a breaking wave of sea glass, with coral grown up its back. */
function tide(g: Sculpt) {
  const A = 0x0e5f78, M = 0x2bb7b0, F = 0xd8fff4, CO = 0xff7d6a; grip(g, 0x2d5560, 0.2, 0.0155, 0.019, 'bark'); const pearl = (x: number, y: number, z: number, r: number) => g.mat('plain').color(0xf4f4ff, 0.3).ball(x, y, z, r, r, r, 9);
  g.mat('metal', MET).color(0x3f8f86); horn(g, arc(14, (t) => { const a = t * 5.2; return [0.004 * Math.sin(a), Math.cos(a) * (0.03 - t * 0.022) - 0.0, 0.1 + Math.sin(a) * (0.03 - t * 0.022)]; }), 0.0095); pearl(0, 0, 0.1, 0.0125);
  // guard: two rollers curling away from each other
  for (const [s, k] of [[-1, 1.25], [1, 0.9]]) for (let i = 0; i < 3; i++) g.mat(i ? 'metal' : 'plain', MET).color([M, 0x3f9f98, 0x2a6f78][i], i ? 0 : 0.35), horn(g, arc(16, (t) => { const a = t * 5.4, r = (0.052 - t * 0.04) * k * (1 - i * 0.14); return [(i - 1) * 0.011 * (1 - t), s * (0.012 + 0.046 * k - Math.cos(a) * r * 0.95) * 1, Z0 + 0.012 + (i - 1) * 0.003 - Math.sin(a) * r * 0.8]; }), 0.0095 - i * 0.0016); pearl(0, -0.07, Z0 + 0.014, 0.008); pearl(0, 0.052, Z0 + 0.014, 0.006); g.mat('metal', MET).color(0x3f8f86).box(0, 0, Z0 + 0.004, 0.032, 0.05, 0.018, 0.006);
  g.tube(arc(8, (t) => [0, -0.082 + 0.05 * t * t, -0.04 + 0.13 * t]), [0.0065, 0.006, 0.005], 7);
  const wave = (t: number) => 0.006 * Math.sin(t * 21) * smooth(0, 0.2, t); const B = blade(g, { L: 0.8, n: 44, th: 0.008, surf: 'plain', c: (t) => 0.02 * Math.sin(t * 6.3) + t * t * 0.11, w: (t) => 0.025 + 0.017 * Math.sin(t * 2.9) - 0.04 * smooth(0.86, 1, t) ** 2, edge: (t) => wave(t), glow: [0.55, 0.16, 0.4], col: (t, v, p) => (p === 0 ? mixHex(F, M, smooth(0.05, 0.32, v)) : mixHex(mixHex(M, A, smooth(0.3, 1, v)), F, 0.5 * smooth(0.72, 0.9, blot(t * 20, v * 5 + t * 6)))) });
  B.inlay(arc(18, (t) => [0.05 + t * 0.78, 0.57 + 0.09 * Math.sin(t * 19), 0]).map((p) => [p[0], p[1]]), 0.0024, 0xc8fff2, 0.9); for (let i = 0; i < 5; i++) B.stud(0.12 + i * 0.13, 0.8, 0.004 - i * 0.0004, 0xeafffb, 0.7);
  // coral
  g.mat('rock', 6).color(CO); for (let i = 0; i < 7; i++) { const t = 0.03 + i * 0.075, h = 0.05 - i * 0.005, s = i % 2 ? 1 : -1, y = B.hi(t) - 0.004; horn(g, [[0, y, B.z(t)], [s * 0.005, y + h * 0.5, B.z(t) - 0.008], [s * 0.002, y + h, B.z(t) - 0.026]], 0.0058); horn(g, [[s * 0.003, y + h * 0.45, B.z(t) - 0.007], [s * 0.014, y + h * 0.7, B.z(t) - 0.004], [s * 0.017, y + h * 0.95, B.z(t) - 0.012]], 0.0036); g.mat('plain').color(0xffd0b8, 0.35).ball(s * 0.002, y + h, B.z(t) - 0.026, 0.0034, 0.0034, 0.0034, 5).mat('rock', 6).color(CO); }
}
/** Old Grudge: a saw of black volcano glass that never went out. */
function ember(g: Sculpt) {
  const K = 0x1d181c, H = 0xff5a14, Y = 0xffc040; grip(g, 0x3b2420, 0.3, 0.0165, 0.02, 'bark'); g.mat('metal', MET).color(0x4a4244);
  // pommel: a claw around a live coal
  g.mat('plain').color(H, 1).ball(0, 0, 0.108, 0.0165, 0.0165, 0.0165, 8, { shape: (a) => 1 + 0.08 * Math.cos(a * 3) }); g.mat('metal', MET).color(0x4a4244); for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.4; horn(g, [[Math.sin(a) * 0.013, Math.cos(a) * 0.013, 0.082], [Math.sin(a) * 0.026, Math.cos(a) * 0.026, 0.102], [Math.sin(a) * 0.014, Math.cos(a) * 0.014, 0.13]], 0.007); }
  // guard: two rows of horns, the lower pair reaching round the fist
  for (const s of [-1, 1]) { horn(g, [[s * 0.008, -0.02, Z0 + 0.008], [s * 0.03, -0.065, Z0 + 0.0], [s * 0.026, -0.1, Z0 + 0.03], [s * 0.01, -0.108, Z0 + 0.075]], 0.0125); horn(g, [[s * 0.006, 0.02, Z0 + 0.004], [s * 0.022, 0.055, Z0 - 0.012], [s * 0.014, 0.1, Z0 - 0.045]], 0.011); horn(g, [[s * 0.012, 0, Z0], [s * 0.045, -0.01, Z0 - 0.012], [s * 0.058, -0.008, Z0 - 0.05]], 0.0085); } g.box(0, 0, Z0 + 0.006, 0.036, 0.06, 0.022, 0.005); g.mat('plain').color(Y, 1); for (const s of [-1, 1]) g.stud([s * 0.018, 0, Z0 + 0.006], [s, 0, 0], 0.009, 0.005, 6);
  // blade: teeth along the edge, big near the guard
  const saw = (t: number) => { const q = (t * 11) % 1; return (1 - q) ** 1.4 * (0.021 - 0.012 * t) * smooth(0.98, 0.9, t) * smooth(0.0, 0.05, t); }, chip = (t: number) => 0.006 * hash(Math.floor(t * 23), 3) * smooth(0.95, 0.85, t);
  const B = blade(g, { L: 0.78, n: 66, th: 0.009, c: (t) => t * t * 0.1, w: (t) => 0.026 + 0.013 * t - 0.038 * smooth(0.84, 1, t), edge: saw, back: chip, groove: false, surf: 'plain', col: (t, v, p) => (p === 0 && v < 0.1 ? mixHex(0x9a3a1a, H, 0.5) : mixHex(K, 0x4b3c48, blot(t * 24, v * 5) * 0.9)), glow: [0.05, 0, 0] });
  const C: [number, number][][] = [[[0.02, 0.5], [0.12, 0.62], [0.2, 0.45], [0.31, 0.58], [0.4, 0.5], [0.52, 0.66], [0.63, 0.5], [0.74, 0.62], [0.86, 0.5]], [[0.2, 0.45], [0.24, 0.3], [0.3, 0.2]], [[0.4, 0.5], [0.45, 0.33], [0.44, 0.15]], [[0.52, 0.66], [0.57, 0.84], [0.63, 0.95]], [[0.12, 0.62], [0.15, 0.8], [0.22, 0.93]], [[0.63, 0.5], [0.69, 0.32], [0.74, 0.18]]]; C.forEach((c, i) => { B.inlay(c, i ? 0.0021 : 0.0032, i ? H : 0xff8a2a, 1); if (!i) B.inlay(c, 0.0017, 0xffe9a0, 1); });
  // a broken chain: somebody tried to hold it back
  g.mat('metal', MET).color(0x6a5c58); for (let i = 0; i < 5; i++) { const y = -0.03 - i * 0.021, tw = i % 2; g.push(0.004 * Math.sin(i * 2), y, 0.118 + i * 0.006, tw * 1.57).tube(arc(10, (t) => [Math.sin(t * TAU) * 0.0075, Math.cos(t * TAU) * 0.0125, 0]), [0.0026], 5, { loop: true }).pop(); }
}
/** Thin Moon: a crescent, and all the other phases along it. */
function moon(g: Sculpt) {
  const P = 0xdfe0f4, D = 0x6f74b8, G = 0xf2edff; grip(g, 0x3a3a68, 0.12, 0.0145, 0.018, 'cloth'); g.mat('metal', MET).color(0xb8bcd8).tube(arc(40, (t) => { const q = t * TAU * 4, r = 1.12 + 0.16 * Math.sin(t * Math.PI); return [Math.sin(q) * 0.0145 * r, Math.cos(q) * 0.018 * r, 0.076 - t * 0.138]; }), [0.0016], 3);
  g.mat('plain').color(G, 0.85).ball(0, 0, 0.108, 0.0165, 0.0165, 0.0165, 12); g.mat('metal', MET).color(0xb8bcd8).push(0, 0, 0.086, 0, Math.PI / 2).turn([[0.013, -0.008], [0.019, 0], [0.015, 0.008]], 12).pop(); for (const s of [-1, 1]) horn(g, arc(10, (t) => { const a = -1.9 + t * 3.1; return [s * 0.001, s * Math.cos(a) * 0.0225, 0.108 + Math.sin(a) * 0.0225]; }), 0.0036, 6);
  // guard: a small crescent lying across the blade, horns forward, and a thin ring for the fist
  for (const s of [-1, 1]) { horn(g.color(0xc8cbe6), arc(12, (t) => { const a = t * 1.9; return [0, s * Math.sin(a) * 0.085, Z0 + 0.022 - (1 - Math.cos(a)) * 0.055]; }), 0.0135, 8); g.mat('plain').color(G, 1).ball(0, s * 0.083, Z0 - 0.062, 0.0052, 0.0052, 0.0052, 7).mat('metal', MET); } g.color(0xb8bcd8).tube(arc(14, (t) => [0, -0.05 - 0.042 * Math.sin(t * Math.PI), Z0 + 0.016 + t * 0.15]), [0.0042, 0.0046, 0.0042], 6);
  const B = blade(g, { L: 0.82, n: 40, th: 0.0062, groove: false, c: (t) => 0.25 * t * t - 0.07 * Math.sin(t * Math.PI), w: (t) => 0.018 + 0.03 * Math.sin(t * Math.PI) ** 0.9 - 0.017 * smooth(0.82, 1, t), glow: [0.7, 0.2, 0.2], surf: 'plain', col: (t, v, p) => (p === 0 ? mixHex(0xffffff, P, v * 3) : mixHex(P, D, smooth(0.35, 1, v) * 0.85 + 0.15 * blot(t * 18, v * 6))) });
  // the moon from new to full and back
  for (let i = 0; i < 7; i++) { const t = 0.12 + i * 0.115, k = 1 - Math.abs(i - 3) / 3.4, r = 0.0105; B.stud(t, 0.66, r, 0x343a78, 0.1, 14); for (const s of [-1, 1]) g.color(0xfff8e0, 1).patch((u, v) => { const a = (u - 0.5) * Math.PI, x0 = Math.cos(a) * r * 0.84, x1 = x0 * (1 - 2 * k); return [s * (B.th(t) + r * 0.5), B.y(t, 0.66) + Math.sin(a) * r * 0.84, B.z(t) + (i > 3 ? -1 : 1) * (x1 + (x0 - x1) * v)]; }, 8, 1, { flip: (s > 0) === (i > 3) }); }
  g.mat('plain').color(0xfff6ff, 1); for (let i = 0; i < 4; i++) { const y = -0.03 - i * 0.02; g.ball(0.003 * Math.sin(i * 3), y, 0.11 + 0.004 * i, 0.0035 - i * 0.0004, 0.0035 - i * 0.0004, 0.0035 - i * 0.0004, 5); }
}
/** Mother's Tooth: bone, runes, and a row of smaller teeth that are still growing. */
function bone(g: Sculpt) {
  const W = 0xe6dcc0, O = 0xa8926a, R = 0x86ff58; grip(g, 0x8a6a48, 0.34, 0.016, 0.02, 'thatch'); g.mat('plaster', 4).color(W);
  // pommel: a knuckle; guard: a vertebra with its wings
  for (const s of [-1, 1]) g.ball(0, s * 0.012, 0.098, 0.016, 0.0165, 0.017, 9); for (const s of [-1, 1]) { horn(g, [[0, s * 0.015, Z0 + 0.01], [0, s * 0.055, Z0 + 0.016], [0, s * 0.09, Z0 - 0.004], [0, s * 0.112, Z0 - 0.04]], 0.0165, 8); horn(g, [[s * 0.012, 0, Z0 + 0.008], [s * 0.04, -0.004, Z0 + 0.02], [s * 0.06, 0.0, Z0 + 0.05]], 0.0125, 7); } g.ball(0, 0, Z0 + 0.008, 0.027, 0.034, 0.017, 10); g.color(O).tube(arc(10, (t) => [0, -0.03 - 0.062 * Math.sin(t * 2.6), Z0 + 0.02 + 0.155 * t]), [0.008, 0.0065, 0.005], 7);
  const lump = (t: number) => 0.003 * Math.sin(t * 31) * smooth(0, 0.2, t) * smooth(1, 0.85, t); const B = blade(g, { L: 0.8, n: 40, th: 0.0105, surf: 'plaster', c: (t) => t * t * 0.2 - 0.012 * Math.sin(t * 5), w: (t) => 0.034 - 0.006 * t - 0.03 * smooth(0.7, 1, t) ** 1.5, edge: lump, back: lump, col: (t, v, p) => mixHex(p === 0 ? 0xfff6e0 : W, O, (p === 2 ? 0.55 : 0.1) + 0.6 * smooth(0.5, 0.9, blot(t * 22, v * 4)) * (p === 0 ? 0.3 : 1)) });
  // teeth along the back
  g.mat('plaster', 4).color(0xf6eed8); for (let i = 0; i < 9; i++) { const t = 0.06 + i * 0.09, h = 0.036 - i * 0.0024, y = B.hi(t) - 0.006; horn(g, [[0, y, B.z(t) + 0.008], [0, y + h * 0.6, B.z(t) + 0.004], [0, y + h, B.z(t) + 0.02]], 0.0092 - i * 0.0005, 7); }
  // runes
  const U: [number, number][][][] = [[[[0, 0], [0, 1]], [[0, 1], [1, 0.6]]], [[[0, 0], [0.5, 1], [1, 0]]], [[[0.5, 0], [0.5, 1]], [[0, 0.35], [1, 0.75]]], [[[0, 1], [1, 0.5], [0, 0]]], [[[0, 0], [1, 1]], [[0, 1], [1, 0]]], [[[0, 0], [0, 1], [1, 1], [1, 0.3]]]]; for (let i = 0; i < 9; i++) for (const s of U[(i * 5) % 6]) B.inlay(s.map(([a, b]) => [0.1 + i * 0.078 + a * 0.038, 0.44 + b * 0.27]), 0.0022, R, 0.95);
  // sinew, a feather and two small teeth on a string
  g.mat('thatch', 5).color(0xb49468); for (let i = 0; i < 4; i++) g.push(0, 0, Z0 - 0.014 - i * 0.008, 0, Math.PI / 2, 0, [0.48, 1, 1]).turn([[0.033, -0.0035], [0.036, 0], [0.033, 0.0035]], 10).pop(); g.tube(arc(8, (t) => [0.012 * Math.sin(t * 4), -0.02 - t * 0.1, 0.1 + 0.02 * t]), [0.0015], 4); g.mat('plaster', 4).color(0xf6eed8); for (const s of [-1, 1]) horn(g, [[0.004 * s, -0.085, 0.114], [0.012 * s, -0.1, 0.116], [0.01 * s, -0.122, 0.118]], 0.005, 6); g.mat('cloth', 4).patch((u, v) => [(u - 0.5) * 0.026 * Math.sin(v * 2.9 + 0.2), -0.12 - v * 0.085, 0.12 + 0.012 * v * v], 2, 7, { thick: 0.0012, col: (u, v) => (v > 0.7 ? 0x2c5a3a : tone(0x4fa05a, 0.8 + 0.4 * Math.abs(u - 0.5) * 2)) });
}
/** Weathervane: what is left of one, after the seventh bolt. */
function storm(g: Sculpt) {
  const CU = 0xb86a3a, VE = 0x4fa890, ST = 0x8fa6c4, L0 = 0xbfe6ff; grip(g, 0x27374a, 0.16, 0.015, 0.0185, 'bark'); g.mat('metal', MET); const cu = (i: number, j: number) => (hash(i, j) > 0.55 ? VE : CU);
  // pommel: the little ball every mast has
  g.color(CU).push(0, 0, 0.086, 0, Math.PI / 2).turn([[0.012, -0.01], [0.017, 0], [0.009, 0.008], [0.009, 0.013], [0.019, 0.022], [0.021, 0.031], [0.014, 0.043], [0.004, 0.05], [0, 0.066]], 12).pop();
  // guard: the arms of the vane. Two letters are left, and an arrow
  g.tube([[0, -0.11, Z0 + 0.014], [0, -0.04, Z0 + 0.01], [0, 0.04, Z0 + 0.01], [0, 0.1, Z0 + 0.01]], [0.0062], 7, { col: cu }); g.tube([[-0.07, 0, Z0 + 0.01], [0.07, 0, Z0 + 0.01]], [0.0052], 7, { col: cu }); const bar = (a: V3, b: V3) => g.tube([a, b], [0.0032], 5, { col: cu }); for (const s of [-1, 1]) { const x = s * 0.07, z = Z0 + 0.01; if (s < 0) { bar([x - 0.01, -0.016, z], [x - 0.01, 0.016, z]); bar([x - 0.01, 0.016, z], [x + 0.01, -0.016, z]); bar([x + 0.01, -0.016, z], [x + 0.01, 0.016, z]); } else { bar([x + 0.008, 0.016, z], [x - 0.008, 0.012, z]); bar([x - 0.008, 0.012, z], [x + 0.008, -0.006, z]); bar([x + 0.008, -0.006, z], [x - 0.009, -0.016, z]); } }
  g.color(CU).patch((u, v) => [0, 0.094 + v * 0.042, Z0 + 0.01 + (u - 0.5) * 0.05 * (1 - v)], 2, 1, { thick: 0.005, col: () => VE }); for (const s of [-1, 1]) g.patch((u, v) => [0.0, -0.085 - u * 0.045, Z0 + 0.014 + s * (0.006 + v * 0.022) + u * 0.012], 3, 1, { thick: 0.004, flip: s > 0, col: (u) => (u > 0.5 ? CU : VE) }); g.color(CU).ball(0, 0, Z0 + 0.008, 0.021, 0.023, 0.016, 10); g.tube(arc(12, (t) => [0, -0.1 + 0.075 * t * t, Z0 + 0.02 + 0.155 * t]), [0.0045], 6, { col: cu });
  // blade: bent by every bolt
  const X = [0, 0.16, 0.3, 0.42, 0.58, 0.72, 0.85, 1], Y = [0, 0.022, -0.016, 0.03, -0.004, 0.05, 0.02, 0.075], zig = (t: number) => { let i = 0; while (i < 6 && t > X[i + 1]) i++; return lerp(Y[i], Y[i + 1], (t - X[i]) / (X[i + 1] - X[i])); };
  const B = blade(g, { L: 0.86, n: 50, th: 0.0068, c: zig, w: (t) => 0.024 - 0.004 * t - 0.019 * smooth(0.8, 1, t), glow: [0.3, 0.05, 0.8], col: (t, v, p) => (p === 2 ? L0 : p === 0 ? mixHex(0xffffff, ST, v * 2.4) : mixHex(mixHex(ST, 0x3a4c74, smooth(0.3, 1, v)), 0xc06aa0, 0.45 * smooth(0.55, 0.85, blot(t * 16, v * 4)))) });
  B.inlay(X.slice(0, 7).map((x, i) => [x * 0.92 + 0.03, i % 2 ? 0.5 : 0.68]), 0.003, 0xe8f8ff, 1); for (const [t, d] of [[0.16, 1], [0.3, -1], [0.42, 1], [0.58, -1], [0.72, 1]]) { const y = d > 0 ? B.hi(t) : B.lo(t); g.mat('plain').color(0xbfe6ff, 1).tube([[0, y - d * 0.006, B.z(t)], [0.004, y + d * 0.018, B.z(t) - 0.012], [-0.004, y + d * 0.02, B.z(t) - 0.026], [0, y + d * 0.046, B.z(t) - 0.04]], [0.0034, 0.0026, 0.0022, 0.0006], 4); }
}
/** Saltlight: a lantern for a guard, and light for an edge. */
function dawn(g: Sculpt) {
  const AU = 0xe0aa48, DK = 0x9c6a2a, W = 0xfff6da; grip(g, 0xf0e6d0, 0.12, 0.0155, 0.019, 'cloth'); g.mat('metal', MET).color(AU).tube(arc(44, (t) => { const q = t * TAU * 5, r = 1.1 + 0.16 * Math.sin(t * Math.PI); return [Math.sin(q) * 0.0155 * r, Math.cos(q) * 0.019 * r, 0.076 - t * 0.138]; }), [0.002], 4);
  // pommel: a small sun
  g.mat('plain').color(0xffd070, 1).ball(0, 0, 0.108, 0.014, 0.014, 0.014, 10); g.mat('metal', MET).color(AU); for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU, r = i % 2 ? 0.032 : 0.025; horn(g, [[Math.sin(a) * 0.012, Math.cos(a) * 0.012, 0.106], [Math.sin(a) * r, Math.cos(a) * r, 0.108]], 0.005, 5); } g.push(0, 0, 0.084, 0, Math.PI / 2).turn([[0.014, -0.006], [0.02, 0], [0.014, 0.006]], 12).pop();
  // guard: the cage of a lantern with the first light in it, and two wings
  const cz = Z0 - 0.018; g.mat('plain').color(0xfff0b8, 1).ball(0, 0, cz, 0.024, 0.027, 0.024, 12); g.mat('metal', MET).color(AU); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.39; g.tube(arc(8, (t) => { const q = t * Math.PI, r = 0.008 + 0.031 * Math.sin(q); return [Math.sin(a) * r, Math.cos(a) * r, cz + Math.cos(q) * 0.034]; }), [0.0036, 0.003, 0.0036], 5); } g.push(0, 0, cz, 0, Math.PI / 2).turn([[0.0375, -0.003], [0.0405, 0], [0.0375, 0.003]], 16).pop();
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const q = i / 4, l = 0.092 - 0.045 * q; horn(g.color(i % 2 ? AU : tone(AU, 1.15)), [[0, s * 0.03, cz + 0.02 - q * 0.03], [(i % 2 ? 1 : -1) * 0.004, s * (0.03 + l * 0.6), cz + 0.03 - q * 0.05], [0, s * (0.03 + l), cz + 0.004 - q * 0.075]], 0.0082 - q * 0.002, 6); } g.color(AU).tube(arc(12, (t) => [0, -0.035 - 0.066 * Math.sin(0.4 + t * 2.5), cz + 0.02 + 0.16 * t]), [0.007, 0.0055, 0.0045], 7);
  const B = blade(g, { L: 0.88, n: 40, th: 0.0078, surf: 'plain', c: (t) => t * t * 0.06, w: (t) => 0.021 + 0.011 * Math.sin(t * 2.7) + 0.006 * Math.exp(-(((t - 0.06) * 16) ** 2)) - 0.028 * smooth(0.82, 1, t) ** 1.3, glow: [1, 0.55, 1], col: (t, v, p) => (p === 0 ? 0xffffff : p === 2 ? 0xffe9a8 : mixHex(W, 0xffc46a, 0.35 + 0.5 * smooth(0.6, 0.0, t))) });
  g.mat('metal', MET).color(DK); for (const s of [-1, 1]) for (let k = 0; k < 2; k++) g.color(AU).tube(arc(22, (t) => { const q = 0.03 + t * 0.42, v = 0.56 + (k ? 1 : -1) * 0.19 * Math.sin(t * 12) * (1 - t); return [s * (B.th(q) + 0.0008), B.y(q, v), B.z(q)]; }), taper(22, 0.0028, 0.0008), 4);
}
/** Hush: a pistol for somebody who does not want to wake the moths. */
function hush(g: Sculpt) {
  pistol(g, 0x3c3a4c, 0x8f9aa8); const G = 0x9affd0; g.mat('plain').color(G, 0.9); for (const s of [-1, 1]) for (let k = 0; k < 2; k++) g.tube(arc(20, (t) => [s * (0.0128 + 0.0016 * t), 0.05 + (k ? 1 : -1) * 0.007 * Math.sin(t * 15), -0.09 - t * 0.19]), [0.0011], 3);
  // a moth sits on the barrel, wings half open; another one is the sight
  const moth = (z: number, k: number) => { g.push(0, 0.072, z, 0, 0, 0, k); g.mat('cloth', 5).color(0x8a7f8e).ball(0, 0, 0, 0.0055, 0.006, 0.016, 7); for (const s of [-1, 1]) { for (const [a, l, w] of [[0.5, 0.05, 0.034], [-0.55, 0.036, 0.03]]) g.mat('plain').patch((u, v) => { const r = v * l, q = (u - 0.5) * w * Math.sin(Math.min(1, v * 1.35) * 1.9); return [s * (Math.cos(a) * r + 0.004), 0.004 + r * 0.55 + 0.004 * Math.sin(v * 3), -Math.sin(a) * r + q]; }, 5, 6, { thick: 0.0007, flip: s > 0, glow: 0.22, col: (u, v) => { const e = Math.hypot(u - 0.5, (v - 0.68) * 1.2); return e < 0.1 ? 0x10201c : e < 0.19 ? G : v > 0.92 ? 0x5a5068 : mixHex(0xe8f4ea, 0x8fb8b0, v); } }); g.mat('cloth', 5).color(0x8a7f8e).tube([[s * 0.002, 0.003, -0.014], [s * 0.01, 0.012, -0.027], [s * 0.016, 0.012, -0.034]], [0.0009], 3); } g.pop(); }; moth(-0.12, 1); moth(-0.285, 0.42);
  g.mat('plain').color(G, 1).ball(0, -0.115, 0.085, 0.0125, 0.0125, 0.0125, 9); g.mat('metal', MET).color(0x8f9aa8); for (let i = 0; i < 5; i++) { const a = i * 1.256; horn(g, [[Math.sin(a) * 0.012, -0.1 + 0.006 * Math.cos(a), 0.074 + 0.01 * Math.cos(a)], [Math.sin(a) * 0.017, -0.115, 0.085 + Math.cos(a) * 0.017], [Math.sin(a) * 0.007, -0.13, 0.093 + Math.cos(a) * 0.006]], 0.0036, 5); } g.mat('cloth', 4).patch((u, v) => [(u - 0.5) * 0.014 + 0.006 * Math.sin(v * 6), -0.128 - v * 0.13, 0.094 + 0.012 * Math.sin(v * 5)], 2, 8, { thick: 0.0012, col: (_, v) => mixHex(0xcfe8dc, 0x5c8a80, v) });
}
/** Loud Aunt: the bell of the gun is a mouth. */
function wyrm(g: Sculpt) {
  scatter(g, 0x5a2420, 0x9a5a2c); const RED = 0xa8382a, GO = 0xe0a048, BO = 0xf4e8cc; const cy = 0.055;
  // scales along the barrel
  g.mat('metal', MET); for (let i = 0; i < 9; i++) { const z = -0.14 - i * 0.036, r = 0.0235 + 0.02 * smooth(0.6, 1, i / 8), n = 7; for (let k = 0; k < n; k++) { const a = ((k + (i % 2) * 0.5) / n) * 3.5 - 1.75; g.push(Math.sin(a) * r, cy + Math.cos(a) * r, z, 0, 0, -a).color(mixHex(RED, GO, hash(i, k) * 0.5)).loft([{ y: 0.006, x: 0, cz: 0.012 }, { y: 0.003, x: 0.0105, z: 0.008, cz: 0.004 }, { y: -0.001, x: 0.009, z: 0.014 }, { y: -0.003, x: 0, cz: -0.014 }], 6).pop(); } }
  // crest
  g.color(GO); for (let i = 0; i < 6; i++) { const z = -0.1 - i * 0.055, y = cy + 0.03 + 0.002 * i; horn(g, [[0, y - 0.006, z - 0.012], [0, y + 0.016 + i * 0.002, z], [0, y + 0.03 + i * 0.003, z + 0.02]], 0.0075, 5); }
  // head: brow, eyes, nostrils, horns, and teeth all round the mouth
  for (const s of [-1, 1]) { g.mat('metal', MET).color(RED).push(s * 0.045, cy + 0.05, -0.5).ball(0, 0, 0, 0.025, 0.021, 0.04, 9).pop(); g.mat('plain').color(0xffd040, 1).ball(s * 0.062, cy + 0.052, -0.508, 0.011, 0.0115, 0.015, 9); g.color(0x1a0c08).ball(s * 0.0715, cy + 0.053, -0.512, 0.0028, 0.0095, 0.004, 6); g.mat('metal', MET).color(tone(RED, 0.8)); horn(g, [[s * 0.035, cy + 0.072, -0.545], [s * 0.066, cy + 0.072, -0.52], [s * 0.078, cy + 0.066, -0.47]], 0.0095, 6); g.mat('plaster', 4).color(BO); horn(g, [[s * 0.04, cy + 0.06, -0.47], [s * 0.064, cy + 0.1, -0.42], [s * 0.058, cy + 0.125, -0.35], [s * 0.04, cy + 0.12, -0.29]], 0.014, 8); horn(g, [[s * 0.066, cy + 0.01, -0.46], [s * 0.098, cy + 0.018, -0.415], [s * 0.104, cy + 0.022, -0.36]], 0.0095, 6); g.mat('metal', MET).color(RED).ball(s * 0.022, cy + 0.088, -0.585, 0.013, 0.009, 0.014, 7); g.mat('plain').color(0xff7a20, 1).ball(s * 0.025, cy + 0.0925, -0.595, 0.0045, 0.004, 0.005, 5); }
  g.mat('plaster', 4).color(BO); for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU + 0.22, big = i % 7 === 0 || i % 7 === 6 ? 1.6 : 1, r = 0.083; horn(g, [[Math.sin(a) * r, cy + Math.cos(a) * r, -0.585], [Math.sin(a) * r * 0.99, cy + Math.cos(a) * r * 0.99, -0.6 - 0.008 * big], [Math.sin(a) * r * 0.86, cy + Math.cos(a) * r * 0.86, -0.606 - 0.017 * big]], 0.0068 * Math.sqrt(big), 5); }
  g.mat('plain').color(0xff8a2a, 1).push(0, cy, -0.5, 0, Math.PI / 2).turn([[0.029, 0], [0, 0.002]], 12).pop(); g.mat('cloth', 4).color(0xd8503a).patch((u, v) => [(u - 0.5) * 0.034 * (1 - 0.5 * v), cy - 0.055 - 0.004 * Math.sin(v * 6) - v * 0.03, -0.55 - v * 0.085], 3, 6, { thick: 0.003 }); // tongue
}
export const ARSENAL: Record<string, (g: Sculpt) => void> = { sword: rusty, 'sword.tide': tide, 'sword.ember': ember, 'sword.moon': moon, 'sword.bone': bone, 'sword.storm': storm, 'sword.dawn': dawn, 'pistol.hush': hush, 'scatter.wyrm': wyrm };
