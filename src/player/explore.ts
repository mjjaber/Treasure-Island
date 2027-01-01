import { sound } from '../core/audio';
import { save, store } from '../core/save';
import { damp, fx, fz, hyp, sat } from '../core/math';
import type { Game } from '../game';
import { Ev } from '../sim/types';
import { ISLES, Sight, Zone } from '../world/isle';
import { Island, islandAt, islands } from '../world/world';
import { at, DEEDS } from './deeds';
import type { Body } from './physics';

/** Coming ashore, finding places, using things and being moved by the air of an island. */
export class Explore {
  private t = 0; private quiet = 0; /** island underfoot */ at: Island | null = null;
  /** extra walking speed from wind */ vx = 0; vz = 0; /** how long the hands have been on a ladder */ private rung = 0;
  constructor(private g: Game) {}
  /** Forget where we were (new game). */
  reset() { this.at = null; this.vx = this.vz = 0; }
  static key = (i: Island, s: Sight) => `${i.name}/${s.id}`;
  /** How many places of an island are known. */
  static known = (i: Island) => i.sights.reduce((n, s) => n + (save.seen[Explore.key(i, s)] ? 1 : 0), 0);
  /** x, y, z: where you stand in the world. */
  step(dt: number, x: number, y: number, z: number, aboard: boolean) {
    this.quiet -= dt; this.t -= dt; if (this.t > 0) return; this.t = 0.25; const i = islandAt(x, z, aboard ? 25 : 12); if (!i) { if (this.at && hyp(this.at.x - x, this.at.z - z) > this.at.r + 120) this.at = null; return; } const g = this.g;
    if (i !== this.at) { this.at = i; const n = Explore.known(i), line = ISLES[i.name]?.line ?? '', first = !save.been[i.name]; save.been[i.name] = (save.been[i.name] ?? 0) + 1; store(); if (line || i.sights.length) { g.hud.banner(i.name, first || !i.sights.length ? line : `${n} of ${i.sights.length} places found`); if (first) sound.play('ashore'); this.quiet = 4.5; } }
    if (this.quiet > 0 || g.player.dead > 0) return;
    for (const s of i.sights) { const k = Explore.key(i, s); if (save.seen[k] || hyp(s.x - x, s.z - z) > s.r || Math.abs(s.y - y) > Math.max(5, s.r * 0.7)) continue; this.find(i, s, k); break; }
  }
  private find(i: Island, s: Sight, k: string) {
    save.seen[k] = 1; const n = Explore.known(i), all = n === i.sights.length, gold = all ? 150 : 20; save.gold += gold; save.stats.earned = (save.stats.earned ?? 0) + gold; save.stats.sights = (save.stats.sights ?? 0) + 1; store(); this.quiet = 5;
    const h = this.g.hud; h.banner(s.name, s.text); h.toast(all ? `You know all of ${i.name}: ${gold} gold` : `${n} of ${i.sights.length} places on ${i.name}: ${gold} gold`, 'gold'); sound.play(all ? 'win' : 'found');
  }
  /** News from the host: somebody used a spot. */
  deed(e: Ev) { const i = islands[+e[2]], s = i?.spots[+e[3]]; if (s) at(+e[4], () => DEEDS[s.deed]?.(this.g, s, i, e[1] === this.g.meId)); }
  /** Air and springy things. Runs after the body has moved. `fell`: speed on the y axis before it landed. */
  zones(b: Body, dt: number, fell: number, swim: boolean) {
    this.vx = damp(this.vx, 0, 4, dt); this.vz = damp(this.vz, 0, 4, dt); this.rung = Math.min(0.3, Math.max(0, this.rung - dt)); const i = islandAt(b.x, b.z, 40); if (!i?.zones.length) return;
    for (const q of i.zones) { const d = hyp(b.x - q.x, b.z - q.z); if (d > q.r || b.y < q.y0 || b.y > q.y1) continue; this.zone(q, b, dt, fell, swim, 1 - d / q.r); }
  }
  private zone(q: Zone, b: Body, dt: number, fell: number, swim: boolean, k: number) {
    if (q.k === 'bounce') { if (b.ground && !swim) { b.vy = q.p + Math.min(3, Math.max(0, -fell) * 0.22); b.ground = false; sound.play('boing', b.x, b.y, b.z); } }
    else if (q.k === 'lift' && q.p < 5) { // rungs: walk at them to climb, walk back to go down, stand still to hang on
      const I = this.g.input, up = I.held.jump || I.my < -0.3, top = q.y1 - 0.8; if ((this.rung += dt * 2) < 0.2 || swim || (b.ground && !up)) return;
      const v = up ? q.p * sat((top - b.y) / 0.3) : I.my > 0.3 ? -q.p : 0; b.vy = v + 8.5 * dt; if (up && b.y < top) b.ground = false; if (Math.floor(b.y / 0.5) !== Math.floor((b.y + v * dt) / 0.5)) sound.play('stepwood', undefined, undefined, undefined, 0.5); }
    else if (q.k === 'lift') { const top = sat((q.y1 - b.y) / 3); b.vy = damp(b.vy, q.p * top + (1 - top) * 0.5, 5 * sat(k * 3), dt); if (b.ground && q.p > 1) b.ground = false; }
    else if (q.k === 'push') { const s = q.p * sat(k * 3) * 4 * dt; this.vx += fx(q.yaw ?? 0) * s; this.vz += fz(q.yaw ?? 0) * s; if (swim) { b.vx += fx(q.yaw ?? 0) * s; b.vz += fz(q.yaw ?? 0) * s; } }
    else if (q.k === 'heat') { if (b.vy <= 1 && !this.g.player.dead) { const x = b.x - q.x, z = b.z - q.z, l = hyp(x, z) || 1; sound.play('sizzle', b.x, b.y, b.z); this.g.player.hurt(q.p, (x / l) * 7, (z / l) * 7, 'lava'); b.vy = 10; b.ground = false; } }
    else if (this.g.player.hp < 100) this.g.player.hp = Math.min(100, this.g.player.hp + q.p * dt);
  }
}
