import { clamp, hyp } from '../core/math';
import { balls, count, girthOf, offHulls, type Post } from '../sim/solid';
import type { Game } from '../game';
import type { Body } from './physics';

const ME = 0.3, YIELD = 0.8;
/** People, drowned sailors and beasts take up room: one walks round them, not through them. Friends give way to somebody who insists. */
export class Elbows {
  private L: Post[] = []; private press = new Map<string, number>(); private t = 0; private folk: Post[] = [];
  constructor(private g: Game) {}
  /** Before a step: takes away the speed that would end inside somebody, and frees whoever already is. */
  walk(b: Body, space: number, dt: number) {
    const g = this.g, L = this.L; L.length = 0;
    for (const m of g.mobs) if (m.space === space) { const r = girthOf(m); if (r && hyp(m.x - b.x, m.z - b.z) < r + 3) L.push({ x: m.x, y: m.y - (m.type === 'v' && m.v === 6 ? 1.5 : 0), z: m.z, r, h: r > 1 ? 3.2 : 1.7 }); }
    const d = g.mate; if (d.space === space && d.y > -50 && g.view.jonah?.root.visible && hyp(d.x - b.x, d.z - b.z) < 3) L.push({ x: d.x, y: d.y, z: d.z, r: 0.32, h: 1.7, soft: 'jonah' });
    for (const h of g.hired) if (g.ships.some((q) => q.id === space && !q.team) && hyp(h.x - b.x, h.z - b.z) < 3) L.push({ x: h.x, y: h.y, z: h.z, r: 0.3, h: 1.7, soft: 'h' + h.n });
    for (const p of g.players.values()) if (p.id !== g.me && !p.dead && p.space === space && p.st !== 'fin' && hyp(p.x - b.x, p.z - b.z) < 3) L.push({ x: p.x, y: p.y, z: p.z, r: 0.3, h: 1.7, soft: 'p' + p.id });
    if (!space) { this.t -= dt; if (this.t < 0) { this.t = 0.1; this.folk.length = 0; g.view.folk.posts(b.x, b.z, 4, this.folk); } L.push(...this.folk); }
    for (const [k, v] of this.press) if (v < 0) this.press.set(k, Math.min(0, v + dt));
    for (const q of L) {
      const key = q.soft, dx = b.x - q.x, dz = b.z - q.z, l = hyp(dx, dz), R = ME + q.r; if (b.y > q.y + q.h - 0.25 || b.y + 1.6 < q.y || l > R + 1) continue;
      const nx = l > 0.02 ? dx / l : 1, nz = l > 0.02 ? dz / l : 0, v = b.vx * nx + b.vz * nz, gap = l - R; // along n: away from the other one
      if (key) { const w = this.press.get(key) ?? 0; if (w < 0) continue; if (v < -0.02 && gap < 0.08) { if (w + dt > YIELD) { this.press.set(key, -1); continue; } this.press.set(key, w + dt); } else if (w > 0) this.press.set(key, Math.max(0.0001, w - dt)); }
      const most = gap > 0 ? -gap / Math.max(dt, 0.001) : clamp(-gap * 9, 0, q.r > 1 ? 9 : 3.5); if (v < most) { b.vx += nx * (most - v); b.vz += nz * (most - v); }
    }
  }
  /** In the water: round the hull, and round whatever swims there. */
  swim(b: Body) {
    const g = this.g; offHulls(g.ships, b, 0.75, 0.42);
    for (const m of g.mobs) { if (!'smwfkv'.includes(m.type) || hyp(m.x - b.x, m.z - b.z) > 28) continue; const B = balls(m), n = count(); for (let i = 0; i < n; i++) { const q = B[i], dx = b.x - q.x, dy = b.y + 0.8 - q.y, dz = b.z - q.z, l = Math.hypot(dx, dy, dz), R = q.r + 0.35; if (l >= R || l < 0.01) continue; const k = Math.min(R - l, 0.4) / l; b.x += dx * k; b.y += dy * k; b.z += dz * k; } }
  }
}
