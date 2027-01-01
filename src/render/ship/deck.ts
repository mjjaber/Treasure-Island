import { Forge, V } from './forge';
import { lerp } from './form';
import { baluster, barrel, both, CREAM, coil, crate, DARK, flake, IRON, OAK, pane, PINE, rope, ROPE, shipLantern, TAR, Yard } from './kit';
import { smoothLine, taper } from './hull';

const gold = (g: Forge, k = 1) => g.paint('gold', k).mat('metal');
/** Where the cook's stove stands, in ship coordinates: right up in the bow, in front of where a person can walk. */
export const stoveAt = (s: { L: number; deckY: number }) => ({ x: 0, y: s.deckY, z: -s.L / 2 + 1.02, top: s.deckY + 0.66 });

/** Without textures the planks are real strips, each in its own tone. */
function planks(g: Forge, zs: number[], yy: number, x0: (z: number) => [number, number], x1: (z: number) => [number, number], w = 0.36) {
  const a = zs.map((z) => x0(z)), b = zs.map((z) => x1(z)), lo = Math.min(...a.map((q) => q[0])), hi = Math.max(...b.map((q) => q[0])); for (let k = Math.floor(lo / w); k * w < hi; k++) { const n = zs.length, l = (i: number) => Math.min(Math.max(k * w, a[i][0]), b[i][0]), r = (i: number) => Math.min(Math.max((k + 1) * w, a[i][0]), b[i][0]); let i0 = 0, i1 = n - 1; while (i0 < n - 1 && r(i0) - l(i0) < 1e-3 && r(i0 + 1) - l(i0 + 1) < 1e-3) i0++; while (i1 > 0 && r(i1) - l(i1) < 1e-3 && r(i1 - 1) - l(i1 - 1) < 1e-3) i1--; if (i1 <= i0) continue;
    const tone = [0.84, 1, 0.92, 1.05, 0.88, 0.97][((k % 6) + 6) % 6] * (Math.abs(k + 0.5) * w > hi - 0.5 ? 0.85 : 1); g.sheet(1, i1 - i0, (i, j, o) => { o[0] = i ? r(i0 + j) : l(i0 + j); o[1] = yy; o[2] = a[i0 + j][1]; o[3] = o[2]; o[4] = o[0]; o[5] = tone; }, { flip: true }); }
}
/** Planked floor between two curves; the edges are darker, where little light gets in. */
function floor(g: Forge, zs: number[], yy: number, x0: (z: number) => [number, number], x1: (z: number) => [number, number], cols: number[], dark: number[], up = true) {
  if (g.coarse) { planks(g, zs, yy, x0, x1); return; }
  g.sheet(cols.length - 1, zs.length - 1, (i, j, o) => { const z = zs[j], [a, az] = x0(z), [b, bz] = x1(z), x = lerp(a, b, cols[i]); o[0] = x; o[1] = yy; o[2] = lerp(az, bz, cols[i]); o[3] = o[2]; o[4] = (x / 0.24) * 0.5 + 20; o[5] = dark[i]; }, { flip: up });
}
export function decks(y: Yard) {
  const { F, s, g, rich } = y, H = F.H, h = s.hatch, pad = 0.04, L = (z: number, yy: number): [number, number] => { const p = F.inner(z, yy); return [-(p.x + pad), p.z]; }, R = (z: number, yy: number): [number, number] => { const p = F.inner(z, yy); return [p.x + pad, p.z]; };
  const C = [0, 0.03, 0.14, 0.5, 0.86, 0.97, 1], K = [0.5, 0.82, 1, 1.03, 1, 0.82, 0.5], dy = s.deckY; g.paint('deck', 0.9).mat('wood');
  const a = F.stations(rich ? 12 : 6, -H + 0.12, h.z0), c = F.stations(3, h.z1, s.zq + 0.05), b = F.stations(4, h.z0, h.z1);
  for (const z of [a, c]) floor(g, z, dy, (q) => L(q, dy), (q) => R(q, dy), C, K);
  floor(g, b, dy, (q) => L(q, dy), (q) => [-h.x, q], [0, 0.07, 0.3, 1], [0.5, 0.85, 1, 1]); floor(g, b, dy, (q) => [h.x, q], (q) => R(q, dy), [0, 0.7, 0.93, 1], [1, 1, 0.85, 0.5]);
  // quarterdeck, out to the curved stern boards
  { const zs = F.stations(rich ? 8 : 4, s.zq, H), n = rich ? 8 : 4; g.paint('deck', 0.92).mat('wood'); if (!rich) planks(g, [...zs, H + 0.25], s.qdY, (q) => [L(Math.min(q, H), s.qdY)[0], q], (q) => [R(Math.min(q, H), s.qdY)[0], q]); else g.sheet(n, zs.length, (i, j, o) => { const t = (i / n) * 2 - 1, z = zs[Math.min(j, zs.length - 1)], p = F.inner(z, s.qdY), last = j === zs.length, sx = t * (Math.abs(t) > 0.99 ? 1 : 0.97); o[0] = sx * (p.x + pad); o[1] = s.qdY; o[2] = last ? F.stern(t, s.qdY)[2] - 0.1 : p.z; o[3] = o[2]; o[4] = (o[0] / 0.24) * 0.5 + 20; o[5] = (Math.abs(t) > 0.99 ? 0.55 : 1) * (last ? 0.6 : 1); }, { flip: true }); }
  hatch(y); breakWall(y); stairs(y);
}
function hatch(y: Yard) {
  const { s, g, rich } = y, h = s.hatch, yy = s.deckY, l = h.z1 - h.z0, m = (h.z0 + h.z1) / 2; g.paint('trim', 0.95).mat('wood'); for (const a of [-1, 1]) g.box(a * (h.x + 0.07), yy + 0.03, m, 0.15, 0.24, l + 0.3, 0.03); g.box(0, yy + 0.03, h.z0 - 0.07, h.x * 2, 0.24, 0.15, 0.03); g.color(IRON).mat('metal'); if (rich) for (const a of [-1, 1]) for (const b of [h.z0 - 0.07, h.z1 + 0.06]) g.box(a * (h.x + 0.07), yy + 0.05, b, 0.19, 0.23, 0.06, 0.01);
  // ladder-stairs down, between two stringers
  const n = h.steps, run = 0.38, drop = s.deckY - s.holdY; for (let i = 0; i < n; i++) { const top = yy - ((i + 1) * drop) / n, z = h.z1 - (i + 0.5) * run; g.paint('deck', 0.92 - i * 0.05).mat('wood').box(0, top - 0.035, z, h.x * 2 - 0.16, 0.07, run + 0.05, 0.022); if (rich) g.paint('deck', 0.5 - i * 0.03).box(0, top - 0.2, z - run * 0.42, h.x * 2 - 0.18, 0.28, 0.03, 0); }
  for (const a of [-1, 1]) { const x = a * (h.x - 0.045), A: V = [x, yy - 0.18, h.z1 - 0.02], B: V = [x, s.holdY + 0.02, h.z1 - n * run - 0.05], t = 0.16; g.paint('hull', 0.9).mat('wood'); g.quad([x - 0.035 * a, A[1] - t, A[2]], [x - 0.035 * a, A[1] + t, A[2]], [x - 0.035 * a, B[1] + t, B[2]], [x - 0.035 * a, B[1], B[2]]); g.quad([x - 0.035 * a, A[1] + t, A[2]], [x - 0.035 * a, A[1] - t, A[2]], [x - 0.035 * a, B[1], B[2]], [x - 0.035 * a, B[1] + t, B[2]]); }
  // a grating let into the deck, with lamplight from below
  const k = s.masts[0].z, gz = y.F.big ? 1.9 : -0.55; void k; grating(y, 0, gz, 1.1, 0.62);
}
function grating(y: Yard, x: number, z: number, w: number, d: number) {
  const { s, g, rich } = y, yy = s.deckY; g.color(0x3a2412, 0).mat('plain'); g.quad([x - w / 2, yy + 0.012, z + d / 2], [x + w / 2, yy + 0.012, z + d / 2], [x + w / 2, yy + 0.012, z - d / 2], [x - w / 2, yy + 0.012, z - d / 2], 1); g.paint('hull', 1.02).mat('wood'); for (const a of [-1, 1]) { g.box(x + a * (w / 2 + 0.05), yy + 0.02, z, 0.11, 0.07, d + 0.2, 0.02); g.box(x, yy + 0.02, z + a * (d / 2 + 0.05), w, 0.07, 0.11, 0.02); }
  if (!rich) return; g.paint('deck', 0.82); const nx = Math.round(w / 0.155), nz = Math.round(d / 0.155); for (let i = 1; i < nx; i++) g.box(x - w / 2 + (i * w) / nx, yy + 0.022, z, 0.06, 0.05, d, 0); for (let i = 1; i < nz; i++) g.box(x, yy + 0.026, z - d / 2 + (i * d) / nz, w, 0.05, 0.06, 0);
}
/** The wall in front of the quarterdeck: panels, two little windows, a cupboard door, fire buckets. */
function breakWall(y: Yard) {
  const { F, s, g, rich } = y, z = s.zq, w = F.inner(z, (s.deckY + s.qdY) / 2).x + 0.1, h = s.qdY - s.deckY, n = Math.round((w * 2) / 0.3); g.paint('hull', 1.1).mat('wood'); g.sheet(rich ? 12 : 4, 2, (i, j, o) => { const x = (i / (rich ? 12 : 4) - 0.5) * 2 * w; o[0] = x; o[1] = s.deckY - 0.03 + (j * h) / 2; o[2] = z - 0.02; o[3] = o[1]; o[4] = (x / (w * 2)) * n * 0.5 + 10; o[5] = [0.55, 0.95, 0.85][j]; }, { flip: true });
  g.paint('trim').mat('wood').box(0, s.qdY - 0.03, z - 0.06, w * 2, 0.17, 0.2, 0.05); gold(g).box(0, s.qdY - 0.14, z - 0.05, w * 2, 0.045, 0.1, 0.015); g.paint('trim', 0.9).mat('wood').box(0, s.deckY + 0.06, z - 0.05, w * 2, 0.14, 0.1, 0.02); for (const x of [-1.28, -0.34, 0.34, 1.28, 2.52, -2.52]) if (Math.abs(x) < w - 0.1) g.paint('trim', 0.96).box(x, s.deckY + h / 2, z - 0.05, 0.13, h - 0.1, 0.1, 0.025);
  for (const a of [-1, 1]) { g.push(a * 0.81, s.deckY + 0.34, z - 0.03, Math.PI); pane(y, g, 0.52, h - 0.58, { bars: 1 }); g.pop(); }
  // cupboard
  g.paint('hull', 0.84).mat('wood').box(-0.15, s.deckY + h * 0.47, z - 0.05, 0.26, h - 0.34, 0.06, 0.02).box(0.15, s.deckY + h * 0.47, z - 0.05, 0.26, h - 0.34, 0.06, 0.02); gold(g); for (const a of [-1, 1]) g.ball(a * 0.05, s.deckY + h * 0.5, z - 0.1, 0.028, 0.028, 0.028, 6);
  if (!rich) return; for (const a of [-1, 1]) for (const x of F.big ? [2.9, 3.3] : [2.68]) { bucket(y, g, a * x, s.deckY + h - 0.34, z - 0.17, 0.8); g.color(IRON).mat('metal').tube([[a * x, s.deckY + h - 0.16, z - 0.02], [a * x, s.deckY + h - 0.15, z - 0.17]], 0.018, 5); }
}
/** A wooden pail with a rope handle; the handle's top is at y. */
export function bucket(y: Yard, g: Forge, x: number, yy: number, z: number, k = 1, hex = OAK) { const n = y.rich ? 10 : 6; g.push(x, yy - 0.42 * k, z, 0.4, 0, 0, k); g.color(hex).mat('wood').lathe([[0.1, 0], [0.145, 0.25], [0.125, 0.25], [0.1, 0.05], [0, 0.05]], n, { stave: true }); g.color(IRON).mat('metal').lathe([[0.108, 0.05], [0.125, 0.06], [0.13, 0.09], [0.115, 0.1]], n); if (y.rich) g.color(ROPE).mat('cloth').tube(smoothLine([[-0.135, 0.24, 0], [-0.09, 0.38, 0], [0.09, 0.38, 0], [0.135, 0.24, 0]], 3), 0.014, 4, { caps: false }); g.pop(); }
function stairs(y: Yard) {
  const { s, g, rich } = y, qs = Math.ceil((s.qdY - s.deckY) / 0.34), run = 0.34, rise = (s.qdY - s.deckY) / qs; for (const a of [-1, 1]) { const x = a * 1.9; for (let i = 0; i < qs - 1; i++) { const top = s.deckY + (i + 1) * rise, z = s.zq - run * (qs - 1 - i) + 0.17; g.paint('deck', 1).mat('wood').box(x, top - 0.03, z, 1.06, 0.07, run + 0.06, 0.022); g.paint('hull', 0.95).box(x, top - rise / 2 - 0.04, z - run / 2 + 0.05, 1.0, rise - 0.03, 0.04, 0); }
    for (const b of [-1, 1]) { const X = x + b * 0.54, z0 = s.zq - run * (qs - 1) - 0.04, pts: [number, number][] = [[0, 0], [0, rise + 0.07]]; for (let i = 1; i < qs - 1; i++) pts.push([run * i, rise * (i + 1) + 0.07]); pts.push([run * (qs - 1), rise * qs - 0.02], [run * (qs - 1), 0]); g.paint('trim', 0.94).push(X, s.deckY, z0, -Math.PI / 2).plate(pts, 0.07, 0.02).pop(); }
    // handrail on the inner side
    if (rich) { const X = a * (1.9 - 0.54), z0 = s.zq - run * (qs - 1) - 0.02; g.paint('trim', 1).mat('wood'); baluster(y, g, X, s.deckY, z0, 0.92, 0.075); gold(g).ball(X, s.deckY + 0.99, z0, 0.075, 0.08, 0.075, 8); baluster(y, g, X, s.qdY, s.zq + 0.1, 0.8, 0.07); gold(g).ball(X, s.qdY + 0.86, s.zq + 0.1, 0.07, 0.075, 0.07, 8); g.paint('trim', 1.12).mat('wood').tube(smoothLine([[X, s.deckY + 0.84, z0], [X, lerp(s.deckY + 0.84, s.qdY + 0.72, 0.45), lerp(z0, s.zq + 0.1, 0.5)], [X, s.qdY + 0.72, s.zq + 0.1]], 3), 0.04, 6); } }
}

/** Fife rail round a mast, pin rails at the sides, coils of rope, shot racks, rammers, catheads and other deck gear. */
export function gear(y: Yard) {
  const { F, s, g, rich } = y, d = s.deckY;
  const pin = (x: number, yy: number, z: number) => { g.color(0xb9824e).mat('wood').push(x, yy, z).lathe(rich ? [[0.014, -0.17], [0.018, 0], [0.032, 0.03], [0.03, 0.14], [0, 0.18]] : [[0.02, -0.15], [0.03, 0.1], [0, 0.16]], rich ? 5 : 3).pop(); };
  for (const m of s.masts) {
    for (const a of [-1, 1]) { const z = m.z + a * 0.44; for (const b of [-1, 1]) { g.paint('hull', 0.86).mat('wood').box(b * 0.5, d + 0.42, z, 0.12, 0.86, 0.12, 0.025); gold(g).ball(b * 0.5, d + 0.9, z, 0.06, 0.06, 0.06, rich ? 8 : 5); } g.paint('trim', 1).mat('wood').box(0, d + 0.74, z, 0.98, 0.09, 0.14, 0.025); for (let i = -1; i <= 1; i++) { pin(i * 0.3, d + 0.78, z); if (rich || i) coil(y, g, i * 0.3, d + 0.74, z + a * 0.085 - (a < 0 ? 0.06 : 0), 0.95, [ROPE, 0xa98a58, 0xcdb27c][i + 1]); } }
    if (rich) flake(y, g, -0.05, d, m.z - 0.86, 0.3, ROPE, 5);
  }
  both([g, y.r], (sd) => {
    for (const m of s.masts) { // pin rail on the bulwark under the shrouds
      const z0 = m.z - (F.big ? 0.5 : 0.95), z1 = m.z + (F.big ? 1.25 : 0.45), p = F.inner((z0 + z1) / 2, d + 0.7), q = F.inner(z1, d + 0.7), r = F.inner(z0, d + 0.7), yaw = Math.atan2(q.x - r.x, q.z - r.z); g.push(p.x - 0.07, d + 0.66, p.z, yaw); g.paint('trim', 0.98).mat('wood').box(0, 0, 0, 0.13, 0.06, z1 - z0, 0.02); for (let i = 0; i < 4; i++) { const z = lerp(-0.5, 0.5, (i + 0.5) / 4) * (z1 - z0); pin(-0.01, 0.04, z); if (rich || i % 2) { g.push(-0.05, 0.02, z, -Math.PI / 2); coil(y, g, 0, 0, 0, 0.92, [0xcdb27c, ROPE, 0xa98a58, ROPE][i]); g.pop(); } } g.pop();
    }
    for (const q of F.gaps) { if (q.gate) continue; // shot rack, rammer and sponge beside every gun
      const z = q.z1 + 0.55, p = F.inner(z, d + 0.2), e = F.inner(z + 0.3, d + 0.2), yaw = Math.atan2(e.x - p.x, e.z - p.z); g.push(p.x - 0.14, d, p.z, yaw); g.paint('hull', 0.8).mat('wood').box(0, 0.1, 0, 0.17, 0.07, 0.8, 0.02); g.color(0x34363f).mat('metal'); for (let i = 0; i < (rich ? 4 : 2); i++) g.ball(0, 0.215, rich ? -0.28 + i * 0.187 : -0.2 + i * 0.4, 0.088, 0.088, 0.088, rich ? 8 : 5); if (rich) { for (const [yy, c] of [[0.42, 0], [0.55, 1]] as [number, number][]) { g.color(0xb98a58).mat('wood').tube([[0.02, yy, -0.62], [0.02, yy, 0.5]], 0.018, 5); g.color(c ? 0xd8cdb4 : DARK).mat(c ? 'cloth' : 'wood').tube([[0.02, yy, 0.44], [0.02, yy, 0.62]], c ? 0.055 : 0.045, 7); } } g.pop();
      if (rich && sd > 0) { const w = F.inner(q.z0 - 0.3, d + 0.3); bucket(y, g, w.x - 0.16, d + 0.42, w.z, 1); } }
    // cathead: the beam the anchor hangs from
    const cz = -F.H * 0.72, a = F.inner(cz, F.rail(cz)), b = F.side(cz, F.rail(cz)), yy = F.rail(cz) + 0.17; g.paint('trim', 0.95).mat('wood').push((a.x + b.x) / 2 + 0.28, yy, b.z, -0.28, 0, 0.09).box(0, 0, 0, 1.5, 0.2, 0.22, 0.035).pop(); gold(g).push(b.x + 0.82, yy + 0.05, b.z - 0.2, -0.28).push(0.13, 0, 0, 0, 0, -Math.PI / 2).lathe([[0.1, 0], [0.11, 0.03], [0.06, 0.05], [0, 0.07]], rich ? 10 : 6).pop().pop();
    if (sd > 0) anchor(y, g, b.x + 0.62, yy - 0.25, b.z - 0.14);
    // boarding steps on the outside, and man-ropes at the gate
    const gz = s.gateZ; for (let yy = -0.9; yy < s.deckY - 0.1; yy += 0.36) { const p = F.side(gz, yy); g.paint('trim', 0.84).mat('wood').box(p.x + 0.05, yy, gz, 0.13, 0.07, 0.72, 0.02); }
    if (rich) for (const t of [-0.5, 0.5]) { const p = F.side(gz + t, s.deckY + 0.9), q = F.side(gz + t, 0.1); rope(y, [p.x + 0.02, s.deckY + 1.05, gz + t * 1.28], [q.x + 0.14, 0.15, gz + t * 1.05], 0.02, 0, ROPE); }
    // rail lanterns forward
    const lz = -F.H * 0.45 - (F.big ? 0 : 0.35), lp = F.side(lz, F.rail(lz)), ly = F.rail(lz); g.paint('trim', 0.96).mat('wood').tube(smoothLine([[lp.x - 0.08, ly, lp.z], [lp.x - 0.06, ly + 0.8, lp.z], [lp.x - 0.02, ly + 1.18, lp.z - 0.03], [lp.x + 0.16, ly + 1.27, lp.z - 0.06], [lp.x + 0.24, ly + 1.16, lp.z - 0.06]], rich ? 3 : 1), rich ? 0.045 : 0.05, rich ? 6 : 4); gold(g).push(lp.x - 0.08, ly + 0.06, lp.z).lathe([[0.09, 0], [0.09, 0.03], [0.06, 0.08]], rich ? 8 : 5).pop();
  });
  bowGear(y); quarterGear(y);
}
/** An anchor hanging from its ring at (x, y, z). */
function anchor(y: Yard, g: Forge, x: number, yy: number, z: number) {
  const n = y.rich ? 7 : 4; g.push(x, yy, z, 0.35, 0, 0.05); g.color(IRON).mat('metal'); g.push(0, -0.1, 0, 0, 0, Math.PI / 2).ring(0, 0, 0, 0.1, 0.022, y.rich ? 12 : 6, 4).pop(); g.cyl([0, -0.18, 0], [0, -1.55, 0], 0.055, 0.075, n); g.tube(smoothLine([[0, -1.18, -0.62], [0, -1.45, -0.42], [0, -1.62, 0], [0, -1.45, 0.42], [0, -1.18, 0.62]], y.rich ? 3 : 1), y.rich ? [0.03, 0.05, 0.065, 0.075, 0.08, 0.085, 0.09, 0.085, 0.08, 0.075, 0.065, 0.05, 0.03] : [0.04, 0.07, 0.09, 0.07, 0.04], n, { up: [1, 0, 0] }); for (const a of [-1, 1]) g.push(0, -1.22, a * 0.58, 0, a * 0.5).box(0, 0, 0, 0.22, 0.28, 0.035, 0.02, 0.4, 1).pop(); g.color(DARK).mat('wood').tube([[-0.62, -0.32, 0], [-0.3, -0.3, 0], [0.3, -0.3, 0], [0.62, -0.32, 0]], [0.055, 0.085, 0.085, 0.055], n); g.color(IRON).mat('metal'); if (y.rich) for (const a of [-0.28, 0.28]) g.tube([[a - 0.03, -0.3, 0], [a + 0.03, -0.3, 0]], 0.095, 8); g.pop();
}
function bowGear(y: Yard) {
  const { F, s, g, rich } = y, d = s.deckY, st = stoveAt(s), n = rich ? 12 : 7;
  // the stove: a round iron belly on a stone slab, door full of embers, a pot on top, and a bent pipe with a hat
  g.color(0x8d8378).mat('stone').box(st.x, d + 0.05, st.z, 0.82, 0.1, 0.66, 0.03); g.push(st.x, d + 0.1, st.z); g.color(0x3d3f49).mat('metal'); for (const a of [-1, 1]) for (const b of [-1, 1]) g.tube([[a * 0.2, 0.14, b * 0.17], [a * 0.25, 0.0, b * 0.22]], [0.035, 0.05], 5); g.lathe([[0.2, 0.1], [0.27, 0.16], [0.29, 0.3], [0.26, 0.44], [0.29, 0.48], [0.29, 0.53], [0, 0.55]], n);
  g.push(0, 0.3, 0.262); g.color(0x2c2e36).mat('metal').box(0, 0, 0, 0.26, 0.22, 0.06, 0.02); g.color(0xff7a22, 1).mat('plain').box(0, 0, 0.022, 0.19, 0.14, 0.03, 0); g.color(0x2c2e36).mat('metal'); if (rich) for (const a of [-0.05, 0, 0.05]) g.box(a, 0, 0.045, 0.014, 0.15, 0.014, 0); g.pop();
  g.color(0x6d4a3a).mat('metal').lathe([[0.12, 0.56], [0.19, 0.6], [0.205, 0.7], [0.18, 0.78], [0.2, 0.8], [0.185, 0.815], [0.165, 0.79], [0.17, 0.7], [0, 0.69]], n); g.color(0xc9642c).mat('plain').disc([0, 0.755, 0], [0, 1, 0], 0.17, n); if (rich) { g.color(0xf0c060).ball(0.06, 0.755, 0.04, 0.035, 0.02, 0.035, 6).ball(-0.07, 0.755, -0.03, 0.03, 0.02, 0.03, 6); g.color(0x8fae4a).ball(-0.02, 0.757, 0.09, 0.025, 0.014, 0.025, 5); g.color(0xb98a58).mat('wood').tube([[0.05, 0.75, -0.05], [0.24, 1.02, -0.02]], 0.014, 5); g.color(IRON).mat('metal'); for (const a of [-1, 1]) g.push(a * 0.205, 0.72, 0, 0, 0, Math.PI / 2).ring(0, 0, 0, 0.045, 0.012, 8, 4).pop(); }
  const px = 0.24; g.color(0x3d3f49).mat('metal').tube(smoothLine([[px * 0.8, 0.5, -0.16], [px + 0.06, 0.95, -0.17], [px + 0.14, 1.35, -0.17], [px + 0.14, 1.8, -0.17]], rich ? 3 : 1), 0.06, rich ? 8 : 5); g.push(px + 0.14, 1.8, -0.17).lathe([[0.06, 0], [0.075, 0.03], [0.12, 0.08], [0.03, 0.17], [0, 0.18]], rich ? 9 : 5).pop(); g.pop();
  // firewood and a little barrel of fresh water beside it
  if (rich) { const wz = st.z + 0.2; for (let i = 0; i < 5; i++) g.color([0x8d6440, 0x7c5636, 0x9a7048][i % 3]).mat('bark').cyl([-0.52 - (i % 3) * 0.1, d + 0.06 + Math.floor(i / 3) * 0.1, wz - 0.2], [-0.5 - (i % 3) * 0.1, d + 0.06 + Math.floor(i / 3) * 0.1, wz + 0.16], 0.05, 0.05, 7); } if (F.big) barrel(y, g, 0.78, d, st.z + 0.42, 0.22, 0.5);
  // anchor cable: from the capstan to the hawse hole
  const hz = -F.H + 1.1, hp = F.inner(hz, F.sheer(hz) - 0.2), c = s.capstan; g.color(0xb79a68).mat('cloth').tube(smoothLine([[-0.3, d + 0.3, c.z], [-0.5, d + 0.07, c.z - 0.7], [-(hp.x + 0.5), d + 0.06, (c.z + hp.z) / 2 - 0.3], [-hp.x - 0.05, d + 0.28, hp.z]], rich ? 4 : 2), 0.055, rich ? 6 : 4);
  // bitts: the frame that holds the heel of the bowsprit, right behind the stove so that the cook has room
  const B = bowsprit(y);
  for (const a of [-1, 1]) { g.paint('hull', 0.82).mat('wood').box(a * 0.27, (d + B.heel[1] + 0.24) / 2, B.heel[2] + 0.02, 0.14, B.heel[1] + 0.24 - d, 0.15, 0.03); gold(g).push(a * 0.27, B.heel[1] + 0.24, B.heel[2] + 0.02).lathe([[0.1, 0], [0.1, 0.03], [0.05, 0.07], [0, 0.1]], rich ? 8 : 5).pop(); } g.paint('trim', 0.94).mat('wood').box(0, B.heel[1] - 0.27, B.heel[2] + 0.02, 0.66, 0.14, 0.18, 0.03).box(0, B.heel[1], B.heel[2] + 0.11, 0.52, 0.42, 0.08, 0.03);
}
export const at = (a: V, b: V, t: number): V => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
/** The spar that points ahead of the ship. */
export const bowsprit = (y: Yard): { heel: V; tip: V } => { const { F, s } = y, l = F.big ? 5.4 : 4; return { heel: [0, s.deckY + 1.66, -F.H + 0.72], tip: [0, s.deckY + 2.05 + l * 0.42, -F.H - l] }; };
/** Draw that spar, with its iron bands and the rope that lashes it down. */
export function spar(y: Yard) {
  const { g, rich } = y, B = bowsprit(y);
  g.color(0xb98b58).mat('wood').tube([B.heel, B.tip], [0.2, 0.1], rich ? 10 : 6, { gu: 0.35 }); g.color(TAR).mat('cloth'); if (rich) for (const t of [0.17, 0.2, 0.23]) { const p = at(B.heel, B.tip, t); g.aim(p, [0, B.tip[1] - B.heel[1], B.tip[2] - B.heel[2]]).push(0, 0, 0, 0, Math.PI / 2).ring(0, 0, 0, 0.19, 0.03, 12, 5).pop().pop(); } g.color(IRON).mat('metal'); for (const t of [0.55, 0.97]) { const p = at(B.heel, B.tip, t); g.aim(p, [0, B.tip[1] - B.heel[1], B.tip[2] - B.heel[2]]).cyl([0, 0, 0.05], [0, 0, -0.05], lerp(0.2, 0.1, t) + 0.02, lerp(0.2, 0.1, t) + 0.015, rich ? 10 : 6, false).pop(); } gold(g).ball(...B.tip, 0.12, 0.12, 0.12, rich ? 10 : 6);
}

function quarterGear(y: Yard) {
  const { F, s, g, rich } = y, q = s.qdY, wz = s.wheel.z, n = rich ? 12 : 7;
  // wheel stand: a carved pedestal with the rope drum on top
  g.paint('hull', 0.92).mat('wood').box(0, q + 0.06, wz, 0.56, 0.12, 0.34, 0.03).box(0, q + 0.5, wz, 0.34, 0.86, 0.22, 0.035, 0.8); g.paint('trim').box(0, q + 0.5, wz + 0.1, 0.2, 0.5, 0.05, 0.02, 0.85).box(0, q + 0.95, wz, 0.38, 0.1, 0.28, 0.03); gold(g); if (rich) { g.push(0, q + 0.5, wz + 0.125); curl(y, -1); curl(y, 1); g.pop(); } g.color(OAK).mat('wood').cyl([0, q + 1.08, wz - 0.13], [0, q + 1.08, wz + 0.09], 0.12, 0.12, n); g.color(ROPE).mat('cloth'); if (rich) for (let i = 0; i < 4; i++) g.push(0, q + 1.08, wz - 0.09 + i * 0.045, 0, Math.PI / 2).ring(0, 0, 0, 0.125, 0.022, 12, 4).pop(); gold(g).push(0, q + 1.08, wz - 0.13, 0, -Math.PI / 2).lathe([[0.13, 0], [0.13, 0.02], [0.06, 0.05], [0, 0.06]], n).pop();
  // binnacle: the compass stands just ahead of the wheel, lit by its own little lamp
  const bz = wz - 0.36; g.paint('hull', 1.02).mat('wood').push(0, q, bz).lathe([[0.25, 0], [0.25, 0.06], [0.2, 0.09], [0.17, 0.16], [0.19, 0.6], [0.24, 0.72], [0.25, 0.78]], rich ? 8 : 6).pop(); gold(g).push(0, q, bz).lathe([[0.24, 0.78], [0.255, 0.79], [0.255, 0.85], [0.21, 0.87], [0.2, 0.84]], n).pop(); g.color(0x231c1c).mat('plain').disc([0, q + 0.835, bz], [0, 1, 0], 0.205, n); if (rich) for (const a of [-1, 1]) { gold(g).push(a * 0.29, q + 0.7, bz).lathe([[0.03, 0], [0.065, 0.02], [0.065, 0.05], [0.055, 0.06]], 8).pop(); g.paint('glow', 1, 0.8).mat('plain').push(a * 0.29, q + 0.76, bz).lathe([[0.045, 0], [0.05, 0.06], [0.03, 0.11]], 8).pop(); gold(g).push(a * 0.29, q + 0.87, bz).lathe([[0.06, 0], [0.03, 0.05], [0, 0.07]], 8).pop(); }
  // stern bench with cushions, just out of the way behind the helmsman
  const e = F.stern(0, q + 0.3)[2] - 0.2, N = rich ? 8 : 4, W = F.inner(F.H, q).x - 0.25; g.paint('hull', 1).mat('wood'); const seat = (t: number, dz: number, yy: number): V => { const p = F.stern(t * 0.9, q + 0.2); return [t * W, yy, p[2] - 0.17 - dz]; }; void e;
  g.sheet(N, 3, (i, j, o) => { const t = (i / N) * 2 - 1, p = seat(t, [0.56, 0.58, 0.58, 0][j], q + [0, 0.38, 0.43, 0.43][j]); o[0] = p[0]; o[1] = p[1]; o[2] = p[2]; o[3] = p[0]; o[4] = j * 0.5 + 0.03; o[5] = [0.6, 1, 1.05, 0.8][j]; }, { flip: true });
  const C = [[0.05, 0.43], [0.02, 0.49], [0.06, 0.53], [0.3, 0.54], [0.5, 0.53], [0.54, 0.49], [0.52, 0.43]]; for (let k = 0; k < 3; k++) { const a = -0.93 + k * 0.63, b = a + 0.6; g.color([0xc9563c, 0xe3b457, 0xc9563c][k]).mat('cloth'); if (y.ghost) g.color(0x4c5a54); g.sheet(6, rich ? 6 : 3, (i, j, o) => { const u = j / (rich ? 6 : 3), c = C[rich ? i : i], t = lerp(a, b, u), p = seat(t, 0.55 - c[0], q + c[1] - (u === 0 || u === 1 ? 0.03 : 0)); o[0] = p[0]; o[1] = p[1] + 0.012 * Math.sin(u * Math.PI); o[2] = p[2]; o[3] = p[0]; o[4] = c[0]; }); }
  if (rich) { const p = seat(0.72, 0.3, q); g.push(p[0], q + 0.55, p[2] + 0.13, 0.3, -0.35); g.color(y.ghost ? 0x42524e : 0x2f8f8c).mat('cloth').sheet(8, 6, (i, j, o) => { const a = (i / 8) * 6.283, b = (j / 6 - 0.5) * Math.PI, c = Math.pow(Math.abs(Math.cos(a)), 0.55) * Math.sign(Math.cos(a)), d = Math.pow(Math.abs(Math.sin(a)), 0.55) * Math.sign(Math.sin(a)), r = Math.cos(b); o[0] = c * 0.21 * Math.pow(r, 0.5); o[1] = d * 0.2 * Math.pow(r, 0.5) + 0.14; o[2] = Math.sin(b) * 0.085; o[3] = o[0]; o[4] = o[1]; }, { loop: true }); g.pop(); }
  // stores in the stern corners
  if (!y.ghost) both([g], (sd) => { const p = F.inner(F.H - 0.55, q); if (sd > 0) { barrel(y, g, p.x - 0.33, q, F.H - 0.02, 0.24, 0.6); if (rich) { g.color(0xe98b3c).mat('leaf'); for (const [a, b, c] of [[0, 0, 0.09], [0.11, 0.05, 0.085], [-0.08, 0.09, 0.08], [0.02, -0.1, 0.08]]) g.ball(p.x - 0.33 + a, q + 0.6 + c * 0.4, F.H - 0.02 + b, c, c * 0.95, c, 8); } } else { crate(y, g, p.x - 0.36, q, F.H - 0.05, 0.42, 0.25); if (rich) plant(y, p.x - 0.36, q + 0.42, F.H - 0.05); } });
  function curl(yy: Yard, dir: number) { const P: V[] = [], r: number[] = []; for (let i = 0; i <= 12; i++) { const t = i / 12, a = 1.57 - t * 8, R = 0.075 * (1 - t * 0.75); P.push([dir * (0.0 + Math.cos(a) * R + 0.055 * (1 - t)), 0.1 - t * 0.02 + Math.sin(a) * R, 0.012]); r.push(0.014); } void yy; g.tube(P, r, 4, { up: [0, 0, 1] }); g.tube(P.map((p): V => [p[0], 0.05 - p[1], p[2]]), r, 4, { up: [0, 0, 1] }); }
  void CREAM; void PINE; void taper;
}
/** A lemon bush in a tub: somebody lives here. */
function plant(y: Yard, x: number, yy: number, z: number) { const { g } = y; g.push(x, yy, z); g.color(0xb9603c).mat('plaster').lathe([[0.1, 0], [0.15, 0.2], [0.165, 0.2], [0.165, 0.24], [0.13, 0.24], [0.12, 0.19], [0, 0.19]], 10); g.color(0x6a4a34).mat('bark').tube([[0, 0.18, 0], [0.02, 0.38, 0], [0, 0.55, 0.01]], [0.022, 0.018, 0.014], 5); for (let i = 0; i < 26; i++) { const a = i * 2.4, t = i / 26, R = 0.2 * Math.sqrt(1 - Math.pow(t * 2 - 1, 2)) + 0.03, h = 0.42 + t * 0.38, c = Math.cos(a), s = Math.sin(a), l = 0.13; g.color([0x4f8f3c, 0x66a845, 0x3f7a38][i % 3]).mat('leaf'); const A: V = [c * R * 0.3, h, s * R * 0.3], B: V = [c * (R + l * 0.5) - s * 0.05, h + 0.05, s * (R + l * 0.5) + c * 0.05], C: V = [c * (R + l), h + 0.01, s * (R + l)], D: V = [c * (R + l * 0.5) + s * 0.05, h + 0.05, s * (R + l * 0.5) - c * 0.05]; g.quad(A, B, C, D); g.quad(D, C, B, A, 0.8); } g.color(0xf6d34a).mat('leaf'); for (let i = 0; i < 5; i++) { const a = i * 2.1; g.ball(Math.cos(a) * 0.2, 0.5 + i * 0.05, Math.sin(a) * 0.2, 0.034, 0.042, 0.034, 6); } g.pop(); }
