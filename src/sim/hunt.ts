import * as THREE from 'three';
import { clamp, damp, dampAngle, fx, fz, hyp, sat, TAU, yawTo } from '../core/math';
import { HOLLOW } from '../world/layout';
import { LOOT } from '../render/items';
import { ground, islands } from '../world/world';
import { waveHeight } from '../world/waves';
import { num } from './door';
import { toLocal, toWorld } from './shipmath';
import type { Sim } from './sim';
import type { Act, Mob, PlayerS, ShipS } from './types';
import { spec } from './types';
import { along, harpAim, HARP_G, HARP_V, WHALE_L, whaleHit } from './whalemath';

/** A harpoon and its rope, from the moment it leaves the gun until the gun is free again. */
interface Line { ship: number; i: number; st: 'fly' | 'whale' | 'item' | 'back'; x: number; y: number; z: number; vx: number; vy: number; vz: number; id: number; t: number; }
const V = new THREE.Vector3(), W = new THREE.Vector3(), D = new THREE.Vector3(), REST = 30;

/**
 * Hollowback, the great pale whale, and the harpoon guns on the bow of every ship.
 * It circles, blows, charges, leaps and strikes with its tail. A harpoon that holds makes it run, and the ship goes along.
 * When it is beaten it lies still beside the ship, and the crew decides.
 */
export class Hunt {
  lines: Line[] = []; /** it was let go once: now it comes as a friend, until somebody shoots at it */ friend = false; private rest = 0; private bleed = 0; private last = '';
  constructor(private S: Sim) {}
  get whale() { return this.S.mobs.find((m) => m.type === 'w'); }
  act(p: PlayerS, a: Act): boolean {
    const S = this.S; if (a[0] === 'harp') { const s = S.ships.find((q) => q.id === p.space), i = num(a[1]); if (!s || s.team || s.sink || !spec(s).harps[i] || this.lines.some((l) => l.ship === s.id && l.i === i)) return true; harpAim(s, i, clamp(num(a[2]), -1.25, 1.25), clamp(num(a[3]), -0.35, 0.5), V, D); this.lines.push({ ship: s.id, i, st: 'fly', x: V.x, y: V.y, z: V.z, vx: D.x * HARP_V, vy: D.y * HARP_V, vz: D.z * HARP_V, id: 0, t: 0 }); S.ev('harp', s.id, i, +V.x.toFixed(2), +V.y.toFixed(2), +V.z.toFixed(2), +(D.x * HARP_V).toFixed(2), +(D.y * HARP_V).toFixed(2), +(D.z * HARP_V).toFixed(2)); return true; }
    if (a[0] === 'unhook') { for (const l of this.lines) if (l.ship === p.space && l.i === num(a[1]) && l.st !== 'back') this.back(l, 'x'); return true; }
    if (a[0] === 'spare') { const m = this.whale; if (m?.st === 'yield' && p.space) this.spare(m); return true; }
    return false;
  }
  start(s: ShipS) {
    if (this.whale) return; const S = this.S, n = S.players.size, q = S.r.range(0, TAU), m = S.mob('w', s.x + Math.cos(q) * 85, s.z + Math.sin(q) * 85, 0, { y: -14, mhp: 1300 + 550 * (n - 1), name: 'Hollowback', st: this.friend ? 'friend' : 'come', a: q }); this.last = ''; this.rest = 720;
    if (this.friend) { S.ev('banner', 'An old friend', 'Hollowback has come up to see you'); } else S.ev('banner', 'Hollowback', 'There is a wreck in the water, and it is swimming'); S.ev('sfx', 'whalecall', m.x, 0, m.z);
  }
  private to(m: Mob, st: string) { m.st = st; m.t = 0; }
  private held() { return this.lines.filter((l) => l.st === 'whale').length; }
  private back(l: Line, why: string) { l.st = 'back'; l.t = 0; this.S.ev('line', l.ship, l.i, why, 0, 0, 0, 0); }

  /** It was hit. Returns true if that was the end of it, or the beginning. */
  hurt(m: Mob, d: number) {
    if (m.st === 'dead' || m.st === 'bye') return; if (m.st === 'friend') { this.friend = false; this.to(m, 'roam'); this.S.ev('toast', 0, 'It looks at you for a long moment. Then it turns around.'); this.S.ev('sfx', 'whalecall', m.x, 0, m.z); }
    m.hp -= d; m.hitT = 0.25; this.S.ev('mh', m.id, Math.round(d)); const low = m.mhp * 0.12; if (m.st !== 'yield' && m.hp <= low) { m.hp = low; this.to(m, 'yield'); for (const l of this.lines) if (l.st === 'whale') this.back(l, 'x'); this.S.ev('whale', 'yield'); return; }
    if (m.hp > 0) return; m.hp = 0; this.to(m, 'dead'); const S = this.S; S.ev('die', m.id, 'w', 0, +m.x.toFixed(1), +m.y.toFixed(1), +m.z.toFixed(1)); S.ev('whale', 'dead'); for (const [k, x, z] of [['ambergris', 5, 0], ['chest4', -6, 4], ['chest3', -4, -7], ['chest2', 8, 6], ['keg', 2, 9]] as const) S.spawnItem(k, m.x + x, 0, m.z + z, 0, { keep: S.env.t + 600 });
  }
  private spare(m: Mob) { this.to(m, 'bye'); this.friend = true; const S = this.S; S.ev('whale', 'free'); S.spawnItem('ambergris', m.x + fx(m.yaw) * 14, 0, m.z + fz(m.yaw) * 14, 0, { keep: S.env.t + 600 }); S.spawnItem('chest3', m.x + fx(m.yaw) * 17 + 2, 0, m.z + fz(m.yaw) * 17, 0, { keep: S.env.t + 600 }); }

  step(dt: number) {
    const S = this.S, s = S.mine; this.rest = Math.max(0, this.rest - dt); this.fly(dt); const m = this.whale; if (!m) { if (s && !s.sink && !S.krak && !this.rest && hyp(s.x - HOLLOW.x, s.z - HOLLOW.z) < HOLLOW.r) this.start(s); return; }
    m.t += 0; const t = S.env.t, top = waveHeight(m.x, m.z, t); let wx = m.x + fx(m.yaw) * 20, wz = m.z + fz(m.yaw) * 20, wy = -7, v = 7, turn = 0.5; const d = s ? hyp(s.x - m.x, s.z - m.z) : 999;
    if (!s || s.sink || d > 420) { m.life = (m.life ?? 0) + dt; if (m.life > 14) { this.gone(m); return; } } else m.life = 0;
    const away = () => { if (s) { wx = m.x * 2 - s.x; wz = m.z * 2 - s.z; } };
    const ring = (R: number) => { if (!s) return; m.a = (m.a ?? 0) + dt * (v / R) * 0.9; wx = s.x + Math.cos(m.a) * R; wz = s.z + Math.sin(m.a) * R; };
    let bend = 0, roll = 0;
    switch (m.st) {
      case 'come': v = 11; ring(60); wy = m.t > 4 ? -1.2 : -9; if (m.t > 9) { this.to(m, 'blow'); } break;
      case 'friend': { if (s) { const c = Math.cos(s.yaw), q = Math.sin(s.yaw); wx = s.x + c * 24 + fx(s.yaw) * 26; wz = s.z - q * 24 + fz(s.yaw) * 26; v = clamp(s.v * 1.05 + (hyp(wx - m.x, wz - m.z) - 6) * 0.35, 1.5, 19); turn = 0.9; if (d < 46 && s.v > 3) { s.x += fx(s.yaw) * dt * 4; s.z += fz(s.yaw) * dt * 4; } } wy = Math.sin(m.t * 0.28) > 0 ? -0.9 : -5; if (m.t > 150) { this.to(m, 'bye'); } break; }
      case 'roam': v = 12; ring(58); wy = -8; if (m.t > 6) this.to(m, 'blow'); break;
      case 'blow': v = 6.5; ring(44); wy = -0.7; if (m.t > 8.5) this.pick(m); break;
      case 'ram': v = 20; turn = 1.1; if (s) { wx = s.x; wz = s.z; } wy = -1.6; if (s && m.hull === s.id) { m.sp = -6; /* it bounces off */ toLocal(s, m.x, 0, m.z, V); S.ev('crash', s.id, 9); S.batter(s, V, 2); s.roll += (V.x > 0 ? 1 : -1) * 0.34; this.to(m, 'stun'); } else if (m.t > 9) this.to(m, 'roam'); break;
      case 'stun': v = 0; wy = -0.4; roll = 0.35 * Math.sin(m.t * 2); if (m.t > 5) this.to(m, 'roam'); break;
      case 'sound': v = 15; turn = 1.2; if (s) { const q = s.yaw; wx = s.x + Math.cos(m.a ?? 0) * 34 + fx(q) * s.v * 2; wz = s.z + Math.sin(m.a ?? 0) * 34 + fz(q) * s.v * 2; } wy = -19; if (m.t > 4.6) { this.to(m, 'leap'); m.vy = 21.5; m.sp = 13; m.y = Math.min(m.y, -9); if (s) m.yaw = yawTo(s.x + Math.cos((m.a ?? 0) + 1.5) * 24 - m.x, s.z + Math.sin((m.a ?? 0) + 1.5) * 24 - m.z); S.ev('whale', 'leap', +m.x.toFixed(1), +m.z.toFixed(1)); } break;
      case 'leap': { m.vy = (m.vy ?? 0) - 11.5 * dt; const x = m.x + fx(m.yaw) * 13 * dt, z = m.z + fz(m.yaw) * 13 * dt; if (ground(x, z) < -9) { m.x = x; m.z = z; } m.y += m.vy * dt; m.tx = damp(m.tx, clamp(m.vy * 0.055, -0.95, 1.05), 3.4, dt); m.tz = damp(m.tz, m.vy < 4 ? 0.9 : 0, 1.6, dt); m.a = (m.a ?? 0) + dt * 0.2; if (m.vy < 0 && m.y < top - 1) { S.ev('whale', 'fall', +m.x.toFixed(1), +m.z.toFixed(1)); if (s && d < 42) { toLocal(s, m.x, 0, m.z, V); s.roll += (V.x > 0 ? -1 : 1) * 0.42 * (1 - d / 60); s.water = Math.min(1, s.water + 0.07); if (d < 19) S.batter(s, V, 1); } for (const p of S.alive()) if (!p.space && hyp(p.x - m.x, p.z - m.z) < 14 && p.y < top + 3) S.ev('dmg', p.id, 40, (p.x - m.x) * 2, (p.z - m.z) * 2, 'whale'); this.to(m, 'roam'); m.y = Math.min(m.y, top - 2); } return; }
      case 'tail': { v = m.t < 2.6 ? 8 : 0.6; turn = 1.3; if (s) { toLocal(s, m.x, 0, m.z, V); const sd = V.x > 0 ? 1 : -1; if (m.t < 2.6) { toWorld(s, sd * 36, 0, -8, W); wx = W.x; wz = W.z; } else { wx = m.x * 2 - s.x; wz = m.z * 2 - s.z; } } wy = -2.4; const up = sat((m.t - 3) / 1.6) * (m.t < 5.5 ? 1 : 0); bend = up * 1.7; if (m.t > 5.5 && m.t - dt <= 5.5 && s) { S.ev('whale', 'slap', +(m.x - fx(m.yaw) * 20).toFixed(1), +(m.z - fz(m.yaw) * 20).toFixed(1)); const q = hyp(s.x - (m.x - fx(m.yaw) * 20), s.z - (m.z - fz(m.yaw) * 20)); if (q < 22) { toLocal(s, m.x - fx(m.yaw) * 20, 0, m.z - fz(m.yaw) * 20, V); s.roll += (V.x > 0 ? 1 : -1) * 0.3; S.batter(s, V, 1); S.ev('slam', s.id, clamp(V.x, -2, 2), clamp(V.z, -6, 6)); } } if (m.t > 7.5) this.to(m, 'roam'); break; }
      // a line holds: it runs, and the ship goes along
      case 'tow': { const n = this.held(); if (!n) { this.to(m, 'roam'); break; } v = 13 - 5 * sat(m.t / 30) + Math.sin(m.t * 0.9) * 2; turn = 0.42; away(); const q = yawTo(wx - m.x, wz - m.z) + Math.sin(m.t * 0.31) * 0.9; wx = m.x + fx(q) * 30; wz = m.z + fz(q) * 30; for (const i of islands) { const c = hyp(i.x - m.x, i.z - m.z); if (c < i.r + 95) { wx += ((m.x - i.x) / c) * 60; wz += ((m.z - i.z) / c) * 60; } } if (Math.hypot(m.x, m.z) > 1050) { wx = 0; wz = 0; } wy = -1.1; this.bleed += dt; if (this.bleed > 0.5) { this.bleed -= 0.5; const drag = s && s.anchor > 0.3 ? 8 : 0; this.hurt(m, 3.2 * n + drag); if ((m.st as string) === 'yield') return; } if (s) this.tug(s, m, n, dt); break; }
      case 'yield': v = 0.8; turn = 0.6; if (s) { if (d > 34) { wx = s.x; wz = s.z; v = 6; } else { wx = m.x + fx(s.yaw) * 20; wz = m.z + fz(s.yaw) * 20; } } wy = 0.2; roll = 0.55 * sat(m.t / 2.5) + 0.06 * Math.sin(m.t * 0.8); if (m.t > 55) this.spare(m); break;
      case 'bye': v = 9; away(); wy = m.t < 7 ? -1 : -24; if (m.t > 6 && m.t < 7) bend = 1.5; if (m.t > 15) { this.gone(m); return; } break;
      case 'dead': v = 0; m.sp = damp(m.sp ?? 0, 0, 2, dt); wy = m.t > 16 ? -30 : 0.4; roll = 2.6 * sat(m.t / 4); if (m.t > 26) { S.mobs.splice(S.mobs.indexOf(m), 1); return; } break;
    }
    const y0 = m.y; S.swim(m, wx, wy, wz, v, turn, dt, 5.5); if (['yield', 'dead', 'stun', 'blow', 'tow', 'friend', 'come'].includes(m.st) && wy > -3) m.y = damp(y0, top + wy - 1.2, 1.5, dt); m.tx = damp(m.tx, clamp(((m.y - y0) / Math.max(dt, 0.001)) * 0.07, -0.5, 0.5), 2, dt); m.tz = damp(m.tz, bend, bend ? 3 : 7, dt); m.side = damp(m.side ?? 0, roll, 1.6, dt);
    if (['ram', 'stun'].includes(m.st)) for (const p of S.alive()) if (!p.space && whaleHit(m, p.x, p.y + 1, p.z, 0.6) && p.sp >= 0 && S.r.chance(dt)) S.ev('dmg', p.id, 18, (p.x - m.x), (p.z - m.z), 'whale');
  }
  private pick(m: Mob) { const o = ['ram', 'sound', 'tail', 'sound'].filter((k) => k !== this.last), k = this.S.r.pick(o); this.last = k; this.to(m, k); if (k === 'ram') this.S.ev('whale', 'ram'); else if (k === 'sound') this.S.ev('whale', 'dive'); }
  private gone(m: Mob) { const S = this.S; S.mobs.splice(S.mobs.indexOf(m), 1); for (const l of this.lines) if (l.st === 'whale') this.back(l, 'x'); if (m.st !== 'bye' && m.st !== 'friend') S.ev('toast', 0, 'Hollowback goes down, and the sea closes over it.'); this.rest = m.st === 'bye' ? 720 : 240; }
  private tug(s: ShipS, m: Mob, n: number, dt: number) { const dx = m.x - s.x, dz = m.z - s.z, d = hyp(dx, dz), f = sat((d - REST) / 14); if (f <= 0) return; if (s.anchor > 0.3) { m.sp = Math.min(m.sp ?? 0, 3.5); m.x -= (dx / d) * f * dt * 5; m.z -= (dz / d) * f * dt * 5; return; } s.yaw = dampAngle(s.yaw, yawTo(dx, dz), 0.55 * f * n, dt); s.v = Math.max(s.v, Math.min(15, damp(s.v, 15 * f, 0.9, dt))); if (d > 58) { m.x -= (dx / d) * (d - 58) * dt * 2; m.z -= (dz / d) * (d - 58) * dt * 2; } }

  // ───────────── harpoons ─────────────
  private fly(dt: number) {
    const S = this.S; for (const l of [...this.lines]) {
      const s = S.ships.find((q) => q.id === l.ship); l.t += dt; if (!s || s.sink) { this.lines.splice(this.lines.indexOf(l), 1); continue; }
      if (l.st === 'back') { if (l.t > 1.5) this.lines.splice(this.lines.indexOf(l), 1); continue; }
      if (l.st === 'whale') { const m = this.whale; if (!m || l.t > (s.anchor > 0.3 ? 11 : 24)) { this.back(l, 'x'); if (m) S.ev('toast', 0, 'The line has parted. Load another!'); } continue; }
      const g = spec(s).harps[l.i]; toWorld(s, g.x, g.y, g.z, W);
      if (l.st === 'item') { const i = S.items.find((q) => q.id === l.id); if (!i || i.holder || i.space) { this.back(l, 's'); continue; } const dx = W.x - i.x, dz = W.z - i.z, d = hyp(dx, dz); if (d < 4.2) { S.dropAt(i, g.x - g.side * 1.1, spec(s).deckY + 0.2, g.z + 0.9, s.id); S.ev('sfx', 'thud', W.x, W.y, W.z); this.back(l, 's'); continue; } i.fl = true; const v = Math.min(13, 5 + l.t * 5); i.x += (dx / d) * v * dt + fx(s.yaw) * s.v * dt; i.z += (dz / d) * v * dt + fz(s.yaw) * s.v * dt; if (l.t > 20) this.back(l, 's'); continue; }
      for (let k = 0; k < 4 && l.st === 'fly'; k++) { const h = dt / 4; l.vy -= HARP_G * h; l.x += l.vx * h; l.y += l.vy * h; l.z += l.vz * h;
        const m = this.whale; if (m && m.st !== 'dead' && m.st !== 'bye' && whaleHit(m, l.x, l.y, l.z, 0.5)) { const o = along(m, l.x, l.y, l.z); S.ev('line', l.ship, l.i, 'w', m.id, +o[0].toFixed(2), +o[1].toFixed(2), +o[2].toFixed(2)); l.st = 'whale'; l.t = 0; l.id = m.id; const was = m.st; this.hurt(m, 45); if ((m.st as string) === 'yield') { if (l.st === 'whale') this.back(l, 'x'); } else if (was !== 'leap' && m.st !== 'friend') this.to(m, 'tow'); break; }
        const it = S.items.find((q) => !q.holder && !q.space && q.fl && hyp(q.x - l.x, q.z - l.z) < 2.3 && Math.abs(l.y - waveHeight(q.x, q.z, S.env.t)) < 2 && (LOOT[q.k]?.value || q.k === 'bottle')); if (it) { l.st = 'item'; l.t = 0; l.id = it.id; S.ev('line', l.ship, l.i, 'i', it.id, 0, 0, 0); break; }
        for (const q of S.mobs) { if (q.type === 'w' || q.type === 'f' || q.type === 't' || q.hp <= 0) continue; S.wpos(q, V); const R = q.type === 'k' ? 5 : q.type === 'm' ? 4 : 1.3; if (V.distanceTo(W.set(l.x, l.y - (q.type === 'k' ? 4 : 0.8), l.z)) < R) { S.hurt(q, 75, l.vx * 0.06, l.vz * 0.06, 0); this.back(l, 'h'); break; } } if ((l.st as string) === 'back') break;
        for (const q of S.ships) { if (q.team === 0 || q.sink) continue; toLocal(q, l.x, l.y, l.z, V); const sp = spec(q); if (Math.abs(V.x) < sp.B / 2 && Math.abs(V.z) < sp.L / 2 && V.y < sp.deckY + 1 && V.y > -sp.draft) { S.batter(q, V, 1); this.back(l, 'h'); break; } } if ((l.st as string) === 'back') break;
        if (l.y < waveHeight(l.x, l.z, S.env.t) - 2.5 || l.y < ground(l.x, l.z) || l.t > 2.2) this.back(l, 's'); }
    }
  }
}
export { WHALE_L };
