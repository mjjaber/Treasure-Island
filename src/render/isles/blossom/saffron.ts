import { memo } from '../../../player/deeds';
import { Fol } from '../../flora';
import { Sculpt } from '../../sculpt';
import type { IsleArt, Kit } from '../kit';
import { lively, Stuff } from '../stuff';
import { Flames, foliage, slim } from './lib';
import { caps, crows, den, fall, foxes, hives, honey, kiln, leaves, mill, orchard, sails, snag, tower } from './farm';
import { limbs, stump, trunk } from './hollow';

const fires = new WeakMap<Kit, Flames>();
export const SAFFRON_ART: IsleArt = {
  far(k) {
    const s = new Stuff(k); for (const _ of s.all('far')); const T = k.sites('trunk')[0], M = k.sites('mill')[0], g = new Sculpt(1), f = new Fol(); stump(g, T.x, T.y, T.z); limbs(s, g, f, T.x, T.y, T.z, true); g.push(M.x, M.y, M.z, M.yaw); tower(g, false); g.push(0, 9.1, -2.55, 0, 0, 0.5); sails(g, false); g.pop(); g.pop(); s.put(g); foliage(k, f, 0xf3a63c, false); for (const _ of s.done());
  },
  *near(k) {
    const s = slim(new Stuff(k), 0.43), F = new Flames(), f = new Fol(), T = k.sites('trunk')[0]; fires.set(k, F); yield* s.all(); yield* trunk(s); mill(s); yield; yield* crows(s); kiln(s); yield; snag(s); yield; caps(s); yield; hives(s); yield; honey(s); yield; den(s, f); yield; foxes(s, F); F.build(k); yield; yield* orchard(s, f); leaves(s, f); foliage(k, f, 0xf3b04c); yield; fall(k, T.x, T.y, T.z); yield; yield* s.done();
  },
  live(k) {
    const L = lively(k), F = fires.get(k)!, door = k.isl.lanterns.find((l) => l.r === 5), c0 = door?.c?.map((v) => v) ?? [0, 0, 0];
    return (c) => { L(c); F.live(c, (n) => (memo[`Saffron Hollow/f${n >> 1}`] ? 1 : 0)); if (door?.c) { const d = c.t - (memo['Saffron Hollow/knock'] ?? -99) - 2, v = d > 0 && d < 24 ? Math.min(1, d * 2) * Math.min(1, (24 - d) / 3) * (0.85 + 0.15 * Math.sin(c.t * 9)) : 0; for (let q = 0; q < 3; q++) door.c[q] = c0[q] * v * 1.6; } };
  },
};
