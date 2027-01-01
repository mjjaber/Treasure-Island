import { Bind, mixHex, Sculpt, tone, V3 } from './sculpt';

/** Bones of one hand. `tip` and the `index` pair are only used by the first-person hand, which can bend every finger. */
export interface HandBones { hand: number; fing: number; tip?: number; index?: number; indexTip?: number; thumb?: number; thumbTip?: number; }
/**
 * A chunky, friendly hand. Wrist at (x, y, z), fingers pointing down, palm towards the body, thumb in front.
 * s: -1 left, 1 right; k: size. Fingers are modelled half closed.
 */
export function hand(g: Sculpt, s: number, x: number, y: number, z: number, k: number, skin: number, b: HandBones, fine: boolean) {
  const P = (px: number, py: number, pz: number): V3 => [x - s * px * k, y - py * k, z - pz * k]; // px: towards the palm side, py: down, pz: forward
  const H: Bind = [b.hand, b.hand, 0]; g.mat('plain', 1, 'skin').color(skin);
  // palm: a soft slab that widens to the knuckles, with the heel of the thumb
  const ring = (py: number, hx: number, hz: number, cx = 0, cz = 0) => ({ y: y - py * k, x: hx * k, z: hz * k, cx: x - s * cx * k, cz: z - cz * k, e: 2.5 });
  // painted shade: the folds between fingers and the hollow of the palm are darker and redder
  const fold = mixHex(tone(skin, 0.6), 0x8a3424, 0.3), warm = mixHex(skin, 0xe06a50, 0.16), inside = (ang: number) => Math.max(0, -s * Math.sin(ang));
  // (in first person the top of the palm hides inside the forearm, so a bent wrist shows no corner)
  g.bone(b.hand).loft([...(b.tip === undefined ? [ring(-0.022, 0.029, 0.033)] : [ring(-0.008, 0.021, 0.026)]), ring(b.tip === undefined ? 0 : 0.006, 0.028, 0.035), ...(fine ? [ring(0.022, 0.026, 0.044, 0.002, 0.004)] : []), ring(0.05, 0.026, 0.052, 0.002, 0.004), ring(0.076, 0.024, 0.053, 0.001, 0), ring(0.094, 0.018, 0.048, 0.004, 0), ring(0.103, 0, 0, 0.004, 0)], fine ? 14 : 7, fine ? { paint: (p, ang, i) => mixHex(i > 4 ? mixHex(skin, fold, 0.35) : skin, fold, 0.5 * inside(ang)) } : {});
  if (fine) g.color(mixHex(skin, fold, 0.2)).ball(...P(0.014, 0.036, 0.034), 0.022 * k, 0.034 * k, 0.022 * k, 9).color(skin);
  const F: [number, number, number][] = [[0.039, 0.078, 0.0158], [0.013, 0.088, 0.0165], [-0.0135, 0.082, 0.0158], [-0.0385, 0.064, 0.0142]]; // place along the knuckles, length, radius
  const seg = fine ? 9 : 4, around = g.seg(seg, 3);
  F.forEach(([pz, L, r], i) => {
    // three joints curling towards the palm
    const pts: V3[] = [], rad: number[] = [], bind: Bind[] = [], f = i === 0 && b.index !== undefined ? b.index : b.fing, t = i === 0 && b.indexTip !== undefined ? b.indexTip : b.tip; let a = 0.18, u = 0, v = 0.084; const N = fine ? [0, 0.16, 0.36, 0.46, 0.56, 0.78, 0.92, 1] : [0, 0.5, 1];
    for (let n = 0; n < N.length; n++) { const q = N[n]; if (n) { const d = (q - N[n - 1]) * L; a = 0.18 + q * 1.15; u += Math.sin(a) * d; v += Math.cos(a) * d; } pts.push(P(u, v, pz * (1 - q * 0.08))); rad.push(r * k * (1.04 - q * 0.26 + (fine && (n === 2 || n === 4) ? 0.04 : 0))); const wt = t === undefined ? 0 : Math.max(0, Math.min(1, (q - 0.38) / 0.16)); bind.push(q === 0 ? [b.hand, f, 0.5] : t === undefined ? [f, f, 0] : [f, t, wt]); }
    g.tube(pts, rad, seg, { up: [0, 0, 1], bind: (n) => bind[n], col: fine ? (n, j) => { const c = Math.cos((j / around) * Math.PI * 2), side = c * c * (1 - N[n] * 0.55); return mixHex(n === 2 || n === 4 || n > 6 ? warm : skin, fold, Math.min(1, side * 0.75 + (n < 2 ? 0.25 : 0))); } : undefined });
    if (fine) { const e = pts[pts.length - 1], m = pts[pts.length - 2], back: V3 = [e[0] + s * r * k * 0.55, e[1] + 0.001, e[2]]; g.color(tone(skin, 1.12)).bone(t ?? f); const q: V3 = [(m[0] + back[0]) / 2 + s * r * k * 0.36, (m[1] + back[1]) / 2, e[2]]; g.ball(q[0], q[1] - 0.004 * k, q[2], 0.005 * k, 0.0105 * k, 0.0095 * k, 6); g.color(skin); }
  });
  // thumb, lying forward and a little across the palm
  const th = b.thumb ?? b.hand, tt = b.thumbTip ?? th; const near: Bind = [b.hand, th, 0.75];
  if (!fine) { g.tube([P(0.008, 0.014, 0.034), P(0.014, 0.036, 0.058), P(0.022, 0.06, 0.068), P(0.031, 0.083, 0.066)], [0.0185 * k, 0.0185 * k, 0.017 * k, 0.0135 * k], seg, { up: [1, 0, 0], bind: (n) => (n === 0 ? H : n < 2 ? near : n === 2 ? [th, tt, 0.5] : [tt, tt, 0]) }); return; }
  // it grows out of the heel of the hand and thickens again at the last joint
  const T: V3[] = [P(0.006, 0.016, 0.014), P(0.009, 0.026, 0.034), P(0.014, 0.039, 0.053), P(0.0215, 0.059, 0.067), P(0.0255, 0.07, 0.068), P(0.031, 0.084, 0.066), P(0.033, 0.09, 0.065)];
  g.tube(T, [0.012, 0.0185, 0.0192, 0.0168, 0.0172, 0.0145, 0.0105].map((r) => r * k), seg, { up: [1, 0, 0], bind: (n) => (n === 0 ? H : n === 1 ? [b.hand, th, 0.35] : n === 2 ? near : n === 3 ? [th, tt, 0.35] : n === 4 ? [th, tt, 0.75] : [tt, tt, 0]), col: (n, j) => mixHex(n > 3 ? warm : skin, fold, n < 2 ? 0.25 : 0.35 * Math.max(0, -Math.cos((j / around) * Math.PI * 2))) });
  { const e = P(0.0335 - 0.0135, 0.083, 0.069); g.color(tone(skin, 1.12)).bone(tt).ball(e[0], e[1], e[2], 0.0045 * k, 0.0115 * k, 0.0098 * k, 7).color(skin); }
}
