import { Rng } from '../../../core/rng';
import { CW } from '../../../world/isles/blossom/candlewood';
import { memo } from '../../../player/deeds';
import { Sculpt, V3 } from '../../sculpt';
import type { IsleArt, Kit } from '../kit';
import { lively, Stuff } from '../stuff';
import { Flames, ease, part, pose, slim } from './lib';
import { candles, flightOf, lampflight, lampgate, lamppost, marker, musicbox, pier, swing, teahouse, lamp, wishtree } from './lamps';
import { cellar, crown, doorwall, ledge, mother, sister, waxfall } from './wax';

const fires = new WeakMap<Kit, Flames>();
/** How long ago (seconds) something happened, from the crew's clock. */
const ago = (k: string, t: number) => { const v = memo[k]; return v === undefined || t < v ? 1e9 : t - v; };
export const CANDLEWOOD_ART: IsleArt = {
  far(k) {
    const M = k.sites('mother')[0], hi = k.tier > 1; if (k.tier) lampflight(k, true);
    const s = new Stuff(k); for (const _ of s.all('far')); for (const _ of wishtree(s, true)); const g = new Sculpt(1); mother(g, M.x, M.y, M.z, hi ? 18 : 12, 0); for (const q of k.sites('lampgate')) { g.push(q.x, q.y, q.z, q.yaw).mat('wood', 1).color(0x8a3f48); for (const e of [-1.98, 1.98]) g.box(e, 1.7, 0, 0.3, 3.6, 0.3, 0); g.box(0, 4.05, 0, 3, 0.3, 0.3, 0).box(-2.1, 3.7, 0, 1.6, 0.25, 0.25, 0).box(2.1, 3.7, 0, 1.6, 0.25, 0.25, 0).box(0, 3, 0, 4.6, 0.2, 0.16, 0).mat('cloth'); for (const [x, c] of [[-1.3, 0xffe6c0], [-0.45, 0xf4a9a2], [0.45, 0xf6b660], [1.3, 0xffe9d2]]) g.color(c, 0.55).loft([{ y: 2.35, x: 0.08, cx: x }, { y: 2.55, x: 0.18, cx: x }, { y: 2.78, x: 0.08, cx: x }], 4); g.pop(); } s.put(g); for (const _ of s.done());
  },
  *near(k) {
    const s = slim(new Stuff(k), 0.46), lo = s.q * 0.8, F = new Flames(), M = k.sites('mother')[0]; fires.set(k, F); yield* s.all();
    let g = new Sculpt(1); mother(g, M.x, M.y, M.z, s.tier > 1 ? 46 : 24, s.tier > 1 ? 34 : 12); s.put(g); yield; g = new Sculpt(s.q); ledge(s, g, M.x, M.y, M.z); s.put(g); yield; for (let n = 0; n < CW.flights.length; n++) { flightOf(s, CW.flights[n], 90 + n); yield; }
    for (const q of k.sites('sister')) { g = new Sculpt(s.q); g.push(q.x, q.y, q.z, q.yaw); sister(g, q.n, 50 + q.n); g.pop(); s.put(g); const c = crown(q.n), cs = Math.cos(q.yaw), sn = Math.sin(q.yaw); F.add([q.x + c[0] * cs + c[2] * sn, q.y + c[1] * 1.03 + 0.12, q.z - c[0] * sn + c[2] * cs], 0.42, 0.42, 0, 2.4); yield; }
    const top: V3 = [M.x + 0.4, M.y + CW.mother.h + 1.35, M.z - 0.1]; F.add(top, 2.3, 0.5, 1, 6.5); F.add([top[0], top[1] - 0.15, top[2]], 4.6, 0.44, 1, 17); F.build(k);
    g = new Sculpt(lo); const h = new Sculpt(lo), tops = k.sites('lampgate'); for (const q of tops) { lampgate(s, g, h, q); if (q.n % 3 === 2) yield; } for (const q of k.sites('lamppost')) lamppost(g, h, q); s.put(g); s.hang(h, (x, y, z) => { let b = 0, d = 1e9; for (const q of [...tops, ...k.sites('lamppost')]) { const e = Math.hypot(x - q.x, z - q.z); if (e < d) { d = e; b = q.y + (q.k === 'lamppost' ? 3.5 : 2.9); } } return swing(() => b)(x, y, z); }); yield;
    g = new Sculpt(lo); for (const q of k.sites('stubs')) candles(s, g, q.x, null, q.z, q.n, q.s, q.yaw + 7); s.put(g); yield; g = new Sculpt(lo); const R = new Rng(41); for (const q of k.sites('marker')) marker(s, g, q.x, q.y, q.z, q.yaw, R); { const q = k.sites('cellar')[0]; candles(s, g, q.x - 1.2, q.y, q.z - 1.2, 20, 0.9, 77, 1.3); candles(s, g, q.x + 3.8, q.y + 0.1, q.z + 11, 8, 0.5, 78, 1.1); } s.put(g); yield;
    yield* waxfall(s); doorwall(s); yield; cellar(s); yield; yield* teahouse(s); yield* wishtree(s); yield* musicbox(s); lampflight(k, false); pier(s); yield;
    // the lamp you send up yourself
    const P = k.sites('pond')[0], own = new Sculpt(s.q); own.push(0, 0, 0, 0, 0, 0, 1.5); lamp(own, 0, 0.6, 0, 0.2, 0.46, 0.04, 0xffdca8, 1, 10); own.pop(); part(s, own, (m, c) => { const q = ago('Candlewood/lamp', c.t); if (q > 70) pose(m, P.x, P.y - 60, P.z, 0); else pose(m, P.x + Math.sin(q * 0.21) * (1 + q * 0.12), P.y + 1 + ease(0, 5, q) * q * 0.9, P.z - 0.6 + Math.cos(q * 0.17) * (1 + q * 0.1) - 1, q * 0.15, 0.06 * Math.sin(q), 0.06 * Math.cos(q * 0.8)); });
    yield* s.done();
  },
  live(k) {
    const L = lively(k), F = fires.get(k)!, lit = k.isl.lanterns, M = k.sites('mother')[0], big = lit.find((l) => Math.abs(l.x - M.x) < 0.1 && l.y > M.y + 10)!, own = k.sites('sister').map((q) => lit.find((l) => Math.abs(l.x - q.x) < 0.1 && Math.abs(l.z - q.z) < 0.1)!), c0 = big.c!.map((v) => v), s0 = own[0].c!.map((v) => v); let glow = -1;
    return (c) => { L(c); const won = memo['Candlewood/won'] ? 1 : 0; F.live(c, (n) => (n < 7 ? memo[`Candlewood/s${n}`] ?? 0 : n === 7 ? 1 - won : won)); glow = glow < 0 ? won : glow + Math.sign(won - glow) * Math.min(Math.abs(won - glow), c.dt); for (let q = 0; q < 3; q++) big.c![q] = c0[q] * (0.45 + 1.1 * glow); own.forEach((l, n) => { const v = memo[`Candlewood/s${n}`] ?? 0; for (let q = 0; q < 3; q++) l.c![q] = s0[q] * v; }); };
  },
};
