import { drift, keys, Pose, Solver } from './motion';
import type { Side } from './rig';
import { Mood, plant } from './moves';
import { lerp, sat, smooth, TAU } from '../core/math';

/** How Drifters move: wood that was never meant to walk. They hang from their shoulders, drag a leg, twitch and lurch. */
type Move = (p: Pose, m: Mood, k: Solver) => void;
const S2: Side[] = [-1, 1], fr = (x: number) => x - Math.floor(x), out: number[] = [];
/** Mostly still, with sudden short jerks. */
const twitch = (t: number, s: number) => { const a = Math.sin(t * 1.7 + s * 5) * Math.sin(t * 2.9 + s * 9) * Math.sin(t * 0.83 + s * 3); return Math.sign(a) * smooth(0.42, 0.62, Math.abs(a)); };

export const shamble: Move = (p, m, k) => {
  const b = p.b, w = smooth(0.15, 0.8, m.v), fast = smooth(1.8, 3.6, m.v), t = m.T, sd = m.seed * 7, tw = twitch(t, sd), sway = drift(t * 1.3, sd), rate = 0.62 + 0.24 * m.v, A = Math.min(0.42, (m.v * 0.6) / rate / 2), c = Math.cos(m.ph * TAU), n = Math.sin(m.ph * TAU);
  // hanging, swaying, head lolling
  b.y = -0.07; b.bx = -0.34 - 0.03 * sway; b.hx = -0.05; b.x = sway * 0.03 * (1 - w); b.bz = 0.09 * sway + 0.08; b.by = 0.1 * drift(t * 0.9, sd + 2) + tw * 0.08; b.hz = -0.04;
  // the left leg steps, the right one is dragged after it
  for (const s of S2) { const f = fr(m.ph + (s > 0 ? 0.56 : 0)), drag = s > 0, duty = drag ? 0.66 : 0.58; let z: number, h = 0, pit = 0; if (f < duty) { const u = f / duty; z = lerp(-A, A, u); pit = drag ? -0.28 * sat(u * 2 - 0.6) : u > 0.7 ? -(u - 0.7) * 1.6 : u < 0.15 ? (0.15 - u) * 2 : 0; } else { const u = (f - duty) / (1 - duty), e = u * u * (3 - 2 * u); z = lerp(A, -A, e); h = Math.sin(u * Math.PI) * (drag ? 0.025 : lerp(0.11, 0.17, fast)); pit = drag ? lerp(-0.5, 0, e) - 0.3 * Math.sin(u * Math.PI) : lerp(-0.45, 0.3, e); } plant(p, s, s * (drag ? 0.15 : 0.11), lerp(s * 0.03, z, w), drag ? 0.55 : 0.1, pit * w, h * w); p.leg(s).k = drag ? 0.45 : 0.15; }
  // lurch onto the good leg
  const lurch = Math.pow(sat(-n * 0.5 + 0.5), 2.2); b.y += w * (-0.05 * (1 - lurch) + 0.03 * c * (1 - fast)); b.x += w * (-0.06 * n); b.hz += w * -0.13 * n; b.bz += w * 0.24 * n; b.hy += w * -0.24 * c; b.by += w * 0.42 * Math.cos(m.ph * TAU - 0.5); b.bx += w * (-0.1 * fast - 0.16 * (1 - lurch)); b.hx -= w * 0.1 * fast;
  for (const s of S2) { const l = Math.cos(m.ph * TAU - 1.1) * s * w; if (s < 0) { k.swing(p, s, 0.35 + 0.5 * w + l * 0.3 + 0.35 * fast, 0.2 + 0.06 * sway, 0.45 + 0.35 * w + 0.12 * tw, 0.25); p.L.wx = -0.35 - 0.3 * w; p.L.g = -0.5 + 0.4 * Math.sin(t * 2.3 + sd); } else { k.swing(p, s, 0.18 + l * 0.28, 0.3, 0.3 + 0.25 * fast, 0.1); if (m.held) Object.assign(p.R, { a: 0.8, dx: 0.12, dy: -0.55 + l * 0.15, dz: -0.8, ux: 0.1, uy: 1, uz: -0.4, g: 1 }); } }
  b.nx = -(b.bx + b.hx) * 0.72 + 0.1 * Math.sin(t * 0.7 + sd) * (1 - w) + m.look * 0.5; b.ny = -(b.by + b.hy) * 0.8 + 0.28 * drift(t * 0.8, sd + 5) * (1 - w) + tw * 0.4; b.nz = 0.2 + 0.14 * sway - b.bz * 0.5 + tw * -0.25; b.jaw = 0.14 + 0.1 * sway + Math.max(0, tw) * 0.3 * (0.5 + 0.5 * Math.sin(t * 38)); b.br = 0;
};
/** The warning: weapon high, whole frame creaking backwards, mouth wide open. `big` for the captain. */
export const wind = (big: boolean): Move => (p, m, k) => {
  const b = p.b, e = smooth(0, big ? 0.34 : 0.22, m.t), q = sat(m.t / (big ? 0.75 : 0.5)), sh = Math.sin(m.T * 47) * 0.02 * q; plant(p, -1, -0.15, -0.22 * e, 0.1, 0.15 * e); plant(p, 1, 0.17, 0.2 * e, 0.6, -0.1); p.FR.k = 0.45; b.y = -0.07 - 0.05 * e; b.z = 0.1 * e; b.hx = 0.1 * e; b.bx = lerp(-0.34, 0.24 + (big ? 0.06 : 0), e) + sh; b.by = -0.55 * e; b.hy = -0.16 * e; b.bz = -0.12 * e + sh;
  Object.assign(p.R, { x: lerp(0.3, 0.27, e), y: lerp(-0.1, 0.5, e) + sh, z: lerp(-0.2, 0.05, e), qx: 1, qy: 0.1, qz: 0.1, a: 1, dx: lerp(0.1, 0.2, e), dy: lerp(-0.5, 0.75, e), dz: lerp(-0.8, 0.65, e), g: 1 });
  Object.assign(p.L, { x: -0.18, y: lerp(-0.25, 0.12, e), z: lerp(-0.2, -0.47, e) + sh, qx: -0.8, qy: -0.5, qz: 0.1, a: 0, wx: 0.7 * e, g: -1 }); b.nx = -(b.hx + b.bx) * 0.8 - 0.05; b.ny = -(b.hy + b.by) * 0.95; b.nz = 0.15 * (1 - e); b.jaw = e * (1.1 + 0.25 * Math.sin(m.T * 40) * q);
};
const SLAM = [[0, 0.26, 0.48, 0.04, 0.2, 0.75, 0.65, -0.5, 0.24, 0, 0.1], [0.07, 0.2, 0.44, -0.28, 0.1, 0.9, -0.4, -0.2, 0.0, 0.12, 0.08], [0.14, 0.04, 0.02, -0.52, -0.1, -0.25, -1, 0.3, -0.5, 0.3, 0.17], [0.22, -0.08, -0.26, -0.42, -0.3, -0.8, -0.6, 0.5, -0.72, 0.34, 0.24], [0.42, -0.1, -0.28, -0.38, -0.35, -0.75, -0.55, 0.5, -0.74, 0.32, 0.25], [0.85, 0.2, -0.24, -0.2, 0.12, -0.55, -0.8, 0.05, -0.36, 0, 0.08]];
export const SLAM_LEN = 0.85;
/** The blow: falls more than it strikes, then hangs there a moment. */
export const slam: Move = (p, m, k) => { const b = p.b, q = [...keys(SLAM, m.t, out)]; plant(p, -1, -0.14, -0.1 - q[8] * 0.9, 0.1, 0); plant(p, 1, 0.17, 0.22, 0.6, -0.45 * sat(q[8] * 3)); p.FR.k = 0.4; b.y = -0.02 - q[9]; b.z = -q[8] * 0.6; b.by = q[6]; b.bx = q[7]; b.hx = -q[8] * 0.5; Object.assign(p.R, { x: q[0], y: q[1], z: q[2], qx: 1, qy: -0.2, qz: 0.4, a: 1, dx: q[3], dy: q[4], dz: q[5], g: 1 }); k.swing(p, -1, -0.3 * sat(q[8] * 4), 0.85, 0.7, 0); p.L.g = -0.8; b.nx = -(b.hx + b.bx) * 0.75; b.ny = -b.by * 0.8; b.jaw = 0.9 - m.t * 0.6; };
/** Gun arm up, shaking; the other hand steadies it. */
export const level: Move = (p, m, k) => { shamble(p, m, k); const b = p.b, e = smooth(0, 0.35, m.t), sh = Math.sin(m.T * 43) * 0.006; b.bx = lerp(b.bx, -0.12, e); b.by = lerp(b.by, 0.42, e); b.nx = -(b.hx + b.bx) * 0.9; b.ny = -(b.by + b.hy); b.nz = -0.2 * e; b.jaw = 0.5 * e; Object.assign(p.R, { bs: 1, x: 0.1, y: lerp(0.9, 1.34, e) + sh, z: lerp(-0.3, -0.66, e), qx: 0.9, qy: -0.5, qz: 0, a: 1, ux: 0, uy: lerp(0.8, 0, e), uz: 1, dx: 0, dy: 1, dz: lerp(-0.8, 0, e), g: 1 }); k.swing(p, -1, 1.1 * e, 0.1, 0.9, 0.8); };
