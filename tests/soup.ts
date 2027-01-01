/** Soup for a Kraken, from the first onion to the last present, by the host's rules alone. */
import { SPECIES } from '../src/world/fish';
import { hyp } from '../src/core/math';
import { spec } from '../src/sim/types';
import { Sim } from '../src/sim/sim';
import { INKWELL } from '../src/world/layout';
import { CARRY, COOK, DINNER, FULL, ONIONS, onionSpots } from '../src/world/soup';
import { ground, islands } from '../src/world/world';
import { reach } from './isles';

interface Kit { ok: (c: unknown, m: string) => void; test: (n: string, f: () => void) => void; mk: (kind?: 'cutter' | 'brig') => { s: Sim; p: any } }
export function soupTests({ ok, test, mk }: Kit) {
  const fish = (n: number) => Array.from({ length: n }, (_, i) => ({ s: i, g: Math.round((SPECIES[i] as any).g?.[0] ?? 500) }));
  const go = (kind: 'cutter' | 'brig') => {
    const { s, p } = mk(kind), q = s.mine!, seen: string[] = []; const run = (sec: number, f?: () => boolean) => { for (let t = 0; t < sec; t += 1 / 30) { s.step(1 / 30); for (const e of s.events) if (e[0] === 'tale' || e[0] === 'kraken') seen.push(e.join(':')); s.events.length = 0; if (f?.()) return true; } return !f; };
    const act = (...a: any[]) => s.act(1, ['soup', ...a]), k = () => s.tales.soup.k, stand = (o: any) => { p.space = 0; p.x = o.x; p.y = o.y; p.z = o.z; }, aboard = (z = 2) => { p.space = q.id; p.x = 0; p.y = spec(q).deckY; p.z = z; }, at = (x: number, z: number) => { q.x = x; q.z = z; q.v = 0; q.water = 0; q.holes = 0; }; return { s, p, q, run, act, k, stand, aboard, at, seen };
  };
  test('fire onions grow where they can be reached', () => { const L = onionSpots(), I = islands.find((i) => i.name === 'Kettle Isle')!, can = reach(I); ok(L.length === 3, 'three of them'); L.forEach((o, i) => { ok(o.y > 1 && Math.abs(ground(o.x, o.z) - o.y) < 0.1, `onion ${i} on dry ground`); ok(can(o.x, o.y, o.z, 2, 2), `onion ${i} can be walked to`); for (let j = 0; j < i; j++) ok(hyp(o.x - L[j].x, o.z - L[j].z) > 8, `onions ${i} and ${j} are apart`); }); });
  test('soup for a kraken, from the first onion to the last present', () => {
    for (const kind of ['cutter', 'brig'] as const) {
      const { s, p, q, run, act, k, stand, aboard, at, seen } = go(kind), O = onionSpots(); act('begin', 0); ok(k() === ONIONS && s.env.tale?.startsWith('soup:0'), 'begun'); act('cook'); act('ring'); ok(k() === ONIONS, 'no skipping ahead');
      stand({ ...O[0], x: O[0].x + 12 }); act('onion', 0); ok(s.tales.soup.got === 0, 'not from far away'); O.forEach((o, i) => { stand(o); act('onion', i); act('onion', i); }); ok(k() === COOK, 'three onions');
      const keep = islands[0].npcs.find((n) => n.role === 'keeper')!; stand(keep); act('cook'); ok(k() === COOK, 'no soup without fish'); s.fishery.creels.set(1, fish(5)); act('cook'); ok(k() === CARRY && s.fishery.creel(1).length === 2, 'three fish for the pot, the rest stay yours'); const pot = () => s.items.find((i) => i.k === 'soup'); ok(pot()?.holder === 1 && p.carry === pot()!.id, 'the pot is in your arms');
      // a calm trip keeps nearly all of it
      aboard(); at(INKWELL.x - 300, INKWELL.z); s.act(1, ['drop', 0, spec(q).deckY + 0.3, 1, q.id]); s.env.storm = 0; run(30); ok(s.tales.soup.level > 60, `${s.tales.soup.level.toFixed(0)}% after a calm half minute`); act('ring'); ok(k() === CARRY, 'nobody hears it from here');
      at(INKWELL.x + 10, INKWELL.z); run(4); ok(!s.krak, 'no kraken comes unasked while there is soup'); act('ring'); ok(k() === DINNER && s.calm, 'it comes to dinner'); s.act(1, ['pick', pot()!.id]); ok(!pot()!.holder, 'hands off, it is served'); const hp = p.hp, holes = q.holes; ok(run(40, () => k() === FULL), 'and eats'); ok(!pot(), 'the pot is gone'); ok(q.holes === holes && !seen.some((e) => e.startsWith('dmg')), 'without a scratch on the ship'); ok(hp === p.hp, 'or the cook');
      for (const e of ['took', 'slurp', 'hum']) ok(seen.some((t) => t === `tale:0:${e}`), `heard: ${e}`); const G = s.items.filter((i) => i.space === q.id).map((i) => i.k); for (const g of ['chest3', 'chest2', 'pearl']) ok(G.includes(g), `left a ${g} on deck`); ok(run(30, () => !s.krak) && k() === -1 && !s.env.tale, 'then it sinks away, and the tale is over');
      // friends for good
      run(20); ok(!s.krak, 'no ambush'); s.startKraken(q, true); const m = s.mobs.find((n) => n.type === 't')!, was = m.hp; s.act(1, ['hit', m.id, 30]); ok(m.hp === was, 'a guest cannot be hurt by accident'); s.endKraken(false); run(4); s.act(1, ['fire', q.id, 0, 0, 0]); ok(!!s.krak && !s.calm, 'unless you shoot first');
    }
  });
  test('soup and weather do not mix', () => {
    const { s, q, run, act, k, aboard, at, seen } = go('cutter'); act('begin', 2); ok(k() === CARRY, 'picked up where it stopped'); aboard(); at(INKWELL.x - 300, INKWELL.z - 150); act('cook'); s.act(1, ['drop', 0, spec(q).deckY + 0.3, 1, q.id]); q.roll = 0; ok(run(60, () => { q.roll = 0.5; return !s.items.some((i) => i.k === 'soup'); }) && seen.includes('tale:0:spilt'), 'a hard roll spills it'); ok(k() === CARRY, 'but the tale goes on'); act('cook'); ok(s.items.some((i) => i.k === 'soup') && s.tales.soup.level === 100, 'a second helping');
    const i = s.items.find((n) => n.k === 'soup')!; s.act(1, ['drop', INKWELL.x - 300, 0.2, INKWELL.z - 190, 0]); i.fl = true; ok(run(20, () => !s.items.includes(i)), 'overboard it is lost'); act('stop'); ok(k() === -1 && !s.items.some((n) => n.k === 'soup'), 'put away for another day');
    s.act(1, ['tale', 'begin', 0]); act('begin', 0); ok(s.env.tale!.startsWith('lamp'), 'one tale at a time');
  });
}
