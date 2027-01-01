import * as THREE from 'three';
import { save } from '../src/core/save';
import { Cloak } from '../src/render/cloak';
import { personJoints, bodyDyes } from '../src/render/people/wardrobe';
import { DYES, Look, OUTFITS } from '../src/render/sailor';
import { B, NB } from '../src/render/bones';
import { CLOAKS, cloakOf, hasCloak, MORNING_CLOAK, WRACK } from '../src/world/cloaks';
/** Cloth on a pair of shoulders, whatever they do. */
export function cloakTests({ ok, test }: any) {
  test('cloaks hang, fly and never tear', () => {
    const j = personJoints(), at: Record<number, number[]> = { [B.hips]: j.hips, [B.chest]: j.chest, [B.thighL]: [-j.thi[0], j.thi[1], j.thi[2]], [B.thighR]: j.thi, [B.shinL]: [-j.kne[0], j.kne[1], j.kne[2]], [B.shinR]: j.kne, [B.footL]: [-j.ank[0], j.ank[1], j.ank[2]], [B.footR]: j.ank, [B.tailL]: [-0.08, 0.99, 0.1], [B.tailR]: [0.08, 0.99, 0.1] }, J = Array.from({ length: NB }, (_, i) => new THREE.Matrix4().makeTranslation(...((at[i] ?? [0, 1, 0]) as [number, number, number])));
    const c = new Cloak(6, true), m = { v: 0, dx: 0, dz: -1, turn: 0, vy: 0, T: 0, seed: 2 }, go = (n: number, o: Partial<typeof m> = {}, wet = false) => { Object.assign(m, { v: 0, turn: 0, vy: 0 }, o); let far = 0, good = true; for (let i = 0; i < n; i++) { m.T += 1 / 50; c.update(1 / 50, J, m, wet, 0.4); far = Math.max(far, c.state.far); good &&= c.state.ok; } return { far, good, hem: c.state.hem, deep: c.state.deep }; };
    const still = go(200), run = go(120, { v: 7 }), spin = go(120, { turn: 7 }), fall = go(60, { vy: -14 }), sea = go(200, { v: 3 }, true); for (const [n, q] of Object.entries({ still, run, spin, fall, sea })) ok(q.good && q.far < 1.9, `${n}: ${q.far.toFixed(2)} m`);
    ok(still.hem > 0.08 && still.deep >= 0.02 && still.deep < 0.7, `it hangs behind: ${still.hem.toFixed(2)}, ${still.deep.toFixed(2)}`); ok(run.hem > still.hem + 0.15, `and flies when we run: ${run.hem.toFixed(2)}`); const was = m.T; for (let k = 0; k < 30; k++) c.update(k % 3 ? 0 : 0.4, J, m, false, 0); ok(c.state.ok && was > 0, 'a stutter does no harm');
  });
  test('cloaks and dyes of a look', () => {
    const l = [0, 5, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 6, 4] as unknown as Look; ok(cloakOf(l) === 6 && cloakOf([0, 1]) === 0 && cloakOf([...l.slice(0, 13), WRACK]) === 0 && cloakOf([...l.slice(0, 13), 77]) === 0, 'only what the tailor has'); const a = bodyDyes(l).main!.c, b = bodyDyes([...l.slice(0, 14), 0] as unknown as Look).main!.c; ok(a.g > a.r && !a.equals(b), 'green it is'); ok(OUTFITS[5].main === 0x34406c, 'the pattern book stays as it was'); for (let k = 0; k < 40; k++) bodyDyes([...l.slice(0, 14), k] as unknown as Look); ok(DYES.length === 13, 'twelve colours');
    save.tale.saga = 3; ok(!hasCloak(save, MORNING_CLOAK), 'not yet'); save.tale.saga = 99; ok(hasCloak(save, MORNING_CLOAK) && CLOAKS[MORNING_CLOAK].how, 'earned'); delete save.tale.saga;
  });
}
