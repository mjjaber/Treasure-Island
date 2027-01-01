import type { Mesh } from './mesh';
import { cross, dot, sub, unit, V3 } from './kit';
import type { Chart } from './part';

// ───────── ways of flattening ─────────
/** Rolled off a standing (or leaning) tube: `c` a point on its axis, `r` its usual radius, `cut` the direction (degrees, 0 = front, 90 = +X) where it is slit open. */
export const around = (c: V3, r: number, cut = 180, o: Partial<Chart> = {}, tilt = 0): Chart => { const k = (cut * Math.PI) / 180, T = Math.sin(tilt), C = Math.cos(tilt); return { uv: (x, y, z) => { const zz = z - c[2] - (y - c[1]) * T; let a = Math.atan2(x - c[0], -zz) - k; a = ((a % 6.283185307) + 6.283185307) % 6.283185307; return [a * r, (y - c[1]) / C]; }, wrap: 2 * Math.PI * r, n: (x, y, z) => unit([x - c[0], 0, z - c[2] - (y - c[1]) * T]), ...o }; };
/** Seen straight from `dir` (the direction the surface faces), with `up` upwards in the picture. */
export const flat = (dir: V3, up: V3 = [0, 1, 0], o: Partial<Chart> = {}): Chart => { const d = unit(dir), r = unit(cross(up, d)), u = cross(d, r); return { uv: (x, y, z) => [x * r[0] + y * r[1] + z * r[2], x * u[0] + y * u[1] + z * u[2]], n: () => d, ...o }; };
/** The six directions of a box, for whatever no other chart wants. */
export const sixWays = (o: Partial<Chart> = {}): Chart[] => [flat([1, 0, 0], [0, 1, 0], o), flat([-1, 0, 0], [0, 1, 0], o), flat([0, 0, -1], [0, 1, 0], o), flat([0, 0, 1], [0, 1, 0], o), flat([0, 1, 0], [0, 0, -1], o), flat([0, -1, 0], [0, 0, -1], o)];

/** A flattened piece: its corners (texels from its own lower left corner) and triangles (numbers of the new mesh). */
export interface Patch { w: number; h: number; tris: number[]; /** covered cells of CELL texels */ mask: Uint8Array; mw: number; mh: number; }
export const CELL = 4, PAD = 3;
export interface Flat { P: Float32Array; N: Float32Array; I: Uint32Array; UV: Float32Array; patches: Patch[]; }

/**
 * Cuts a mesh into pieces, each flattened by the chart that faces it best. Places where a piece would fold over itself are
 * taken out and flattened on their own, so no two parts of the surface ever share a texel.
 */
export function unwrap(m: Mesh, charts: Chart[], texel: number): Flat {
  const nt = m.I.length / 3, all = [...charts, ...sixWays({ bias: -0.35 })], P = (v: number): V3 => [m.P[v * 3], m.P[v * 3 + 1], m.P[v * 3 + 2]], cen: V3[] = [], nor: V3[] = [], area: number[] = [];
  for (let t = 0; t < nt; t++) { const a = P(m.I[t * 3]), b = P(m.I[t * 3 + 1]), c = P(m.I[t * 3 + 2]), n = cross(sub(b, a), sub(c, a)); cen.push([(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3]); area.push(Math.hypot(...n) / 2); nor.push(unit(n)); }
  // neighbours across edges
  const E = new Map<string, number[]>(); for (let t = 0; t < nt; t++) for (let k = 0; k < 3; k++) { const a = m.I[t * 3 + k], b = m.I[t * 3 + ((k + 1) % 3)], q = a < b ? a + '_' + b : b + '_' + a; (E.get(q) ?? E.set(q, []).get(q)!).push(t); } const nb: number[][] = Array.from({ length: nt }, () => []); for (const l of E.values()) for (const a of l) for (const b of l) if (a !== b) nb[a].push(b);
  const fits = (t: number, c: number) => !all[c].where || all[c].where!(...cen[t]), score = (t: number, c: number) => (fits(t, c) ? dot(nor[t], all[c].n(...cen[t])) + (all[c].bias ?? 0) : -5); let lab = new Int16Array(nt); for (let t = 0; t < nt; t++) { let b = -9; for (let c = 0; c < all.length; c++) { const s = score(t, c); if (s > b) { b = s; lab[t] = c; } } }
  for (let it = 0; it < 12; it++) { const q = lab.slice(); for (let t = 0; t < nt; t++) { const n = new Map<number, number>(); for (const o of nb[t]) n.set(lab[o], (n.get(lab[o]) ?? 0) + 1); for (const [c, k] of n) if (c !== lab[t] && k >= 2 && fits(t, c) && dot(nor[t], all[c].n(...cen[t])) > 0.12) q[t] = c; } lab = q; }
  const groups = (set: number[]) => { const inS = new Set(set), out: number[][] = []; for (const s of set) { if (!inS.has(s)) continue; const g = [s]; inS.delete(s); for (let i = 0; i < g.length; i++) for (const o of nb[g[i]]) if (inS.has(o) && lab[o] === lab[s]) { inS.delete(o); g.push(o); } out.push(g); } return out; };
  let G = groups([...Array(nt).keys()]); for (let it = 0; it < 6; it++) { let ch = false; for (const g of G) { if (g.length > 14) continue; const n = new Map<number, number>(); for (const t of g) for (const o of nb[t]) if (lab[o] !== lab[t]) n.set(lab[o], (n.get(lab[o]) ?? 0) + 1); let b = -1, k = 0; for (const [c, q] of n) if (q > k && g.every((t) => fits(t, c) && dot(nor[t], all[c].n(...cen[t])) > 0.05)) { b = c; k = q; } if (b >= 0) { for (const t of g) lab[t] = b; ch = true; } } if (!ch) break; G = groups([...Array(nt).keys()]); }
  // flatten, and take out whatever lies on top of something else
  const oP: number[] = [], oN: number[] = [], oUV: number[] = [], oI: number[] = [], patches: Patch[] = []; let todo = G.map((g) => ({ g, ch: all[lab[g[0]]] as Chart, depth: 0 })); let guard = 0;
  while (todo.length && guard++ < 5000) {
    const { g, ch, depth } = todo.pop()!; const uv = new Map<string, [number, number]>(), key: string[][] = []; let a3 = 0, a2 = 0;
    const wide = g.map((t) => { const u = [0, 1, 2].map((k) => ch.uv(...P(m.I[t * 3 + k]))); const mx = Math.max(u[0][0], u[1][0], u[2][0]), mn = Math.min(u[0][0], u[1][0], u[2][0]); return { u, mx, mn }; }), span = Math.max(...wide.map((w) => w.mx)) - Math.min(...wide.map((w) => w.mn));
    // a triangle across the slit of a tube: move its low corners to the far side
    g.forEach((t, i) => { const { u, mx, mn } = wide[i], e = Math.sqrt(area[t]) * 6 + 1, cut = mx - mn > e && mx - mn > span * 0.5; const per = cut ? ch.wrap ?? 0 : 0; const K: string[] = []; for (let k = 0; k < 3; k++) { const q: [number, number] = [u[k][0] + (cut && u[k][0] < (mx + mn) / 2 ? per : 0), u[k][1]], s = m.I[t * 3 + k] + (q[0] !== u[k][0] ? 'w' : ''); K.push(s); uv.set(s, q); } key.push(K); });
    g.forEach((t, i) => { const [a, b, c] = key[i].map((s) => uv.get(s)!); a3 += area[t]; a2 += Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 2; });
    const sc = texel * (ch.scale ?? 1) * Math.min(1.5, Math.max(0.75, Math.sqrt(a3 / Math.max(a2, 1e-6)))); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const q of uv.values()) { q[0] *= sc; q[1] *= sc; x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); } for (const q of uv.values()) { q[0] += PAD - x0; q[1] += PAD - y0; }
    const w = Math.ceil(x1 - x0 + PAD * 2), h = Math.ceil(y1 - y0 + PAD * 2), own = new Int32Array(w * h).fill(-1), bad = new Set<number>(), order = g.map((_, i) => i).sort((i, j) => dot(nor[g[j]], ch.n(...cen[g[j]])) - dot(nor[g[i]], ch.n(...cen[g[i]])));
    for (const i of order) { const [a, b, c] = key[i].map((s) => uv.get(s)!), ar = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); if (ar < 1e-4) { if (g.length > 1 && depth < 6) bad.add(i); continue; } let hit = 0, n = 0; const px: number[] = []; for (let y = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]))); y <= Math.min(h - 1, Math.max(a[1], b[1], c[1])); y++) for (let x = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]))); x <= Math.min(w - 1, Math.max(a[0], b[0], c[0])); x++) { const X = x + 0.5, Y = y + 0.5, u = ((b[0] - X) * (c[1] - Y) - (b[1] - Y) * (c[0] - X)) / ar, v = ((c[0] - X) * (a[1] - Y) - (c[1] - Y) * (a[0] - X)) / ar, q = 1 - u - v; if (u < 0.02 || v < 0.02 || q < 0.02) continue; n++; if (own[y * w + x] >= 0) hit++; else px.push(y * w + x); } if (hit > Math.max(1, n * 0.08)) bad.add(i); else for (const q of px) own[q] = i; }
    if (bad.size && g.length > 1) { const out = [...bad].map((i) => g[i]), stay = g.filter((_, i) => !bad.has(i)); const id = 1000 + guard; for (const t of out) lab[t] = id; for (const s of groups(out)) { const av = unit(s.reduce((q, t) => [q[0] + nor[t][0] * area[t], q[1] + nor[t][1] * area[t], q[2] + nor[t][2] * area[t]] as V3, [0, 0, 0] as V3)), up: V3 = Math.abs(av[1]) > 0.85 ? [0, 0, -1] : [0, 1, 0]; if (s.length === g.length && depth > 4) { for (const t of s) todo.push({ g: [t], ch: flat(nor[t], up, { scale: ch.scale }), depth: 9 }); } else todo.push({ g: s, ch: flat(av, up, { scale: ch.scale }), depth: depth + 1 }); } if (stay.length) { for (const s of groups(stay)) todo.push({ g: s, ch, depth: depth + 1 }); } continue; }
    const mw = Math.ceil(w / CELL), mh = Math.ceil(h / CELL), mask = new Uint8Array(mw * mh); for (const q of uv.values()) own[Math.floor(q[1]) * w + Math.floor(q[0])] = 0; /* slivers that cover no middle of a texel need room too */ for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (own[y * w + x] >= 0) for (const [dx, dy] of [[-PAD, 0], [PAD, 0], [0, -PAD], [0, PAD], [0, 0]]) { const X = Math.min(w - 1, Math.max(0, x + dx)), Y = Math.min(h - 1, Math.max(0, y + dy)); mask[Math.floor(Y / CELL) * mw + Math.floor(X / CELL)] = 1; }
    const nid = new Map<string, number>(), tris: number[] = []; g.forEach((t, i) => { key[i].forEach((s, k) => { let v = nid.get(s); if (v === undefined) { const q = m.I[t * 3 + k], u = uv.get(s)!; nid.set(s, (v = oP.length / 3)); for (let a = 0; a < 3; a++) { oP.push(m.P[q * 3 + a]); oN.push(m.N[q * 3 + a]); } oUV.push(u[0], u[1]); } oI.push(v); }); tris.push(oI.length / 3 - 1); }); patches.push({ w, h, tris, mask, mw, mh });
  }
  return { P: new Float32Array(oP), N: new Float32Array(oN), UV: new Float32Array(oUV), I: new Uint32Array(oI), patches };
}

/** Fits pieces onto a page (size x size texels) like a jigsaw on a grid of CELL texels. Returns the places, or null if they do not fit. */
export function lay(P: Patch[], size: number): { x: number; y: number; turn: boolean }[] | null {
  const n = Math.floor(size / CELL), full = new Uint8Array(n * n), out: { x: number; y: number; turn: boolean }[] = [], ord = P.map((_, i) => i).sort((a, b) => Math.max(P[b].mw, P[b].mh) * 2 + Math.min(P[b].mw, P[b].mh) - Math.max(P[a].mw, P[a].mh) * 2 - Math.min(P[a].mw, P[a].mh) || a - b);
  for (const i of ord) { const p = P[i]; let best: { x: number; y: number; turn: boolean; c: number } | null = null; for (const turn of [false, true]) { const w = turn ? p.mh : p.mw, h = turn ? p.mw : p.mh, cells: [number, number][] = []; for (let y = 0; y < p.mh; y++) for (let x = 0; x < p.mw; x++) if (p.mask[y * p.mw + x]) cells.push(turn ? [p.mh - 1 - y, x] : [x, y]); cells.sort((a, b) => a[1] - b[1]); for (let y = 0; y + h <= n && (!best || y + h <= best.c); y++) { let ok = false; for (let x = 0; x + w <= n; x++) { let free = true; for (const [a, b] of cells) if (full[(y + b) * n + x + a]) { free = false; break; } if (free) { const c = y + h + x * 0.0001; if (!best || c < best.c) best = { x, y, turn, c }; ok = true; break; } } if (ok) break; } }
    if (!best) return null; for (let y = 0; y < p.mh; y++) for (let x = 0; x < p.mw; x++) if (p.mask[y * p.mw + x]) { const [a, b] = best.turn ? [p.mh - 1 - y, x] : [x, y]; full[(best.y + b) * n + best.x + a] = 1; } out[i] = { x: best.x * CELL, y: best.y * CELL, turn: best.turn }; }
  return out;
}
