import { TAU } from '../../core/math';
import type { Island } from '../../world/world';
import { Mesher, V3, type Steps } from './mesher';
import { barrel, bench, C, coil, crate, dark, float, ladder, lantern, lobsterPot, mixHex, net, pot, rope, sack } from './parts';

/** The pier: in its own frame it runs from z = 0 (the beach) to z = -L, 4 m wide, with a head of 14 by 6 m. The deck is y = 0. */
export function* pier(m: Mesher, i: Island): Steps {
  const D = i.dock, L = D.len, r = m.r, hv = i.id, tone = [0xb9946c, 0xa8825c, 0xb8a890][hv % 3]; m.push(D.x, D.y, D.z, D.yaw);
  const depth = (x: number, z: number) => { const p = m.at(x, 0, z); return i.height(p[0], p[2]) - D.y; };
  // deck boards, each a little different, some patched with new wood
  m.to('shell').mat('wood'); const plank = (x: number, z: number, w: number, d: number) => m.color(mixHex(tone, r.chance(0.12) ? 0xd8b078 : 0x8f8474, r.next() * 0.5)).push(x, -0.045 + (r.next() - 0.5) * 0.016, z, (r.next() - 0.5) * 0.012, Math.PI / 2).panel(0, 0, 0, w, d, 0.09, 0.016).pop();
  for (let z = 0.15; z < L - 6; z += 0.335) plank((r.next() - 0.5) * 0.12, -z, 4.06 + r.next() * 0.14, 0.315); for (let x = -6.83; x < 7; x += 0.335) plank(x, -L + 3 + (r.next() - 0.5) * 0.1, 0.315, 6.06 + r.next() * 0.12);
  yield;
  // beams and posts underneath
  m.color(dark(tone, 0.62)); for (const x of [-1.5, 1.5]) m.box(x, -0.25, -(L - 6) / 2, 0.22, 0.3, L - 6, 0.03, 1, 1, 't'); for (const z of [0.5, 3, 5.5]) m.box(0, -0.25, -L + z, 13.9, 0.3, 0.22, 0.03, 1, 1, 't');
  const pile = (x: number, z: number, top: number, R = 0.17) => {
    const b = Math.max(-11, depth(x, z) - 1), lean = (r.next() - 0.5) * 0.08; m.to('shell').mat('wood').color(mixHex(C.oak, C.drift, 0.35 + r.next() * 0.3)).tube([[x + lean, b, z], [x + lean * 0.5, -0.7, z], [x, top, z]], [R * 1.2, R * 1.05, R], 8); m.mat('metal').color(0x6a6c6c).lathe2(x, top, z, [[R * 1.06, -0.1], [R * 1.08, 0], [R * 0.6, 0.06], [0, 0.07]], 8);
    if (b < -1.6) { m.mat('coral').color(0x4f6a48).lathe2(x + lean * 0.7, -1.9, z, [[R * 1.16, 0], [R * 1.25, 0.25], [R * 1.1, 0.62]], 8); } // weed and barnacles between the tides
  };
  for (let z = 1, n = 0; z <= L - 6.5; z += 4.6, n++) { for (const s of [-1, 1]) { const tall = n % 2 === 0; pile(s * 2.08, -z, tall ? 0.95 : 0.12); if (tall) { m.to('furn').mat('bark').color(C.rope); m.push(s * 2.08, 0.52, -z); coil(m, 0, 0, 0, 0.17, 3, 0.03); m.pop(); } } if (depth(0, -z) < -1.6) { m.to('shell').mat('wood').color(dark(tone, 0.6)).beam([-2.05, -0.3, -z - 0.14], [2.05, -2.4, -z - 0.14], 0.09, 0.16, 0.02).beam([2.05, -0.3, -z + 0.14], [-2.05, -2.4, -z + 0.14], 0.09, 0.16, 0.02); } }
  for (let z = 1, n = 0; z + 9.2 <= L - 6.5; z += 9.2, n++) for (const s of [-1, 1]) { if (s > 0 && n === 0) continue; rope(m.to('furn'), [s * 2.08, 0.68, -z], [s * 2.08, 0.68, -z - 9.2], 0.34, 0.032, 12); }
  for (const x of [-6.85, -3.4, 3.4, 6.85]) for (const z of [0.25, 5.75]) pile(x, -L + z, Math.abs(x) > 5 ? 1.05 : 0.14, 0.19); rope(m.to('furn'), [-6.85, 0.78, -L + 0.25], [-6.85, 0.78, -L + 5.75], 0.3, 0.035, 10);
  yield;
  // bollards where ships tie up
  m.to('furn'); for (const [x, z] of [[6.55, 1.5], [6.55, 4.6], [-6.5, 1.1]]) { m.push(x, 0, -L + z).mat('metal').color(0x4c4e56).lathe([[0.2, 0], [0.18, 0.05], [0.12, 0.1], [0.11, 0.3], [0.19, 0.36], [0.2, 0.42], [0.13, 0.48], [0, 0.49]], 10, 50).pop(); coil(m, x, 0.1, -L + z, 0.125, 2, 0.03); coil(m, x - Math.sign(x) * 0.55, 0, -L + z + 0.2, 0.25, 3); }
  // rope fenders over the edge, and ladders down to the water
  for (const z of [0.9, 2.2, 3.5, 4.9]) { m.mat('bark').color(0xb89a68).lathe2(7.05, -0.95, -L + z, [[0.05, 0], [0.13, 0.08], [0.15, 0.35], [0.12, 0.62], [0.04, 0.7]], 8); m.color(C.rope).tube([[7.05, -0.26, -L + z], [6.95, 0.01, -L + z]], 0.025, 4); } m.push(7.02, -2.6, -L + 5.3, Math.PI / 2); ladder(m, 2.9); m.pop(); m.push(-2.15, -2.3, -L * 0.42 - 1.9, Math.PI / 2); ladder(m, 2.6); m.pop();
  // lanterns exactly where world.ts has the lights
  const lamp = (x: number, z: number, side: number) => { const px = x + side * 0.42; m.to('furn').mat('wood').color(mixHex(C.oak, [C.teal, 0x8a3f30, 0x3a5f98][hv % 3], 0.35)).lathe2(px, 0, z, [[0.12, 0], [0.1, 0.1], [0.075, 0.2], [0.06, 3.05], [0.1, 3.1], [0.06, 3.2], [0, 3.26]], 7); m.mat('metal').color(C.iron).tube([[px, 2.85, z], [px - side * 0.2, 3.25, z], [px - side * 0.38, 3.34, z], [px - side * 0.42, 3.2, z]], [0.03, 0.026, 0.02, 0.014], 5); lantern(m, x, 2.72, z, 1.2); };
  lamp(-6.3, -L + 3, -1); lamp(6.3, -L + 3, 1); lamp(1.8, 0, 1); yield;
  for (const d of i.decor) {
    const k = d.k; if (!['pierlamp', 'dbarrel', 'dcrate', 'dpots', 'coil', 'crane', 'cargo', 'netpile', 'pbench'].includes(k)) continue; m.pop(); m.push(d.x, d.y, d.z, d.yaw, 0, 0, d.s); m.to('furn');
    if (k === 'pierlamp') lamp(0, 0, 1); else if (k === 'dbarrel') { barrel(m, 1, d.v ? 0x7a5a3c : 0x8f6642, d.v ? C.brass : C.iron, !!d.v); coil(m, 0, d.v ? 0.0 : 1, 0, d.v ? 0.5 : 0.24, 2); } else if (k === 'dcrate') crate(m, 0, 0, 0, 1, 0, !!d.v); else if (k === 'dpots') { lobsterPot(m, 0, 0, 0, 0); lobsterPot(m, 0.04, 0.41, 0, 0.3, 0.95); float(m.to('fine'), -0.1, 0.12, -0.38, 1.3, 0xe05a3c); } else if (k === 'coil') { coil(m, 0, 0, 0, 0.3, 4); if (d.v) float(m, 0, 0.12, 0, 1.2, 0xf0b84a); }
    else if (k === 'crane') crane(m); else if (k === 'cargo') { crate(m, -0.35, 0, 0.1, 0.95, 0.1); crate(m, 0.5, 0, -0.15, 0.8, 0.5); crate(m, -0.1, 0.77, 0, 0.7, 0.3); sack(m, 0.62, 0.63, -0.1, 0.6); pot(m, 0.95, 0.6, 0.7, 3 + d.v); }
    else if (k === 'netpile') { net(m, 8, 6, (a, b) => { const x = (a - 0.5) * 1.5, z = (b - 0.5) * 1.0, h = Math.max(0, 1 - (x * x) / 0.6 - (z * z) / 0.28); return [x, 0.02 + h * 0.3 + Math.sin(a * 11 + b * 5) * 0.02, z]; }); m.to('furn').mat('cloth').color(0x8f8468).ball(0, 0.02, 0, 0.62, 0.24, 0.4, 2, 0.2); m.to('fine'); for (let q = 0; q < 5; q++) float(m, Math.cos(q * 1.3) * 0.6, 0.1, Math.sin(q * 1.3) * 0.42, 1, q % 2 ? 0xe05a3c : 0xf0b84a); }
    else bench(m, 1.6, true);
  } m.pop();
}
/** Wooden jib crane with a load of sacks on the hook, looking out to -x. */
function crane(m: Mesher) {
  m.to('furn').mat('wood').color(C.oak).lathe([[0.34, 0], [0.34, 0.14], [0.2, 0.2], [0.17, 0.4], [0.14, 3.7], [0.18, 3.75], [0.14, 3.9], [0, 3.95]], 9, 40); m.color(C.oakD).beam([0.5, 2.9, 0], [-2.5, 4.3, 0], 0.16, 0.2, 0.03).beam([0, 1.3, 0], [-1.5, 3.72, 0], 0.13, 0.15, 0.03); m.mat('metal').color(C.iron).box(0, 2.95, 0, 0.42, 0.1, 0.42, 0.02).box(0, 1.35, 0, 0.42, 0.1, 0.42, 0.02); m.push(-2.42, 4.2, 0, Math.PI / 2, Math.PI / 2).mat('wood').color(C.oakL).lathe([[0, -0.05], [0.16, -0.05], [0.12, 0], [0.16, 0.05], [0, 0.05]], 10).pop();
  m.push(0.32, 1.0, 0, 0, Math.PI / 2).mat('wood').color(C.oakL).lathe([[0, -0.3], [0.2, -0.3], [0.2, -0.24], [0.1, -0.22], [0.1, 0.22], [0.2, 0.24], [0.2, 0.3], [0, 0.3]], 10).pop(); m.mat('metal').color(C.iron).tube([[0.32, 1, 0.3], [0.32, 1, 0.42], [0.32, 1.28, 0.42], [0.32, 1.28, 0.6]], 0.02, 5, 2); m.mat('bark').color(C.rope).tube([[0.25, 1.1, 0], [-0.1, 3.4, 0.16], [-2.4, 4.37, 0], [-2.58, 4.2, 0], [-2.58, 1.9, 0]], 0.022, 5); for (let q = 0; q < 5; q++) { const R: V3[] = []; for (let k = 0; k <= 8; k++) R.push([0.32 + Math.cos((k / 8) * TAU) * 0.12, 1 + Math.sin((k / 8) * TAU) * 0.12, -0.16 + q * 0.07]); m.tube(R, 0.026, 4); }
  m.mat('metal').color(C.iron).tube([[-2.58, 1.95, 0], [-2.58, 1.8, 0], [-2.5, 1.7, 0], [-2.58, 1.62, 0], [-2.68, 1.7, 0]], 0.022, 5); m.push(-2.58, 0.98, 0); sack(m, 0.12, 0, 0, 0.8); sack(m, -0.14, 0.02, 0.06, 0.76, 0xcbb084); m.mat('bark').color(C.rope); for (const a of [0.4, 2, 3.6, 5.2]) m.tube([[0, 0.68, 0], [Math.cos(a) * 0.36, 0.3, Math.sin(a) * 0.36], [0, -0.03, 0]], 0.014, 4); m.pop();
}
