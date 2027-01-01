import fs from 'fs'; import path from 'path'; import { inflateRawSync, inflateSync } from 'zlib';
import { MAGIC, PartData, readBlock } from '../../../src/render/people/format';

/**
 * Stands in for src/render/people/pages.ts when people are drawn without a browser: reads the same .bin files for the
 * meshes, and the grey pictures that `pack` leaves in the cache (Node cannot open WebP).
 */
export interface Tex { n: number; /** mipmaps, largest first, four floats 0..1 per texel */ L: Float32Array[]; }
const sets: { base: number; parts: Map<string, PartData> }[] = []; export const relief: Tex[] = [], paint: Tex[] = [];
/** Opens our own grey PNGs (one channel, no filters). */
function grey(f: string) { const b = fs.readFileSync(f); const w = b.readUInt32BE(16), h = b.readUInt32BE(20), z: Buffer[] = []; for (let i = 8; i < b.length;) { const l = b.readUInt32BE(i), t = b.toString('latin1', i + 4, i + 8); if (t === 'IDAT') z.push(b.subarray(i + 8, i + 8 + l)); i += 12 + l; } const r = inflateSync(Buffer.concat(z)), o = new Uint8Array(w * h); for (let y = 0; y < h; y++) r.copy(o, y * w, y * (w + 1) + 1, (y + 1) * (w + 1)); return { w, h, o }; }
/** Four tiles to four channels, with mipmaps. */
function tex(f: string): Tex { const g = grey(f), n = g.w / 2, a = new Float32Array(n * n * 4); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) for (let c = 0; c < 4; c++) a[(y * n + x) * 4 + c] = g.o[((c >> 1) * n + y) * g.w + (c & 1) * n + x] / 255; const L = [a]; for (let m = n; m > 1; m >>= 1) { const q = L[L.length - 1], h = m >> 1, b = new Float32Array(h * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < h; x++) for (let c = 0; c < 4; c++) b[(y * h + x) * 4 + c] = (q[(y * 2 * m + x * 2) * 4 + c] + q[(y * 2 * m + x * 2 + 1) * 4 + c] + q[((y * 2 + 1) * m + x * 2) * 4 + c] + q[((y * 2 + 1) * m + x * 2 + 1) * 4 + c]) / 4; L.push(b); } return { n, L }; }
/** Bilinear, at a (fractional) mip level. */
export function sample(t: Tex, u: number, v: number, lod: number, o: number[]) { const l = Math.max(0, Math.min(t.L.length - 1, Math.round(lod))), n = t.n >> l, a = t.L[l], x = u * n - 0.5, y = v * n - 0.5, i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, X = Math.max(0, Math.min(n - 1, i)), X1 = Math.max(0, Math.min(n - 1, i + 1)), Y = Math.max(0, Math.min(n - 1, j)) * n, Y1 = Math.max(0, Math.min(n - 1, j + 1)) * n; for (let c = 0; c < 4; c++) o[c] = (a[(Y + X) * 4 + c] * (1 - fx) + a[(Y + X1) * 4 + c] * fx) * (1 - fy) + (a[(Y1 + X) * 4 + c] * (1 - fx) + a[(Y1 + X1) * 4 + c] * fx) * fy; }

/** Reads sets by name; later ones win where two have a part of the same name. */
export function open(root: string, names: string[]) { for (const name of names) { const b = fs.readFileSync(path.join(root, 'src/render/people', name + '.bin')); if (b.readUInt32LE(0) !== MAGIC) throw new Error(name + ': not a people file'); const z = b.readUInt32LE(4), n = b.readUInt32LE(8), { parts } = readBlock(new Uint8Array(inflateRawSync(b.subarray(12 + n * 4, 12 + n * 4 + z)))); sets.push({ base: relief.length, parts: new Map(parts.map((p) => [p.name, p])) }); for (let i = 0; i < n; i++) (i & 1 ? paint : relief).push(tex(path.join(root, 'tools/sculpt/.cache', `${name}-${i}.png`))); } }

export const PAGES = { uRelief: { value: null }, uPaint: { value: null } };
export const setPages = () => {}, want = (_n: string, then?: () => void) => then?.(), ready = () => true, unwant = () => true, seen = () => true;
export function part(name: string): { d: PartData; page: number } | null { for (const s of [...sets].reverse()) { const d = s.parts.get(name); if (d) return { d, page: s.base + d.page }; } return null; }
