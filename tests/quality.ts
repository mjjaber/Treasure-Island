/** The quality governor on pretend devices: it must end up with the best picture each of them can hold, and not wobble. */
import { Governor, rate } from '../src/render/quality';
type Kit = { ok: (c: unknown, m: string) => void; test: (n: string, f: () => void) => void };
/** gpu: milliseconds a frame takes at full sharpness for each level, half of it per pixel. screen: shortest time between two frames. */
interface Device { gpu: number[]; cpu: number; screen: (sec: number) => number; busy?: (sec: number) => number; }
function play(d: Device, tier: number, max: number, sec: number) {
  let moves = 0, seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, log: string[] = [], g = new Governor(tier, (t) => { moves++; log.push(`${t}@${at.toFixed(0)}`); }, () => {}, max); let at = 0, sum = 0, n = 0, blind = 0;
  while (at < sec) { const k = d.busy?.(at) ?? 1, draw = g.blind ? 0 : d.gpu[g.tier] * k * (0.5 + 0.5 * g.scale * g.scale); if (g.blind) blind++; const ms = Math.max(d.screen(at), draw, d.cpu * k) * (0.985 + 0.03 * rnd()) + (rnd() < 0.01 ? 9 : 0); at += ms / 1000; if (at > sec - 20) { sum += ms; n++; } g.frame(ms, d.cpu * k); }
  return { g, moves, fps: 1000 / (sum / n), log: log.join(' '), blind };
}
const at60 = () => 16.67;
export function qualityTests({ ok, test }: Kit) {
  const mid = [5, 9, 13, 24], say = (r: ReturnType<typeof play>) => `level ${r.g.tier}, sharpness ${r.g.scale.toFixed(2)}, ${r.fps.toFixed(0)} fps, moves ${r.log || 'none'}`;
  test('quality: a good phone keeps the rich picture', () => { const r = play({ gpu: mid, cpu: 5, screen: at60 }, 2, 2, 120); ok(r.g.tier === 2 && r.g.scale > 0.97 && !r.moves, say(r)); });
  test('quality: a phone saving battery keeps the rich picture at 30 a second', () => { const r = play({ gpu: mid, cpu: 5, screen: () => 33.33 }, 2, 2, 120); ok(r.g.tier === 2 && r.g.scale > 0.9, say(r)); ok(r.blind < 30, `${r.blind} frames not drawn`); });
  test('quality: and goes back to 60 when it stops saving', () => { const r = play({ gpu: mid, cpu: 5, screen: (s) => (s < 60 ? 33.33 : 16.67) }, 2, 2, 150); ok(r.g.tier === 2 && r.fps > 57 && r.g.scale > 0.9, say(r)); });
  test('quality: a slow graphics chip gives up sharpness first', () => { const r = play({ gpu: [8, 13, 24, 50], cpu: 6, screen: at60 }, 2, 2, 150); ok(r.g.tier === 2 && r.fps > 47, say(r)); });
  test('quality: too slow for the rich look, it finds the level that fits', () => { const r = play({ gpu: [7, 14, 44, 90], cpu: 6, screen: at60 }, 2, 2, 200); ok(r.g.tier === 1 && r.fps > 47, say(r)); ok(r.moves <= 5, `${r.moves} moves`); });
  test('quality: a hard minute does not spoil the rest of the evening', () => { const r = play({ gpu: mid, cpu: 5, screen: at60, busy: (s) => (s > 20 && s < 50 ? 6 : 1) }, 2, 2, 260); ok(r.g.tier === 2 && r.g.scale > 0.9, say(r)); });
  test('quality: a strong machine that started low climbs', () => { const r = play({ gpu: [2, 4, 6, 11], cpu: 3, screen: at60 }, 1, 3, 120); ok(r.g.tier === 3, say(r)); });
  test('quality: no graphics card stays plain', () => { const r = play({ gpu: [20, 90, 200, 300], cpu: 6, screen: at60 }, 0, 0, 90); ok(r.g.tier === 0 && r.fps > 45, say(r)); });
  test('quality: phones are recognised', () => { for (const [n, t] of [['Apple GPU', 2], ['ANGLE (Qualcomm, Adreno (TM) 740, OpenGL ES 3.2)', 2], ['Adreno (TM) 619', 1], ['Adreno (TM) 506', 0], ['Mali-G78', 2], ['Immortalis-G715', 2], ['ANGLE (Samsung Xclipse 940)', 2], ['Mali-G57 MC2', 1], ['PowerVR Rogue GE8320', 0]] as [string, number][]) ok(rate(n, true).tier === t, `${n}: ${rate(n, true).tier}`); ok(rate('SwiftShader', false).max === 0, 'software'); });
}
