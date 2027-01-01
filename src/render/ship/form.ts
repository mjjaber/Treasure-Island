import { clamp, lerp, sat, smooth } from '../../core/math';
import { halfW, railTop, ShipSpec } from '../../world/shipspec';
import type { V } from './forge';

export interface Side { x: number; z: number; }
/**
 * The curves of a ship's hull. Everything that touches the hull (planks, rails, ports, rigging, damage) asks this for
 * its place, so all parts fit together. The plan follows halfW and railTop from shipspec, which collision and the sea
 * (it is cut away inside the hull) also use.
 */
export class Form {
  H: number; s: ShipSpec; big: boolean;
  /** Places along the rail left open: the boarding gate and one notch for every gun. */
  gaps: { z0: number; z1: number; gate: boolean }[]; sill: number;
  constructor(s: ShipSpec) {
    this.s = s; this.H = s.L / 2; this.big = s.kind === 'brig'; this.sill = s.deckY + 0.4;
    const guns = [...new Set(s.cannons.map((c) => c.z))]; this.gaps = [{ z0: s.gateZ - 0.62, z1: s.gateZ + 0.62, gate: true }, ...guns.map((z) => ({ z0: z - 0.5, z1: z + 0.5, gate: false }))].sort((a, b) => a.z0 - b.z0);
  }
  /** 1 at the stem .. 0 a little before the middle. */
  bow(z: number) { return Math.max(0, 1 - (z / this.s.L + 0.5) / 0.46); }
  /** 0 past the middle .. 1 at the stern. */
  aft(z: number) { return Math.max(0, (z / this.s.L + 0.5 - 0.6) / 0.4); }
  /** Top of the bulwark, smooth (ignores the openings). */
  rail(z: number) { const s = this.s, k = this.bow(z), a = this.aft(z); return lerp(s.deckY, s.qdY, smooth(s.zq - 1.05, s.zq + 0.1, z)) + 0.9 + k * k * k * 1.1 + a * 0.25; }
  /** The sheer: where the planked hull ends and the bulwark begins. A long curve, high at both ends. */
  sheer(z: number) { const k = this.bow(z), a = this.aft(z); return this.s.deckY + 0.06 + k * k * k * 0.75 + a * a * 0.42; }
  keel(z: number) { const k = this.bow(z), a = this.aft(z); return -this.s.draft * (1 - 0.45 * Math.pow(k, 6)) * (1 - 0.22 * a * a); }
  /** Height where the hull is widest. */
  waist(z: number) { const k = this.bow(z), a = this.aft(z); return 0.22 + this.s.deckY * 0.3 + k * k * 0.75 + a * a * 0.3; }
  /** Half width and true z of the outer planking at station z, height y. */
  side(z: number, y: number, off = 0): Side {
    const k = this.bow(z), a = this.aft(z), b = halfW(this.s, z), w = this.waist(z), R = this.rail(z), K = this.keel(z), F = 1.05; let f: number, dz = 0;
    if (y >= w) { const t = sat((y - w) / (R - w)); f = F - 0.075 * Math.pow(t, 1.4) + k * k * 0.13 * t; }
    else { const q = sat((w - y) / (w - K)), full = Math.pow(1 - Math.pow(q, 2.4), 0.58), sharp = Math.pow(1 - Math.pow(q, 1.9), 0.78), run = Math.pow(1 - Math.pow(q, 2.3), 0.85); f = F * lerp(lerp(full, sharp, sat(k * k * 1.6)), run, a * a); }
    if (y > 0) dz -= k * k * k * k * (0.35 + 0.75 * this.s.L / 27) * Math.pow(y / R, 1.25); else { const q = y / K; dz += k * k * k * k * 1.7 * q * q; dz -= Math.pow(a, 5) * 0.5 * q * q; }
    if (y > 0.55) dz += a * a * a * 0.95 * Math.pow((y - 0.55) / (R - 0.55), 1.15);
    return { x: Math.max(0, b * f - off), z: z + dz };
  }
  /** Inner face of the bulwark and hold. */
  inner(z: number, y: number, t = 0.14): Side { const a = this.side(z, y); return { x: Math.max(0, a.x - t), z: a.z + this.bow(z) * t * 0.6 }; }
  /** Lining of the hold. It stays inside the line where the sea is cut away around the ship (see ocean.ts), so no water shows between the planks. */
  lining(z: number, y: number, off = 0): Side { const a = this.side(z, y), q = a.z + this.bow(z) * 0.1; return { x: Math.max(0, Math.min(a.x - 0.17, 0.885 * Math.sqrt(1 + clamp(y, -0.5, 0) / this.s.draft) * halfW(this.s, clamp(q, -this.H, this.H))) - off), z: q }; }
  pt(z: number, y: number, side: number, off = 0): V { const p = this.side(z, y); return [(p.x + off) * side, y, p.z]; }
  /** How far the stern boards bow out behind, across (-1..1) the ship. */
  swell(sx: number, y: number) { return (1 - sx * sx) * 0.32 * smooth(-0.1, 1.2, y) * (this.big ? 1.25 : 1); }
  /** Point on the stern boards. */
  stern(sx: number, y: number, off = 0): V { const p = this.side(this.H, y); return [p.x * sx, y, p.z + this.swell(sx, y) + off]; }
  /** Stations along the ship, closer together where the lines curve, always including the given ones. */
  stations(n: number, z0 = -this.H, z1 = this.H, extra: number[] = []) {
    const r: number[] = []; for (let i = 0; i <= n; i++) { const t = i / n, c = 0.5 - 0.5 * Math.cos(t * Math.PI); r.push(lerp(z0, z1, lerp(t, c, 0.55))); } for (const e of extra) if (e > z0 && e < z1) r.push(e);
    r.sort((a, b) => a - b); const keep = new Set(extra), o: number[] = []; for (const z of r) { const l = o[o.length - 1]; if (l !== undefined && z - l < 0.06) { if (keep.has(z) && z !== l) o[o.length - 1] = z; continue; } o.push(z); } return o;
  }
  gapAt(z: number) { return this.gaps.find((g) => z > g.z0 && z < g.z1); }
  /** Stretches of bulwark between the openings. */
  runs() { const r: [number, number][] = []; let a = -this.H; for (const g of this.gaps) { if (g.z0 - a > 0.05) r.push([a, g.z0]); a = g.z1; } r.push([a, this.H]); return r; }
}
export { clamp, lerp, sat, smooth, railTop, halfW };
