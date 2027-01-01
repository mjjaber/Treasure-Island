import { petHerd } from '../src/render/pets';
import { sailorLook } from '../src/sim/door';
import { rests } from '../src/world/legends';
import { perches, PETS, quills } from '../src/world/pets';
import { hyp } from '../src/core/math';
export function petTests({ ok, test, mk }: any) {
  test('every bird waits somewhere dry, and every feather lies somewhere', () => { const P = perches(), Q = quills(), all = [...P, ...Q, ...rests()]; ok(P.length === PETS.filter((p) => p.at).length, `${P.length} perches`); ok(Q.length === 5 && new Set(Q.map((q) => q.i.name)).size === 5, 'five feathers on five islands'); for (const a of all) { ok(a.y > 1, 'dry'); for (const b of all) ok(a === b || hyp(a.x - b.x, a.z - b.z) > 5, `${a.i.name}: not on top of each other`); } for (const p of PETS.slice(1)) ok(p.says.length >= 5 && p.rumour.length > 20 && p.does, `${p.name} has something to say`); });
  test('every bird has a body', () => { for (let n = 1; n < PETS.length; n++) { const g = petHerd(n).mesh.geometry, a = g.getAttribute('position').array as Float32Array; let bad = 0; for (const v of a) if (!Number.isFinite(v)) bad++; ok(!bad && g.index!.count / 3 < 9000, `${PETS[n].name}: ${g.index!.count / 3} triangles`); } });
  test('friends see the whole face, and the bird', () => { const l = [1, 2, 3, 4, 5, 0, 7, 8, 1, 2, 3, 4, 10]; ok(sailorLook(l).join() === [...l, 0, 0].join(), 'all of it'); ok(sailorLook(l.slice(0, 6)).length === 6, 'an old game stays short'); ok(sailorLook([...l, 9, 9, 9]).length === 15, 'no more than that'); const { s, p } = mk(); p.look = l; s.join(p); ok(p.look[12] === 10, 'kept'); });
}
