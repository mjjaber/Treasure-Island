import { drift, keys, Pose, Solver } from './motion';
import type { Side } from './rig';
import { clamp, lerp, sat, smooth, TAU } from '../core/math';

/** What a body knows about itself this frame. */
export interface Mood {
  /** seconds since this action began, and since the body was made */ t: number; T: number; dt: number; /** a number that makes each body different */ seed: number;
  /** speed over the ground, eased; direction of travel seen from the body (0, -1 = ahead) */ v: number; dx: number; dz: number;
  /** step cycle, 0..1 per two steps */ ph: number; /** turning speed, rad/s, and change of speed, m/s2 along the body */ turn: number; acc: number; /** falling speed */ vy: number;
  look: number; /** helm: wheel -1..1; at a cannon: seconds until it is loaded */ wheel: number; /** metres under the surface */ deep: number; held: string; /** how this body likes to stand */ habit: number; /** 0..1 squash after a landing */ land: number; /** runs faster the faster we swim; summed up step by step, so that a change of speed never makes the arms jump */ stroke: number; /** 0..1 standing still for a moment: fades the fidgets in and out */ rest: number; /** 0..1 talking: hands join in */ say?: number;
}
type Move = (p: Pose, m: Mood, k: Solver) => void;
const S2: Side[] = [-1, 1], fr = (x: number) => x - Math.floor(x), ease = (x: number) => x * x * (3 - 2 * x), up = (t: number, a: number, b: number) => smooth(a, b, t), pulse = (t: number, a: number, b: number, c: number, d: number) => smooth(a, b, t) * (1 - smooth(c, d, t));
const ANK = 0.105, TOE = 0.11, HEEL = 0.055;
const out: number[] = [];

/** Foot on the floor at (x, z), turned out by w, pitched about the toe (p < 0, heel up) or the heel (p > 0, toe up). */
export function plant(p: Pose, s: Side, x: number, z: number, w = 0, pitch = 0, lift = 0) { const f = p.leg(s), c = Math.cos(pitch), n = Math.sin(pitch), pz = pitch < 0 ? TOE : -HEEL; f.x = x; f.y = lift + ANK * c - pz * n; f.z = z + (ANK * n + pz * c - pz); f.p = pitch; f.w = -s * w; f.a = 1; f.k = 0.12; }
export function stand(p: Pose, wide = 0.105, w = 0.2) { plant(p, -1, -wide, 0.03, w); plant(p, 1, wide, -0.02, w * 1.15); p.b.y -= 0.016; }

/** Standing, walking, running, stepping around: all one motion, so there is never a jump between them. */
export const loco: Move = (p, m, k) => {
  const b = p.b, run = smooth(2.1, 4.4, m.v), dash = smooth(5.4, 7.4, m.v), step = Math.abs(m.turn) > 0.5 ? Math.min(1.1, Math.abs(m.turn) * 0.3) : 0, v = Math.max(m.v, step), w = smooth(0.12, 0.75, v), br = Math.sin(m.T * 1.5 + m.seed * 6), sh = drift(m.T * 0.8, m.seed) * (1 - w);
  // standing: breath, and weight that wanders from leg to leg
  stand(p, 0.1, 0.24); b.br = br; b.x += sh * 0.034; b.hz += -sh * 0.05; b.bz += sh * 0.075; b.y += -0.006 * Math.abs(sh) + br * 0.0015; b.bx += 0.02 + br * 0.012; b.hy += sh * 0.05; if (sh > 0.2) { p.FL.k = 0.12 + sh * 0.3; } else if (sh < -0.2) p.FR.k = 0.12 - sh * 0.3; b.sl = b.sr = br * 0.003;
  for (const s of S2) k.swing(p, s, 0.03 + br * 0.015 + sh * 0.02, 0.17 + 0.02 * s * sh + br * 0.01, 0.28, 0.35);
  if (w > 0.001) {
    const rate = cadence(v), duty = lerp(0.62, 0.36, run) - 0.07 * dash, A = (m.v * duty) / rate / 2, lift = lerp(0.055, 0.2, run) + 0.09 * dash, c = Math.cos(m.ph * TAU), n = Math.sin(m.ph * TAU), wide = lerp(0.085, 0.055, run), side = clamp(m.dx, -1, 1), back = m.dz > 0.3 ? 1 : 0;
    for (const s of S2) {
      const f = fr(m.ph + (s > 0 ? 0.5 : 0)), leg = p.leg(s), hx = leg.x, hy = leg.y, hz = leg.z, hw = leg.w; let along: number, h = 0, pit = 0; if (f < duty) { const u = f / duty; along = lerp(A, -A, u); pit = u < 0.18 ? (1 - u / 0.18) * lerp(0.3, 0.06, run) : u > 0.58 ? -Math.pow((u - 0.58) / 0.42, 1.5) * lerp(0.62, 0.95, run) : 0; }
      else { const u = (f - duty) / (1 - duty); along = lerp(-A, A, ease(u) * 0.75 + u * 0.25); h = lift * Math.pow(Math.sin(u * Math.PI), 0.9) * (run > 0.5 ? 1 + 0.35 * Math.cos(u * Math.PI) : 1); pit = lerp(-lerp(0.62, 0.95, run), lerp(0.3, 0.06, run), up(u, 0.05, 0.85)); }
      if (back) pit *= -0.35; plant(p, s, s * wide + along * m.dx, along * m.dz, lerp(0.1, 0.05, run) - s * side * 0.35, pit, h + (step > m.v ? 0.03 * Math.sin(Math.max(0, (f - duty) / (1 - duty)) * Math.PI) : 0)); leg.x = lerp(hx, leg.x, w); leg.y = lerp(hy, leg.y, w); leg.z = lerp(hz, leg.z, w); leg.w = lerp(hw, leg.w, w); leg.p *= w; leg.k = lerp(leg.k, 0.06, w);
    }
    // hips: bob, sway over the standing foot, turn with the stride, drop on the free side
    const bob = lerp(-0.016 * Math.cos(2 * TAU * (m.ph - 0.04)), -0.038 * Math.cos(2 * TAU * (m.ph - duty / 2)), run), fw = -m.dz; b.y += w * (bob - lerp(0.012, 0.05, run)); b.x += w * -0.021 * n * (1 - run * 0.4); b.hy += w * (-0.17 * c * fw - side * 0.5 * (fw < -0.3 ? -1 : 1)); b.hz += w * (-0.055 * n); b.by += w * (0.36 * c * fw + side * 0.42 * (fw < -0.3 ? -1 : 1)); b.bz += w * 0.06 * n;
    b.hx += w * -(0.035 + 0.05 * run + 0.1 * dash) * fw; b.bx += w * -(0.02 + 0.1 * run + 0.13 * dash + clamp(m.acc * 0.014, -0.12, 0.16)) * fw;
    // arms against the legs; the forearm whips a little late
    const sw = (lerp(0.42, 0.78, run) + 0.3 * dash) * Math.min(1, m.v / 1.2); for (const s of S2) { const a = Math.cos(m.ph * TAU) * s, l = Math.cos(m.ph * TAU - 0.5) * s, arm = p.arm(s), o = { ...arm }; k.swing(p, s, lerp(0.04, -0.06, run) + a * sw, lerp(0.16, 0.2, run), lerp(0.3, 1.45, run) + l * lerp(0.2, 0.42, run), lerp(0.3, 0.55, run)); for (const q of ['x', 'y', 'z', 'qx', 'qy', 'qz'] as const) arm[q] = lerp(o[q], arm[q], w); arm.g = w * run * 0.7; }
    b.sl += w * run * 0.012; b.sr += w * run * 0.012;
  }
  // lean into turns, keep the head level and looking where it goes
  const lean = clamp(m.turn * 0.035 * (0.4 + m.v * 0.5), -0.24, 0.24); b.hz += lean; b.x -= lean * 0.1; gaze(p, m, clamp(m.turn * 0.12, -0.35, 0.35));
};
export const cadence = (v: number) => 0.92 + 0.175 * v;
/** Keep the head steady on a moving body, then look up, down or aside. */
export function gaze(p: Pose, m: Mood, yaw = 0, pitch = 0) { const b = p.b; b.nx = -(b.hx + b.bx) * 0.85 + m.look * 0.62 + pitch; b.ny = -(b.hy + b.by) * 0.9 + yaw; b.nz = -(b.hz + b.bz) * 0.75; }

/** The little things people do while they wait. Each blends in and out over the standing pose. */
const FIDGETS: [secs: number, f: (p: Pose, m: Mood, k: Solver, t: number, e: number) => void][] = [
  [2.6, (p, m, k, t, e) => { const s: Side = m.held ? -1 : 1, a = p.arm(s); mixArm(p, s, e, () => { a.x = s * 0.1; a.y = 0.385 + 0.008 * Math.sin(t * 21); a.z = 0.1; a.qx = s * 0.9; a.qy = -0.1; a.qz = 0; a.wx = 0.2; a.g = 0.1; }); p.b.nz += s * e * 0.16; p.b.nx -= e * 0.12; p.b.brow -= e * 0.7; if (s > 0) p.b.sr += e * 0.03; else p.b.sl += e * 0.03; }], // scratch the back of the head
  [3.2, (p, m, k, t, e) => { const F = p.FR, x = F.x, y = F.y, z = F.z, w = F.w; plant(p, 1, 0.13, -0.09, 0.35, e * (0.1 + 0.16 * Math.max(0, Math.sin(t * 9)))); F.x = lerp(x, F.x, e); F.y = lerp(y, F.y, e); F.z = lerp(z, F.z, e); F.w = lerp(w, F.w, e); p.b.x -= e * 0.03; p.b.hz += e * 0.05; p.b.bz -= e * 0.07; mixArm(p, 1, e * (m.held ? 0 : 1), () => hip(p, 1)); p.b.nz -= e * 0.05; }], // tap a foot
  [4.2, (p, m, k, t, e) => { const y = Math.sin(t * 1.5) * 0.75; p.b.ny += e * y; p.b.by += e * y * 0.3; p.b.ex += e * Math.sin(t * 1.5 + 0.35) * 0.3; p.b.nx += e * 0.06; p.b.brow += e * 0.5; }], // look around
  [2.8, (p, m, k, t, e) => { mixArm(p, -1, e, () => { const a = p.L; a.x = -0.085 + 0.05 * Math.cos(t * 3.4); a.y = 0.5; a.z = -0.19; a.qx = -1; a.qy = 0.05; a.qz = -0.1; a.g = 0.2; a.wz = 0.4; }); p.b.nx += e * 0.14; p.b.bx += e * 0.05; p.b.lid += e * 0.5; }], // wipe the brow
  [3.0, (p, m, k, t, e) => { for (const s of S2) if (s < 0 || !m.held) mixArm(p, s, e, () => hip(p, s)); p.b.bx += e * 0.2; p.b.bz += e * 0.08 * Math.sin(t * 2); p.b.br += e * 1.5; p.b.nx -= e * 0.1; }], // stretch the back
];
const tmp = new Pose();
export function mixArm(p: Pose, s: Side, e: number, f: () => void) { tmp.mixArm(p, s, 1); f(); const q = p.arm(s), o = tmp.arm(s); const d = { ...q }; for (const k of Object.keys(q) as (keyof typeof q)[]) q[k] = lerp(o[k], q[k], e); if (o.bs === d.bs) p.arc(o, d, s, e); }
/** Fist on the hip. */
const hip = (p: Pose, s: Side) => { const a = p.arm(s); a.x = s * 0.185; a.y = -0.215; a.z = -0.03; a.qx = s; a.qy = -0.1; a.qz = 0.55; a.a = 0; a.wx = -0.5; a.wz = -0.55; a.g = 0.7; };
const behind = (p: Pose, s: Side) => { const a = p.arm(s); a.x = s * 0.05; a.y = -0.24 + s * 0.015; a.z = 0.19; a.qx = s; a.qy = -0.2; a.qz = 0.4; a.wz = 0.7; a.g = 0.3; };
const crossed = (p: Pose, s: Side) => { const a = p.arm(s); a.x = s * -0.06; a.y = s > 0 ? 0.045 : 0.0; a.z = -0.235 - (s > 0 ? 0.03 : 0); a.qx = s; a.qy = -0.45; a.qz = -0.1; a.a = 1; a.dx = 0; a.dy = 1; a.dz = -0.1; a.ux = s; a.uy = -0.12; a.uz = 0.15; a.g = 0.3; };

export const idle: Move = (p, m, k) => {
  loco(p, m, k); const still = smooth(0, 1, m.rest); if (still > 0) {
    // everyone has a favourite way to stand
    const h = m.habit % 5, E = still * smooth(0.1, 0.9, m.t); if (h === 1) mixArm(p, -1, E, () => hip(p, -1)); else if (h === 2) { mixArm(p, -1, E, () => hip(p, -1)); if (!m.held) mixArm(p, 1, E, () => hip(p, 1)); } else if (h === 3 && !m.held) { mixArm(p, -1, E, () => crossed(p, -1)); mixArm(p, 1, E, () => crossed(p, 1)); p.b.bx += 0.03 * E; } else if (h === 4 && !m.held) { mixArm(p, -1, E, () => behind(p, -1)); mixArm(p, 1, E, () => behind(p, 1)); p.b.bx += 0.05 * E; }
    grip(p, m, k);
    // glances, then a fidget every now and then
    const g = drift(m.T * 0.55, m.seed * 2.7 + 4), g2 = drift(m.T * 0.43, m.seed * 1.9 + 8); const q = Math.sign(g) * smooth(0.18, 0.5, Math.abs(g)); p.b.ny += still * q * 0.34; p.b.ex += still * q * 0.16; p.b.nx += still * g2 * 0.06;
    const cyc = 9 + (m.seed % 1) * 5, c = m.T / cyc + m.seed, i = Math.floor(c), F = FIDGETS[((i * 7 + Math.floor(m.seed * 13)) % FIDGETS.length + FIDGETS.length) % FIDGETS.length], ft = (c - i) * cyc - 1.5; if (ft > 0 && ft < F[0]) F[1](p, m, k, ft, still * smooth(0, 0.45, ft) * (1 - smooth(F[0] - 0.5, F[0], ft)));
  } else grip(p, m, k);
};
/** How the right hand carries a tool while nothing much happens. */
export function grip(p: Pose, m: Mood, k: Solver) {
  const a = p.R, run = smooth(2.1, 4.4, m.v), w = smooth(0.12, 0.75, m.v), c = Math.cos(m.ph * TAU) * w; if (!m.held) return; a.g = 1; switch (m.held) {
    case 'sword': k.swing(p, 1, 0.1 + c * 0.34, 0.22, 0.62 + run * 0.5, 0.15); Object.assign(a, { a: 0.85, dx: 0.1, dy: -0.36 + run * 0.5 + c * 0.1, dz: -0.92, ux: 0.1, uy: 1, uz: -0.25 }); break;
    case 'pistol': k.swing(p, 1, 0.05 + c * 0.3, 0.2, 0.75 + run * 0.5, 0.2); Object.assign(a, { a: 0.9, dx: 0, dy: 0.45, dz: -0.9, ux: 0.02, uy: 0.9, uz: 0.45 }); break;
    case 'scatter': Object.assign(a, { x: 0.2, y: -0.12 + c * 0.015, z: -0.12, qx: 0.6, qy: -0.5, qz: 0.7, a: 1, dx: 0.05, dy: 0.75, dz: -0.6, ux: 0.62, uy: -0.45, uz: 0.5 }); Object.assign(p.L, { x: -0.1, y: 0.02 + c * 0.015, z: -0.32, qx: -0.7, qy: -0.8, qz: 0.1, a: 1, dx: 0.55, dy: 0.5, dz: -0.4, ux: -0.3, uy: -0.4, uz: 0.85, g: 0.9 }); break;
    case 'shovel': case 'rod': case 'broom': Object.assign(a, { x: 0.2, y: -0.02 + c * 0.015, z: -0.17, qx: 0.6, qy: -0.6, qz: 0.5, a: 1, dx: 0.1, dy: 0.86, dz: 0.5, ux: 0.1, uy: -0.45, uz: 0.9 }); break; // over the shoulder
    case 'squeezebox': for (const s of S2) Object.assign(p.arm(s), { x: s * 0.19, y: -0.13, z: -0.26, qx: s, qy: -0.6, qz: 0.4, a: 1, dx: 0, dy: 1, dz: 0, ux: s * 0.35, uy: 0, uz: 1, g: 0.6 }); break;
    case 'lantern': case 'core': case 'bosscore': case 'bucket': k.swing(p, 1, 0.25 + c * 0.12, 0.24, 0.7, 0.1); Object.assign(a, { a: 0.9, dx: 0, dy: 0, dz: -1, ux: 0.1, uy: 1, uz: 0.1 }); break;
    case 'mug': Object.assign(a, { x: 0.17, y: -0.02, z: -0.25, qx: 0.7, qy: -0.7, qz: 0.3, a: 1, dx: 0, dy: 1, dz: 0, ux: 0.4, uy: 0, uz: 1, g: 0.8 }); break;
    case 'ledger': Object.assign(p.L, { x: -0.06, y: -0.03, z: -0.26, qx: -0.8, qy: -0.6, qz: 0.2, a: 1, dx: 0.9, dy: 0.1, dz: 0.3, ux: -0.2, uy: -0.4, uz: 0.9, g: 0.3 }); Object.assign(a, { x: 0.1, y: 0.03, z: -0.27, qx: 0.8, qy: -0.5, qz: 0.3, a: 0.6, dx: -0.4, dy: 0.8, dz: -0.3, ux: 0.5, uy: 0.3, uz: 0.8 }); break;
    default: k.swing(p, 1, 0.35 + c * 0.2, 0.18, 0.95 + run * 0.3, 0.3);
  }
}

/** Jumping: a push, a tuck on the way up, reaching for the ground on the way down. */
export const air: Move = (p, m, k) => {
  const b = p.b, rise = sat(m.vy / 5), fall = sat(-m.vy / 7), push = 1 - up(m.t, 0, 0.16), fl = Math.sin(m.T * 13) * fall; b.hx = -0.08 - 0.12 * rise; b.bx = -0.12 * rise + 0.1 * fall; k.torso(p); k.kick(p, -1, lerp(0.95, 0.35, fall) * (1 - push) - 0.35 * push, 0.06, lerp(1.45, 0.5, fall) * (1 - push) + 0.15, -0.5 * push - 0.2); k.kick(p, 1, lerp(0.25, 0.05, fall) * (1 - push) - 0.25 * push, 0.06, lerp(1.0, 0.35, fall) * (1 - push) + 0.1, -0.6 * push - 0.35);
  for (const s of S2) { k.swing(p, s, 0.35 + 0.5 * rise + fl * 0.25 * s, 0.75 + 0.55 * fall + fl * 0.12, 0.75 - 0.2 * fall, 0.1); p.arm(s).g = -0.7; } grip2(p, m, k, 0.5); gaze(p, m); b.brow = 0.8; b.jaw = 0.25 * fall;
};
const grip2 = (p: Pose, m: Mood, k: Solver, w: number) => { if (m.held && m.held !== 'squeezebox') { tmp2.mixArm(p, 1, 1); grip(p, { ...m, v: 0 }, k); p.mixArm(tmp2, 1, w); p.R.g = 1; } }; const tmp2 = new Pose();

/** Front crawl along the surface, breast stroke below it, and treading water in between. */
export const swim: Move = (p, m, k) => {
  const b = p.b, go = smooth(0.35, 1.6, m.v), under = smooth(0.25, 0.7, m.deep - 1.4), t = m.T, sd = m.seed * 5;
  // treading water, upright
  const tr = Math.sin(t * 2.4 + sd), A = tmp3.clear(); A.b.hx = -0.16; A.b.y = -0.02 + Math.sin(t * 2.4 * 2 + sd) * 0.02; A.b.br = tr; k.torso(A); for (const s of S2) { const c = Math.sin(t * 3.1 + sd + (s > 0 ? Math.PI : 0)), d = Math.cos(t * 3.1 + sd + (s > 0 ? Math.PI : 0)); k.kick(A, s, 0.75 + c * 0.3, 0.35 + 0.18 * d, 1.25 + d * 0.5, -0.35); k.swing(A, s, 0.75 + 0.1 * Math.sin(t * 2.2 + sd), 0.7 + 0.42 * Math.sin(t * 2.2 + sd), 0.85, 0.35); A.arm(s).g = -0.8; A.arm(s).wx = -0.25; k.toBody(A, s); } gaze(A, m, 0, 0.14);
  // crawl: windmill arms, rolling shoulders, quick kick, a breath on every other stroke
  const C = tmp4.clear(), ph = fr(m.stroke * 0.62 + sd), roll = Math.sin(ph * TAU) * 0.5; C.b.hx = -1.36; C.b.y = 0.42 + 0.012 * Math.sin(ph * 2 * TAU); C.b.z = 0.42; C.b.bx = 0.12; C.b.hz = 0; C.b.hy = roll * 0.35; C.b.by = roll * 0.75; k.torso(C); for (const s of S2) { k.kick(C, s, 0.04 + 0.2 * Math.sin(t * 15 + (s > 0 ? Math.PI : 0)), 0.03, 0.16 + 0.16 * Math.sin(t * 15 + (s > 0 ? Math.PI : 0) + 1.2), -1.0); const f = fr(ph + (s > 0 ? 0.5 : 0)); const a = f < 0.55 ? lerp(3.05, 0.1, ease(f / 0.55)) : lerp(0.1, -3.22, ease((f - 0.55) / 0.45)), rec = pulse(f, 0.55, 0.68, 0.85, 0.99), pull = pulse(f, 0.08, 0.2, 0.42, 0.55); k.swing(C, s, a, 0.12 + 0.35 * rec, 0.12 + 0.75 * pull + 1.15 * rec, 0.3 * pull); C.arm(s).g = -0.55; C.arm(s).wx = 0.2 * pull; k.toBody(C, s); } C.b.nx = 0.92 + 0.1 * Math.sin(ph * TAU * 2); C.b.ny = -roll * 1.1 + pulse(ph, 0.1, 0.25, 0.42, 0.55) * 0.55; C.b.jaw = pulse(ph, 0.15, 0.25, 0.4, 0.5) * 0.6;
  // breast stroke: pull, tuck, whip, glide
  const D = tmp5.clear(), q = fr(m.stroke * 0.42 + sd), pullB = pulse(q, 0.0, 0.2, 0.26, 0.42), tuck = pulse(q, 0.2, 0.4, 0.42, 0.56), whip = pulse(q, 0.42, 0.5, 0.5, 0.64), glide = 1 - Math.max(pullB, tuck); D.b.hx = -1.3 + m.look * 0.9 + 0.1 * pullB; D.b.y = 0.35; D.b.z = 0.3; D.b.bx = 0.16 * pullB - 0.1 * tuck; k.torso(D); for (const s of S2) { k.kick(D, s, 0.02 + 1.15 * tuck, 0.05 + 0.5 * tuck + 0.75 * whip, 0.08 + 1.9 * tuck, -1.0 + 0.9 * Math.max(tuck, whip)); const sweep = pullB; k.swing(D, s, lerp(3.0, 1.25, Math.max(sweep, tuck * 0.9)), 0.06 + 0.95 * sweep * (1 - tuck), 0.06 + 0.9 * sweep + 1.35 * tuck, 0.5 * tuck); D.arm(s).g = -0.7; k.toBody(D, s); } D.b.nx = 0.75 - 0.15 * glide; D.b.jaw = 0;
  p.copy(A); if (go > 0) { const M = C; if (under > 0) M.mix(D, under); p.mix(M, go); } p.b.br = 0;
};
const tmp3 = new Pose(), tmp4 = new Pose(), tmp5 = new Pose();

/** Pulled along by a dolphin: one hand around its back fin, the body stretched out beside it, legs trailing. */
export const tow: Move = (p, m, k) => {
  const b = p.b, t = m.T, sd = m.seed * 3, go = smooth(1, 9, m.v), w = Math.sin(t * 2.1 + sd), sw = clamp(m.turn * 0.16, -0.35, 0.35);
  b.hx = -lerp(0.95, 1.5, go) + 0.05 * w; b.hy = 0.1 + sw; b.hz = -0.12; b.x = -0.47; b.y = lerp(0, 0.14, go) + 0.02 * w; b.z = lerp(0.66, 1.05, go); b.bx = -0.05 + 0.08 * Math.sin(t * 2.1 + sd + 1); b.by = -0.12; b.bz = -0.2 + sw * 0.4; k.torso(p);
  for (const s of S2) k.kick(p, s, 0.06 + 0.13 * Math.sin(t * 6.4 + (s > 0 ? 2.6 : 0)) * (0.5 + 0.5 * go) + 0.3 * (1 - go), 0.06 + 0.03 * w, 0.18 + 0.14 * Math.sin(t * 6.4 + (s > 0 ? 2.6 : 0) + 1.2), -1.05);
  const R = p.arm(1); R.x = -0.035; R.y = 1.33; R.z = 0.03; R.qx = 0.3; R.qy = -0.5; R.qz = 0.6; R.a = 1; R.dx = 0.1; R.dy = 0.75; R.dz = -0.5; R.ux = -0.2; R.uy = -0.4; R.uz = 0.8; R.g = 1; R.bs = 1;
  k.swing(p, -1, 0.35 + 0.16 * w, 0.42 + 0.14 * Math.sin(t * 1.7 + sd), 0.3 + 0.12 * w, 0.2); p.arm(-1).g = -0.8; k.toBody(p, -1);
  b.nx = 1.0 - 0.1 * w; b.ny = -0.1 - sw; b.brow = 0.6; b.jaw = 0.22 + 0.1 * w; b.br = w;
};

/** Both hands on the rim of the wheel, walking hand over hand as it turns. */
export const helm: Move = (p, m, k) => {
  const b = p.b, turn = m.wheel * 5; plant(p, -1, -0.19, 0.06, 0.3); plant(p, 1, 0.19, -0.05, 0.3); b.y = -0.045; b.z = -0.07; b.x = m.wheel * 0.07; b.hz = -m.wheel * 0.06; b.bx = -0.13 + Math.sin(m.T * 1.5) * 0.01; b.bz = -m.wheel * 0.12; b.by = -m.wheel * 0.2; b.br = Math.sin(m.T * 1.5);
  // rim: radius 0.6 around (0, 1.08, -0.68). A hand keeps its grip for 0.9 rad, then lets go and reaches back.
  for (const s of S2) { const w = 1.1, a = turn / w + (s > 0 ? 0.5 : 0), f = fr(a + 0.5) - 0.5, let_ = smooth(0.36, 0.5, Math.abs(f)), ang = -s * 1.0 + f * w * (1 - let_), h = p.arm(s); h.x = -Math.sin(ang) * 0.6; h.y = 1.08 + Math.cos(ang) * 0.6 * 0.92; h.z = -0.66 + let_ * 0.07; h.qx = s * 0.8; h.qy = -0.7; h.qz = 0.3; h.a = 1; h.dx = -s * Math.cos(ang); h.dy = -s * Math.sin(ang); h.dz = -0.1; h.ux = Math.sin(ang) * -0.15; h.uy = -0.25; h.uz = 1; h.g = 1 - let_ * 1.6; h.bs = 1; }
  gaze(p, m, m.wheel * -0.45, 0.02); b.ex = -m.wheel * 0.2;
};

/** Hand over hand on a rope in front, with the legs doing half the work. */
export const hoist: Move = (p, m) => {
  const b = p.b, ph = fr(m.t * 0.95 + 0.1), c = Math.cos(ph * 2 * TAU); plant(p, -1, -0.16, -0.12, 0.25); plant(p, 1, 0.17, 0.14, 0.45); b.y = -0.075 - 0.045 * c; b.z = 0.03 + 0.02 * c; b.bx = -0.1 + 0.13 * c; b.hx = -0.06; b.by = Math.sin(ph * TAU) * 0.28; b.bz = Math.sin(ph * TAU) * 0.08;
  for (const s of S2) { const f = fr(ph + (s > 0 ? 0.5 : 0)), pull = f < 0.58, u = pull ? f / 0.58 : (f - 0.58) / 0.42, y = pull ? lerp(1.66, 0.98, ease(u)) : lerp(0.98, 1.66, ease(u)), h = p.arm(s); h.x = s * 0.012 + (pull ? 0 : s * 0.12 * Math.sin(u * Math.PI)); h.y = y; h.z = -0.36 + (pull ? 0 : 0.1 * Math.sin(u * Math.PI)); h.qx = s; h.qy = -0.45; h.qz = 0.35; h.a = 1; h.dx = 0; h.dy = 1; h.dz = 0; h.ux = s * 0.7; h.uy = -0.1; h.uz = 0.7; h.g = pull ? 1 : 1 - 1.5 * Math.sin(u * Math.PI); h.bs = 1; }
  b.nx = 0.3 - b.bx + 0.1 * c; b.ny = -b.by * 0.8; b.brow = -0.4 * (1 - c); b.jaw = 0.12 + 0.1 * c;
};
/** Up a ladder or a net. */
export const climb: Move = (p, m) => {
  const b = p.b, ph = fr(m.t * 0.8 + 0.1), c = Math.cos(ph * TAU), n = Math.sin(ph * TAU); b.hx = -0.12; b.bx = -0.05; b.x = -n * 0.05; b.hz = -n * 0.1; b.bz = n * 0.14; b.by = c * 0.15; b.y = 0.05; b.z = 0.04; for (const s of S2) { const f = Math.cos((ph + (s > 0 ? 0.5 : 0)) * TAU), h = p.arm(s); h.x = s * 0.17; h.y = 1.5 + f * 0.17; h.z = -0.33 + 0.04 * Math.max(0, Math.sin((ph + (s > 0 ? 0.5 : 0)) * TAU)); h.qx = s; h.qy = -0.6; h.qz = 0.2; h.a = 1; h.dx = -s; h.dy = 0.1; h.dz = 0; h.ux = 0; h.uy = -0.5; h.uz = 0.8; h.g = 1; h.bs = 1; const g = -f, L = p.leg(s); L.x = s * 0.13; L.y = 0.27 + g * 0.17; L.z = -0.2; L.p = -0.05; L.w = -s * 0.15; L.a = 1; L.k = 0.5; }
  b.nx = 0.4; b.ny = -b.by;
};

/** At the gun: sighting along it, or ramming the next charge while it loads. */
export const cannon: Move = (p, m) => {
  const b = p.b, load = smooth(0.05, 0.35, m.wheel) * smooth(0, 0.3, m.t + 0.3); plant(p, -1, -0.15, -0.16, 0.2); plant(p, 1, 0.2, 0.2, 0.5, -0.25); b.y = -0.16; b.z = -0.04; b.hx = -0.22; b.bx = -0.26; b.br = Math.sin(m.T * 1.5); const br = b.br * 0.004;
  Object.assign(p.L, { bs: 1, x: -0.13, y: 0.86 + br, z: -0.5, qx: -0.8, qy: -0.4, qz: 0.5, a: 1, dx: 0.5, dy: 0.3, dz: -0.8, ux: -0.2, uy: 0.6, uz: 0.7, g: -0.1 }); Object.assign(p.R, { bs: 1, x: 0.15, y: 0.9 + br, z: -0.46, qx: 0.9, qy: -0.3, qz: 0.5, a: 1, dx: -0.4, dy: 0.35, dz: -0.8, ux: 0.3, uy: 0.6, uz: 0.7, g: 0.2 });
  if (load > 0) { const c = Math.sin(m.T * 5.2), A = tmp3.clear(); plant(A, -1, -0.2, -0.14, 0.2); plant(A, 1, 0.22, 0.16, 0.6); A.b.y = -0.1 - c * 0.03; A.b.hx = -0.1; A.b.bx = -0.18 - c * 0.16; A.b.by = 0.3 + c * 0.14; A.b.z = -c * 0.06; for (const s of S2) Object.assign(A.arm(s), { bs: 1, x: 0.13 + s * 0.02, y: 1.02 - s * 0.03, z: -0.36 - s * 0.14 - c * 0.15, qx: s, qy: -0.5, qz: 0.6, a: 1, dx: -0.05, dy: 0.1, dz: -1, ux: s * 0.75, uy: 0.6, uz: 0.1, g: 1 }); p.mix(A, load); }
  b.nx = 0.38 + m.look * 0.5 * (1 - load); b.ny = -b.by * 0.7; b.lid = 0.25 * (1 - load); b.brow = -0.5;
};

/** Arms full. Big things are heavy: small steps, leaning back. */
export const carry = (size: number): Move => (p, m, k) => {
  loco(p, m, k); const b = p.b, w = smooth(0.12, 0.75, m.v), c = Math.cos(m.ph * 2 * TAU) * w, heavy = sat((size - 0.2) * 2.6); b.bx += 0.1 * heavy + 0.03; b.hx += 0.03; b.y -= 0.03 * heavy; b.hz *= 1 + heavy; b.bz -= Math.sin(m.ph * TAU) * w * 0.08 * heavy; b.by *= 0.4; const hx = Math.max(0.09, size), y = lerp(-0.05, -0.21, heavy) - c * 0.012 + m.land * -0.05, z = lerp(-0.3, -0.36, heavy);
  for (const s of S2) Object.assign(p.arm(s), { x: s * hx, y, z, qx: s * 0.8, qy: -0.7, qz: 0.5, a: 1, dx: s * 0.12, dy: 0.72, dz: -0.55, ux: s * 0.35, uy: -0.3, uz: 0.9, g: -0.15, wx: 0, wy: 0, wz: 0 }); gaze(p, m); b.nx += 0.04; b.brow = -0.3 * heavy;
};

/** Drive the blade in, lever it, throw the earth over the shoulder. */
const DIG = [ // time, grip x y z (body space), shaft direction x y z, hips y z, bend x y, right foot lift
  [0, 0.15, 1.2, -0.38, -0.25, -0.92, -0.3, -0.05, 0, -0.16, 0.1, 0.1], [0.16, 0.16, 1.3, -0.37, -0.25, -0.93, -0.26, -0.03, 0.01, -0.08, 0.1, 0.16], [0.28, 0.14, 1.03, -0.4, -0.24, -0.93, -0.28, -0.15, -0.03, -0.38, 0.06, 0.03], [0.42, 0.14, 0.9, -0.24, -0.22, -0.72, -0.68, -0.19, 0.05, -0.38, 0.02, 0.02], [0.6, 0.15, 0.98, -0.18, -0.35, -0.18, -0.92, -0.06, 0.02, -0.12, 0.35, 0.02], [0.74, 0.18, 1.12, -0.12, -0.8, 0.3, -0.5, -0.02, 0, 0.06, 0.75, 0.02], [0.86, 0.17, 1.18, -0.28, -0.5, -0.3, -0.75, -0.03, 0, -0.06, 0.45, 0.06], [1, 0.15, 1.2, -0.38, -0.25, -0.92, -0.3, -0.05, 0, -0.16, 0.1, 0.1]];
export const dig: Move = (p, m) => {
  const b = p.b, q = keys(DIG, fr(m.t / 0.68), out), l = Math.hypot(q[3], q[4], q[5]); plant(p, -1, -0.16, 0.06, 0.3); plant(p, 1, 0.1, -0.2, 0.15, 0, q[10] * 1.1); b.y = q[6]; b.z = q[7]; b.bx = q[8]; b.by = q[9]; b.hx = q[8] * 0.45; const d = [q[3] / l, q[4] / l, q[5] / l];
  Object.assign(p.R, { bs: 1, x: q[0], y: q[1], z: q[2], qx: 1, qy: -0.1, qz: 0.6, a: 1, dx: d[0], dy: d[1], dz: d[2], g: 1 }); Object.assign(p.L, { bs: 1, x: q[0] + d[0] * 0.42, y: q[1] + d[1] * 0.42, z: q[2] + d[2] * 0.42, qx: -0.8, qy: 0.1, qz: 0.5, a: 1, dx: d[0], dy: d[1], dz: d[2], g: 1 }); b.nx = -0.2 - b.bx * 0.4; b.ny = -b.by * 0.5; b.brow = -0.7; b.jaw = 0.1;
};
/** Scooping water with a bucket. */
export const bail: Move = (p, m) => { const b = p.b, c = Math.sin(m.t * 7.5), u = c * 0.5 + 0.5; plant(p, -1, -0.17, -0.02, 0.3); plant(p, 1, 0.17, 0.02, 0.3); b.y = -0.2 + 0.12 * u; b.hx = -0.3 + 0.15 * u; b.bx = -0.5 + 0.42 * u; b.by = 0.45 * u; for (const s of S2) Object.assign(p.arm(s), { bs: 1, x: s * 0.13 - 0.12 * u, y: lerp(0.52, 1.1, u), z: lerp(-0.42, -0.36, u), qx: s, qy: 0.1, qz: 0.5, a: 1, dx: 0, dy: 1 - u * 0.6, dz: -0.3, ux: s * 0.5, uy: 0.4, uz: 0.7, g: 0.4 }); b.nx = -0.1; b.brow = -0.4; };

/** Level a pistol with one hand, or a scattergun with two; the shot throws the arm up. */
export const aim = (two: boolean, shot: boolean): Move => (p, m, k) => {
  loco(p, m, k); const b = p.b, r = shot ? Math.exp(-m.t * 9) * (1 - Math.exp(-m.t * 90)) * 1.5 : 0, sy = Math.sin(m.look), cy = Math.cos(m.look), hold = (s: Side, x: number, y: number, far: number, ux: number, uy: number, uz: number, dx: number, dy: number, dz: number) => Object.assign(p.arm(s), { bs: 1, x, y: y + sy * far + r * 0.1, z: -0.1 - cy * far + r * 0.09, qx: s * 0.5, qy: -0.85, qz: 0.1, a: 1, ux, uy, uz, dx, dy, dz, g: 1 });
  b.by += 0.36 + (two ? 0.1 : 0); b.hy += 0.12; b.bx += r * 0.12 + sy * 0.12; const ry = sy + r * 0.8;
  if (two) { hold(1, 0.15, 1.3, 0.2, 0, -ry, cy, 0, cy, sy); hold(-1, 0.1, 1.265, 0.5, -0.5, -0.5 - sy * 0.5, 0.75, 0.6, 0.55, -0.5); } else { hold(1, 0.1, 1.4, 0.5, 0, -ry, cy, 0, cy, ry); mixArm(p, -1, 0.9, () => behind(p, -1)); }
  b.ny = -(b.hy + b.by) * 0.95; b.nx = -(b.hx + b.bx) + m.look * 0.5; b.nz = -0.08; b.lid = 0.2; b.brow = -0.8;
};

const BITE = (t: number) => pulse(t, 0.16, 0.22, 0.24, 0.3) + pulse(t, 0.42, 0.48, 0.5, 0.56);
export const eat: Move = (p, m, k) => { loco(p, m, k); const e = pulse(m.t, 0, 0.2, 0.62, 0.85), b = p.b, g = Math.sin(m.t * 24) * 0.006; mixArm(p, 1, e, () => Object.assign(p.R, { x: 0.05, y: 0.33 + g, z: -0.235, qx: 0.9, qy: -0.6, qz: -0.1, a: 1, dx: -0.3, dy: 0.9, dz: 0.3, ux: 0.75, uy: -0.45, uz: -0.35, g: 0.9 })); b.nx += e * -0.06; b.jaw = BITE(m.t) * 0.9 + (m.t > 0.5 ? 0.18 * Math.max(0, Math.sin(m.t * 20)) * (1 - up(m.t, 0.8, 1.1)) : 0); b.brow = e * 0.6; b.lid = e * 0.3; };

/** Squeezebox: bellows, bouncing knees, a tapping foot and a swaying head. */
export const play: Move = (p, m, k) => {
  loco(p, m, k); const b = p.b, still = 1 - smooth(0.2, 0.8, m.v), t = m.T * 4.4, bel = squeeze(m.T), beat = Math.abs(Math.sin(t)), sway = Math.sin(t * 0.5); b.y -= 0.028 * beat; b.bz += sway * 0.08; b.by += sway * 0.12; b.x += sway * 0.022; if (still > 0.5) { plant(p, 1, 0.13, -0.08, 0.3, 0.26 * Math.max(0, Math.sin(t)) * still); }
  for (const s of S2) Object.assign(p.arm(s), { x: s * (0.19 + bel * 0.085), y: -0.1 + bel * 0.03, z: -0.28 - (1 - bel) * 0.02, qx: s, qy: -0.35, qz: 0.5, a: 1, dx: 0, dy: 1, dz: 0, ux: s * 0.45, uy: 0, uz: 1, g: 0.55 }); b.nz = -sway * 0.16; b.ny = -b.by - 0.1; b.nx = -0.02 + 0.05 * beat; b.lid = 0.35; b.brow = 0.5; b.jaw = 0.12 + 0.35 * Math.max(0, Math.sin(t * 0.5 + 1)) * (Math.sin(m.T * 0.7) > -0.2 ? 1 : 0);
};
/** Bellows, 0 closed .. 1 open. */
export const squeeze = (T: number) => 0.5 + 0.5 * Math.sin(T * 4.4 * 0.5 - 0.6);

/** A proper jig: hop, heel, toe, kick, and a turn every eight beats. */
export const dance: Move = (p, m, k) => {
  const b = p.b, bt = m.t * 2.5, i = Math.floor(bt), f = bt - i, L: Side = i % 2 ? 1 : -1, hop = Math.sin(f * Math.PI), W = L * hop * 1.2, bar = Math.floor(bt / 8) % 3; // W: weight from side to side, passing through the middle on every beat
  b.y = -0.05 + hop * 0.085; b.x = -W * 0.045; b.hz = W * 0.06; b.bz = -W * 0.1; b.hy = Math.sin(bt * Math.PI * 0.25) * 0.45; b.by = -b.hy * 0.4; b.bx = 0.04; k.torso(p);
  const st = (-L) as Side; plant(p, st, st * 0.05, 0, 0.3, -0.5 * hop, hop * 0.075); plant(p, L, L * 0.05, 0, 0.3, 0, 0); const F = p.leg(L), F0 = { ...F }; if (bar === 0) k.kick(p, L, 1.15 * hop, 0.05, 1.35 * (1 - f) * hop + 0.12, 0.25); else if (bar === 1) { const c = i % 4 < 2; plant(p, L, L * (0.05 + 0.21 * hop), c ? -0.31 * hop : 0.14 * hop, 0.3, c ? 0.55 * hop : -0.9 * hop, 0.02 * hop); } else k.kick(p, L, 0.75 * hop, 0.42 * hop, 1.75 * hop, -0.1);
  const u = smooth(0, 0.45, hop); for (const q of Object.keys(F) as (keyof typeof F)[]) F[q] = lerp(F0[q], F[q], u); // both feet are down on the beat
  // the arms change every four beats and take the best part of a beat to get there
  const part = Math.floor(bt / 4), e = smooth(0, 0.85, bt - part * 4); for (const s of S2) { if (part > 0 && e < 1) { danceArm(p, k, s, part - 1, bt, hop); mixArm(p, s, e, () => danceArm(p, k, s, part, bt, hop)); } else danceArm(p, k, s, part, bt, hop); }
  b.nz = W * 0.12; b.ny = -(b.hy + b.by) * 0.7; b.nx = 0.06 + 0.06 * hop; b.jaw = 0.4 + 0.2 * hop; b.brow = 0.9;
};
/** part: which four beats. One arm up, then the other; both folded; both up. */
function danceArm(p: Pose, k: Solver, s: Side, part: number, bt: number, hop: number) {
  const bar = Math.floor(part / 2) % 3, a = p.arm(s); a.bs = a.a = a.wx = a.wy = a.wz = 0;
  if (bar === 2 || (bar === 0 && s === (part % 2 ? -1 : 1))) Object.assign(a, { x: s * (0.27 + 0.05 * Math.sin(bt * Math.PI)), y: 0.6 + 0.05 * hop, z: -0.05, qx: s, qy: -0.1, qz: 0.2, a: 1, dx: -s * 0.6, dy: 0, dz: -0.8, ux: s * 0.3, uy: -1, uz: 0.1, wx: 0.3 * hop, g: -0.8 }); else if (bar === 1) crossed(p, s); else hip(p, s);
  k.toBody(p, s);
}
/** A wave with the free hand. */
export const wave: Move = (p, m, k) => { loco(p, m, k); grip(p, m, k); const b = p.b, e = up(m.t, 0, 0.3), w = Math.sin(m.t * 8.4), s: Side = m.held ? -1 : 1; mixArm(p, s, e, () => { k.swing(p, s, 0.6, 2.05 + w * 0.13, 0.7 + w * 0.3, -1.1); const a = p.arm(s); a.a = 0.6; a.dx = s * (-0.95 + w * 0.1); a.dy = 0.25 * w; a.dz = 0.1; a.ux = s * -0.32 * w; a.uy = -1; a.uz = 0.05; a.g = -1; }); b.bz += s * 0.07 * e; b.x -= s * 0.02 * e; b.nz = s * 0.1 * e; b.brow = e; b.jaw = 0.32 * e; b.sr += 0.02 * e; };
export const cheer: Move = (p, m, k) => { const b = p.b, c = fr(m.t * 1.55), j = Math.max(0, Math.sin(c * TAU)), d = Math.max(0, -Math.sin(c * TAU)); b.y = -0.02 + j * 0.19 - d * 0.09; b.bx = 0.1 * j - 0.1 * d; k.torso(p); for (const s of S2) { plant(p, s, s * 0.12, 0, 0.3, -0.7 * j, Math.max(0, j * 0.17 - 0.01)); Object.assign(p.arm(s), { bs: 1, x: s * (0.37 + 0.05 * j + 0.03 * d), y: 1.72 + 0.17 * j - 0.24 * d, z: -0.1 - 0.05 * d, qx: s, qy: -0.4, qz: 0.15, a: 1, dx: -s, dy: 0, dz: -0.25, ux: -s * (0.25 - 0.1 * d), uy: -1, uz: 0.1, g: 1, wx: 0, wy: 0, wz: 0 }); } b.nx = 0.2 + 0.1 * j; b.jaw = 0.85; b.brow = 1; b.by = Math.sin(m.t * 4.9) * 0.1; };
/** Sitting on the ground, leaning back on one hand, one knee up. */
export const sit: Move = (p, m, k) => { const b = p.b, br = Math.sin(m.T * 1.3); b.y = -0.755; b.z = 0.08; b.hx = 0.2; b.bx = -0.06 + br * 0.012; b.by = -0.14; b.br = br; k.torso(p); plant(p, -1, -0.15, -0.44, 0.25); p.FL.k = 0.25; const f = p.FR; f.x = 0.16; f.y = 0.075; f.z = -0.66; f.p = 0.75 + 0.14 * Math.sin(m.T * 1.9); f.w = -0.35; f.a = 1; f.k = 0.35; Object.assign(p.R, { bs: 1, x: 0.3, y: 0.075, z: 0.3, qx: 0.5, qy: 0.1, qz: 1, a: 1, dx: 0.15, dy: -0.1, dz: -1, ux: -0.05, uy: 1, uz: -0.1, g: -0.8 }); k.swing(p, -1, 0.95, 0.12, 0.5, 0.3); k.toBody(p, -1); gaze(p, m, 0.25 * drift(m.T * 0.5, m.seed), 0.1); };

// ───────────── fishing ─────────────
const rodArms = (p: Pose, x: number, y: number, z: number, dx: number, dy: number, dz: number) => { const l = Math.hypot(dx, dy, dz); dx /= l; dy /= l; dz /= l; Object.assign(p.R, { x, y, z, qx: 0.8, qy: -0.6, qz: 0.4, a: 1, dx, dy, dz, ux: 0.3, uy: 0.2, uz: 1, g: 1 }); Object.assign(p.L, { x: x - dx * 0.14 - 0.015, y: y - dy * 0.14, z: z - dz * 0.14, qx: -0.9, qy: -0.6, qz: 0.3, a: 1, dx, dy, dz, ux: -0.5, uy: 0.1, uz: 1, g: 0.9 }); };
export const fish: Move = (p, m, k) => { const b = p.b, t = m.T, bob = Math.sin(t * 1.1) * 0.03 + Math.max(0, Math.sin(t * 0.53)) ** 8 * 0.05; loco(p, m, k); plant(p, -1, -0.12, -0.08, 0.2); plant(p, 1, 0.15, 0.08, 0.4); b.by += -0.12; b.bx += 0.02; rodArms(p, 0.06, -0.1 + bob * 0.3, -0.31, 0.02, 0.62 + bob, -0.78); gaze(p, m, 0.1 + 0.16 * drift(t * 0.5, m.seed), -0.1); b.lid = 0.18; };
const CAST = [[0, 0.1, -0.02, -0.3, 0.05, 0.7, -0.7, 0, 0, 0], [0.16, 0.2, 0.25, -0.12, 0.1, 0.8, 0.6, 0.2, -0.3, 0.05], [0.26, 0.22, 0.34, -0.05, 0.15, 0.55, 0.9, 0.26, -0.38, 0.07], [0.38, 0.14, 0.26, -0.36, 0.02, 0.6, -0.8, -0.16, 0.12, -0.05], [0.5, 0.1, 0.06, -0.44, 0, 0.18, -1, -0.24, 0.16, -0.07], [0.8, 0.08, -0.04, -0.36, 0.02, 0.45, -0.9, -0.05, 0, -0.02], [1.2, 0.06, -0.1, -0.31, 0.02, 0.62, -0.78, 0, -0.05, 0]];
export const cast: Move = (p, m) => { const q = keys(CAST, m.t, out), b = p.b, a = [...q]; stand(p); plant(p, -1, -0.11, -0.16, 0.15, a[8] > 0.02 ? 0.2 : 0); plant(p, 1, 0.16, 0.14, 0.5, a[6] < -0.1 ? -0.5 : 0); b.bx = a[6]; b.by = a[7]; b.z = a[8]; b.y -= 0.03; rodArms(p, a[0], a[1], a[2], a[3], a[4], a[5]); b.nx = -a[6] * 0.7 + 0.05; b.ny = -a[7]; b.brow = 0.4; };
/** Fighting the fish: leaning back, the left hand winding. */
export const reel: Move = (p, m) => { const b = p.b, t = m.t, c = t * 11, heave = Math.sin(t * 2.3), sh = Math.sin(t * 31) * 0.006; plant(p, -1, -0.15, -0.24, 0.15, 0.12); plant(p, 1, 0.19, 0.16, 0.5); b.y = -0.11 - 0.02 * heave; b.z = 0.09 + 0.03 * heave; b.bx = 0.2 + 0.12 * heave; b.hx = 0.04; b.bz = 0.05 * Math.sin(t * 1.3); rodArms(p, 0.07 + sh, 0.05 * heave, -0.28, 0.06 * Math.sin(t * 1.3), 0.92 + 0.16 * heave, -0.55); Object.assign(p.L, { x: -0.045, y: -0.1 + 0.05 * heave + Math.cos(c) * 0.045, z: -0.3 + Math.sin(c) * 0.045, dx: 0.9, dy: 0.25, dz: -0.2, ux: -0.2, uy: -0.25, uz: 1, g: 0.8 }); b.nx = -0.22 - 0.06 * heave; b.ny = 0.04; b.brow = -0.9; b.lid = 0.22; b.jaw = 0.2 + 0.15 * Math.max(0, heave); };
/** Look at this one! */
export const show: Move = (p, m) => { const b = p.b, e = up(m.t, 0, 0.35), t = m.t, br = Math.sin(m.T * 1.6), j = Math.exp(-t * 2.5) * Math.abs(Math.sin(t * 9)) * 0.06; stand(p, 0.13, 0.32); b.y += j; b.bx = 0.12 * e + br * 0.012; b.br = 0.8 + br * 0.3; b.x = 0.02 * Math.sin(t * 1.2); for (const s of S2) Object.assign(p.arm(s), { x: s * lerp(0.14, 0.15, e), y: lerp(-0.1, 0.13, e) + br * 0.006 + 0.01 * Math.sin(t * 3 + s), z: -0.34, qx: s, qy: -0.7, qz: 0.2, a: 1, dx: s * 0.5, dy: 0.3, dz: -0.8, ux: s * 0.55, uy: -0.75, uz: 0.35, g: -0.1 }); b.nx = 0.06; b.nz = 0.08 * Math.sin(t * 1.4); b.brow = 1; b.jaw = 0.42; };

/** Knees give way, the body topples back and settles. */
export const dead: Move = (p, m, k) => {
  const b = p.b, a = up(m.t, 0, 0.32), f = up(m.t, 0.2, 0.72), r = m.t > 0.7 ? Math.exp(-(m.t - 0.7) * 7) * Math.sin((m.t - 0.7) * 20) * 0.05 : 0; b.y = lerp(0, -0.3, a) + lerp(0, -0.45, f) + r; b.z = 0.42 * f; b.hx = 1.5 * f - 0.12 * a * (1 - f); b.bx = -0.2 * a * (1 - f) + r; b.by = 0.12 * f; k.torso(p); for (const s of S2) { const g = s > 0 ? 0.05 : 0.42; plant(p, s, s * 0.12, -0.05, 0.3); const o = { ...p.leg(s) }; k.kick(p, s, g * 0.9 + 0.05, 0.14, g * 1.7 + 0.08, -0.5); const l = p.leg(s); for (const q of ['x', 'y', 'z', 'p', 'w', 'a', 'k'] as const) l[q] = lerp(o[q], l[q], f); k.swing(p, s, lerp(0.4, 0.03, f), lerp(0.3, s > 0 ? 1.2 : 0.7, f), lerp(0.9, 0.12, f), 0); p.arm(s).g = -0.3; } b.nx = -0.3 * a * (1 - f) + 0.05 * f; b.ny = 0.45 * f; b.lid = up(m.t, 0.35, 0.8); b.jaw = 0.3 * a;
};
/** Back on your feet: sit, kneel, rise. */
export const GETUP = 1.15;
export const getup: Move = (p, m, k) => { const t = m.t / GETUP, b = p.b, a = up(t, 0.05, 0.5), u = up(t, 0.45, 1); b.y = lerp(lerp(-0.75, -0.42, a), -0.016, u); b.z = lerp(lerp(0.42, 0.1, a), 0, u); b.hx = lerp(lerp(1.5, -0.25, a), 0, u); b.bx = -0.35 * pulse(t, 0.1, 0.5, 0.6, 1); k.torso(p); for (const s of S2) { k.kick(p, s, 0.35, 0.12, 0.5, -0.5); const l = p.leg(s), o = { ...l }; plant(p, s, s * 0.11, s > 0 ? 0.2 * (1 - u) : -0.14 * (1 - u), 0.2, s > 0 ? -0.9 * (1 - u) : 0); for (const q of ['x', 'y', 'z', 'p', 'w', 'a', 'k'] as const) l[q] = lerp(o[q], l[q], a); l.y = Math.max(l.y, 0.1); k.swing(p, s, lerp(-0.6, 0.5, a) * (1 - u), 0.3, 0.5, 0); } b.nx = -b.hx * 0.3 * (1 - a) - 0.1; b.lid = 1 - a; };

// ───────────── sword ─────────────
/** Three cuts: down across the body, back across, and a heavy chop. Rows: time, hand x y z, blade x y z, body turn and bend, step, crouch. Hand and blade are relative to the chest. */
export const CUTS: { K: number[][]; len: number; from: number; to: number }[] = [
  { len: 0.62, from: 0.09, to: 0.3, K: [[0, 0.27, -0.05, -0.26, 0.1, 0.6, -0.75, 0, 0, 0, 0], [0.07, 0.37, 0.33, 0.0, 0.45, 0.7, 0.5, -0.5, 0.1, -0.05, 0], [0.12, 0.35, 0.36, -0.17, 0.5, 0.85, -0.1, -0.42, 0.06, 0.04, 0.02], [0.18, 0.08, 0.14, -0.47, -0.1, 0.15, -1, 0.1, -0.1, 0.14, 0.06], [0.25, -0.27, -0.1, -0.32, -0.9, -0.4, -0.3, 0.6, -0.2, 0.16, 0.08], [0.36, -0.3, -0.13, -0.22, -0.85, -0.5, 0.2, 0.62, -0.18, 0.12, 0.06], [0.62, 0.24, -0.06, -0.27, 0.1, 0.6, -0.75, 0, 0, 0, 0]] },
  { len: 0.62, from: 0.08, to: 0.28, K: [[0, -0.22, -0.04, -0.28, -0.7, 0.1, -0.4, 0.3, 0, 0.06, 0.04], [0.06, -0.33, 0.1, -0.13, -0.7, 0.3, 0.6, 0.62, 0, 0, 0.05], [0.12, -0.24, 0.12, -0.34, -0.85, 0.15, -0.3, 0.4, -0.02, 0.06, 0.06], [0.17, 0.06, 0.1, -0.5, 0.05, 0.05, -1, -0.05, -0.06, 0.13, 0.07], [0.23, 0.42, 0.1, -0.27, 0.92, 0, -0.3, -0.52, -0.06, 0.14, 0.06], [0.35, 0.44, 0.08, -0.12, 0.85, 0.05, 0.35, -0.58, -0.04, 0.1, 0.04], [0.62, 0.27, -0.05, -0.26, 0.1, 0.6, -0.75, 0, 0, 0, 0]] },
  { len: 0.85, from: 0.14, to: 0.36, K: [[0, 0.27, -0.05, -0.26, 0.1, 0.6, -0.75, 0, 0, 0, 0], [0.1, 0.24, 0.45, 0.0, 0.1, 0.75, 0.6, -0.25, 0.2, -0.06, -0.02], [0.17, 0.2, 0.52, 0.02, 0.05, 0.3, 0.95, -0.28, 0.24, 0, -0.03], [0.24, 0.13, 0.42, -0.34, 0.02, 0.7, -0.6, -0.05, 0, 0.14, 0.03], [0.3, 0.06, 0.0, -0.5, 0, -0.3, -0.95, 0.12, -0.34, 0.26, 0.14], [0.38, 0.04, -0.22, -0.4, 0, -0.75, -0.65, 0.16, -0.46, 0.27, 0.17], [0.52, 0.05, -0.22, -0.38, 0, -0.7, -0.7, 0.14, -0.42, 0.24, 0.15], [0.85, 0.27, -0.05, -0.26, 0.1, 0.6, -0.75, 0, 0, 0, 0]] },
  { len: 0.6, from: 9, to: 9, K: [[0, 0.27, -0.05, -0.26, 0.1, 0.6, -0.75, 0, 0, 0, 0], [0.09, 0.3, 0.02, 0.04, 0.05, 0.1, -1, -0.6, 0.05, -0.05, 0.07], [0.17, 0.08, 0.1, -0.56, 0, 0.03, -1, 0.38, -0.2, 0.3, 0.13], [0.28, 0.08, 0.1, -0.56, 0, 0.02, -1, 0.4, -0.22, 0.32, 0.14], [0.6, 0.27, -0.05, -0.26, 0.1, 0.6, -0.75, 0, 0, 0, 0]] },
  { len: 0.64, from: 0.1, to: 0.3, K: [[0, -0.2, -0.16, -0.28, -0.7, -0.4, -0.4, 0.5, -0.1, 0.05, 0.08], [0.08, -0.25, -0.33, -0.14, -0.6, -0.75, 0.1, 0.65, -0.18, 0.04, 0.13], [0.15, 0.0, -0.08, -0.5, -0.1, -0.15, -1, 0.12, -0.06, 0.15, 0.06], [0.21, 0.33, 0.3, -0.32, 0.6, 0.7, -0.35, -0.45, 0.1, 0.15, 0], [0.33, 0.37, 0.43, -0.1, 0.45, 0.88, 0.2, -0.52, 0.13, 0.1, -0.02], [0.64, 0.27, -0.05, -0.26, 0.1, 0.6, -0.75, 0, 0, 0, 0]] },
  { len: 0.84, from: 0.14, to: 0.38, K: [[0, 0.27, -0.05, -0.26, 0.1, 0.6, -0.75, 0, 0, 0, 0], [0.13, 0.42, 0.06, 0.1, 0.85, 0.05, 0.5, -1.05, 0, 0, 0.1], [0.2, 0.32, 0.05, -0.4, 0.7, 0, -0.7, -0.35, -0.05, 0.13, 0.13], [0.27, -0.06, 0.04, -0.52, -0.35, 0, -0.95, 0.55, -0.08, 0.17, 0.13], [0.36, -0.4, 0.03, -0.18, -0.95, 0.05, 0.3, 1.15, -0.04, 0.13, 0.09], [0.5, -0.38, 0.0, -0.14, -0.9, 0.1, 0.35, 1.1, -0.03, 0.1, 0.06], [0.84, 0.27, -0.05, -0.26, 0.1, 0.6, -0.75, 0, 0, 0, 0]] },
  { len: 0.78, from: 9, to: 9, K: [[0, 0.27, -0.05, -0.26, 0.1, 0.6, -0.75, 0, 0, 0, 0], [0.08, 0.32, 0.08, 0.08, 0.05, 0.05, -1, -0.75, 0.05, 0, 0.1], [0.16, 0.04, 0.12, -0.6, 0, 0, -1, 0.5, -0.34, 0.5, 0.24], [0.38, 0.04, 0.12, -0.6, 0, 0, -1, 0.52, -0.36, 0.52, 0.25], [0.78, 0.27, -0.05, -0.26, 0.1, 0.6, -0.75, 0, 0, 0, 0]] },
  { len: 0.86, from: 0.12, to: 0.34, K: [[0, 0.24, 0.3, -0.1, 0.1, 0.8, 0.2, -0.1, 0.15, 0, 0], [0.1, 0.12, 0.55, 0.02, 0.02, 0.3, 0.95, -0.1, 0.3, 0, -0.03], [0.19, 0.08, 0.3, -0.45, 0, 0.3, -0.95, 0.02, -0.1, 0.14, 0.06], [0.26, 0.04, -0.2, -0.44, 0, -0.75, -0.65, 0.08, -0.55, 0.28, 0.3], [0.5, 0.04, -0.24, -0.4, 0, -0.8, -0.6, 0.08, -0.55, 0.26, 0.3], [0.86, 0.27, -0.05, -0.26, 0.1, 0.6, -0.75, 0, 0, 0, 0]] },
];
/** Blade across the body, the left hand behind it, weight low. */
export const block: Move = (p, m, k) => {
  const b = p.b, s = Math.sin(m.T * 2.3) * 0.006, still = 1 - smooth(0.4, 1.2, m.v); loco(p, m, k); if (still > 0) { const a = { ...p.FL }, c = { ...p.FR }; plant(p, -1, -0.15, -0.16, 0.3); plant(p, 1, 0.16, 0.2, 0.6); for (const n of ['x', 'y', 'z', 'p', 'w'] as const) { p.FL[n] = lerp(a[n], p.FL[n], still); p.FR[n] = lerp(c[n], p.FR[n], still); } }
  b.y -= 0.08; b.by += 0.28; b.bx -= 0.1; b.ny = -(b.hy + b.by) * 0.9; b.nx += 0.06; b.brow = -0.8; b.sr = 0.03; b.sl = 0.03;
  Object.assign(p.R, { x: 0.22, y: 0.09 + s, z: -0.36, qx: 0.9, qy: -0.5, qz: 0.3, a: 1, dx: -0.88, dy: 0.46, dz: -0.18, ux: 0, uy: 0, uz: 0, g: 1 }); Object.assign(p.L, { x: -0.23, y: 0.29 + s, z: -0.36, qx: -0.9, qy: -0.5, qz: 0.2, a: 0, g: 0.1, wx: -0.7 });
};
export const cut = (i: number): Move => (p, m, k) => {
  const C = CUTS[i % CUTS.length], q = [...keys(C.K, m.t, out)], b = p.b, still = 1 - smooth(0.4, 1.2, m.v); loco(p, m, k); if (still > 0) { const a = { ...p.FL }, c = { ...p.FR }; plant(p, -1, -0.12, 0.16, 0.45, q[8] > 0.1 ? -0.5 : 0); plant(p, 1, 0.13, -0.05 - q[8] * 1.3, 0.1); for (const n of ['x', 'y', 'z', 'p', 'w'] as const) { p.FL[n] = lerp(a[n], p.FL[n], still); p.FR[n] = lerp(c[n], p.FR[n], still); } }
  b.by = b.by * 0.3 + q[6] * 0.75; b.hy = b.hy * 0.5 + q[6] * 0.3; b.bx += q[7]; b.z -= q[8] * 0.7 * still; b.y -= q[9]; Object.assign(p.R, { x: q[0], y: q[1], z: q[2], qx: 0.9, qy: -0.35, qz: 0.5, a: 1, dx: q[3], dy: q[4], dz: q[5], ux: 0, uy: 0, uz: 0, g: 1 }); k.swing(p, -1, 0.2 - q[6] * 0.7, 0.75, 1.0, 0.3); p.L.g = -0.4; b.ny = -(b.hy + b.by) * 0.85; b.nx = -(b.hx + b.bx) * 0.7; b.brow = -1; b.jaw = pulse(m.t, 0.05, 0.14, 0.26, 0.4) * 0.55; b.sr = 0.02;
};
/** Nudge for a bump, a landing or a hit. */
export function absorb(p: Pose, m: Mood, hurt: number) { const b = p.b; if (m.land > 0) { b.y -= m.land * 0.17; b.bx -= m.land * 0.28; b.nx += m.land * 0.16; for (const s of S2) { p.leg(s).k += m.land * 0.35; } } if (hurt > 0) { b.bx += hurt * 0.3; b.nx -= hurt * 0.35; b.lid = Math.max(b.lid, hurt); b.jaw = Math.max(b.jaw, hurt * 0.7); } }
