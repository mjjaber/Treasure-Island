import * as THREE from 'three';
import { B } from '../rig';
import { smooth } from '../../core/math';
import type { PartData } from './format';
import { part } from './pages';
import { Dye, Ink, SLOT, Tint } from './skin';

/** How a wearer differs from the sculpt. All 0 = exactly as sculpted; useful range about -1..1. */
export interface Shape { /** belly and limbs: -1 thin, 1 stout */ fat: number; /** width of the jaw, length of the chin */ jaw: number; chin: number; /** size of the nose, and how far it hooks down */ nose: number; hook: number; /** heavy brow */ brow: number; cheek: number; /** 0..1: broad shoulders and thick arms */ strong?: number; /** 0..1: a hand's breadth more, most of it in the legs */ tall?: number; /** nobody has two equal halves: nose and jaw a little to one side, one brow higher */ skew?: number; /** share by which the head is larger than sculpted: among wide sleeves and coats a head of true size looks lost */ head?: number; }
export const PLAIN: Shape = { fat: 0, jaw: 0, chin: 0, nose: 0, hook: 0, brow: 0, cheek: 0 };
/** Somebody to draw: which baked parts, in which colours, in what shape. */
export interface Recipe { /** files the parts come from, see pages.ts */ sets: string[]; parts: string[]; /** things on the head that hide hair, if not parts themselves */ cover?: string[]; /** surfaces of a part that lie under something else and are left out, by their place (m) */ cut?: (part: string, x: number, y: number, z: number) => boolean; dyes: Partial<Record<Tint, Dye>>; shape: Shape; /** the face at rest, -1 grim .. 1 beaming */ mood: number; /** how far the upper lids hang, 0..1 */ lid?: number; /** skin darkened by the roots of a beard: 1 all of it, 2 chin, 3 sides, 4 upper lip */ shadow?: number; /** scars and tattoos */ ink?: Ink[]; }


/** Bones of the other side, for parts that are sculpted once. */
const OTHER = (() => { const m = Array.from({ length: 40 }, (_, i) => i); for (const [a, b] of [[B.uarmL, B.uarmR], [B.farmL, B.farmR], [B.handL, B.handR], [B.thighL, B.thighR], [B.shinL, B.shinR], [B.footL, B.footR], [B.tailL, B.tailR], [B.eyeL, B.eyeR], [B.fingL, B.fingR], [B.twistL, B.twistR]]) { m[a] = b; m[b] = a; } return m; })();
const ARMS = new Set<number>([B.uarmL, B.farmL, B.handL, B.fingL, B.uarmR, B.farmR, B.handR, B.fingR, B.twistL, B.twistR]), LEGS = new Set<number>([B.thighL, B.shinL, B.footL, B.thighR, B.shinR, B.footR]), FACE = new Set<number>([B.head, B.jaw, B.brow, B.lid, B.beard, B.plume]);
const bell = (d: number, w: number) => Math.exp(-(d * d) / (w * w));
/** Arms hang this much further out on a broad body. */
export const WIDER = (s: Partial<Shape>) => (s.fat ?? 0) * (s.fat! > 0 ? 0.02 : 0.012) + (s.strong ?? 0) * 0.024;
/** How much higher (metres) a place at height y is on a tall body. Arms grow too, so their hands stay near the hips. */
export const RISE = (tall: number, y: number, arm = false) => tall * (arm ? 0.0592 - 0.045 * Math.min(0.53, Math.max(0, 1.408 - y)) : y < 0.9 ? 0.055 * Math.max(0, y - 0.1) : 0.044 + 0.03 * Math.min(0.593, y - 0.9));
/** Where the middle of an arm hangs in the sculpt. */
const ARM_X = 0.195;
const o: [number, number, number] = [0, 0, 0]; /* what bend() answers with */
/** Heads grow from the joint of the neck. What hangs from a beard far below the chin, and kerchiefs, stay where they are. */
export const GROW = { y: 1.49, z: 0.012 }; const SKULL = new Set<number>([...FACE, B.eyeL, B.eyeR]);
/** Move a point of the body (metres, modelling pose) for somebody of shape `s`; `b` is the bone it hangs on. */
function bend(s: Shape, b: number, x: number, y: number, z: number) {
  mould(s, b, x, y, z); if (!s.head || !SKULL.has(b)) return; const k = s.head * (b === B.beard ? smooth(1.44, 1.53, y) : smooth(1.485, 1.545, y) /* the neck keeps fitting its collar */); o[0] += (x + o[0]) * k; o[1] += (y + o[1] - (s.tall ? RISE(s.tall, y) : 0) - GROW.y) * k; o[2] += (z + o[2] - GROW.z) * k;
}
function mould(s: Shape, b: number, x: number, y: number, z: number) {
  const f = s.fat, m = s.strong ?? 0, limb = f * (f > 0 ? 0.13 : 0.12) + m * 0.08; o[0] = o[1] = o[2] = 0; if (s.tall) o[1] = RISE(s.tall, y, ARMS.has(b)); if (ARMS.has(b)) { const sd = x < 0 ? -1 : 1, k = f * (b === B.handL || b === B.handR || b === B.fingL || b === B.fingR ? 0.04 : f > 0 ? 0.15 : 0.15) + m * (0.17 - 0.11 * smooth(0.92, 0.84, y)); o[0] = (x - sd * ARM_X) * k + sd * WIDER(s); o[2] = (z - 0.012) * k; return; }
  if (LEGS.has(b)) { const sd = Math.max(-1, Math.min(1, x / 0.03)) /* no jump from one leg to the other, or the cloth on the middle seam is turned inside out */, k = limb * smooth(0.02, 0.3, y); o[0] = (x - sd * 0.092) * k + sd * f * 0.006 * smooth(0.4, 0.85, y); o[2] = z * k; return; }
  if (FACE.has(b)) { const Y = y - 1.655, F = -z, ax = Math.abs(x), low = smooth(-0.03, -0.1, Y) * smooth(-0.2, -0.12, Y); o[0] = x * (s.jaw * 0.13 * low + f * 0.05 * smooth(0.02, -0.07, Y) * smooth(-0.2, -0.12, Y) + s.cheek * 0.07 * bell(Y + 0.04, 0.035) + m * 0.1 * smooth(1.57, 1.51, y)); o[1] -= s.chin * 0.014 * smooth(-0.085, -0.13, Y) * smooth(0.02, 0.07, F) * smooth(-0.18, -0.14, Y);
    const nz = bell(ax, 0.026) * bell(Y + 0.033, 0.036) * smooth(0.095, 0.115, F); o[2] = -nz * (s.nose * 0.011) - s.brow * 0.005 * bell(Y - 0.026, 0.016) * smooth(0.06, 0.09, F) - f * 0.004 * low * smooth(0.02, 0.08, F); o[0] += x * nz * s.nose * 0.28; o[1] -= nz * s.hook * 0.007 * smooth(0.11, 0.135, F);
    if (s.skew) { const k = s.skew, front = smooth(0.03, 0.08, F); o[0] += k * (nz * 0.0035 * smooth(0.1, 0.13, F) - low * 0.0022 * front); o[1] += k * x * front * (0.03 * bell(Y - 0.03, 0.02) - 0.022 * bell(Y + 0.075, 0.025)); } return; }
  const belly = Math.max(0, f) * bell(y - 1.06, 0.17), k0 = f * (f > 0 ? 0.08 : 0.11) * smooth(1.47, 1.36, y) + m * (0.12 * smooth(1.08, 1.32, y) * smooth(1.53, 1.44, y) - 0.03 * bell(y - 1.03, 0.08)), k = k0 + Math.max(0, limb - k0) * smooth(1, 0.87, y) /* coats grow with the thighs under them */; o[0] = x * (k + belly * 0.15); o[2] = z * k + (z < 0 ? -1 : 0.35) * belly * 0.075 * Math.min(1, Math.abs(z) / 0.06);
}

/** Where a point of the body ends up for somebody of this shape (for the tests). */
export const bent = (s: Shape, b: number, x: number, y: number, z: number): [number, number, number] => { bend(s, b, x, y, z); return [x + o[0], y + o[1], z + o[2]]; };

/** The mesh a part has for a level. */
export const levelOf = (d: PartData, want: number) => (want === 3 && !d.index[3] ? 0 : want);
/** Moves what is worn on the head (hair, beard, hat) from the plain face onto the face of this person. */
function fitting(F: number[] | undefined) { if (!F) return null; const n = F.length / 6; return (x: number, y: number, z: number, q: [number, number, number]) => { const ax = Math.abs(x) * 1e4, Y = y * 1e4, Z = z * 1e4; let w = 1e-9, a = 0, b = 0, c = 0; for (let i = 0; i < n; i++) { const dx = ax - F[i * 6], dy = Y - F[i * 6 + 1], dz = Z - F[i * 6 + 2], k = 1 / (dx * dx + dy * dy + dz * dz + 2500) ** 2; w += k; a += k * F[i * 6 + 3]; b += k * F[i * 6 + 4]; c += k * F[i * 6 + 5]; } q[0] += ((x < 0 ? -a : a) / w) * 1e-4; q[1] += (b / w) * 1e-4; q[2] += (c / w) * 1e-4; }; }
/** Put the parts of a recipe together into one mesh. lod 0 near, 1 middle, 2 far, 3 your own arms (parts without such a mesh give their near one). Null while a part is missing. */
export function assemble(r: Recipe, want: 0 | 1 | 2 | 3): THREE.BufferGeometry | null {
  const about = [...r.parts, ...(r.cover ?? [])], P = r.parts.map((n) => part(n)); if (P.some((p) => !p)) return null; const s = r.shape, plain = Object.values(s).every((v) => !v); let nv = 0; for (const q of P) { const k = q!.d.mirror ? 2 : 1; nv += q!.d.verts[levelOf(q!.d, want)]! * k; }
  const pos = new Float32Array(nv * 3), nor = new Int8Array(nv * 4), tan = new Int8Array(nv * 4), uv = new Uint16Array(nv * 2), slot = new Uint8Array(nv * 4), info = new Uint8Array(nv * 4), skin = new Uint8Array(nv * 4), sa = new Int8Array(nv * 4), sb = new Int8Array(nv * 4), sc = new Int8Array(nv * 4), sd = new Int8Array(nv * 4), fit = fitting(P.find((p) => p!.d.fit)?.d.fit), I: number[] = []; let at = 0; const q: [number, number, number] = [0, 0, 0];
  const moved = (d: { bind: Uint8Array }, i: number, x: number, y: number, z: number, m: number) => { const a = d.bind[i * 3], b = d.bind[i * 3 + 1], w = d.bind[i * 3 + 2] / 255; bend(s, m < 0 ? OTHER[a] : a, x, y, z); let dx = o[0], dy = o[1], dz = o[2]; if (w > 0) { bend(s, m < 0 ? OTHER[b] : b, x, y, z); dx += (o[0] - dx) * w; dy += (o[1] - dy) * w; dz += (o[2] - dz) * w; } q[0] = x + dx; q[1] = y + dy; q[2] = z + dz; };
  for (const pd of P) { const { d, page } = pd!, lod = levelOf(d, want), n = d.verts[lod]!, S = d.slots.map((k) => SLOT[k] ?? 0); let hide = 0, give = 0; d.under?.forEach((g, i) => { if (about.includes(g)) { hide |= 1 << i; give += (d.give?.[i] ?? 0) * (1 + 0.5 * (lod % 3)); } });
    // whatever lies under another garment goes; its rim is tucked in by a centimetre, or it would show through where the meshes are coarse
    const H = d.hide?.[lod], tuck = hide && H ? new Uint8Array(n) : null; if (tuck) { const L = d.index[lod]; for (let t = 0; t < L.length; t += 3) if (H![t / 3] & hide) tuck[L[t]] = tuck[L[t + 1]] = tuck[L[t + 2]] = 1; const K = new Set<string>(), key = (i: number) => d.pos[i * 3] + ' ' + d.pos[i * 3 + 1] + ' ' + d.pos[i * 3 + 2]; for (let i = 0; i < n; i++) if (tuck[i]) K.add(key(i)); for (let i = 0; i < n; i++) if (K.has(key(i))) tuck[i] = 1; /* corners doubled by the texture move together */ }
    const push = (d.lift ?? 0) * (lod === 3 ? 0 : Math.max(lod, 0.35)) - give, worn = fit && !d.fit && !d.kind && d.name.includes('.') && FACE.has(d.bind[0]) && !/^(teeth|bust)/.test(d.name) ? fit : null;
    for (const m of d.mirror ? [1, -1] : [1]) {
      for (let i = 0; i < n; i++) { const v = at + i; let x = d.pos[i * 3] * m, y = d.pos[i * 3 + 1], z = d.pos[i * 3 + 2], a = d.nor[i * 3] * m, b = d.nor[i * 3 + 1], c = d.nor[i * 3 + 2]; const rx = x, ry = y, rz = z; if (worn) { q[0] = x; q[1] = y; q[2] = z; worn(x, y, z, q); x = q[0]; y = q[1]; z = q[2]; } let tx = d.tan[i * 4] * m, ty = d.tan[i * 4 + 1], tz = d.tan[i * 4 + 2];
        if (!plain) { const e = 0.002, bx = b * tz - c * ty, by = c * tx - a * tz, bz = a * ty - b * tx; moved(d, i, x + tx * e, y + ty * e, z + tz * e, m); const ax = q[0], ay = q[1], az = q[2]; moved(d, i, x + bx * e, y + by * e, z + bz * e, m); const cx = q[0], cy = q[1], cz = q[2]; moved(d, i, x, y, z, m); x = q[0]; y = q[1]; z = q[2]; tx = ax - x; ty = ay - y; tz = az - z; let l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l; const ux = cx - x, uy = cy - y, uz = cz - z; a = ty * uz - tz * uy; b = tz * ux - tx * uz; c = tx * uy - ty * ux; l = Math.hypot(a, b, c) || 1; a /= l; b /= l; c /= l; }
        if (push || tuck?.[i]) { const e = (tuck?.[i] ? -0.01 * (1 + (lod % 3)) - give : 0) + push; x += a * e; y += b * e; z += c * e; }
        pos[v * 3] = x; pos[v * 3 + 1] = y; pos[v * 3 + 2] = z; nor[v * 4] = a * 127; nor[v * 4 + 1] = b * 127; nor[v * 4 + 2] = c * 127; tan[v * 4] = tx * 127; tan[v * 4 + 1] = ty * 127; tan[v * 4 + 2] = tz * 127; tan[v * 4 + 3] = d.tan[i * 4 + 3] * m * 127; uv[v * 2] = d.uv[i * 2] * 65535; uv[v * 2 + 1] = d.uv[i * 2 + 1] * 65535;
        for (let k = 0; k < 4; k++) slot[v * 4 + k] = S[k] ?? 0; info[v * 4] = page; info[v * 4 + 1] = d.kind ?? 0; info[v * 4 + 2] = d.ao[i] * 255; if (d.wave) info[v * 4 + 3] = d.wave[i]; const A = d.bind[i * 3], C = d.bind[i * 3 + 1]; skin[v * 4] = m < 0 ? OTHER[A] : A; skin[v * 4 + 1] = m < 0 ? OTHER[C] : C; skin[v * 4 + 2] = d.bind[i * 3 + 2];
        if (d.shape) for (let k = 0; k < 3; k++) { const g = k === 0 ? m : 1; sa[v * 4 + k] = d.shape[i * 6 + k] * g * 4000; sb[v * 4 + k] = d.shape[i * 6 + 3 + k] * g * 4000; if (d.shape2) { sc[v * 4 + k] = d.shape2[i * 6 + k] * g * 4000; sd[v * 4 + k] = d.shape2[i * 6 + 3 + k] * g * 4000; } } if (d.fit) { /* the place on the head, for scars and tattoos: see skin.ts */ const u = (k: number) => Math.max(-127, Math.min(127, k * 800)); sa[v * 4 + 3] = u(rx); sb[v * 4 + 3] = u(ry - 1.655); sc[v * 4 + 3] = u(rz); sd[v * 4 + 3] = 127; } }
      const L = d.index[lod]; for (let t = 0; t < L.length; t += 3) { if (H && H[t / 3] & hide) continue; if (r.cut) { const a = L[t] * 3, b = L[t + 1] * 3, c = L[t + 2] * 3, Q = d.pos; if (r.cut(d.name, (Q[a] + Q[b] + Q[c]) / 3, (Q[a + 1] + Q[b + 1] + Q[c + 1]) / 3, (Q[a + 2] + Q[b + 2] + Q[c + 2]) / 3)) continue; } if (m > 0) I.push(at + L[t], at + L[t + 1], at + L[t + 2]); else I.push(at + L[t], at + L[t + 2], at + L[t + 1]); } at += n; } }
  const g = new THREE.BufferGeometry(), A = (n: string, a: THREE.TypedArray, k: number, norm: boolean) => g.setAttribute(n, new THREE.BufferAttribute(a, k, norm)); A('position', pos, 3, false); A('normal', nor, 4, true); A('tang', tan, 4, true); A('uv', uv, 2, true); A('slot', slot, 4, false); A('info', info, 4, false); A('skin', skin, 4, false);
  [sa, sb, sc, sd].forEach((a, i) => g.setAttribute('shap' + 'ABCD'[i], new THREE.BufferAttribute(a, 4, true))); // 1.0 = 127 / 4000 m, see skin.ts
  g.setIndex(nv > 65535 ? new THREE.Uint32BufferAttribute(I, 1) : new THREE.Uint16BufferAttribute(I, 1)); return g;
}
