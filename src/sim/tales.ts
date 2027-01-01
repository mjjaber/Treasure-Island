import { clamp, hyp, sat } from '../core/math';
import { CLIMB, FIGHT, KINDLE, LENS, LIGHT, LIT, ninth, seaWay, SPARK, talePlaces, WICK } from '../world/tales';
import { ground, islands } from '../world/world';
import type { Act, PlayerS } from './types';
import type { Sim } from './sim';
import { Soup } from './soup';

/** Marks the people of the tale among the mobs. */
const CAST = -9;
/** The host's side of The Ninth Lamp: whose turn it is, the light that rows ahead through the storm, and the fight for the rock. */
export class Tales {
  /** chapter, or -1 */ k = -1; private way: { x: number; z: number }[] = []; private n = 0; private wave = 0; private t = 0; private sent = 0;
  /** The weather belongs to the tale for now. */ storm = false; /** the other tale; only one is told at a time */ soup: Soup;
  constructor(private S: Sim) { this.soup = new Soup(S); }
  private to(k: number, who = 0) { this.k = k; this.t = 0; this.S.env.tale = k < 0 ? '' : `lamp:${k}`; if (k >= 0) this.S.ev('tale', who, 'lamp', k); }
  /** Times the normal speed of the day. */
  get clock() { const d = this.S.env.day, late = d > 0.84 || d < 0.1; if (this.k === LIGHT && this.way.length) return late ? 0.15 : 26; if (this.k > LIGHT && this.k < LIT) return late ? 0.1 : 8; return this.k === LIT && !(d > 0.262 && d < 0.8) ? 16 : 1; }
  act(p: PlayerS, a: Act): boolean {
    if (a[0] === 'soup') { if (a[1] === 'friend') this.soup.friend = true; else if (a[1] === 'begin') { if (this.k < 0 && this.soup.k < 0) this.soup.begin(Math.floor(+a[2] || 0)); } else if (a[1] === 'stop') { if (this.soup.k >= 0) { this.soup.end(); this.S.ev('tale', 0, 'stop'); } } else this.soup.act(p, a); return true; }
    if (a[0] !== 'tale') return false; const S = this.S, P = talePlaces(), w = S.place(p), near = (q: { x: number; y: number; z: number }, r: number, h = 4) => !p.space && hyp(w.x - q.x, w.z - q.z) < r && Math.abs(p.y - q.y) < h;
    switch (a[1]) {
      // ['tale', 'begin', chapter]: open the book there. Out at sea a tale goes on from the storm
      case 'begin': if (this.k < 0 && this.soup.k < 0) { const k = clamp(Math.floor(+a[2] || 0), 0, KINDLE); this.way = []; this.storm = false; this.wave = 0; this.to(k > LIGHT ? LIGHT : k); } break;
      case 'stop': if (this.k >= 0 && this.k < LIT) { this.end(); this.S.ev('tale', 0, 'stop'); } break;
      case 'lit': S.env.lit = 1; break;
      case 'lens': if (this.k === LENS && near(P.lens, 5)) this.to(WICK, p.id); break;
      case 'wick': if (this.k === WICK && near(P.wick, 5)) { this.to(SPARK, p.id); S.ambush(P.wick.x, P.wick.z, 2 + Math.min(4, S.players.size), 10); } break;
      case 'spark': if (this.k === SPARK && S.mobs.some((m) => m.type === 'f' && m.v === 2 && hyp(m.x - w.x, m.z - w.z) < 12)) this.to(LIGHT, p.id); break;
      case 'set': if (this.k === CLIMB && near(P.lamp, 4.5)) { this.wave = 0; this.to(FIGHT, p.id); } break;
      case 'light': if (this.k === KINDLE && near(P.lamp, 4.5)) { S.env.lit = 1; this.to(LIT, p.id); } break;
    }
    return true;
  }
  private end() { this.k = -1; this.way = []; this.storm = false; const e = this.S.env; e.tale = ''; e.gx = e.gz = 0; this.S.mobs = this.S.mobs.filter((m) => m.voy !== CAST); }
  step(dt: number) {
    this.soup.step(dt); if (this.k < 0) return; const S = this.S, e = S.env, s = S.mine, R = ninth(), P = talePlaces(); this.t += dt;
    if (this.k === LIGHT) {
      if (!this.way.length) { // open water, and somebody aboard to see it
        if (!s || s.sink || ![...S.players.values()].some((p) => p.space === s.id) || islands.some((i) => hyp(i.x - s.x, i.z - s.z) < i.r + 130)) return;
        this.way = seaWay(s.x, s.z, P.cove.x, P.cove.z); this.n = 0; this.storm = true; const q = this.way[0], d = hyp(q.x - s.x, q.z - s.z) || 1; e.gx = s.x + ((q.x - s.x) / d) * 150; e.gz = s.z + ((q.z - s.z) / d) * 150; S.ev('tale', 0, 'seen'); return;
      }
      const gx = e.gx ?? 0, gz = e.gz ?? 0, d = s ? hyp(s.x - gx, s.z - gz) : 999, q = this.way[this.n], l = hyp(q.x - gx, q.z - gz), v = 15 * sat((230 - d) / 90) * (d < 60 ? 1.2 : 1);
      if (l > 1) { const k = Math.min(1, (v * dt) / l); e.gx = gx + (q.x - gx) * k; e.gz = gz + (q.z - gz) * k; } if (l < (this.n === this.way.length - 1 ? 3 : 22)) { if (this.n < this.way.length - 1) this.n++; else if (d < 150) this.to(CLIMB); }
      if (d > 330 && (this.sent -= dt) < 0) { this.sent = 30; S.ev('tale', 0, 'wait'); }
    } else if (this.k === FIGHT) {
      // first the crew, then the man himself
      if (S.mobs.some((m) => m.voy === CAST)) return; if (!S.alive().some((p) => hyp(p.x - R.x, p.z - R.z) < R.r + 20)) return; const n = S.players.size;
      if (this.wave === 0) { if (this.t < 2.5) return; S.ambush(P.foot.x, P.foot.z, 3 + n, 5, { voy: CAST }); } else if (this.wave === 1) S.ambush(P.foot.x, P.foot.z, 2 + n, 6, { voy: CAST });
      else if (this.wave === 2) { S.ambush(P.foot.x, P.foot.z, 1 + n, 7, { voy: CAST }); S.mob('d', P.foot.x, P.foot.z, 4, { st: 'rise', voy: CAST, name: 'Orrin Vane', mhp: 210 + n * 60, home: { x: R.x, z: R.z, r: 13 } }); S.ev('tale', 0, 'vane'); } else { this.to(KINDLE); return; } this.wave++;
    } else if (this.k === LIT) {
      // she ties off, and rows home into the morning
      this.storm = false; const a = Math.atan2(-1, 0.25); if (this.t < dt * 1.5) { e.gx = P.cove.x; e.gz = P.cove.z; } if (this.t > 14) { e.gx = (e.gx ?? 0) + Math.sin(a) * dt * 2.6; e.gz = (e.gz ?? 0) - Math.cos(a) * dt * 2.6; } if (this.t > 75 && e.day > 0.255 && e.day < 0.8) this.end();
    }
    // the rock lies at the edge of the storm, not inside it
    if (this.storm) { const x = e.gx ?? 0, z = e.gz ?? 0, d = hyp(x - R.x, z - R.z), k = Math.max(0, 300 - d), L = d || 1; e.sx += (x + ((x - R.x) / L) * k - e.sx) * Math.min(1, dt * (e.storm < 0.1 ? 99 : 0.25)); e.sz += (z + ((z - R.z) / L) * k - e.sz) * Math.min(1, dt * (e.storm < 0.1 ? 99 : 0.25)); }
  }
  /** A safe piece of ground for the tests. */
  static dry = (x: number, z: number) => ground(x, z) > 0.5;
}
