import { Mood, N, PIECES } from '../src/core/music';
import { SCORES } from '../src/core/scores';
/** Nobody can listen in here, but a tune that stumbles over its own bars or sits beside its chords can be counted. */
export function musicTests({ ok, test }: any) {
  const MOODS: Mood[] = ['title', 'day', 'isle', 'night', 'haven', 'below', 'fight', 'sail', 'dawn', 'dusk', 'north', 'storm', 'boss', 'whale', 'ghost', 'tale', 'finale', 'tavern'];
  test('there is music for every moment', () => { for (const m of MOODS) ok([...PIECES, ...SCORES].some((p) => p.moods.includes(m)), m); const names = [...PIECES, ...SCORES].map((p) => p.name); ok(new Set(names).size === names.length, 'every piece has its own name'); });
  test('the tunes fill their bars and lean on their chords', () => {
    for (const p of SCORES) { ok(p.bass.length > 0 && p.drum.length % p.bar === 0 || p.drum.length % 4 === 0, `${p.name}: drums`); for (const f of p.form) ok(/^[AB][0-3]$/.test(f), `${p.name}: ${f}`);
      for (const k of ['A', 'B'] as const) { const q = p[k], L = q.mel.reduce((a: number, n: N) => a + n[1], 0); ok(Math.abs(L - q.ch.length * p.bar) < 1e-6, `${p.name} ${k}: ${L} beats for ${q.ch.length * p.bar}`); let b = 0, good = 0, all = 0; for (const [d, l] of q.mel) { const i = Math.floor(b / p.bar + 1e-6); if (Math.abs(b - i * p.bar) < 1e-6 && d !== null) { all++; if ([0, 2, 4, 6].includes((((d - q.ch[i]) % 7) + 7) % 7)) good++; else console.log(`     ${p.name} ${k} bar ${i + 1}: ${d} over ${q.ch[i]}`); } b += l; } ok(good >= all * 0.74, `${p.name} ${k}: ${good} of ${all}`); } }
  });
}
