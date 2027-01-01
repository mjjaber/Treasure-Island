import { Forge, V } from './forge';
import { lerp } from './form';
import { both, DARK, IRON, rope, ROPE, shipLantern, TAR, Yard } from './kit';
import { at, bowsprit } from './deck';
import { hang } from './movers';
import { LEAN0, SAIL_PANELS as N } from './sailGlsl';
import type { Paint } from '../shipModel';
import type { ShipSpec } from '../../world/shipspec';

const STAFF = 2.35, SPAR = 0x8d6844, top = (m: { h: number }) => m.h * 0.76;
/** Masts lean back, the last one most. Returns how far aft mast `i` has gone at a height. */
export const lean = (s: ShipSpec, i: number) => (i === s.masts.length - 1 ? 0.085 : 0.045);
const back = (k: number, yy: number) => k * Math.max(0, yy - LEAN0);
/** Middle of mast `i` at a height. */
export const mastAt = (s: ShipSpec, i: number, yy: number) => s.masts[i].z + back(lean(s, i), yy);
/** Masts, tops (crow's nests), shrouds with ratlines, stays. */
export function rigging(y: Yard) {
  const { F, s, g, rich, ghost } = y, n = rich ? 12 : 6, gold = () => g.paint('gold').mat('metal'), iron = () => g.color(IRON).mat('metal');
  const hoop = (r: number, h = 0.05) => iron().lathe(rich ? [[r, -h], [r + 0.022, -h * 0.8], [r + 0.022, h * 0.8], [r, h]] : [[r, -h], [r + 0.02, 0], [r, h]], n), turns = (r: number, k: number, c = ROPE, fine = false) => { if (rich && !fine) { const H = k * 0.056, P = [[0.006, 0, 0], [0.033, 0.03, 0.7], [0.033, H - 0.03, k - 0.7], [0.006, H, k]]; g.color(c, 0.02).mat('cloth').sheet(8, 3, (i, j, o) => { const a = (i / 8) * 6.2832, q = r + P[j][0]; o[0] = Math.cos(a) * q; o[1] = P[j][1]; o[2] = -Math.sin(a) * q; o[3] = a * r; o[4] = 0.035 + P[j][2] / 7.5; }, { loop: true }); return; } // high up the shader draws the single turns
    g.color(c).mat('cloth'); const p: [number, number][] = []; for (let i = 0; i <= k; i++) { p.push([r + 0.006, i * 0.056]); if (i < k) p.push([r + 0.032, i * 0.056 + 0.028]); } if (rich) g.lathe(p, 8); else g.lathe([[r, 0], [r + 0.025, 0.02], [r + 0.025, k * 0.05], [r, k * 0.056]], n); };
  s.masts.forEach((m, mi) => {
    const k = lean(s, mi), Z = (yy: number) => m.z + back(k, yy), R = (yy: number) => lerp(0.25, 0.12, (yy - s.holdY) / (m.h - s.holdY)), T = top(m), up = (yy: number, f: () => void) => { g.push(0, yy, Z(yy), 0, yy > LEAN0 ? Math.atan(k) : 0); f(); g.pop(); };
    g.color(SPAR).mat('wood').tube([[0, s.holdY, m.z], [0, LEAN0, m.z], [0, T, Z(T)], [0, m.h, Z(m.h)]], [0.25, R(LEAN0), R(T), 0.12], n, { gu: 0.55 });
    // collar at the deck; above it rope wooldings and rusty hoops, none at the same distance
    up(s.deckY, () => g.paint('hull', 0.8).mat('wood').lathe([[0.36, 0], [0.37, 0.05], [0.31, 0.1], [0.25, 0.11]], n)); const step = rich ? 1.35 : 3.4; for (let yy = s.deckY + 1.2, i = 0; yy < T - 0.9; yy += step * (0.8 + g.rnd() * 0.45), i++) up(yy, () => (i % 3 === 1 ? hoop(R(yy), 0.045) : turns(R(yy), i % 3 ? 5 : 3, i % 2 ? TAR : ROPE, !i)));
    // where it once cracked: two splints bound on with tarred line
    if (rich) { const q = s.deckY + 2.5, r = R(q); for (const a of [0.5, 2.4, 4.3]) g.push(0, q + 0.55, Z(q + 0.55), a, Math.atan(k)).color([0x6f5236, 0x9b7a52, 0x59442f][Math.round(a) % 3]).mat('wood').box(0, 0, r + 0.028, 0.15, 1.5 - a * 0.06, 0.05, 0.012).pop(); for (const t of [0.05, 0.95]) up(q + t, () => turns(r + 0.055, 3, TAR)); }
    // the crow's nest: a cut-down cask on curved knees, its rail mended with whatever there was
    g.push(0, T, Z(T), 0, k * 0.6, ghost ? 0.1 : 0.03); g.paint('deck', 0.7).mat('wood').lathe([[0.16, -0.5], [0.3, -0.34], [0.72, -0.07], [0.9, 0.0]], rich ? 14 : 7, { stave: true }); g.paint('deck', 0.75).lathe(rich ? [[0.9, 0], [0.96, 0.03], [0.96, 0.09], [0.9, 0.1], [0.14, 0.1]] : [[0.9, 0], [0.96, 0.08], [0.14, 0.1]], rich ? 14 : 7); const N = rich ? 15 : 7, miss = ghost ? 5 : 11;
    for (let i = 0; i < N; i++) { if (i % miss === 2) continue; const a = (i / N) * 6.283, h = 0.5 + g.rnd() * 0.16; if (i % 4) g.paint('trim', 0.95); else g.color(SPAR); g.mat('wood').push(Math.cos(a) * 0.86, 0.06, Math.sin(a) * 0.86, -a, 0, (g.rnd() - 0.5) * 0.16).box(0, h / 2, 0, 0.05, h, rich ? 0.2 : 0.3, 0).pop(); } g.paint('trim', 1).mat('wood').ring(0, 0.6, 0, 0.87, 0.05, rich ? 16 : 7, rich ? 5 : 3); if (rich) { iron().lathe([[0.905, 0.28], [0.915, 0.3], [0.915, 0.35], [0.905, 0.37]], 16); for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.283; g.paint('hull', 0.9).mat('wood').tube([[Math.cos(a) * 0.17, -0.72, Math.sin(a) * 0.17], [Math.cos(a) * 0.3, -0.4, Math.sin(a) * 0.3], [Math.cos(a) * 0.84, -0.05, Math.sin(a) * 0.84]], [0.05, 0.06, 0.045], 5); } } g.pop();
    // flagstaff abaft the mast head, high enough for the flag to clear the sail, and not quite straight
    const zt = Z(m.h) + 0.17; g.color(SPAR).mat('wood').tube([[0, m.h - 0.75, Z(m.h - 0.75) + 0.13], [0, m.h + 0.2, zt], [0.05, m.h + STAFF * 0.6, zt + 0.03], [0, m.h + STAFF, zt]], [0.05, 0.045, 0.036, 0.026], rich ? 6 : 4); iron().push(0, m.h + STAFF, zt).lathe([[0.03, -0.06], [0.05, 0], [0.028, 0.06], [0.034, 0.1], [0, 0.36]], rich ? 6 : 4).pop(); iron().box(0, m.h - 0.3, zt - 0.1, 0.16, 0.08, 0.2, 0).box(0, m.h - 0.62, zt - 0.12, 0.16, 0.08, 0.2, 0);
    // mast head: a cap and a lamp
    g.push(0, m.h, Z(m.h)); gold().lathe([[0.12, -0.12], [0.16, -0.1], [0.16, -0.02], [0.09, 0.02], [0.07, 0.06]], rich ? 10 : 6); g.paint('glow', 1.1, 1).mat('plain').lathe([[0.06, 0.05], [0.13, 0.12], [0.14, 0.2], [0.1, 0.28]], rich ? 8 : 6); gold().lathe([[0.15, 0.27], [0.1, 0.31], [0.03, 0.36], [0.035, 0.42], [0, 0.46]], rich ? 8 : 6); g.pop();
    // shrouds from the channels to the top, tied across with ratlines
    const K = rich ? 4 : 3, z0 = F.big ? m.z - 0.5 : m.z - 0.95, dz = (F.big ? 1.75 : 1.4) / (K - 1), foot = (k: number): V => { const z = z0 + k * dz, yy = F.rail(z) + 0.02, p = F.side(z, F.sheer(z)); return [p.x + 0.36, yy, z]; }, head = (k: number): V => [0.13 + 0.02 * k, T - 0.18, Z(T) + lerp(-0.12, 0.14, k / (K - 1))];
    both([g, y.r], (sd) => {
      const za = z0 - 0.35, zb = z0 + dz * (K - 1) + 0.35, yy = F.sheer(m.z) + 0.1; g.paint('trim', 0.8).mat('wood'); g.sheet(3, 4, (i, j, o) => { const z = lerp(za, zb, j / 4), p = F.side(z, yy); o[0] = p.x + [-0.02, 0.44, 0.44, -0.02][i]; o[1] = yy + [-0.06, -0.05, 0.05, 0.05][i]; o[2] = p.z; o[3] = z; o[4] = 0.05 + i * 0.12; o[6] = j / 2 - 1; o[7] = i === 1 || i === 2 ? 1 : -1; }, { rim: [(zb - za) / 2, 0.22] });
      for (let k = 0; k < K; k++) {
        const f = foot(k), h = head(k), dy: V = [f[0], F.sheer(f[2]) + 0.14, f[2]], lo: V = [f[0], dy[1] + 0.16, f[2]], up: V = at(f, h, 0.035), chain = F.side(f[2], F.sheer(f[2]) - 0.62);
        if (rich) { g.color(0x3d2a1d).mat('wood'); for (const q of [lo, up]) { g.push(q[0], q[1], q[2], 0, 0, Math.PI / 2 - 0.25).lathe([[0, -0.055], [0.1, -0.035], [0.1, 0.035], [0, 0.055]], F.big ? 6 : 9).pop(); } for (const t of [-0.05, 0, 0.05]) rope(y, [lo[0], lo[1], lo[2] + t], [up[0], up[1], up[2] + t], 0.012, 0, ROPE, 3); iron().tube([[lo[0], lo[1], lo[2]], [dy[0], dy[1] - 0.1, dy[2]], [chain.x + 0.03, F.sheer(f[2]) - 0.62, chain.z]], 0.026, 4); g.push(chain.x + 0.02, F.sheer(f[2]) - 0.66, chain.z).box(0, 0, 0, 0.05, 0.2, 0.1, 0.01).pop(); } else rope(y, [dy[0], dy[1] - 0.05, dy[2]], up, 0.03, 0, ROPE);
        rope(y, up, h, 0.027, 0, TAR); if (rich && (k + mi + (sd > 0 ? 0 : 1)) % 3 === 1) fuzz(y, at(up, h, 0.5), at(up, h, 0.58), 0.1);
      }
      const A = foot(0), B = foot(K - 1), a1 = head(0), b1 = head(K - 1), rungs = Math.floor((T - F.rail(m.z) - 1) / 0.36); if (rungs > 0) for (let i = 1; i <= rungs; i++) { if ((i * 7 + mi * 3 + (sd > 0 ? 2 : 0)) % (ghost ? 5 : 11) === 0) continue; const t = (i / (rungs + 1)) * 0.93 + 0.05, p = at(A, a1, t), q = at(B, b1, t), dr = ((i * 5 + mi) % 7 === 3 ? 0.07 : 0) * sd; rope(y, [p[0], p[1] + dr, p[2] - 0.03], [q[0], q[1] - dr, q[2] + 0.03], 0.017, rich ? 0.02 : 0, ROPE, 3); }
      // backstay down to the quarter
      { const z = Math.min(F.H * 0.78, m.z + 7.5), p = F.side(z, F.rail(z)), a: V = [0.1, m.h - 0.5, Z(m.h) + 0.1], b: V = [p.x - 0.05, F.rail(z) + 0.05, p.z]; if (mi === s.masts.length - 1) { rope(y, a, b, 0.022, 0, TAR); if (rich && sd > 0) fuzz(y, at(a, b, 0.42), at(a, b, 0.5), 0.12); } }
      // rope ends nobody has cut off, and a boat hook for other people's rails
      if (rich) { const q: V = [0.8, T - 0.1, Z(T) + (sd > 0 ? 0.5 : -0.4)]; loose(y, [q[0] * sd, q[1], q[2]], 1.1 + (sd > 0 ? 0.7 : 0), sd); if (mi === 0) grapnel(y, sd); }
    });
  });
  // stays along the middle line
  const B = bowsprit(y), M = s.masts, z = (i: number, yy: number) => M[i].z + back(lean(s, i), yy), fore: V = [0, M[0].h - 0.4, z(0, M[0].h) - 0.1]; rope(y, B.tip, fore, 0.026, 0, TAR); rope(y, at(B.heel, B.tip, 0.62), [0, top(M[0]) - 0.15, z(0, top(M[0])) - 0.14], 0.03, 0, TAR); if (M[1]) { rope(y, [0, M[0].h - 0.3, z(0, M[0].h) + 0.1], [0, M[1].h - 0.5, z(1, M[1].h) - 0.1], 0.022, 0.12, TAR); const a: V = [0, s.deckY + 0.95, M[0].z + 0.5], b: V = [0, top(M[1]) - 0.2, z(1, top(M[1])) - 0.15]; rope(y, a, b, 0.024, 0, TAR); if (rich) fuzz(y, at(a, b, 0.62), at(a, b, 0.7), 0.12); }
  // bobstay and bowsprit guys
  { const p = F.side(-F.H, 0.35); rope(y, at(B.heel, B.tip, 0.93), [0, 0.4, p.z - 0.3], 0.03, 0, TAR); both([y.r], () => { const q = F.side(-F.H * 0.8, F.sheer(-F.H * 0.8)); rope(y, at(B.heel, B.tip, 0.93), [q.x, F.sheer(-F.H * 0.8) + 0.1, q.z], 0.022, 0, TAR); }); }
}
/** Baggywrinkle: a shaggy sleeve of old rope ends where a sail would chafe. */
function fuzz(y: Yard, a: V, b: V, r: number) { const { r: g } = y, n = 9, m = 5; g.x4[0] = 0.03; g.color(0xa88a5c).mat('plain').aim(a, [b[0] - a[0], b[1] - a[1], b[2] - a[2]]); const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); g.sheet(n, m, (i, j, o) => { const t = j / m, w = (i / n) * 6.283 + (j % 2) * 0.35, q = j === 0 || j === m ? 0.02 : r * (0.62 + 0.38 * (((i % n) * 5 + j * 3) % 4) / 3) * (j % 2 ? 1 : 0.7); o[0] = Math.cos(w) * q; o[1] = Math.sin(w) * q; o[2] = -t * L - (j % 2 ? 0.05 : 0); o[3] = i * 0.3; o[4] = t; o[5] = 0.6 + 0.5 * (j % 2); }, { loop: true }); g.pop(); }
/** A rope end with a knot in it, swinging. */
function loose(y: Yard, p: V, len: number, ph: number) { const { m } = y; hang(y, p, 1.1, ph * 2.3 + p[2]); m.color(ROPE).mat('cloth').tube([p, [p[0] + 0.02, p[1] - len * 0.5, p[2] + 0.02], [p[0], p[1] - len, p[2]]], 0.018, 4, { caps: false }).ball(p[0], p[1] - len * 0.86, p[2], 0.045, 0.05, 0.045, 6).tube([[p[0], p[1] - len * 0.86, p[2]], [p[0] + 0.03, p[1] - len - 0.06, p[2] + 0.02]], [0.02, 0.035], 5); m.x4 = [0, 0, 0, 0]; }
/** Four-armed hook on a line, hung over the side by the shrouds and ready to throw. */
function grapnel(y: Yard, sd: number) { const { F, s, m } = y, z = lerp(s.gateZ, s.zq, 0.3) * (sd > 0 ? 1 : 0.6), yy = F.rail(z) + 0.02, p = F.side(z, yy), x = p.x + 0.17, c: V = [x * sd, yy, p.z]; hang(y, c, 0.5, sd); m.push(0, 0, 0, 0, 0, 0, [sd, 1, 1]); m.color(ROPE).mat('cloth').tube([[x - 0.22, yy + 0.06, p.z], [x - 0.03, yy + 0.09, p.z], [x, yy - 0.06, p.z], [x, yy - 0.5, p.z]], 0.018, 4, { caps: false }); m.color(IRON).mat('metal').tube([[x, yy - 0.46, p.z], [x, yy - 0.98, p.z]], [0.022, 0.034], 5); for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.5, c1 = Math.cos(a), s1 = Math.sin(a); m.tube([[x, yy - 0.95, p.z], [x + c1 * 0.1, yy - 1.0, p.z + s1 * 0.1], [x + c1 * 0.19, yy - 0.9, p.z + s1 * 0.19], [x + c1 * 0.2, yy - 0.74, p.z + s1 * 0.2]], [0.032, 0.03, 0.022, 0.004], 4); } m.pop(); m.x4 = [0, 0, 0, 0]; }
/** Two strings of little lamps from the last mast to the stern quarters. */
export function garland(y: Yard) {
  const { F, s, m, rich } = y, M = s.masts[s.masts.length - 1], z = F.H * 0.9; both([m, y.r], (sd) => {
    const a: V = [0.1, top(M) + 0.55, M.z + 0.85 + back(lean(s, s.masts.length - 1), top(M))], p = F.side(z, F.rail(z)), b: V = [p.x - 0.1, F.rail(z) + 0.95, p.z]; rope(y, a, b, 0.012, 0.75, TAR); m.x4 = [0, 0, 0, 0]; m.paint('trim', 1).mat('wood').tube([[b[0], F.rail(z), b[2]], [b[0], b[1] + 0.05, b[2]]], [0.05, 0.03], rich ? 6 : 3); if (rich) m.paint('gold').mat('metal').ball(b[0], b[1] + 0.08, b[2], 0.05, 0.05, 0.05, 6);
    const k = 9; for (let i = 1; i <= k; i++) { const t = i / (k + 1), q = at(a, b, t); q[1] -= 0.75 * 4 * t * (1 - t); m.x4 = [q[0] * sd, q[1], q[2], 1]; m.y4 = [1.3, i * 1.9 + sd, 0, 0]; m.push(...q); m.color([0xffc46a, 0xff9a5c, 0xffe09a][i % 3], 0.85).mat('plain').lathe(rich ? [[0.03, -0.2], [0.07, -0.16], [0.08, -0.1], [0.045, -0.045]] : [[0.03, -0.2], [0.08, -0.12], [0.03, -0.03]], rich ? 6 : 4); if (rich) m.color(0x4a3a30).mat('wood').lathe([[0.05, -0.05], [0, 0]], 5); m.pop(); } m.x4 = [0, 0, 0, 0];
  });
}
export { hang, shipLantern };

// ── sails ──
type Mast = ShipSpec['masts'][number];
/** Outline of a battened sail: x at (across, down), before the cloth hollows out between the battens. */
const outline = (w: number) => { const l = (v: number) => -w * (0.335 + 0.075 * Math.sin(Math.PI * Math.min(1, v * 0.95 + 0.05))), r = (v: number) => w * (0.4 + 0.19 * Math.sin(Math.PI * (0.12 + 0.72 * v))); return { l, r }; };
/** One fan sail with its yard, battens, boom and sheets, all in one mesh. `to` is where the sheets lead, seen from the mast. */
/** Far away and without textures the sails get a few patches of real cloth: where on the sail, colour, how crooked. */
const PATCH: [number, number, number, number][] = [[0.13, 0.27, 0x7a3a28, 0.12], [0.8, 0.42, 0x8a6a3c, -0.16], [0.7, 0.86, 0x3e5452, 0.1], [0.22, 0.74, 0x94764c, -0.08]];
export function sail(m: Mast, p: Paint, rich: boolean, to: V, ghost: boolean, k0: number) {
  const g = new Forge(2), { l, r } = outline(m.w), yT = (u: number) => m.top + lerp(-1.5, 1.15, Math.pow(u, 1.15)), yB = (u: number) => m.bot + 0.12 + 0.28 * u * u, X = rich ? 12 : 7, Y = rich ? 4 : 2;
  const mixc = (t: number) => { const f = (s: number) => Math.round(lerp((p.sailA >> s) & 255, (p.sailB >> s) & 255, t)); return (f(16) << 16) | (f(8) << 8) | f(0); };
  const hollow = (f: number) => 4 * f * (1 - f) * m.w * 0.032, x = (u: number, v: number, f: number) => { const a = l(v) + hollow(f) * 0.7, b = r(v) - hollow(f) * 1.3; return lerp(a, b, u); };
  g.mat('cloth'); for (let k = 0; k < N; k++) { // panel by panel, so each can have its own colour when there are no textures
    const cols = p.pattern === 3 && !rich ? 4 : 1; for (let c = 0; c < cols; c++) { g.color(p.pattern === 2 ? mixc((k + 0.5) / N) : p.pattern === 3 ? ((k + c) % 2 ? p.sailB : p.sailA) : p.pattern === 1 ? (k % 2 ? p.sailB : p.sailA) : mixc((k % 2) * 0.55)); const n = cols > 1 ? 2 : X; g.sheet(n, Y, (i, j, o) => { const u = (c + i / n) / cols, f = j / Y, v = (k + f) / N; g.x4 = [u, Math.min(v, 0.99999), yT(u), yB(u)]; g.y4 = [0, 0, 0, k0]; o[0] = x(u, v, f); o[1] = lerp(yT(u), yB(u), v); o[2] = 0; o[3] = o[0]; o[4] = o[1]; }, { flip: true }); } }
  if (!rich) for (const [u0, v0, c, a] of PATCH) for (const d of [-1, 1]) { g.color(c); g.sheet(1, 1, (i, j, o) => { const p = i - 0.5, q = j - 0.5, u = u0 + (p * 0.95 + q * a) / m.w, v = v0 + (q * 0.75 - p * a) / (m.top - m.bot), f = (v * N) % 1; g.x4 = [u, v, yT(u), yB(u)]; g.y4 = [0.25, 0, 0, k0]; o[0] = x(u, v, f); o[1] = lerp(yT(u), yB(u), v); o[2] = d * 0.07; o[3] = o[0]; o[4] = o[1]; }, { flip: d > 0 }); }
  // yard on top, battens, boom
  for (let k = 0; k <= N; k++) { const v = k / N, end = k === 0 || k === N, rad = k === 0 ? 0.085 : end ? 0.075 : 0.034, bx = rich ? X : 4, n = bx + 2, sg = rich ? (end ? 7 : 4) : end ? 4 : 3; g.color(end ? SPAR : 0x6f5236).mat('wood'); const over = end ? 0.05 : 0.03;
    g.sheet(sg, n, (i, j, o) => { const u = j === 0 ? -over : j === n ? 1 + over : (j - 1) / bx, t = (u + over) / (1 + over * 2), a = (i / sg) * 6.283, q = rad * (end ? 1 - 0.5 * Math.pow(Math.abs(t * 2 - 1), 3) : 1), uu = Math.max(0, Math.min(1, u)), yy = lerp(yT(u < 0 ? 0 : u), yB(u), v) - (u < 0 ? (k ? 0 : 0.12) : 0); g.x4 = [uu, Math.min(v, 0.99999), yT(uu), yB(uu)]; g.y4 = [1, 0, 0, k0]; o[0] = lerp(l(v), r(v), u); o[1] = yy + Math.cos(a) * q; o[2] = Math.sin(a) * q + (end ? 0 : 0.045); o[3] = t * m.w * 0.5; o[4] = 0.05 + (i / sg) * 0.38; }, { loop: true });
    if (rich && !end) { g.color(DARK); g.x4 = [1, v, yT(1), yB(1)]; g.ball(r(v) + 0.06, lerp(yT(1), yB(1), v), 0.02, 0.05, 0.07, 0.05, 6); } }
  // reef points: short ends of rope in two rows, on both faces of the cloth
  if (rich) { g.color(0xe6d2a4).mat('plain'); for (const k of [1, 2]) for (let q = 0; q < 9; q++) for (const d of [-1, 1]) { const u = 0.08 + q * 0.105, v0 = (k + 0.42) / N, L = 0.3 + ((q * 7 + k * 3) % 5) * 0.05, hh = yT(u) - yB(u); g.sheet(3, 1, (i, j, o) => { const v = v0 + (j * L) / hh; g.x4 = [u, v, yT(u), yB(u)]; g.y4 = [1, 0, 0, k0]; const a = (i / 3) * 6.283; o[0] = x(u, v, 0.5) + Math.cos(a) * 0.018 + j * ((q % 3) - 1) * 0.03; o[1] = lerp(yT(u), yB(u), v); o[2] = d * (0.03 + j * 0.02) + Math.sin(a) * 0.018; o[3] = o[4] = 0; }, { loop: true }); } }
  // sheets
  if (!ghost || rich) { g.color(ROPE).mat('plain'); const line = (type: number, v: number) => { const n = rich ? 6 : 3; g.sheet(3, n, (i, j, o) => { g.x4 = [1, v, yT(1), yB(1)]; g.y4 = [type, to[0], to[1], to[2]]; o[0] = r(v); o[1] = j / n; o[2] = (i / 3) * 6.283; o[3] = j; o[4] = k0; }, { loop: true }); }; for (let k = 2; k <= N; k++) line(2, Math.min(k / N, 0.99999)); line(3, 0.6); }
  return g.done(false);
}
/** Triangular headsails on the stays in front of the first mast. Drawn in their own plane: x forward, y up. */
export function jibs(y: Yard, p: Paint) {
  const g = new Forge(2), { s, rich } = y, B = bowsprit(y), M = s.masts[0], X = rich ? 8 : 5, Y = rich ? 2 : 1, set: [V, V, number][] = [[at(B.heel, B.tip, 0.93), [0, M.h - 0.75, M.z - 0.1 + back(lean(s, 0), M.h)], 0.86]]; if (y.F.big) set.push([at(B.heel, B.tip, 0.6), [0, top(M) - 0.3, M.z - 0.14 + back(lean(s, 0), top(M))], 0.84]);
  set.forEach(([foot, head, hoist], q) => { const fx = -foot[2], hx = lerp(fx, -head[2], hoist), fy = foot[1] + 0.25, hy = lerp(fy, head[1], hoist), base = (fx - -M.z) * (q ? 0.62 : 0.72), cy = fy - (q ? 0.3 : 0.5); // tack, head, clew
    const lx = (v: number) => lerp(fx, hx, v), y0 = (u: number) => lerp(fy, cy, u), ry = (v: number, u: number) => lerp(y0(u), hy, v), rx = (v: number) => lerp(fx - base, hx - 0.12, v) + Math.sin(v * Math.PI) * 0.22;
    g.mat('cloth'); for (let k = 0; k < N; k++) { g.color(p.pattern === 1 ? (k % 2 ? p.sailB : p.sailA) : p.pattern === 2 ? p.sailB : q ? p.sailB : p.sailA); g.sheet(X, Y, (i, j, o) => { const u = i / X, v = Math.min((k + j / Y) / N, 0.99999); g.x4 = [u, v, y0(u), hy]; o[0] = lerp(lx(v), rx(v), u); g.y4 = [0, lx(v) - o[0], 1, 0]; o[1] = ry(v, u); o[2] = 0; o[3] = o[0]; o[4] = o[1]; }, { flip: false }); }
    if (!rich) for (const [u0, v0, c, a] of PATCH.slice(0, 2)) for (const d of [-1, 1]) { g.color(c); g.sheet(1, 1, (i, j, o) => { const p = i - 0.5, w = j - 0.5, v = v0 * 0.8 + (w * 0.8 - p * a) / (hy - fy), u = 0.3 + u0 * 0.5 + (p * 0.9 + w * a) / base; g.x4 = [u, v, y0(u), hy]; o[0] = lerp(lx(v), rx(v), u); g.y4 = [0.25, lx(v) - o[0], 1, 0]; o[1] = ry(v, u); o[2] = d * 0.07; o[3] = o[0]; o[4] = o[1]; }, { flip: d > 0 }); } });
  return g.done(false);
}
export const yardTip = (m: Mast) => m.top + 1.3;

