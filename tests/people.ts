/** Checks on the people on land: everybody has a place to be, a face and a trade. */
import { spots } from '../src/render/folk';
import { HABITS } from '../src/render/people/habits';
import { NEIGHBOURS, personOf } from '../src/render/people/folk';
import { islands } from '../src/world/world';

interface Kit { ok: (c: unknown, m: string) => void; test: (n: string, f: () => void) => void; }
export function peopleTests({ ok, test }: Kit) {
  const havens = islands.filter((i) => i.type === 'haven');
  test('every haven has neighbours about', () => { for (const h of havens) { const S = spots(h); ok(S.length >= 6, `${h.name}: ${S.length} neighbours`); ok(new Set(S.map((s) => s.who)).size === S.length, `${h.name}: nobody is there twice`);
    for (const s of S) { const g = Math.max(0, h.height(s.x!, s.z!)), up = s.y! - g; ok(Number.isFinite(s.x! + s.y! + s.z! + s.yaw!), `${h.name}: ${s.who} is somewhere`); ok(up > -0.25 && up < 4.5, `${h.name}: ${s.who} is ${up.toFixed(2)} m above ground or sea`); }
    for (let i = 0; i < S.length; i++) for (let k = i + 1; k < S.length; k++) ok(Math.hypot(S[i].x! - S[k].x!, S[i].z! - S[k].z!) > 0.6, `${h.name}: ${S[i].who} sits on ${S[k].who}`); } });
  test('a village that lost its furniture still works', () => { const h = Object.assign(Object.create(Object.getPrototypeOf(havens[0])), havens[0], { decor: [] }); const S = spots(h); ok(S.length >= 1 && S.every((s) => Number.isFinite(s.x! + s.z!)), `${S.length} are left`); });
  test('traders and neighbours have a face and a habit', () => { for (const n of [...NEIGHBOURS, ...havens.flatMap((h) => h.npcs.map((n) => n.name))]) { const p = personOf(n); ok(p, `${n} has a face`); ok(p && (p.job in HABITS || p.job === 'idle'), `${n} does ${p?.job}`); for (const v of [1, 2]) ok(personOf(`${n}#${v}`), `${n} has cousins`); } });
}
