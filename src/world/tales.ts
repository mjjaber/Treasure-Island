import { fx, fz, hyp } from '../core/math';
import { deeps } from './deep';
import { folkHomes } from './folk';
import { lampAt } from './isles/ninth';
import { DIVES } from './layout';
import { ground, Island, islands } from './world';

/** A story told in chapters, played by the whole crew. The host keeps the place in `env.tale`. */
export interface Chapter { title: string; text: string; /** what it says when the chapter begins: speaker and words */ say?: [string, string][]; }
/** Chapters of The Ninth Lamp, by number. */
export const LENS = 0, WICK = 1, SPARK = 2, LIGHT = 3, CLIMB = 4, FIGHT = 5, KINDLE = 6, LIT = 7;
export const NINTH_LAMP: Chapter[] = [
  { title: 'The glass', text: 'The lens went down with the Patient Anna. Dive beside the wreck.', say: [['The keeper', 'The glass first. It was on its way to be polished when the Patient Anna found a rock.']] },
  { title: 'The wick', text: 'Ysolde’s people are on Candlewood. Find the cairn with the blue lantern.', say: [['', 'The glass is whole. It looks at you, a little.']] },
  { title: 'The spark', text: 'Old Sellin at the Sunken Choir remembers the lamp. Ask about it.', say: [['', 'The wick is dry. It smells of honey and smoke.']] },
  { title: 'The light in the storm', text: 'Take your ship out to open water, away from every shore.', say: [['Old Sellin', 'Go where there is nothing. She will find you. She always finds them.']] },
  { title: 'The dark lamp', text: 'Land on the rock. Climb to the lamp room and set the glass.', say: [['', 'The little light ties up at the rock, and goes out.']] },
  { title: 'They saw the glint', text: 'Orrin Vane and his crew are coming up the rock. Hold it.', say: [['Orrin Vane', 'Who told you that you could? I put that out. It stays out!']] },
  { title: 'The ninth lamp', text: 'Climb up and light it.', say: [['Orrin Vane', 'My brother was aboard. I never knew. Until the morning, I never knew.']] },
  { title: 'The ninth lamp burns', text: '', say: [] },
];
const isle = (n: string) => islands.find((i) => i.name === n)!;
export const ninth = (): Island => isle('The Ninth Lamp');
export interface Spot3 { x: number; y: number; z: number; }
let places: { lens: Spot3; wick: Spot3; sellin: Spot3; lamp: Spot3; cove: Spot3; foot: Spot3 } | null = null;
/** Where the tale happens. Needs the finished world. */
export function talePlaces() {
  if (places) return places; const q = DIVES[0], flat = (x: number, z: number) => Math.abs(ground(x + 1, z) - ground(x - 1, z)) + Math.abs(ground(x, z + 1) - ground(x, z - 1)); let lens = { x: q.x, z: q.z }, b = 1e9;
  // on the open sand beside the wreck, away from clams and chests
  for (let k = 0; k < 40; k++) { const a = q.yaw - 1.6 + (k % 8) * 0.12, r = 11 + Math.floor(k / 8) * 1.5, x = q.x + fx(a) * r, z = q.z + fz(a) * r, near = Math.min(...deeps().map((d) => hyp(d.x - x, d.z - z))), v = flat(x, z) + (near < 5 ? 5 : 0) + k * 0.01; if (v < b) { b = v; lens = { x, z }; } }
  const c = isle('Candlewood'), D = [...c.digs].sort((p, r) => flat(p.x, p.z) - flat(r.x, r.z))[0] ?? c, n = ninth(), at = (x: number, z: number) => ({ x, z, y: ground(x, z) }), m = n.sites.find((s) => s.k === 'mooring')!;
  return (places = { lens: at(lens.x, lens.z), wick: at(D.x, D.z), sellin: folkHomes()[2], lamp: lampAt(n), cove: at(m.x - 6.5, m.z - 11), foot: at(n.x - 3.5, n.z - 5.5) });
}
/** A way for a ship from here to there around islands and shallows, as points 45 m apart. */
export function seaWay(x0: number, z0: number, x1: number, z1: number): { x: number; z: number }[] {
  const C = 45, R = 27, W = R * 2 + 1, k = (x: number, z: number) => (Math.max(-R, Math.min(R, Math.round(z / C))) + R) * W + Math.max(-R, Math.min(R, Math.round(x / C))) + R, X = (i: number) => ((i % W) - R) * C, Z = (i: number) => (Math.floor(i / W) - R) * C, end = k(x1, z1), start = k(x0, z0);
  const cost = (i: number) => { const x = X(i), z = Z(i); let c = 1; for (const q of islands) { const d = hyp(q.x - x, q.z - z) - q.r; if (d < 110 && !(q.hidden && i === end)) c += d < 25 ? 60 : ((110 - d) / 85) * 5; } return c; };
  const D = new Float32Array(W * W).fill(1e9), from = new Int32Array(W * W).fill(-1), open = new Set([start]); D[start] = 0;
  while (open.size) { let a = -1; for (const i of open) if (a < 0 || D[i] < D[a]) a = i; open.delete(a); if (a === end) break; const ax = a % W, az = Math.floor(a / W); for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) { const nx = ax + u, nz = az + v, n = nz * W + nx; if ((!u && !v) || nx < 0 || nz < 0 || nx >= W || nz >= W) continue; const d = D[a] + Math.hypot(u, v) * cost(n); if (d < D[n] - 1e-4) { D[n] = d; from[n] = a; open.add(n); } } }
  const L: { x: number; z: number }[] = [{ x: x1, z: z1 }]; for (let i = from[end]; i >= 0 && i !== start; i = from[i]) L.unshift({ x: X(i), z: Z(i) }); return L;
}
