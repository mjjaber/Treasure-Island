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
  // a screen that waits for the next beat, a hitch at some frames, and a next level that takes a while to get ready
  const drive = (full: number, sec: number, tier: number, max: number, o: { hitch?: (i: number) => number; slow?: number; /** milliseconds that getting ready adds to a frame, and then it goes by the clock */ cost?: number; by?: (at: number, g: Governor) => void } = {}) => {
    let at = 0, i = 0, sizes = 0, want = -1, left = 0, rash = 0; const log: string[] = [], g: Governor = new Governor(tier, (t) => { if (o.slow && (t !== want || left > 0)) rash++; want = -1; log.push(`${t}@${at.toFixed(1)}`); }, () => sizes++, max, (t) => { if (!o.slow) return true; if (t !== want) { want = t; left = o.slow; } return left <= 0; });
    while (at < sec) { const draw = (g.blind ? 0 : full * (0.5 + 0.5 * g.scale * g.scale)) + (left > 0 ? o.cost ?? 0 : 0), ms = o.hitch?.(i++) || Math.max(1, Math.ceil(draw / 16.67 - 0.02)) * 16.67; at += ms / 1000; left -= o.cost ? Math.max(1, Math.min(6, Math.round(ms * 0.06))) : 1; g.frame(ms, 5); o.by?.(at, g); } return { g, sizes, rash, log: log.join(' ') };
  };
  test('quality: a hitch does not blur the picture', () => { for (const [n, len] of [[1, 230], [2, 120], [3, 90], [1, 200]]) { const r = drive(9, 60, 2, 2, { hitch: (i) => (i >= 1200 && i < 1200 + n ? len : 0) }); ok(!r.sizes, `${n} x ${len} ms: ${r.sizes} changes`); } const r = drive(9, 60, 2, 2, { hitch: (i) => (i % 10 ? 0 : 100) }); ok(r.g.tier < 2, 'but hitches that keep coming are a slow phone'); });
  test('quality: a phone that nearly holds the rich look is not changed all the time', () => { for (const full of [18, 20, 22, 24]) { const r = drive(full, 240, 2, 2); ok(r.sizes <= 20 && r.g.tier === 2, `${full} ms: ${r.sizes} changes in four minutes, ${r.log}`); } });
  test('quality: a level is shown once it is ready, not before', () => {
    const up = drive(6, 60, 1, 2, { slow: 120 }); ok(up.g.tier === 2 && !up.rash, `climbs: ${up.log}, ${up.rash} too early`); const down = drive(60, 60, 2, 2, { slow: 90 }); ok(down.g.tier < 2 && !down.rash, `falls: ${down.log}, ${down.rash} too early`);
    let was = 9; const hand = drive(6, 60, 1, 2, { slow: 300, by: (at, g) => { if (at > 5 && at < 5.02) { g.auto = false; g.set(0); was = g.tier; } } }); ok(was === 1 && hand.g.tier === 0 && !hand.rash && hand.log.split(' ').length === 1, `chosen by hand while another was on its way: ${hand.log}`);
    const twice = drive(6, 30, 2, 2, { slow: 200, by: (at, g) => { g.auto = false; if (at > 5 && at < 5.02) g.set(0); if (at > 6 && at < 6.02) g.set(1); if (at > 20 && at < 20.02) { g.set(2); g.set(1); } } }); ok(twice.g.tier === 1 && !twice.rash && !twice.log.includes('0@'), `the last choice counts: ${twice.log}`);
  });
  test('quality: an overloaded phone does not wait long for the plainer look', () => { for (const full of [60, 110, 180]) { const r = drive(full, 30, 2, 2, { slow: 230, cost: 6 }), at = +(/1@([\d.]+)/.exec(r.log)?.[1] ?? 99); ok(at < 9.5 && !r.rash, `${full} ms: ${r.log || 'never'}`); } });
  test('quality: making the richer look ready does not count against the phone', () => { for (const cost of [6, 12, 25]) { let low = 9; const r = drive(9, 30, 1, 2, { slow: 230, cost, by: (_at, g) => { if (g.tier === 1) low = Math.min(low, g.scale); } }); ok(r.g.tier === 2 && low === 1 && !r.rash, `${cost} ms more: ${r.log || 'never'}, down to ${low.toFixed(2)}`); } });
  test('quality: phones are recognised', () => { for (const [n, t] of [['Apple GPU', 2], ['ANGLE (Qualcomm, Adreno (TM) 740, OpenGL ES 3.2)', 2], ['Adreno (TM) 619', 1], ['Adreno (TM) 506', 0], ['Mali-G78', 2], ['Immortalis-G715', 2], ['ANGLE (Samsung Xclipse 940)', 2], ['Mali-G57 MC2', 1], ['PowerVR Rogue GE8320', 0]] as [string, number][]) ok(rate(n, true).tier === t, `${n}: ${rate(n, true).tier}`); ok(rate('SwiftShader', false).max === 0, 'software'); });
}
