import * as THREE from 'three';
import { followers, follows, Look, tryOn } from './materials';
import { paintSurf } from './surf';

/** Steps per second. By the clock and not by the frame: a phone that is down to ten frames a second needs the plainer look soonest. */ const PACE = 60;
/** What a step of the work says: go on, one share of the work is done, or there is nothing to do before the next frame. */ const GO = 0, DONE = 1, WAIT = 2;
/** Milliseconds to wait for a card that never says it is done. */ const PATIENCE = 15000;
/** Milliseconds after which the world has moved on and has to be looked through again. */ const FRESH = 20000;
/** What the next picture needs. `more`: jobs that compile something outside the scene. */
export interface Need { look: Look; /** size of the surface textures, 0 if they stay */ tex: number; more: (() => void)[]; }
type Program = THREE.WebGLProgram & { isReady(): boolean };

/**
 * Gets a quality level ready while the present one goes on being drawn. A new level needs some eighty programs and a set of
 * surface textures; made all at once in the frame that needs them they stop the game for seconds. Here they are made a few
 * per frame, and the level is only changed once the last one is there (see Governor). Nothing that is on the screen changes
 * meanwhile, so the work can be dropped or started again at any moment.
 */
export class Ahead {
  private job: Generator<number, void> | null = null; /** steps in this frame */ private most = 1; private level = -1; private end = 0; private surf: THREE.Texture | null = null;
  // stand-ins for the things in the scene: a program depends on the material and on whether there are many of a thing
  private one = new THREE.Mesh(); private many = new THREE.InstancedMesh(new THREE.BufferGeometry(), new THREE.Material(), 1); private tints = new THREE.InstancedBufferAttribute(new Float32Array(3), 3); private none = new THREE.Scene(); private bare = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)).setAttribute('normal', new THREE.BufferAttribute(new Float32Array(9), 3));
  constructor(private r: THREE.WebGLRenderer, private scene: THREE.Scene, private cam: THREE.Camera) {}
  get idle() { return !this.job; }
  /** Some things are in the scene before their shape is made, like a shoal of fish. */
  private form(o: THREE.Mesh) { for (const _ in o.geometry.attributes) return o.geometry; return this.bare; }
  /** Ask again and again until it says yes. Asking for another level drops the work for the last one. */
  ready(level: number, need: () => Need) { if (level !== this.level) { this.drop(); this.level = level; this.job = this.work(need()); } return !this.job; }
  /** The surface textures of this size, if they have been made. */
  take(size: number) { const t = this.surf; if (!t || (t.image as { width: number }).width !== size) return null; this.surf = null; return t; }
  drop() { this.job?.return(); this.job = null; this.level = -1; this.surf?.renderTarget?.dispose(); this.surf = null; }
  /** This frame's share of the work. `dt`: how long a frame takes now, in seconds. */
  step(dt: number) {
    const t0 = performance.now(); if (!this.job) { if (this.level >= 0 && t0 > this.end) this.drop(); return; }
    let left = (this.most = Math.max(1, Math.min(6, Math.round(dt * PACE)))); for (let s; (s = this.job.next()); ) { if (s.done) { this.job = null; this.end = performance.now() + FRESH; return; } if (s.value === WAIT || (s.value === DONE && --left < 1) || performance.now() - t0 > this.most * 3) return; }
  }
  private *work(need: Need): Generator<number, void> {
    const P = this.r.info.programs as Program[], fly: Program[] = [], seen = new Set<string>(); let L: [THREE.Mesh, THREE.ShaderMaterial][] = [], mine = followers(), late = performance.now() + PATIENCE;
    const add = (m: THREE.InstancedMesh) => { for (const q of m.material ? [m.material, need.look.hi && (m.material as THREE.Material).userData.depth].flat() : []) { const k = q && `${q.uuid}${m.isInstancedMesh ? (m.instanceColor ? 'c' : 'i') : ''}${this.form(m).attributes.normal ? 'n' : ''}`; if (k && !seen.has(k)) { seen.add(k); seen.add(q.uuid); L.push([m, q]); } } };
    /** Everything in the world that has not been looked at yet. */
    const look = () => { L = []; mine = followers(); this.scene.traverse((o) => add(o as THREE.InstancedMesh)); for (const m of mine) if (!seen.has(m.uuid) && !m.defines.SHADOW) { seen.add(m.uuid); L.push([new THREE.Mesh(this.bare, m), m]); } return L.length; }; // the last ones wait for something to wear them, like the sea floor far off
    const make = (f: () => void) => { const n = P.length; f(); for (let i = n; i < P.length; i++) fly.push(P[i]); return P.length > n ? DONE : GO; };
    // the first use of a program asks the card about it, which also takes time: do that here too
    const land = function* (most: number): Generator<number, void> { while (fly.length > most) { const p = fly[0], t = performance.now(); if (p.program) { if (p.isReady()) late = t + PATIENCE; else if (t < late) { yield WAIT; continue; } } fly.shift(); if (p.program) { p.getUniforms(); p.getAttributes(); } yield DONE; } };
    for (let again = 3; again-- && look(); ) for (const [o, m] of L) { // looked through again at the end: this takes seconds, and the world goes on meanwhile
      let top: THREE.Object3D = o; while (top.parent) top = top.parent; if (o.geometry === this.bare ? !follows(m) : top !== this.scene) continue; // gone by now
      const many = (o as THREE.InstancedMesh).isInstancedMesh, d = many ? this.many : this.one; d.geometry = this.form(o); d.material = m; if (many) this.many.instanceColor = (o as THREE.InstancedMesh).instanceColor ? this.tints : null;
      const f = () => this.r.compile(d, this.cam, this.none); yield make(() => (mine.has(m) ? tryOn(m, need.look, f) : f())); yield* land(this.most + 1);
    }
    for (const f of need.more) { yield make(f); yield* land(this.most + 1); }
    yield* land(0); if (!need.tex) return; const g = paintSurf(this.r, need.tex);
    try { make(() => g.next()); yield* land(0); for (let s; (s = g.next()); ) { if (s.done) { this.surf = s.value; return; } yield DONE; } } finally { g.return(null as never); }
  }
}
