/** The Ninth Lamp, played from the first page to the last by the host's rules alone. */
import { hyp } from '../src/core/math';
import { spec } from '../src/sim/types';
import { Sim } from '../src/sim/sim';
import { CLIMB, FIGHT, KINDLE, LIGHT, LIT, ninth, NINTH_LAMP, seaWay, SPARK, talePlaces, WICK } from '../src/world/tales';
import { ground, islands } from '../src/world/world';
import { reach } from './isles';

interface Kit { ok: (c: unknown, m: string) => void; test: (n: string, f: () => void) => void; mk: (kind?: 'cutter' | 'brig') => { s: Sim; p: any } }
export function taleTests({ ok, test, mk }: Kit) {
  test('the ninth lamp: places to go', () => {
    const P = talePlaces(), R = ninth(), can = reach(R); ok(P.lens.y < -7 && P.lens.y > -18, `the lens lies at ${P.lens.y.toFixed(1)} m`); ok(P.wick.y > 1 && P.wick.y < 30, `the cairn stands at ${P.wick.y.toFixed(1)}`); ok(can(P.lamp.x + 1.6, P.lamp.y, P.lamp.z, 1.5, 0.6), 'the lamp room can be reached on foot'); ok(can(P.foot.x, P.foot.y, P.foot.z, 1, 1), 'the top of the rock can be reached'); ok(P.foot.y > 6, `the fight is on top (${P.foot.y.toFixed(1)})`); ok(ground(P.cove.x, P.cove.z) < -0.4, `the little boat can reach the landing (${ground(P.cove.x, P.cove.z).toFixed(1)})`);
    const c = R.half, n = { land: 0 }; for (let x = -c; x < c; x += 2) for (let z = -c; z < c; z += 2) if (ground(R.x + x, R.z + z) > 0) { n.land++; ok(hyp(x, z) < 52, `stray land at ${x}, ${z}`); } ok(n.land * 4 > 1800 && n.land * 4 < 7000, `${n.land * 4} square metres of rock`); ok(NINTH_LAMP.length === LIT + 1, 'eight chapters');
  });
  test('a ship can follow the little light from anywhere', () => {
    const P = talePlaces(); for (let k = 0; k < 24; k++) { const a = k * 2.4, r = 250 + ((k * 137) % 700), x = Math.cos(a) * r, z = Math.sin(a) * r; if (islands.some((i) => hyp(i.x - x, i.z - z) < i.r + 130)) continue; const W = seaWay(x, z, P.cove.x, P.cove.z); let px = x, pz = z, far = 0, low = -99; for (const q of W) { const d = hyp(q.x - px, q.z - pz); far = Math.max(far, d); for (let t = 0; t < d; t += 5) { const gx = px + ((q.x - px) * t) / d, gz = pz + ((q.z - pz) * t) / d; if (hyp(gx - P.cove.x, gz - P.cove.z) > 60) low = Math.max(low, ground(gx, gz)); } px = q.x; pz = q.z; } ok(low < -3.5, `from ${Math.round(x)}, ${Math.round(z)}: over ground at ${low.toFixed(1)}`); ok(far < 110, `a gap of ${Math.round(far)} m`); }
  });
  test('the ninth lamp, from the first page to the last', () => {
    for (const kind of ['cutter', 'brig'] as const) {
      const { s, p } = mk(kind), P = talePlaces(), R = ninth(), q = s.mine!; const seen: string[] = []; const run = (sec: number, f?: () => boolean) => { for (let t = 0; t < sec; t += 1 / 30) { s.step(1 / 30); for (const e of s.events) if (e[0] === 'tale') seen.push(e.slice(2).join(':')); s.events.length = 0; p.hp = 100; if (f?.()) return true; } return !f; }, stand = (a: { x: number; y: number; z: number }, dx = 1.5) => { p.space = 0; p.x = a.x + dx; p.y = a.y; p.z = a.z; }, k = () => s.tales.k, act = (w: string) => { s.act(1, ['tale', w]); run(0.1); };
      s.act(1, ['tale', 'begin', 0]); ok(k() === 0 && s.env.tale === 'lamp:0', 'begun'); act('wick'); act('light'); ok(k() === 0, 'no skipping ahead'); stand({ x: P.lens.x + 30, y: P.lens.y, z: P.lens.z }); act('lens'); ok(k() === 0, 'not from far away'); stand(P.lens); act('lens'); ok(k() === WICK, 'took the glass');
      stand(P.wick); act('wick'); ok(k() === SPARK, 'took the wick'); run(2); ok(s.mobs.filter((m) => m.type === 'd').length >= 3, 'the cairn is watched'); s.mobs = s.mobs.filter((m) => m.type !== 'd');
      stand({ x: P.sellin.x, y: P.sellin.y - 1, z: P.sellin.z }, 2); ok(run(6, () => s.mobs.some((m) => m.type === 'f' && m.v === 2)), 'Old Sellin is at home'); act('spark'); ok(k() === LIGHT, 'was given the spark');
      // aboard, by the shore: nothing yet
      const w = islands[0]; p.space = q.id; p.x = 0; p.y = spec(q).deckY; p.z = 2; q.x = w.x + w.r + 60; q.z = w.z; run(3); ok(!s.env.gx, 'no light near land'); q.x = -100; q.z = 490; q.anchor = 0; q.anchorDown = false; run(1); ok(!!s.env.gx && seen.includes('seen'), 'the light shows itself out at sea');
      const t0 = s.env.t; let worst = 0, lost = 0; const ok1 = run(400, () => { const gx = s.env.gx!, gz = s.env.gz!, d = hyp(gx - q.x, gz - q.z) || 1, v = Math.min(11, d * 0.2); if (d > 70) { q.x += ((gx - q.x) / d) * v / 30; q.z += ((gz - q.z) / d) * v / 30; } q.v = 0; q.water = 0; q.holes = 0; worst = Math.max(worst, s.env.storm); lost = Math.max(lost, d); return k() === CLIMB; }); ok(ok1, `led to the rock (chapter ${k()}, ${Math.round(hyp(q.x - R.x, q.z - R.z))} m left)`); ok(lost < 240, `never more than ${Math.round(lost)} m ahead`); ok(worst > 0.95, 'through a full storm'); ok(s.env.day > 0.84 || s.env.day < 0.12, `by night (${s.env.day.toFixed(2)})`); ok(s.env.t - t0 < 260, `in ${Math.round(s.env.t - t0)} seconds`);
      stand(P.foot); act('set'); ok(k() === CLIMB, 'not from the ground'); stand({ ...P.lamp, x: P.lamp.x }, 1.6); act('set'); ok(k() === FIGHT, 'set the glass'); act('light'); ok(k() === FIGHT, 'not before the fight is over');
      let boss = '', most = 0; ok(run(120, () => { const D = s.mobs.filter((m) => m.type === 'd'); most = Math.max(most, D.length); for (const m of D) { if (m.v === 4) boss = m.name ?? ''; ok(ground(m.x, m.z) > 0, 'nobody fights in the sea'); if (m.t > 1.4 || m.st !== 'rise') s.hurt(m, 99, 0, 0, 1); } return k() === KINDLE; }), `beat them all (chapter ${k()})`); ok(boss === 'Orrin Vane', `met ${boss}`); ok(most < 8, `${most} at once`);
      act('light'); ok(k() === LIT && s.env.lit === 1, 'it burns'); run(40); ok(s.env.storm < 0.05, 'the storm goes'); ok(run(120, () => k() === -1), 'the tale ends'); ok(s.env.day > 0.25 && s.env.day < 0.5, `in the morning (${s.env.day.toFixed(2)})`); ok(s.env.lit === 1 && !s.env.gx, 'the lamp still burns'); s.act(1, ['tale', 'begin', FIGHT]); ok(k() === LIGHT, 'after a night’s sleep the tale goes on from the storm');
    }
  });
}
