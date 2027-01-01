import { hyp, TAU } from '../core/math';
import { Rng } from '../core/rng';
import { dayNumber, Waters } from './angling';
import { deepsNear } from './deep';
import { DIVES } from './layout';
import { ground } from './world';

export interface Coin { id: string; x: number; y: number; z: number; r: number; worth: number; }
/** Coins you have picked up, this voyage. They are your own: everybody in the crew finds their own. */
export const got = new Set<string>(); let memoK = '', memoL: Coin[] = [];
/** Loose coins on the sea floor near a place, new ones every day. */
export function coinsNear(x: number, z: number, e: Waters, R: number): Coin[] {
  const D = ((e.almanac ?? 0) % 9973) * 31 + dayNumber(e.t), k = `${D}:${Math.round(x / 6)}:${Math.round(z / 6)}:${R}:${got.size}`; if (k === memoK) return memoL; memoK = k; const out: Coin[] = [];
  const strew = (key: string, cx: number, cz: number, n: number, r0: number, r1: number) => { if (hyp(cx - x, cz - z) > R + r1 + 6) return; const r = new Rng(D * 977 + key.split('').reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7)); let a = r.range(0, TAU), d = r.range(r0, r1); for (let i = 0; i < n; i++) { a += r.range(0.12, 0.5) * (8 / (d + 3)); d = Math.min(r1, Math.max(r0, d + r.range(-1.6, 1.6))); const px = cx + Math.cos(a) * d, pz = cz + Math.sin(a) * d, id = `${D}${key}${i}`, q = r.next(); if (got.has(id) || hyp(px - x, pz - z) > R) continue; const y = ground(px, pz); if (y < -2) out.push({ id, x: px, y, z: pz, r: q, worth: q > 0.94 ? 25 : q > 0.7 ? 8 : 4 }); } };
  DIVES.forEach((d, i) => strew('w' + i, d.x, d.z, 26, 9, 24)); for (const q of deepsNear(x, z, 64)) strew('d' + q.id, q.x, q.z, q.k === 'hoard' ? 30 : q.k === 'chest' ? 7 : 3, q.k === 'hoard' ? 3.5 : 1.6, q.k === 'hoard' ? 15 : 7); return (memoL = out);
}
