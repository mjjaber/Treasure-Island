import * as THREE from 'three';
import { Rng } from '../core/rng';
import { clamp } from '../core/math';
import { itemGeo } from './items';
import { M } from './materials';
import { Sculpt } from './sculpt';

/**
 * A chest with its lid up. The shut chest is one piece of sculpture; here it is taken apart along the rim: what lies above
 * turns on the hinges, what lies below gets an inside, and there is gold in it for as long as it takes to share it out.
 */
const RIM = 0.05, HINGE = 0.245, W = 0.69, D = 0.43; interface Parts { body: THREE.BufferGeometry; lid: THREE.BufferGeometry; inside: THREE.BufferGeometry; lining: THREE.BufferGeometry; gold: THREE.BufferGeometry; }
const made = new Map<number, Parts>();
function parts(tier: number): Parts {
  let p = made.get(tier); if (p) return p; const g = itemGeo('chest' + tier)!, P = g.getAttribute('position'), I = g.getIndex()!, up: number[] = [], dn: number[] = [];
  for (let i = 0; i < I.count; i += 3) { const a = I.getX(i), b = I.getX(i + 1), c = I.getX(i + 2), y = (P.getY(a) + P.getY(b) + P.getY(c)) / 3, flat = Math.max(P.getY(a), P.getY(b), P.getY(c)) - Math.min(P.getY(a), P.getY(b), P.getY(c)) < 0.002, x = (P.getX(a) + P.getX(b) + P.getX(c)) / 3; if (flat && y > RIM - 0.008 && y < RIM + 0.03 && Math.abs(x) < 0.3) continue; (y > RIM + 0.004 ? up : dn).push(a, b, c); }
  const cut = (L: number[]) => { const q = new THREE.BufferGeometry(); for (const k of Object.keys(g.attributes)) q.setAttribute(k, g.attributes[k]); q.setIndex(L); q.computeBoundingSphere(); return q; };
  const dark = tier === 4 ? 0x1c2038 : tier === 3 ? 0x3c1420 : 0x3a2414, cloth = [0x4a3220, 0x5a3a24, 0x7a2430, 0x2f2a5c, 0x2a6a60][tier], R = new Rng(40 + tier), s = new Sculpt(1), t = new Sculpt(1), h = new Sculpt(1), w = W * 0.47, d = D * 0.46;
  s.mat('wood', 2).color(dark); const wall = (x0: number, z0: number, x1: number, z1: number) => s.patch((u, v) => [x0 + (x1 - x0) * u, -0.24 + (RIM + 0.24) * v, z0 + (z1 - z0) * u], 1, 1, { thick: 0.012 }); wall(-w, -d, w, -d); wall(w, -d, w, d); wall(w, d, -w, d); wall(-w, d, -w, -d); s.color(cloth).box(0, -0.235, 0, w * 2, 0.02, d * 2, 0.003);
  t.mat('wood', 2).color(cloth).patch((u, v) => { const a = v * Math.PI; return [(u - 0.5) * W, RIM + 0.02 + Math.sin(a) * 0.185, -Math.cos(a) * D * 0.5]; }, 1, 12, { thick: 0.01 });
  // the heap: a hill with coins lying on it every which way, and what else pirates throw in
  const top = (x: number, z: number) => -0.02 + 0.09 * (1 - (x / w) ** 2) * (1 - (z / d) ** 2) + Math.sin(x * 31 + tier) * 0.006; h.mat('metal', 2).color(0xd99a2c, 0.12).patch((u, v) => { const x = (u - 0.5) * 2 * w, z = (0.5 - v) * 2 * d; return [x, top(x, z), z]; }, 9, 6);
  for (let i = 0; i < 64; i++) { const x = R.range(-w, w) * 0.93, z = R.range(-d, d) * 0.9; h.color(R.chance(tier > 1 ? 0.12 : 0.3) ? 0xd8dde0 : R.chance(0.5) ? 0xffcf5a : 0xe9a93a, 0.16).stud([x, top(x, z) + 0.004, z], [R.range(-0.7, 0.7), 1, R.range(-0.7, 0.7)], R.range(0.02, 0.027), 0.006, 9); }
  h.mat('plain'); for (let i = 0; i < 3 + tier * 3; i++) { const x = R.range(-w, w) * 0.8, z = R.range(-d, d) * 0.75; h.color(R.pick([0xff4a5a, 0x4affb0, 0x6ab8ff, 0xffe6f0]), 0.55).ball(x, top(x, z) + 0.016, z, 0.02, 0.017, 0.02, 6); }
  p = { body: cut(dn), lid: cut(up), inside: s.build(), lining: t.build(), gold: h.build() }; made.set(tier, p); return p;
}
/** `t`: seconds since it was opened. */
export function openChest(tier: number): THREE.Mesh {
  const p = parts(tier), o = new THREE.Mesh(p.body, M.base), lid = new THREE.Group(), gold = new THREE.Mesh(p.gold, M.base), up = (q: THREE.BufferGeometry, y = 0, z = 0) => { const m = new THREE.Mesh(q, M.base); m.castShadow = true; m.position.set(0, y, z); return m; };
  lid.position.set(0, RIM + 0.02, HINGE); lid.add(up(p.lid, -RIM - 0.02, -HINGE), up(p.lining, -RIM - 0.02, -HINGE)); o.add(up(p.inside), lid, gold); o.userData = { lid, gold, t: 0 }; o.rotation.order = 'YXZ'; return o;
}
export function swing(o: THREE.Object3D, dt: number) {
  const u = o.userData as { lid: THREE.Object3D; gold: THREE.Object3D; t: number }; if (!u.lid) return; u.t += dt; const a = clamp(u.t / 0.55, 0, 1), e = 1 - (1 - a) ** 3; u.lid.rotation.x = e * 1.95 + (a === 1 ? Math.exp(-(u.t - 0.55) * 5) * Math.sin((u.t - 0.55) * 16) * 0.1 : 0); const k = 1 - clamp((u.t - 2.4) / 2.2, 0, 1); u.gold.visible = k > 0; u.gold.position.y = (k - 1) * 0.2;
}
/** Long after it was opened, for somebody who only now sees it. */
export const settled = (o: THREE.Object3D) => { o.userData.t = 9; swing(o, 0); };
