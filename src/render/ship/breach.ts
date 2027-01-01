import * as THREE from 'three';
import { Forge, V } from './forge';
import { IRON, TAR } from './kit';

/** Splintered hole in the planking. Local +x faces whoever looks at it, z runs along the planks. */
let _hole: THREE.BufferGeometry, _patch: THREE.BufferGeometry, _jet: THREE.BufferGeometry;
export function holeGeo() {
  if (_hole) return _hole; const g = new Forge().seed(5), n = 14, R = (a: number, i: number) => { const c = Math.cos(a), s = Math.sin(a); return [c * 0.36 * (0.86 + 0.2 * ((i * 7) % 5) / 5), s * 0.27 * (0.9 + 0.14 * ((i * 3) % 4) / 4)]; };
  g.color(0x0b0708).mat('plain').sheet(n, 1, (i, j, o) => { const a = ((i % n) / n) * 6.283, [z, y] = R(a, i % n); o[0] = 0.022; o[1] = j ? y : 0; o[2] = j ? -z : 0; }, { loop: true });
  // broken plank ends, pale where the wood is raw, leaning out of the hole
  for (let row = -3; row <= 3; row++) for (const sd of [-1, 1]) {
    const y = row * 0.085, w = Math.sqrt(Math.max(0.05, 1 - (y / 0.3) ** 2)) * 0.4, L = 0.16 + g.rnd() * 0.17, tip = w - L, lean = 0.07 + g.rnd() * 0.12, h = 0.04, P = (z: number, yy: number, x: number): V => [x, y + yy, z * sd];
    g.color([0xb98c5a, 0x8d6844, 0xc9a26c][(row + 5) % 3]).mat('wood'); const a = P(w + 0.1, -h, 0.02), b = P(w + 0.1, h, 0.02), c = P(tip + g.rnd() * 0.08, h * 0.7, lean), d = P(tip + g.rnd() * 0.04, -h * 0.2, lean * 1.1), e = P(tip + 0.07, -h * 0.9, lean * 0.7);
    const f = (p: V[]) => { for (let i = 1; i < p.length - 1; i++) { const q: [V, V, V] = sd > 0 ? [p[0], p[i], p[i + 1]] : [p[0], p[i + 1], p[i]]; g.quad(q[0], q[1], q[2], q[2], 1, 1.12); g.color(0x6d4a30); g.quad(q[0], q[2], q[1], q[1], 0.8); g.color([0xb98c5a, 0x8d6844, 0xc9a26c][(row + 5) % 3]); } }; f([a, e, d, c, b]);
  }
  return (_hole = g.done().paint([]));
}
/** Whatever lay about, nailed over a breach: three boards that never matched, an iron strap, and tar squeezing out below. */
export function patchGeo() {
  if (_patch) return _patch; const g = new Forge().seed(9), B: [number, number, number, number, number, number, number][] = [[0.17, 0.02, 0.15, 1.12, 0.045, 0.2, 0xb99562], [-0.01, -0.05, -0.07, 1.24, 0.078, 0.17, 0x7d5e42], [-0.2, 0.07, 0.09, 1.0, 0.045, 0.22, 0xa98452]]; // height, shift, tilt, length, distance, width, wood
  g.color(TAR).mat('plain').push(0.012, -0.02, 0, 0, 0.1).box(0, 0, 0, 0.03, 0.66, 0.86, 0.012).pop();
  for (const [y, z, a, l, x, w, c] of B) { g.push(x, y, z, 0, a); g.color(c).mat('wood').box(0, 0, 0, 0.05, w, l, 0.014); g.color(IRON).mat('metal'); for (const e of [-1, 1]) for (const f of [-0.05, 0.05]) if (e + f !== 0.95 || y > 0) g.push(0.03, f, e * (l / 2 - 0.09), 0, f * 9).box(0, 0, 0, 0.02, 0.034, 0.034, 0).pop(); g.pop(); }
  g.color(IRON).mat('metal').push(0.108, -0.01, 0.2, 0, 0, 0.02).box(0, 0, 0, 0.016, 0.72, 0.085, 0).pop();
  return (_patch = g.done().paint([]));
}
/** Water spraying in: curved ribbons through the hole. uv.x runs along, uv.y across. */
export function jetGeo() {
  if (_jet) return _jet; const p: number[] = [], uv: number[] = [], ix: number[] = [], N = 9; let n = 0;
  for (const [turn, rise, far] of [[0, 0.06, 1], [0.5, -0.04, 0.8], [-0.45, 0.02, 0.85], [0.12, 0.2, 0.62]]) for (const tip of [0, 1]) { for (let i = 0; i <= N; i++) { const t = i / N, r = t * 1.25 * far, w = 0.1 + t * 0.26, x = Math.cos(turn) * r, z = Math.sin(turn) * r, y = rise * t * 3 - 1.35 * t * t; for (const e of [-1, 1]) { p.push(x, y + (tip ? e * w : 0), z + (tip ? 0 : e * w)); uv.push(t, e * 0.5 + 0.5 + turn); } } for (let i = 0; i < N; i++) ix.push(n, n + 1, n + 3, n, n + 3, n + 2), (n += 2); n += 2; }
  _jet = new THREE.BufferGeometry(); _jet.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); _jet.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); _jet.setIndex(ix); return _jet;
}
