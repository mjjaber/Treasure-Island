import type { Baked } from './bake';
import { CH, open } from './bake';
import { clamp, cross, dot, len, sub, unit, V3 } from './kit';
import { blank, Paint, Part } from './part';
import { CELL, PAD, Patch } from './unwrap';

/**
 * Sheets: parts whose surface is a formula instead of a distance field. Right for everything long or thin: a tail,
 * fins, locks of hair, a cape. The light mesh is a clean grid, it bends well, and many pieces can share one picture.
 */
export interface Piece {
  /** cells across and along */ nu: number; nv: number; /** place in cm for u, v in 0..1. du x dv must point to the side that is seen */ at: (u: number, v: number) => V3;
  /** which picture; `uv` picks a part of it (0..1), `swap` lays the picture's x axis along v */ pic: number; uv?: [number, number, number, number]; swap?: boolean;
  /** every how many columns and rows are kept in the middle and in the far mesh; [0, 0] = piece not there, all columns = one strip, or three sides if it has 5 or more */ mid: [number, number]; far: [number, number];
  bind: (u: number, v: number, p: V3) => [number, number, number]; /** how freely it waves in the water, 0..1 (see src/render/mer/surface.ts) */ sway?: (u: number, v: number) => number; /** 0..1 */ ao?: (u: number, v: number) => number; /** turned inside out */ flip?: boolean;
}
/** A picture, painted once for the piece `of`: relief in cm and colours by the place s, t in 0..1. */
export interface Pic { w: number; h: number; of: number; up: (s: number, t: number) => number; paint: (o: Paint, s: number, t: number) => void; }
export interface Grid { pieces: Piece[]; pics: Pic[]; }

/** A part made of sheets. */
export const sheets = (name: string, slots: string[], grid: Grid, o: Partial<Part> = {}): Part => ({ name, slots, grid, layers: [], lo: [0, 0, 0], hi: [0, 0, 0], cell: 1, tris: [0, 0, 0], texel: 1, charts: [], bind: () => [0, 0, 0], ...o });

const E = 0.0015;
/** Place and the two directions of a sheet; at the tip, where all corners meet, a little further in. */
function frame(q: Piece, u: number, v: number) { const P = q.at(u, v), d = (a: number, b: number, c: number, e: number) => sub(q.at(a, b), q.at(c, e)); let U = d(Math.min(1, u + E), v, Math.max(0, u - E), v), V = d(u, Math.min(1, v + E), u, Math.max(0, v - E)); if (len(...U) < 1e-5) U = d(Math.min(1, u + E), v < 0.5 ? 0.02 : 0.98, Math.max(0, u - E), v < 0.5 ? 0.02 : 0.98); if (len(...V) < 1e-5) V = d(u < 0.5 ? 0.02 : 0.98, Math.min(1, v + E), u < 0.5 ? 0.02 : 0.98, Math.max(0, v - E)); const N = unit(cross(U, V)); return { P, U, V, N: (q.flip ? [-N[0], -N[1], -N[2]] : N) as V3 }; }

export async function bakeGrid(p: Part, log: (s: string) => void): Promise<Baked> {
  const t0 = Date.now(), G = p.grid!, P: number[] = [], N: number[] = [], UV: number[] = [], ao: number[] = [], bind: number[] = [], sway: number[] = [], L: number[][] = [[], [], []], at: number[] = [], near = p.near ?? [], dark = near.length ? (x: number, y: number, z: number) => { let d = 1e9; for (const g of near) d = Math.min(d, g(x, y, z)); return d; } : null;
  // a picture is baked on the sheet it was made for; if that sheet shows only a part of it, on the first one that shows it all
  G.pics.forEach((c, k) => { if (G.pieces[c.of].uv) { const all = G.pieces.findIndex((q) => q.pic === k && !q.uv); if (all >= 0) c.of = all; else log(`${p.name}: no sheet shows all of picture ${k}`); } });
  const size = G.pics.map((c) => [c.w, c.h]), tris: { own: number[]; also: number[] }[] = G.pics.map(() => ({ own: [], also: [] })); let count = 0;
  G.pieces.forEach((q, k) => {
    at.push(P.length / 3); const base = P.length / 3, [w, h] = size[q.pic], [s0, t0, s1, t1] = q.uv ?? [0, 0, 1, 1];
    for (let j = 0; j <= q.nv; j++) for (let i = 0; i <= q.nu; i++) { const u = i / q.nu, v = j / q.nv, f = frame(q, u, v), [s, t] = q.swap ? [v, u] : [u, v]; P.push(...f.P); N.push(...f.N); UV.push(PAD + (s0 + (s1 - s0) * s) * (w - 2 * PAD), PAD + (t0 + (t1 - t0) * t) * (h - 2 * PAD)); let a = q.ao?.(u, v) ?? 1; if (dark && dark(...f.P) > 0.05) a *= open(dark, f.P, f.N, 10); else if (dark) a *= 0.35; ao.push(clamp(a, 0.12, 1)); bind.push(...q.bind(u, v, f.P)); sway.push(q.sway?.(u, v) ?? 0); }
    ([[1, 1], q.mid, q.far] as [number, number][]).forEach(([a, b], lod) => { if (!a) return; if (a >= q.nu && q.nu >= 5) a = Math.ceil(q.nu / 3); /* a tube needs three sides */ for (let j = 0; j < q.nv; j += b) for (let i = 0; i < q.nu; i += a) { const id = (x: number, y: number) => base + Math.min(y, q.nv) * (q.nu + 1) + Math.min(x, q.nu), A = id(i, j), B = id(i + a, j), C = id(i + a, j + b), D = id(i, j + b), same = (x: number, y: number) => len(P[x * 3] - P[y * 3], P[x * 3 + 1] - P[y * 3 + 1], P[x * 3 + 2] - P[y * 3 + 2]) < 1e-4, add = (x: number, y: number, z: number) => { if (same(x, y) || same(y, z) || same(x, z)) return; L[lod].push(x, ...(q.flip ? [z, y] : [y, z])); if (!lod) (G.pics[q.pic].of === k ? tris[q.pic].own : tris[q.pic].also).push(count++); };
      // the diagonal that lies closer to the surface
      const m = q.at((i + a / 2) / q.nu, Math.min(1, (j + b / 2) / q.nv)), away = (x: number, y: number) => len((P[x * 3] + P[y * 3]) / 2 - m[0], (P[x * 3 + 1] + P[y * 3 + 1]) / 2 - m[1], (P[x * 3 + 2] + P[y * 3 + 2]) / 2 - m[2]); if (away(A, C) <= away(B, D)) { add(A, B, C); add(A, C, D); } else { add(A, B, D); add(B, C, D); } } });
  });
  const tex: Int8Array[] = [], cover: Uint8Array[] = [], o = blank(), patches: Patch[] = G.pics.map((c, k) => { const mw = Math.ceil(c.w / CELL), mh = Math.ceil(c.h / CELL); return { w: c.w, h: c.h, tris: tris[k].own, also: tris[k].also, mask: new Uint8Array(mw * mh).fill(1), mw, mh }; });
  for (const c of G.pics) {
    const q = G.pieces[c.of], D = new Int8Array(c.w * c.h * CH), C = new Uint8Array(c.w * c.h).fill(1), ds = 0.5 / c.w, dt = 0.5 / c.h, [s0, t0, s1, t1] = q.uv ?? [0, 0, 1, 1];
    for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) {
      const s = clamp((x + 0.5 - PAD) / (c.w - 2 * PAD), 0, 1), t = clamp((y + 0.5 - PAD) / (c.h - 2 * PAD), 0, 1), a = clamp((s - s0) / (s1 - s0), 0, 1), b = clamp((t - t0) / (t1 - t0), 0, 1), f = q.swap ? frame(q, b, a) : frame(q, a, b), acc = new Float32Array(CH);
      for (const [i, j] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) { // four samples each
        const S = s + (i * 0.5) / c.w, T = t + (j * 0.5) / c.h, h = c.up(S, T), gs = (c.up(S + ds, T) - c.up(S - ds, T)) / (2 * ds), gt = (c.up(S, T + dt) - c.up(S, T - dt)) / (2 * dt);
        // cm per unit of s and t along the sheet
        let Sd = f.U, Td = f.V; if (q.swap) [Sd, Td] = [f.V, f.U]; const ls = Math.max(1e-3, len(...Sd) / (2 * E) / (s1 - s0)), lt = Math.max(1e-3, len(...Td) / (2 * E) / (t1 - t0)), us = unit(Sd), k = dot(us, unit(Td)), ut = unit([0, 1, 2].map((e) => unit(Td)[e] - us[e] * k) as V3), sk = Math.sqrt(Math.max(0.05, 1 - k * k)), a1 = gs / ls, a2 = (gt / lt - a1 * k) / sk, n = unit([0, 1, 2].map((e) => f.N[e] - us[e] * clamp(a1, -2, 2) - ut[e] * clamp(a2, -2, 2)) as V3);
        let hol = 1; for (const r of [0.15, 0.4, 0.9]) { const m = (c.up(S + r / ls, T) + c.up(S - r / ls, T) + c.up(S, T + r / lt) + c.up(S, T - r / lt)) / 4; hol *= 1 - 0.55 * clamp((m - h) / r, 0, 1); }
        o.b = o.c = o.d = o.gloss = 0; o.shade = 1; o.deep = clamp((1 - hol) * 1.6, 0, 1); o.edge = clamp((h - (c.up(S + 0.2 / ls, T) + c.up(S - 0.2 / ls, T) + c.up(S, T + 0.2 / lt) + c.up(S, T - 0.2 / lt)) / 4) * 9, 0, 1); c.paint(o, S, T); acc[0] += n[0]; acc[1] += n[1]; acc[2] += n[2]; acc[3] += hol; acc[4] += o.gloss; acc[5] += o.b; acc[6] += o.c; acc[7] += o.d; acc[8] += o.shade * 0.5; }
      const nl = len(acc[0], acc[1], acc[2]) || 1, g = y * c.w + x; for (let e = 0; e < 3; e++) D[g * CH + e] = Math.round((acc[e] / nl) * 127); for (let e = 3; e < CH; e++) D[g * CH + e] = Math.round(clamp(acc[e] / 4, 0, 1) * 254 - 127); }
    tex.push(D); cover.push(C); }
  log(`${p.name}: ${L.map((l) => l.length / 3).join(' / ')} triangles in ${G.pieces.length} sheets, ${G.pics.length} pictures (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
  return { name: p.name, flat: { P: new Float32Array(P), N: new Float32Array(N), UV: new Float32Array(UV), I: new Uint32Array(L[0]), patches }, lod: [new Uint32Array(L[0]), new Uint32Array(L[1]), new Uint32Array(L[2])], ao: new Float32Array(ao), tex, cover, bind, sway: sway.some((s) => s > 0) ? sway : undefined };
}

/** For clay pictures: every sheet with its relief, fine enough to see it (or the light mesh as it is). */
export function gridShape(p: Part, low: boolean) {
  const P: number[] = [], N: number[] = [], I: number[] = [], C: [number, number, number, number, number][] = [], o = blank(), G = p.grid!; for (const q of G.pieces) {
    const pic = G.pics[q.pic], [s0, t0, s1, t1] = q.uv ?? [0, 0, 1, 1], ks = q.swap ? [pic.h * (t1 - t0), pic.w * (s1 - s0)] : [pic.w * (s1 - s0), pic.h * (t1 - t0)], nu = low ? q.nu : Math.max(q.nu, Math.ceil(ks[0])), nv = low ? q.nv : Math.max(q.nv, Math.ceil(ks[1])), base = P.length / 3, X: V3[] = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, f = frame(q, u, v), [a, b] = q.swap ? [v, u] : [u, v], s = s0 + (s1 - s0) * a, t = t0 + (t1 - t0) * b, h = low ? 0 : pic.up(s, t); X.push([f.P[0] + f.N[0] * h, f.P[1] + f.N[1] * h, f.P[2] + f.N[2] * h]); P.push(...X[X.length - 1]); N.push(...f.N); o.b = o.c = o.d = o.gloss = o.edge = o.deep = 0; o.shade = 1; pic.paint(o, s, t); C.push([Math.max(0, 1 - o.b - o.c - o.d), o.b, o.c, o.d, o.shade]); }
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const at = (a: number, b: number) => X[clamp(b, 0, nv) * (nu + 1) + clamp(a, 0, nu)], n = unit(cross(sub(at(i + 1, j), at(i - 1, j)), sub(at(i, j + 1), at(i, j - 1)))), k = base + j * (nu + 1) + i, sg = q.flip ? -1 : 1; if (len(...n) > 0.5) for (let e = 0; e < 3; e++) N[k * 3 + e] = n[e] * sg; }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const A = base + j * (nu + 1) + i, B = A + 1, D = A + nu + 1, E2 = D + 1; for (const t of [[A, B, E2], [A, E2, D]]) { I.push(...(q.flip ? [t[0], t[2], t[1]] : t)); if (p.kind && p.kind > 2) I.push(...(q.flip ? t : [t[0], t[2], t[1]])); } } }
  return { m: { P: new Float32Array(P), N: new Float32Array(N), I: new Uint32Array(I) }, C }; }
