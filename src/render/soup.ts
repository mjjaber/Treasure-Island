import * as THREE from 'three';
import { damp, TAU } from '../core/math';
import { Rng } from '../core/rng';
import { tentacle } from '../sim/shipmath';
import { CARRY, DINNER, FULL, ONIONS, onionSpots } from '../world/soup';
import type { Ctx, Scenery } from './ctx';
import { itemGeo } from './items';
import { M } from './materials';
import { mixHex, Sculpt, tone, V3 } from './sculpt';

/** A fire onion: a glowing bulb half out of cracked, warm ground, with a tuft of leaves that curl like smoke. */
function onion(g: Sculpt) {
  const r = new Rng(12); g.mat('leaf', 2, 'skin').turn([[0, -0.2], [0.2, -0.16], [0.34, 0], [0.37, 0.14], [0.31, 0.3], [0.17, 0.43], [0.09, 0.52], [0.07, 0.62]], 26, { shape: (a) => 1 + 0.035 * Math.abs(Math.sin(a * 7)), paint: (p, a) => mixHex(mixHex(0xd8401c, 0xffa03a, 0.5 + 0.5 * Math.sin(a * 14)), 0xffe08a, Math.max(0, p[1] - 0.2) * 1.6) });
  for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + r.range(-0.2, 0.2), L = r.range(0.5, 0.95), b = r.range(0.14, 0.34), P: V3[] = []; for (let k = 0; k <= 7; k++) { const t = k / 7, c = t * t * 2.6; P.push([Math.sin(a) * (0.04 + b * t + 0.13 * Math.sin(c)), 0.55 + L * t - 0.12 * (1 - Math.cos(c)), Math.cos(a) * (0.04 + b * t + 0.13 * Math.sin(c))]); } g.mat('leaf', 1).color(i % 3 ? 0x6f9a3a : 0xa8b04a).tube(P, [0.045, 0.04, 0.036, 0.03, 0.024, 0.018, 0.012, 0.004], 6); }
  for (let i = 0; i < 11; i++) { const a = r.range(0, TAU), d = r.range(0.42, 0.75); g.mat('rock', 2).color(tone(0x4a4044, r.range(0.8, 1.3))).ball(Math.sin(a) * d, -0.02, Math.cos(a) * d, r.range(0.08, 0.18), r.range(0.05, 0.1), r.range(0.08, 0.16), 8); }
}
const P4 = Array.from({ length: 4 }, () => new THREE.Vector3());
/** Everything that belongs to Soup for a Kraken: the onions, steam over the pot, and the pot in the grip of an arm. */
export class SoupView implements Scenery {
  group = new THREE.Group(); private on: THREE.Mesh[] = []; private pot: THREE.Mesh | null = null; private low = false; private puff = 0; private held = 0; lamps: [number, number, number, number, number, number, number][] = [];
  setTier(t: number) { const l = t === 0; if (l !== this.low) { for (const m of this.on) m.removeFromParent(); this.on = []; this.pot?.removeFromParent(); this.pot = null; } this.low = l; }
  update(c: Ctx) {
    this.lamps.length = 0; const q = c.env.tale?.split(':'), k = q?.[0] === 'soup' ? +q[1] : -1, got = k === ONIONS ? +q![2] : 7; this.group.visible = k >= 0; if (k < 0) return;
    if (k === ONIONS && !this.on.length) { const s = new Sculpt(this.low ? 0.5 : 1); onion(s); const g = s.build(); this.on = onionSpots().map((o, i) => { const m = new THREE.Mesh(g, M.base); m.castShadow = true; m.position.set(o.x, o.y + 0.02, o.z); m.rotation.set(0.08, i * 2, -0.06); m.scale.setScalar(1.15 - i * 0.12); this.group.add(m); return m; }); }
    this.puff -= c.dt; const steam = this.puff < 0; if (steam) this.puff = 0.16; const R = Math.random;
    this.on.forEach((m, i) => { const d = Math.hypot(m.position.x - c.cam.x, m.position.z - c.cam.z); m.visible = !(got & (1 << i)) && d < 160; if (!m.visible || d > 70) return; m.scale.y = m.scale.x * (1 + 0.03 * Math.sin(c.t * 2.2 + i)); const w = 0.8 + 0.2 * Math.sin(c.t * 2.2 + i); this.lamps.push([m.position.x, m.position.y + 0.7, m.position.z, 6, 1.1 * w, 0.5 * w, 0.16 * w]); if (steam && d < 40) c.parts.add(m.position.x + (R() - 0.5) * 0.5, m.position.y + 0.5, m.position.z + (R() - 0.5) * 0.5, 0, 0.5 + R() * 0.4, 0, 0.14 + R() * 0.14, 1.8, 1, 0.9, 0.82, 0.16, 0.2, 0); });
    // the pot, high in the air
    const arm = k === DINNER ? c.mobs.find((m) => m.type === 't' && m.v === 0) : undefined, ship = c.ships.find((s) => s.team === 0), up = !!arm && !!ship && ((this.held && arm.st !== 'sip') || (arm.st === 'sip' && (this.held ? arm.t < 2.5 : arm.t > 3.05))); if (up && !this.pot) { this.pot = new THREE.Mesh(itemGeo('soup', this.low)!, M.base); this.pot.castShadow = true; this.group.add(this.pot); }
    this.held = up ? 1 : k === DINNER && arm?.st !== 'sip' ? this.held : 0; if (this.pot) { this.pot.visible = up; if (up) { tentacle(arm!, ship, c.t, P4); this.pot.position.lerp(P4[3].setY(P4[3].y - 0.35), this.pot.userData.was ? 1 - Math.exp(-14 * c.dt) : 1); this.pot.rotation.z = damp(this.pot.rotation.z, arm!.st === 'idle' ? 2.3 : 0, 1.6, c.dt); } this.pot.userData.was = up; }
    if (k >= CARRY && k < FULL && steam && this.steamAt) { const s = this.steamAt; c.parts.add(s.x + (R() - 0.5) * 0.3, s.y + 0.35, s.z + (R() - 0.5) * 0.3, 0, 0.6 + R() * 0.3, 0, 0.1 + R() * 0.12, 1.6, 1, 0.97, 0.9, 0.2, 0.22, 0); }
  }
  /** where the pot is, filled in by the view */ steamAt: THREE.Vector3 | null = null;
}
