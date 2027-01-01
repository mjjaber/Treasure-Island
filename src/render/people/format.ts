/**
 * The file format of baked people, shared by the game and by tools/sculpt. Plain arrays, no three.js.
 *
 * A set (`<name>.bin`) holds parts (head, shirt, boots...) and the texture pages they are painted on:
 *   u32 'SLP1' | u32 length of the packed block | u32 number of pictures | u32 length of each picture | packed block | pictures
 * The block is raw-deflated: u32 length of the JSON head | JSON | the byte planes of every part, one after the other.
 * Each page has two grey WebP pictures of four tiles: relief (normal x, normal y, hollows, gloss) and, at half size,
 * paint (share of colours 2, 3 and 4, shade). Grey keeps the full sharpness that WebP would take from colour.
 */
export const MAGIC = 0x31504c53;
/** Units per metre of stored corners, and per metre of stored face shapes. */
export const UNIT = 16000, MORPH = 4000;
export interface PartHead {
  name: string; /** page within the set */ page: number; /** corners used by the near, mid and far mesh, and by the close one of your own arms if there is one: each is the start of the next finer */ verts: [number, number, number, number?]; /** triangles */ tris: [number, number, number, number?];
  slots: string[]; mirror?: boolean; morph?: boolean; /** two more face shapes: strain and puffed cheeks */ morph2?: boolean; /** garments that can hide triangles of this part, bit 0 first */ under?: string[]; /** how far (m) it sinks in under each of those */ give?: number[]; /** special surface: 1 = eyeball */ kind?: number; /** worn on top: metres the middle mesh is pushed outwards (the far one twice that) */ lift?: number; /** hair: the first axis of the surface follows the strands instead of the picture */ grain?: boolean; /** heads: how this face differs from the plain one, in 0.1 mm: place (x >= 0) and way, six numbers each. Hair, beards and hats are moved by it */ fit?: number[]; /** waves in the water: one more number per corner */ sway?: boolean; /** finer bones for your own arms: three more numbers per corner */ arms?: boolean;
}
export interface SetHead { name: string; pages: number; parts: PartHead[]; }
export interface PartData extends PartHead {
  /** metres */ pos: Float32Array; nor: Float32Array; /** x y z and the side of the third axis */ tan: Float32Array; uv: Float32Array; /** 0..1 */ ao: Float32Array; /** bone a, bone b, share of b in 1/255 */ bind: Uint8Array;
  /** smile and brow shapes, metres */ shape: Float32Array | null; shape2: Float32Array | null; index: Uint16Array[]; hide: Uint8Array[] | null; /** 0..255 */ wave: Uint8Array | null; /** like `bind`, for the skeleton of src/render/arms.ts (right arm) */ own: Uint8Array | null;
}

// ───────── numbers to bytes: differences between neighbours, high and low bytes apart, so that deflate finds patterns ─────────
const zig = (v: number) => (v << 1) ^ (v >> 31), zag = (v: number) => (v >>> 1) ^ -(v & 1);
export function put(out: number[], a: ArrayLike<number>, n: number, stride: number, wide: boolean) { for (let k = 0; k < stride; k++) { const hi: number[] = []; let p = 0; for (let i = 0; i < n; i++) { const v = a[i * stride + k], d = zig(wide ? ((v - p) << 16) >> 16 : ((v - p) << 24) >> 24); p = v; out.push(d & 255); if (wide) hi.push((d >> 8) & 255); } for (const h of hi) out.push(h); } }
class Bytes { i = 0; constructor(private b: Uint8Array, at: number) { this.i = at; }
  get(n: number, stride: number, wide: boolean, signed: boolean) { const o = new Int32Array(n * stride), b = this.b; for (let k = 0; k < stride; k++) { let p = 0; const lo = this.i, hi = lo + n; for (let i = 0; i < n; i++) { p += zag(b[lo + i] | (wide ? b[hi + i] << 8 : 0)); p = wide ? (signed ? (p << 16) >> 16 : p & 65535) : signed ? (p << 24) >> 24 : p & 255; o[i * stride + k] = p; } this.i += wide ? n * 2 : n; } return o; }
  /** Triangle lists: distance to the newest corner so far, in 7-bit groups. */
  tris(n: number) { const o = new Uint16Array(n * 3), b = this.b; let top = 0; for (let i = 0; i < n * 3; i++) { let v = 0, s = 0, c: number; do { c = b[this.i++]; v |= (c & 127) << s; s += 7; } while (c & 128); const q = top - zag(v); o[i] = q; if (q >= top) top = q + 1; } return o; } }
export function putTris(out: number[], I: ArrayLike<number>) { let top = 0; for (let i = 0; i < I.length; i++) { let v = zig(top - I[i]); if (I[i] >= top) top = I[i] + 1; do { out.push((v & 127) | (v > 127 ? 128 : 0)); v >>= 7; } while (v); } }
/** Directions as two numbers (octahedron), in 1/127. */
export const octOf = (x: number, y: number, z: number): [number, number] => { const l = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1; let a = x / l, b = y / l; if (z < 0) { const t = a; a = (1 - Math.abs(b)) * (a < 0 ? -1 : 1); b = (1 - Math.abs(t)) * (b < 0 ? -1 : 1); } return [Math.round(a * 127), Math.round(b * 127)]; };
const ofOct = (a: number, b: number, o: Float32Array, i: number) => { a /= 127; b /= 127; const z = 1 - Math.abs(a) - Math.abs(b); let x = a, y = b; if (z < 0) { x = (1 - Math.abs(b)) * (a < 0 ? -1 : 1); y = (1 - Math.abs(a)) * (b < 0 ? -1 : 1); } const l = Math.hypot(x, y, z) || 1; o[i] = x / l; o[i + 1] = y / l; o[i + 2] = z / l; };

/** Opens the unpacked block. */
export function readBlock(b: Uint8Array): { head: SetHead; parts: PartData[] } {
  const n = b[0] | (b[1] << 8) | (b[2] << 16) | (b[3] << 24), head = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + n))) as SetHead, r = new Bytes(b, 4 + n); return { head, parts: head.parts.map((p) => {
    const v = p.verts[3] ?? p.verts[0], f = (a: Int32Array, k: number) => Float32Array.from(a, (x) => x / k), pos = f(r.get(v, 3, true, true), UNIT), o = r.get(v, 2, false, true), nor = new Float32Array(v * 3); for (let i = 0; i < v; i++) ofOct(o[i * 2], o[i * 2 + 1], nor, i * 3);
    const uv = f(r.get(v, 2, true, false), 65535), ao = f(r.get(v, 1, false, false), 255), bind = Uint8Array.from(r.get(v, 3, false, false)), shape = p.morph ? f(r.get(v, 6, false, true), MORPH) : null, shape2 = p.morph2 ? f(r.get(v, 6, false, true), MORPH) : null, index = p.tris.map((t) => r.tris(t!)), hide = p.under ? p.tris.map((t) => Uint8Array.from(r.get(t!, 1, false, false))) : null;
    let tan: Float32Array; if (p.grain) { const g = r.get(v, 2, false, true); tan = new Float32Array(v * 4); for (let i = 0; i < v; i++) { ofOct(g[i * 2], g[i * 2 + 1], tan, i * 4); tan[i * 4 + 3] = 1; } } else tan = tangents(pos, nor, uv, index[3] ?? index[0]);
    const wave = p.sway ? Uint8Array.from(r.get(v, 1, false, false)) : null; const own = p.arms ? Uint8Array.from(r.get(v, 3, false, false)) : null; return { ...p, pos, nor, uv, ao, bind, shape, shape2, index, hide, tan, wave, own }; }) };
}
/** Direction of the texture's x axis at every corner. The baker and the game must agree on this to the last digit, so both call it on the stored numbers. */
export function tangents(P: Float32Array, N: Float32Array, U: Float32Array, I: ArrayLike<number>) {
  const n = P.length / 3, T = new Float32Array(n * 4), S = new Float32Array(n); for (let t = 0; t < I.length; t += 3) { const a = I[t], b = I[t + 1], c = I[t + 2], x1 = P[b * 3] - P[a * 3], y1 = P[b * 3 + 1] - P[a * 3 + 1], z1 = P[b * 3 + 2] - P[a * 3 + 2], x2 = P[c * 3] - P[a * 3], y2 = P[c * 3 + 1] - P[a * 3 + 1], z2 = P[c * 3 + 2] - P[a * 3 + 2], u1 = U[b * 2] - U[a * 2], v1 = U[b * 2 + 1] - U[a * 2 + 1], u2 = U[c * 2] - U[a * 2], v2 = U[c * 2 + 1] - U[a * 2 + 1], d = u1 * v2 - u2 * v1, s = d < 0 ? -1 : 1; let x = (v2 * x1 - v1 * x2) * s, y = (v2 * y1 - v1 * y2) * s, z = (v2 * z1 - v1 * z2) * s; const l = Math.sqrt(x * x + y * y + z * z); if (l < 1e-20) continue; const w = Math.sqrt(Math.abs(d)) / l; x *= w; y *= w; z *= w; for (const v of [a, b, c]) { T[v * 4] += x; T[v * 4 + 1] += y; T[v * 4 + 2] += z; S[v] += d; } }
  for (let i = 0; i < n; i++) { const a = N[i * 3], b = N[i * 3 + 1], c = N[i * 3 + 2]; let x = T[i * 4], y = T[i * 4 + 1], z = T[i * 4 + 2]; const d = x * a + y * b + z * c; x -= a * d; y -= b * d; z -= c * d; let l = Math.sqrt(x * x + y * y + z * z); if (l < 1e-9) { if (Math.abs(a) < 0.7) { x = 0; y = c; z = -b; } else { x = -c; y = 0; z = a; } l = Math.sqrt(x * x + y * y + z * z); } T[i * 4] = x / l; T[i * 4 + 1] = y / l; T[i * 4 + 2] = z / l; T[i * 4 + 3] = S[i] < 0 ? -1 : 1; } return T;
}
