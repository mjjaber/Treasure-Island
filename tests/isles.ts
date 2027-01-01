/** Checks on what makes each island its own: everything can be reached on foot (or by swimming), and nothing is broken. */
import { LOOT } from '../src/render/items';
import { DEEDS } from '../src/player/deeds';
import { groundAt } from '../src/player/steps';
import { ISLES } from '../src/world/isle';
import { ground, Island, islands, solidsNear } from '../src/world/world';

interface Kit { ok: (c: unknown, m: string) => void; test: (n: string, f: () => void) => void; }
/** Every place a pirate can get to from the water: for each square metre, the heights one can stand at. */
export function reach(i: Island) {
  const R = Math.ceil(i.r * 1.45), W = R * 2 + 1, at: number[][] = Array.from({ length: W * W }, () => []), todo: [number, number, number][] = [], zones = i.zones;
  const tops = (x: number, z: number) => { const g = ground(x, z), L = [g]; for (const s of solidsNear(x, z)) { const dx = x - s.x, dz = z - s.z, on = s.hw === 0 ? Math.hypot(dx, dz) < s.hd : Math.abs(dx * s.c - dz * s.s) < s.hw && Math.abs(dx * s.s + dz * s.c) < s.hd; if (on && s.y1 > g) L.push(s.y1); } return L.filter((y) => !solidsNear(x, z).some((s) => { const dx = x - s.x, dz = z - s.z, on = s.hw === 0 ? Math.hypot(dx, dz) < s.hd + 0.3 : Math.abs(dx * s.c - dz * s.s) < s.hw + 0.3 && Math.abs(dx * s.s + dz * s.c) < s.hd + 0.3; return on && s.y0 < y + 1.65 && s.y1 > y + 0.5; })); };
  const cache = new Map<number, number[]>(), T = (a: number, b: number) => { const k = b * W + a; let v = cache.get(k); if (!v) { v = tops(i.x + a - R, i.z + b - R); cache.set(k, v); } return v; };
  const visit = (a: number, b: number, y: number) => { const l = at[b * W + a]; if (l.some((q) => Math.abs(q - y) < 0.2)) return; l.push(y); todo.push([a, b, y]); };
  for (let k = 0; k < W; k++) for (const [a, b] of [[k, 0], [k, W - 1], [0, k], [W - 1, k]]) visit(a, b, Math.min(0, ground(i.x + a - R, i.z + b - R)));
  while (todo.length) { const [a, b, y] = todo.pop()!, x = i.x + a - R, z = i.z + b - R; let up = y < -0.9 ? 0.4 - y : 1.16; for (const q of zones) if (Math.hypot(q.x - x, q.z - z) < q.r + 1 && y > q.y0 - 1 && y < q.y1) { if (q.k === 'lift') up = Math.max(up, q.y1 - y); if (q.k === 'bounce') up = Math.max(up, (q.p * q.p) / 34); } for (let c = -1; c <= 1; c++) for (let d = -1; d <= 1; d++) { const e = a + c, f = b + d; if ((!c && !d) || e < 0 || f < 0 || e >= W || f >= W) continue; for (const h of T(e, f)) if (h - y < up * (c && d ? 1.35 : 1)) visit(e, f, h); } }
  /** Can somebody stand (or swim) within `r` of here? */
  return (x: number, y: number, z: number, r: number, tall: number) => { const a0 = Math.round(x - i.x + R), b0 = Math.round(z - i.z + R), n = Math.ceil(r); for (let b = b0 - n; b <= b0 + n; b++) for (let a = a0 - n; a <= a0 + n; a++) { if (a < 0 || b < 0 || a >= W || b >= W || Math.hypot(a - R + i.x - x, b - R + i.z - z) > Math.max(r, 0.75)) continue; for (const h of at[b * W + a]) if (Math.abs(h - y) < tall || (h < -1 && y < 1 && y > h - 1)) return true; } return false; };
}
export function isleTests({ ok, test }: Kit) {
  for (const i of islands) { if (!ISLES[i.name]) continue; test(`${i.name}: every place can be found and used`, () => {
    const can = reach(i), ids = new Set<string>(); ok(ISLES[i.name].line.length > 8 && ISLES[i.name].line.length < 90, 'a line for the arrival banner');
    for (const s of i.sights) { ok(!ids.has(s.id), `two sights called ${s.id}`); ids.add(s.id); ok(s.name.length < 34 && s.text.length < 120, `${s.id}: name or text too long`); ok(can(s.x, s.y, s.z, s.r - 0.5, Math.max(5, s.r * 0.7)), `cannot reach the sight "${s.name}" at ${Math.round(s.x - i.x)}, ${s.y.toFixed(1)}, ${Math.round(s.z - i.z)}`); }
    for (const s of i.spots) { ok(DEEDS[s.deed], `nothing happens: ${s.deed}`); ok(s.label.length < 26, `label too long: ${s.label}`); ok(can(s.x, s.y, s.z, s.r - 0.3, 2.5), `cannot reach "${s.label}" at ${Math.round(s.x - i.x)}, ${s.y.toFixed(1)}, ${Math.round(s.z - i.z)}`); }
    for (const s of i.secrets) { ok(LOOT[s.loot], `no such loot: ${s.loot}`); ok(can(s.x, s.y, s.z, 2, 2.4), `cannot reach the secret at ${Math.round(s.x - i.x)}, ${s.y.toFixed(1)}, ${Math.round(s.z - i.z)}`); }
    for (const s of [...i.sites, ...i.zones, ...i.lanterns]) ok([s.x, s.z].every(Number.isFinite), 'a place without a place'); for (const s of i.zones) if (s.k === 'lift') ok(s.p < 5 || s.p >= 6, `a lift of ${s.p} m/s is neither a ladder (below 5) nor strong enough to carry anybody (6 and more)`); ok(i.solids.length < 900, `${i.solids.length} solids`); for (const d of i.digs) ok(can(d.x, ground(d.x, d.z), d.z, 2, 2), `cannot reach a dig spot at ${Math.round(d.x - i.x)}, ${Math.round(d.z - i.z)}`);
  }); }
  test('every ground has its own footsteps', () => { for (const i of islands) { if (i.dock) { const d = i.dock, x = d.x + d.dx * 5, z = d.z + d.dz * 5; ok(groundAt(x, 2.25, z, 0) === 'wood', `${i.name}: the pier is ${groundAt(x, 2.25, z, 0)}`); } const y = ground(i.x, i.z), k = groundAt(i.x, y, i.z, 0), want = { bar: 'sand', fort: 'gravel', volcano: 'ash' }[i.type as string]; if (want) ok(k === want, `${i.name}: ${k}`); } });
}
