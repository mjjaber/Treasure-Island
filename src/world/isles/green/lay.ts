import { lerp } from '../../../core/math';
import { box, cyl, Island } from '../../world';
import type { Tools } from '../../isle';
import type { P3 } from '../stuff';

/** Helpers for the three green islands. Places are metres from the middle of the island unless they say "world". */
export type Line = [number, number, number][];
/** The nearest point on a line of [x, z, height]: how far away, how high the line is there, which side (1 = right of its direction) and how far along (0..1). */
export const along = (L: Line, x: number, z: number) => {
  let d = 1e9, h = 0, side = 1, u = 0; for (let k = 1; k < L.length; k++) { const a = L[k - 1], b = L[k], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))), ox = x - a[0] - dx * t, oz = z - a[1] - dz * t, q = Math.hypot(ox, oz); if (q < d) { d = q; h = lerp(a[2], b[2], t); side = dx * oz - dz * ox > 0 ? 1 : -1; u = (k - 1 + t) / (L.length - 1); } } return { d, h, side, u };
};
/** Something that curves and is thin at its end: a thorn of stone or a rib. Point and radius at u (0 = foot, 1 = tip). */
export interface Horn { x: number; z: number; /** height of its foot; the ground if left out */ y?: number; h: number; r: number; /** where its tip leans, and how far (share of its height) */ yaw: number; lean: number; /** the upper share that is missing */ cut?: number; seed?: number; }
export const hornAt = (p: Horn, u: number): [number, number, number, number] => { const s = p.h * p.lean * Math.pow(u, 2.1), y = p.h * (u - 0.18 * p.lean * Math.pow(u, 3)); return [p.x - Math.sin(p.yaw) * s, (p.y ?? 0) + y, p.z - Math.cos(p.yaw) * s, p.r * (Math.pow(1 - u, 0.82) * 0.94 + 0.06)]; };
/** Collision for a horn, up to `top` metres above its foot. World metres. */
export const hornSolid = (t: Tools, p: Horn, top = 7) => { const n = Math.max(1, Math.ceil(Math.min(top, p.h * (1 - (p.cut ?? 0))) / 2.4)), e = (1 - (p.cut ?? 0)); for (let k = 0; k < n; k++) { const u0 = (k * 2.4) / p.h, u1 = Math.min(e, ((k + 1) * 2.4) / p.h), a = hornAt(p, (u0 + u1) / 2); t.solid(cyl(a[0], a[2], hornAt(p, u0)[1] - (k ? 0 : 1.5), hornAt(p, u1)[1], a[3] * 0.94)); } };
/** A tree big enough to live in: the plant, with something to bump into. World metres. `crown`: how high its trunk blocks the way. */
export const giant = (i: Island, t: Tools, x: number, z: number, s: number) => { const y = i.height(x, z); t.prop('treeB', x, z, s); t.solid(cyl(x, z, y - 1, y + 1.5, 1.05 * s), cyl(x, z, y, y + 9 * s, 0.5 * s)); t.keep(x, z, 2.4 * s); return y; };
/** Level boxes along a curved way one can walk on. `w` = half its width. World metres. */
export const ledge = (t: Tools, P: P3[], w: number, thick = 0.4) => { for (let k = 1; k < P.length; k++) { const a = P[k - 1], b = P[k], L = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(1, Math.ceil(Math.abs(b[1] - a[1]) / 0.35), Math.ceil(L / 2)), yaw = Math.atan2(-(b[0] - a[0]), -(b[2] - a[2])); for (let q = 0; q < n; q++) { const u = (q + 0.5) / n, y = lerp(a[1], b[1], u); t.solid(box(lerp(a[0], b[0], u), lerp(a[2], b[2], u), y - thick, y, w, L / n / 2 + 0.1, yaw)); } } };
/** From a place's own (right, up, forward) metres to the world. */
export const framed = (x: number, y: number, z: number, yaw: number) => { const c = Math.cos(yaw), s = Math.sin(yaw); return (r: number, u: number, f: number): P3 => [x + r * c - f * s, y + u, z - r * s - f * c]; };
/** Steps up along yaw from a foot, as in the kit, but drawn by `steps` in render/isles/green. World metres. */
export interface Flight { x: number; y: number; z: number; yaw: number; n: number; w: number; rise: number; run: number; }
export const flight = (t: Tools, p: Flight) => { for (let k = 0; k < p.n; k++) { const d = (k + 0.5) * p.run; t.solid(box(p.x - Math.sin(p.yaw) * d, p.z - Math.cos(p.yaw) * d, p.y - 1.5, p.y + (k + 1) * p.rise, p.w / 2, p.run / 2 + 0.02, p.yaw)); } };
/** A rope bridge from a to b that hangs `sag` metres in the middle. */
export interface Span { a: P3; b: P3; w: number; sag: number; seed: number; }
export const spanAt = (p: Span, u: number): P3 => [lerp(p.a[0], p.b[0], u), lerp(p.a[1], p.b[1], u) - p.sag * 4 * u * (1 - u), lerp(p.a[2], p.b[2], u)];
export const spanSolid = (t: Tools, p: Span) => ledge(t, Array.from({ length: 9 }, (_, k) => spanAt(p, k / 8)), p.w / 2 + 0.05, 0.2);
/** A ladder one climbs by walking into it. */
export interface Rungs { x: number; y: number; z: number; yaw: number; h: number; rope?: boolean; }
export const rungs = (t: Tools, p: Rungs) => t.zone({ k: 'lift', x: p.x, z: p.z, r: 0.62, y0: p.y - 0.5, y1: p.y + p.h + 1, p: 2.6 });
/** Ground for a path: along a line of [x, z, height] the land is brought to that height, `r` wide on each side, blending over `w` metres. */
export const road = (x: number, z: number, h: number, L: Line, r: number, w: number) => { const e = along(L, x, z); if (e.d > r + w) return h; const t = Math.min(1, Math.max(0, (e.d - r) / w)); return e.h + (h - e.h) * t * t * (3 - 2 * t); };
