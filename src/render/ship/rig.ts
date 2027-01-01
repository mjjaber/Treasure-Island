import { Forge, V } from './forge';
import { lerp } from './form';
import { baluster, both, DARK, IRON, OAK, rope, ROPE, shipLantern, TAR, Yard } from './kit';
import { at, bowsprit } from './deck';
import { hang } from './movers';
import { SAIL_PANELS as N } from './sailGlsl';
import type { Paint } from '../shipModel';
import type { ShipSpec } from '../../world/shipspec';

const STAFF = 2.35, SPAR = 0xbd8f5a, top = (m: { h: number }) => m.h * 0.76;
/** Masts, tops (crow's nests), shrouds with ratlines, stays. */
export function rigging(y: Yard) {
  const { F, s, g, rich, ghost } = y, n = rich ? 12 : 7, gold = () => g.paint('gold').mat('metal');
  s.masts.forEach((m, mi) => {
    const R = (yy: number) => lerp(0.25, 0.12, (yy - s.holdY) / (m.h - s.holdY)), T = top(m); g.color(SPAR).mat('wood').tube([[0, s.holdY, m.z], [0, s.deckY, m.z], [0, T, m.z], [0, m.h, m.z]], [0.25, R(s.deckY), R(T), 0.12], n, { gu: 0.3 });
    // collar at the deck, rope wooldings, iron bands
    g.paint('hull', 0.8).mat('wood').push(0, s.deckY, m.z).lathe([[0.36, 0], [0.37, 0.05], [0.31, 0.1], [0.25, 0.11]], n).pop(); for (let yy = s.deckY + 1.25, i = 0; yy < T - 0.9; yy += rich ? 1.7 : 3.4, i++) { const r = R(yy); g.push(0, yy, m.z); if (i % 2) { g.color(IRON).mat('metal').lathe([[r, -0.05], [r + 0.022, -0.04], [r + 0.022, 0.04], [r, 0.05]], n); } else { g.color(ROPE).mat('cloth'); if (rich) g.lathe([[r, -0.03], [r + 0.03, 0], [r + 0.008, 0.028], [r + 0.03, 0.056], [r + 0.008, 0.084], [r + 0.03, 0.112], [r, 0.14]], 10); else g.lathe([[r, -0.02], [r + 0.025, 0.02], [r + 0.025, 0.18], [r, 0.2]], n); } g.pop(); }
    // the crow's nest: a tub of staves on curved knees, with a rail
    g.push(0, T, m.z); g.paint('deck', 0.86).mat('wood').lathe([[0.16, -0.5], [0.3, -0.34], [0.72, -0.07], [0.9, 0.0]], rich ? 14 : 8, { stave: true }); g.paint('deck', 0.92).lathe([[0.9, 0], [0.96, 0.03], [0.96, 0.09], [0.9, 0.1], [0.14, 0.1]], rich ? 14 : 8); const miss = ghost ? 3 : -1; for (let i = 0; i < (rich ? 12 : 6); i++) { if (i === miss || (ghost && i === 8)) continue; const a = (i / (rich ? 12 : 6)) * 6.283; g.paint('trim', 1.1).mat('wood'); baluster(y, g, Math.cos(a) * 0.86, 0.09, Math.sin(a) * 0.86, 0.5, 0.042); } g.paint('trim', 1).mat('wood').ring(0, 0.62, 0, 0.87, 0.055, rich ? 20 : 10, rich ? 6 : 4); if (rich) { g.paint('trim', 1).ring(0, 0.36, 0, 0.875, 0.025, 18, 4); for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; g.paint('hull', 0.9).tube([[Math.cos(a) * 0.17, -0.72, Math.sin(a) * 0.17], [Math.cos(a) * 0.3, -0.4, Math.sin(a) * 0.3], [Math.cos(a) * 0.84, -0.05, Math.sin(a) * 0.84]], [0.05, 0.06, 0.045], 5); } } g.pop();
    // flagstaff abaft the mast head, high enough for the flag to clear the sail
    g.color(SPAR).mat('wood').tube([[0, m.h - 0.75, m.z + 0.13], [0, m.h + 0.2, m.z + 0.17], [0, m.h + STAFF, m.z + 0.17]], [0.05, 0.045, 0.028], rich ? 7 : 4); gold().ball(0, m.h + STAFF + 0.03, m.z + 0.17, 0.065, 0.065, 0.065, rich ? 8 : 5); g.color(IRON).mat('metal').box(0, m.h - 0.3, m.z + 0.09, 0.16, 0.08, 0.2, 0).box(0, m.h - 0.62, m.z + 0.09, 0.16, 0.08, 0.2, 0);
    // mast head: a gilded cap and a lamp
    g.push(0, m.h, m.z); gold().lathe([[0.12, -0.12], [0.16, -0.1], [0.16, -0.02], [0.09, 0.02], [0.07, 0.06]], rich ? 10 : 6); g.paint('glow', 1.1, 1).mat('plain').lathe([[0.06, 0.05], [0.13, 0.12], [0.14, 0.2], [0.1, 0.28]], rich ? 10 : 6); gold().lathe([[0.15, 0.27], [0.1, 0.31], [0.03, 0.36], [0.035, 0.42], [0, 0.46]], rich ? 10 : 6); g.pop();
    // shrouds from the channels to the top, tied across with ratlines
    const K = rich ? 4 : 3, z0 = F.big ? m.z - 0.5 : m.z - 0.95, dz = (F.big ? 1.75 : 1.4) / (K - 1), foot = (k: number): V => { const z = z0 + k * dz, yy = F.rail(z) + 0.02, p = F.side(z, F.sheer(z)); return [p.x + 0.36, yy, z]; }, head = (k: number): V => [0.13 + 0.02 * k, T - 0.18, m.z + lerp(-0.12, 0.14, k / (K - 1))];
    both([g, y.r], () => {
      const za = z0 - 0.35, zb = z0 + dz * (K - 1) + 0.35, yy = F.sheer(m.z) + 0.1, pa = F.side(za, yy), pb = F.side(zb, yy); g.paint('trim', 0.86).mat('wood'); g.sheet(3, 4, (i, j, o) => { const z = lerp(za, zb, j / 4), p = F.side(z, yy); o[0] = p.x + [-0.02, 0.44, 0.44, -0.02][i]; o[1] = yy + [-0.06, -0.05, 0.05, 0.05][i]; o[2] = p.z; o[3] = z; o[4] = 0.05 + i * 0.12; }); void pa; void pb;
      for (let k = 0; k < K; k++) {
        const f = foot(k), h = head(k), dy: V = [f[0], F.sheer(f[2]) + 0.14, f[2]], lo: V = [f[0], dy[1] + 0.16, f[2]], up: V = at(f, h, 0.035), chain = F.side(f[2], F.sheer(f[2]) - 0.62);
        if (rich) { g.color(DARK).mat('wood'); for (const q of [lo, up]) { g.push(q[0], q[1], q[2], 0, 0, Math.PI / 2 - 0.25).lathe([[0, -0.055], [0.07, -0.05], [0.105, 0], [0.07, 0.05], [0, 0.055]], 7).pop(); } for (const t of [-0.05, 0, 0.05]) rope(y, [lo[0], lo[1], lo[2] + t], [up[0], up[1], up[2] + t], 0.012, 0, ROPE); g.color(IRON).mat('metal').tube([[lo[0], lo[1], lo[2]], [dy[0], dy[1] - 0.1, dy[2]], [chain.x + 0.03, F.sheer(f[2]) - 0.62, chain.z]], 0.022, 4); } else rope(y, [dy[0], dy[1] - 0.05, dy[2]], up, 0.03, 0, ROPE);
        rope(y, up, h, 0.027, 0, TAR);
      }
      const A = foot(0), B = foot(K - 1), a1 = head(0), b1 = head(K - 1), rungs = rich ? Math.floor((T - F.rail(m.z) - 1) / 0.36) : Math.floor(T / 1.4); if (rungs > 0) for (let i = 1; i <= rungs; i++) { if (ghost && (i * 7 + mi * 3) % 5 === 0) continue; const t = (i / (rungs + 1)) * 0.93 + 0.05, p = at(A, a1, t), q = at(B, b1, t); rope(y, [p[0], p[1], p[2] - 0.03], [q[0], q[1], q[2] + 0.03], 0.017, rich ? 0.012 : 0, ROPE, 3); }
      // backstay down to the quarter
      { const z = Math.min(F.H * 0.78, m.z + 7.5), p = F.side(z, F.rail(z)); if (mi === s.masts.length - 1) rope(y, [0.1, m.h - 0.5, m.z + 0.1], [p.x - 0.05, F.rail(z) + 0.05, p.z], 0.022, 0, TAR); }
    });
  });
  // stays along the middle line
  const B = bowsprit(y), M = s.masts; rope(y, B.tip, [0, M[0].h - 0.4, M[0].z - 0.1], 0.026, 0, TAR); rope(y, at(B.heel, B.tip, 0.62), [0, top(M[0]) - 0.15, M[0].z - 0.14], 0.03, 0, TAR); if (M[1]) { rope(y, [0, M[0].h - 0.3, M[0].z + 0.1], [0, M[1].h - 0.5, M[1].z - 0.1], 0.022, 0.12, TAR); rope(y, [0, s.deckY + 0.95, M[0].z + 0.5], [0, top(M[1]) - 0.2, M[1].z - 0.15], 0.024, 0, TAR); }
  // bobstay and bowsprit guys
  { const p = F.side(-F.H, 0.35); rope(y, at(B.heel, B.tip, 0.93), [0, 0.4, p.z - 0.3], 0.03, 0, TAR); both([y.r], () => { const q = F.side(-F.H * 0.8, F.sheer(-F.H * 0.8)); rope(y, at(B.heel, B.tip, 0.93), [q.x, F.sheer(-F.H * 0.8) + 0.1, q.z], 0.022, 0, TAR); }); }
  void OAK;
}
/** Two strings of little lamps from the last mast to the stern quarters. */
export function garland(y: Yard) {
  const { F, s, m, rich } = y, M = s.masts[s.masts.length - 1], z = F.H * 0.9; both([m, y.r], (sd) => {
    const a: V = [0.1, top(M) + 0.55, M.z + 0.85], p = F.side(z, F.rail(z)), b: V = [p.x - 0.1, F.rail(z) + 0.95, p.z]; rope(y, a, b, 0.012, 0.75, TAR); m.x4 = [0, 0, 0, 0]; m.paint('trim', 1).mat('wood').tube([[b[0], F.rail(z), b[2]], [b[0], b[1] + 0.05, b[2]]], [0.05, 0.03], 6); m.paint('gold').mat('metal').ball(b[0], b[1] + 0.08, b[2], 0.05, 0.05, 0.05, 6);
    const k = 9; for (let i = 1; i <= k; i++) { const t = i / (k + 1), q = at(a, b, t); q[1] -= 0.75 * 4 * t * (1 - t); m.x4 = [q[0] * sd, q[1], q[2], 1]; m.y4 = [1.3, i * 1.9 + sd, 0, 0]; m.push(...q); m.color([0xffc46a, 0xff9a5c, 0xffe09a][i % 3], 0.85).mat('plain').lathe([[0.03, -0.2], [0.07, -0.16], [0.08, -0.1], [0.045, -0.045]], rich ? 6 : 4); m.color(0x4a3a30).mat('wood').lathe([[0.05, -0.05], [0, 0]], rich ? 5 : 3).pop(); } m.x4 = [0, 0, 0, 0];
  });
}
export { hang, shipLantern };

// ── sails ──
type Mast = ShipSpec['masts'][number];
/** Outline of a battened sail: x at (across, down), before the cloth hollows out between the battens. */
const outline = (w: number) => { const l = (v: number) => -w * (0.335 + 0.075 * Math.sin(Math.PI * Math.min(1, v * 0.95 + 0.05))), r = (v: number) => w * (0.4 + 0.19 * Math.sin(Math.PI * (0.12 + 0.72 * v))); return { l, r }; };
/** One fan sail with its yard, battens, boom and sheets, all in one mesh. `to` is where the sheets lead, seen from the mast. */
export function sail(m: Mast, p: Paint, rich: boolean, to: V, ghost: boolean) {
  const g = new Forge(2), { l, r } = outline(m.w), yT = (u: number) => m.top + lerp(-1.5, 1.15, Math.pow(u, 1.15)), yB = (u: number) => m.bot + 0.12 + 0.28 * u * u, X = rich ? 12 : 7, Y = rich ? 4 : 2;
  const mixc = (t: number) => { const f = (s: number) => Math.round(lerp((p.sailA >> s) & 255, (p.sailB >> s) & 255, t)); return (f(16) << 16) | (f(8) << 8) | f(0); };
  const hollow = (f: number) => 4 * f * (1 - f) * m.w * 0.032, x = (u: number, v: number, f: number) => { const a = l(v) + hollow(f) * 0.7, b = r(v) - hollow(f) * 1.3; return lerp(a, b, u); };
  g.mat('cloth'); for (let k = 0; k < N; k++) { // panel by panel, so each can have its own colour when there are no textures
    const cols = p.pattern === 3 && !rich ? 4 : 1; for (let c = 0; c < cols; c++) { g.color(p.pattern === 2 ? mixc((k + 0.5) / N) : p.pattern === 3 ? ((k + c) % 2 ? p.sailB : p.sailA) : p.pattern === 1 ? (k % 2 ? p.sailB : p.sailA) : mixc((k % 2) * 0.55)); const n = cols > 1 ? 2 : X; g.sheet(n, Y, (i, j, o) => { const u = (c + i / n) / cols, f = j / Y, v = (k + f) / N; g.x4 = [u, Math.min(v, 0.99999), yT(u), yB(u)]; g.y4 = [0, 0, 0, 0]; o[0] = x(u, v, f); o[1] = lerp(yT(u), yB(u), v); o[2] = 0; o[3] = o[0]; o[4] = o[1]; }, { flip: true }); } }
  // yard on top, battens, boom
  for (let k = 0; k <= N; k++) { const v = k / N, end = k === 0 || k === N, rad = k === 0 ? 0.085 : end ? 0.075 : 0.034, n = X + 2, sg = rich ? (end ? 8 : 5) : 4; g.color(end ? SPAR : 0x8f643e).mat('wood'); const over = end ? 0.05 : 0.03;
    g.sheet(sg, n, (i, j, o) => { const u = j === 0 ? -over : j === n ? 1 + over : (j - 1) / X, t = (u + over) / (1 + over * 2), a = (i / sg) * 6.283, q = rad * (end ? 1 - 0.5 * Math.pow(Math.abs(t * 2 - 1), 3) : 1), uu = Math.max(0, Math.min(1, u)), yy = lerp(yT(u < 0 ? 0 : u), yB(u), v) - (u < 0 ? (k ? 0 : 0.12) : 0); g.x4 = [uu, Math.min(v, 0.99999), yT(uu), yB(uu)]; g.y4 = [1, 0, 0, 0]; o[0] = lerp(l(v), r(v), u); o[1] = yy + Math.cos(a) * q; o[2] = Math.sin(a) * q + (end ? 0 : 0.045); o[3] = t * m.w * 0.5; o[4] = 0.05 + (i / sg) * 0.38; }, { loop: true });
    if (rich && !end) for (const d of [1]) { g.color(DARK); g.x4 = [1, v, yT(1), yB(1)]; g.ball(r(v) + 0.06, lerp(yT(1), yB(1), v), 0.02, 0.05, 0.07, 0.05, 6); void d; } }
  // sheets
  if (!ghost || rich) { g.color(ROPE).mat('plain'); const line = (type: number, v: number) => { const n = rich ? 6 : 3; g.sheet(3, n, (i, j, o) => { g.x4 = [1, v, yT(1), yB(1)]; g.y4 = [type, to[0], to[1], to[2]]; o[0] = r(v); o[1] = j / n; o[2] = (i / 3) * 6.283; o[3] = j; o[4] = i * 0.1; }, { loop: true }); }; for (let k = 2; k <= N; k++) line(2, Math.min(k / N, 0.99999)); line(3, 0.6); }
  return g.done();
}
/** Triangular headsails on the stays in front of the first mast. Drawn in their own plane: x forward, y up. */
export function jibs(y: Yard, p: Paint) {
  const g = new Forge(2), { s, rich } = y, B = bowsprit(y), M = s.masts[0], X = rich ? 8 : 5, Y = rich ? 2 : 1, set: [V, V, number][] = [[at(B.heel, B.tip, 0.93), [0, M.h - 0.75, M.z - 0.1], 0.86]]; if (y.F.big) set.push([at(B.heel, B.tip, 0.6), [0, top(M) - 0.3, M.z - 0.14], 0.84]);
  set.forEach(([foot, head, hoist], q) => { const fx = -foot[2], hx = lerp(fx, -head[2], hoist), fy = foot[1] + 0.25, hy = lerp(fy, head[1], hoist), base = (fx - -M.z) * (q ? 0.62 : 0.72), cy = fy - (q ? 0.3 : 0.5); // tack, head, clew
    const lx = (v: number) => lerp(fx, hx, v), y0 = (u: number) => lerp(fy, cy, u), ry = (v: number, u: number) => lerp(y0(u), hy, v), rx = (v: number) => lerp(fx - base, hx - 0.12, v) + Math.sin(v * Math.PI) * 0.22;
    g.mat('cloth'); for (let k = 0; k < N; k++) { g.color(p.pattern === 1 ? (k % 2 ? p.sailB : p.sailA) : p.pattern === 2 ? p.sailB : q ? p.sailB : p.sailA); g.sheet(X, Y, (i, j, o) => { const u = i / X, v = Math.min((k + j / Y) / N, 0.99999); g.x4 = [u, v, y0(u), hy]; o[0] = lerp(lx(v), rx(v), u); g.y4 = [0, lx(v) - o[0], 1, 0]; o[1] = ry(v, u); o[2] = 0; o[3] = o[0]; o[4] = o[1]; }, { flip: false }); } });
  return g.done();
}
/** Streamers and the swallow-tailed flag with the ship's emblem. */
export function flags(s: ShipSpec, rich: boolean, trimOf: (m: Mast) => number, main: number, second: number) {
  const g = new Forge(2), X = rich ? 18 : 7; g.mat('cloth'); const strip = (pole: V, yard: number, len: number, h0: number, h1: number, tail: number, hex: number, weight: number) => { g.color(hex); g.sheet(X, 4, (i, j, o) => { const t = i / X, h = lerp(h0, h1, t) * (j / 4 - 0.5), cut = tail * (1 - Math.abs(j / 4 - 0.5) * 2); g.x4 = [pole[0], pole[1], pole[2], yard]; g.y4 = [t * (len - cut), h, len, weight]; o[0] = pole[0] + t * len; o[1] = pole[1] + h; o[2] = pole[2]; o[3] = t * len; o[4] = h; }); };
  s.masts.forEach((m, i) => { const last = i === s.masts.length - 1; if (last) strip([0, m.h + STAFF - 0.75, m.z + 0.17], -1, 3, 1.45, 1.2, 0.85, main, 1); else strip([0, m.h + STAFF - 0.35, m.z + 0.17], -1, 4.2, 0.55, 0.1, 0, main, 0.6); const e = outline(m.w); strip([e.r(0) + 0.1, trimOf(m), m.z - 0.3], m.z, 3.2, 0.32, 0.06, 0, second, 0.5); }); return g.done();
}
export const yardTip = (m: Mast) => m.top + 1.3;
void shipLantern;
