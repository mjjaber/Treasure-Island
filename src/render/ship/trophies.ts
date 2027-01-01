import * as THREE from 'three';
import { Forge, V } from './forge';
import { lerp } from './form';
import { at, bowsprit } from './deck';
import { smoothLine, taper } from './hull';
import { IRON, ROPE, TAR, rope, Yard } from './kit';
import { moving } from './movers';
import { mastAt } from './rig';
import { BONE, RUST } from './props';

/**
 * What the crew has beaten hangs on the ship for everybody to see. y.feats comes from `steps` in luck.ts:
 * [kraken arms 0..3, maw teeth 0..5, shark jaw 0..3, lanterns of sunken raiders 0..8, tally flags 0..14].
 */
export function trophies(y: Yard) { const [k, m, s, l, t] = y.feats; if (k) krakenArms(y, k); if (m) mawTeeth(y, m); if (s) sharkJaw(y, s); if (l) lanterns(y, l); if (t) tally(y, t); }

/** One dried arm along a path, thick end first, with two rows of suckers that look away from the wood. */
function arm(g: Forge, P: V[], up: (i: number) => V, r0: number, r1: number, seg: number, cups: boolean) {
  const n = P.length, R = taper(r0, r1, n); g.color(0x70464c).mat('coral').tube(P, R, seg, { gu: 0.6, k: (t) => 1.05 - 0.3 * t }); g.color(0xbfa088).mat('plaster'); if (!cups) return;
  for (let i = 1; i < n - 2; i += i < n * 0.3 ? 1 : 2) { const a = P[i], b = P[i + 1], o = up(i), d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], s: V = [o[1] * d[2] - o[2] * d[1], o[2] * d[0] - o[0] * d[2], o[0] * d[1] - o[1] * d[0]], l = Math.hypot(...s) || 1, r = R[i]; for (const e of [-1, 1]) { const q: V = [o[0] + (s[0] / l) * e * 0.55, o[1] + (s[1] / l) * e * 0.55, o[2] + (s[2] / l) * e * 0.55], m = Math.hypot(...q), w = r * 0.42; g.aim([a[0] + (q[0] / m) * r * 0.93, a[1] + (q[1] / m) * r * 0.93, a[2] + (q[2] / m) * r * 0.93], q).push(0, 0, 0, i, -Math.PI / 2).lathe([[w, -0.01], [w * 0.8, w * 0.45], [0, w * 0.1]], 4).pop().pop(); } }
}
function krakenArms(y: Yard, k: number) {
  const { g, rich, s } = y, B = bowsprit(y), big = y.F.big ? 1.25 : 1, seg = rich ? 7 : 5, wind = (a: V, b: V, turns: number, r: (t: number) => number, n: number, from: number): [V[], V[]] => { const D = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...D), d = D.map((q) => q / L), u: V = Math.abs(d[1]) > 0.8 ? [1, 0, 0] : [1, 0, 0], v: V = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]], P: V[] = [], O: V[] = []; for (let i = 0; i <= n; i++) { const t = i / n, h = from + t * turns * 6.283, c = Math.cos(h), e = Math.sin(h), p = at(a, b, t), q = r(t), o: V = [u[0] * c + v[0] * e, u[1] * c + v[1] * e, u[2] * c + v[2] * e]; P.push([p[0] + o[0] * q, p[1] + o[1] * q, p[2] + o[2] * q]); O.push(o); } return [P, O]; };
  // round the bowsprit, the tip curling off into the air
  { const r0 = (0.13 + 0.03 * k) * big, T = 3.1, [P, O] = wind(at(B.heel, B.tip, 0.36), at(B.heel, B.tip, 0.9), T, (t) => lerp(0.17, 0.11, t) + lerp(r0, 0.05, t) * 0.8 + Math.max(0, t - 0.86) * 1.6, rich ? 32 : 16, 2.2); arm(g, P, (i) => O[i], r0, 0.035, seg, rich); // the cut end is bound with rope
    const a = P[0], b = P[1]; g.color(ROPE).mat('cloth').tube([[a[0] * 1.25, a[1], a[2] + 0.1], at(a, b, 0.5)], r0 * 1.1, seg + 1); if (rich) g.color(TAR).tube([at(a, b, 0.9), at(a, b, 1.3)], r0 * 1.12, seg + 1); }
  // then round the mast, above everybody's head
  if (k > 1) { const M = s.masts[0], y0 = s.deckY + 2.9, y1 = M.h * 0.7, r0 = (k > 2 ? 0.17 : 0.13) * big, [P, O] = wind([0, y0, mastAt(s, 0, y0)], [0, y1, mastAt(s, 0, y1)], k > 2 ? 4.2 : 3, (t) => 0.2 + lerp(r0, 0.04, t) * 0.7 + Math.max(0, t - 0.9) * 2, rich ? 36 : 16, 0.6); arm(g, P, (i) => O[i], r0, 0.035, seg, rich); g.color(ROPE).mat('cloth').push(0, y0 + 0.16, mastAt(s, 0, y0 + 0.2)).lathe([[0.36, 0], [0.42 + r0 * 0.5, 0.05], [0.42 + r0 * 0.5, 0.14], [0.36, 0.2]], rich ? 10 : 6).pop(); }
  // and one nailed along the side, like a hunter's prize
  if (k > 2) for (const sd of [-1, 1]) { const g = y.o; const H = y.F.H, P: V[] = [], O: V[] = [], n = rich ? 18 : 9; for (let i = 0; i <= n; i++) { const t = i / n, z = lerp(-H * 0.8, -H * 0.42, t), yy = y.F.sheer(z) + 0.28 + 0.13 * Math.sin(t * 15), p = y.F.side(z, yy); P.push([(p.x + 0.14) * sd, yy, p.z]); O.push([sd, 0.1, 0]); } arm(g, P, (i) => O[i], 0.15 * big, 0.04, seg, rich); }
}
/** Fangs of the Gallowmaw, as long as a child is tall, lashed to the bow so that they point ahead. */
function mawTeeth(y: Yard, n: number) {
  const { F, rich } = y, g = y.o; for (let i = 0; i < n; i++) { const sd = i % 2 ? -1 : 1, row = i >> 1, z = -F.H * (F.big ? 0.9 : 0.885) + row * (F.big ? 0.95 : 0.72), yy = F.rail(z) - 0.3, p = F.side(z, yy), L = (i ? 1.05 : 1.5) * (F.big ? 1.2 : 1); g.push(0, 0, 0, 0, 0, 0, [sd, 1, 1]).push(p.x + 0.06, yy, p.z, -0.55);
    g.color(0xdcc795).mat('plaster').tube(smoothLine([[0, 0, 0.1], [0.13, 0.0, -L * 0.3], [0.2, 0.12, -L * 0.68], [0.16, 0.4, -L]], rich ? 2 : 1), rich ? [0.17, 0.165, 0.15, 0.125, 0.095, 0.055, 0.008] : [0.17, 0.15, 0.1, 0.01], rich ? 7 : 5, { k: (t) => 0.5 + 0.6 * Math.min(1, t * 1.5), up: [1, 0, 0] }); g.color(0x5a3b34).mat('coral').ball(0, 0, 0.13, 0.17, 0.17, 0.13, rich ? 8 : 5); g.color(RUST).mat('metal').box(0.07, 0.01, -0.1, 0.27, 0.34, 0.07, 0.02); if (rich) { g.color(ROPE).mat('cloth'); for (const q of [-0.2, -0.25]) g.push(0.085, 0.02, q * L, 0.2, Math.PI / 2).ring(0, 0, 0, 0.15, 0.022, 9, 3).pop(); } g.pop().pop(); }
}
/** Jaws of a shark over the cabin door: bigger with every step, until they frame the door. */
function sharkJaw(y: Yard, k: number) {
  const { s, g, rich } = y, h = s.qdY - s.deckY, W = [0.3, 0.42, 0.58][k - 1], H = [0.17, 0.27, 0.56][k - 1], cy = s.qdY - [0.16, 0.24, 0.52][k - 1] * (h / 1.2), r = [0.03, 0.042, 0.055][k - 1], n = rich ? 14 : 7, E = (a: number, q = 1, out = 0): V => [Math.cos(a) * W * q, cy + Math.sin(a) * H * q * (Math.sin(a) > 0 ? 1 : 0.92), s.zq - 0.17 - out - 0.1 * (1 - Math.abs(Math.cos(a)))]; g.color(BONE).mat('plaster');
  for (const top of [1, -1]) { const P: V[] = []; for (let i = 0; i <= n; i++) P.push(E(top * lerp(0.06, Math.PI - 0.06, i / n))); g.tube(P, P.map((_, i) => r * (0.75 + 0.5 * Math.sin((i / n) * Math.PI))), rich ? 6 : 4, { up: [0, 0, 1] }); const N = [11, 15, 22][k - 1]; g.color(0xf4ecd6); for (let row = 0; row < (rich ? 2 : 1); row++) for (let i = 0; i < N; i++) { const a = top * lerp(0.28, Math.PI - 0.28, (i + (row ? 0.5 : 0)) / (N - 1)), l = (row ? 0.75 : 1) * (0.06 + 0.035 * k) * (0.7 + 0.4 * Math.sin(Math.abs(a))), o = E(a, 1, row ? -0.02 : 0.02), q = E(a, 1 - l / Math.min(W, H) * 0.8, 0.05); g.cyl(o, q, r * 0.62, 0.002, 4, false); } g.color(BONE); }
  for (const d of [-1, 1]) g.ball(d * W, cy, s.zq - 0.16, r * 1.7, r * 2, r * 1.5, rich ? 7 : 4); g.color(RUST).mat('metal'); for (const d of [-1, 1]) g.box(d * W * 0.7, cy + H * 0.72, s.zq - 0.15, 0.04, 0.06, 0.16, 0);
}
/** Lanterns taken from raiders. They still burn green. They stand along the stern rail, where followers can count them. */
function lanterns(y: Yard, n: number) {
  const { F, m, g, rich } = y, top = (sx: number) => F.rail(F.H) + 0.2 + (F.big ? 0.62 : 0.5) * Math.pow(Math.max(0, Math.cos(sx * 1.5)), 1.6); for (let i = 0; i < n; i++) { const k = (i >> 1) + 1, sx = (i % 2 ? -1 : 1) * k * (F.big ? 0.185 : 0.2), p = F.stern(sx, top(sx)), x = p[0], yy = p[1], z = p[2] + 0.05, h = 0.62 + (i % 3) * 0.07; g.color(0x3d3a3c).mat('metal').tube(smoothLine([[x, yy - 0.16, z - 0.03], [x, yy + h * 0.6, z], [x, yy + h, z + 0.12], [x, yy + h * 0.9, z + 0.27]], rich ? 2 : 1), 0.02, rich ? 4 : 3, { up: [1, 0, 0], caps: false });
    const q: V = [x, yy + h * 0.9 - 0.02, z + 0.27], N = rich ? 6 : 4; m.push(...q); moving(y, 'hang', [0, 0, 0], [0.9, i * 1.7], () => { m.color(0x38423e).mat('metal').lathe([[0.11, -0.13], [0.05, -0.04], [0, -0.01]], N).lathe([[0.03, -0.42], [0.095, -0.37], [0.095, -0.34]], N); m.color(0x6fffb0, 1).mat('plain').lathe([[0.07, -0.345], [0.092, -0.24], [0.08, -0.125]], N); if (rich) { m.color(0x38423e).mat('metal'); for (let e = 0; e < 3; e++) { const a = e * 2.094; m.box(Math.cos(a) * 0.092, -0.235, Math.sin(a) * 0.092, 0.014, 0.23, 0.014, 0); } } }); m.pop(); }
}
/** A hoist of little flags beside the mast, one for each ship sent down. */
function tally(y: Yard, n: number) {
  const { F, s, m, rich } = y, M = s.masts[s.masts.length - 1], z = M.z + (F.big ? 1.9 : 1.25), p = F.side(z, F.rail(z)), zm = mastAt(s, s.masts.length - 1, M.h * 0.74), a: V = [0.5, M.h * 0.74, zm + 0.5], b: V = [p.x - 0.05, F.rail(z) + 0.05, p.z]; rope(y, a, b, 0.014, 0, ROPE); if (rich) m.color(IRON).mat('metal').tube([a, [0.1, a[1], zm + 0.1]], 0.03, 5);
  for (let i = 0; i < n; i++) { const q = at(b, a, 0.2 + i * (F.big ? 0.05 : 0.055)), C = [0xb23a2c, 0xe3d3ac, 0x2e2c34, 0xd39a35][(i * 3 + Math.floor(y.seed[2] * 4)) % 4], w = 0.44, h = 0.3; m.push(q[0], q[1], q[2], 0.5); moving(y, 'cloth', [0, 0, 0], [0.9, i * 0.9, 0.15], () => { for (const f of [false, true]) { m.color(C).mat('cloth').sheet(rich ? 3 : 1, 1, (e, j, o) => { const u = e / (rich ? 3 : 1); o[0] = u * w + 0.01; o[1] = (j - 0.5) * h * (1 - u * 0.92) - u * 0.1; o[2] = 0.05 * Math.sin(u * 5 + i); o[3] = o[0]; o[4] = o[1]; }, { flip: f }); } }); m.pop(); }
}
/** What a fight leaves on the planks: gouges, lifted splinters, and sometimes the ball itself. Local +x looks away from the ship, z along the planks. */
let _scar: THREE.BufferGeometry; export function scarGeo() {
  if (_scar) return _scar; const g = new Forge().seed(3); g.color(0x1a1210).mat('plain'); const gouge = (y: number, z: number, L: number, w: number, a: number) => { g.push(0.05, y, z, 0, a); g.color(0xb98a56).mat('plaster').quad([-0.004, 0, L * 1.12], [-0.004, -w * 1.7, -L * 0.15], [-0.004, 0, -L * 1.1], [-0.004, w * 1.75, L * 0.25]); g.color(0x17100d, 0.05).mat('plain').quad([0, 0, L], [0, -w, -L * 0.1], [0, 0, -L], [0, w, L * 0.2]); g.color(0xc49a64).mat('plaster'); for (let i = 0; i < 5; i++) { const t = -0.7 + i * 0.33, e = (i % 2 ? 1 : -1) * w * (1 - Math.abs(t) * 0.7); g.quad([0, e, t * L - 0.05], [0, e, t * L + 0.06], [0.05 + g.rnd() * 0.05, e * 1.6, t * L + 0.16], [0.05 + g.rnd() * 0.04, e * 1.5, t * L + 0.13], 0.9, 1.15); g.quad([0, e, t * L + 0.06], [0, e, t * L - 0.05], [0.05, e * 1.5, t * L + 0.13], [0.05, e * 1.6, t * L + 0.16], 0.6); } g.pop(); };
  gouge(0.02, 0, 0.62, 0.075, 0.12); gouge(0.2, 0.25, 0.36, 0.04, -0.06); gouge(-0.19, -0.2, 0.42, 0.05, 0.2); const n = 9; g.color(0x0e0a09, 0.05).mat('plain').sheet(n, 1, (i, j, o) => { const a = (i / n) * 6.283, r = (0.15 + 0.035 * Math.sin(a * 3)) * j; o[0] = 0.055; o[1] = Math.sin(a) * r + 0.03; o[2] = -Math.cos(a) * r + 0.1; }, { loop: true, flip: true }); g.color(0x4a4244).mat('metal').ball(0.05, 0.03, 0.1, 0.085, 0.095, 0.095, 7); return (_scar = g.done().paint([]));
}
