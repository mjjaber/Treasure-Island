/** The rules of fishing, and everything a cheat might try. Run by tests/sim.ts. */
import { Catch, CREEL, castable, dayNumber, habitats, odds, orders, packCreel, possible, priceAt, real, RODS, rollFish, spotAt, spots, unpackCreel, worth } from '../src/world/angling';
import { SPECIES } from '../src/world/fish';
import { Rng } from '../src/core/rng';
import { ground, islands } from '../src/world/world';
import { hyp } from '../src/core/math';
import { Ev, PlayerS, spec } from '../src/sim/types';
import type { Sim } from '../src/sim/sim';

interface Kit { ok: (c: unknown, m: string) => void; test: (n: string, f: () => void) => void; mk: (kind?: 'cutter' | 'brig', haven?: number) => { s: Sim; p: PlayerS }; run: (s: Sim, sec: number) => Ev[]; has: (e: Ev[], k: string) => boolean; onDeck: (s: Sim, p: PlayerS) => void; }

export function fishTests({ ok, test, mk, run, has, onDeck }: Kit) {
  /** Someone standing at the end of the first pier, with a float in the water, and a fish that lives there. */
  const angler = () => {
    const { s, p } = mk(), d = islands[0].dock, end = d.len - 1; s.env.day = 0.45; Object.assign(p, { x: d.x + d.dx * end, y: 1.4, z: d.z + d.dz * end }); const x = d.x + d.dx * (end + 9), z = d.z + d.dz * (end + 9); s.events.length = 0;
    return { s, p, x, z, cast: (c: Catch, keep = 1) => { s.env.t += 5; s.act(1, ['catch', c.s, c.g, x, z, keep]); return s.events.splice(0); } };
  };
  const sprat = { s: 0, g: 300 }, trader = (s: Sim, p: PlayerS, role: string) => { const n = islands[0].npcs.find((q) => q.role === role)!; Object.assign(p, { space: 0, x: n.x + 1, y: n.y, z: n.z }); };

  test('fish: every kind can be caught somewhere, some time', () => {
    const found = new Set<number>(), w = { t: 0, day: 0, storm: 1, sx: 300, sz: 300, almanac: 1 }, r = new Rng(5);
    for (let i = 0; i < 1500; i++) { const a = r.range(0, 6.283), q = Math.sqrt(r.next()) * 900, x = Math.cos(a) * q, z = Math.sin(a) * q; if (!castable(x, z)) continue; const H = habitats(x, z, w); for (const day of [0.1, 0.25, 0.5, 0.7, 0.9]) odds(H, day).forEach((o, k) => o > 0 && found.add(k)); }
    for (const q of SPECIES) ok(found.has(q.id), `${q.name} bites nowhere`);
  });
  test('fish: what takes the bait is always believable', () => {
    const { s, x, z } = angler(), r = new Rng(3); let n = 0, rare = 0, lucky = 0;
    for (let i = 0; i < 400; i++) { const c = rollFish(() => r.next(), x, z, s.env)!; n++; if (!real(c) || !possible(SPECIES[c.s], habitats(x, z, s.env), s.env.day)) ok(false, `${SPECIES[c.s].name} ${c.g} g`); if (SPECIES[c.s].rarity > 0) rare++; if (SPECIES[rollFish(() => r.next(), x, z, s.env, 4)!.s].rarity > 0) lucky++; }
    ok(n === 400 && lucky > rare, `luck helps: ${rare} then ${lucky}`); ok(worth({ s: 0, g: 500 }) > worth({ s: 0, g: 100 }), 'bigger is dearer');
  });
  test('fish: an honest catch goes in the creel', () => {
    const a = angler(), e = a.cast(sprat); ok(has(e, 'fish') && has(e, 'creel'), 'events'); ok(a.s.fishery.creel(1).length === 1, 'one fish'); ok(!has(e, 'rew'), 'no gold before it is sold');
    const f = a.cast({ s: 0, g: 200 }, 0); ok(f.some((q) => q[0] === 'rep' && q[2] === 'tide'), 'the tide likes a fish let go'); ok(a.s.fishery.creel(1).length === 1, 'and it is gone');
  });
  test('fish: nobody gets away with a tall story', () => {
    const a = angler(), none = (m: string, e: Ev[]) => ok(!has(e, 'fish') && !a.s.fishery.creel(1).length, m);
    none('unknown species', a.cast({ s: 99, g: 300 })); none('half a species', a.cast({ s: 0.5, g: 300 })); none('negative species', a.cast({ s: -1, g: 300 })); none('a ten kilo sprat', a.cast({ s: 0, g: 10000 })); none('no weight at all', a.cast({ s: 0, g: NaN })); none('a deep fish off the pier', a.cast({ s: 19, g: 90000 })); none('a night fish at noon', a.cast({ s: 15, g: 2000 }));
    a.s.env.t += 9; a.s.act(1, ['catch', 0, 300, a.x + 400, a.z, 1]); none('a float on the horizon', a.s.events.splice(0)); a.s.env.t += 9; a.s.act(1, ['catch', 0, 300, islands[0].x, islands[0].z, 1]); none('a float on a hill', a.s.events.splice(0)); a.s.env.t += 9; a.s.act(1, ['catch']); none('an empty message', a.s.events.splice(0));
    a.p.dead = true; none('a ghost', a.cast(sprat)); a.p.dead = false; a.cast(sprat); a.s.act(1, ['catch', 0, 300, a.x, a.z, 1]); ok(a.s.fishery.creel(1).length === 1, 'two fish in the same second');
  });
  test('fish: a full creel lets the least of them go', () => {
    const a = angler(); for (let i = 0; i < CREEL; i++) a.cast({ s: 0, g: 120 + i * 20 }); ok(a.s.fishery.creel(1).length === CREEL, 'full'); const e = a.cast({ s: 1, g: 1300 }), L = a.s.fishery.creel(1); ok(L.length === CREEL && L.some((c) => c.s === 1) && !L.some((c) => c.g === 120), 'smallest went home'); ok(e.find((q) => q[0] === 'fish')?.[5] === 0, 'and the player hears which');
  });
  test('fish: selling', () => {
    const a = angler(); a.cast(sprat); a.cast({ s: 1, g: 900 }); a.cast({ s: 3, g: 500 }); a.s.act(1, ['fsell', 'keeper', 0, 1, 2]); ok(!has(a.s.events.splice(0), 'rew'), 'not from the pier');
    trader(a.s, a.p, 'keeper'); a.s.act(1, ['fsell', 'keeper', 0, 0, 0, 77, -1, 'x']); let e = a.s.events.splice(0); ok(e.find((q) => q[0] === 'rew')?.[1] === priceAt(sprat, 'keeper'), 'one fish is paid for once'); ok(a.s.fishery.creel(1).length === 2, 'two left'); a.s.act(1, ['fsell', 'tidekeeper', 0]); ok(!has(a.s.events.splice(0), 'rew'), 'the keeper is no tidekeeper');
    a.s.act(1, ['fsell', 'keeper', 0, 1]); e = a.s.events.splice(0); ok(e.find((q) => q[0] === 'rew')?.[1] === priceAt({ s: 1, g: 900 }, 'keeper') + priceAt({ s: 3, g: 500 }, 'keeper'), 'the rest'); ok(!a.s.fishery.creel(1).length, 'empty'); a.s.act(1, ['fsell', 'keeper', 0]); ok(!has(a.s.events.splice(0), 'rew'), 'nothing to sell');
  });
  test('fish: cook’s orders', () => {
    const { s, p } = mk(); trader(s, p, 'keeper'); for (const h of [0, 1, 2]) { const L = orders(h, s.env); ok(L.length === 3 && new Set(L.map((o) => o.s)).size === 3, 'three different fish'); for (const o of L) ok(o.pay > worth({ s: o.s, g: SPECIES[o.s].kg[0] * 1000 }) * o.n && o.text.length < 90, o.text); }
    const o = orders(0, s.env)[0], g = Math.round(SPECIES[o.s].kg[1] * 900), bag = (n: number) => s.fishery.creels.set(1, [{ s: 26, g: 60000 }, ...Array.from({ length: n }, () => ({ s: o.s, g }))]); bag(o.n - 1); s.act(1, ['forder', 0, 0]); ok(!has(s.events.splice(0), 'rew'), 'one short'); bag(o.n); s.act(1, ['forder', 0, 0]); const e = s.events.splice(0); ok(e.find((q) => q[0] === 'rew')?.[1] === o.pay && has(e, 'order'), 'paid'); ok(s.fishery.creel(1).length === 1, 'only those fish are taken'); bag(o.n); s.act(1, ['forder', 0, 0]); ok(!has(s.events.splice(0), 'rew'), 'not twice'); s.act(1, ['forder', 1, 1]); s.act(1, ['forder', 0, 9]); ok(!has(s.events.splice(0), 'rew'), 'not from here, not off the board');
  });
  test('fish: eating and cooking', () => {
    const a = angler(); a.cast(sprat); a.cast(sprat); a.cast(sprat); a.s.act(1, ['fraw', 0]); ok(a.s.events.splice(0).some((q) => q[0] === 'meal' && !q[4]), 'raw, anywhere'); a.s.act(1, ['fcook', 0]); ok(!has(a.s.events.splice(0), 'meal'), 'no stove on a pier');
    for (const k of ['cutter', 'brig'] as const) { const { s, p } = mk(k); s.fishery.creels.set(1, [sprat]); onDeck(s, p); s.act(1, ['fcook', 0]); ok(!has(s.events.splice(0), 'meal'), 'not from the deck'); const v = spec(s.mine!).stations.find((q) => q.type === 'stove')!; Object.assign(p, { x: v.x, y: v.y, z: v.z + 0.9 }); s.act(1, ['fcook', 0]); ok(s.events.splice(0).some((q) => q[0] === 'meal' && q[4]) && !s.fishery.creel(1).length, `${k} stove`); } a.s.act(1, ['ffree', 0]); ok(a.s.fishery.creel(1).length === 1, 'and back over the side');
  });
  test('fish: bringing a creel along', () => {
    const { s } = mk(); s.events.length = 0; s.act(1, ['creel', ...packCreel([sprat, { s: 1, g: 900 }]), 3, 99999999, 88, 2, 'x', null]); ok(s.fishery.creel(1).length === 2, 'only real fish come aboard'); s.act(1, ['creel', 26, 90000]); ok(s.fishery.creel(1).length === 2, 'and only once'); s.leave(1); ok(!s.fishery.creels.has(1), 'forgotten on leaving'); ok(unpackCreel(Array(80).fill(0).flatMap(() => [0, 300])).length === CREEL, 'never more than fits');
  });
  test('fish: places where they gather', () => {
    const w = (t: number, almanac = 7) => ({ t, day: 0.5, storm: 0, sx: 0, sz: 0, almanac }), A = [...spots(w(0))], k = (L: typeof A) => L.map((q) => `${q.x.toFixed(1)},${q.z.toFixed(1)}`).join(), B = [...spots(w(960))]; ok(k(A) === k([...spots(w(50))]), 'stay put all day'); ok(k(A) !== k(B) && dayNumber(960) === dayNumber(0) + 1, 'move at midnight'); ok(k(A) !== k([...spots(w(0, 8))]), 'differ between voyages'); ok(A.length > 30 && A.length < 90, `${A.length} spots`);
    for (const q of A) ok(ground(q.x, q.z) < -1 && castable(q.x, q.z), `${q.id} is in the water`); for (const i of islands.filter((q) => q.type === 'haven')) { const d = i.dock, e = { x: d.x + d.dx * d.len, z: d.z + d.dz * d.len }; ok(A.some((q) => q.isl === i.id && hyp(q.x - e.x, q.z - e.z) < RODS[0].reach + 1), `${i.name} has one off the pier`); } spots(w(0)); ok(spotAt(w(0), A[0].x + 1, A[0].z)?.id === A[0].id && !spotAt(w(0), A[0].x + 40, A[0].z + 400), 'found by position');
  });
  void run;
}
