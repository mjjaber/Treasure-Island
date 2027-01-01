import { MPose, MerRig, TAIL } from './rig';
import { drift } from '../motion';
import type { Side } from '../rig';
import { clamp, lerp, sat, smooth } from '../../core/math';

/**
 * What the Reefborn do. Every move fills a pose from scratch, 60 times a second; merfolk.ts glides from one to the next.
 * Hands are given from the chest joint in metres: +x to their right, +y up, -z forward (shoulders are at y = 0.18, eyes at 0.43).
 */
export interface MerMood { /** seconds since the action began, and since birth */ t: number; T: number; seed: number; /** speed, turning speed (rad/s), climbing speed */ v: number; turn: number; vy: number; /** phase of the swimming wave, radians */ ph: number; /** who (0 scout, 1 warden, 2 singer, 3 gatherer) */ who: number; shy: number; tempo: number; /** nose up or down while swimming, radians */ pitch: number; /** carried thing is at hand */ armed: boolean; }
export type Move = (p: MPose, m: MerMood, k: MerRig) => void;
const S2: Side[] = [-1, 1], sin = Math.sin, cos = Math.cos, fr = (x: number) => x - Math.floor(x), up = (t: number, a: number, b: number) => smooth(a, b, t), pulse = (t: number, a: number, b: number, c: number, d: number) => smooth(a, b, t) * (1 - smooth(c, d, t));

/** A hand at a place, given from the chest. D: way of the thumb, U: from the fingers to the wrist, g: -1 open .. 1 fist. */
const hand = (p: MPose, s: Side, x: number, y: number, z: number, D: [number, number, number], U: [number, number, number], g = -0.3, q: [number, number, number] = [0.6, -0.8, 0.3]) => Object.assign(p.p.arm(s), { x: s * x, y, z, qx: s * q[0], qy: q[1], qz: q[2], a: 1, dx: s * D[0], dy: D[1], dz: D[2], ux: s * U[0], uy: U[1], uz: U[2], g, bs: 0 });
/** Blend one arm from what it does to what `f` makes it do. */
const SPARE = new MPose();
const mixArm = (p: MPose, s: Side, t: number, f: () => void) => { if (t <= 0) return; const a = p.p.arm(s), o = SPARE.p.arm(s); Object.assign(o, a); f(); if (t >= 1) return; const n = { ...a }; Object.assign(a, o); for (const k of Object.keys(n) as (keyof typeof n)[]) a[k] += (n[k] - a[k]) * t; };
const palmUp = (s: number): [[number, number, number], [number, number, number]] => [[1, 0.1, 0.1], [0.15 * s, 0.1, 1]];

/** The wave that runs down the body: a = strength at the end of the tail, radians per bone. */
function wave(p: MPose, ph: number, a: number, lag = 0.7) { const b = p.p.b; for (let i = 0; i < TAIL; i++) p.f[i] += a * (0.3 + 0.7 * (i / (TAIL - 1))) * sin(ph - i * lag - 0.9); b.hx += a * 0.3 * sin(ph + 0.35); b.bx -= a * 0.36 * sin(ph + 0.1); b.nx += a * 0.14 * sin(ph - 0.3); b.y += a * 0.1 * sin(ph + 1.9); }

/** How the tail hangs at rest, bone by bone: forward, and to the right. Everybody has a line of their own. */
const LINE = [
  { f: [0.14, 0.2, 0.15, 0.0, -0.2, -0.36, -0.4, -0.3, -0.1], s: [0.0, 0.05, 0.09, 0.08, 0.02, -0.07, -0.12, -0.12, -0.06] },
  { f: [0.05, 0.1, 0.13, 0.1, -0.03, -0.17, -0.25, -0.24, -0.16], s: [0.0, -0.03, -0.05, -0.05, -0.02, 0.03, 0.06, 0.07, 0.05] },
  { f: [0.1, 0.17, 0.18, 0.1, -0.07, -0.26, -0.38, -0.34, -0.18], s: [0.03, 0.06, 0.06, 0.03, -0.03, -0.08, -0.1, -0.08, -0.03] },
  { f: [0.2, 0.25, 0.18, 0.02, -0.2, -0.36, -0.36, -0.22, 0.0], s: [-0.02, -0.06, -0.09, -0.08, -0.02, 0.06, 0.11, 0.12, 0.08] }];
/** Hanging in the water: the base of everything done on the spot. `still` 1 = hardly moves. */
function hover(p: MPose, m: MerMood, k: MerRig, still = 0) {
  const b = p.p.b, T = m.T * m.tempo, n = 1 - 0.55 * still, slow = T * 1.05 + m.seed; b.y += 0.028 * n * sin(slow); b.z += 0.02 * sin(T * 0.43 + m.seed); b.x += 0.02 * n * drift(T * 0.8, m.seed); b.hx = 0.03 + 0.03 * sin(slow - 0.7); b.bx = -0.03 + 0.02 * sin(slow); b.bz = 0.035 * drift(T, m.seed + 2); b.hz = 0.03 * drift(T * 0.9, m.seed + 4); b.br = sin(T * 1.5);
  const S = LINE[m.who] ?? LINE[0]; b.lid += [0.05, 0.15, 0.04, 0.08][m.who] ?? 0; for (let i = 0; i < TAIL; i++) { p.f[i] += S.f[i]; p.s[i] += S.s[i] + 0.035 * sin(T * 0.8 - i * 0.55 + m.seed) - m.turn * 0.05 * (i / TAIL); } wave(p, T * 2.0 + m.seed, 0.13 * n, 0.72); p.tw = 0.14 * sin(T * 0.6);
  p.flap = 0.5 * sin(T * 2.2 + 1) * n + 0.1; p.ears = 0.15 * sin(T * 0.7 + m.seed); b.hz += clamp(m.turn * 0.1, -0.25, 0.25);
  for (const s of S2) { const q = T * 1.25 + (s < 0 ? 0.5 : 0) + m.seed; k.swing(p.p, s, 0.22 + 0.14 * sin(q), 0.46 + 0.1 * cos(q), 0.62 + 0.12 * sin(q + 1), 0.25); const a = p.p.arm(s); a.g = -0.45 + 0.1 * sin(q); a.wx = 0.22 * cos(q); a.wz = 0.25 + 0.15 * sin(q + 0.8); }
  b.nx -= (b.hx + b.bx) * 0.7;
}
/** The thing that is always with them, when it is not being used. */
function keep(p: MPose, m: MerMood, t = 1) {
  if (!m.armed) { p.q.size = 0; return; } const T = m.T * m.tempo;
  if (m.who === 1) { p.q.hand = 1; mixArm(p, 1, t, () => hand(p, 1, 0.33, -0.1 + 0.02 * sin(T * 1.05), -0.19, [0.1, 1, -0.05 + 0.03 * sin(T * 0.7)], [0.1, 0.05, 1], 0.95)); }
  else if (m.who === 2) { Object.assign(p.q, { x: -0.12, y: -0.1, z: -0.25, rx: 0.12, ry: -0.5, rz: 0.16 }); mixArm(p, -1, t, () => hand(p, -1, 0.2, -0.12, -0.33, [0, 1, -0.2], [0.9, -0.1, 0.5], 0.5, [1, -0.6, 0.1])); }
  else if (m.who === 3) { Object.assign(p.q, { x: 0.4 + 0.05 * sin(T * 0.7), y: 0.34 + 0.06 * sin(T * 1.1), z: -0.3 + 0.05 * cos(T * 0.6), rx: 0.15 * sin(T * 0.8), ry: T * 0.2, rz: 0.15 * cos(T * 0.9) }); }
}

/** Resting; each of them in a way of their own. */
export const idle: Move = (p, m, k) => {
  hover(p, m, k); const b = p.p.b, T = m.T; keep(p, m); if (m.who === 0) { // never quite still: looks round, tilts her head
    const q = drift(T * 0.9, m.seed); b.ny += 0.5 * q; b.nz += 0.16 * drift(T * 0.7, 3); b.by += 0.15 * q; b.brow += 0.4; p.ears += 0.4; }
  else if (m.who === 1) { b.hx -= 0.02; b.bx += 0.05; b.nx += 0.03; mixArm(p, -1, 1, () => hand(p, -1, 0.24, -0.33, -0.02, [0.2, 0.3, -1], [1, 0.25, 0.1], 0.2, [1, 0.05, 0.35])); b.ny += 0.22 * drift(T * 0.45, m.seed); }
  else if (m.who === 2) { b.ny += 0.12 * drift(T * 0.5, 2); mixArm(p, 1, smooth(0.55, 0.9, sin(T * 0.21)), () => hand(p, 1, 0.05 + 0.02 * sin(T * 2), 0.05 + 0.06 * sin(T * 1.9), -0.27, [-0.2, 0.9, 0.2], [0.8, -0.35, 0.3], 0.1, [1, -0.7, 0])); b.bx -= 0.04; }
  else { b.nx -= 0.1; b.nz += 0.06; b.sl = b.sr = 0.012; const f = 0.012 * sin(T * 3.1); for (const s of S2) hand(p, s, 0.05 + 0.3 * f, -0.13 + s * f, -0.25, [0.35, 0.75, -0.1], [0.75, -0.3, 0.45], 0.45, [1, -0.5, 0.25]); b.ny += 0.2 * drift(T * 0.7, 8); b.ey -= 0.06; p.ears -= 0.3; }
};

/** Swimming, from a slow glide to full speed. The body leans into the water and a wave runs through all of it. */
const swimAs = (hurry: number, look = 0): Move => (p, m, k) => {
  const b = p.p.b, L = Math.max(smooth(0.2, 3.2, m.v), hurry), ph = m.ph, A = lerp(0.15, 0.3, L) * (1 + 0.25 * hurry); b.hx = lerp(-0.62, -1.36, L) + m.pitch * 0.85; b.bx = lerp(0.1, 0.2, L); b.nx = lerp(0.42, 0.98, L) - m.pitch * 0.25; b.lid = 0.1; b.br = sin(m.T * 1.9); for (let i = 0; i < TAIL; i++) { p.f[i] += lerp(-0.05, 0.015, L); p.s[i] += clamp(-m.turn * 0.07, -0.16, 0.16) * (0.4 + 0.6 * i / TAIL); } wave(p, ph, A); b.by = clamp(-m.turn * 0.16, -0.35, 0.35); b.ny = clamp(m.turn * 0.3, -0.5, 0.5); b.bz = clamp(m.turn * 0.12, -0.3, 0.3); p.tw = 0.1 * sin(ph * 0.5);
  p.flap = 0.25 * sin(ph - 1.2) - 0.5 * L; p.ears = -0.5 * L; b.ey += 0.12 * L;
  // hands: slow wide strokes at walking pace, close to the body when it goes fast
  const q = ph * 0.5, fast = Math.max(smooth(1.5, 2.6, m.v), hurry); for (const s of S2) { const st = fr(q / 6.283 + 0.02 * s), c = st < 0.45 ? smooth(0, 0.45, st) : 1 - smooth(0.45, 1, st), sweep = sin(st * 6.283); k.swing(p.p, s, lerp(0.15 + 1.75 * c, -0.14 - 0.05 * sin(ph - 0.5), fast), lerp(0.35 + 0.55 * Math.max(0, -sweep), 0.15 + 0.05 * sin(ph - 0.9), fast), lerp(0.5 + 0.55 * Math.max(0, sweep), 0.14, fast), lerp(0.35, 0, fast)); const a = p.p.arm(s); a.g = -0.4; a.wx = lerp(0.35 * sweep, -0.12 + 0.18 * sin(ph - 1.4), fast); a.wz = 0.1; }
  const T = m.T; if (m.armed) { if (m.who === 1) { p.q.hand = 1; mixArm(p, 1, 1, () => hand(p, 1, 0.27, -0.2 + 0.02 * sin(ph), -0.13, [0.03, 1, -0.06], [0.05, 0.1, 1], 0.95)); } else if (m.who === 2) Object.assign(p.q, { x: 0.02, y: -0.1, z: 0.19, rx: 0.1, ry: 0.1, rz: 0.55 }); else if (m.who === 3) Object.assign(p.q, { x: 0.36 + 0.04 * sin(T * 1.3), y: 0.1, z: 0.28 + 0.05 * sin(T * 1.7), rx: -1.15, ry: T * 0.3, rz: 0.1 * sin(T) }); } else p.q.size = 0;
  if (look) { // now and then a glance back: are you coming? One hand waves on
    const c = fr(m.t / 4.2), e = pulse(c, 0.06, 0.16, 0.42, 0.54); b.ny += e * 1.05; b.by += e * 0.42; b.nx -= e * 0.2; b.sm += e * 0.5; b.brow += e * 0.5; b.ex += e * 0.2; mixArm(p, -1, e, () => { const w = sin(m.t * 7); hand(p, -1, 0.5, 0.1 + 0.04 * w, 0.02, [-0.2, 1, 0], [-1, 0.1 - 0.2 * w, 0.1], -0.2 + 0.5 * w, [0.6, -0.5, 0.6]); }); p.glow = 1 + 0.4 * e; } };
export const swim = swimAs(0), lead = swimAs(0.45, 1);
/** Away! A tuck, a great beat of the tail, then arrow-straight. */
export const dart: Move = (p, m, k) => { swimAs(1)(p, m, k); const b = p.p.b, c = pulse(m.t, 0, 0.1, 0.12, 0.34); for (let i = 0; i < TAIL; i++) p.f[i] += c * 0.3; b.bx -= 0.5 * c; b.hx += 0.3 * c; b.lid = -0; b.wo += 0.8; b.sm -= 0.4; b.jaw = 0.12; p.ears = -1; p.flap = -1; p.glow = 0.35; };

/** Well met! */
export const greet: Move = (p, m, k) => {
  hover(p, m, k); keep(p, m); const b = p.p.b, t = m.t; b.sm += 0.5; b.brow += 0.5; p.ears = 0.8; p.glow = 1 + 0.6 * pulse(t, 0, 0.3, 1.2, 2.4);
  if (m.who === 0) { const e = pulse(t, 0, 0.25, 2.6, 3.1), w = sin(t * 9.5); mixArm(p, 1, e, () => hand(p, 1, 0.33 + 0.09 * w, 0.44 + 0.02 * cos(t * 19), -0.16, [-0.95, 0.35 * w, 0.1], [-0.4 * w, -1, 0.1], -0.9, [1, -0.5, 0.2])); b.bz += 0.1 * e; b.nz += -0.14 * e; b.jaw = 0.35 * e; b.sm += 0.5; b.y += 0.05 * Math.abs(sin(t * 4.7)) * e; for (let i = 3; i < TAIL; i++) p.s[i] += 0.09 * sin(t * 9 - i) * e; }
  else if (m.who === 1) { const e = pulse(t, 0, 0.35, 2.4, 3.1), n = pulse(t, 0.35, 0.9, 1.5, 2.3); mixArm(p, -1, e, () => hand(p, -1, -0.03, 0.04, -0.215, [0, 1, 0.1], [1, 0.02, 0.15], -0.2, [1, -0.3, 0.1])); b.bx -= 0.34 * n; b.nx -= 0.3 * n; b.lid = 0.55 * n; b.sm -= 0.2; }
  else if (m.who === 2) { const e = pulse(t, 0, 0.45, 2.3, 3.1), n = pulse(t, 0.3, 0.9, 1.4, 2.3); mixArm(p, 1, e, () => hand(p, 1, 0.5, 0.0 - 0.05 * n, -0.3, ...palmUp(0.5), -0.5, [0.6, -0.9, 0.3])); b.bx -= 0.26 * n; b.nx -= 0.16 * n; b.by -= 0.1 * e; b.lid = 0.4 * n; }
  else { const e = pulse(t, 0.25, 0.7, 2.5, 3.1), w = sin(t * 8); mixArm(p, 1, e, () => hand(p, 1, 0.16 + 0.03 * w, 0.13, -0.27, [-0.95, 0.2 * w, -0.1], [-0.15 * w, -1, 0.25], -0.5, [0.9, -0.8, 0.1])); mixArm(p, -1, 1, () => hand(p, -1, -0.02, 0.0, -0.24, [0.1, 0.9, 0], [0.9, -0.2, 0.3], 0.5, [1, -0.5, 0.2])); b.nx -= 0.16; b.nz += 0.14 * e; b.ny += 0.2 * (1 - e); b.sl = b.sr = 0.03; b.sm -= 0.15; p.ears = -0.2 + 0.6 * e; } };
/** Come along. */
export const beckon: Move = (p, m, k) => { hover(p, m, k); keep(p, m); const b = p.p.b, s: Side = m.who === 1 || m.who === 2 && m.armed ? (m.who === 1 ? -1 : 1) : 1, c = fr(m.t * 0.95), pull = c < 0.5 ? smooth(0, 0.5, c) : 1 - smooth(0.5, 1, c), e = up(m.t, 0, 0.3); mixArm(p, s, e, () => hand(p, s, lerp(0.3, 0.2, pull), lerp(0.1, 0.2, pull), lerp(-0.46, -0.26, pull), [0.9, 0.2 + 0.3 * pull, -0.2], [0.1, lerp(0.05, -0.8, pull), lerp(1, 0.5, pull)], lerp(-0.7, 0.75, pull), [1, -0.9, 0.3])); b.by += s * -0.16 + 0.05 * pull; b.hx += 0.05 * pull; b.nz -= s * 0.08 * pull; b.brow += 0.6; b.sm += 0.5; b.jaw = 0.1 * pull; p.ears = 0.6; p.glow = 1.2; for (let i = 5; i < TAIL; i++) p.f[i] += 0.1 * pull; };
/** Over there, below us! And a look back, to see whether you see. */
export const point: Move = (p, m, k) => { hover(p, m, k, 0.4); keep(p, m); const b = p.p.b, e = up(m.t, 0, 0.35), c = fr(m.t / 3.6), back = pulse(c, 0.45, 0.55, 0.85, 0.96), jab = 0.03 * Math.max(0, sin(m.t * 5.5)) * (1 - back), s: Side = m.who === 1 ? -1 : 1; b.hx -= 0.12 * e; mixArm(p, s, e, () => hand(p, s, 0.16, -0.03 - jab, -0.56 - jab, [-0.5, 0.85, -0.1], [0.05, 0.4, 1], -0.95, [1, -0.3, 0.2])); b.by += s * 0.2 * e; b.nx += lerp(-0.3, 0.08, back); b.ny += -s * back * 0.55; b.brow += 0.6 * back + 0.3; b.sm += 0.35 + 0.5 * back; b.jaw = 0.2 * pulse(c, 0.5, 0.58, 0.7, 0.8); p.ears = 0.7; p.glow = 1.25; };
/** With both hands: here, for you. */
export const offer: Move = (p, m, k) => { hover(p, m, k, 0.5); keep(p, m, 0.0); if (m.who === 1) p.q.hand = 0, Object.assign(p.q, { x: 0.3, y: -0.1, z: 0.12, rx: 0.05, rz: -0.12 }); if (m.who === 2) Object.assign(p.q, { x: 0.02, y: -0.1, z: 0.19, rx: 0.1, ry: 0.1, rz: 0.55 }); if (m.who === 3) Object.assign(p.q, { x: 0.0, y: 0.13 + 0.025 * sin(m.T * 1.7), z: -0.5 }); const b = p.p.b, e = up(m.t, 0, 0.5), r = pulse(m.t, 0.5, 1.0, 1.7, 2.4); for (const s of S2) mixArm(p, s, e, () => hand(p, s, 0.085, lerp(-0.02, 0.06, r), lerp(-0.32, -0.45, r), [0.85, 0.45, 0.05], [0.25, 0.05, 1], -0.1, [0.9, -0.9, 0.2])); b.bx -= 0.16 * r; b.nx += 0.08 - 0.15 * r; b.sm += 0.55; b.brow += 0.45; p.ears = 0.5; p.glow = 1.3; if (m.shy > 0.5) { b.nz += 0.12; b.ey -= 0.05; } };

/** Singing. The old one plays his harp to it; the others sing with their hands. */
export const sing: Move = (p, m, k) => {
  hover(p, m, k, 0.25); const b = p.p.b, t = m.t, T = t * 0.9, ph = sin(T * 1.05), e = up(t, 0, 0.6), vow = 0.5 + 0.5 * sin(T * 3.3 + 1.6 * sin(T * 0.9)), rest = smooth(-0.93, -0.75, sin(T * 1.05 + 0.6)); b.jaw = (0.28 + 0.5 * vow) * rest * e; b.sm += 0.15 + 0.3 * sin(T * 1.7) - 0.3 * vow; b.brow += 0.5 * ph * e + 0.3; b.wo += 0.35; b.lid = Math.max(b.lid, 0.35 + 0.35 * ph) * e; b.nx += 0.12 + 0.1 * ph; b.nz += 0.1 * sin(T * 0.52); b.by += 0.14 * sin(T * 0.52); b.bx += 0.05 * ph; b.br = 1.4 * ph; p.ears = 0.4 + 0.4 * ph; p.glow = 1.35 + 0.65 * vow;
  if (m.who === 2 && m.armed) { Object.assign(p.q, { x: -0.1, y: -0.08, z: -0.27, rx: 0.1, ry: -0.35, rz: 0.1 }); hand(p, -1, 0.21, -0.02, -0.35, [0, 1, -0.3], [0.95, -0.1, 0.4], 0.35, [1, -0.5, 0.1]); const c = fr(t * 0.62), pl = c < 0.62 ? c / 0.62 : 1 - (c - 0.62) / 0.38, tw = sin(t * 9) * (c < 0.62 ? 1 : 0), lift = c < 0.62 ? 0 : sin((c - 0.62) / 0.38 * 3.14); hand(p, 1, lerp(-0.13, 0.11, pl) + 0.1 * lift, lerp(0.07, -0.18, pl) + 0.12 * lift, -0.32 - 0.12 * lift, [-0.2, 0.95, -0.2], [0.85, -0.05, 0.5], -0.05 + 0.35 * tw, [1, -0.6, 0.15]); return; }
  keep(p, m, 1); for (const s of S2) { if (s > 0 && m.who === 1 && m.armed) continue; const q = sin(T * 1.05 + (s > 0 ? 0 : 1.1)), c = cos(T * 1.05 + (s > 0 ? 0 : 1.1)); mixArm(p, s, e, () => hand(p, s, 0.3 + 0.14 * q, 0.08 + 0.17 * q, -0.36 + 0.06 * q, [0.75, 0.55, 0.1], [0.15 + 0.3 * c, -0.25 - 0.4 * q, 0.85], -0.35 - 0.3 * q, [0.8, -0.9, 0.3])); } };
/** A laugh that shakes the whole body down to the fins. */
export const laugh: Move = (p, m, k) => { hover(p, m, k); keep(p, m); const b = p.p.b, t = m.t, e = up(t, 0, 0.25), h = Math.abs(sin(t * 7.5)) * (0.7 + 0.3 * sin(t * 1.3)); b.sm += 0.95 * e; b.jaw = (0.42 + 0.35 * h) * e; b.lid = Math.max(b.lid, 0.62 * e); b.brow += 0.6; b.nx += 0.2 * e + 0.05 * h; b.bx += 0.1 - 0.09 * h; b.hx += 0.06; b.sl = b.sr = 0.02 * h; b.br = h; p.ears = 0.7; p.glow = 1.2; if (!(m.who === 2 && m.armed)) mixArm(p, -1, e, () => hand(p, -1, 0.02, -0.16 - 0.01 * h, -0.25, [0, 1, 0], [1, 0, 0.2], 0, [1, -0.2, 0.2])); for (let i = 4; i < TAIL; i++) p.f[i] += 0.09 * sin(t * 7.5 - i * 0.6) * e; };
/** Afraid: small, tail drawn in, arms before the chest. */
export const fear: Move = (p, m, k) => { hover(p, m, k, 0.3); const b = p.p.b, e = up(m.t, 0, 0.25), sh = 0.006 * sin(m.T * 31) * e; if (m.who === 1) keep(p, m, 1); else keep(p, m, 0); b.hx -= 0.1; b.bx -= 0.28 * e; b.nx += 0.16; b.z += 0.12 * e; b.x += sh; b.sl = b.sr = 0.045 * e; b.wo += 1.1 * e; b.sm -= 0.5 * e; b.jaw = 0.1 * e; b.brow += 0.8 * e; b.lid = -0; for (let i = 0; i < TAIL; i++) p.f[i] += (i < 3 ? 0.24 : i < 6 ? -0.06 : -0.14) * e; for (const s of S2) { if (s > 0 && m.who === 1 && m.armed) continue; mixArm(p, s, e, () => hand(p, s, 0.07 + sh, 0.13 + 0.03 * s, -0.24, [-0.25, 0.3, 0.9], [0.45, -0.85, 0.1], 0.5, [0.9, -0.9, 0])); } p.ears = -1; p.flap = -0.6; p.glow = 0.3; };

/** On a rock, half out of the water: the tail bends at the hips, hangs over the edge and plays in the water. The root is where they sit. */
export const sit: Move = (p, m, k) => { const b = p.p.b, T = m.T, br = sin(T * 1.3); b.hx = 0.16; b.bx = -0.1 + 0.015 * br; b.br = br; b.by = 0.1; b.nx = 0.02; b.ny = 0.15 * drift(T * 0.5, m.seed); const F = [0.78, 0.55, 0.16, -0.22, -0.5, -0.42, -0.1, 0.12, 0.2]; for (let i = 0; i < TAIL; i++) { p.f[i] = F[i] + (i > 4 ? 0.09 * sin(T * 1.7 - i * 0.7) : 0); p.s[i] = 0.05 + (i > 4 ? 0.05 * sin(T * 0.9 - i * 0.5) : 0); } p.flap = -0.3 + 0.15 * sin(T); p.ears = 0.15 * sin(T * 0.8); keep(p, m); if (m.who === 3) { p.q.y = 0.12; }
  for (const s of S2) { if (m.armed && (m.who === 1 && s > 0 || m.who === 2 && s < 0)) continue; hand(p, s, 0.33, -0.34, s > 0 ? 0.1 : 0.03, [-0.1, 0.1, -1], [0.1, 1, 0.1], -0.55, [0.7, 0.1, 0.8]); } if (m.who === 1 && m.armed) hand(p, 1, 0.36, -0.06, -0.14, [0.05, 1, 0], [0.1, 0.05, 1], 0.95); };
/** Asleep: rolled up like a seahorse, lights going slowly up and down, hair drifting. */
export const sleep: Move = (p, m, k) => { const b = p.p.b, T = m.T, br = sin(T * 0.75); b.hx = -0.5 + 0.03 * br; b.hz = 0.42 + 0.06 * sin(T * 0.3); b.hy = 0.1 * sin(T * 0.23); b.y += 0.05 * sin(T * 0.4); b.bx = -0.3 - 0.03 * br; b.br = br * 1.3; b.nx = -0.32 + 0.03 * br; b.nz = 0.14; b.lid = 1; b.sm += 0.12; b.brow -= 0.1; const F = [0.42, 0.5, 0.46, 0.4, 0.36, 0.34, 0.32, 0.16, -0.12]; for (let i = 0; i < TAIL; i++) { p.f[i] = F[i] + 0.02 * sin(T * 0.75 - i * 0.4); p.s[i] = 0.07; } for (const s of S2) hand(p, s, -0.03 + 0.03 * s, -0.1 + 0.055 * s, -0.22 - 0.012 * s, [0, 1, 0.1], [1, -0.15, 0.3], 0.1, [1, -0.5, 0.3]); p.ears = -0.6; p.flap = -0.4; p.glow = 0.45 + 0.35 * br; if (m.armed) { if (m.who === 1) Object.assign(p.q, { x: 0.28, y: -0.1, z: 0.14, rx: 0.1, rz: -0.25 }); else if (m.who === 2) Object.assign(p.q, { x: 0.02, y: -0.1, z: 0.19, rx: 0.1, ry: 0.1, rz: 0.55 }); else Object.assign(p.q, { x: 0.3, y: 0.42 + 0.04 * sin(T * 0.6), z: -0.2 }); } else p.q.size = 0; void sat; void k; };
