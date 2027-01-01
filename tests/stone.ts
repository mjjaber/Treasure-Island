/** The riddles of the forts and the havens: each is solved here with nothing but what can be read and heard on the island. */
import { DEEDS, memo } from '../src/player/deeds';
import { looks } from '../src/player/deeds/stone/gull';
import type { Game } from '../src/game';
import { Island, islands, Spot } from '../src/world/world';
import { ORDER, SHIPS } from '../src/world/isles/stone/wick';
import { COTES } from '../src/world/isles/stone/gull';
import { TUNE } from '../src/world/isles/stone/ember';

interface Kit { ok: (c: unknown, m: string) => void; test: (n: string, f: () => void) => void; }
export function stoneTests({ ok, test }: Kit) {
  let t = 100, text = '', won: number[][] = []; const nothing: unknown = new Proxy(() => nothing, { get: (_o, k) => (k === Symbol.toPrimitive ? () => 0 : nothing) });
  const g = { meId: 1, env: { get t() { return t; } }, hud: { toast: () => {}, banner: () => {} }, menus: { read: (_a: string, b: string) => { text = b; } }, act: (a: number[]) => won.push(a), view: nothing, player: { hp: 50, b: {} } } as unknown as Game;
  const by = (i: Island, deed: string, n?: number) => i.spots.find((s) => s.deed === deed && (n === undefined || s.n === n)) as Spot, use = (i: Island, deed: string, n?: number, times = 1) => { for (let k = 0; k < times; k++) { t += 6; DEEDS[deed](g, by(i, deed, n), i, true); } };
  /** Solve it, and see whether treasure number 0 came to light exactly once. */
  const solve = (name: string, f: (i: Island) => void) => test(`${name}: the riddle can be solved`, () => { for (const k in memo) delete memo[k]; won = []; const i = islands.find((q) => q.name === name)!, late = globalThis.setTimeout; globalThis.setTimeout = ((h: () => void) => { h(); return 0; }) as unknown as typeof setTimeout; try { f(i); } finally { globalThis.setTimeout = late; } ok(won.filter((a) => a[1] === i.id && a[2] === 0).length === 1, `treasure given ${won.length} times`); for (const k in memo) delete memo[k]; });
  solve('Grimlatch Fort', (i) => { use(i, 'grimlatch-page', 1); ok(/cells 5, 2 and 3, in that order/.test(text), 'the rules name the cells'); use(i, 'grimlatch-bolt'); ok(!won.length, 'locked at first'); use(i, 'grimlatch-wheel', 0, 7); use(i, 'grimlatch-wheel', 1, 4); use(i, 'grimlatch-wheel', 2, 9); use(i, 'grimlatch-bolt'); });
  solve('Cindertooth Fort', (i) => { use(i, 'cindertooth-aim', 1, 9); use(i, 'cindertooth-fire'); ok(!won.length, 'mark eight is the tower'); use(i, 'cindertooth-aim', 0); use(i, 'cindertooth-aim', 2); use(i, 'cindertooth-aim', 2, 2); use(i, 'cindertooth-fire'); });
  solve('Wickhaven', (i) => { use(i, 'wickhaven-page'); const line = (n: number) => text.split('\n').find((l) => l.startsWith(SHIPS[ORDER[n]].toUpperCase())) ?? ''; ok(/very first/.test(line(0)) && /latest/.test(line(4)) && /year the cat was born/.test(line(2)) && /one year after the cat/.test(line(3)) && line(1), 'the book tells the order, one has to be worked out'); use(i, 'wickhaven-ship', ORDER[1]); for (const n of ORDER) use(i, 'wickhaven-ship', n); });
  solve('Port Ember', (i) => { use(i, 'ember-bell', TUNE[0]); use(i, 'ember-bell', TUNE[3]); for (const n of TUNE) use(i, 'ember-bell', n); });
  solve('Gullsrest', (i) => { use(i, 'gullsrest-post', 2); ok(COTES.every((c) => text.includes(c.who.toUpperCase())), 'the board names all four'); COTES.forEach((c, k) => { for (let n = 0; n < 4 && looks(k) !== c.want; n++) use(i, 'gullsrest-vane', k); }); });
}
