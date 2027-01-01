import * as THREE from 'three';
import { sound } from '../core/audio';
import { clamp, fx, fz, sat } from '../core/math';
import { rage, waveHeight } from '../world/waves';
import type { Ctx, Scenery } from './ctx';
import { SPR } from './fx';

/** Spindrift: in a storm the wind tears the tops off the waves. Looks for real crests of the real sea around the camera. */
export class Spray implements Scenery {
  group = new THREE.Group(); private many = 1; private roar = 0;
  setTier(t: number) { this.many = [0.45, 0.7, 1, 1.25][t]; }
  update(c: Ctx) {
    this.roar -= c.dt; if (c.under) return; const r = rage(c.cam.x, c.cam.z, c.t); if (r < 0.22) return; const P = c.parts, k = sat(r * 1.1), a = c.env.wind, wx = fx(a), wz = fz(a), n = Math.ceil(26 * this.many * Math.min(2, c.dt * 60)), wind = 7 + 9 * k;
    for (let i = 0; i < n; i++) {
      // mostly where the player looks, more often close by
      const b = c.yaw + (Math.random() < 0.8 ? (Math.random() - 0.5) * c.fov * 1.15 : Math.random() * 6.28), d = 7 + 125 * Math.random() ** 1.5, x = c.cam.x + fx(b) * d, z = c.cam.z + fz(b) * d, h = waveHeight(x, z, c.t); if (h < 1.1 + 4.2 * r) continue;
      const q = 3.5 + 3 * r, h1 = waveHeight(x + wx * q, z + wz * q, c.t), h0 = waveHeight(x - wx * q, z - wz * q, c.t), side = waveHeight(x - wz * q, z + wx * q, c.t); if (h1 > h || h0 > h + 0.15) continue; const steep = (h - h1) / q; if (steep < 0.16) continue;
      const s = clamp(0.5 + steep * 1.3, 0.5, 1.5) * (0.7 + 0.6 * k) * (1 + d * 0.006), lx = -wz * (side > h ? -1 : 1), lz = wx * (side > h ? -1 : 1);
      for (let j = 0; j < 3; j++) { const o = (j - 0.5) * 1.5 * s + Math.random() * s, v = wind * (0.55 + 0.6 * Math.random()); P.add(x + lx * o, h + 0.1 + Math.random() * 0.4 * s, z + lz * o, wx * v, 1.1 + Math.random() * 1.7 * s, wz * v, 0.55 * s, 0.9 + Math.random() * 0.9, 0.93, 0.97, 1, 0.24 + 0.16 * k, 2.3 * s, 1.3, SPR.mist, 0.35); }
      if (d < 45) for (let j = 0; j < 3; j++) P.add(x + lx * (Math.random() - 0.5) * 2, h + 0.2, z + lz * (Math.random() - 0.5) * 2, wx * wind * (0.5 + Math.random() * 0.6), 2 + Math.random() * 2.4, wz * wind * (0.5 + Math.random() * 0.6), 0.09 + Math.random() * 0.1, 0.9, 0.9, 0.98, 1, 0.8, 0.04, 8, SPR.drop);
      if (d < 60 && this.roar < 0) { this.roar = 2.2 + Math.random() * 3.5; sound.play('comber', x, h, z, 0.5 + 0.7 * k); }
    }
  }
}
