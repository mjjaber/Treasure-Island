import { clamp, damp, fx, fz } from '../core/math';
import { rage, waveHeight } from '../world/waves';
import { ShipS, spec } from './types';

/** How the water lies under a hull: mean height, slope along the ship (bow up = positive pitch) and across it. */
export interface Lie { h: number; p: number; r: number; }
export function lie(s: ShipS, t: number, o: Lie): Lie {
  const sp = spec(s), f0 = fx(s.yaw), f1 = fz(s.yaw), r0 = Math.cos(s.yaw), r1 = -Math.sin(s.yaw), a = sp.L * 0.36, b = sp.B * 0.42;
  const bow = waveHeight(s.x + f0 * a, s.z + f1 * a, t), stern = waveHeight(s.x - f0 * a, s.z - f1 * a, t), left = waveHeight(s.x - r0 * b, s.z - r1 * b, t), right = waveHeight(s.x + r0 * b, s.z + r1 * b, t);
  o.h = (bow + stern + left + right) / 4; o.p = Math.atan((bow - stern) / (2 * a)); o.r = Math.atan((right - left) / (2 * b)); return o;
}

interface State { on: boolean; h: number; p: number; r: number; fh: number; fp: number; fr: number; vy: number; vp: number; vr: number; dy: number; dp: number; dr: number; rage: number; air: number; }
const states = new WeakMap<ShipS, State>(), L: Lie = { h: 0, p: 0, r: 0 };
const state = (s: ShipS) => { let q = states.get(s); if (!q) states.set(s, (q = { on: false, h: 0, p: 0, r: 0, fh: 0, fp: 0, fr: 0, vy: 0, vp: 0, vr: 0, dy: 0, dp: 0, dr: 0, rage: 0, air: 0 })); return q; };

/**
 * Floats a hull (host). It is a weight on springs: buoyancy pulls it to the water under it, and it knows how fast that
 * water rises. A wave can push it up hard, but only its weight brings it down, so a ship that sails over a steep crest
 * hangs for a moment and then drops into the trough. (The weight grows with height above the water: ships do not fly.)
 * `sag`, `dip` and `heel` are the resting offsets from flooding, sinking, speed and wind.
 */
export function floatShip(s: ShipS, t: number, dt: number, sag: number, dip: number, heel: number): { slope: number; side: number; rage: number; slam: number } {
  const q = state(s); lie(s, t, L); const ty = L.h + sag, tp = L.p * 0.9 + dip, tr = L.r * 0.62 + heel; q.rage = rage(s.x, s.z, t);
  const jump = Math.abs(ty - q.h) > 6 * (1 + q.rage); // teleported, or the first step
  if (!q.on || jump) { q.on = true; q.fh = q.fp = q.fr = 0; q.vy = q.vp = q.vr = 0; if (jump && Math.abs(s.y - ty) > 6) { s.y = ty; s.pitch = tp; s.roll = tr; } }
  else { const k = 1 / dt; const R = (v: number, m: number) => clamp(v * k, -m, m); q.fh = damp(q.fh, R(ty - q.h, 9.5), 7, dt); q.fp = damp(q.fp, R(tp - q.p, 0.9), 6, dt); q.fr = damp(q.fr, R(tr - q.r, 0.9), 5, dt); }
  q.h = ty; q.p = tp; q.r = tr;
  const fall = q.vy - q.fh, above = s.y - ty;
  const ay = Math.max(-9.8 - 7 * Math.max(0, above - 0.7), 15 * (ty - s.y) + 6.2 * (q.fh - q.vy)); q.vy += ay * dt; s.y += q.vy * dt;
  q.vp += (20 * (tp - s.pitch) + 6.4 * (q.fp - q.vp)) * dt; s.pitch += q.vp * dt; q.vr += (11 * (tr - s.roll) + 4 * (q.fr - q.vr)) * dt; s.roll += q.vr * dt;
  s.pitch = clamp(s.pitch, -1.2, 1.2); s.roll = clamp(s.roll, -0.95, 0.95);
  // dropping back onto the water after a crest
  let slam = 0; if (above > 0.5) q.air = Math.max(q.air, above); else if (q.air > 0 && above < 0.15) { if (fall < -2.2) slam = clamp(-fall / 7, 0.2, 1); q.air = 0; }
  q.dy = s.y - L.h; q.dp = s.pitch - L.p; q.dr = s.roll - L.r;
  return { slope: L.p, side: L.r, rage: q.rage, slam };
}
/** Offsets from the water under the ship. Crews send these instead of heights: a fast tall wave leaves no room for network delay. */
export const offsets = (s: ShipS): [number, number, number] => { const q = state(s); return [q.dy, q.dp, q.dr]; };
/** Floats a hull on a friend's device: the same wave, plus the offsets that the host sent. */
export function followShip(s: ShipS, t: number, dt: number, dy: number, dp: number, dr: number) {
  const q = state(s); if (!q.on) { q.on = true; q.dy = dy; q.dp = dp; q.dr = dr; } q.dy = damp(q.dy, dy, 7, dt); q.dp = damp(q.dp, dp, 7, dt); q.dr = damp(q.dr, dr, 7, dt);
  lie(s, t, L); s.y = L.h + q.dy; s.pitch = L.p + q.dp; s.roll = L.r + q.dr; q.rage = rage(s.x, s.z, t);
}
/** Storm waves around this ship, for sounds, spray and sea legs. */
export const rageOf = (s: ShipS) => states.get(s)?.rage ?? 0;
