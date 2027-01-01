import type { Game } from '../game';
import { clamp, damp, dampAngle, fx, fz, hyp, sat, smooth, wrapPi, yawTo } from '../core/math';
import { sound } from '../core/audio';
import { save, store } from '../core/save';
import { halfW } from '../world/shipspec';
import { ground } from '../world/world';
import { clearWay } from '../world/folk';
import type { Deep } from '../world/deep';
import { waveHeight } from '../world/waves';
import { Body, stepBody } from './physics';
import { spec } from '../sim/types';
import { toLocal } from '../sim/shipmath';
import * as THREE from 'three';

/** How far the rider's feet are below the middle of the dolphin: a player's position is where the feet are. */
export const SEAT = 0.9;
/** Length of the animal in metres. */
export const SIZE = 3.1;
/** Cruising, with the stick pushed, and with it pulled back (m/s). */
const V0 = 9.5, V1 = 14.5, V2 = 4.5;
const L = new THREE.Vector3();
type St = 'off' | 'come' | 'play' | 'ride' | 'go';

/**
 * A friendly dolphin. When you swim in open water it comes to have a look, circles you, and swims alongside with its
 * fin towards your hand. Take the fin and it pulls you along: it follows your view and the stick, dives, climbs, rides
 * the swell, and jumps clear of the water when it is fast. It lives on the player's own device, like the player's body;
 * friends see it because a player who holds a fin is drawn with a dolphin (render/pals.ts).
 */
export class Dolphin {
  st: St = 'off'; x = 0; y = 0; z = 0; yaw = 0; pitch = 0; roll = 0; v = 0; /** 0..1 fading in and out of the haze */ s = 0;
  /** swimming: phase of the beat, its strength, bend to the side */ ph = 0; beat = 0.06; bend = 0;
  /** out of the water */ air = false; /** seconds since the last splash */ wet = 9;
  yr = 0; /** seen from behind, or from the rider's own eyes */ chase = true; private cy = 0; private cs = 0; private cd = 5; private vy = 0; private t = 0; private wait = 6; private side = 1; private stay = 0; private chirp = 2; private b: Body = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, ground: false }; private far = 0; private leaps = 0;
  constructor(private g: Game) {}
  get riding() { return this.st === 'ride'; }
  /** Close enough to take hold. */
  get near() { const b = this.g.player.b; return this.st === 'play' && this.s > 0.8 && Math.hypot(this.x - b.x, this.y - b.y - 1, this.z - b.z) < 3.5; }

  private danger(x: number, z: number) { return this.g.mobs.some((m) => (m.type === 's' && m.st === 'rush' || m.type === 'm' || m.type === 'w' || m.type === 'k' || m.type === 't') && hyp(m.x - x, m.z - z) < 70); }
  /** Bring one now (also used by the tests). */
  call(close = false) {
    const p = this.g.player, b = p.b, a = p.yaw + (Math.random() < 0.5 ? 1 : -1) * (close ? 0.5 : 0.9 + Math.random() * 0.8); let d = close ? 7 : 34; while (d > 6 && ground(b.x + fx(a) * d, b.z + fz(a) * d) > -3) d -= 3;
    this.x = b.x + fx(a) * d; this.z = b.z + fz(a) * d; this.y = Math.max(ground(this.x, this.z) + 1.2, waveHeight(this.x, this.z, this.g.env.t) - 2.5); this.yaw = yawTo(b.x - this.x, b.z - this.z); this.v = 8; this.s = 0; this.st = 'come'; this.t = 0; this.pitch = this.roll = this.vy = 0; this.air = false; this.side = Math.random() < 0.5 ? 1 : -1; this.stay = 70; sound.play('dolphin', this.x, this.y, this.z); this.g.hint('dolphin');
  }
  take() { const g = this.g, p = g.player; if (p.carry) { g.hud.toast('You need a free hand to hold the fin.'); return; } this.st = 'ride'; this.t = 0; this.far = 0; this.leaps = 0; this.b.vx = this.b.vz = 0; this.yr = this.nose = this.up = 0; this.was = NaN; p.pad = {}; this.cs = 0; this.cd = 3.4; this.cy = this.g.view.cam.position.y; this.camY = p.yaw; g.hud.station('fin', [['up', 'jump', 'Climb'], ['dive', 'down', 'Dive'], ['seek', 'chest', 'Seek'], ['view', 'eye', 'View'], ['leave', 'exit', 'Let go']]); p.playing = false; p.emote = ''; sound.play('dolphin', this.x, this.y, this.z); g.hint('tow'); save.stats.dolphins = (save.stats.dolphins ?? 0) + 1; store(); }
  /** Something on the sea floor the dolphin is taking you to. */ goal: Deep | null = null; /** where it set out: the straight way from here is known to be deep enough */ private from = { x: 0, z: 0 }; /** seconds spent pushing against something, seconds left of swimming round it, and on which side */ private bump = 0; private dodge = 0; private way = 1;
  /** Dolphins hear what lies in the sand. Ask, and it swims there by itself; steer, and it does as you say again. */
  seek() { const g = this.g; if (this.goal) { this.goal = null; return; } const q = g.salvage.closest(this.x, this.z, 420, (k) => hyp(k.x - this.x, k.z - this.z) > 8 && clearWay(this.x, this.z, k.x, k.z)); sound.play('dolphin', this.x, this.y, this.z); if (!q) { g.hud.toast('It clicks, listens, and shakes its head. Nothing near here.'); return; } this.goal = q; this.from = { x: this.x, z: this.z }; this.bump = this.dodge = 0; g.hud.toast('It has heard something. Hold on.'); }
  letGo() { if (!this.riding) return; this.goal = null; this.g.hud.station(''); this.g.player.pad = {}; const p = this.g.player, b = p.b, rx = -fz(this.yaw), rz = fx(this.yaw); b.x = this.x + rx * 0.5; b.z = this.z + rz * 0.5; b.y = this.y - 1; b.vx = fx(this.yaw) * this.v * 0.6; b.vz = fz(this.yaw) * this.v * 0.6; b.vy = this.air ? this.vy : 0; p.yaw = this.yaw; this.st = 'play'; this.t = 0; this.stay = 60; sound.play('dolphin', this.x, this.y, this.z); save.stats.fin = Math.round((save.stats.fin ?? 0) + this.far); store(); }

  update(dt: number) {
    const g = this.g, p = g.player, b = p.b; this.t += dt; this.wet += dt; this.chirp -= dt;
    if (this.st === 'off') {
      // only for swimmers in deep, peaceful water; a storm does not bother a dolphin
      if (p.swim && !p.space && p.dead <= 0 && ground(b.x, b.z) < -4.5 && !this.danger(b.x, b.z)) { this.wait -= dt * (g.friends.dolphins ? 6 : 1); if (this.wait < 0) this.call(); } return;
    }
    if (this.riding) { this.ride(Math.min(dt, 0.05)); return; }
    const d = Math.hypot(this.x - b.x, this.y - b.y - 1, this.z - b.z); if (this.st !== 'go' && (p.space || (!p.swim && this.t > 6) || p.dead > 0 || this.danger(this.x, this.z) || this.stay < 0 || d > 90)) { this.st = 'go'; this.t = 0; }
    this.stay -= dt; this.s = clamp(this.s + (this.st === 'go' ? (this.t > 3 ? -dt * 0.5 : 0) : dt * 0.8), 0, 1); if (this.st === 'go' && this.s <= 0) { this.st = 'off'; this.wait = 22 + Math.random() * 20; return; }
    if (this.chirp < 0 && d < 20) { this.chirp = 4 + Math.random() * 6; sound.play('dolphin', this.x, this.y, this.z, 0.7); }
    // where to: in from the haze, a round or two about the swimmer, then alongside with the fin within reach
    let tx: number, ty = b.y + 1.05, tz: number, v = 6.5, /** 1 = drifts freely, 0 = goes where its nose points */ slip = 0, sx = 0, sz = 0; const px = -fz(p.yaw), pz = fx(p.yaw);
    if (this.st === 'go') { tx = this.x + fx(this.yaw + this.side * 0.1) * 20; tz = this.z + fz(this.yaw + this.side * 0.1) * 20; ty = this.y - 1; v = 8; }
    else if (this.st === 'come') { tx = b.x + px * this.side * 3; tz = b.z + pz * this.side * 3; v = clamp(d * 0.45, 4, 11); if (d < 6.5) { this.st = 'play'; this.t = 0; } }
    else {
      const c = this.t % 24, sp = hyp(b.vx, b.vz); if (c < 5 && sp < 1.5) { const a = yawTo(this.x - b.x, this.z - b.z) + this.side * 0.9; tx = b.x + fx(a) * 3.4; tz = b.z + fz(a) * 3.4; ty += Math.sin(this.t * 1.1) * 0.8; v = 3.6; }
      else { // alongside, a little ahead: near enough, it drifts into place like a boat to a pier
        tx = b.x + px * this.side * 1.1 + fx(p.yaw) * (1.15 + sp * 0.12); tz = b.z + pz * this.side * 1.1 + fz(p.yaw) * (1.15 + sp * 0.12); const ex = tx - this.x, ez = tz - this.z, e = hyp(ex, ez); v = clamp(e * 1.3, 0, 6) + sp; if (e < 4) slip = smooth(4, 2, e);
        if (slip > 0) { const k = Math.min(1.35, 2.6 / Math.max(e, 0.01)); sx = b.vx + ex * k; sz = b.vz + ez * k; }
      }
    }
    const face = wrapPi(yawTo(tx - this.x, tz - this.z) - this.yaw), turn = clamp((slip > 0 ? wrapPi(p.yaw - this.yaw) * slip + face * (1 - slip) : face) * 2, -1.9, 1.9); this.yr = damp(this.yr, turn, 3.5, dt); this.v = damp(this.v, v, slip > 0 ? 4 : 1.8, dt);
    const t0 = g.env.t, wh = waveHeight(this.x, this.z, t0), lo = Math.max(ground(this.x, this.z), ground(this.x + fx(this.yaw) * 3, this.z + fz(this.yaw) * 3)) + 0.7; ty = clamp(ty, lo, Math.max(lo, wh - 0.16 + 0.07 * Math.sin(this.t * 1.9))); this.vy = damp(this.vy, clamp((ty - this.y) * 1.6, -3, 3), 3, dt);
    this.yaw = wrapPi(this.yaw + this.yr * dt); this.slx = damp(this.slx, sx - fx(this.yaw) * this.v, 5, dt); this.slz = damp(this.slz, sz - fz(this.yaw) * this.v, 5, dt); this.x += (fx(this.yaw) * this.v + this.slx * slip) * dt; this.z += (fz(this.yaw) * this.v + this.slz * slip) * dt; this.y = Math.max(lo - 0.3, this.y + this.vy * dt + this.lift(this.x, this.z, t0)); this.pitch = damp(this.pitch, Math.atan2(this.vy, Math.max(1.5, this.v)), 4, dt); this.swimming(dt);
  }
  /** Water carries everything in it up and down with the waves, less so the deeper it is. Returns the change since last time. */
  private lift(x: number, z: number, t: number) { const wh = waveHeight(x, z, t), d = Number.isNaN(this.was) || Math.abs(wh - this.was) > 3 ? 0 : wh - this.was; this.was = wh; return d * Math.exp(-Math.max(0, wh - this.y - 0.5) / 14); }
  private was = NaN; /** the pull of the rider's hand, without the slope of the waves */ private nose = 0; private up = 0;
  private swimming(dt: number) { this.roll = damp(this.roll, clamp(this.yr * 0.42, -0.85, 0.85), 4, dt); this.bend = damp(this.bend, clamp(-this.yr * 0.3, -0.5, 0.5), 5, dt); this.ph += dt * (3.2 + this.v * 0.62); this.beat = damp(this.beat, this.air ? 0.02 : 0.045 + Math.min(0.045, this.v * 0.0032), 4, dt); }

  private camY = 0; private mist = 0; private slx = 0; private slz = 0;
  /** The view from behind: it swings wide in turns, and never sits in the water line, where one sees neither world. Returns where it looks. */
  camera(c: THREE.PerspectiveCamera, dt: number, shake: () => number) {
    const g = this.g, p = g.player, t = g.env.t, w = sat(innerWidth / innerHeight), R = 3.5 + this.v * 0.05 + (1 - w) * 1.3; this.cd = damp(this.cd, R, 2.5, dt); this.camY = wrapPi(this.yaw + wrapPi(p.yaw - this.yaw) * 0.72); const y = this.camY, pt = clamp(p.pitch * 0.72 - 0.14, -1.15, 0.85), h = Math.cos(pt) * this.cd;
    let d = 1; for (let k = 1; k <= 4; k++) { const q = k / 4; if (this.y + 0.9 - Math.sin(pt) * this.cd * q < ground(this.x - fx(y) * h * q, this.z - fz(y) * h * q) + 0.35) { d = Math.max(0.35, q - 0.25); break; } }
    const sd = 0.95 * w, x = this.x - fx(y) * h * d - fz(y) * sd, z = this.z - fz(y) * h * d + fx(y) * sd, wh = waveHeight(x, z, t), want = this.y + 0.85 - Math.sin(pt) * this.cd * d, deep = waveHeight(this.x, this.z, t) - this.y; if (this.cs === 0) this.cs = deep < 2 ? 1 : -1; if (this.cs > 0 && deep > 2.1 && !this.air) this.cs = -1; if (this.cs < 0 && (deep < 1.25 || this.air)) this.cs = 1;
    const to = this.cs > 0 ? Math.max(want, wh + 0.75) : Math.min(want, wh - 0.6); this.cy = damp(this.cy, to, 7, dt); this.cy = Math.max(this.cy, ground(x, z) + 0.3); if (Math.abs(this.cy - wh) < 0.3 && Math.abs(to - this.cy) < 0.6) this.cy = wh + 0.3 * this.cs;
    c.position.set(x, this.cy, z); const ah = 2.2, tx = this.x + fx(this.yaw) * ah - x, ty = this.y + 0.35 + Math.sin(this.pitch) * ah * 0.6 - this.cy, tz = this.z + fz(this.yaw) * ah - z; c.rotation.set(Math.atan2(ty, hyp(tx, tz)) + 0.1 + shake(), yawTo(tx, tz) + shake(), this.roll * 0.16 + shake(), 'YXZ'); return yawTo(tx, tz);
  }

  private ride(dt: number) {
    const g = this.g, p = g.player, I = g.input, P = g.view.parts, t = g.env.t, b = this.b; this.s = Math.min(1, this.s + dt);
    // the stick turns your view, and the dolphin swims where you look
    const wh0 = waveHeight(this.x, this.z, t); p.yaw = wrapPi(p.yaw - I.mx * (1.55 - 0.35 * sat(this.v / V1)) * dt); const off = clamp(wrapPi(p.yaw - this.yaw), -1.25, 1.25); p.yaw = wrapPi(this.yaw + off); this.yr = damp(this.yr, clamp(off * 3.1, -2.1, 2.1), this.air ? 1 : 6, dt);
    let want = p.pitch + 0.12; want = Math.abs(want) < 0.17 ? 0 : want - Math.sign(want) * 0.17; want = clamp(want * 1.35, -1.15, 0.95); if (I.held.jump || p.pad.up) want = 0.85; if (I.held.down || p.pad.dive) want = -0.85;
    /** seeking, and facing the wrong way: turn on the spot first */ let turn = 0; const G = this.goal; if (G) { const d = hyp(G.x - this.x, G.z - this.z); if (Math.abs(I.mx) > 0.35) this.goal = null; else if (d < 5) { this.goal = null; p.yaw = yawTo(G.x - this.x, G.z - this.z); sound.play('dolphin', this.x, this.y, this.z, 1.3); g.hud.toast('It noses at the sand. Here.', 'gold'); this.letGo(); return; } else { /* along the line that was checked, not straight from wherever a wide turn has carried it, which may be a beach */ const lx = G.x - this.from.x, lz = G.z - this.from.z, n = hyp(lx, lz) || 1, k = clamp(((this.x - this.from.x) * lx + (this.z - this.from.z) * lz) / (n * n) + 9 / n, 0, 1), a = yawTo(this.from.x + lx * k - this.x, this.from.z + lz * k - this.z) + (this.dodge > 0 ? this.way * 1.5 : 0); turn = smooth(0.5, 1.5, Math.abs(wrapPi(a - this.yaw))); p.yaw = dampAngle(p.yaw, a, 2.2 + 4 * turn, dt); const y = d > 32 ? wh0 - 3.2 : G.y + 1.9; want = clamp((y - this.y) / Math.max(6, d > 32 ? 9 : d * 0.8), -0.9, 0.5); p.pitch = damp(p.pitch, want * 0.6 - 0.1, 2, dt); } }
    const deep = wh0 - this.y, flat = want === 0; this.v = damp(this.v, this.v < 1 && this.t < 0.6 ? 2 : I.my < -0.2 ? V0 + (V1 - V0) * sat(-I.my * 1.2) : I.my > 0.25 ? V2 : turn > 0 ? V0 + (2.5 - V0) * turn : V0, this.air ? 0 : turn > 0 ? 3 : 0.9, dt);
    const ax = this.x + fx(this.yaw) * 4, az = this.z + fz(this.yaw) * 4, floor = Math.max(ground(this.x, this.z), ground(ax, az));
    if (this.air) { // a leap: nothing but gravity
      this.vy -= 11.5 * dt; const vh = this.v * Math.cos(clamp(this.pitch, -1.2, 1.2)); b.x = this.x + fx(this.yaw) * vh * dt; b.z = this.z + fz(this.yaw) * vh * dt; this.y += this.vy * dt; this.pitch = damp(this.pitch, Math.atan2(this.vy, Math.max(3, vh)), 7, dt); const wh = waveHeight(b.x, b.z, t);
      if (this.y < wh - 0.15 && this.vy < 0) { this.air = false; this.was = NaN; this.nose = Math.max(-0.5, this.pitch * 0.6); this.up = 0; this.wet = 0; P.splash(b.x + fx(this.yaw), wh, b.z + fz(this.yaw), 1.3 + Math.min(1.2, -this.vy * 0.12)); sound.play('splash', b.x, wh, b.z, 0.9); g.view.shake = Math.max(g.view.shake, 0.22); this.v *= 0.94; }
    } else {
      // near the surface it follows the swell with a gentle up and down, otherwise it goes where you look
      let pt = want; if (flat && deep < 1.7) { pt = clamp((deep - 0.2 + 0.2 * Math.sin(this.ph * 0.33)) * 0.4, -0.5, 0.55); }
      const room = this.y - floor; if (room < 2.4) pt = Math.max(pt, clamp((2.4 - room) * 0.45, 0, 0.7)); this.nose = damp(this.nose, pt, flat ? 5 : 3.2, dt); this.vy = Math.sin(this.nose) * this.v; const vh = Math.cos(this.nose) * this.v;
      // shallow water: turn towards the deeper side, and never beach
      const dep = -floor; if (dep < 2.6) { const l = ground(this.x + fx(this.yaw + 0.8) * 5, this.z + fz(this.yaw + 0.8) * 5), r = ground(this.x + fx(this.yaw - 0.8) * 5, this.z + fz(this.yaw - 0.8) * 5), k = G ? 0 /* it knows the way, and must not be talked out of it */ : smooth(2.6, 1.2, dep) * (l < r ? 1 : -1) * 2.4; this.yaw += k * dt; p.yaw = wrapPi(p.yaw + k * dt); this.v = damp(this.v, 3.5, 2.5 * smooth(2.6, 1.2, dep), dt); }
      b.x = this.x; b.z = this.z; b.y = this.y - 0.4; b.vx = fx(this.yaw) * vh; b.vz = fz(this.yaw) * vh; b.vy = 0; stepBody(b, dt, null, 0.55, 0.8, 0); if (ground(b.x, b.z) > -1.1) { b.x = this.x; b.z = this.z; this.v *= 0.9; }
      const wh = waveHeight(b.x, b.z, t), rise = this.lift(b.x, b.z, t), ru = rise / dt, crest = this.up > 3 && this.up - ru > 15 * dt && this.v > 8 && deep < 1; this.y = Math.max(ground(b.x, b.z) + 0.55, this.y + this.vy * dt + rise); const vu = this.vy + (crest ? this.up : ru); this.up = damp(this.up, ru, 14, dt); this.pitch = damp(this.pitch, clamp(this.nose + Math.atan2(this.up, Math.max(4, vh)), -1.2, 1.2), 8, dt);
      if (this.y > wh - 0.02 || crest) { if ((this.nose > 0.26 && this.v > 6.5) || crest) { this.air = true; this.vy = crest ? Math.min(11, vu) : Math.sin(this.nose) * this.v * 1.06 + Math.max(0, ru); this.leaps++; P.splash(b.x, wh, b.z, 1.1); sound.play('leap', b.x, wh, b.z); if (this.leaps % 3 === 1) sound.play('dolphin', b.x, wh, b.z); } else { this.y = wh - 0.02; this.nose = Math.min(this.nose, 0.1); } }
      // spray at the surface, a silver thread of bubbles below
      if (deep < 1.1 && this.v > 5) { this.mist -= dt * this.v; if (this.mist < 0) { this.mist = 4 + Math.random() * 3; for (const a of [-1, 1]) for (let k = 0; k < 7; k++) { const q = Math.random(), w = 0.9 + q * 1.9; P.add(this.x + fx(this.yaw) * (0.9 - q * 0.5) - fz(this.yaw) * a * 0.25, wh + 0.03, this.z + fz(this.yaw) * (0.9 - q * 0.5) + fx(this.yaw) * a * 0.25, -fz(this.yaw) * a * w + fx(this.yaw) * this.v * 0.5, 1.2 + Math.random() * 1.9, fx(this.yaw) * a * w + fz(this.yaw) * this.v * 0.5, 0.03 + Math.random() * Math.random() * 0.1, 0.5 + Math.random() * 0.35, 0.92, 0.98, 1, 0.85, 0.03, 9); } } if (Math.random() < dt * this.v * 1.6) { const a = Math.random() < 0.5 ? 1 : -1, rx = -fz(this.yaw) * a, rz = fx(this.yaw) * a; P.add(this.x + fx(this.yaw) * 0.9 + rx * 0.25, wh, this.z + fz(this.yaw) * 0.9 + rz * 0.25, rx * 1.8 + fx(this.yaw) * this.v * 0.4, 1.6 + Math.random() * 1.6, rz * 1.8 + fz(this.yaw) * this.v * 0.4, 0.05 + Math.random() * 0.06, 0.6, 0.92, 0.98, 1, 0.85, 0.05, 9); } }
      else if (Math.random() < dt * this.v * 1.3) P.add(this.x - fx(this.yaw) * 0.6 + (Math.random() - 0.5) * 0.5, this.y + (Math.random() - 0.3) * 0.5, this.z - fz(this.yaw) * 0.6 + (Math.random() - 0.5) * 0.5, 0, 0.5, 0, 0.02 + Math.random() * 0.045, 1.8, 0.8, 0.97, 1, 0.6, 0.01, -0.3);
    }
    // ships are not to be swum through: under them or around them
    for (const s of g.ships) { if (s.sink > 0.5 || hyp(s.x - b.x, s.z - b.z) > 22) continue; const sp = spec(s); toLocal(s, b.x, this.y, b.z, L); const lim = halfW(sp, clamp(L.z, -sp.L / 2, sp.L / 2)) + 0.9; if (Math.abs(L.z) < sp.L / 2 + 0.6 && Math.abs(L.x) < lim && L.y > -sp.draft - 0.7 && L.y < sp.deckY + 0.3) { const out = (lim - Math.abs(L.x)) * Math.sign(L.x || 1) * Math.min(1, dt * 8), c = Math.cos(s.yaw), n = Math.sin(s.yaw); b.x += c * out; b.z += -n * out; this.v = damp(this.v, Math.max(3, this.v * 0.8), 2, dt); } }
    const went = hyp(b.x - this.x, b.z - this.z); this.far += went; if (this.goal) { this.dodge -= dt; this.bump = Math.max(0, this.bump + (went < this.v * dt * 0.35 ? dt : -dt * 2)); if (this.bump > 0.35 && this.dodge < 0) { this.bump = 0; this.dodge = 1.1; this.way = -this.way; } } this.x = b.x; this.z = b.z; this.yaw = wrapPi(this.yaw + this.yr * dt); this.swimming(dt); if (this.chirp < 0) { this.chirp = 7 + Math.random() * 9; sound.play('dolphin', this.x, this.y, this.z, 0.6); }
    const q = p.b; q.x = this.x; q.y = this.y - SEAT; q.z = this.z; q.vx = fx(this.yaw) * this.v; q.vz = fz(this.yaw) * this.v; q.vy = this.vy; q.ground = false; p.swim = true; p.speed = this.v; p.anim = 'tow';
    if (I.take('alt')) this.seek(); if (I.take('use') || p.dead > 0 || p.space) { this.letGo(); if (p.dead > 0) this.st = 'go'; }
  }
}
