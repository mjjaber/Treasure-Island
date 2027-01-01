import { add, cross, dice, mul, ramp, Sdf, smin, Stroke, strokes, sub, unit, V3 } from '../kit';
import { B } from '../../../src/render/bones';
import type { Lock } from '../locks';
import type { Part } from '../part';
import { around, flat } from '../unwrap';
import { EYE_Y, HEAD_K } from './head';
import { skinOf } from './faces';

const headF = skinOf('head.b');
/**
 * Beards and long hair as one body: ribbons alone looked like wood shavings. Every lock becomes a bundle of fine strands,
 * and all of them are baked onto a light bumpy mesh, like the hair in curls.ts. `cap` closes the head under long hair;
 * `bed` says which locks only fill (short ones, if not given); `rest` binds what has no lock near by.
 */
export function shaped(name: string, locks: Lock[], o: Partial<Part> & { tris: [number, number, number]; cap?: Sdf; bed?: (l: Lock) => boolean; /** most strands in one lock */ most?: number }, rest: Lock['bind'] = () => [B.head, B.head, 0]): Part {
  const r = dice(name.length * 7 + 3), S: Stroke[] = [], tufts: Stroke[] = [], bed: Stroke[] = [], of: Lock[] = [];
  for (const l of locks) { const n = l.p.length - 1, W = (t: number) => ramp(l.w, t), side = l.p.map((_, i) => unit(cross(l.n[i], unit(sub(l.p[Math.min(n, i + 1)], l.p[Math.max(0, i - 1)]))))), R = Math.max(...l.w), fine = l.layer === 2, N = fine ? 1 : Math.max(3, Math.min(o.most ?? 7, Math.round(R / 0.15)));
    if (o.bed ? o.bed(l) : l.layer === 0 && l.p.length < 5) { bed.push({ p: l.p, up: l.n, r: l.w.map((w) => w * 1.15), flat: 0.34 }); continue; } if (!fine) tufts.push({ p: l.p.map((q, i) => add(q, mul(l.n[i], -0.1))), up: l.n, r: l.w.map((w, i) => Math.max(0.05, w * (i ? 0.95 : 0.6))), flat: 0.7 });
    for (let j = 0; j < N; j++) { const e = N === 1 ? 0 : (j / (N - 1)) * 2 - 1, end = r(0.84, 1), up = (fine ? 0 : (j % 2) * 0.09) + r(-0.05, 0.05), m = n * 2, P: V3[] = [], U: V3[] = []; for (let k = 0; k <= m; k++) { const t = (k / m) * end, g = t * n, a = Math.min(n - 1, Math.floor(g)), q = add(l.p[a], mul(sub(l.p[a + 1], l.p[a]), g - a)), w = W(t); P.push(add(add(q, mul(side[a], e * w * 0.85)), mul(l.n[a], (1 - e * e) * w * 0.3 + up - (fine ? 0.25 : 0.1)))); U.push(l.n[a]); } const th = fine ? R * 0.55 : (R / N) * 1.1; S.push({ p: P, up: U, r: [th * 0.7, th, th, th * 0.8, 0.03], id: Math.round((l.tone ?? 1) * (1 + (fine ? 0 : (j % 2) * 0.14 - 0.1) + r(-0.07, 0.07)) * 1000) }); of.push(l); } }
  const K = strokes(S, 0.05, undefined, 0.8), near = strokes(S, 0.05, undefined, 2.2), T = strokes(tufts, 0.45, undefined, 1.4).f, D = strokes(bed, 0.5, undefined, 1.4).f, cap = o.cap ?? (() => 9), f: Sdf = (x, y, z) => smin(K.f(x, y, z), Math.min(D(x, y, z) + 0.12, cap(x, y, z) + 0.1), 0.08), hull: Sdf = (x, y, z) => smin(smin(T(x, y, z), D(x, y, z), 0.35), cap(x, y, z), 0.3);
  const whose = (x: number, y: number, z: number) => { const h = near.mark(x, y, z); return h.i < 0 ? null : of[h.i]; }, at: V3 = [0, EYE_Y - 6 * HEAD_K, 2];
  return { name, hull, depth: 0.5, lo: [-13, EYE_Y - 34, -19], hi: [13, EYE_Y + 3, 2], cell: 0.13, texel: 7, fine: 2, slots: ['hair', 'metal', 'extra2', 'dark'], loose: 0.004, keep: (x, y, z) => headF(x, y, z) > -0.05, near: [headF],
    charts: [around(at, 9, 180), flat([0, -1, 0], [0, 0, -1])], bind: (x, y, z) => { const l = whose(x, y, z); return l ? l.bind([x, y, z], 0) : rest([x, y, z], 0); },
    grain: (x, y, z) => { const h = near.mark(x, y, z); if (h.i < 0) return [0, -1, 0.01]; const p = S[h.i].p, i = Math.min(p.length - 2, Math.floor(h.t * (p.length - 1))); return unit(sub(p[i + 1], p[i])); },
    layers: [{ f, paint: (q, x, y, z) => { const h = K.mark(x, y, z), on = h.i >= 0 && h.d < 0.1; q.shade = on ? (S[h.i].id! / 1000) * (0.72 + 0.34 * ramp([0.1, 0.6, 1, 1.1], h.t)) : 0.5; q.gloss = on ? 0.42 : 0.1; } }],
    ...o, ...(o.morphs ? { morphs: o.morphs.map((g) => (x: number, y: number, z: number) => { const l = whose(x, y, z); return l ? g(...(l.root ?? l.p[0])) : g(x, y, z); }) } : {}) };
}
