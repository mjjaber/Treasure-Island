/** Footsteps: every ground has its own, yours and everybody else's. */
import { sound, voices } from '../core/audio';
import { hyp } from '../core/math';
import { waveHeight } from '../world/waves';
import { ground, islandAt, solidsNear } from '../world/world';
import { foam } from '../render/foam';
import type { Game } from '../game';

export type Ground = 'wood' | 'stone' | 'sand' | 'grass' | 'ash' | 'gravel' | 'wade';
voices({
  's-wood': (v) => { v.tone(0, 'triangle', 118 + v.r * 34, 68, 0.1, 0.07); v.air(0, 0.05, 0.03, 900, 400, 'bandpass', 2); if (v.r > 0.88) v.tone(0.05, 'sawtooth', 180 + v.r * 60, 240, 0.012, 0.16, 0.05); },
  's-stone': (v) => { v.air(0, 0.1, 0.03, 1900 + v.r * 500, 900, 'bandpass', 2.4, 0.001); v.tone(0, 'sine', 170 + v.r * 30, 95, 0.06, 0.05); v.air(0.045, 0.03, 0.04, 2600, 1700, 'bandpass', 2); },
  's-sand': (v) => { v.air(0, 0.075, 0.11, 1300 + v.r * 400, 700, 'bandpass', 0.8, 0.018); v.air(0.07, 0.03, 0.09, 2600, 1800, 'bandpass', 0.8, 0.02); },
  's-grass': (v) => { v.air(0, 0.06, 0.06, 620 + v.r * 200, 260, 'lowpass', 0.7, 0.004); v.air(0.015, 0.03, 0.1, 4200 + v.r * 1200, 2600, 'bandpass', 1.2, 0.02); },
  's-ash': (v) => { for (let i = 0; i < 4; i++) v.air(i * 0.022 + v.r * 0.01, 0.05 - i * 0.008, 0.022, 3000 - i * 380 + v.r * 700, 1500, 'bandpass', 3, 0.001); v.tone(0, 'sine', 95, 60, 0.07, 0.07); },
  's-gravel': (v) => { for (let i = 0; i < 5; i++) v.air(i * 0.018, 0.045, 0.02, 2100 + ((i * 611 + v.r * 900) % 1300), 1300, 'bandpass', 4, 0.001); },
  's-wade': (v) => { v.air(0, 0.1, 0.2, 700 + v.r * 300, 1500, 'bandpass', 1, 0.05); v.tone(0.05, 'sine', 330 + v.r * 200, 620 + v.r * 260, 0.03, 0.08); v.air(0.16, 0.05, 0.22, 2400, 1100, 'bandpass', 0.8, 0.04); },
  's-bone': (v) => { v.air(0, 0.07, 0.016, 2700 + v.r * 600, 2100, 'bandpass', 7, 0.001); v.tone(0.004, 'triangle', 820 + v.r * 260, 640, 0.03, 0.03); v.air(0.06, 0.03, 0.014, 3300, 2500, 'bandpass', 7, 0.001); },
});

/** What lies under somebody's feet at a place on land (y is where the feet are). */
export function groundAt(x: number, y: number, z: number, t: number): Ground {
  const g = ground(x, z); if (y > g + 0.12) { const s = solidsNear(x, z).find((q) => { if (y > q.y1 + 0.35 || y < q.y1 - 0.35) return false; const dx = x - q.x, dz = z - q.z; return q.hw ? Math.abs(dx * q.c - dz * q.s) < q.hw + 0.3 && Math.abs(dx * q.s + dz * q.c) < q.hd + 0.3 : hyp(dx, dz) < q.r + 0.3; }), i = islandAt(x, z); return i?.type === 'fort' || i?.type === 'volcano' || (s && !s.hw) ? 'stone' : 'wood'; }
  if (g < 1 && waveHeight(x, z, t) > y + 0.04) return 'wade'; if (g < 2.3) return 'sand'; const k = islandAt(x, z)?.type; return k === 'volcano' ? 'ash' : k === 'fort' ? 'gravel' : k === 'bar' ? 'sand' : 'grass';
}

interface Walker { x: number; z: number; far: number; seen: number; }
export class Steps {
  private who = new Map<string, Walker>(); private n = 0; constructor(private g: Game) {}
  mine(x: number, y: number, z: number, aboard: boolean, k: number) { sound.play('s-' + (aboard ? 'wood' : groundAt(x, y, z, this.g.env.t)), undefined, undefined, undefined, k); }
  /** Crewmates and drifters close enough to hear. Ships move under people, so aboard it counts steps on the deck. */
  update() {
    const g = this.g, c = g.view.cam.position; this.n++; if (g.view.under) return;
    const step = (id: string, x: number, y: number, z: number, lx: number, lz: number, kind: Ground | 'bone' | null, stride: number) => {
      let w = this.who.get(id); if (!w) this.who.set(id, (w = { x: lx, z: lz, far: 0, seen: 0 })); w.seen = this.n; const d = hyp(lx - w.x, lz - w.z); w.x = lx; w.z = lz; if (d > 1.5) return; w.far += d; if (w.far < stride) return; w.far = 0; sound.play('s-' + (kind ?? groundAt(x, y, z, g.env.t)), x, y, z, 1.5);
    };
    for (const p of g.players.values()) { if (p.id === g.me) continue; const s = p.space ? g.ships.find((q) => q.id === p.space) : undefined; const a = s ? Math.cos(s.yaw) : 1, b = s ? Math.sin(s.yaw) : 0, x = s ? s.x + p.x * a + p.z * b : p.x, z = s ? s.z - p.x * b + p.z * a : p.z, y = s ? s.y + p.y : p.y; if (Math.hypot(x - c.x, y - c.y, z - c.z) > 26 || p.y < -0.9 || p.anim === 'swim') continue; step('p' + p.id, x, y, z, p.x, p.z, s ? 'wood' : null, 1.75); }
    for (const m of g.mobs) if (m.type === 'd' && m.hp > 0) { const s = m.space ? g.ships.find((q) => q.id === m.space) : undefined; if (s || Math.hypot(m.x - c.x, m.y - c.y, m.z - c.z) > 22) continue; step('m' + m.id, m.x, m.y, m.z, m.x, m.z, 'bone', 1.5); }
    // rings spread from everybody who wades or swims; a still swimmer makes a small one now and then
    for (const p of g.players.values()) { if (p.space || p.y > 0.6 || p.y < -2.2) continue; const me = p.id === g.me, b = me ? g.player.b : p, x = b.x, z = b.z; if (me && g.player.space) continue; if (hyp(x - c.x, z - c.z) > 40 || ground(x, z) > -0.1) continue; const top = waveHeight(x, z, g.env.t); if (b.y > top - 0.1 || b.y + 1.5 < top) continue;
      const id = 'r' + p.id; let w = this.who.get(id); if (!w) this.who.set(id, (w = { x, z, far: 0, seen: 0 })); w.seen = this.n; const d = hyp(x - w.x, z - w.z); w.x = x; w.z = z; w.far += Math.min(d, 1) + 0.006; if (w.far < 0.75) continue; w.far = 0; foam.addRing(x, z, d > 0.015 ? 0.55 : 0.35, d > 0.015 ? 0.5 : 0.12); }
    if (this.n % 300 === 0) for (const [k, w] of this.who) if (this.n - w.seen > 200) this.who.delete(k);
  }
}
