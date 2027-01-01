import type { V } from './forge';
import { CREAM, curl, Yard } from './kit';
import { smoothLine, taper } from './hull';

/** Figureheads, carved to look forward (-z) from the end of the knee at the origin. */
export function figurehead(y: Yard) { [scroll, lanternfish, heron, ram][y.prow % 4](y); }

/** A great fern-like scroll with acanthus leaves. */
function scroll(y: Yard) {
  const { g, rich } = y; g.push(0, -0.1, 0.15, Math.PI / 2); const n = rich ? 26 : 10, pts: V[] = [], r: number[] = []; for (let i = 0; i <= n; i++) { const t = i / n, a = -2.0 + t * 9.6, R = 0.62 * (1 - t * 0.86); pts.push([0.18 + Math.cos(a) * R * 0.98 + t * 0.1, 0.62 + Math.sin(a) * R, 0]); r.push(0.2 * (1 - t * 0.62)); }
  g.paint('trim', 1.1).mat('wood').tube(pts, r, rich ? 9 : 5, { up: [0, 0, 1], oval: 1.05 }); g.paint('gold').mat('metal'); if (rich) { for (const d of [-1, 1]) g.tube(pts.map((p, i): V => [p[0], p[1], d * r[i] * 1.0]), r.map((q) => q * 0.3), 5, { up: [0, 0, 1] }); } g.ball(pts[n][0], pts[n][1], 0, 0.11, 0.11, 0.2, rich ? 10 : 6);
  for (const d of [-1, 1]) for (let i = 0; i < (rich ? 3 : 1); i++) { const a = -2.4 - i * 0.16; g.tube(smoothLine([[-0.1 - i * 0.1, 0.15 - i * 0.16, d * 0.12], [0.1 - i * 0.12, -0.02 - i * 0.14, d * (0.26 - i * 0.03)], [0.4 - i * 0.14, -0.04 - i * 0.16, d * (0.24 - i * 0.03)], [0.55 - i * 0.16, 0.12 - i * 0.14, d * (0.14 - i * 0.02)]], 2), taper(0.1, 0.025, 7), rich ? 6 : 4, { up: [0, 0, 1], oval: 0.5 }); void a; }
  g.pop();
}

/** Deep-sea fish with a glowing lure, jaws open. */
function lanternfish(y: Yard) {
  const { g, rich } = y, n = rich ? 16 : 8, m = rich ? 12 : 6; g.push(0, 0.42, -0.1, 0, 0.12);
  // body: fat in front, thinning into the knee behind
  const R = (t: number) => 0.62 * Math.pow(Math.sin(Math.min(1, t * 1.12 + 0.12) * Math.PI * 0.94), 0.75) * (1 - 0.35 * t); g.paint('trim', 1.12).mat('leaf');
  g.sheet(n, m, (i, j, o) => { const t = j / m, a = (i / n) * 6.2832, up = Math.sin(a), q = R(t); o[0] = Math.cos(a) * q * 0.86; o[1] = up * q * (up > 0 ? 1.02 : 0.72) + 0.08 + (up < 0 ? 0.12 * (1 - t) : 0); o[2] = -0.72 + t * 1.75; o[3] = t * 2; o[4] = i / n * 3; o[5] = 0.8 + 0.3 * (up * 0.5 + 0.5); }, { loop: true });
  // lower jaw and mouth
  g.color(0x5b2430).mat('plain').ball(0, -0.04, -0.66, 0.42, 0.2, 0.26, rich ? 12 : 7); g.paint('trim', 0.9).mat('leaf'); g.sheet(rich ? 10 : 6, 4, (i, j, o) => { const a = Math.PI * (i / (rich ? 10 : 6)), b = (j / 4) * 1.45, q = Math.cos(b); o[0] = Math.cos(a) * 0.56 * (0.55 + 0.45 * q); o[1] = -0.2 - Math.sin(b) * 0.3; o[2] = -0.42 - Math.sin(a) * 0.62 * q; o[3] = i * 0.1; o[4] = j * 0.1; }, { flip: true });
  g.color(0xfbf3dd).mat('plain'); const T = rich ? 9 : 5; for (let i = 0; i < T; i++) { const a = Math.PI * ((i + 0.5) / T), x = Math.cos(a) * 0.5, z = -0.44 - Math.sin(a) * 0.5; g.tube([[x, -0.22, z], [x * 0.92, -0.02 - (i % 2) * 0.05, z + 0.03]], [0.055, 0.008], 5); if (i % 2) g.tube([[x * 0.9, 0.24, z + 0.06], [x * 0.88, 0.02, z]], [0.05, 0.008], 5); }
  for (const d of [-1, 1]) { g.color(CREAM).ball(d * 0.4, 0.42, -0.46, 0.17, 0.18, 0.17, rich ? 12 : 7); g.paint('gold').mat('metal').push(d * 0.4, 0.42, -0.46, d * -0.75, 0, 0).push(0, 0, 0, 0, Math.PI / 2).ring(0, -0.03, 0, 0.17, 0.035, rich ? 12 : 7, 5).pop().pop(); g.color(0x14161c, 0).mat('metal').ball(d * 0.49, 0.43, -0.57, 0.085, 0.1, 0.075, 8); g.mat('plain');
    // side fin, a fan of ribs
    g.paint('gold').mat('leaf'); g.sheet(rich ? 5 : 3, 2, (i, j, o) => { const a = -0.9 + (i / (rich ? 5 : 3)) * 1.5, q = j * 0.34; o[0] = d * (0.48 + Math.cos(a) * q * 0.5); o[1] = 0 + Math.sin(a) * q * 0.9; o[2] = 0.05 + q * 1.05 + (i % 2) * 0.05 * j; o[3] = i * 0.2; o[4] = j * 0.4; }, { flip: d < 0 }); g.sheet(rich ? 5 : 3, 2, (i, j, o) => { const a = -0.9 + (i / (rich ? 5 : 3)) * 1.5, q = j * 0.34; o[0] = d * (0.47 + Math.cos(a) * q * 0.5); o[1] = Math.sin(a) * q * 0.9; o[2] = 0.05 + q * 1.05 + (i % 2) * 0.05 * j; o[3] = i * 0.2; o[4] = j * 0.4; }, { flip: d > 0 }); }
  // crest along the back
  g.paint('gold', 1).mat('leaf'); for (let i = 0; i < (rich ? 6 : 3); i++) { const t = i / 6; g.tube([[0, 0.5 - t * 0.12, -0.15 + t * 0.95], [0, 0.82 - t * 0.28, 0.1 + t * 0.95]], [0.075, 0.015], 5, { oval: 0.45 }); }
  // the lure
  g.paint('trim', 0.8).mat('wood').tube(smoothLine([[0, 0.55, -0.35], [0, 1.0, -0.55], [0, 1.16, -1.0], [0, 0.98, -1.32]], rich ? 4 : 2), 0.045, rich ? 6 : 4, { up: [1, 0, 0] }); g.paint('glow', 1.1, 1).mat('plain').ball(0, 0.82, -1.36, 0.15, 0.18, 0.15, rich ? 12 : 7); g.paint('gold').mat('metal').push(0, 0.98, -1.35).lathe([[0.1, 0], [0.05, 0.05], [0, 0.07]], 7).pop(); g.pop();
}

/** A heron with folded wings, neck drawn back ready to strike. */
function heron(y: Yard) {
  const { g, rich } = y, W = 0xf6efdc, S = rich ? 4 : 2; g.push(0, 0, 0.05); g.color(W).mat('leaf'); const line = smoothLine([[0, -0.35, 0.75], [0, 0.08, 0.3], [0, 0.55, -0.12], [0, 1.02, -0.02], [0, 1.4, -0.12], [0, 1.58, -0.42]], S); g.tube(line, line.map((_, i) => { const t = i / (line.length - 1); return t < 0.45 ? 0.3 - t * 0.28 : t < 0.8 ? 0.17 - (t - 0.45) * 0.14 : 0.125 + (t - 0.8) * 0.18; }), rich ? 10 : 6, { up: [1, 0, 0] }); g.ball(0, 1.6, -0.48, 0.15, 0.14, 0.2, rich ? 10 : 6);
  g.paint('gold').mat('metal').tube([[0, 1.6, -0.6], [0, 1.53, -0.95], [0, 1.42, -1.42]], [0.085, 0.05, 0.008], rich ? 7 : 5, { oval: 0.7 }); g.color(0x24304a).mat('leaf'); for (const d of [-1, 1]) { g.tube(smoothLine([[d * 0.1, 1.68, -0.55], [d * 0.11, 1.72, -0.28], [d * 0.05, 1.72, 0.12], [d * 0.03, 1.58, 0.5]], 2), taper(0.05, 0.01, 7), 5); g.color(0xf2b431).mat('plain').ball(d * 0.13, 1.63, -0.56, 0.035, 0.035, 0.035, 6); g.color(0x14161c).ball(d * 0.155, 1.63, -0.575, 0.018, 0.02, 0.02, 5); g.color(0x24304a).mat('leaf');
    // folded wing: three layers of long feathers swept back along the bow
    for (let l = 0; l < (rich ? 3 : 1); l++) for (let i = 0; i < (rich ? 5 : 4); i++) { const t = i / 4; g.color([0x8fa6bb, 0xb9c8d2, 0xe9eef0][rich ? l : 1]); g.tube(smoothLine([[d * (0.24 - l * 0.02), 0.52 - t * 0.5 + l * 0.05, 0.0 + t * 0.14], [d * (0.36 - t * 0.03), 0.4 - t * 0.52 + l * 0.05, 0.42 - l * 0.08 + t * 0.1], [d * (0.4 - t * 0.06), 0.26 - t * 0.52 + l * 0.06, 0.95 - l * 0.24 + t * 0.08]], 2), [0.06, 0.1, 0.1, 0.07, 0.015], rich ? 5 : 4, { oval: 0.45, up: [0, 1, 0] }); } g.color(0x24304a); }
  g.paint('trim').mat('wood'); g.tube(smoothLine([[0, -0.6, 0.9], [0, -0.34, 0.3], [0, 0.0, -0.1]], 2), taper(0.24, 0.16, 5), rich ? 8 : 5); g.paint('gold').mat('metal').push(0, 0.02, 0.02, 0, -0.7).ring(0, 0, 0, 0.27, 0.05, rich ? 14 : 8, 5).pop(); g.pop();
}

/** Ram's head with ridged horns; the raiders' one is a horned skull with burning eyes. */
function ram(y: Yard) {
  const { g, rich, ghost } = y, B = ghost ? 0xd6d3bd : 0xe9dcc0; g.push(0, 0.25, 0.1, 0, -0.05); g.color(B).mat(ghost ? 'plain' : 'leaf'); const sk = smoothLine([[0, 0.5, 0.15], [0, 0.55, -0.2], [0, 0.34, -0.6], [0, 0.08, -0.92], [0, -0.02, -1.02]], rich ? 3 : 1); g.tube(sk, sk.map((_, i) => { const t = i / (sk.length - 1); return [0.33, 0.37, 0.3, 0.22, 0.13][Math.round(t * 4)] * (1 - 0.02) + 0; }).map((v, i, a) => (i && i < a.length - 1 ? (a[i - 1] + v + a[i + 1]) / 3 : v)), rich ? 12 : 7, { up: [1, 0, 0], oval: 0.92 });
  // neck wool or bare vertebrae
  if (ghost) { for (let i = 0; i < 4; i++) g.ball(0, 0.25 - i * 0.2, 0.35 + i * 0.16, 0.22 - i * 0.02, 0.11, 0.16, 8); } else { g.paint('trim', 1.05).mat('wood').tube([[0, 0.45, 0.1], [0, 0.0, 0.55], [0, -0.45, 1.0]], [0.36, 0.4, 0.24], rich ? 10 : 6); g.color(B).mat('leaf'); if (rich) for (let i = 0; i < 16; i++) { const a = (i * 2.4) % 6.283, t = i / 16; g.ball(Math.cos(a) * 0.3, 0.52 - t * 0.5 + Math.sin(a) * 0.3, 0.12 + t * 0.34, 0.14, 0.14, 0.13, 7); } }
  g.color(0x3a2a2a).mat('plain'); for (const d of [-1, 1]) { g.ball(d * 0.09, 0.03, -1.07, 0.035, 0.03, 0.05, 5);
    if (ghost) { g.color(0x15181a).ball(d * 0.24, 0.47, -0.46, 0.12, 0.12, 0.11, 8); g.paint('glow', 1.1, 1).ball(d * 0.27, 0.47, -0.52, 0.065, 0.065, 0.06, 7); } else { g.color(0x1b1a1e).mat('metal').ball(d * 0.27, 0.44, -0.44, 0.065, 0.075, 0.07, 7); g.paint('gold').ball(d * 0.245, 0.52, -0.43, 0.1, 0.035, 0.1, 7); g.color(B).mat('leaf').tube([[d * 0.3, 0.42, -0.16], [d * 0.58, 0.36, -0.1], [d * 0.72, 0.26, -0.14]], [0.07, 0.1, 0.02], 6, { oval: 0.5 }); }
    // horn: a spiral with raised rings
    const n = rich ? 34 : 9, pts: V[] = [], r: number[] = []; for (let i = 0; i <= n; i++) { const t = i / n, a = 1.9 + t * 7.0, R = 0.46 * (1 - t * 0.52); pts.push([d * (0.24 + t * 0.5), 0.5 + Math.sin(a) * R - 0.08, 0.06 - Math.cos(a) * R * 1.0]); r.push(0.155 * (1 - t * 0.86) * (rich && i % 2 ? 0.84 : 1)); } g.color(ghost ? 0x8d8a74 : 0xc69a4c).mat('bark').tube(pts, r, rich ? 8 : 5); g.color(0x3a2a2a).mat('plain'); }
  if (!ghost) { g.paint('gold').mat('metal').push(0, 0.28, 0.32, 0, 0.75).ring(0, 0, 0, 0.42, 0.055, rich ? 16 : 8, 5).pop(); } void curl; g.pop();
}
