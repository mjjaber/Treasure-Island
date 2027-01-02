import { drift, Pose, Solver } from '../motion';
import { grip, loco, mixArm, Mood, plant, play, stand, wave } from '../moves';
import type { Side } from '../rig';
import { lerp, sat, smooth, TAU } from '../../core/math';

/**
 * What people on land do all day: work, mend, drink, doze and gossip. Same rules as moves.ts: every habit sets a whole pose
 * from the mood, and never keeps anything between frames.
 *
 * Seated habits sit on a seat `wheel` metres high (the number given to Character.update); the body stands on the seat's middle.
 */
type Move = (p: Pose, m: Mood, k: Solver) => void;
const S2: Side[] = [-1, 1], fr = (x: number) => x - Math.floor(x), ease = (x: number) => x * x * (3 - 2 * x), pulse = (t: number, a: number, b: number, c: number, d: number) => smooth(a, b, t) * (1 - smooth(c, d, t));
/** A hand that holds something level: fingers ahead, thumb up. */
const hand = (p: Pose, s: Side, x: number, y: number, z: number, o: Partial<Pose['L']> = {}) => Object.assign(p.arm(s), { x, y, z, qx: s * 0.8, qy: -0.6, qz: 0.3, a: 1, dx: 0, dy: 1, dz: 0, ux: s * 0.35, uy: -0.1, uz: 1, g: 0.5, bs: 0 }, o);
/** Palm down on a table or a knee. */
const flat = (p: Pose, s: Side, x: number, y: number, z: number, o: Partial<Pose['L']> = {}) => hand(p, s, x, y, z, { dx: -s, dy: 0.1, dz: -0.2, ux: s * 0.15, uy: 0.25, uz: 1, g: -0.45, ...o });
/** Head over the work, with a look around now and then. */
const mind = (p: Pose, m: Mood, down: number, yaw = 0) => { const b = p.b, up = smooth(0.35, 0.75, drift(m.T * 0.42, m.seed * 2.3 + 5)); b.nx = -(b.hx + b.bx) * 0.8 - down * (1 - up) + m.look * 0.6; b.ny = -(b.hy + b.by) * 0.9 + yaw * (1 - up) + up * 0.5 * drift(m.T * 0.3, m.seed * 4); b.nz = -(b.hz + b.bz) * 0.75; b.ey = -0.12 * (1 - up); b.lid = 0.22 * (1 - up); };
/** Hands that help with the talking: open palms, one after the other, and sometimes both at once. */
function gesture(p: Pose, m: Mood, busy: Side | 0 = 0) {
  const e = m.say ?? 0; if (e < 0.01) return; const t = m.T, a = t * 0.83 + m.seed * 3;
  for (const s of S2) { if (s === busy) continue; const w = e * smooth(-0.1, 0.45, Math.sin(a + (s > 0 ? 0 : 2.3)) + 0.25 * Math.sin(a * 2.7)), beat = Math.sin(t * 5.3 + s) * 0.03 + Math.max(0, Math.sin(t * 2.65 + s * 0.4)) * 0.05; if (w > 0.01) mixArm(p, s, w, () => hand(p, s, s * (0.24 + 0.05 * Math.sin(t * 1.3 + s)), -0.1 + beat, -0.27 - beat * 0.5, { dx: s * 0.9, dy: 0.35, dz: -0.2, ux: -s * 0.25, uy: -0.35, uz: 1, g: -0.35, bs: 0 })); }
  p.b.nx += e * 0.05 * Math.sin(t * 2.65); p.b.nz += e * 0.05 * Math.sin(t * 1.4); p.b.bx += e * 0.02 * Math.sin(t * 2.65 + 0.5); p.b.by += e * 0.05 * Math.sin(t * 0.9);
}

// ───────────── sitting ─────────────
function seated(p: Pose, m: Mood, k: Solver, lean = 0.1, feet = 0.4) {
  const b = p.b, h = m.wheel || 0.45, br = Math.sin(m.T * 1.25 + m.seed), q = 0.03 * drift(m.T * 0.25, m.seed); b.y = h + 0.105 - 0.86; b.z = 0.03; b.hx = 0.1 - lean * 0.45; b.bx = -lean * 0.75 + br * 0.012; b.by = q; b.hz = q * 0.5; b.br = br; k.torso(p);
  const side = Math.sin(m.seed * 9) * 0.05; for (const s of S2) { plant(p, s, s * (0.13 + 0.02 * Math.sin(m.seed * 5)), -feet + s * side, 0.16); p.leg(s).k = 0.16; }
  for (const s of S2) flat(p, s, s * 0.15, b.y + 0.965, -0.29, { bs: 1, g: 0.05 });
}
const sitting = (lean: number, arms: Move, feet?: number): Move => (p, m, k) => { seated(p, m, k, lean, feet); mind(p, m, 0.1); arms(p, m, k); };
/** Arms of a standing move on a seated body. */
const borrowed = new Pose(); const borrow = (f: Move): Move => (p, m, k) => { f(borrowed.clear(), m, k); Object.assign(p.L, borrowed.L); Object.assign(p.R, borrowed.R); p.b.jaw = borrowed.b.jaw; p.b.brow = borrowed.b.brow; k.torso(p); };

/** Mug in the right hand: rests it low, and lifts it to the mouth every now and then. `low`: where it rests, seen from the chest. */
function drink(p: Pose, m: Mood, low: number) {
  const cyc = 8.5 + (m.seed % 1) * 4, t = fr(m.T / cyc + m.seed) * cyc, e = pulse(t, 0.2, 1.1, 2.3, 3.2) * (1 - (m.say ?? 0)), tip = pulse(t, 0.95, 1.5, 2.0, 2.4) * e;
  hand(p, 1, lerp(0.17, 0.045, e), lerp(low, 0.315, e), lerp(-0.27, -0.235, e), { dx: lerp(0.05, -0.15, e), dy: 1 - 0.25 * tip, dz: 0.75 * tip, ux: 0.7, uy: -0.25, uz: 0.9, g: 0.8, qy: lerp(-0.7, -0.35, e) }); p.b.nx += 0.2 * tip - 0.05 * e; p.b.jaw = 0.12 * tip; p.b.lid = Math.max(p.b.lid, 0.45 * tip); p.b.ny *= 1 - e * 0.8;
  if (t > 3.1 && t < 4.4) p.b.sm += 0.5 * pulse(t, 3.1, 3.4, 4, 4.4); // that was good
}
/** Somebody with a pipe: takes it by the bowl now and then, draws on it and looks pleased. Smokers have no mug, the pipe would be in its way. */
const puffing: Move = (p, m) => {
  const cyc = 10 + (m.seed % 1) * 5, t = fr(m.T / cyc + m.seed) * cyc, e = pulse(t, 0.2, 1.1, 4.2, 5.2) * (1 - (m.say ?? 0)), draw = pulse(t, 1.4, 1.9, 2.5, 3.1) * e;
  mixArm(p, 1, e, () => hand(p, 1, 0.085, 0.262, -0.205, { dx: -0.1, dy: 0.95, dz: 0.3, ux: 0.75, uy: -0.2, uz: 0.6, g: 0.72, qx: 0.75, qy: -0.75 })); p.b.nx -= 0.05 * e; p.b.ny *= 1 - e * 0.6; p.b.lid = Math.max(p.b.lid, 0.4 * draw); if (t > 3 && t < 5) p.b.sm += 0.35 * pulse(t, 3, 3.5, 4.4, 5);
};
const needles: Move = (p, m) => { const t = m.T * 7.5, c = Math.sin(t), pull = Math.max(0, Math.sin(m.T * 0.9 + m.seed)) ** 20; for (const s of S2) hand(p, s, s * (0.075 + 0.006 * c * s) + (s > 0 ? pull * 0.05 : 0), -0.15 + 0.012 * c * s + (s > 0 ? pull * 0.05 : 0), -0.29 + 0.01 * Math.cos(t) * s, { dx: -s * 0.55, dy: 0.5, dz: -0.65, ux: s * 0.55, uy: -0.35, uz: 0.8, g: 0.85 }); p.b.nx -= 0.24; p.b.lid = Math.max(p.b.lid, 0.25); p.b.by += 0.02 * Math.sin(m.T * 0.9); };
const netmaking: Move = (p, m) => { const a = m.T * 2.1, w = 0.6 + 0.4 * Math.sin(m.T * 0.6), pull = smooth(0.2, 1, Math.sin(a)); hand(p, -1, -0.15, -0.13, -0.33, { g: 0.85, dx: 0.4, dy: 0.9 }); hand(p, 1, 0.05 + 0.1 * w * Math.cos(a), -0.15 + 0.13 * w * pull, -0.33 - 0.03 * Math.sin(a), { g: 0.9, dx: -0.5, dy: 0.5, dz: -0.6 }); p.b.nx -= 0.2; p.b.ny += 0.06 * Math.cos(a); p.b.by += 0.04 * Math.cos(a); };
const angling: Move = (p, m) => { const t = m.T, bob = 0.02 * Math.sin(t * 1.1) + 0.05 * Math.max(0, Math.sin(t * 0.43 + m.seed)) ** 10, l = Math.hypot(0.55 + bob, 0.83), y = (0.55 + bob) / l, z = -0.83 / l; hand(p, 1, 0.07, -0.17, -0.31, { dx: 0, dy: y, dz: z, ux: 0.3, uy: 0.2, uz: 1, g: 1 }); hand(p, -1, 0.055, -0.17 - y * 0.15, -0.31 - z * 0.15, { dx: 0, dy: y, dz: z, ux: -0.6, uy: 0.1, uz: 1, g: 0.95 }); p.b.nx -= 0.08; p.b.lid = Math.max(p.b.lid, 0.18); };

/** Flat on the back in a hammock, one hand behind the head. `wheel`: height of the cloth. */
const snooze: Move = (p, m, k) => { const b = p.b, br = Math.sin(m.T * 0.95), h = m.wheel || 0.6; b.y = h + 0.12 - 0.9; b.hx = 1.42; b.bx = -0.34 + 0.02 * br; b.br = 1.2 + 2 * br; b.nx = -0.28; b.ny = 0.22; b.lid = 1; b.jaw = 0.1 + 0.1 * Math.max(0, br); b.sm = 0.4; k.torso(p); k.kick(p, -1, 0.66, -0.02, 0.16, -0.75); k.kick(p, 1, 0.56, -0.03, 0.04, -0.8); p.FL.a = p.FR.a = 0; hand(p, 1, 0.14, 0.39, 0.13, { qx: 0.55, qy: 0.4, qz: -0.9, a: 1, dx: 0, dy: 0.4, dz: 1, ux: 1, uy: 0.2, uz: 0, g: -0.4 }); flat(p, -1, -0.04, -0.2, -0.165 - 0.012 * br, { qx: -0.5, qy: -0.6, qz: -0.45, ux: -1, uy: 0.1, uz: 0.1, dx: 0, dy: 1, dz: -0.1, g: -0.3 }); };

// ───────────── standing ─────────────
/** At a counter about 95 cm high, half a step behind it. */
const TOP = 0.95;
const counter = (arms: Move, lean: number, down: number): Move => (p, m, k) => { const b = p.b, br = Math.sin(m.T * 1.3 + m.seed), sh = drift(m.T * 0.23, m.seed); stand(p, 0.12, 0.25); b.x = 0.03 * sh; b.hz = 0.03 * sh; b.hx = -lean * 0.35; b.bx = -lean * 0.65 + 0.01 * br; b.z = 0.04 + lean * 0.15; b.br = br; k.torso(p); mind(p, m, down); arms(p, m, k); gesture(p, m, m.held ? 1 : 0); };
const writing: Move = (p, m) => { const c = fr(m.T / 5.2 + m.seed), dip = pulse(c, 0.86, 0.9, 0.94, 0.99), x = lerp(-0.07, 0.09, c < 0.86 ? c / 0.86 : 1 - (c - 0.86) / 0.14), j = (1 - dip) * (1 - smooth(0.82, 0.86, c)); hand(p, 1, x + 0.06 + dip * 0.13 + 0.007 * j * Math.sin(m.T * 13), TOP + 0.085 + dip * 0.12 * Math.sin(Math.PI * sat((c - 0.86) / 0.13)) + 0.008 * j * Math.sin(m.T * 17), -0.5 + dip * 0.04, { bs: 1, dx: 0.35, dy: 0.72, dz: 0.55, ux: 0.55, uy: 0.15, uz: 0.85, g: 0.9 }); flat(p, -1, -0.2, TOP + 0.05, -0.46, { bs: 1, dx: 0.8, dy: 0.05, dz: -0.6, ux: -0.6, uy: 0.35, uz: 0.8 }); p.b.ny += (x - 0.02) * -1.1; };
const planing: Move = (p, m) => { const c = fr(m.T / 1.5), go = c < 0.55 ? ease(c / 0.55) : 1 - ease((c - 0.55) / 0.45), lift = c < 0.55 ? 0 : Math.sin(((c - 0.55) / 0.45) * Math.PI) * 0.035, x = lerp(0.24, -0.16, go), b = p.b; b.by += lerp(-0.2, 0.28, go); b.bz += lerp(-0.04, 0.05, go); b.x += lerp(0.04, -0.05, go); b.y -= 0.03; for (const s of S2) hand(p, s, x + s * 0.085, TOP + 0.105 + lift, -0.47 - s * 0.02, { bs: 1, dx: -0.3 * s, dy: 1, dz: 0, ux: s * 0.75, uy: 0.45, uz: 0.8, g: 0.9, qy: -0.2, qx: s }); b.ny -= b.by * 0.4; };
const rubbing: Move = (p, m) => { const a = m.T * 6.5, on = smooth(-0.55, -0.25, Math.sin(m.T * 0.52 + m.seed)), up = 1 - on; hand(p, -1, -0.075, -0.13 + up * 0.17, -0.27 - up * 0.05, { g: 0.55, dx: 0.3, dy: 1, dz: -0.2 }); hand(p, 1, 0.07 + 0.022 * on * Math.cos(a), -0.12 + up * 0.15 + 0.03 * on * Math.sin(a), -0.275 - up * 0.05, { g: 0.35, dx: -0.3, dy: 1, dz: -0.1 }); p.b.nx += up * 0.34; /* held up to the light */ p.b.nz += up * 0.08; p.b.brow += up * 0.5; };
const garment: Move = (p, m) => { const a = drift(m.T * 0.7, m.seed), up = smooth(-0.2, 0.4, Math.sin(m.T * 0.45 + m.seed)); for (const s of S2) hand(p, s, s * (0.2 - 0.015 * a), lerp(-0.1, 0.06, up) + s * 0.03 * a, -0.36 + s * 0.05 * a, { dx: -s * 0.35, dy: 1, dz: -0.1, g: 0.95 }); p.b.by += 0.12 * a; p.b.nx += 0.2 * up - 0.05; p.b.nz += 0.12 * a; p.b.brow += 0.4 * up; };
const shell: Move = (p, m) => { const t = fr(m.T / 9 + m.seed), e = pulse(t, 0.1, 0.24, 0.62, 0.74), a = m.T * 0.9; hand(p, 1, lerp(0.07, 0.165, e), lerp(-0.1, 0.37, e), lerp(-0.3, -0.05, e), { dx: lerp(-0.6, -0.2, e), dy: lerp(0.5, 0.95, e), dz: lerp(-0.5, 0.1, e), ux: lerp(0.5, 0.9, e), uy: lerp(-0.2, -0.45, e), uz: lerp(0.9, 0.15, e), g: 0.55, qx: 1, qy: -0.5, qz: 0 }); hand(p, -1, lerp(-0.06, -0.12, e), lerp(-0.14, -0.19, e), -0.27, { g: -0.1, dx: -0.7, dy: 0.5 }); p.b.nz -= 0.2 * e; p.b.nx += 0.16 * e; p.b.lid = Math.max(p.b.lid, 0.95 * e); p.b.sm += 0.35 * e; p.b.by += 0.05 * Math.sin(a) * e; };

/** Broom: three strokes, a step, and a rest on the handle with a look at the sea. */
const SHAFT = 1.2;
const sweep: Move = (p, m, k) => {
  const b = p.b, cyc = 15 + (m.seed % 1) * 6, rest = Math.max(m.say ?? 0, pulse(fr(m.T / cyc + m.seed) * cyc, 0, 0.9, 4.5, 5.4)), c = fr(m.T / 1.35), go = c < 0.5 ? ease(c * 2) : 1 - ease(c * 2 - 1), lift = c < 0.5 ? 0 : Math.sin((c - 0.5) * TAU) * 0.07, w = 1 - rest, tw = lerp(0.32, -0.3, go);
  stand(p, 0.13, 0.25); b.hx = -0.07 * w; b.bx = -0.2 * w; b.by = tw * 0.9 * w; b.hy = tw * 0.35 * w; b.x = (0.04 - 0.07 * go) * w; b.br = Math.sin(m.T * 1.3); k.torso(p);
  const rx = lerp(0.12 - tw * 0.05, 0.11, rest), ry = lerp(1.1, 1.14, rest), rz = lerp(-0.22, -0.25, rest); let dx = lerp(-tw * 0.95, 0.02, rest), dy = -(ry - 0.03 - lift * w) / SHAFT, dz = -Math.sqrt(Math.max(0.01, 1 - dy * dy - dx * dx)); const l = Math.hypot(dx, dy, dz); dx /= l; dy /= l; dz /= l; const q = lerp(0.27, -0.02, rest);
  hand(p, 1, rx, ry, rz, { bs: 1, dx, dy, dz, ux: 0.55, uy: 0.25, uz: 0.9, g: 1 }); hand(p, -1, rx + dx * q - 0.02 * rest, ry + dy * q + 0.05 * rest, rz + dz * q, { bs: 1, dx, dy, dz, ux: -0.7, uy: 0.4, uz: 0.6, g: 0.95, qx: -1, qy: -0.2 }); mind(p, m, 0.28 * w, 0); gesture(p, m, 1);
};
/** Long strokes with a brush on something in front, then a step back to squint at it. */
const paint: Move = (p, m, k) => { const b = p.b, t = m.T, look = pulse(fr(t / 11 + m.seed) * 11, 0, 0.8, 2.4, 3.2), u = Math.sin(t * 2.2), x = 0.16 + 0.1 * Math.sin(t * 0.55); stand(p, 0.14, 0.2); b.hx = -0.1 * (1 - look) + 0.05 * look; b.bx = -0.16 * (1 - look) + 0.06 * look; b.by = 0.12 * u * 0.4; b.y -= 0.05; k.torso(p); hand(p, 1, lerp(x, 0.24, look), lerp(0.86 + 0.16 * u, 0.98, look), lerp(-0.5, -0.3, look), { bs: 1, dx: -0.15, dy: 0.25 - 0.45 * u * (1 - look), dz: -0.9, ux: 0.5, uy: 0.25, uz: 0.8, g: 0.95 }); k.swing(p, -1, 0.1, 0.16, 0.5, 0.3); mind(p, m, 0.25 * (1 - look)); b.nz += 0.18 * look; b.lid = Math.max(b.lid, 0.35 * look); gesture(p, m, 1); };
/** Standing about with company. A mug, if there is one, gets its share of attention. */
const chat: Move = (p, m, k) => { const q = drift(m.T * 0.3, m.seed * 1.7), e = smooth(-0.1, 0.35, Math.sin(m.seed * 7)); loco(p, m, k); stand(p, 0.12, 0.3); p.b.x = 0.045 * q; p.b.hz = -0.05 * q; p.b.bz = 0.04 * q; k.torso(p); if (m.held === 'mug') drink(p, m, -0.13); else grip(p, m, k); if (m.held !== 'ledger') mixArm(p, -1, e, () => Object.assign(p.L, { x: -0.185, y: -0.215, z: -0.03, qx: -1, qy: -0.1, qz: 0.55, a: 0.9, dx: 0.35, dy: -0.55, dz: -0.6, ux: -0.8, uy: 0.35, uz: 0.35, g: 0.5, bs: 0 })); mind(p, m, 0); gesture(p, m, m.held ? 1 : 0); };
/** The harbourmaster counts what comes ashore: a line in the book, a look over the ships. */
const tally: Move = (p, m, k) => { chat(p, m, k); const t = fr(m.T / 7 + m.seed), w = pulse(t, 0.05, 0.15, 0.55, 0.65) * (1 - (m.say ?? 0)); mixArm(p, 1, w, () => hand(p, 1, 0.05 + 0.03 * Math.sin(m.T * 1.7), 0.035 + 0.006 * Math.sin(m.T * 15), -0.285, { dx: -0.3, dy: 0.85, dz: 0.35, ux: 0.7, uy: 0.1, uz: 0.8, g: 0.85 })); p.b.nx -= 0.3 * w; p.b.lid = Math.max(p.b.lid, 0.3 * w); p.b.ny += (1 - w) * 0.4 * drift(m.T * 0.35, m.seed); };

/** Against a post, one boot crossed over the other, arms folded, one eye on the sea. Breaks the fold to talk. */
const lean: Move = (p, m, k) => {
  const b = p.b, br = Math.sin(m.T * 1.15 + m.seed), q = drift(m.T * 0.2, m.seed), e = m.say ?? 0; b.hx = 0.1; b.bx = 0.05 + br * 0.01; b.z = 0.07; b.y = -0.03; b.x = 0.02; b.hz = 0.05; b.bz = -0.03; b.by = 0.06 * q; b.br = br; plant(p, -1, -0.07, -0.13, 0.15); plant(p, 1, -0.13, -0.27, -0.1, 0.5); k.torso(p);
  hand(p, -1, 0.115, -0.02 + br * 0.004, -0.205, { dx: 0.1, dy: 1, dz: 0.1, ux: -1, uy: -0.12, uz: 0.25, g: 0.45, qx: -0.8, qy: -0.75, qz: 0.1 }); hand(p, 1, -0.125, 0.015 + br * 0.004, -0.245, { dx: -0.1, dy: 1, dz: 0.1, ux: 1, uy: -0.16, uz: 0.25, g: 0.4, qx: 0.8, qy: -0.75, qz: 0.1 });
  mind(p, m, 0.02, 0.35 * q); if (e > 0.01) mixArm(p, 1, e, () => hand(p, 1, 0.25, -0.08 + 0.03 * Math.sin(m.T * 5), -0.27, { dx: 0.9, dy: 0.35, dz: -0.2, ux: -0.25, uy: -0.35, uz: 1, g: -0.35 })); b.sm += 0.15;
};

const talkative = (f: Move, busy: Side | 0 = 0): Move => (p, m, k) => { f(p, m, k); gesture(p, m, busy); };
/** Name, move, seconds to get into it. Put into the table of actions in character.ts. */
export const HABITS: Record<string, { f: Move; in: number }> = {
  rest: { f: talkative(sitting(0.16, () => {})), in: 0.5 }, sip: { f: talkative(sitting(0.12, (p, m) => drink(p, m, -0.16)), 1), in: 0.5 }, puff: { f: talkative(sitting(0.12, puffing)), in: 0.5 }, smoke: { f: (p, m, k) => { chat(p, m, k); puffing(p, m, k); }, in: 0.4 }, knit: { f: talkative(sitting(0.16, needles)), in: 0.5 }, mend: { f: talkative(sitting(0.26, netmaking)), in: 0.5 }, angle: { f: talkative(sitting(0.14, angling), 1), in: 0.5 },
  tune: { f: sitting(0.06, borrow(play)), in: 0.5 }, hail: { f: sitting(0.02, borrow(wave)), in: 0.35 }, snooze: { f: snooze, in: 0.5 },
  write: { f: counter(writing, 0.42, 0.34), in: 0.4 }, plane: { f: counter(planing, 0.34, 0.3), in: 0.4 }, rub: { f: counter(rubbing, 0.06, 0.3), in: 0.4 }, garment: { f: counter(garment, 0.04, 0.05), in: 0.4 }, shell: { f: counter(shell, 0.05, 0.12), in: 0.4 },
  sweep: { f: sweep, in: 0.4 }, paint: { f: paint, in: 0.4 }, chat: { f: chat, in: 0.4 }, tally: { f: tally, in: 0.4 }, lean: { f: lean, in: 0.45 },
};
