import type { Game } from '../game';
import type { Player } from './player';
import * as THREE from 'three';
import { fx, fz, hyp, wrapPi } from '../core/math';
import { sound } from '../core/audio';
import { save, store } from '../core/save';
import { ground } from '../world/world';
import { waveHeight } from '../world/waves';
import { ShipS } from '../sim/types';
import { muzzle } from '../sim/shipmath';

/** Speed a pirate leaves the barrel with, the pull on them (as in `stepBody`), and how high the barrel may point then. */
export const FLING_V = 40, FLING_G = 17, FLING_UP = 0.95;
const V = new THREE.Vector3(), D = new THREE.Vector3();

/** Climbing into a cannon and being shot out of it: the quickest way ashore. */
export class Flight {
  /** sitting in the barrel */ inside = false;
  /** seconds since the shot, 0 when not flying */ t = 0; private x = 0; private z = 0;
  constructor(private g: Game, private p: Player) {}
  toggle(on = !this.inside) {
    if (on === this.inside) return; this.inside = on; this.g.hud.relabel('climb', on ? 'dn' : 'up', on ? 'Climb out' : 'Climb in'); sound.play('rope', undefined, undefined, undefined, 0.7);
    if (on) { this.p.pitch = Math.max(this.p.pitch, 0.5); this.g.hint('barrel'); }
  }
  /** Fire cannon i with ourselves in it. `yaw`, `pitch`: its aim. */
  launch(s: ShipS, i: number, yaw: number, pitch: number) {
    const g = this.g, p = this.p, b = p.b; muzzle(s, i, yaw, pitch, V, D); g.act(['fling', s.id, i, +yaw.toFixed(3), +pitch.toFixed(3)]); p.unstation();
    p.space = 0; p.yaw = wrapPi(Math.atan2(-D.x, -D.z)); b.x = V.x; b.y = V.y - 0.9; b.z = V.z; b.vx = D.x * FLING_V + fx(s.yaw) * s.v; b.vy = D.y * FLING_V; b.vz = D.z * FLING_V + fz(s.yaw) * s.v; b.ground = false; p.swim = false;
    this.t = 0.001; this.x = b.x; this.z = b.z; g.view.shake = Math.max(g.view.shake, 0.75);
  }
  /** After the body has moved. */
  step(dt: number) {
    if (!this.t) return; const g = this.g, b = this.p.b; this.t += dt; if (!b.ground && !this.p.swim && !this.p.space && this.t < 12) return;
    const d = Math.round(hyp(b.x - this.x, b.z - this.z)), P = g.view.parts; this.t = 0; if (this.p.space) { g.hud.toast('What an entrance!'); return; }
    if (this.p.swim) P.splash(b.x, waveHeight(b.x, b.z, g.env.t), b.z, 2.6);
    else { b.vx *= 0.3; b.vz *= 0.3; g.view.shake = Math.max(g.view.shake, 0.5); sound.play('thud'); const sand = b.y < 2.6; for (let k = 0; k < 16; k++) { const a = k * 2.4, v = 1.2 + (k % 4) * 0.5; P.add(b.x, Math.max(b.y, ground(b.x, b.z)) + 0.1, b.z, Math.sin(a) * v, 0.8 + (k % 3) * 0.6, Math.cos(a) * v, 0.12 + (k % 3) * 0.06, 0.8, sand ? 0.93 : 0.62, sand ? 0.84 : 0.55, sand ? 0.64 : 0.4, 0.7, 0.4, 3); } }
    if (d < 8) return; const best = save.stats.flown ?? 0; if (d > best) { save.stats.flown = d; store(); } g.hud.toast(best && d > best ? `You flew ${d} paces. Your longest yet!` : `You flew ${d} paces.`);
  }
}
