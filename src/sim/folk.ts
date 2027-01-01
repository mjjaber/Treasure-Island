import { clamp, damp, hyp } from '../core/math';
import { clearWay, FOLK, folkHomes } from '../world/folk';
import { deeps } from '../world/deep';
import { ground } from '../world/world';
import { waveHeight } from '../world/waves';
import type { Act, Mob, PlayerS } from './types';
import type { Sim } from './sim';
import { promised } from './trade';

const SONG = 11;
/** How the Reefborn live their days. They cannot be harmed; they only think less of you. State names are what the picture shows: swim, idle, greet, lead, show, sing, give, flee. */
export class Reefborn {
  private t = 0; private met = new Map<string, number>(); private who = new Map<number, number>();
  constructor(private S: Sim) {}
  private of(a: Act) { return this.S.mobs.find((m) => m.id === +a[1] && m.type === 'f'); }
  private near(m: Mob, p: PlayerS, r: number) { return !p.space && Math.hypot(p.x - m.x, p.y + 0.9 - m.y, p.z - m.z) < r; }
  private set(m: Mob, st: string) { m.st = st; m.t = 0; }
  /** True when the action was one of ours. */
  act(p: PlayerS, a: Act): boolean {
    if (a[0] !== 'folk') return false; const S = this.S, m = this.of(a); if (!m || !this.near(m, p, 8)) return true; const i = S.items.find((k) => k.holder === p.id);
    switch (a[2]) {
      // a present, or something to sell: what is in the hands changes hands
      case 'gift': { if (!i || promised(i, S.voyage) || !String(a[3]).split(',').includes(i.k)) break; p.carry = 0; S.items.splice(S.items.indexOf(i), 1); this.set(m, 'give'); S.ev('give', p.id, 0, ''); S.ev('folk', p.id, m.v, 'gift'); break; }
      case 'sell': { if (!i || !/pearl/.test(i.k)) break; p.carry = 0; this.set(m, 'give'); S.ev('give', p.id, 0, ''); S.sell([i], 1.45); break; }
      case 'sing': if (m.st !== 'sing') { this.set(m, 'sing'); S.ev('folk', p.id, m.v, 'song', +m.x.toFixed(1), +m.y.toFixed(1), +m.z.toFixed(1)); } break;
      case 'lead': { const q = deeps()[+a[3]]; if (!q || !clearWay(m.x, m.z, q.x, q.z)) break; m.tx = q.x; m.tz = q.z; this.who.set(m.id, p.id); this.set(m, 'lead'); S.ev('folk', p.id, m.v, 'lead'); break; }
      case 'calm': m.a = 1; break;
      case 'bow': this.set(m, 'greet'); break;
    }
    return true;
  }
  /** Somebody struck one of them. */
  hurt(m: Mob) { if (m.st !== 'flee') this.S.ev('folk', 0, m.v, 'hurt'); this.set(m, 'flee'); m.a = 0; }
  step(dt: number) {
    const S = this.S, H = folkHomes(); this.t -= dt; if (this.t > 0) return; this.t = 1;
    FOLK.forEach((_, v) => { const h = H[v], m = S.mobs.find((q) => q.type === 'f' && q.v === v), P = [...S.players.values()].map((p) => S.place(p)), near = (x: number, z: number, r: number) => P.some((p) => hyp(p.x - x, p.z - z) < r); if (!m && near(h.x, h.z, 190)) { const n = S.mob('f', h.x, h.z, v, { y: h.y, mhp: 1, name: FOLK[v].name, home: { x: h.x, z: h.z, r: 12 } }); n.st = 'swim'; n.a = v === 3 ? 0 : 1; } else if (m && !near(m.x, m.z, 240)) { S.mobs.splice(S.mobs.indexOf(m), 1); } });
  }
  mob(m: Mob, dt: number) {
    const S = this.S, t = S.env.t, H = folkHomes()[m.v], P = [...S.players.values()].filter((p) => !p.space && !p.dead && p.y < 0.5 && ground(p.x, p.z) < -1.5).sort((a, b) => hyp(a.x - m.x, a.z - m.z) - hyp(b.x - m.x, b.z - m.z)), p = P[0], d = p ? Math.hypot(p.x - m.x, p.y + 0.9 - m.y, p.z - m.z) : 1e9, night = S.env.day < 0.24 || S.env.day > 0.77;
    // the day's round: slow loops about home, with rests. At night the singer goes up to the surface
    const w = t * (m.v === 0 ? 0.16 : 0.07) + m.v * 2, R = m.v === 0 ? 11 : m.v === 2 ? 4 : 6, up = m.v === 2 && night; let wx = H.x + Math.cos(w) * R, wz = H.z + Math.sin(w * 1.31) * R, wy = up ? waveHeight(m.x, m.z, t) - 0.55 : H.y + Math.sin(w * 2.3) * 0.9, v = m.v === 0 ? 2.6 : 1.3, turn = 2;
    switch (m.st) {
      case 'swim': case 'idle': {
        if (p && d < 26 && !m.a && (/sword|pistol|scatter/.test(p.tool) || p.sp > 4.4) && d < 11) { this.set(m, 'flee'); S.ev('folk', p.id, m.v, 'shy'); break; }
        if (p && d < 13) { const k = `${p.id}:${m.v}`; if (t > (this.met.get(k) ?? -1)) { this.met.set(k, t + 150); this.set(m, 'greet'); S.ev('folk', p.id, m.v, 'hail'); break; } const near = d < 3.4; [wx, wz] = near ? [m.x * 2 - p.x, m.z * 2 - p.z] : [p.x, p.z]; wy = clamp(p.y + 1.1, ground(m.x, m.z) + 1.6, waveHeight(m.x, m.z, t) - (up ? 0.55 : 1.3)); if (d < 5.2) { this.look(m, p.x, p.z, dt); m.sp = damp(m.sp ?? 0, 0, 3, dt); m.y = damp(m.y, wy, 1.2, dt); m.st = 'idle'; return; } v = Math.min(3, (d - 4.4) * 0.8); }
        m.st = v > 0.4 ? 'swim' : 'idle'; break;
      }
      case 'greet': case 'give': if (p) this.look(m, p.x, p.z, dt); m.sp = damp(m.sp ?? 0, 0, 3, dt); if (up) m.y = damp(m.y, wy, 2, dt); if (m.t > 3.2) this.set(m, 'idle'); return;
      case 'sing': if (p) this.look(m, p.x, p.z, dt); m.sp = damp(m.sp ?? 0, 0, 3, dt); if (up) m.y = damp(m.y, wy, 2, dt); if (m.t > SONG) { this.set(m, 'idle'); for (const q of P) if (this.near(m, q, 16)) S.ev('folk', q.id, m.v, 'sung'); } return;
      case 'flee': { const from = p ?? H; wx = m.x * 2 - from.x; wz = m.z * 2 - from.z; if (ground(m.x + (wx - m.x) * 0.5, m.z + (wz - m.z) * 0.5) > -3) { wx = H.x; wz = H.z; } wy = Math.max(ground(m.x, m.z) + 1.5, m.y - 0.5); v = 6.5; if (m.t > 3.5) this.set(m, 'swim'); break; }
      case 'lead': { const q = S.players.get(this.who.get(m.id) ?? -1), k = q && !q.space && !q.dead ? hyp(q.x - m.x, q.z - m.z) : 99, left = hyp(m.tx - m.x, m.tz - m.z); if (k > 75 || m.t > 240) { this.set(m, 'swim'); break; } if (left < 3.4) { this.set(m, 'show'); S.ev('folk', q!.id, m.v, 'here'); break; } wx = m.tx; wz = m.tz; wy = clamp(ground(m.x, m.z) + 3.2, -12, -2.2); v = k < 9 ? 5.6 : k < 15 ? 3.2 : 0; turn = 2.6; if (!v) { this.look(m, q!.x, q!.z, dt); m.sp = damp(m.sp ?? 0, 0, 3, dt); return; } break; }
      case 'show': this.look(m, m.tx, m.tz, dt); m.sp = damp(m.sp ?? 0, 0, 3, dt); m.y = damp(m.y, ground(m.tx, m.tz) + 2, 1.5, dt); if (m.t > 14 || (m.t > 5 && d > 18)) this.set(m, 'swim'); return;
    }
    if (hyp(m.x - H.x, m.z - H.z) > 40 && m.st === 'swim' && d > 14) v = 4.5; S.swim(m, wx, wy, wz, v, turn, dt, 1.5); if (up && m.st !== 'lead') m.y = Math.min(m.y + dt * 0.8, wy);
  }
  private look(m: Mob, x: number, z: number, dt: number) { const a = Math.atan2(-(x - m.x), -(z - m.z)); m.yaw += Math.atan2(Math.sin(a - m.yaw), Math.cos(a - m.yaw)) * (1 - Math.exp(-3.5 * dt)); }
}
