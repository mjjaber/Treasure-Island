import * as THREE from 'three';
import { voices } from '../core/audio';
import { TAU } from '../core/math';
import { waveHeight } from '../world/waves';
import type { Voyage } from '../sim/types';
import type { Ctx, Scenery } from './ctx';
import { M } from './materials';
import { Sculpt, V3 } from './sculpt';
import { Stars } from './tale';

const gong = (n: number) => 440 * 2 ** ((n - 69) / 12);
voices({
  honk: (v) => { for (const [t, f] of [[0, 410], [0.19, 370]]) { v.tone(t, 'sawtooth', f * 0.8, f, 0.12, 0.15, 0.012); v.tone(t, 'square', f * 1.5, f * 1.34, 0.045, 0.13, 0.01); v.air(t, 0.07, 0.12, 1500, 900, 'bandpass', 4); } },
  ...Object.fromEntries([0, 2, 4, 5, 7, 9, 12].map((n, i) => ['lap' + (i + 1), (v: { tone: (...a: never[]) => void; bell: (t: number, n: number, k: number) => void }) => { v.bell(0, 69 + n, 0.16); v.bell(0.09, 76 + n, 0.1); (v.tone as unknown as (...a: unknown[]) => void)(0, 'triangle', gong(57 + n), gong(57 + n), 0.1, 0.5, 0.01); }])),
});
/** A floating lantern: a barrel of cork, a cage of bent willow, a flag. */
function buoy(g: Sculpt) {
  g.mat('wood', 1.5).turn([[0, -0.7], [0.5, -0.65], [0.85, -0.3], [0.95, 0.05], [0.85, 0.36], [0.55, 0.5], [0, 0.52]], 16, { shape: (a: number) => 1 + 0.02 * Math.cos(a * 12) } as never); for (const y of [-0.3, 0.32]) g.mat('metal', 2).color(0x8a5a34).turnAt(0, y, 0, [[0.86, -0.05], [0.92, -0.05], [0.92, 0.05], [0.86, 0.05]], 18);
  g.mat('wood', 2).color(0xa9814c); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU, P: V3[] = []; for (let k = 0; k <= 8; k++) { const t = k / 8, r = 0.5 * Math.sin(t * 3.14) ** 0.6 + 0.06; P.push([Math.sin(a) * r, 0.5 + t * 1.5, Math.cos(a) * r]); } g.tube(P, 0.035, 5); } g.tube([[0, 2, 0], [0.03, 3.4, 0]], [0.04, 0.02], 6); g.mat('cloth', 1).color(0xe8553e).patch((u, v) => [0.04 + u * 0.95, 3.32 - v * 0.55 * (1 - u * 0.75) - u * 0.12 + 0.05 * Math.sin(u * 7), 0.1 * Math.sin(u * 6)], 10, 4, { thick: 0.012 }); g.mat('plain').color(0xffd27a, 0.9).ball(0, 1.22, 0, 0.2, 0.27, 0.2, 10);
}
/** Gerald. */
export function goose(g: Sculpt) {
  const W = 0xf4efe2; g.mat('plaster', 3).color(W).push(0, 0.3, 0).loft([[-0.17, 0.02, 0.05], [-0.13, 0.11, 0.17], [-0.05, 0.155, 0.25], [0.04, 0.15, 0.26], [0.11, 0.1, 0.19], [0.16, 0.03, 0.08]].map(([y, x, z]) => ({ y, x, z, cz: 0.02 })), 18, {}).pop();
  g.tube([[0, 0.38, 0.2], [0, 0.44, 0.34], [0, 0.5, 0.43]], [0.08, 0.05, 0.01], 8).tube([[0, 0.36, -0.14], [0, 0.47, -0.25], [0, 0.62, -0.25], [0, 0.75, -0.21], [0, 0.82, -0.24]], [0.09, 0.062, 0.05, 0.05, 0.058], 10).ball(0, 0.84, -0.26, 0.066, 0.062, 0.085, 12);
  g.mat('plain', 1).color(0xf08a2c).loft([{ y: 0, x: 0.04, z: 0.032 }, { y: 0.06, x: 0.034, z: 0.024 }, { y: 0.12, x: 0.018, z: 0.012 }, { y: 0.13, x: 0 }].map((r) => ({ ...r, cx: 0, cz: -r.y - 0.33, y: 0.83 - r.y * 0.25 })), 8, {}); g.push(0, 0.825, -0.33, 0, -1.72).loft([{ y: 0, x: 0.042, z: 0.034 }, { y: 0.07, x: 0.036, z: 0.022 }, { y: 0.13, x: 0.012, z: 0.008 }], 10, {}).pop(); for (const s of [-1, 1]) { g.color(0x1c1a20).ball(s * 0.056, 0.865, -0.285, 0.013, 0.016, 0.014, 7).color(W); g.mat('plain', 1).color(0x4a3a2c).tube([[s * 0.02, 0.905, -0.33], [s * 0.066, 0.887, -0.285]], [0.007, 0.01], 5); g.mat('plaster', 3).color(0xe4dccb).patch((u, v) => { const t = v; return [s * (0.15 + 0.03 * Math.sin(t * 3)), 0.4 - u * 0.17 * Math.sin(Math.min(1, t * 1.3 + 0.2) * 2.6), -0.1 + t * 0.42]; }, 6, 9, { thick: 0.03, flip: s < 0 }); g.mat('plain', 1).color(0xf08a2c).tube([[s * 0.06, 0.16, 0], [s * 0.065, 0.02, 0]], 0.016, 6).patch((u, v) => [s * 0.065 + (u - 0.5) * 0.11 * v, 0.014, 0.02 - v * 0.13], 4, 3, { thick: 0.014 }); }
  // an admiral has a sash
  const R: V3[] = []; for (let k = 0; k <= 20; k++) { const a = (k / 20) * TAU; R.push([Math.sin(a) * 0.098, 0.46 + 0.05 * Math.cos(a), -0.2 + Math.cos(a) * 0.09]); } g.mat('cloth', 2).color(0x2f6fb0).tube(R, [0.022], 6, {}); g.mat('metal', 2).color(0xe8b84c).ball(0.0, 0.415, -0.295, 0.03, 0.03, 0.014, 8);
}
/** Lanterns of the race. */
export class JobsView implements Scenery {
  group = new THREE.Group(); voyage: Voyage | null = null; private L: THREE.Mesh[] = []; private S = new Stars(16); private low = false; lamps: [number, number, number, number, number, number, number][] = [];
  constructor() { this.group.add(this.S.mesh); }
  setTier(t: number) { if ((t === 0) !== this.low) { for (const m of this.L) m.removeFromParent(); this.L = []; } this.low = t === 0; }
  update(c: Ctx) {
    const v = this.voyage, on = v?.kind === 'race' && !v.done; this.group.visible = !!on; this.lamps.length = 0; if (!on) return; if (!this.L.length) { const s = new Sculpt(this.low ? 0.5 : 1); s.color(0x9a6a3c); buoy(s); const g = s.build(); this.L = v!.pts.map(() => { const m = new THREE.Mesh(g, M.base); m.castShadow = true; this.group.add(m); return m; }); }
    const S = this.S; S.begin(); this.L.forEach((m, i) => { const p = v!.pts[i]; m.visible = !!p; if (!p) return; const y = waveHeight(p.x, p.z, c.t), sx = waveHeight(p.x + 1, p.z, c.t) - y, sz = waveHeight(p.x, p.z + 1, c.t) - y; m.position.set(p.x, y - 0.05, p.z); m.rotation.set(sz * 0.8 + 0.05 * Math.sin(c.t * 1.3 + i), i, -sx * 0.8 + 0.05 * Math.sin(c.t * 1.7 + i * 2)); const next = i === v!.got, q = p.done ? 0.35 : next ? 1.15 + 0.35 * Math.sin(c.t * 5) : 0.35, r = p.done ? 0.3 : 1.2, g = p.done ? 1.1 : 0.72, b = p.done ? 0.6 : 0.24; S.put(p.x, y + 1.2, p.z, next ? 5 : 2, next ? 0.022 : 0.008, r * q, g * q, b * q); if (next) { S.put(p.x, y + 16, p.z, 15, -0.03, 0.5 * q, 0.3 * q, 0.1 * q); this.lamps.push([p.x, y + 2, p.z, 16, 1.6 * q, 1.05 * q, 0.45 * q]); } }); S.end();
  }
}
