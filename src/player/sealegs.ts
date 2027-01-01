import { clamp, damp, sat } from '../core/math';
import { inner } from '../world/shipspec';
import { ShipS, spec } from '../sim/types';
import { rageOf } from '../sim/buoy';
import { Body } from './physics';

/**
 * Standing on a deck that moves. The body stays upright while the planks tilt under it, the head follows late and
 * overshoots a little, and on a steep deck the feet slide downhill. Everything is in ship coordinates: x right, z aft.
 */
export class SeaLegs {
  /** how fast the feet slide */ vx = 0; vz = 0;
  /** where the head is, compared with standing square to the deck */ hx = 0; hy = 0; hz = 0;
  private ux = 0; private uy = 0; private uz = 0;
  /** 0 to 1: how hard it is to stand right now. For animation and sound. */ effort = 0;
  /** `brace`: holding on to something (wheel, rope, cannon). `tall`: height of the eyes. */
  update(s: ShipS | undefined, b: Body, dt: number, brace: boolean, tall: number) {
    if (!s) { const k = Math.exp(-9 * dt); this.vx = this.vz = 0; this.hx *= k; this.hy *= k; this.hz *= k; this.ux = this.uy = this.uz = 0; this.effort = damp(this.effort, 0, 4, dt); return; }
    const p = Math.sin(s.pitch), r = Math.sin(s.roll), tilt = Math.hypot(p, r), rough = rageOf(s);
    // boots hold on a gentle slope
    let sx = 0, sz = 0; if (!brace && b.ground && tilt > 0.001) { const v = clamp((tilt - 0.075) * 6.5, 0, 2); sx = (-r / tilt) * v; sz = (p / tilt) * v; }
    const sp = spec(s), lim = inner(sp, clamp(b.z, -sp.L / 2 + 0.5, sp.L / 2 - 0.6), b.y); if (Math.abs(b.x) > lim - 0.15 && sx * b.x > 0) sx = 0; // never through the boarding gate
    this.vx = damp(this.vx, sx, 2.6, dt); this.vz = damp(this.vz, sz, 2.6, dt);
    // nor down the open hatch: that is for walking into
    if (b.y > sp.deckY - 0.3) { const H = sp.hatch, dx = b.x - clamp(b.x, -H.x, H.x), dz = b.z - clamp(b.z, H.z0, H.z1), d = Math.hypot(dx, dz); if (d > 0.01 && d < 0.9) { const in_ = -(this.vx * dx + this.vz * dz) / d; if (in_ > 0) { this.vx += (dx / d) * in_; this.vz += (dz / d) * in_; } } }
    const h = tall * (brace ? 0.35 : 0.72), K = 26, C = 5.4;
    const spring = (x: number, u: number, to: number) => u + (K * (to - x) - C * u) * dt;
    this.ux = spring(this.hx, this.ux, clamp(r, -0.4, 0.4) * h); this.uz = spring(this.hz, this.uz, -clamp(p, -0.4, 0.4) * h); this.uy = spring(this.hy, this.uy, 0);
    this.hx = clamp(this.hx + this.ux * dt, -0.8, 0.8); this.hz = clamp(this.hz + this.uz * dt, -0.8, 0.8); this.hy = clamp(this.hy + this.uy * dt, -0.45, 0.2);
    this.effort = damp(this.effort, sat(tilt * 2.2 + rough * 0.25), 3, dt);
  }
  /** The ship drops onto the water or is hit: knees give way, and a loose sailor stumbles towards the bow. */
  jolt(k: number, brace: boolean) { this.uy -= 2.6 * k; this.uz -= 1.5 * k; if (!brace) { this.vz -= 2.4 * k; this.vx += (Math.random() - 0.5) * 1.6 * k; } }
}
