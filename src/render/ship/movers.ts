import type { V } from './forge';
import { lerp } from './form';
import { both, CREAM, DARK, flake, IRON, OAK, ROPE, shipLantern, Yard } from './kit';
import { smoothLine, taper } from './hull';
import { bucket } from './deck';

/** What makes a vertex move; read by MOVE_VERT in mats.ts. */
const PART = { still: 0, hang: 1, wheel: 2, turn: 3, rudder: 4, anchor: 5, barrel: 6, carriage: 7, lid: 8, tackle: 9 };
const gold = (y: Yard, k = 1) => y.m.paint('gold', k).mat('metal');

/** Everything on board that turns, slides or swings, in one mesh. */
export function movers(y: Yard) { rudder(y); portAnchor(y); lids(y); hanging(y); if (y.ghost) weed(y); y.m.mark(); inside(y); guns(y); wheel(y); capstan(y); }

/** Hang what follows from a point: it swings with the roll of the ship. amount 1 = free, phase keeps neighbours apart. */
export const hang = (y: Yard, p: V, amount = 1, phase = p[0] * 3 + p[2]) => { y.m.x4 = [p[0], p[1], p[2], PART.hang]; y.m.y4 = [amount, phase, 0, 0]; };
const part = (y: Yard, code: number, c: V = [0, 0, 0], e: [number, number, number, number] = [0, 0, 0, 0]) => { y.m.x4 = [c[0], c[1], c[2], code]; y.m.y4 = e; };

function guns(y: Yard) {
  const { s, m, rich, F, ghost } = y, n = rich ? 10 : 6, d = s.deckY, ty = s.cannons[0].y + 0.1, metal = ghost ? 0x6d8478 : F.big ? 0x43464f : 0x93642c; // bronze on the cutter, black iron with brass bands on the brig
  s.cannons.forEach((c, i) => {
    const e: [number, number, number, number] = [i, c.side, c.x, c.z];
    // the barrel points along -z; the shader aims it and puts it in place
    part(y, PART.barrel, [0, ty, 0], e); m.push(0, ty, 0, 0, -Math.PI / 2); m.color(metal).mat('metal'); m.lathe(rich ? [[0, -0.79], [0.07, -0.74], [0.05, -0.65], [0.17, -0.59], [0.225, -0.5], [0.2, -0.2], [0.217, -0.19], [0.217, -0.13], [0.185, -0.12], [0.165, 0.31], [0.184, 0.32], [0.184, 0.37], [0.155, 0.38], [0.135, 0.86], [0.195, 1.0], [0.185, 1.06], [0.115, 1.06], [0.1, 0.9]] : [[0, -0.76], [0.07, -0.68], [0.2, -0.56], [0.2, -0.15], [0.14, 0.85], [0.19, 1.0], [0.12, 1.06], [0.1, 0.9]], n); if (rich && F.big) { gold(y); for (const [r, h] of [[0.22, -0.16], [0.187, 0.345], [0.197, 1.01]]) m.lathe([[r - 0.02, h - 0.035], [r + 0.008, h], [r - 0.02, h + 0.035]], n); } m.color(0x0c0a0c).mat('plain').disc([0, 0.9, 0], [0, 1, 0], 0.105, n); m.pop();
    m.color(metal).mat('metal').tube([[-0.34, ty - 0.02, 0], [0.34, ty - 0.02, 0]], 0.06, rich ? 8 : 5); if (rich) { for (const a of [-1, 1]) m.tube(smoothLine([[a * 0.1, ty + 0.17, 0.1], [a * 0.12, ty + 0.25, 0.04], [a * 0.12, ty + 0.25, -0.06], [a * 0.1, ty + 0.165, -0.12]], 2), 0.02, 5); m.color(0xd8b060, 0).box(0, ty + 0.205, 0.52, 0.03, 0.04, 0.05, 0.01); }
    // carriage: stepped cheeks on four little wheels
    part(y, PART.carriage, [0, 0, 0], e); m.paint('trim', 0.86).mat('wood'); const cheek: [number, number][] = [[-0.5, 0.17], [-0.5, 0.5], [-0.2, 0.62], [0.14, 0.62], [0.16, 0.5], [0.36, 0.48], [0.38, 0.36], [0.58, 0.34], [0.58, 0.17], [0.3, 0.17], [0.22, 0.24], [-0.14, 0.24], [-0.22, 0.17]]; // (towards the breech, up)
    for (const a of [-1, 1]) { if (rich) m.push(a * 0.27, d, 0, -Math.PI / 2).plate(cheek, 0.11, 0.022).pop(); else m.box(a * 0.27, d + 0.36, 0.04, 0.11, 0.4, 1.02, 0); } m.paint('trim', 0.72).box(0, d + 0.24, 0.05, 0.46, 0.09, 0.9, 0.02); m.color(OAK).mat('wood'); if (rich) m.push(0, d + 0.42, 0.42, 0, 0.16).box(0, 0, 0, 0.26, 0.1, 0.36, 0.02).pop();
    for (const z of [-0.36, 0.4]) { m.color(DARK).mat('wood').tube([[-0.4, d + 0.145, z], [0.4, d + 0.145, z]], 0.045, 5); for (const a of [-1, 1]) { m.push(a * 0.385, d + 0.145, z, 0, 0, Math.PI / 2); m.color(0x8a5d3c).mat('wood').lathe([[0, -0.05], [0.145, -0.045], [0.145, 0.045], [0, 0.05]], rich ? 8 : 6); if (rich) m.color(IRON).mat('metal').disc([0, a * 0.053, 0], [0, a, 0], 0.045, 6); m.pop(); } }
    // tackles to the ship's side
    if (rich) { m.color(ROPE).mat('cloth'); const xs = Math.abs(c.x), q = F.inner(c.z, d + 0.35), dir = c.side; for (const a of [-1, 1]) { const p0: V = [c.x - dir * 0.1, d + 0.34, c.z + a * 0.36], p1: V = [dir * (q.x - 0.03), d + 0.34, q.z + a * 0.62]; m.x4 = [0, 0, 0, PART.tackle]; m.sheet(4, 1, (k, j, o) => { const t = (k / 4) * 6.283, p = j ? p1 : p0; m.y4 = [i, dir, j ? 0 : 1, 0]; o[0] = p[0]; o[1] = p[1] + Math.sin(t) * 0.02; o[2] = p[2] + Math.cos(t) * 0.02 * dir; o[3] = j * 0.6; o[4] = k * 0.05; }, { loop: true }); part(y, PART.still); m.color(DARK).mat('wood').box(p1[0] - dir * 0.1, p1[1], p1[2] - a * 0.06, 0.13, 0.1, 0.06, 0.02); m.color(ROPE).mat('cloth'); } void xs; flake(y, m, c.x - dir * 0.62, d, c.z + 0.72 * (c.z < s.gateZ ? -1 : 1), 0.17, ROPE, 2); }
    part(y, PART.still);
  });
}
/** Port lids, hinged along their lower edge. */
function lids(y: Yard) {
  const { s, m, rich, F } = y; s.cannons.forEach((c, i) => { const e: [number, number, number, number] = [i, c.side, c.x, c.z];
    const z = c.z, hinge = F.side(z, F.sill), top = F.rail(z) + 0.05, hp: V = [c.side * (hinge.x + 0.05), F.sill + 0.02, z]; part(y, PART.lid, hp, e); m.paint('trim', 0.98).mat('wood').box(hp[0] + c.side * 0.01, (F.sill + top) / 2, z, 0.075, top - F.sill, 0.94, 0.022); if (rich) { m.color(0xa63a30).mat('wood').box(hp[0] - c.side * 0.035, (F.sill + top) / 2, z, 0.02, top - F.sill - 0.09, 0.84, 0); m.color(IRON).mat('metal'); for (const a of [-0.3, 0.3]) m.box(hp[0] + c.side * 0.055, F.sill + 0.15, z + a, 0.02, 0.34, 0.06, 0.006); gold(y, 1); m.push(hp[0] + c.side * 0.052, (F.sill + top) / 2 + 0.03, z, 0, 0, (-c.side * Math.PI) / 2).lathe([[0.1, 0], [0.1, 0.015], [0.06, 0.03], [0, 0.035]], 10).pop(); } part(y, PART.still);
  });
}
function wheel(y: Yard) {
  const { s, m, rich } = y, c: V = [0, s.qdY + 1.08, s.wheel.z + 0.17], R = 0.62; part(y, PART.wheel, c); m.push(...c);
  const flat = (r: number, t: number, w: number) => m.sheet(rich ? 6 : 4, rich ? 30 : 18, (i, j, o) => { const k = rich ? 6 : 4, a = (i / k) * 6.283 + 0.4, b = (j / (rich ? 30 : 18)) * 6.283, q = r + Math.cos(a) * w; o[0] = Math.cos(b) * q; o[1] = Math.sin(b) * q; o[2] = Math.sin(a) * t; o[3] = b * r; o[4] = 0.05 + (i / k) * 0.4; }, { loop: true, flip: true });
  m.color(0x8f5a34).mat('wood'); flat(R, 0.045, 0.062); gold(y); flat(R, 0.052, 0.018); m.color(0x8f5a34).mat('wood'); flat(0.3, 0.032, 0.035);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283 + Math.PI / 2; m.push(0, 0, 0, 0, 0, a - Math.PI / 2); m.color(i ? 0xb07a48 : 0xc58c54).mat('wood').lathe(rich ? [[0.03, 0.1], [0.026, 0.18], [0.04, 0.25], [0.03, 0.3], [0.042, 0.42], [0.026, 0.54], [0.03, 0.68], [0.024, 0.7], [0.044, 0.78], [0.036, 0.88], [0, 0.915]] : [[0.03, 0.1], [0.035, 0.45], [0.028, 0.68], [0.04, 0.8], [0, 0.9]], rich ? 7 : 4); if (!i) { m.color(ROPE).mat('cloth'); for (const r of [0.7, 0.73]) m.ring(0, r, 0, 0.032, 0.014, 8, 4); } m.pop(); }
  m.push(0, 0, 0, 0, Math.PI / 2); gold(y).lathe([[0, -0.085], [0.06, -0.08], [0.1, -0.05], [0.13, -0.045], [0.13, 0.045], [0.1, 0.05], [0.07, 0.09], [0.03, 0.11], [0, 0.11]], rich ? 14 : 7); m.pop(); m.pop(); part(y, PART.still);
  // compass card turns against the ship, so that its point always looks north
  const b: V = [0, s.qdY + 0.842, s.wheel.z - 0.36]; part(y, PART.turn, b, [2, 0, 0, 0]); m.color(CREAM, 0.12).mat('plain').disc([b[0], b[1], b[2]], [0, 1, 0], 0.18, rich ? 16 : 8); for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2; m.color(i ? 0x2f5d68 : 0xc23b2a, 0.1); const q = (r: number, t: number): V => [b[0] + Math.sin(a + t) * r, b[1] + 0.004, b[2] - Math.cos(a + t) * r]; m.quad(q(0.03, 0.78), q(0.165, 0), q(0.03, -0.78), b); } part(y, PART.still);
}
function capstan(y: Yard) {
  const { s, m, rich } = y, c: V = [0, s.deckY, s.capstan.z], n = rich ? 14 : 8; part(y, PART.turn, c); m.push(...c); m.color(0x8a5c3c).mat('wood').lathe([[0.4, 0.02], [0.4, 0.1], [0.33, 0.14], [0.25, 0.24], [0.22, 0.45], [0.27, 0.6], [0.34, 0.66]], n); m.color(0x9c6a44).lathe([[0.34, 0.66], [0.38, 0.69], [0.38, 0.88], [0.34, 0.92], [0.2, 0.94], [0, 0.945]], n);
  m.color(0x77502f); for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; m.push(0, 0.38, 0, a).box(0.27, 0, 0, 0.09, 0.46, 0.07, 0.02, 1.25, 1).pop(); } gold(y).lathe([[0.36, 0.7], [0.392, 0.71], [0.392, 0.74], [0.37, 0.75]], n).lathe([[0.37, 0.83], [0.392, 0.84], [0.392, 0.87], [0.36, 0.88]], n); m.push(0, 0.94, 0).lathe([[0.12, 0], [0.1, 0.03], [0.04, 0.04], [0.05, 0.08], [0, 0.11]], n).pop(); m.color(0x1c1210).mat('plain'); for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; m.push(0, 0.785, 0, a).box(0.376, 0, 0, 0.02, 0.07, 0.07, 0).pop(); }
  // bars reach out while somebody heaves
  part(y, PART.turn, c, [1, 0, 0, 0]); m.color(0xc89a60).mat('wood'); for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283, v = (r: number): V => [Math.cos(a) * r, 0.785, Math.sin(a) * r]; m.tube([v(0.3), v(0.75), v(1.2), v(1.25)], [0.038, 0.042, 0.036, 0.02], rich ? 7 : 4); } m.pop(); part(y, PART.still);
  m.push(...c); m.color(0xb79a68).mat('cloth'); part(y, PART.turn, c); for (let i = 0; i < (rich ? 4 : 2); i++) m.ring(0, 0.27 + i * 0.1, 0, 0.27 + (i === 0 || i === 3 ? 0.02 : 0), 0.05, rich ? 16 : 8, 5); m.pop(); part(y, PART.still);
}
function rudder(y: Yard) {
  const { F, s, m, rich } = y, H = F.H, z = (yy: number) => F.side(H, yy).z + F.swell(0, yy) + 0.2, k = F.keel(H), pv: V = [0, 0, z(-0.4)]; part(y, PART.rudder, pv); m.paint('hull', 0.74).mat('wood'); const P: [number, number][] = [[z(k) - 0.02, k], [z(0) + 0.02, 0], [z(0.6), 0.62], [z(0.6) + 0.32, 0.66], [z(0.1) + 0.46, 0.25], [z(-0.5) + 0.95, -0.55], [z(k) + 1.08, k + 0.25], [z(k) + 0.98, k]]; m.push(0, 0, 0, -Math.PI / 2).plate(P, 0.15, 0.04).pop(); m.color(IRON).mat('metal'); for (const t of rich ? [0.15, 0.5, 0.85] : [0.5]) { const yy = lerp(k + 0.15, 0.35, t); m.box(0, yy, z(yy) + 0.24, 0.19, 0.08, 0.62, 0.02); } void s; part(y, PART.still);
}
/** The anchor at the port bow: it drops on a cable. */
function portAnchor(y: Yard) {
  const { F, m, rich } = y, cz = -F.H * 0.72, b = F.side(cz, F.rail(cz)), p: V = [-(b.x + 0.62), F.rail(cz) - 0.08, b.z - 0.14], n = rich ? 7 : 4; part(y, PART.anchor, p, [1, 0, 0, 0]); m.push(p[0], p[1], p[2], -0.35, 0, -0.05); m.color(IRON).mat('metal'); m.push(0, -0.1, 0, 0, 0, Math.PI / 2).ring(0, 0, 0, 0.1, 0.022, rich ? 12 : 6, 4).pop(); m.cyl([0, -0.18, 0], [0, -1.55, 0], 0.055, 0.075, n); m.tube(smoothLine([[0, -1.18, -0.62], [0, -1.45, -0.42], [0, -1.62, 0], [0, -1.45, 0.42], [0, -1.18, 0.62]], rich ? 3 : 1), rich ? [0.03, 0.05, 0.065, 0.075, 0.08, 0.085, 0.09, 0.085, 0.08, 0.075, 0.065, 0.05, 0.03] : [0.04, 0.07, 0.09, 0.07, 0.04], n, { up: [1, 0, 0] }); for (const a of [-1, 1]) m.push(0, -1.22, a * 0.58, 0, a * 0.5).box(0, 0, 0, 0.22, 0.28, 0.035, 0.02, 0.4, 1).pop(); m.color(DARK).mat('wood').tube([[-0.62, -0.32, 0], [-0.3, -0.3, 0], [0.3, -0.3, 0], [0.62, -0.32, 0]], [0.055, 0.085, 0.085, 0.055], n); m.pop();
  // cable: its upper end stays at the cathead
  m.color(0xb79a68).mat('cloth'); m.x4 = [p[0], p[1], p[2], PART.anchor]; m.sheet(6, 1, (i, j, o) => { const a = (i / 6) * 6.283; m.y4 = [j ? 0 : 1, 0, 0, 0]; o[0] = p[0] + Math.cos(a) * 0.045; o[1] = p[1] + (j ? 0.16 : -0.1); o[2] = p[2] - Math.sin(a) * 0.045; o[3] = j * 6; o[4] = i * 0.05; }, { loop: true }); part(y, PART.still);
}
/** Weed that has grown over a ship that was down below for a long time. It hangs from rails and wales and stirs. */
function weed(y: Yard) {
  const { F, m, rich } = y, n = rich ? 15 : 7, rows = rich ? 4 : 2; m.seed(31); both([m], (sd) => { for (let k = 0; k < n * 2; k++) { const z = lerp(-F.H * 0.86, F.H * 0.95, (k + m.rnd() * 0.8) / (n * 2)), low = k % 2 === 1, y0 = low ? F.waist(z) + 0.24 : F.rail(z) + 0.02, L = (low ? 0.5 : 0.7) + m.rnd() * (low ? 0.6 : 0.9), w = 0.06 + m.rnd() * 0.1, tw = m.rnd() * 6; if (F.gapAt(z)) continue;
    const p0 = F.side(z, y0); m.x4 = [(p0.x + 0.1) * sd, y0, p0.z, PART.hang]; m.y4 = [0.18, k * 1.3 + sd, 0, 0]; m.color([0x3f5f3a, 0x2f4f3c, 0x58703a][k % 3]).mat('leaf'); m.sheet(1, rows, (i, j, o) => { const t = j / rows, yy = y0 - t * L, p = F.side(z, yy), ww = w * (1 - 0.75 * t * t) * (1 + 0.25 * Math.sin(t * 9 + tw)); o[0] = Math.max(p.x + 0.05, p0.x + 0.1 - t * 0.05) + 0.03 * Math.sin(t * 5 + tw); o[1] = yy; o[2] = p.z + (i ? -ww : ww) + Math.sin(t * 4 + tw) * 0.07; o[3] = i; o[4] = t * L; o[5] = 1.1 - 0.5 * t; }); } }); part(y, PART.still);
}
/** Lamps below deck. */
function inside(y: Yard) {
  const { s, m } = y;  const h1: V = [0, s.deckY - 0.17, s.hatch.z0 - 1.6]; hang(y, h1, 1, 2.2); shipLantern(y, m, h1[0], h1[1], h1[2], 0.72); const h2: V = [0, s.deckY + 0.22, s.zq + 2]; hang(y, h2, 1, 3.1); m.color(IRON).mat('metal').tube([[0, h2[1], h2[2]], [0, s.qdY - 0.3, h2[2]]], 0.01, 4); shipLantern(y, m, h2[0], h2[1], h2[2], 0.8); part(y, PART.still);
}
/** Lanterns, the ship's bell, rope ends, fenders. */
function hanging(y: Yard) {
  const { F, s, m, rich, ghost } = y, L = s.lantern; hang(y, [L.x, L.y + 0.56, L.z - 0.02], 0.75, 0); shipLantern(y, m, L.x, L.y + 0.56, L.z - 0.02, 1.4);
  both([m], (sd) => { const lz = -F.H * 0.45 - (F.big ? 0 : 0.35), p = F.side(lz, F.rail(lz)), q: V = [p.x + 0.24, F.rail(lz) + 1.15, p.z - 0.06]; m.x4 = [q[0] * sd, q[1], q[2], PART.hang]; m.y4 = [0.9, sd * 2, 0, 0]; shipLantern(y, m, q[0], q[1], q[2], 0.95); });
  // bell on a bracket behind the first mast
  const M = s.masts[0], bp: V = [0, s.deckY + 2.0, M.z + 0.5]; part(y, PART.still); m.color(IRON).mat('metal').tube(smoothLine([[0, bp[1] - 0.25, M.z + 0.2], [0, bp[1] + 0.03, M.z + 0.24], [0, bp[1] + 0.08, M.z + 0.42], [0, bp[1], bp[2]]], rich ? 3 : 1), 0.025, rich ? 6 : 4, { up: [1, 0, 0] }); hang(y, bp, 1.2, 1.3); m.push(bp[0], bp[1], bp[2]); gold(y, ghost ? 0.8 : 1.05); m.lathe([[0.155, -0.27], [0.165, -0.25], [0.125, -0.19], [0.1, -0.09], [0.07, -0.04], [0.02, -0.02], [0, -0.02]], rich ? 14 : 7).lathe([[0.15, -0.265], [0.1, -0.1], [0, -0.06]].reverse() as [number, number][], rich ? 14 : 7); m.color(ROPE).mat('cloth').tube([[0, -0.16, 0], [0, -0.52, 0.0]], [0.014, 0.02], 4); m.color(DARK).mat('metal').ball(0, -0.26, 0, 0.035, 0.035, 0.035, 6); m.pop();
  // rope ends and a pail by the fore rail, fenders on the quarters
  both([m], (sd) => { if (rich) for (const k of s.masts) { const x = 0.5, z = k.z + 0.44; m.x4 = [x * sd, s.deckY + 0.72, z, PART.hang]; m.y4 = [1.4, k.z + sd, 0, 0]; m.color(ROPE).mat('cloth').tube(smoothLine([[x, s.deckY + 0.74, z + 0.09], [x + 0.02, s.deckY + 0.45, z + 0.12], [x - 0.01, s.deckY + 0.2, z + 0.1]], 2), taper(0.018, 0.026, 5), 5); }
    const fz = lerp(s.gateZ, s.zq, 0.52), yy = F.sheer(fz) - 0.05, p = F.side(fz, yy - 0.5), q = F.side(fz, yy); m.x4 = [(q.x + 0.1) * sd, yy, fz, PART.hang]; m.y4 = [0.35, sd, 0, 0]; if (!ghost) { m.color(ROPE).mat('cloth').tube([[q.x + 0.09, yy, fz], [p.x + 0.14, yy - 0.35, fz]], 0.016, 4); m.color(0xc2a06a).tube([[p.x + 0.14, yy - 0.34, fz], [p.x + 0.15, yy - 0.42, fz], [p.x + 0.15, yy - 0.8, fz], [p.x + 0.14, yy - 0.9, fz]], [0.06, 0.13, 0.13, 0.05], rich ? 9 : 6); } });
  void bucket; void flake; part(y, PART.still);
}
