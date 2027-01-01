import type { Forge, V } from './forge';
import { lerp } from './form';
import { both, CREAM, DARK, flake, IRON, OAK, ROPE, shipLantern, Yard } from './kit';
import { smoothLine, taper } from './hull';
import { MOVE_GLSL, MOVE_VERT, moverMat, MoveU } from './mats';
import type { ShipKind } from '../../world/shipspec';
import type * as THREE from 'three';

/** What makes a vertex move; read by MOVE_VERT in mats.ts, and (below zero) by LIFE_VERT. */
const PART = { still: 0, hang: 1, wheel: 2, turn: 3, rudder: 4, anchor: 5, barrel: 6, carriage: 7, lid: 8, tackle: 9, cloth: -1, bird: -2, sleeper: -3, hoard: -4, dangle: -5, roller: -6 };
const gold = (y: Yard, k = 1) => y.m.paint('gold', k).mat('metal');

/**
 * More ways to move, for the things that make a ship lived in. ext = (centre, code), uHang = (roll, pitch, wind), uLife.x = treasure on board.
 * cloth: ext2 = (how free, phase, stiffness): pinned at its centre's height, swings and ripples. bird: ext2 = (1 on the head, phase, perch direction x, z).
 * sleeper: ext2 = (1 at the tip of the tail, phase, how much its bed swings, how far above it that hangs). hoard: ext2.x = how much treasure it takes to show. dangle: ext2 = (amount, phase): swings and turns. roller: ext2 = (reach, radius).
 */
const LIFE_VERT = /* glsl */ `
  if(ext.w<-.5){ vec3 c=ext.xyz; float a=ext2.x,ph=ext2.y;
  if(ext.w>-1.5){ float w=.35+uHang.z*5.; spin(p,n,c,vec3(0.,0.,1.),a*uHang.x*ext2.z); spin(p,n,c,vec3(1.,0.,0.),a*uHang.y*ext2.z); float u=p.x+p.z; vec3 g=n; p+=n*a*w*(sin(t*2.3+ph+u*2.6-p.y*2.2)*.055+sin(t*4.1+ph*1.7+u*4.3+p.y*3.1)*.028); n=normalize(n+vec3(g.z,0.,-g.x)*a*w*cos(t*2.3+ph+u*2.6-p.y*2.2)*.22); }
  else if(ext.w>-2.5){ float k=t*.42+ph,s=floor(k)+smoothstep(.0,.3,fract(k)); vec3 d=vec3(ext2.z,0.,ext2.w); float f=sin(s*2.4)*.16,hop=sin(min(fract(k)/.3,1.)*3.1416); float q=t*.8+ph*3.; float turn=mix(sin(floor(q)*2.7),sin(floor(q)*2.7+2.7),smoothstep(.0,.16,fract(q)))*1.1;
    if(a>.5) spin(p,n,c+vec3(0.,.16,0.),vec3(0.,1.,0.),turn); spin(p,n,c,normalize(vec3(-d.z,0.,d.x)+1e-4),hop*.14*sign(cos(s*2.4))-dot(d,vec3(uHang.x,0.,-uHang.y))*.6); p+=d*f+vec3(0.,hop*.03+a*.012*sin(t*5.),0.); }
  else if(ext.w>-3.5){ float b=sin(t*1.5); p=c+(p-c)*(1.+.03*b*vec3(1.,1.6,1.)*(1.-a)); p.y+=a*.07*max(0.,sin(t*.9)*sin(t*.37)); vec3 q=c+vec3(0.,ext2.w,0.); float sw=sin(t*1.7+ph)*.35+sin(t*2.63+ph*1.7)*.2; spin(p,n,q,vec3(0.,0.,1.),ext2.z*(uHang.x+sw*uHang.z)); spin(p,n,q,vec3(1.,0.,0.),ext2.z*(uHang.y+cos(t*1.43+ph)*.3*uHang.z)); }
  else if(ext.w>-4.5){ float k=smoothstep(a,a+.14,uLife.x); p=mix(c,p,vec3(k,k*k,k)); }
  else if(ext.w>-5.5){ spin(p,n,c,vec3(0.,1.,0.),sin(t*.53+ph)*1.1+sin(t*.31+ph*2.)*.8); float sw=sin(t*1.7+ph)*.4; spin(p,n,c,vec3(0.,0.,1.),a*(uHang.x+sw*uHang.z)); spin(p,n,c,vec3(1.,0.,0.),a*(uHang.y+cos(t*1.43+ph)*.3*uHang.z)); }
  else { float f=clamp(uHang.x*2.6+sin(t*.4)*.12,-1.,1.)*a; spin(p,n,c,vec3(0.,0.,1.),-f/ext2.y); p.x+=f; } }`;
/** The material of everything that moves. What LIFE_VERT does is put in behind the motions of mats.ts. */
export const livingMat = (k: ShipKind, u: MoveU & Record<string, THREE.IUniform>) => { const m = moverMat(k, u); for (const q of [m, m.userData.depth as THREE.ShaderMaterial]) q.vertexShader = q.vertexShader.replace(MOVE_GLSL, MOVE_GLSL + 'uniform vec4 uLife;').replace(MOVE_VERT, MOVE_VERT + LIFE_VERT); return m; };

/** What can be seen from far away: rudder, anchor, port lids, lanterns, bell. */
export function hangings(y: Yard) { rudder(y); portAnchor(y); lids(y); hanging(y); if (y.ghost) weed(y); }
/** Guns, wheel and capstan. */
export function machines(y: Yard) { guns(y); wheel(y); capstan(y); }

/** Hang what follows from a point: it swings with the roll of the ship. amount 1 = free, phase keeps neighbours apart. */
export const hang = (y: Yard, p: V, amount = 1, phase = p[0] * 3 + p[2]) => part(y, PART.hang, p, [amount, phase, 0, 0]);
const part = (y: Yard, code: number, c: V = [0, 0, 0], e: [number, number, number, number] = [0, 0, 0, 0]) => { y.m.x4 = [c[0], c[1], c[2], code]; y.m.y4 = e; };
/** Where a point of the current frame is on the ship: pivots are given in ship coordinates. */
export const here = (g: Forge, p: V): V => { const e = g['m'].elements; return [e[0] * p[0] + e[4] * p[1] + e[8] * p[2] + e[12], e[1] * p[0] + e[5] * p[1] + e[9] * p[2] + e[13], e[2] * p[0] + e[6] * p[1] + e[10] * p[2] + e[14]]; };
type Motion = 'hang' | 'dangle' | 'cloth' | 'bird' | 'sleeper' | 'hoard' | 'roller';
/** Build something that moves about a point of the current frame; see LIFE_VERT for what the numbers mean. */
export function moving(y: Yard, how: Motion, p: V, e: [number, number, number?, number?], f: () => void) { const was = [y.m.x4, y.m.y4] as const; part(y, PART[how], here(y.m, p), [e[0], e[1], e[2] ?? 1, e[3] ?? 0]); f(); [y.m.x4, y.m.y4] = was; }

function guns(y: Yard) {
  const { s, m, rich, F, ghost } = y, n = rich ? (F.big ? 7 : 9) : 6, d = s.deckY, ty = s.cannons[0].y + 0.1, metal = ghost ? 0x6d8478 : 0x43464f; // rusty iron with brass bands
  s.cannons.forEach((c, i) => {
    const e: [number, number, number, number] = [i, c.side, c.x, c.z];
    // the barrel points along -z; the shader aims it and puts it in place
    part(y, PART.barrel, [0, ty, 0], e); m.push(0, ty, 0, 0, -Math.PI / 2); m.color(metal).mat('metal'); m.lathe(rich ? [...((F.big ? [[0, -0.79]] : [[0, -0.8], [0.055, -0.785]]) as [number, number][]), [0.07, -0.74], [0.05, -0.65], [0.17, -0.59], [0.225, -0.5], [0.2, -0.2], [0.217, -0.19], [0.217, -0.13], [0.185, -0.12], [0.165, 0.31], [0.184, 0.35], [0.155, 0.38], [0.135, 0.86], [0.195, 1.0], [0.185, 1.06], [0.1, 1.05]] : [[0, -0.76], [0.06, -0.68], [0.195, -0.56], [0.18, -0.15], [0.12, 0.86], [0.175, 1.0], [0.11, 1.05], [0.1, 0.9]], n); if (rich) { gold(y); for (const [r, h] of F.big ? [[0.222, -0.16], [0.187, 0.345], [0.199, 1.01]] : [[0.222, -0.16], [0.199, 1.01]]) m.lathe([[r, h - 0.032], [r, h + 0.032]], n); } m.color(0x0c0a0c).mat('plain').disc([0, 0.9, 0], [0, 1, 0], 0.105, n); m.pop();
    m.color(metal).mat('metal').tube([[-0.34, ty - 0.02, 0], [0.34, ty - 0.02, 0]], 0.06, rich ? 7 : 5); if (rich) { for (const a of [-1, 1]) m.tube(smoothLine([[a * 0.1, ty + 0.17, 0.1], [a * 0.12, ty + 0.25, 0.04], [a * 0.12, ty + 0.25, -0.06], [a * 0.1, ty + 0.165, -0.12]], 1), 0.022, 4, { caps: false }); m.color(0xd8b060, 0).box(0, ty + 0.205, 0.52, 0.03, 0.04, 0.05, 0.01); }
    // carriage: stepped cheeks on four little wheels
    part(y, PART.carriage, [0, 0, 0], e); m.paint('trim', 0.86).mat('wood'); const cheek: [number, number][] = [[-0.5, 0.17], [-0.5, 0.5], [-0.2, 0.62], [0.14, 0.62], [0.16, 0.5], [0.36, 0.48], [0.38, 0.36], [0.58, 0.34], [0.58, 0.17], [0.3, 0.17], [0.22, 0.24], [-0.14, 0.24], [-0.22, 0.17]]; // (towards the breech, up)
    for (const a of [-1, 1]) { if (rich) m.push(a * 0.27, d, 0, -Math.PI / 2).plate(cheek, 0.11, 0.022).pop(); else m.box(a * 0.27, d + 0.36, 0.04, 0.11, 0.4, 1.02, 0); } m.paint('trim', 0.72).box(0, d + 0.24, 0.05, 0.46, 0.09, 0.9, 0.02); m.color(OAK).mat('wood'); if (rich) m.push(0, d + 0.42, 0.42, 0, 0.16).box(0, 0, 0, 0.26, 0.1, 0.36, 0.02).pop();
    for (const z of [-0.36, 0.4]) { if (!rich) { m.color(DARK).mat('wood').tube([[-0.4, d + 0.145, z], [0.4, d + 0.145, z]], 0.14, 5); continue; } m.color(DARK).mat('wood').tube([[-0.4, d + 0.145, z], [0.4, d + 0.145, z]], 0.045, 4, { caps: false }); for (const a of [-1, 1]) { m.push(a * 0.385, d + 0.145, z, 0, 0, Math.PI / 2); m.color(0x8a5d3c).mat('wood').lathe([[0, -0.05], [0.145, -0.045], [0.145, 0.045], [0, 0.05]], 7); if (rich) m.color(IRON).mat('metal').disc([0, a * 0.053, 0], [0, a, 0], 0.045, 6); m.pop(); } }
    // tackles to the ship's side
    if (rich) { m.color(0x8f7448).mat('cloth'); const q = F.inner(c.z, d + 0.35), dir = c.side; for (const a of [-1, 1]) { const p0: V = [c.x - dir * 0.1, d + 0.34, c.z + a * 0.36], p1: V = [dir * (q.x - 0.03), d + 0.34, q.z + a * 0.62]; m.x4 = [0, 0, 0, PART.tackle]; m.sheet(4, F.big ? 2 : 3, (k, j, o) => { const t = (k / 4) * 6.283, w = j / (F.big ? 2 : 3); m.y4 = [i, dir, 1 - w, 0]; o[0] = lerp(p0[0], p1[0], w); o[1] = p0[1] - 0.34 * w * (1 - w) + Math.sin(t) * 0.017; o[2] = lerp(p0[2], p1[2], w) + Math.cos(t) * 0.017 * dir; o[3] = w; o[4] = k * 0.05; }, { loop: true }); part(y, PART.still); m.color(DARK).mat('wood').box(p1[0] - dir * 0.1, p1[1], p1[2] - a * 0.06, 0.13, 0.1, 0.06, 0.02); m.color(0x8f7448).mat('cloth'); } flake(y, m, c.x - dir * 0.62, d, c.z + 0.72 * (c.z < s.gateZ ? -1 : 1), 0.17, ROPE, 2); }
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
  const flat = (r: number, t: number, w: number) => m.sheet(rich ? 5 : 3, rich ? 26 : 14, (i, j, o) => { const k = rich ? 5 : 3, a = (i / k) * 6.283 + 0.4, b = (j / (rich ? 26 : 14)) * 6.283, q = r + Math.cos(a) * w; o[0] = Math.cos(b) * q; o[1] = Math.sin(b) * q; o[2] = Math.sin(a) * t; o[3] = b * r; o[4] = 0.05 + (i / k) * 0.4; }, { loop: true, flip: true });
  m.color(0x7d4e2c).mat('wood'); flat(R, 0.045, 0.062); if (rich) { gold(y); flat(R, 0.052, 0.014); m.color(0x6f4426).mat('wood'); flat(0.3, 0.032, 0.035); }
  const odd = 2 + Math.floor(y.seed[1] * 5), stub = (odd + 3) % 8 || 1, grip = y.ghost ? 9 : (odd + 5) % 8 || 7; // one spoke is a peeled branch, one lost its handle, one is bound with rag; the king spoke is bound with cord
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * 6.283 + Math.PI / 2; m.push(0, 0, 0, 0, 0, a - Math.PI / 2); m.color(i === odd ? 0xb08a58 : i % 3 ? 0x84552f : 0x74482a).mat('wood');
    if (rich && i === odd) m.tube([[0.005, 0.1, 0], [-0.012, 0.3, 0.004], [0.014, 0.5, 0], [-0.004, 0.72, 0.006], [0.02, 0.96, 0]], [0.027, 0.024, 0.027, 0.022, 0.015], 5); else m.lathe(rich ? [[0.03, 0.1], [0.025, 0.17], [0.037, 0.22], [0.022, 0.27], [0.036, 0.4], [0.024, 0.54], [0.03, 0.69], [0.021, 0.71], ...((i === stub ? [[0.028, 0.75], [0.014, 0.79], [0, 0.77]] : [[0.036, 0.77], [0.029, 0.84], [0.033, 0.88], [0, 0.905]]) as [number, number][])] : [[0.03, 0.1], [0.035, 0.45], [0.028, 0.68], [0.04, 0.8], [0, 0.9]], rich ? 6 : 4);
    if (!i || (rich && i === grip)) { m.color(i ? 0x8a3a2c : ROPE, 0.02).mat('cloth').sheet(6, 2, (k, j, o) => { const t = (k / 6) * 6.283, q = [0.036, 0.043, 0.034][j]; o[0] = Math.cos(t) * q; o[1] = 0.72 + j * 0.065; o[2] = -Math.sin(t) * q; o[3] = k * 0.04; o[4] = 0.035 + j * (i ? 0.27 : 0.45); }, { loop: true }); }
    if (rich && i % 2) m.color(IRON).mat('metal').box(0, R, 0, 0.055, 0.14, 0.108, 0.01); m.pop();
  }
  m.push(0, 0, 0, 0, Math.PI / 2); gold(y).lathe([[0, -0.085], [0.06, -0.08], [0.1, -0.05], [0.13, -0.045], [0.13, 0.045], [0.1, 0.05], [0.07, 0.09], [0.03, 0.11], [0, 0.11]], rich ? 14 : 7); m.pop(); m.pop(); part(y, PART.still);
  // compass card turns against the ship, so that its point always looks north
  const b: V = [0, s.qdY + 0.842, s.wheel.z - 0.36]; part(y, PART.turn, b, [2, 0, 0, 0]); m.color(CREAM, 0.12).mat('plain').disc([b[0], b[1], b[2]], [0, 1, 0], 0.18, rich ? 16 : 8); for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2; m.color(i ? 0x2f5d68 : 0xc23b2a, 0.1); const q = (r: number, t: number): V => [b[0] + Math.sin(a + t) * r, b[1] + 0.004, b[2] - Math.cos(a + t) * r]; m.quad(q(0.03, 0.78), q(0.165, 0), q(0.03, -0.78), b); } part(y, PART.still);
}
function capstan(y: Yard) {
  const { s, m, rich } = y, c: V = [0, s.deckY, s.capstan.z], n = rich ? 12 : 7; part(y, PART.turn, c); m.push(...c); m.color(0x8a5c3c).mat('wood').lathe([[0.4, 0.02], [0.4, 0.1], [0.33, 0.14], [0.25, 0.24], [0.22, 0.45], [0.27, 0.6], [0.34, 0.66]], n); m.color(0x9c6a44).lathe([[0.34, 0.66], [0.38, 0.69], [0.38, 0.88], [0.34, 0.92], [0.2, 0.94], [0, 0.945]], n);
  m.color(0x77502f); if (rich) for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; m.push(0, 0.38, 0, a).box(0.27, 0, 0, 0.09, 0.46, 0.07, 0.02, 1.25, 1).pop(); } if (rich) { gold(y).lathe([[0.386, 0.705], [0.386, 0.745]], n).lathe([[0.386, 0.835], [0.386, 0.875]], n); m.push(0, 0.94, 0).lathe([[0.12, 0], [0.1, 0.03], [0.04, 0.04], [0.05, 0.08], [0, 0.11]], 8).pop(); } m.color(0x1c1210).mat('plain'); if (rich) for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; m.push(0, 0.785, 0, a).box(0.376, 0, 0, 0.02, 0.07, 0.07, 0).pop(); }
  // bars reach out while somebody heaves
  part(y, PART.turn, c, [1, 0, 0, 0]); m.color(0xc89a60).mat('wood'); for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283, v = (r: number): V => [Math.cos(a) * r, 0.785, Math.sin(a) * r]; m.tube([v(0.3), v(0.75), v(1.2), v(1.25)], [0.038, 0.042, 0.036, 0.02], rich ? 5 : 3); } m.pop(); part(y, PART.still);
  m.push(...c); m.color(0xb79a68).mat('cloth'); part(y, PART.turn, c); for (let i = 0; i < (rich ? 4 : 1); i++) m.ring(0, 0.27 + i * 0.1, 0, 0.27 + (i === 0 || i === 3 ? 0.02 : 0), 0.05, rich ? 12 : 7, rich ? 4 : 3); m.pop(); part(y, PART.still);
}
function rudder(y: Yard) {
  const { F, m, rich } = y, H = F.H, z = (yy: number) => F.side(H, yy).z + F.swell(0, yy) + 0.2, k = F.keel(H), pv: V = [0, 0, z(-0.4)]; part(y, PART.rudder, pv); m.paint('hull', 0.74).mat('wood'); const P: [number, number][] = [[z(k) - 0.02, k], [z(0) + 0.02, 0], [z(0.6), 0.62], [z(0.6) + 0.32, 0.66], [z(0.1) + 0.46, 0.25], [z(-0.5) + 0.95, -0.55], [z(k) + 1.08, k + 0.25], [z(k) + 0.98, k]]; m.push(0, 0, 0, -Math.PI / 2).plate(P, 0.15, 0.04).pop(); m.color(IRON).mat('metal'); for (const t of rich ? [0.15, 0.5, 0.85] : [0.5]) { const yy = lerp(k + 0.15, 0.35, t); m.box(0, yy, z(yy) + 0.24, 0.19, 0.08, 0.62, 0.02); } part(y, PART.still);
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
export function lamps(y: Yard) {
  const { s, m } = y;  const h1: V = [0, s.deckY - 0.17, s.hatch.z0 - 1.6]; hang(y, h1, 1, 2.2); shipLantern(y, m, h1[0], h1[1], h1[2], 0.72); const h2: V = [0, s.deckY + 0.22, s.zq + 2]; hang(y, h2, 1, 3.1); m.color(IRON).mat('metal').tube([[0, h2[1], h2[2]], [0, s.qdY - 0.3, h2[2]]], 0.01, 4); shipLantern(y, m, h2[0], h2[1], h2[2], 0.8); part(y, PART.still);
}
/** The ship's bell. It fell once: there is a dent in its side and a bite out of its lip. */
function bell(y: Yard) { const { m, rich, seed } = y, n = rich ? 14 : 7, P = [[0.155, -0.27], [0.168, -0.25], [0.125, -0.19], [0.1, -0.09], [0.07, -0.04], [0.02, -0.02], [0, -0.02]], a0 = 1.2 + seed[1] * 1.4; m.sheet(n, P.length - 1, (i, j, o) => { const a = (i / n) * 6.2832, d = Math.cos(Math.min(1.57, Math.abs(Math.atan2(Math.sin(a - a0), Math.cos(a - a0))) * 2.1)), r = P[j][0] * (1 - 0.3 * d * d * [0.6, 0.8, 1, 0.5, 0, 0, 0][j]); o[0] = Math.cos(a) * r; o[1] = P[j][1] + (j < 2 ? 0.028 * d * d : 0); o[2] = -Math.sin(a) * r; o[3] = a; o[4] = j * 0.2; o[5] = 1 - 0.3 * d * d * (j < 4 ? 1 : 0); }, { loop: true }); }
/** Lanterns, the ship's bell, rope ends, fenders. */
function hanging(y: Yard) {
  const { F, s, m, rich, ghost } = y, L = s.lantern; hang(y, [L.x, L.y + 0.56, L.z - 0.02], 0.75, 0); shipLantern(y, m, L.x, L.y + 0.56, L.z - 0.02, 1.4);
  both([m], (sd) => { const lz = -F.H * 0.45 - (F.big ? 0 : 0.35), p = F.side(lz, F.rail(lz)), q: V = [p.x + 0.24, F.rail(lz) + 1.15, p.z - 0.06]; m.x4 = [q[0] * sd, q[1], q[2], PART.hang]; m.y4 = [0.9, sd * 2, 0, 0]; shipLantern(y, m, q[0], q[1], q[2], 0.95); });
  // bell on a bracket behind the first mast
  const M = s.masts[0], bp: V = [0, s.deckY + 2.0, M.z + 0.5]; part(y, PART.still); m.color(IRON).mat('metal').tube(smoothLine([[0, bp[1] - 0.25, M.z + 0.2], [0, bp[1] + 0.03, M.z + 0.24], [0, bp[1] + 0.08, M.z + 0.42], [0, bp[1], bp[2]]], rich ? 3 : 1), 0.025, rich ? 6 : 4, { up: [1, 0, 0] }); hang(y, bp, 1.2, 1.3); m.push(bp[0], bp[1], bp[2]); gold(y, ghost ? 0.8 : 1.05); bell(y); m.lathe([[0.15, -0.265], [0.1, -0.1], [0, -0.06]].reverse() as [number, number][], rich ? 10 : 5); m.color(ROPE).mat('cloth').tube([[0, -0.16, 0], [0, -0.52, 0.0]], [0.014, 0.02], 4); m.color(DARK).mat('metal').ball(0, -0.26, 0, 0.035, 0.035, 0.035, 6); m.pop();
  // rope ends and a pail by the fore rail, fenders on the quarters
  both([m], (sd) => { if (rich) for (const k of s.masts) { const x = 0.5, z = k.z + 0.44; m.x4 = [x * sd, s.deckY + 0.72, z, PART.hang]; m.y4 = [1.4, k.z + sd, 0, 0]; m.color(ROPE).mat('cloth').tube(smoothLine([[x, s.deckY + 0.74, z + 0.09], [x + 0.02, s.deckY + 0.45, z + 0.12], [x - 0.01, s.deckY + 0.2, z + 0.1]], 2), taper(0.018, 0.026, 5), 5); }
    const fz = lerp(s.gateZ, s.zq, 0.52), yy = F.sheer(fz) - 0.05, p = F.side(fz, yy - 0.5), q = F.side(fz, yy); m.x4 = [(q.x + 0.1) * sd, yy, fz, PART.hang]; m.y4 = [0.35, sd, 0, 0]; if (!ghost) { m.color(ROPE).mat('cloth').tube([[q.x + 0.09, yy, fz], [p.x + 0.14, yy - 0.35, fz]], 0.016, 4); m.color(0xc2a06a).tube([[p.x + 0.14, yy - 0.34, fz], [p.x + 0.15, yy - 0.42, fz], [p.x + 0.15, yy - 0.8, fz], [p.x + 0.14, yy - 0.9, fz]], [0.06, 0.13, 0.13, 0.05], rich ? 9 : 6); } });
  part(y, PART.still);
}
