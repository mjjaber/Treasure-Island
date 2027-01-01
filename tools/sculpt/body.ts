import { egg, mix, sat, Sdf, smin, smooth, table } from './kit';
import { B } from '../../src/render/bones';

/**
 * The body inside the clothes, in the modelling pose: standing straight, arms hanging, feet side by side.
 * Centimetres; the numbers belong to `personJoints` in src/render/people/wardrobe.ts.
 */
export const J = { hips: [0, 90, 0], waist: [0, 103, 0.8], chest: [0, 122.3, 1.2], head: [0, 149.3, 1.2], sho: [19.5, 140.8, 1.2], elb: [19.5, 112.8, 1.2], wri: [19.5, 87.8, 1.2], knu: [19.5, 78.6, 1.2], thi: [9.2, 86, 0], kne: [9.2, 47.5, 0], ank: [9.2, 10.5, 1.5] } as const;

type Bind = [number, number, number];
/**
 * Weights from the joints, two bones per place. All of them expect x >= 0 (use `sided` for the rest).
 * The soft zones are long, because short ones pinch: about one and a half times the thickness of the limb.
 */
export const spine = (y: number): Bind => (y < 103 ? [B.hips, B.waist, smooth(93, 108, y)] : y < 112 ? [B.hips, B.waist, smooth(93, 108, y)] : y < 131 ? [B.waist, B.chest, smooth(112, 127, y)] : [B.chest, B.head, smooth(146, 155, y)]);
/** Shoulder, elbow and forearm down to the wrist. `near` how far up the body still pulls: 0 = sleeve only. */
export const armBind = (x: number, y: number): Bind => { if (y > 119) return [B.chest, B.uarmR, smooth(13.2, 20.5, x + (y > 134 ? (134 - y) * 0.16 : (134 - y) * 0.47))]; /* below the armpit everything goes with the arm, or a raised arm drags a web of cloth along */ if (y > 106) return [B.uarmR, B.farmR, smooth(119, 106.5, y)]; return y > 91 ? [B.farmR, B.twistR, smooth(106, 91, y)] : [B.twistR, B.handR, smooth(91.5, 85.2, y)]; };
/** Hip, knee and ankle. `inner` lets the crotch follow the hips longer than the outside. */
export const legBind = (x: number, y: number, z: number): Bind => { if (y > 62) { const t = smooth(97, 79, y - Math.max(0, 7 - x) * 1.1 - (z > 0 ? 2 : 0)); return [B.hips, B.thighR, mix(t, 0.5, sat(1 - x / 1.6) * 0.8)]; } if (y > 30) return [B.thighR, B.shinR, smooth(54.5, 40.5, y + (z < 0 ? 0.8 : -0.8))]; return [B.shinR, B.footR, smooth(15.5, 7.5, y)]; };
/** Ball of the foot and everything else below the ankle moves with the foot. */
const LEFT: Record<number, number> = { [B.uarmR]: B.uarmL, [B.farmR]: B.farmL, [B.handR]: B.handL, [B.twistR]: B.twistL, [B.thighR]: B.thighL, [B.shinR]: B.shinL, [B.footR]: B.footL, [B.tailR]: B.tailL, [B.fingR]: B.fingL };
export const sided = (f: (x: number, y: number, z: number) => Bind) => (x: number, y: number, z: number): Bind => { const b = f(Math.abs(x), y, z); return x < 0 ? [LEFT[b[0]] ?? b[0], LEFT[b[1]] ?? b[1], b[2]] : b; };

/** An upright tube around a limb: rows [y, half width x, half depth z, centre x, centre z]. Cheaper than `column` and right for thin things. */
export function limb(rows: number[][]): Sdf { const T = table(rows), y0 = rows[0][0], y1 = rows[rows.length - 1][0]; return (x, y, z) => { const a = T(y, 1), b = T(y, 2), px = (x - T(y, 3)) / a, pz = (z - T(y, 4)) / b, k0 = Math.sqrt(px * px + pz * pz), k1 = Math.sqrt((px * px) / (a * a) + (pz * pz) / (b * b)), d = k0 < 0.05 ? -Math.min(a, b) : (k0 * (k0 - 1)) / k1; return Math.max(d, (y - y1) * 0.95, (y0 - y) * 0.95); }; }
/** Inside of a wide shirt sleeve: what is well below it can be hidden. */
export const sleeveIn = (() => { const t = limb([[98, 5.0, 5.2, J.sho[0], J.sho[2]], [104, 5.25, 5.5, J.sho[0], J.sho[2]], [110, 6.1, 6.2, J.sho[0] + 0.15, J.sho[2]], [118, 5.9, 6.2, J.sho[0] + 0.1, J.sho[2]], [128, 6.0, 6.6, J.sho[0] - 0.2, J.sho[2]], [136, 6.1, 7.0, J.sho[0] - 0.7, J.sho[2]], [143, 5.3, 6.2, J.sho[0] - 1.6, J.sho[2] + 0.1], [146.5, 2.2, 3.5, J.sho[0] - 3, J.sho[2] + 0.3]]), cap = egg([J.sho[0] - 1.2, 139.2, J.sho[2] + 0.1], [6.9, 6.9, 6.9]); return (x: number, y: number, z: number) => smin(t(x, y, z), cap(x, y, z), 2.5); })();
