/**
 * Everything you see of fishing: the bending rod, the line, the float, rings, circling shadows and the fish itself,
 * for you and for everyone in the crew. It reads one small LineState per player and works the rest out.
 */
import * as THREE from 'three';
import type { Ctx, Scenery } from './ctx';
import type { View } from './view';
import type { PlayerS } from '../sim/types';
import { LIGHT_GLSL, M, rawMat } from './materials';
import { catchFrame, catchSize, dressRod, flap, floatGeo, RodPose, shownLength, TIP, wetFish } from './rods';
import { speciesGeo } from './fishes';
import { Mark, Rings } from './rings';
import { FishShadows } from './shadows';
import { waveHeight } from '../world/waves';
import { SPECIES } from '../world/fish';
import { clearWay, RODS } from '../world/angling';
import { BACK_T, flyTime, LAND_T, LINE, LineState, noLine, readLine } from '../player/fishing';
import { clamp, damp, fx, fz, hyp, lerp, sat, smooth, TAU, wrapPi, yawTo } from '../core/math';
import { sound } from '../core/audio';

const V = new THREE.Vector3(), W = new THREE.Vector3(), H = new THREE.Vector3(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), E = new THREE.Euler(), UP = new THREE.Vector3(0, 1, 0);
const LEAP_T = 1.05;

// ───────────── the line ─────────────
/** A thread between two points that never gets thinner than a pixel or so. It hangs by `uSag` metres in the middle. */
const threadGeo = (() => { let g: THREE.BufferGeometry | null = null; return () => { if (g) return g; g = new THREE.BufferGeometry(); const N = 30, p: number[] = [], ix: number[] = []; for (let i = 0; i <= N; i++) { p.push(i / N, -1, 0, i / N, 1, 0); if (i < N) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); } } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); return g; }; })();
const threadMat = () => rawMat({
  uniforms: { uA: { value: new THREE.Vector3() }, uB: { value: new THREE.Vector3() }, uSag: { value: 0 }, uLow: { value: -99 }, uPx: { value: new THREE.Vector3(1, 1, 2) }, uAl: { value: 1 }, uDash: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
  vertexShader: LIGHT_GLSL + `uniform vec3 uA,uB,uPx; uniform float uSag,uLow; varying float vT; varying vec2 vF;
    vec3 at(float t){ vec3 p=mix(uA,uB,t); p.y-=uSag*4.*t*(1.-t); p.y=max(p.y,min(uLow,min(uA.y,uB.y+.02))); return p; }
    void main(){ float t=position.x; mat4 PV=projectionMatrix*viewMatrix; vec3 w=at(t); vec4 c=PV*vec4(w,1.), d=PV*vec4(at(t+.02),1.); vec2 s=(d.xy/max(d.w,.05)-c.xy/max(c.w,.05))*vec2(uPx.x/uPx.y,1.); float l=length(s); s=l>1e-6?s/l:vec2(1.,0.); c.xy+=vec2(-s.y*uPx.y/uPx.x,s.x)*position.y*(uPx.z/uPx.y)*c.w; vT=t; vF=vec2(fogAt(w).a,length(w-uCam)); gl_Position=c; }`,
  fragmentShader: LIGHT_GLSL + `uniform float uAl,uDash; varying float vT; varying vec2 vF; void main(){ float a=uAl; vec3 c=min(uAmbSky*.75+uSunCol*.6+.06,vec3(1.1)); if(uDash>.5){ float k=abs(fract(vT*uDash-uFogP.w*1.6)-.5)*2.; a*=smoothstep(.42,.56,k)*smoothstep(0.,.12,vT); c=vec3(1.,.86,.55);
    #ifdef HI
    c*=c;
    #endif
    } gl_FragColor=vec4(outc(c),a*(1.-vF.x)); }`,
});
class Thread {
  m = new THREE.Mesh(threadGeo(), threadMat()); private u = (this.m.material as THREE.ShaderMaterial).uniforms;
  constructor(order: number) { this.m.frustumCulled = false; this.m.visible = false; this.m.renderOrder = order; }
  set(a: THREE.Vector3, b: THREE.Vector3, sag: number, low: number, al: number, px: number, w: number, h: number, dash = 0) { const u = this.u; u.uA.value.copy(a); u.uB.value.copy(b); u.uSag.value = sag; u.uLow.value = low; u.uAl.value = al; u.uDash.value = dash; u.uPx.value.set(w, h, px); this.m.visible = al > 0.01; }
  dispose() { this.m.removeFromParent(); (this.m.material as THREE.Material).dispose(); }
}

// ───────────── one angler ─────────────
class Rig {
  L = noLine(); private st = -1; private t = 0; /** the float, and how fast it swings when it hangs */ P = new THREE.Vector3(); private v = new THREE.Vector3(); private A = new THREE.Vector3(); private tip = new THREE.Vector3(); private last = new THREE.Vector3(); private lastV = new THREE.Vector3();
  private pose: RodPose = { pull: new THREE.Vector3(), turn: 0 }; private pv = new THREE.Vector3(); private float: THREE.Mesh; private fish: THREE.Mesh; private line = new Thread(9); arc = new Thread(9); private alpha = 0; private size = 1; private leaps = 0; private leapT = 9; private orbit = Math.random() * TAU; private dipped = false; private ripple = 0; private stow = 9; private head = 0; private fled = 9; private beat = 0; private sx = 0; private sz = 0; private sub = 0; private S = { s: -1, g: 0 }; private hand = new THREE.Vector3(); private px = 0; private pz = 0;
  constructor(private T: Tackle) { this.float = new THREE.Mesh(floatGeo(), M.base); this.fish = new THREE.Mesh(speciesGeo(0), wetFish()); for (const m of [this.float, this.fish]) { m.visible = false; m.frustumCulled = false; T.group.add(m); } this.fish.castShadow = true; T.group.add(this.line.m, this.arc.m); }
  dispose() { this.line.dispose(); this.arc.dispose(); this.float.removeFromParent(); this.fish.removeFromParent(); }

  /** `root` holds the rod; `at` is the angler's world position; `fp` true when looking through their eyes. */
  update(c: Ctx, root: THREE.Object3D, at: THREE.Vector3, yaw: number, fp: boolean, own: boolean) {
    const { dt, t } = c, L = this.L, T = this.T, view = T.view, R = T.rings; this.t += dt; this.leapT += dt; this.stow += dt; this.fled += dt;
    const rod = dressRod(root, L.rod, this.pose); if (L.s >= 0) { this.S.s = L.s; this.S.g = L.g; }
    if (this.st < 0) { this.st = L.st; this.leaps = L.leaps; } const was = this.st; if (L.st !== was) { this.st = L.st; this.t = 0; this.A.copy(this.P); this.enter(was, c); }
    if (L.leaps !== this.leaps) { this.leaps = L.leaps; if (L.st === LINE.reel) { this.leapT = 0; this.px = this.P.x; this.pz = this.P.z; this.wet(c, 0.9); } }
    const st = this.st, near = hyp(at.x - c.cam.x, at.z - c.cam.z) < 90;
    // where the fish is shown: in front of your own eyes, or in the angler's hands
    if (fp) { const q = catchFrame(view.cam); this.hand.set(q.x, q.y, -q.d).applyMatrix4(view.cam.matrixWorld); } else this.hand.set(at.x + fx(yaw) * 0.42, at.y + 1.2, at.z + fz(yaw) * 0.42);

    // rod tip: bend toward the float with a springy feel
    const shown = !!rod && near; if (rod) {
      rod.updateWorldMatrix(true, false); Q.setFromRotationMatrix(rod.matrixWorld).invert(); this.tip.set(0, 0, -TIP).applyMatrix4(rod.matrixWorld); V.copy(this.P).sub(this.tip); const d = V.length(); V.normalize().applyQuaternion(Q); V.z = 0; const side = V.length(); if (side > 0.001) V.multiplyScalar(1 / side); else V.set(0, -1, 0);
      const k = st === LINE.reel ? 0.46 + 0.8 * L.k : st === LINE.bite ? 0.34 + 0.1 * Math.sin(this.t * 21) : st === LINE.land ? 0.55 * (1 - this.t / LAND_T) : st === LINE.wait ? 0.05 + 0.3 * L.dip : 0.045, want = V.multiplyScalar(k * Math.min(1, side * 1.8 + 0.2) * (d > 0.1 ? 1 : 0));
      // a quick flick of the hand leaves the tip behind for a moment
      W.copy(this.tip).sub(this.last); this.last.copy(this.tip); if (W.lengthSq() > 4) W.set(0, 0, 0); W.multiplyScalar(1 / Math.max(dt, 0.004)); H.copy(W).sub(this.lastV); this.lastV.copy(W); H.applyQuaternion(Q); H.z = 0; if (st === LINE.fly || st === LINE.none || st === LINE.aim) want.addScaledVector(H.clampLength(0, 60), -0.0035);
      for (let h = dt; h > 1e-4; h -= 0.012) { const q = Math.min(h, 0.012); this.pv.addScaledVector(V.copy(want).sub(this.pose.pull), 190 * q).multiplyScalar(Math.exp(-9 * q)); this.pose.pull.addScaledVector(this.pv, q); } this.pose.pull.clampLength(0, 1.15); this.pose.pull.z = this.pose.pull.lengthSq() * 0.3;
      if (st === LINE.reel && L.k > 0.18) this.pose.turn -= dt * (11 - 5 * L.k); else if (st === LINE.back) this.pose.turn -= dt * 16; else if (st === LINE.fly) this.pose.turn += dt * 24 * (1 - this.t / 1);
      this.tip.copy(this.pose.pull).add(V.set(0, 0, -TIP)).applyMatrix4(rod.matrixWorld);
    } else { this.tip.set(at.x + fx(yaw) * 1.4, at.y + 2.2, at.z + fz(yaw) * 1.4); this.last.copy(this.tip); }

    // the float
    const P = this.P, wy = waveHeight(L.x, L.z, t); let sag = 0.04, low = -99, lineOn = shown || this.st >= LINE.fly && near; const F = this.float; E.set(0, 0, 0);
    if (st === LINE.none || st === LINE.aim || (st === LINE.show && !fp)) { this.dangle(dt, c); if (st === LINE.show) lineOn = false; }
    else if (st === LINE.fly) { const d = flyTime(hyp(L.x - at.x, L.z - at.z)), k = Math.min(1, this.t / d); P.set(lerp(this.A.x, L.x, k), lerp(this.A.y, wy, k * k) + Math.sin(k * Math.PI) * (1.1 + d * 1.9), lerp(this.A.z, L.z, k)); sag = -0.5 * Math.sin(k * Math.PI); E.set(k * 9, 0, 1); }
    else if (st === LINE.wait || st === LINE.bite || st === LINE.reel) {
      const s = this.size, pull = st === LINE.reel ? 0.5 + L.k : 0.12; P.x = damp(P.x, L.x, own ? 30 : 9, dt); P.z = damp(P.z, L.z, own ? 30 : 9, dt); this.sub = damp(this.sub, L.dip * 0.5 * s + (st === LINE.bite ? 0.12 : 0), st === LINE.bite ? 16 : 11, dt); const h = waveHeight(P.x, P.z, t), e = 0.5, sx = (waveHeight(P.x + e, P.z, t) - waveHeight(P.x - e, P.z, t)) / (2 * e), sz = (waveHeight(P.x, P.z + e, t) - waveHeight(P.x, P.z - e, t)) / (2 * e); P.y = h + 0.02 * s + Math.sin(t * 2.3) * 0.012 - this.sub;
      V.set(-sx, 1, -sz).normalize(); W.copy(this.tip).sub(P); W.y = 0; W.normalize(); V.addScaledVector(W, pull).normalize(); Q.setFromUnitVectors(UP, V); F.quaternion.slerp(Q, 1 - Math.exp(-10 * dt));
      const len = P.distanceTo(this.tip); sag = st === LINE.reel ? len * 0.05 * Math.max(0, 0.5 - L.k) : len * (st === LINE.bite ? 0.02 : 0.05); low = h + 0.03;
    } else if (st === LINE.back) { const k = smooth(0, 1, this.t / BACK_T); V.copy(this.tip); V.y -= 0.55; P.lerpVectors(this.A, V, k); P.y += Math.sin(k * Math.PI) * 0.9; sag = 0.3 * (1 - k); this.v.set(0, 0, 0); }
    else if (st === LINE.land) { const k = Math.min(1, this.t / LAND_T); this.arcTo(k); P.y += 0.22; sag = 0.3 * k; }
    else if (st === LINE.free) { this.dangle(dt, c); lineOn = false; this.alpha = 0; /* the rod is put down for a moment */ } else P.copy(this.hand);
    const far = P.distanceTo(c.cam); this.size = damp(this.size, st >= LINE.wait && st <= LINE.reel ? clamp(far / 3.8, 1, 3.4) : 0.55, 5, dt); this.alpha = damp(this.alpha, lineOn ? 1 : 0, 12, dt); if (!shown && st < LINE.fly) this.alpha = 0;
    F.visible = near && this.alpha > 0.05 && !(st === LINE.show && fp) && st !== LINE.land; F.position.copy(P); F.scale.setScalar(this.size); if (st === LINE.fly) F.rotation.set(E.x, yaw, E.z); else if (st < LINE.wait || st > LINE.reel) { Q.setFromUnitVectors(UP, V.copy(this.tip).sub(P).normalize()); F.quaternion.slerp(Q, 1 - Math.exp(-14 * dt)); if (st < LINE.wait) F.position.y -= 0.2 * this.size; }
    const pin = W.set(0, 0.28 * this.size, 0).applyQuaternion(F.quaternion).add(F.position); if (st === LINE.land || (st === LINE.show && fp)) pin.copy(this.hand); this.line.set(this.tip, pin, sag, low, this.alpha * (st === LINE.show ? 0 : st === LINE.land ? 1 - this.t / LAND_T : 0.85), view.pipe.on ? 1.25 * Math.max(1, view.gov.px()) : 0.9, view.w * view.gov.px(), view.h * view.gov.px());

    // the promise of where it will land
    if (own) { const aim = st === LINE.aim, ok = L.dip < 0.5; T.mark.update(dt, t, aim || (st === LINE.fly && this.t < 0.25), L.x, L.z, ok, aim ? L.k : 0); V.set(L.x, wy + 0.05, L.z); const d = V.distanceTo(this.tip); this.arc.set(this.tip, V, -(0.7 + d * 0.1), -99, aim && ok ? 0.85 * sat(this.t * 6) : 0, 2.1 * Math.max(0.7, view.gov.px()), view.w * view.gov.px(), view.h * view.gov.px(), Math.round(d * 1.1)); }

    // rings where the float rides, trembles and runs
    if (near && st >= LINE.wait && st <= LINE.reel) { this.ripple -= dt * (st === LINE.reel ? 5.5 : st === LINE.bite ? 5 : 0.55); if (this.ripple < 0) { this.ripple = 1; R.add(P.x, P.z, st === LINE.wait ? 0.55 : 0.9 + L.k * 0.5, st === LINE.wait ? 0.3 : 0.6); } const d = L.dip > 0.18; if (d && !this.dipped && st === LINE.wait) { R.add(P.x, P.z, 0.8, 0.75); } this.dipped = d; if (st === LINE.reel && Math.random() < dt * (2 + 9 * L.k)) { const a = Math.random() * TAU; view.parts.add(P.x + Math.cos(a) * 0.2, P.y + 0.15, P.z + Math.sin(a) * 0.2, Math.cos(a) * 0.9, 1.3 + Math.random() * 1.4, Math.sin(a) * 0.9, 0.05 + Math.random() * 0.06, 0.55, 0.92, 0.98, 1, 0.7, 0.05, 7); } }
    this.swimmers(c, near); this.leaper(c, fp, yaw);
  }
  private enter(was: number, c: Ctx) {
    const st = this.st, R = this.T.rings, L = this.L; if (st === LINE.wait && was === LINE.fly) { R.add(L.x, L.z, 1.1, 0.8); R.add(L.x, L.z, 0.5, 0.7); this.T.spray(L.x, waveHeight(L.x, L.z, c.t), L.z, 0.3); sound.play('splash', L.x, 0, L.z, 0.45); this.orbit = Math.random() * TAU; this.sub = 0.25; }
    if (st === LINE.bite) { this.wet(c, 0.45); R.add(L.x, L.z, 1.6, 0.9); R.add(L.x, L.z, 0.9, 0.8); } if (was === LINE.bite && st !== LINE.reel) this.fled = 0; if (was === LINE.reel && st !== LINE.land) this.fled = 0; if (st === LINE.land) { this.wet(c, 1.2); this.over = clearWay(this.hand.x, this.hand.y, this.hand.z, L.x, L.z) ? 0 : 1.1; } if (was === LINE.show && st !== LINE.free) this.stow = 0; if (st === LINE.free) this.A.copy(this.hand); if (st === LINE.reel) { this.sx = L.x; this.sz = L.z; }
  }
  private wet(c: Ctx, k: number) { const L = this.L; this.T.spray(L.x, waveHeight(L.x, L.z, c.t), L.z, k); this.T.rings.add(L.x, L.z, 1.5 * k, 0.8); if (k > 0.8) sound.play('splash', L.x, 0, L.z, 0.8 * k); }
  /** The float swings from the tip like the small pendulum it is. */
  private dangle(dt: number, c: Ctx) { const P = this.P, len = 0.55; if (P.distanceToSquared(this.tip) > 9) { P.copy(this.tip); P.y -= len; this.v.set(0, 0, 0); } for (let h = dt; h > 1e-4; h -= 0.016) { const q = Math.min(h, 0.016); this.v.y -= 9 * q; this.v.x += Math.sin(c.t * 1.1) * c.env.windF * 0.12 * q; this.v.multiplyScalar(Math.exp(-1.6 * q)); P.addScaledVector(this.v, q); V.copy(P).sub(this.tip); const l = V.length() || 1; if (l > len) { W.copy(P); P.copy(this.tip).addScaledVector(V, len / l); this.v.add(W.copy(P).sub(W).multiplyScalar(0.9 / q)); this.v.clampLength(0, 7); } } }
  /** The way from the water to the hands. */
  private arcTo(k: number) { const u = k * k * (3 - 2 * k); this.P.lerpVectors(this.A, this.hand, u); this.P.y += Math.sin(Math.min(1, k * 1.15) * Math.PI) * (0.3 + this.A.distanceTo(this.hand) * 0.1 + this.over); }
  /** Extra height to clear a pier on the way. */
  private over = 0;

  /** Shadows: circling before the bite, pulling after it, fleeing if you missed. */
  private swimmers(c: Ctx, near: boolean) {
    const { dt, t } = c, st = this.st, L = this.L, sh = this.T.shadows, P = this.P; if (!near) return; const s = this.S.s < 0 ? 0 : this.S.s, len = clamp(shownLength(s, this.S.g || 1000) * 1.25, 0.55, 2.1);
    if (st === LINE.wait || st === LINE.bite) {
      const k = st === LINE.bite ? 1 : L.k, r = lerp(4.2, 0.25, smooth(0, 1, k)), w = lerp(0.5, 1.5, k); this.orbit += dt * w; this.beat += dt * lerp(5, 9, k); const a = this.orbit, x = P.x + Math.cos(a) * r, z = P.z + Math.sin(a) * r * 0.85, yaw = yawTo(-Math.sin(a) - Math.cos(a) * 0.25, Math.cos(a) * 0.85 - Math.sin(a) * 0.25); this.head += wrapPi(yaw - this.head) * (1 - Math.exp(-6 * dt)); if (L.s >= 0) sh.put(s, x, z, this.head, len, smooth(0.02, 0.3, k) * (st === LINE.bite ? Math.max(0, 1 - this.t * 3) : 0.9), this.beat, t);
      // two small onlookers that keep their distance
      for (let i = 0; i < 2; i++) { const b = -a * 0.6 + i * 2.6 + 1, q = 2.6 + i * 1.3 + Math.sin(t * 0.4 + i) * 0.5; sh.put(i ? 0 : 2, P.x + Math.cos(b) * q, P.z + Math.sin(b) * q, yawTo(Math.sin(b), -Math.cos(b)), 0.42 + i * 0.12, smooth(0.05, 0.25, k) * 0.45 * (st === LINE.bite ? Math.max(0, 1 - this.t * 2) : 1), this.beat * 1.3 + i * 2, t); } this.sx = x; this.sz = z;
    } else if (st === LINE.reel) { const dx = P.x - this.px, dz = P.z - this.pz; if (dx * dx + dz * dz > 0.0004) { this.head += wrapPi(yawTo(dx, dz) - this.head) * (1 - Math.exp(-5 * dt)); this.px = P.x; this.pz = P.z; } this.beat += dt * (9 + 12 * L.k); const q = len * 0.45 + 0.15; this.sx = P.x + fx(this.head) * q; this.sz = P.z + fz(this.head) * q; sh.put(s, this.sx, this.sz, this.head + Math.sin(this.beat) * 0.12, len, this.leapT < LEAP_T ? 0 : 0.95, this.beat, t); }
    else if (this.fled < 1.3) { this.beat += dt * 16; this.sx += fx(this.head) * dt * 4.5; this.sz += fz(this.head) * dt * 4.5; sh.put(s, this.sx, this.sz, this.head, len, 0.9 * (1 - this.fled / 1.3), this.beat, t); }
  }
  /** The real fish, whenever it is out of the water. */
  private leaper(c: Ctx, fp: boolean, yaw: number) {
    const f = this.fish, st = this.st, S = this.S, view = this.T.view; let on = false; if (S.s < 0) { f.visible = false; return; } const g = speciesGeo(S.s); if (f.geometry !== g) f.geometry = g; const len = shownLength(S.s, S.g); let k = len; const q = fp ? catchFrame(view.cam) : null, big = q ? catchSize(q, len) : Math.min(1.05, len);
    // resting pose in the hands: side on, nose to the left, turning a little so the light plays on it. Seen from outside it lies across both hands.
    const rest = (o: THREE.Quaternion) => { if (fp) o.copy(view.cam.quaternion).multiply(Q2.setFromEuler(E.set(0, Math.PI / 2 + Math.sin(c.t * 0.9) * 0.3, 0.1 + Math.sin(c.t * 1.3) * 0.05, 'YXZ'))); else o.setFromEuler(E.set(0, yaw + Math.PI / 2 + Math.sin(c.t * 0.9) * 0.1, 0.08 + Math.sin(c.t * 1.3) * 0.05, 'YXZ')); return o; };
    if (st === LINE.reel && this.leapT < LEAP_T) { on = true; const u = this.leapT / LEAP_T, h = 0.9 + len * 0.55, d = Math.sign(Math.sin(this.leaps * 5.3)) || 1, a = this.head + 0.2 * d; f.position.set(this.px + fx(a) * (u - 0.5) * 2.2, waveHeight(this.px, this.pz, c.t) - len * 0.35 + Math.sin(u * Math.PI) * h * 1.5, this.pz + fz(a) * (u - 0.5) * 2.2); f.rotation.set(Math.cos(u * Math.PI) * 1.15, a, Math.sin(u * 9) * 0.5 * d, 'YXZ'); flap.value = damp(flap.value, 1.1, 9, c.dt); if (u > 0.9 && u - c.dt / LEAP_T <= 0.9) this.wet(c, 0.9); }
    else if (st === LINE.land) { on = true; const u = Math.min(1, this.t / LAND_T); f.position.copy(this.P); f.position.y -= 0.22 * (1 - u); k = lerp(len, big, smooth(0.3, 1, u)); Q.setFromEuler(E.set(1.25, yaw + Math.PI, u * 5, 'YXZ')); f.quaternion.copy(Q).slerp(rest(new THREE.Quaternion()), smooth(0.35, 1, u)); flap.value = damp(flap.value, 1, 9, c.dt); if (Math.random() < c.dt * 40) view.parts.add(f.position.x, f.position.y, f.position.z, (Math.random() - 0.5) * 1.2, 0.4, (Math.random() - 0.5) * 1.2, 0.03 + Math.random() * 0.04, 0.6, 0.9, 0.97, 1, 0.8, 0, 7); }
    else if (st === LINE.show) { on = true; f.position.copy(this.hand); f.position.addScaledVector(V.set(0, 1, 0), Math.sin(c.t * 1.7) * 0.006); rest(f.quaternion); k = big; const wake = 0.5 + 0.5 * Math.sin(c.t * 0.9); flap.value = damp(flap.value, (wake > 0.86 ? 0.85 : 0.16) * (this.t < 0.8 ? 1.6 : 1), 7, c.dt); const r = SPECIES[S.s].rarity; if (fp && r > 1 && Math.random() < c.dt * (r * 3)) { V.set((Math.random() - 0.5) * big, (Math.random() - 0.5) * big * 0.5, 0.06).applyQuaternion(view.cam.quaternion).add(f.position); view.parts.add(V.x, V.y, V.z, 0, 0.06, 0, 0.004 + Math.random() * 0.005, 0.9, 1, 0.82, 0.45, -0.9, 0, -0.02); } }
    else if (st === LINE.free) { on = this.t < 0.62; const u = Math.min(1, this.t / 0.62), L = this.L; V.set(L.x, waveHeight(L.x, L.z, c.t) - 0.2, L.z); const d = hyp(V.x - this.A.x, V.z - this.A.z), m = Math.min(1, 3.4 / Math.max(0.1, d)); V.x = lerp(this.A.x, L.x, m); V.z = lerp(this.A.z, L.z, m); V.y = waveHeight(V.x, V.z, c.t) - 0.2; f.position.lerpVectors(this.A, V, u); f.position.y += Math.sin(u * Math.PI) * 0.55; k = lerp(fp ? big : len, len, u); rest(Q); Q2.setFromEuler(E.set(-1.1, yawTo(V.x - this.A.x, V.z - this.A.z), 0, 'YXZ')); f.quaternion.copy(Q).slerp(Q2, smooth(0, 0.8, u)); flap.value = damp(flap.value, 1, 9, c.dt); if (this.t >= 0.62 && this.t - c.dt < 0.62) { this.T.spray(V.x, V.y + 0.2, V.z, 0.8); this.T.rings.add(V.x, V.z, 1.4, 0.85); this.T.rings.add(V.x, V.z, 0.7, 0.7); this.fled = 0; this.sx = V.x; this.sz = V.z; this.head = yawTo(V.x - this.A.x, V.z - this.A.z); } }
    else if (this.stow < 0.34 && fp) { on = true; const u = smooth(0, 1, this.stow / 0.34); V.set(0.12, -0.5, -0.5).applyMatrix4(view.cam.matrixWorld); f.position.copy(this.hand).lerp(V, u); rest(f.quaternion); k = big * (1 - 0.7 * u); }
    f.visible = on; f.scale.setScalar(k); void LAND_T;
  }
}

/** All the lines in the water. */
export class Tackle implements Scenery {
  group = new THREE.Group(); rings = new Rings(); mark = new Mark(); shadows = new FishShadows(); private rigs = new Map<number, Rig>(); private crew: Map<number, PlayerS> = new Map(); private me = 0; private mine: LineState | null = null; private fp = false; private tmp = noLine(); private o = new THREE.Object3D(); /** something else that wants to draw shadows this frame, see spots.ts */ extra: ((s: FishShadows, c: Ctx) => void) | null = null;
  constructor(readonly view: View) { this.group.add(this.rings.mesh, this.mark.mesh, this.shadows.mesh); }
  setTier() { /* light enough for every level */ }
  /** Called once per frame by the game: who is there, and what my own line is doing. */
  feed(players: Map<number, PlayerS>, me: number, mine: LineState | null, fp: boolean) { this.crew = players; this.me = me; this.mine = mine; this.fp = fp; }
  private now = 0;
  /** A crown of drops. Small ones close by, so that nothing hangs in front of your eyes like smoke. */
  spray(x: number, y: number, z: number, k: number) {
    const P = this.view.parts, C = this.view.cam.position, q = clamp(hyp(x - C.x, z - C.z) / 9, 0.45, 1.5), n = Math.round(8 + 16 * k);
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU + Math.random() * 0.5, v = (0.5 + Math.random() * 0.9) * (0.5 + k * 0.6), r = 0.12 + 0.2 * k; P.add(x + Math.cos(a) * r, y + 0.02, z + Math.sin(a) * r, Math.cos(a) * v, (1.6 + Math.random() * 2.4) * Math.sqrt(0.35 + k), Math.sin(a) * v, (0.03 + Math.random() * 0.05) * q, 0.5 + 0.35 * k, 0.9, 0.98, 1, 0.9, 0.01, 9.5); }
    for (let i = 0; i < 3; i++) P.add(x + (Math.random() - 0.5) * 0.3 * k, y + 0.06, z + (Math.random() - 0.5) * 0.3 * k, 0, 0.5 * k, 0, 0.13 * k * q, 0.45, 0.9, 0.98, 1, 0.4, 0.55 * k * q, 1.5);
  }
  /** Somebody big is unhappy at the end of a line. */
  thrash(x: number, z: number, k: number) { this.spray(x, waveHeight(x, z, this.now), z, 0.6 + 0.5 * k); this.rings.add(x, z, 1 + k, 0.8); }
  update(c: Ctx) {
    this.now = c.t; this.group.visible = !c.under; this.shadows.begin();
    for (const [id, r] of this.rigs) if (!this.crew.has(id)) { r.dispose(); this.rigs.delete(id); }
    for (const p of this.crew.values()) {
      const own = p.id === this.me, S = own ? this.mine ?? readLine(0, this.tmp) : readLine(p.fi, this.tmp), rod = p.tool === 'rod' || S.st > 0; let r = this.rigs.get(p.id); if (!rod || p.dead || (own && !this.mine)) { if (r) { r.dispose(); this.rigs.delete(p.id); } if (own) this.mark.update(c.dt, c.t, false, 0, 0, true, 0); continue; } if (!r) this.rigs.set(p.id, (r = new Rig(this)));
      Object.assign(r.L, S); const ship = p.space ? c.ships.find((q) => q.id === p.space) : undefined, fp = own && this.fp, ch = this.view.chars.get(p.id), o = this.o; this.view.at(p, { ships: c.ships } as never, o.position); r.update(c, fp || !ch ? this.view.cam : ch.root, o.position, p.yaw + (ship?.yaw ?? 0), fp, own);
    }
    this.extra?.(this.shadows, c); this.shadows.end(); this.rings.update(c.dt, c.t);
  }
  /** Where a player's float is on the screen, 0..1 from the top left, or null if it is out of sight. */
  onScreen(id: number): [number, number] | null { const r = this.rigs.get(id); if (!r) return null; V.copy(r.P); V.y += 0.7; V.project(this.view.cam); return V.z < 1 && Math.abs(V.x) < 1.05 && Math.abs(V.y) < 1.1 ? [V.x * 0.5 + 0.5, 0.5 - V.y * 0.5] : null; }
}
void RODS;
