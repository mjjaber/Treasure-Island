/** Rules that keep a voyage honest: strange messages, cargo, ships that are fetched, hunts, levels. */
import { Sim } from '../src/sim/sim';
import { freeze, thaw } from '../src/sim/logbook';
import { knock, pose } from '../src/sim/door';
import { inReach } from '../src/sim/berth';
import { GIFTS, RAISE, reward } from '../src/sim/levels';
import { alongside, holdPays } from '../src/sim/trade';
import { offers } from '../src/sim/voyages';
import { Act, Ev, Fac, PlayerS, spec, Voyage } from '../src/sim/types';
import { DIVES, MAWS } from '../src/world/layout';
import { ground, islands, nearestIsland } from '../src/world/world';
import { halfW } from '../src/world/shipspec';
import { LOOT } from '../src/render/items';
import { hyp } from '../src/core/math';
import { appraisal, misplaced } from '../src/player/harbour';
import type { Game } from '../src/game';
import { Rng } from '../src/core/rng';

interface Kit { ok(c: unknown, m: string): void; test(n: string, f: () => void): void; mk(kind?: 'cutter' | 'brig', haven?: number): { s: Sim; p: PlayerS }; run(s: Sim, sec: number, f?: () => boolean | void): Ev[]; onDeck(s: Sim, p: PlayerS): void; }
export function rulesTests({ ok, test, mk, run, onDeck }: Kit) {
  const LV = { map: 1, lamp: 1, tide: 1 }, H = [0, 1, 2].map((i) => islands[i]), take = (s: Sim, k: string, lv = LV) => { for (let b = 0; b < 60; b++) { const v = offers(H[0], b, lv).find((q) => q.kind === k); if (v) { s.start(v, H[0]); return s.voyage as Voyage; } } throw new Error('no ' + k); };
  const gold = (L: Ev[]) => L.filter((e) => e[0] === 'rew').reduce((a, e) => a + +e[1], 0), toasts = (L: Ev[]) => L.filter((e) => e[0] === 'toast').map((e) => String(e[2])), news = (s: Sim) => s.events.splice(0), berth = (i: typeof H[0]) => ({ x: i.dock.x + i.dock.dx * 30, z: i.dock.z + i.dock.dz * 30 }), master = (i: typeof H[0]) => i.npcs.find((n) => n.role === 'harbour')!;
  const stow = (s: Sim, k: string) => { const m = s.mine!, sp = spec(m); return s.spawnItem(k, 1, sp.deckY + 0.3, 1, m.id); };

  test('an odd message from a friend never stops the sea', () => {
    const was = console.warn; let odd = 0; console.warn = () => { odd++; };
    try {
      const NAMES = ['wheel', 'sail', 'trim', 'auto', 'anchor', 'crank', 'fire', 'fling', 'patch', 'bail', 'hit', 'pick', 'drop', 'light', 'sell', 'unload', 'dig', 'stash', 'eat', 'voy', 'unvoy', 'ring', 'ship', 'buy', 'look', 'emote', 'say', 'deed', 'secret', 'flare', 'creel', 'catch', 'fsell', 'forder', 'fcook', 'fraw', 'ffree', 'deep', 'float', 'folk', 'tale', 'soup', 'constructor'];
      const BAD = ['x', null, undefined, NaN, Infinity, -Infinity, -1, 1.5, 99, 1e12, -1e12, 1e308, {}, [], [3], true, '', 'constructor', '__proto__'], r = new Rng(77); let worst = 0, thrown = '', holes = 0, lost = 0;
      for (let round = 0; round < 60; round++) {
        const { s, p } = mk(round % 2 ? 'brig' : 'cutter'); if (round % 3) onDeck(s, p); else Object.assign(p, { x: H[0].dock.x, y: H[0].dock.y, z: H[0].dock.z }); s.enemy(s.mine!.x + 90, s.mine!.z, 'cutter'); stow(s, 'chest1'); stow(s, 'keg');
        for (let k = 0; k < 260; k++) {
          // a good id now and then, so that the rest of the message gets as far as it can
          const ids = [s.mine?.id ?? 0, s.ships[s.ships.length - 1]?.id ?? 0, ...s.items.map((i) => i.id), ...s.mobs.map((m) => m.id)], n = r.int(0, 8), a = [r.pick(NAMES), ...Array.from({ length: n }, (_, i) => (i === 0 && r.chance(0.6) ? r.pick(ids) : r.chance(0.3) ? r.int(0, 3) : r.pick(BAD)))] as unknown as Act;
          try { s.act(1, a); } catch (e) { thrown ||= `${JSON.stringify(a)}: ${(e as Error).message}`; } for (const e of s.events.splice(0)) { if (e[0] === 'rew') worst = Math.max(worst, +e[1]); if (e.some((v) => typeof v === 'number' && !Number.isFinite(v))) holes++; } if (k % 40 === 0) s.step(1 / 30);
        }
        run(s, 6); if (JSON.stringify(freeze(s)).includes('"$n"')) holes++; if (!s.mine) lost++; else if (!thaw(JSON.parse(JSON.stringify(freeze(s))))) holes++;
      }
      ok(!thrown, `nothing is thrown: ${thrown}`); ok(!holes, `${holes} holes in the numbers`); ok(!lost, `${lost} ships lost for good`); ok(worst < 2000, `never pays more than ${worst}`);
      // the four that were found
      const { s, p } = mk(); const id = s.mine!.id; onDeck(s, p); s.act(1, ['look', -1, 0, 0, 0]); ok(s.mine!.look.every((q) => Number.isInteger(q) && q >= 0), 'a look is four places in four lists'); s.act(1, ['ship', 'raft', 0, 0, 0, 0, 'x', 0]); s.act(1, ['ship', 'cutter', 0, 0, 0, 0, 'x', 99]); s.act(1, ['ship', 'cutter', 0, 0, 0, 0, 'x', 5]); ok(s.mine?.id === id, 'no such ship, no such haven: the old one stays');
      s.act(1, ['wheel', 'x']); s.act(1, ['crank']); s.act(1, ['crank', -1e9]); run(s, 1); ok(Number.isFinite(s.mine!.x + s.mine!.yaw) && s.mine!.anchor <= 1, 'the wheel and the anchor take it calmly'); const k = offers(H[0], 0, LV).findIndex((v) => v.kind === 'bounty'); s.act(1, ['voy', 0, k, 1, 1e12, 1]); ok(s.voyage!.tier < 8 && reward(s.voyage!) < 900, `a bounty of ${reward(s.voyage!)}`);
      for (const a of [null, 'x', 3, [], [3], [{}], ['dev', 'kraken'], ['sail', ...Array(500).fill(1)]]) knock(s, 1, a); ok(!odd && !s.mobs.some((m) => m.type === 't') && s.mine!.sailT === 0, 'what is not an order is not followed'); s.act = () => { throw new Error('a hole in the rules'); }; knock(s, 1, ['eat']); ok(odd === 1, 'and if something does break, only that message is lost');
      const q = { ...p }; for (const a of [null, 'x', [], [null, 'x', 1e999, 'y', {}, 77, 'constructor', '<b>', 'x', 'jx', -5, 0, ['x', null]]]) pose(q, a, s.ships); ok([q.x, q.y, q.z, q.yaw, q.pitch, q.hp, q.sp].every(Number.isFinite) && q.space === 0 && q.anim === 'idle' && q.tool === '' && q.st === '', 'a pirate always stands somewhere'); pose(q, [1, 2, 3, 0.5, -0.2, s.mine!.id, 'helm', 'pistol', 80, 'helm', 2, 0, [1, 2]], s.ships); ok(q.x === 1 && q.space === s.mine!.id && q.anim === 'helm' && q.tool === 'pistol' && q.st === 'helm' && q.hp === 80, 'and an honest one exactly where they are');
    } finally { console.warn = was; }
  });

  test('crates are paid for where they are expected, and only there', () => {
    const { s, p } = mk(); const v = take(s, 'haul'), m = s.mine!, n = master(H[0]), C = s.items.filter((i) => i.voy === v.id); Object.assign(p, { x: n.x, y: n.y, z: n.z }); news(s);
    s.act(1, ['pick', C[0].id]); news(s); s.act(1, ['sell', 'harbour']); let e = news(s); ok(!gold(e) && p.carry === C[0].id && C[0].holder === 1, 'not bought at home'); ok(e.some((q) => q[0] === 'give' && q[2] === C[0].id), 'the hands keep the crate'); ok(toasts(e).some((t) => t.includes(v.where)), `it says where they belong: ${toasts(e)}`);
    s.act(1, ['drop', 1, 1.6, 0, m.id]); for (const c of C.slice(1)) { s.act(1, ['pick', c.id]); s.act(1, ['drop', 0, 1.6, 0, m.id]); } const t = stow(s, 'chest1'); news(s); s.act(1, ['unload']); e = news(s); ok(C.every((c) => s.items.includes(c)) && !v.done && !s.items.includes(t), 'from the deck only the treasure is sold'); ok(gold(e) > 150 && gold(e) < 210, `for its own price: ${gold(e)}`); ok(toasts(e).some((q) => q.includes(v.where)), 'and the crates stay aboard');
    Object.assign(m, berth(islands[v.isl])); s.act(1, ['unload']); e = news(s); ok(v.done && gold(e) > 600 && gold(e) < 850, `delivered: ${gold(e)}`);
    // a crate that an older logbook still has lying about is a crate like any other, also while new ones are under way
    { const t = mk().s, w = take(t, 'haul'), old = t.spawnItem('crate', 0, 1.8, 0, t.mine!.id, { voy: 4321 }); Object.assign(t.mine!, berth(islands[w.isl])); news(t); t.act(1, ['unload']); const g = gold(news(t)); ok(!t.items.includes(old) && w.got === 0 && g < LOOT.crate.value * 1.1, `an old crate brings ${g} and does not count as delivered`); }
    // the same contract over and over brings nothing
    let free = 0; for (let k = 0; k < 5; k++) { take(s, 'haul'); Object.assign(s.mine!, berth(H[0])); s.act(1, ['unvoy']); s.act(1, ['unload']); take(s, 'haul'); take(s, 'dive'); s.act(1, ['unload']); free += gold(news(s)); } ok(free === 0, `taken and set aside ten times: ${free} gold`); ok(!s.items.some((i) => i.k === 'crate'), 'no crates are left behind');
    const w = take(s, 'haul'), c = s.items.find((i) => i.voy === w.id)!; p.carry = 0; s.act(1, ['pick', c.id]); ok(p.carry === c.id, 'one in the hands'); news(s); s.act(1, ['unvoy']); ok(!p.carry && !s.items.includes(c) && news(s).some((q) => q[0] === 'give' && q[1] === 1 && !q[2]), 'is taken back as well');
  });

  test('a full hold sold at once pays more', () => {
    for (const [n, more] of [[1, 1], [2, 1], [3, 1.15], [5, 1.15], [6, 1.3], [8, 1.3], [9, 1.5], [14, 1.5]]) { let sum = 0, say = ''; const { s } = mk(); for (let k = 0; k < 60; k++) { for (let i = 0; i < n; i++) stow(s, 'chest2'); news(s); s.act(1, ['unload']); const e = news(s).find((q) => q[0] === 'rew')!; sum += +e[1]; say = String(e[4]); } const got = sum / 60 / n / LOOT.chest2.value; ok(Math.abs(got - more) < 0.035, `${n} pieces pay ${got.toFixed(2)}`); ok(more === 1 ? !/more/.test(say) : say.includes(`${Math.round((more - 1) * 100)}% more for ${holdPays(n).name}`), say); }
    const { s } = mk(); const v = take(s, 'haul'); for (const c of s.items.filter((i) => i.voy === v.id)) Object.assign(c, { space: s.mine!.id, x: 0, y: 1.8, z: 0 }); stow(s, 'chest1'); stow(s, 'chest1'); Object.assign(s.mine!, berth(islands[v.isl])); const a = alongside(s.items, s.mine!, v); ok(a.sold.length === 5 && a.loot === 2 && !a.stay.length, 'crates have a price of their own and do not fill the hold'); news(s); s.act(1, ['unload']); ok(!news(s).some((q) => /more for/.test(String(q[4]))), 'so there is nothing extra for them');
  });

  test('a ship that is brought round brings her treasure, if she lay close by', () => {
    const all = (s: Sim, L: { id: number }[]) => L.every((i) => s.items.some((q) => q.id === i.id && q.space === s.mine!.id));
    for (const [from, to] of [['cutter', 'cutter'], ['cutter', 'brig'], ['brig', 'cutter'], ['brig', 'brig']] as const) {
      const { s } = mk(from), m = s.mine!, sp = spec(m), d = H[0].dock; Object.assign(m, { x: m.x + d.dx * 110, z: m.z + d.dz * 110, balls: 3, planks: 0, food: 25, holes: 5, water: 0.5 }); const L = [stow(s, 'chest1'), s.spawnItem('relic', 0, sp.holdY + 0.3, -3, m.id), s.spawnItem('chest3', 1, sp.qdY + 0.3, sp.L / 2 - 1.5, m.id), s.spawnItem('crate', -1, sp.deckY + 0.3, -sp.L * 0.3, m.id)]; s.act(1, ['unload']); ok(toasts(news(s)).some((t) => /alongside/.test(t)), 'too far out to unload');
      s.act(1, ['ship', to, 0, 0, 0, 0, 'N', 0]); const q = s.mine!, b = spec(q); ok(q.id !== m.id && q.kind === to && all(s, L), `${from} to ${to}: ${s.items.filter((i) => i.space === q.id).length} of 4 came along`); ok(!news(s).some((e) => e[0] === 'toast'), 'nothing to explain'); for (const i of s.items) ok(Math.abs(i.x) < halfW(b, i.z) && Math.abs(i.z) < b.L / 2 && i.y > b.holdY && i.y < b.qdY + 1.4, `${i.k} lies in the ship: ${[i.x, i.y, i.z].map((k) => k.toFixed(1))}`);
      if (from === to) ok(q.balls === 3 && q.planks === 0 && q.food === 25, `supplies are as they were: ${q.balls} ${q.planks} ${q.food}`); else ok(q.balls === 40 && q.planks === 14 && q.food === 25, 'another ship never comes with less'); ok(!q.holes && !q.water, 'but the harbour mends her'); news(s); s.act(1, ['unload']); ok(gold(news(s)) > 900, 'and now it can be sold');
    }
    { const { s } = mk(), m = s.mine!; Object.assign(m, { x: 90, z: -560 + 400 }); ok(!inReach(m, H[0]), 'far away'); const L = [stow(s, 'chest1'), stow(s, 'relic')], isl = nearestIsland(m.x, m.z).name; news(s); s.act(1, ['ship', 'cutter', 0, 0, 0, 0, 'N', 0]); const e = news(s); ok(!s.items.some((i) => i.space) && L.every((i) => i.fl && i.bag), 'the treasure stays behind, on air bags'); ok(toasts(e).some((t) => t.includes(isl)), `and it says where: ${toasts(e)}`); s.players.get(1)!.x = H[0].x; s.players.get(1)!.z = H[0].z; run(s, 600); ok(L.every((i) => s.items.includes(i)) && hyp(L[0].x - m.x, L[0].z - m.z) < 40, 'ten minutes later it is still there'); run(s, 720); ok(!L.some((i) => s.items.includes(i)), 'but not for ever'); }
    { const { s, p } = mk(), i = islands.find((q) => q.name === 'Hushwater')!, m = s.mine!; Object.assign(m, { x: i.x + i.r + 60, z: i.z }); const c = stow(s, 'chest3'); m.sink = 0.99; Object.assign(p, { x: m.x, y: -1, z: m.z }); run(s, 120); ok(s.mine && !inReach(s.mine, i) && s.items.includes(c) && c.fl, 'a wreck far from home leaves its treasure to the swimmers'); c.keep = 0; run(s, 110); ok(s.items.includes(c), 'nothing is cleared away beside them'); Object.assign(p, { x: H[0].x, z: H[0].z }); run(s, 60); ok(!s.items.includes(c), 'only when nobody is left'); }
    { const { s } = mk(), i = s.spawnItem('chest1', H[0].x + 300, 0, H[0].z, 0); let n = 0; const b = H[0].digs[0] ?? islands[3].digs[0]; Object.assign(i, { x: b.x, z: b.z, fl: true, bag: true, y: 0 }); for (const e of run(s, 3)) if (e[0] === 'sfx' && e[1] === 'plip') n++; ok(!n && !i.bag && !i.fl, `an air bag that is washed ashore lies still (${n} splashes)`); }
  });

  test('the harbourmaster tells the truth about your ship', () => {
    const { s, p } = mk(), at = (i: typeof H[0]) => appraisal({ myShip: () => s.mine, items: s.items, voyage: s.voyage } as unknown as Game, i), m = s.mine!; ok(/Three pieces .* 15%/.test(at(H[0])), 'nothing aboard: what a full hold would bring'); stow(s, 'chest1'); ok(/^1 piece to sell. Bring me 3 at once/.test(at(H[0])), at(H[0])); for (let i = 0; i < 6; i++) stow(s, 'chest1'); ok(/^7 pieces to sell. I call that a full hold and pay 30% more. Bring me 9 at once and I pay 50% more.$/.test(at(H[0])), at(H[0]));
    const d = H[0].dock; Object.assign(m, { x: m.x + d.dx * 120, z: m.z + d.dz * 120 }); ok(/too far out to unload. I can bring her round, treasure and all/.test(at(H[0])), at(H[0])); ok(/left afloat near/.test(at(H[1])), at(H[1])); s.items.length = 0; ok(!/treasure/.test(at(H[1])), 'an empty ship can be sent for from anywhere');
    Object.assign(m, berth(H[0])); const v = take(s, 'haul'), C = s.items.filter((i) => i.voy === v.id); for (const c of C) Object.assign(c, { space: m.id, x: 0, y: 1.8, z: 0 }); ok(at(H[0]) === `The crates of spice I leave alone. Those are for ${v.where}.`, at(H[0])); Object.assign(m, berth(islands[v.isl])); ok(/^3 crates of spice, just as it was promised/.test(at(islands[v.isl])) && !/too far|alone/.test(at(islands[v.isl])), at(islands[v.isl]));
    const hands = (i: typeof H[0]) => misplaced({ player: { carry: C[0].id }, items: s.items, voyage: s.voyage } as unknown as Game, i.x, i.z); C[0].holder = p.id; ok(hands(H[0])?.label === `This is for ${v.where}`, 'no button to sell it at home'); ok(hands(islands[v.isl]) === null, 'but there is one where it is expected'); s.voyage = null; ok(hands(H[0]) === null, 'and any other crate is sold anywhere');
  });

  test('hunted ships start at sea, and leave when the hunt is called off', () => {
    let bad = '', shore = 999; for (const h of H) for (let b = 0; b < 200; b++) { const v = offers(h, b, LV).find((q) => q.kind === 'hunt')!; for (const i of islands) shore = Math.min(shore, hyp(i.x - v.x, i.z - v.z) - i.r); if (ground(v.x, v.z) > -12 || H.some((q) => hyp(q.x - v.x, q.z - v.z) < 200)) bad ||= `${h.name} board ${b}`; } ok(!bad, `on deep water: ${bad}`); ok(shore >= 60, `closest shore ${shore.toFixed(0)} m`);
    { const { s, p } = mk(); onDeck(s, p); for (let k = 0; k < 10; k++) { take(s, 'hunt'); if (k % 2) s.act(1, ['unvoy']); } take(s, 'xmap'); ok(!s.ships.some((q) => q.team), `ten hunts called off leave ${s.ships.length - 1} ships`); }
    { const { s, p } = mk(); onDeck(s, p); take(s, 'hunt'); const f = s.ships.find((q) => q.team)!, m = s.mine!; Object.assign(m, { x: f.x + 90, z: f.z }); s.act(1, ['unvoy']); ok(s.ships.includes(f), 'one in plain sight does not vanish'); Object.assign(m, berth(H[0])); const o = [[-700, 0], [700, 0], [0, 700], [0, -700]].map(([x, z]) => ({ x, z })).sort((a, b) => hyp(b.x - m.x, b.z - m.z) - hyp(a.x - m.x, a.z - m.z))[0]; run(s, 300, () => { if (s.ships.includes(f)) Object.assign(f, o); return !s.ships.includes(f); }); ok(hyp(o.x - m.x, o.z - m.z) > 700 && !s.ships.includes(f), `but she goes once she is out of sight, ${hyp(o.x - m.x, o.z - m.z).toFixed(0)} m away`); }
    { const { s, p } = mk(); onDeck(s, p); take(s, 'hunt'); const f = s.ships.find((q) => q.team)!; Object.assign(f, { x: 400, z: -700 }); run(s, 300); ok(s.ships.includes(f), 'a hunt that is on keeps its ship'); const old = thaw(JSON.parse(JSON.stringify({ ...freeze(s), voyage: null }))) as Sim | null; ok(old && old.ships.some((q) => q.team), 'an older logbook still has the ship of a hunt long forgotten'); old!.voyage = null; old!.join({ ...p }); run(old!, 300); ok(!old!.ships.some((q) => q.id === f.id), 'she sails off as well'); }
  });

  test('you get the contract you read', () => {
    const { s } = mk(), T = (b: number) => offers(H[0], b, LV).map((v) => v.title), pick = (slot: number, ...page: number[]) => { s.voyage = null; s.act(1, ['voy', 0, slot, 1, 1, 1, ...page]); return s.voyage?.title as string | undefined; }; s.env.t = 1801;
    for (let i = 0; i < 9; i++) { ok(pick(i, 2) === T(2)[i], `the page was turned a moment ago: ${pick(i, 2)}`); ok(pick(i, 3) === T(3)[i] && pick(i) === T(3)[i], 'this page'); ok(pick(i, 4) === T(4)[i], 'a friend whose clock runs ahead'); } ok(T(2).some((t, i) => t !== T(3)[i]), 'pages differ'); news(s); for (const p of [0, 1, 5, 2.5, -1, 1e9]) ok(!pick(0, p), `page ${p} is long gone`); ok(toasts(news(s)).length === 6, 'and it says so'); s.env.t = 5; ok(!pick(0, -1), 'there was no page before the first'); for (let i = 0; i < 12; i++) pick(i, 0); ok(!pick(9, 0) && !pick(-1, 0) && !pick(1.5, 0), 'only what is on the board');
    for (const lv of [1, 4, 9, 20]) for (const h of H) { const a = JSON.stringify(offers(h, 7, { map: lv, lamp: lv, tide: lv })), b = JSON.stringify(offers(h, 7, { map: lv, lamp: lv, tide: lv })); ok(a === b, 'everybody reads the same board'); }
  });

  test('bottles keep washing ashore', () => {
    const { s, p } = mk(); onDeck(s, p); for (let k = 0; k < 40; k++) s.spawnItem('bottle', -600 + k * 20, 0, -60, 0); const f = () => s.items.filter((i) => i.k === 'bottle' && i.fl).length, sand = () => s.items.filter((i) => i.k === 'bottle' && !i.fl).length, was = f(); ok(was > 25, `${was} adrift`); const first = sand(); for (let k = 0; k < 1500; k++) { if (s.mine) { s.mine.holes = 0; s.mine.water = 0; } s.step(0.5); } s.events.length = 0; ok(f() < was, `those far away are cleared, ${f()} left`); ok(sand() > first && sand() >= 7, `${sand()} on the beaches`); ok(s.items.filter((i) => i.k === 'bottle' && !i.fl).every((i) => ground(i.x, i.z) > -0.4), 'on sand');
  });

  test('a bottle adrift far from everybody is cleared away', () => {
    const { s, p } = mk(); onDeck(s, p); const m = s.mine!, far: { x: number; z: number }[] = []; for (let x = -800; x <= 800; x += 50) for (let z = -800; z <= 800; z += 50) if (hyp(x - m.x, z - m.z) > 720 && ground(x, z) < -12) far.push({ x, z }); ok(far.length > 20, `${far.length} far places`); const L = far.slice(0, 20).map((q) => s.spawnItem('bottle', q.x, 0, q.z, 0)), near = s.spawnItem('bottle', m.x + 90, 0, m.z + 90, 0); Object.assign(near, { fl: true }); for (const i of L) i.fl = true; run(s, 60); ok(!L.some((i) => i.fl && s.items.includes(i)), `${L.filter((i) => s.items.includes(i)).length} of 20 left`); ok(s.items.includes(near), 'one close to the ship is not');
  });

  test('nobody is sent into The Maw by surprise', () => {
    const wreck = DIVES.find((d) => hyp(d.x - MAWS.x, d.z - MAWS.z) < MAWS.r)!; let green = 0, told = 0, seen = 0; for (const h of H) for (let b = 0; b < 200; b++) for (const t of [1, 2, 3, 4, 7, 20]) for (const v of offers(h, b, { ...LV, tide: t })) if (v.where === wreck.name) { if (t < 4) green++; else { seen++; if (v.tier === 3 && /Gallowmaw/.test(v.text)) told++; } } ok(!green, `${green} contracts for beginners lead to ${wreck.name}`); ok(seen > 50 && told === seen, `${told} of ${seen} warn of the shark and are marked deadly`);
    const { s, p } = mk(); Object.assign(s.mine!, { x: MAWS.x, z: MAWS.z }); const g = s.mob('m', MAWS.x, MAWS.z, 0, { y: -1 }); const bites = (y: number) => { let n = 0; for (let k = 0; k < 90; k++) { Object.assign(p, { space: 0, x: g.x, z: g.z, y }); s.step(1 / 30); for (const e of s.events.splice(0)) if (e[0] === 'dmg' && +e[2] === 45) n++; } return n; }; ok(!bites(-11.5), 'it does not bite a diver ten metres below it'); ok(bites(-2) > 0, 'but it does bite');
  });

  test('a good name with a company is worth something', () => {
    // how much a board has to offer, and how hard it says it is
    const sum = (f: Fac, l: number) => { let worth = 0, hard = 0, gold = 0; for (const h of H) for (let b = 0; b < 60; b++) for (const v of offers(h, b, { ...LV, [f]: l })) { if (v.fac !== f) continue; const maw = /Gallowmaw/.test(v.text); gold += reward(v); worth += v.need * 7 + v.tier * 10; if (v.fac !== 'tide' || !maw) hard += v.tier; } return { worth, hard, gold }; };
    for (const f of ['map', 'lamp', 'tide'] as Fac[]) { const at = Array.from({ length: 21 }, (_, l) => sum(f, Math.max(1, l))), G = GIFTS[f].map((g) => g[0]), n = H.length * 60 * 3; for (let l = 2; l <= 20; l++) { ok((at[l].worth !== at[l - 1].worth) === G.includes(l), `${f} level ${l} ${G.includes(l) ? 'brings what the board promises' : 'brings nothing unannounced'}`); ok(at[l].gold >= at[l - 1].gold + n * RAISE, `${f} level ${l} pays better`); } }
    const words = (l: number) => offers(H[0], 3, { ...LV, tide: l }).filter((v) => v.fac === 'tide' && !/Gallowmaw/.test(v.text)).map((v) => v.tier).sort().join(); ok(words(1) === '1,1,2' || words(1) === '1,2', words(1)); for (const l of [5, 8, 20]) ok(offers(H[1], 11, { ...LV, tide: l }).every((v) => v.fac !== 'tide' || v.tier < 3 || /Gallowmaw/.test(v.text)), 'an easy dive is not called deadly because you are liked');
    const { s, p } = mk(), v = take(s, 'dive', { ...LV, tide: 5 }), R = s.items.filter((i) => i.voy === v.id); ok(v.need === (v.tier === 2 ? 2 : 4) && R.length === v.need, `${R.length} down there, ${v.need} wanted`); news(s); for (const r of R) { s.act(1, ['pick', r.id]); s.act(1, ['drop', p.x, p.y, p.z, 0]); } const e = news(s).find((q) => q[0] === 'rew')!; ok(v.done && +e[1] === 60 + v.tier * 50 + RAISE * 4, `bonus ${e[1]}`); const w = take(s, 'haul', { ...LV, tide: 3 }); ok(w.need === 4 && /^Four/.test(w.text) && s.items.filter((i) => i.voy === w.id).length === 4, 'four crates stand on the dock');
  });
}
