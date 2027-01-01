import { bump, clamp, fbm, mix, noise, sat, smooth, V3 } from '../../kit';
import { Piece, Pic, sheets } from '../../grid';
import type { Part } from '../../part';
import { B } from '../../../../src/render/bones';
import { MB } from '../../../../src/render/mer/bones';
import { mirror } from './build';
import { tailAt, tailBind } from './tail';

/**
 * Fins: one thin sheet each, seen from both sides. In this part the gloss channel says how dense the skin is (0 = gone),
 * so the torn and scalloped rims need no triangles. Colours: fin, rim, ray, and the last one for spots.
 */
const ray = (s: number, n: number, t: number, fork: number) => { const q = s * n, a = Math.abs(q - Math.floor(q) - 0.5) * 2, one = smooth(0.2, 0.04, 1 - a), two = smooth(0.24, 0.05, Math.abs(1 - a - 0.3 * smooth(fork, 1, t))); return Math.max(one * smooth(fork + 0.25, fork, t), two * (t > fork ? 1 : 0)) * (1 - 0.35 * t); };
const fan = (w: number, h: number, of: number, n: number, deep: number, seed: number): Pic => {
  const edge = (s: number) => { const q = s * n * 2, c = Math.abs(q - Math.round(q)) * 2; return 1 - deep * (c ** 1.6) - 0.05 * noise(s * n * 1.7, seed, 1) * 2 * deep * 6; }, up = (s: number, t: number) => 0.16 * ray(s, n, t, 0.35) + 0.06 * Math.sin(t * 60 + 5 * Math.sin(s * n * 6.28)) * smooth(0, 0.3, t) * 0.5;
  return { w, h, of, up, paint: (o, s, t) => { const e = edge(s) - t, r = ray(s, n, t, 0.35), rim = smooth(0.16, 0.0, e), n2 = fbm(s * 7, t * 9, seed, 3); o.b = sat(0.95 * smooth(0.3, 0.95, t + 0.3 * (n2 - 0.5)) ); o.c = (1 - o.b) * r * 0.85; o.d = 0; o.shade = (0.72 + 0.5 * n2) * mix(1, 1.15, r) * (1 - 0.2 * Math.sin(t * 60) * 0.3);
    o.gloss = e < 0.004 ? 0 : sat(mix(0.95, 0.46, smooth(0, 0.3, t)) + 0.5 * r + 0.3 * rim - 0.16 * n2) * smooth(0.0, 0.012, e); if (e > 0 && e < 0.03) o.shade = 1.5; // the very rim shines
    const gx = s * n * 2, gy = (t - 0.52) * 9, k = Math.hypot((gx - Math.round(gx)) * 1.3, gy - Math.round(gy)); if (Math.round(gy) >= 0 && Math.round(gy) < 3 && e > 0.05) o.shade = mix(o.shade, 1.98, smooth(0.3, 0.16, k) * 0.999); } }; };

/** One half of the great fin at the end: u = 0 along the outer rim .. 1 in the middle, v from the root to the edge. */
const lobe = (L: number, spread: number, dz: number, wave: number): Piece['at'] => (u, v) => { const th = mix(spread, -0.07, Math.pow(u, 0.8)), l = L * (0.5 + 0.5 * Math.sin(Math.PI * 0.5 * sat(u / 0.17))) * mix(1, 0.4, smooth(0.16, 0.95, u)) * (1 + 0.05 * Math.sin(u * 11)), a = th * (1 - 0.4 * v * (1 - 0.4 * u)) + 0.14 * v * v * (1 - u), x = Math.sin(th) * 2.3 + Math.sin(a) * l * v, y = -72 - Math.cos(th) * 2 - Math.cos(a) * l * v; return [x * (1 - 0.02 * (1 - u)), y, 0.2 + dz * (0.3 + v) + wave * Math.pow(v, 1.5) * (Math.sin(u * 13 + 0.7) + 0.5 * Math.sin(u * 23 + 2)) + 3.5 * v * v * (1 - u)]; };
const fanAt = (root: (u: number) => V3, dir: (u: number) => V3, L: (u: number) => number, bendTo: V3, ruffle: number): Piece['at'] => (u, v) => { const r = root(u), d = dir(u), l = L(u), k = Math.hypot(...d) || 1, w = ruffle * v * v * Math.sin(u * 15); return [0, 1, 2].map((q) => r[q] + (d[q] / k) * l * v + bendTo[q] * v * v * l + w * (q === 0 ? 0.7 : q === 2 ? 0.5 : 0)) as V3; };

const fore = (): Piece[] => mirror({ nu: 6, nv: 3, mid: [3, 3], far: [0, 0], pic: 1, flip: true, at: fanAt((u) => [mix(22.3, 21.1, u), mix(105, 90.5, u), mix(3.2, 2.4, u)], (u) => [0.5, mix(0.75, -0.1, u), 1], (u) => 8.5 * (0.45 + 0.55 * Math.sin(Math.PI * clamp(0.2 + 0.7 * u, 0, 1))), [0.1, 0.25, 0.1], 0.3), bind: (u) => [B.farmR, B.twistR, smooth(0.1, 0.9, u)], sway: (_u, v) => 0.15 * v });
/** Fins of the forearms, for everybody without wide sleeves. */
export const armFins = (): Part => sheets('mer.armfins', ['fin', 'rim', 'dapple', 'rim'], { pieces: fore().map((q) => ({ ...q, pic: 0 })), pics: [fan(96, 112, 0, 6, 0.15, 5)] }, { kind: 3 });

export const fins = (): Part => {
  const end = (v: number): [number, number, number] => [MB.tail[8], MB.tail[8], 0 * v], P: Piece[] = [
    ...mirror({ nu: 12, nv: 8, mid: [2, 2], far: [4, 4], pic: 0, at: lobe(82, 1.2, 0, 3.0), bind: (_u, v) => end(v), sway: (u, v) => sat(v * v * (0.75 + 0.25 * u)) }),
    ...mirror({ nu: 8, nv: 5, mid: [4, 5], far: [0, 0], pic: 0, uv: [0.05, 0, 0.9, 1], at: lobe(48, 0.85, -1.8, 2.6), bind: (_u, v) => end(v), sway: (_u, v) => 0.9 * v * v }),
    // hips
    ...mirror({ nu: 8, nv: 6, mid: [2, 3], far: [4, 6], pic: 1, at: fanAt((u) => tailAt(0.42 + 0.14 * u, mix(84, 66, u), 1, -0.4), (u) => [mix(1.0, 0.45, u), mix(0.05, -1, u), mix(0.5, 0.45, u)], (u) => 31 * (0.55 + 0.45 * Math.sin(Math.PI * clamp(0.25 + 0.62 * u, 0, 1))), [0.02, -0.22, 0.16], 1.3), bind: (_u, v) => [MB.tail[0], MB.hipR, 0.5 + 0.5 * smooth(0, 0.2, v)], sway: (_u, v) => 0.8 * v * v }),
    // a low sail along the back of the tail
    { nu: 22, nv: 2, mid: [2, 2], far: [11, 2], pic: 1, at: (u, v) => { const y = mix(76, 0, u), q = tailAt(1, y, 1, -0.5), h = 9.5 * Math.pow(Math.sin(Math.PI * clamp(0.04 + 0.94 * u, 0, 1)), 0.7) * mix(1, 0.7, u); return [0.5 * v * Math.sin(u * 30), y - h * 0.75 * v, q[2] + h * v]; }, bind: (u) => tailBind(mix(76, 0, u)), sway: (_u, v) => 0.35 * v },
    // ears
    ...mirror({ nu: 8, nv: 4, mid: [4, 2], far: [4, 4], pic: 2, at: fanAt((u) => [7.35 + 0.35 * Math.sin(Math.PI * u), mix(168.2, 160.6, u), mix(0.7, 1.9, u)], (u) => [0.62, mix(0.95, -0.62, u), 1.0], (u) => 10.5 * (1 - 0.34 * Math.abs(Math.sin(u * Math.PI * 1.5 + 0.2)) * smooth(0.1, 0.4, u)) * mix(1, 0.72, u), [0.05, 0.02, 0.12], 0.35), bind: (_u, v) => [B.head, MB.earR, smooth(0, 0.35, v)], sway: (_u, v) => 0.18 * v })];
  const first = (pic: number) => P.findIndex((q) => q.pic === pic);
  return sheets('mer.fins', ['fin', 'rim', 'dapple', 'rim'], { pieces: P, pics: [fan(212, 336, first(0), 9, 0.085, 3), fan(128, 176, first(1), 6, 0.15, 5), fan(96, 96, first(2), 6, 0.24, 8)] }, { kind: 3 }); };
