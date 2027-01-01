import { Forge, V } from './forge';
import { DARK, IRON, ROPE, TAR, Yard } from './kit';
import { smoothLine, taper } from './hull';

/**
 * Figureheads, carved to look forward (-z) from the end of the knee at the origin. They are as old as the ship: split,
 * bare where the spray hits them, strapped up with iron, and every one wears something the crew has hung on it.
 */
export function figurehead(y: Yard) { [scroll, lanternfish, heron, ram][y.prow % 4](y); }

const iron = (g: Forge) => g.color(IRON).mat('metal'), gold = (g: Forge, k = 1) => g.paint('gold', k).mat('metal');
/** Iron strap round a limb of radius r at p, its axis along d. */
const strap = (g: Forge, p: V, d: V, r: number, w = 0.09, n = 9) => iron(g).aim(p, d).push(0, 0, 0, 0, Math.PI / 2).lathe([[r, -w / 2], [r + 0.022, -w * 0.4], [r + 0.022, w * 0.4], [r, w / 2]], n).pop().pop();
/** Rope wound k times round a limb. */
const bound = (g: Forge, p: V, d: V, r: number, k = 3, c = ROPE) => { const q: [number, number][] = []; for (let i = 0; i <= k; i++) { q.push([r, i * 0.056]); if (i < k) q.push([r + 0.03, i * 0.056 + 0.028]); } g.color(c).mat('cloth').aim(p, d).push(0, 0, 0, 0, Math.PI / 2).lathe(q, 9).pop().pop(); };
/** A few links of chain hanging from p. */
function chain(y: Yard, p: V, links: number, dx = 0) { const { g } = y; if (!y.rich) return; iron(g); for (let i = 0; i < links; i++) g.push(p[0] + dx * i, p[1] - i * 0.085, p[2], i % 2 ? 0 : Math.PI / 2, 0, 0, [0.72, 1, 1]).push(0, 0, 0, 0, Math.PI / 2).ring(0, 0, 0, 0.042, 0.013, 6, 3).pop().pop(); }

/** A great curling arm with suckers, half scroll, half something that once held on to the ship. */
function scroll(y: Yard) {
  const { g, rich } = y; g.push(0, -0.1, 0.15, Math.PI / 2); const n = rich ? 28 : 12, pts: V[] = [], r: number[] = []; for (let i = 0; i <= n; i++) { const t = i / n, a = -2.1 + t * 10.9, R = 0.1 + 0.6 * Math.pow(1 - t, 1.15); pts.push([0.24 + Math.cos(a) * R + t * 0.05, 0.66 + Math.sin(a) * R, 0.07 * Math.sin(a * 0.6)]); r.push((0.21 * Math.pow(1 - t, 0.9) + 0.022) * (rich && i % 2 ? 0.94 : 1.03)); }
  g.paint('trim', 1.08).mat('wood').tube(pts, r, rich ? 9 : 5, { up: [0, 0, 1], oval: 0.92 });
  // suckers, two rows along the inside of the curl, smaller and smaller
  for (const d of [-1, 1]) for (let i = 2; i < n - 5; i += rich ? 2 : 4) { const p = pts[i], q = r[i], c = [0.27 - p[0], 0.66 - p[1]], l = Math.hypot(c[0], c[1]), k = q * 0.62; g.coat(0xd2bd92, i % 3 ? 1 : 0.8).mat('wood').aim([p[0] + (c[0] / l) * k, p[1] + (c[1] / l) * k, p[2] + d * k * 1.05], [-c[0], -c[1], -d * l]).push(0, 0, 0, 0, Math.PI / 2).lathe(rich ? [[q * 0.4, 0], [q * 0.34, 0.045], [q * 0.16, 0.02]] : [[q * 0.4, 0], [0, 0.04]], rich ? 7 : 4).pop().pop(); }
  for (const d of [-1, 1]) for (let i = 0; i < (rich ? 3 : 1); i++) { g.paint(i % 2 ? 'hull' : 'gold', 0.95).mat(i % 2 ? 'wood' : 'metal').tube(smoothLine([[-0.1 - i * 0.1, 0.15 - i * 0.16, d * 0.12], [0.1 - i * 0.12, -0.02 - i * 0.14, d * (0.26 - i * 0.03)], [0.4 - i * 0.14, -0.04 - i * 0.16, d * (0.24 - i * 0.03)], [0.55 - i * 0.16, 0.12 - i * 0.14, d * (0.14 - i * 0.02)]], 2), taper(0.1, 0.025, 7), rich ? 6 : 4, { up: [0, 0, 1], oval: 0.5 }); }
  if (rich) { // it split once: strapped up with iron and tarred rope; an old bell for luck hangs from its brow
    for (const i of [3, 10]) strap(g, pts[i], [pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1], 0], r[i] * 1.03, 0.1); bound(g, pts[7], [pts[8][0] - pts[7][0], pts[8][1] - pts[7][1], 0], r[7] * 1.02, 4, TAR);
    const b: V = [pts[6][0] + r[6] + 0.02, pts[6][1] - 0.02, 0]; iron(g).ring(b[0], b[1], 0, 0.05, 0.016, 7, 4); chain(y, [b[0] + 0.03, b[1] - 0.07, 0], 3); gold(g).push(b[0] + 0.03, b[1] - 0.38, 0).lathe([[0.15, -0.19], [0.135, -0.16], [0.105, -0.07], [0.085, 0.02], [0, 0.06]], 9).ball(0, -0.19, 0, 0.035, 0.05, 0.035, 5).pop(); }
  g.pop();
}

/** Deep-sea fish with a glowing lure, jaws open. It lost an eye, and the crew thought it should have a patch. */
function lanternfish(y: Yard) {
  const { g, rich } = y, n = rich ? 16 : 8, m = rich ? 12 : 6; g.push(0, 0.42, -0.1, 0, 0.12);
  // body: staves, fat in front, thinning into the knee behind
  const R = (t: number) => 0.62 * Math.pow(Math.sin(Math.min(1, t * 1.12 + 0.12) * Math.PI * 0.94), 0.75) * (1 - 0.35 * t); g.paint('trim', 1.08).mat('wood');
  g.sheet(n, m, (i, j, o) => { const t = j / m, a = (i / n) * 6.2832, up = Math.sin(a), q = R(t); o[0] = Math.cos(a) * q * 0.86; o[1] = up * q * (up > 0 ? 1.02 : 0.72) + 0.08 + (up < 0 ? 0.12 * (1 - t) : 0); o[2] = -0.72 + t * 1.75; o[3] = t * 2; o[4] = (i / n) * 4; o[5] = 0.8 + 0.3 * (up * 0.5 + 0.5); }, { loop: true });
  // lower jaw, shod with iron, and mouth
  g.color(0x4a2024).mat('plain').ball(0, -0.04, -0.66, 0.42, 0.2, 0.26, rich ? 12 : 7); const J = rich ? 10 : 6, jaw = (k: number, b0: number, b1: number) => g.sheet(J, 2, (i, j, o) => { const a = Math.PI * (i / J), b = b0 + (j / 2) * (b1 - b0), q = Math.cos(b); o[0] = Math.cos(a) * 0.56 * k * (0.55 + 0.45 * q); o[1] = -0.2 - Math.sin(b) * 0.3 * k; o[2] = -0.42 - Math.sin(a) * 0.62 * k * q; o[3] = i * 0.12; o[4] = j * 0.12; o[6] = (i / J) * 2 - 1; o[7] = j - 1; }, { flip: true, rim: [0.9, 0.12] }); g.paint('trim', 0.9).mat('wood'); jaw(1, 0.4, 1.45); iron(g); jaw(1.035, -0.05, 0.55);
  const T = rich ? 9 : 5; for (let i = 0; i < T; i++) { const a = Math.PI * ((i + 0.5) / T), x = Math.cos(a) * 0.5, z = -0.44 - Math.sin(a) * 0.5, metal = i === 2 || i === 6; if (i === 4) continue; if (metal) iron(g); else g.coat(0xe6d9b4); if (!metal) g.mat('wood'); g.tube([[x, -0.24, z], [x * 0.92, (metal ? 0.06 : -0.02) - (i % 2) * 0.05, z + 0.03]], [0.058, 0.008], 5); g.coat(0xe6d9b4).mat('wood'); if (i % 2) g.tube([[x * 0.9, 0.24, z + 0.06], [x * 0.88, 0.02, z]], [0.05, 0.008], 5); }
  for (const d of [-1, 1]) {
    if (d > 0) { g.coat(0xf1e2c2).mat('wood').ball(d * 0.4, 0.42, -0.46, 0.17, 0.18, 0.17, rich ? 12 : 7); gold(g).push(d * 0.4, 0.42, -0.46, d * -0.75, 0, 0).push(0, 0, 0, 0, Math.PI / 2).ring(0, -0.03, 0, 0.17, 0.035, rich ? 12 : 7, 5).pop().pop(); g.color(0x14161c, 0).mat('metal').ball(d * 0.49, 0.43, -0.57, 0.085, 0.1, 0.075, 8); }
    else { g.push(d * 0.47, 0.43, -0.53, d * 0.72, -0.28); iron(g).box(0, 0, -0.02, 0.34, 0.33, 0.07, 0.02); g.pop(); g.color(TAR).mat('cloth').tube(smoothLine([[-0.62, 0.32, -0.3], [-0.46, 0.62, -0.42], [0, 0.72, -0.42], [0.46, 0.6, -0.2], [0.56, 0.34, 0.05]], rich ? 2 : 1), 0.028, 4); }
    // side fin, a fan of ribs
    gold(g, 0.9); const S = rich ? 5 : 3; for (const side of [0, 1]) g.sheet(S, 2, (i, j, o) => { const a = -0.9 + (i / S) * 1.5, q = j * (d > 0 && i === 1 ? 0.22 : 0.34); o[0] = d * (0.48 - side * 0.01 + Math.cos(a) * q * 0.5); o[1] = Math.sin(a) * q * 0.9; o[2] = 0.05 + q * 1.05 + (i % 2) * 0.05 * j; o[3] = i * 0.2; o[4] = j * 0.4; }, { flip: side ? d > 0 : d < 0 }); }
  // crest along the back, one spine snapped off
  for (let i = 0; i < (rich ? 6 : 3); i++) { const t = i / 6, k = i === 3 ? 0.35 : 1; gold(g).tube([[0, 0.5 - t * 0.12, -0.15 + t * 0.95], [0, 0.5 - t * 0.12 + (0.32 - t * 0.16) * k, -0.15 + t * 0.95 + 0.25 * k]], [0.075, k < 1 ? 0.05 : 0.015], 5, { oval: 0.45 }); }
  if (rich) { strap(g, [0, 0.08, 0.52], [0, 0, 1], 0.475, 0.12, 14); // a big hook still in its lip, and the line it broke
    iron(g).tube(smoothLine([[0.3, -0.05, -0.86], [0.34, -0.26, -0.92], [0.34, -0.42, -1.0], [0.33, -0.44, -1.14], [0.31, -0.3, -1.2]], 2), taper(0.024, 0.008, 9), 5); g.color(ROPE).mat('cloth').tube([[0.3, -0.03, -0.85], [0.36, -0.2, -0.78], [0.35, -0.62, -0.74], [0.37, -0.8, -0.72]], [0.016, 0.016, 0.016, 0.03], 4); }
  // the lure
  g.paint('trim', 0.8).mat('wood').tube(smoothLine([[0, 0.55, -0.35], [0.03, 1.0, -0.55], [0.02, 1.16, -1.0], [0, 0.98, -1.32]], rich ? 4 : 2), 0.045, rich ? 6 : 4, { up: [1, 0, 0] }); g.paint('glow', 1.1, 1).mat('plain').ball(0, 0.82, -1.36, 0.15, 0.18, 0.15, rich ? 12 : 7); iron(g).push(0, 0.98, -1.35).lathe([[0.1, 0], [0.05, 0.05], [0, 0.07]], 7).pop(); if (rich) { for (const a of [0, 1.57]) g.push(0, 0.82, -1.36, a).push(0, 0, 0, 0, Math.PI / 2, 0, [1, 1, 1.2]).ring(0, 0, 0, 0.165, 0.013, 10, 3).pop().pop(); } g.pop();
}

/** A heron with folded wings, neck drawn back ready to strike. Its beak is shod with iron. */
function heron(y: Yard) {
  const { g, rich } = y, W = 0xe6dcc2, S = rich ? 4 : 2; g.push(0, 0, 0.05); g.coat(W).mat('wood'); const line = smoothLine([[0, -0.35, 0.75], [0, 0.08, 0.3], [0, 0.55, -0.12], [0, 1.02, -0.02], [0, 1.4, -0.12], [0, 1.58, -0.42]], S), rad = line.map((_, i) => { const t = i / (line.length - 1); return t < 0.45 ? 0.3 - t * 0.28 : t < 0.8 ? 0.17 - (t - 0.45) * 0.14 : 0.125 + (t - 0.8) * 0.18; }); g.tube(line, rad, rich ? 10 : 6, { up: [1, 0, 0] }); g.ball(0, 1.6, -0.48, 0.15, 0.14, 0.2, rich ? 10 : 6);
  gold(g).tube([[0, 1.6, -0.6], [0, 1.54, -0.88]], [0.085, 0.056], rich ? 7 : 5, { oval: 0.7 }); iron(g).tube([[0, 1.545, -0.86], [0, 1.52, -1.0], [0, 1.4, -1.5]], [0.066, 0.056, 0.006], rich ? 7 : 5, { oval: 0.7 });
  for (const d of [-1, 1]) { g.coat(0x2c3a52).mat('wood').tube(smoothLine([[d * 0.1, 1.68, -0.55], [d * 0.11, 1.72, -0.28], [d * 0.05, 1.72 + (d > 0 ? 0.05 : 0), 0.12], [d * 0.03, 1.58, d > 0 ? 0.5 : 0.24]], 2), taper(0.05, 0.01, 7), 5); g.color(0xf2b431).mat('plain').ball(d * 0.13, 1.63, -0.56, 0.035, 0.035, 0.035, 6); g.color(0x14161c).ball(d * 0.155, 1.63, -0.575, 0.018, 0.02, 0.02, 5);
    // folded wing: three layers of long feathers swept back along the bow; one replaced by a barrel stave
    for (let l = 0; l < (rich ? 3 : 1); l++) for (let i = 0; i < (rich ? 5 : 4); i++) { const t = i / 4; if (l === 0 && i === 2 && d > 0) g.color(0x8d7350).mat('wood'); else g.coat([0x7f96a8, 0xa9b6bd, 0xdcdcd2][rich ? l : 1]).mat('wood'); g.tube(smoothLine([[d * (0.24 - l * 0.02), 0.52 - t * 0.5 + l * 0.05, 0.0 + t * 0.14], [d * (0.36 - t * 0.03), 0.4 - t * 0.52 + l * 0.05, 0.42 - l * 0.08 + t * 0.1], [d * (0.4 - t * 0.06), 0.26 - t * 0.52 + l * 0.06, 0.95 - l * 0.24 + t * 0.08]], 2), [0.06, 0.1, 0.1, 0.07, 0.015], rich ? 5 : 4, { oval: 0.45, up: [0, 1, 0] }); } }
  g.paint('trim').mat('wood'); g.tube(smoothLine([[0, -0.6, 0.9], [0, -0.34, 0.3], [0, 0.0, -0.1]], 2), taper(0.24, 0.16, 5), rich ? 8 : 5); gold(g).push(0, 0.02, 0.02, 0, -0.7).ring(0, 0, 0, 0.27, 0.05, rich ? 14 : 8, 5).pop();
  if (rich) { // a neckerchief of sailcloth, a mended neck, and a key nobody knows the lock of
    const at = Math.round(line.length * 0.62), p = line[at]; bound(g, line[at + 2], [0, 1, -0.2], rad[at + 2] + 0.004, 4); g.color(0xa8432f).mat('cloth').push(p[0], p[1] - 0.12, p[2], 0, 0.2).lathe([[rad[at] + 0.02, -0.07], [rad[at] + 0.07, 0], [rad[at] + 0.015, 0.07]], 10).pop(); g.tube([[0.03, p[1] - 0.12, p[2] - 0.2], [0.06, p[1] - 0.32, p[2] - 0.27], [0.09, p[1] - 0.5, p[2] - 0.24]], [0.05, 0.075, 0.01], 5, { oval: 0.4 }); const k: V = [-0.03, p[1] - 0.22, p[2] - 0.26]; chain(y, k, 3); iron(g).push(k[0], k[1] - 0.3, k[2]).push(0, 0, 0, 0, Math.PI / 2).ring(0, 0, 0, 0.06, 0.016, 8, 4).pop().box(0, -0.17, 0, 0.03, 0.22, 0.03, 0).box(0.045, -0.25, 0, 0.07, 0.05, 0.025, 0).pop(); }
  g.pop();
}

/** Ram's head with great ridged horns, one of them broken and capped with iron; the raiders' one is a horned skull with burning eyes. */
function ram(y: Yard) {
  const { g, rich, ghost } = y, B = ghost ? 0xc9c6ae : 0xb79d74; g.push(0, 0.3, 0.05, 0, -0.1); g.coat(B).mat('wood');
  // skull: broad brow, bridge of the nose, blunt muzzle
  const sk = smoothLine([[0, 0.4, 0.2], [0, 0.56, -0.08], [0, 0.42, -0.42], [0, 0.16, -0.7], [0, 0.0, -0.9]], rich ? 3 : 1), rr = [0.3, 0.36, 0.27, 0.19, 0.17]; g.tube(sk, sk.map((_, i) => { const t = (i / (sk.length - 1)) * 4, k = Math.min(3, Math.floor(t)); return rr[k] + (rr[k + 1] - rr[k]) * (t - k); }), rich ? 12 : 7, { up: [1, 0, 0], oval: 0.95 });
  g.coat(B, 0.72).ball(0, -0.08, -0.93, 0.155, 0.125, 0.11, rich ? 10 : 6); if (rich) { g.coat(B, 0.86).tube([[0, 0.1, -0.42], [0, -0.1, -0.68], [0, -0.17, -0.9]], [0.16, 0.12, 0.09], 8, { oval: 0.8 }); g.color(0x2a1d1c).mat('plain').box(0, -0.125, -0.985, 0.2, 0.022, 0.09, 0); }
  // neck wool or bare vertebrae
  if (ghost) { for (let i = 0; i < 4; i++) g.ball(0, 0.25 - i * 0.2, 0.35 + i * 0.16, 0.22 - i * 0.02, 0.11, 0.16, 8); } else { g.paint('trim', 1.05).mat('wood').tube([[0, 0.4, 0.12], [0, -0.05, 0.55], [0, -0.5, 1.0]], [0.34, 0.38, 0.24], rich ? 10 : 6); g.coat(B, 0.85).mat('wood'); if (rich) for (let i = 0; i < 15; i++) { const a = (i * 2.4) % 6.283, t = i / 15; g.ball(Math.cos(a) * 0.29, 0.46 - t * 0.5 + Math.sin(a) * 0.29, 0.14 + t * 0.34, 0.14, 0.14, 0.13, 6); } }
  for (const d of [-1, 1]) { g.color(0x1c1312).mat('plain').ball(d * 0.085, 0.0, -1.02, 0.035, 0.03, 0.045, 5);
    if (ghost) { g.color(0x15181a).ball(d * 0.25, 0.48, -0.34, 0.12, 0.12, 0.11, 8); g.paint('glow', 1.1, 1).ball(d * 0.28, 0.48, -0.4, 0.065, 0.065, 0.06, 7); }
    else { // amber eye with a slit, under a heavy carved lid
      g.color(0x1c1312).ball(d * 0.215, 0.42, -0.37, 0.115, 0.105, 0.115, 8); g.color(0xe2a22c).ball(d * 0.262, 0.42, -0.4, 0.075, 0.07, 0.08, 8); g.color(0x0c0a0a).push(d * 0.322, 0.42, -0.425, d * -1.05).box(0, 0, 0, 0.075, 0.022, 0.03, 0).pop(); g.coat(B, 0.66).mat('wood').push(d * 0.25, 0.525, -0.39, d * -0.45, 0.3, d * -0.5).ball(0, 0, 0, 0.15, 0.05, 0.11, 7).pop(); g.coat(B, 0.9).tube([[d * 0.3, 0.3, -0.1], [d * 0.56, 0.16, -0.12], [d * 0.72, 0.0, -0.2]], [0.07, 0.11, 0.02], 6, { oval: 0.45 }); }
    // horn: a spiral with raised rings that stands well out from the head. The starboard one broke off in somebody's side
    const full = rich ? 34 : 10, n = d > 0 ? Math.round(full * 0.66) : full, pts: V[] = [], r: number[] = []; for (let i = 0; i <= n; i++) { const t = i / full, a = 1.9 + t * 6.9, R = 0.5 * (1 - t * 0.5); pts.push([d * (0.2 + t * 0.62), 0.55 + Math.sin(a) * R - 0.06, 0.12 - Math.cos(a) * R]); r.push(0.175 * (1 - t * 0.86) * (rich && i % 2 ? 0.82 : 1)); } g.color(ghost ? 0x77745f : 0xb98a4c).mat('wood').tube(pts, r, rich ? 8 : 5); if (d > 0) { const e = pts[n], q = pts[n - 2], v: V = [e[0] - q[0], e[1] - q[1], e[2] - q[2]], l = Math.hypot(...v), u: V = [v[0] / l, v[1] / l, v[2] / l]; iron(g).tube([[e[0] - u[0] * 0.1, e[1] - u[1] * 0.1, e[2] - u[2] * 0.1], [e[0] + u[0] * 0.02, e[1] + u[1] * 0.02, e[2] + u[2] * 0.02], [e[0] + u[0] * 0.3, e[1] + u[1] * 0.3, e[2] + u[2] * 0.3]], [r[n] * 1.25, r[n] * 1.15, 0.008], rich ? 7 : 4); } }
  // iron over the brow for the next time, a ring through the nose, a chain of other ships' iron
  g.push(0, 0.6, -0.34, 0, -0.68); iron(g).box(0, 0.06, 0, 0.3, 0.08, 0.5, 0.025, 0.85, 1); g.pop();
  if (rich) { (ghost ? iron(g) : gold(g)).push(0, -0.16, -1.04, 0, Math.PI / 2 - 0.35).ring(0, 0, 0, 0.1, 0.022, 12, 4).pop(); chain(y, [0, -0.3, -1.02], 3); if (!ghost) { iron(g); for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; g.push(Math.cos(a) * 0.44, 0.16 + Math.sin(a) * 0.34, 0.38 + Math.sin(a) * -0.24, a, i % 2 ? 1.57 : 0.3, a).ring(0, 0, 0, 0.065, 0.02, 6, 3).pop(); } } }
  else if (!ghost) gold(g).push(0, 0.2, 0.34, 0, 0.75).ring(0, 0, 0, 0.42, 0.055, 8, 5).pop();
  g.color(DARK); g.pop();
}
