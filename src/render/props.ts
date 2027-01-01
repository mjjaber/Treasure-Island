import * as THREE from 'three';
import { TAU } from '../core/math';
import { Island, islands, Prop, PropType } from '../world/world';
import { FLORA, Fol } from './flora';
import { bakeMat, farMat, FU, pack, plantMat } from './florashade';
import { Grass } from './grass';
import { paintLeaves, paintTurf } from './leafart';
import { Ambience } from './ambience';
import { G, look } from './materials';

/** How a kind of prop is drawn. Distances are metres at level 2; other levels scale them. */
interface Spec {
  rock?: boolean; /** full detail up to here, then the simple model (0: only one model) */ near: number; /** the simple model ends here: it shrinks away, or a flat picture takes over */ end: number;
  /** flat pictures for the far view, taken from this many sides */ far?: number; bend?: number; bias?: number; trans?: number; /** gives way to the player */ soft?: boolean; /** casts a shadow: with its simple or its full model */ cast?: 'lo' | 'hi';
}
const SPEC: Record<PropType, Spec> = {
  palm: { near: 42, end: 122, far: 2, bend: 2.2, bias: 0.25, trans: 0.75, cast: 'lo' }, palmB: { near: 42, end: 122, far: 2, bend: 2.2, bias: 0.25, trans: 0.75, cast: 'lo' },
  tree: { near: 38, end: 122, far: 2, bias: 0.7, cast: 'lo' }, treeB: { near: 46, end: 122, far: 2, bend: 0.55, bias: 0.9, cast: 'lo' }, bloom: { near: 38, end: 122, far: 2, bias: 0.6, trans: 0.75, cast: 'lo' }, pine: { near: 38, end: 122, far: 2, bias: 0.5, trans: 0.45, cast: 'lo' }, cypress: { near: 38, end: 122, far: 1, bend: 0.8, bias: 0.55, trans: 0.4, cast: 'lo' },
  bush: { near: 24, end: 105, far: 1, bias: 0.28, soft: true, cast: 'lo' }, bushF: { near: 24, end: 105, far: 1, bias: 0.28, soft: true, cast: 'lo' }, fern: { near: 20, end: 64, bias: 0.12, trans: 0.8, soft: true, cast: 'lo' }, banana: { near: 30, end: 110, bias: 0.15, trans: 0.95, soft: true, cast: 'lo', bend: 2 }, monst: { near: 22, end: 74, bias: 0.12, trans: 0.7, soft: true, cast: 'lo' }, creeper: { near: 30, end: 150, bias: 0.25, soft: true },
  log: { near: 24, end: 95, cast: 'lo' }, drift: { near: 24, end: 95, cast: 'lo' }, mush: { near: 0, end: 30 }, shells: { near: 0, end: 30 }, stump: { near: 0, end: 80, cast: 'hi' }, crate: { near: 0, end: 130, cast: 'hi' }, barrel: { near: 0, end: 130, cast: 'hi' }, post: { near: 0, end: 130, cast: 'hi' },
  rockS: { rock: true, near: 0, end: 75, cast: 'hi' }, rockM: { rock: true, near: 24, end: 260, cast: 'lo' }, rockL: { rock: true, near: 36, end: 620, cast: 'lo' }, pebble: { rock: true, near: 0, end: 34 },
};
const TYPES = Object.keys(SPEC) as PropType[];
/** Tint of the greenery on each kind of island. */
const GREEN: Record<string, [number, number, number]> = { jungle: [1, 1, 0.95], haven: [1.06, 1.02, 0.86], atoll: [1.14, 1.08, 0.8], bar: [1.14, 1.08, 0.8], spires: [0.92, 0.95, 0.98], mesa: [1.18, 1.02, 0.7], volcano: [0.86, 0.9, 0.78], fort: [0.98, 0.96, 0.82], bloomA: [0.86, 1, 0.98], bloomB: [1.32, 1.04, 0.56] };
/** Blossom colours: pink and lilac on one isle, orange and red on the other. */
const BLOSSOM = [[0xffa53e, 0xf58a35, 0xe8603a, 0xffc45a, 0xf0743a], [0xffc2da, 0xf59ac2, 0xd9a8f2, 0xffe0ec, 0xee86b6]], HIBISCUS = [0xf0503e, 0xff8f5a, 0xffd25e, 0xf26a9a, 0xfff0e0];
const lin = (h: number, k = 1): [number, number, number] => [Math.pow(((h >> 16) & 255) / 255, 2) * k, Math.pow(((h >> 8) & 255) / 255, 2) * k, Math.pow((h & 255) / 255, 2) * k];

/** Everything of one kind on one island, as ready-made instance data. */
interface Patch { a: Float32Array; b: Float32Array; n: number; }
/** One instanced draw call. */
class Batch {
  a = new Float32Array(0); b = new Float32Array(0); n = 0; cap = 0; mesh: THREE.Mesh; lo = 0; hi = 0; band = new THREE.Vector4(); private ga!: THREE.InstancedBufferAttribute; private gb!: THREE.InstancedBufferAttribute;
  constructor(public t: PropType, private src: THREE.InstancedBufferGeometry, mat: THREE.Material, public shadow: boolean) { this.mesh = new THREE.Mesh(src, mat); this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.visible = false; this.mesh.castShadow = shadow; if (shadow) this.mesh.layers.set(1); this.grow(64); }
  private grow(cap: number) {
    const g = new THREE.InstancedBufferGeometry(), old = this.mesh.geometry as THREE.InstancedBufferGeometry; for (const k in this.src.attributes) if (k !== 'iA' && k !== 'iB') g.setAttribute(k, this.src.attributes[k]); g.setIndex(this.src.index); const a = new Float32Array(cap * 4), b = new Float32Array(cap * 4); a.set(this.a); b.set(this.b); this.a = a; this.b = b; this.cap = cap;
    g.setAttribute('iA', (this.ga = new THREE.InstancedBufferAttribute(a, 4).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute)); g.setAttribute('iB', (this.gb = new THREE.InstancedBufferAttribute(b, 4).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute)); this.mesh.geometry = g; if (old !== this.src) Batch.free(old);
  }
  /** Throw away the instance buffers of a geometry, but not the corner data it shares with others. */
  static free(g: THREE.BufferGeometry) { for (const k in g.attributes) if (k !== 'iA' && k !== 'iB') g.deleteAttribute(k); g.setIndex(null); g.dispose(); }
  add(p: Patch, i: number) { if (this.n >= this.cap) this.grow(this.cap * 2); const o = this.n++ * 4, q = i * 4, { a, b } = this; a[o] = p.a[q]; a[o + 1] = p.a[q + 1]; a[o + 2] = p.a[q + 2]; a[o + 3] = p.a[q + 3]; b[o] = p.b[q]; b[o + 1] = p.b[q + 1]; b[o + 2] = p.b[q + 2]; b[o + 3] = p.b[q + 3]; }
  flush() { this.mesh.visible = this.n > 0; if (!this.n) return; (this.mesh.geometry as THREE.InstancedBufferGeometry).instanceCount = this.n; for (const g of [this.ga, this.gb]) { g.clearUpdateRanges(); g.addUpdateRange(0, this.n * 4); g.needsUpdate = true; } }
}

/**
 * All plants, stones and loose things. Near the camera they are real models, further away simpler ones, and trees on the
 * horizon are pictures taken from the models at boot. The processor only picks which instances may be seen; the exact fading
 * between levels happens in the shader from the true distance, every frame, so that nothing ever pops.
 */
export class PropsView {
  group = new THREE.Group(); density = 1; lodD = 52; maxD = 600;
  private batches: Batch[] = []; private spent: THREE.Material[] = []; private by = new Map<PropType, Batch[]>(); private patches = new Map<Island, Map<PropType, Patch>>(); private far = new Map<Island, THREE.Mesh>(); private farBand = new THREE.Vector4(); private geo = new Map<string, THREE.InstancedBufferGeometry>(); private farM: THREE.ShaderMaterial;
  private grass = new Grass(); private air = new Ambience(); private lx = 1e9; private lz = 1e9; private lyaw = 99; private lfov = 0; private lt = 0; private shR = 0; private tier = ''; /** work still to be done: pictures are painted and models built over the first frames of the game, not all at once */ private todo: Iterator<void> | null = null; private late = false;
  constructor() {
    this.farM = farMat(this.farBand); this.group.add(this.grass.group, this.air.group);
    // the pictures of far trees need the renderer: take them when something is drawn and the models are ready
    const first = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0, 0, 0, 0], 3)), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); first.frustumCulled = false; first.renderOrder = -1000; first.onBeforeRender = (r) => { if (!this.todo && !FU.uFarA.value) { this.photograph(r as THREE.WebGLRenderer); setTimeout(() => first.removeFromParent()); } }; this.group.add(first);
  }
  private model(t: PropType, lo: boolean) { const k = t + (lo ? '-' : ''); let g = this.geo.get(k); if (!g) this.geo.set(k, (g = (FLORA[t](lo) as Fol).build())); return g; }
  private make(t: PropType, lo: boolean, shadow: boolean) { const s = SPEC[t], b = new Batch(t, this.model(t, lo), null as never, shadow); b.mesh.material = plantMat(!!s.rock, { band: b.band, shrink: (lo || !s.near) && !s.far, bend: s.bend, bias: s.bias, trans: s.trans, soft: s.soft, cast: shadow }); this.batches.push(b); const l = this.by.get(t); if (l) l.push(b); else this.by.set(t, [b]); this.group.add(b.mesh); return b; }
  /** Set up draw calls and distances for the current quality level, one small step at a time. */
  private *setup(): Generator<void, void> {
    const size = look.hi && this.lodD > 40 ? 1024 : 512, k = this.lodD / 52, far = look.hi ? Math.max(0.72, k) : 0.36;
    if (!FU.uLeaf.value || FU.uLeafN.value < size) { const t = yield* paintLeaves(size); FU.uLeaf.value?.dispose(); FU.uLeaf.value = t; FU.uLeafN.value = size; yield; } if (look.hi && (G.uTurf.value.image as { width: number }).width < 2) G.uTurf.value = yield* paintTurf(512);
    for (const t of TYPES) for (const lo of [true, false]) { const s = SPEC[t]; if (lo ? s.near : look.hi || !s.near || t.startsWith('bush')) { this.model(t, lo); yield; } }
    // from here on in one go, so that changing the level never shows a half-empty island
    for (const m of this.spent) m.dispose(); this.spent = this.batches.map((b) => b.mesh.material as THREE.Material); /* kept until the next change: with the last material of a kind its shaders would go too, and the new ones have not been drawn yet */ for (const b of this.batches) { b.mesh.removeFromParent(); Batch.free(b.mesh.geometry); } this.batches.length = 0; this.by.clear(); this.shR = look.hi ? (k < 0.8 ? 34 : k > 1.2 ? 62 : 46) : 0;
    const add = (b: Batch, x: number, y: number, z: number, w: number) => { b.band.set(x, y, z, w); b.lo = Math.max(0, x); b.hi = w; };
    for (const t of TYPES) {
      const s = SPEC[t], near = look.hi ? s.near * k : t.startsWith('bush') ? 9 : 0, end = Math.min(s.end * far, this.maxD * 1.2);
      if (near) add(this.make(t, false, false), -2, -1, near * 0.84, near); add(this.make(t, !!s.near, false), near ? near * 0.84 : -2, near || -1, end * 0.86, end); if (s.cast && this.shR) add(this.make(t, s.cast === 'lo' && !!s.near, true), -2, -1, end * 0.86, end);
    }
    const e = 122 * far, last = Math.max(1150, this.maxD * 1.9); this.farBand.set(e * 0.86, e, last * 0.9, last); this.grass.setup(this.density, look.hi, k); this.lx = 1e9;
  }
  private tints(p: Prop, isl: Island): [number, number] {
    const k = p.tint, h = Math.abs(Math.sin(p.x * 12.9898 + p.z * 78.233)) * 43758.5453 % 1, odd = isl.def.seed % 2, g = isl.isle?.leaf ?? GREEN[isl.type === 'bloom' ? (odd ? 'bloomB' : 'bloomA') : isl.type], rock = SPEC[p.t].rock;
    if (rock) { const c = lin(isl.pal.rock, k * 1.12), d = lin(isl.pal.rock2), q = h * 0.45, m = lin(isl.pal.grass, 0.72), sand = p.y < 1.6 && p.t !== 'rockL' ? 0.35 : 0, s = lin(isl.pal.sand, 0.7); return [pack(c[0] * (1 - q) + d[0] * q + (s[0] - c[0]) * sand, c[1] * (1 - q) + d[1] * q + (s[1] - c[1]) * sand, c[2] * (1 - q) + d[2] * q + (s[2] - c[2]) * sand), pack(...m)]; }
    const warm = (h - 0.5) * 0.3, f = p.t === 'bloom' ? BLOSSOM[odd ? 0 : 1][Math.floor(h * 4.999)] : p.t === 'bushF' ? HIBISCUS[Math.floor(h * 4.999)] : 0xffffff; return [pack(g[0] * k * (1 + warm), g[1] * k, g[2] * k * (1 - warm)), pack(...lin(f, p.t === 'bloom' ? 1.02 : 0.74))];
  }
  /** Instance data of an island, sorted by kind; made when the island first comes into reach. */
  private patch(isl: Island) {
    let m = this.patches.get(isl); if (m) return m; this.patches.set(isl, (m = new Map())); const by = new Map<PropType, Prop[]>(); for (const p of isl.props) { const l = by.get(p.t); if (l) l.push(p); else by.set(p.t, [p]); }
    for (const [t, l] of by) { const q: Patch = { a: new Float32Array(l.length * 4), b: new Float32Array(l.length * 4), n: l.length }; l.forEach((p, i) => { const [c, d] = this.tints(p, isl); q.a.set([p.x, p.y, p.z, p.s], i * 4); q.b.set([p.yaw, p.tilt ?? 0, c, d], i * 4); }); m.set(t, q); } return m;
  }
  /** All the far pictures of an island in one draw call that never changes. */
  private farOf(isl: Island) {
    let o = this.far.get(isl); if (o) return o; const L: [Patch, number, number][] = []; let n = 0, tile = 0; for (const t of TYPES) { const s = SPEC[t]; if (!s.far) continue; const p = this.patch(isl).get(t); if (p) { L.push([p, tile, s.far]); n += p.n; } tile += s.far; }
    const a = new Float32Array(n * 4), b = new Float32Array(n * 4); let k = 0; for (const [p, first, views] of L) for (let i = 0; i < p.n; i++, k++) { a.set(p.a.subarray(i * 4, i * 4 + 4), k * 4); b.set([first + (i % views), 0, p.b[i * 4 + 2], p.b[i * 4 + 3]], k * 4); }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('iA', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(b, 4)); g.instanceCount = n; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(isl.x, isl.peak / 2, isl.z), isl.r * 1.45 + 12); o = new THREE.Mesh(g, this.farM); o.matrixAutoUpdate = false; this.far.set(isl, o); this.group.add(o); return o;
  }
  /** Take the far pictures: colour, and the normals they are lit with (alpha: where the flower colour goes). */
  private photograph(r: THREE.WebGLRenderer) {
    const N = 1024, T = N / 4, mk = () => new THREE.WebGLRenderTarget(N, N, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: 2 }), rt = [mk(), mk()], sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 200), mat = bakeMat(), old = r.getRenderTarget(), cc = r.getClearColor(new THREE.Color()).clone(), ca = r.getClearAlpha(), ac = r.autoClear; r.autoClear = true; let tile = 0;
    const list = TYPES.filter((t) => SPEC[t].far); for (const t of list) for (let v = 0; v < SPEC[t].far!; v++, tile++) {
      const src = this.model(t, !look.hi), g = new THREE.InstancedBufferGeometry(); for (const k in src.attributes) if (k !== 'iA' && k !== 'iB') g.setAttribute(k, src.attributes[k]); g.setIndex(src.index); const yaw = (v * TAU) / 4 + 0.4, w = pack(1, 1, 1); g.setAttribute('iA', new THREE.InstancedBufferAttribute(new Float32Array([0, 0, 0, 1]), 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(new Float32Array([yaw, 0, w, w]), 4)); g.instanceCount = 1;
      const P = src.attributes.position.array, O = src.attributes.off.array; let x0 = 9, x1 = -9, y1 = 0; for (let i = 0, j = 0; i < P.length; i += 3, j += 4) { const x = (P[i] + O[j]) * Math.cos(yaw) + (P[i + 2] + O[j + 2]) * Math.sin(yaw), y = P[i + 1] + O[j + 1]; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } const W = Math.max(x1 - x0, y1 + 0.3) * 1.02, cx = (x0 + x1) / 2;
      FU.uFarX.value[tile].set(W, -0.3, SPEC[t].bend ?? 1, cx); cam.left = -W / 2; cam.right = W / 2; cam.top = W / 2; cam.bottom = -W / 2; cam.position.set(cx, W / 2 - 0.3, 100); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); const m = new THREE.Mesh(g, mat); m.frustumCulled = false; sc.add(m);
      for (const k of [0, 1]) { const q = rt[k]; mat.uniforms.uBk.value = k; mat.uniformsNeedUpdate = true; q.viewport.set((tile % 4) * T, Math.floor(tile / 4) * T, T, T); q.scissor.copy(q.viewport); q.scissorTest = true; q.texture.generateMipmaps = t === list[list.length - 1] && v === SPEC[t].far! - 1; r.setClearColor(0, 0); r.setRenderTarget(q); r.render(sc, cam); }
      sc.remove(m);
    }
    FU.uFarA.value = rt[0].texture; FU.uFarN.value = rt[1].texture; r.autoClear = ac; r.setClearColor(cc, ca); r.setRenderTarget(old); mat.dispose();
  }
  /** Camera position, its height above the sea (negative when diving), look direction, and field of view times aspect ratio. Called every frame. */
  update(x: number, z: number, y: number, yaw: number, fov: number) {
    const key = `${look.hi}${this.lodD}${this.density}${this.maxD}`; if (key !== this.tier) { this.tier = key; this.todo = this.setup(); }
    if (this.todo) { const t0 = performance.now(), most = this.late ? 6 : 25; this.late = true; do if (this.todo.next().done) { this.todo = null; break; } while (performance.now() - t0 < most); }
    const t = G.uFogP.value.w, dt = Math.min(0.1, Math.max(0, t - this.lt)), wind = G.uWind.value, under = y < 0; this.lt = t; if (!this.todo && FU.uFarA.value && FU.uGrow.value < 1) FU.uGrow.value = Math.min(1, FU.uGrow.value + dt * 1.4 + 0.004); FU.uGust.value.x += wind.x * dt * 0.0042 * (4.5 + wind.y * 5); FU.uGust.value.y += wind.z * dt * 0.0042 * (4.5 + wind.y * 5); FU.uGust.value.x %= 1; FU.uGust.value.y %= 1;
    const asp = innerWidth / innerHeight, half = Math.atan(Math.tan(Math.min(2.6, fov / asp) / 2) * asp), zoom = Math.max(1, 0.7 / Math.tan(Math.min(1.5, fov / asp / 2))); FU.uZoom.value = 1 / zoom;
    this.grass.update(x, z, yaw, half, under); this.air.update(x, z, dt, this.density, under);
    for (const isl of islands) { const d = Math.hypot(isl.x - x, isl.z - z), on = !under && !!FU.uFarA.value && d < this.farBand.w + isl.half && d + isl.half > this.farBand.x; if (on) this.farOf(isl).visible = true; else { const m = this.far.get(isl); if (m) m.visible = false; } }
    let dy = Math.abs(yaw - this.lyaw) % TAU; if (dy > Math.PI) dy = TAU - dy; if (Math.hypot(x - this.lx, z - this.lz) < 2.5 && dy < 0.1 && Math.abs(half - this.lfov) < 0.05) return; this.lx = x; this.lz = z; this.lyaw = yaw; this.lfov = half;
    // a cone a little wider than the view, its point pulled back so that big things at its edge are kept
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw), cone = Math.cos(Math.min(3.1, half + 0.14)), back = 9 / Math.max(0.35, Math.sin(Math.min(1.57, half))), sx = x + fx * this.shR * 0.55, sz = z + fz * this.shR * 0.55, S = G.uSunDir.value, sl = Math.hypot(S.x, S.z) || 1, rx = S.z / sl, rz = -S.x / sl, sh = this.shR, sy = Math.max(0.15, S.y); for (const b of this.batches) b.n = 0;
    for (const isl of islands) {
      if (Math.max(Math.abs(isl.x - x), Math.abs(isl.z - z)) > isl.half + (under ? 90 : this.maxD * 1.2) * zoom) continue;
      for (const [type, p] of this.patch(isl)) for (const b of this.by.get(type) ?? []) { const lo = b.lo * zoom - 4, hi = (under ? Math.min(90, b.hi) : b.hi) * zoom + 4; for (let i = 0; i < p.n; i++) { const px = p.a[i * 4] - x, pz = p.a[i * 4 + 2] - z, d = Math.sqrt(px * px + pz * pz); if (d > hi || d < lo) continue; if (b.shadow) { const u = p.a[i * 4] - sx, v = p.a[i * 4 + 2] - sz; if (Math.abs(u * rx + v * rz) > sh + 5 || Math.abs(u * rz - v * rx) * sy > sh + 9) continue; } else if (d > 12) { const u = px + fx * back, v = pz + fz * back; if (u * fx + v * fz < Math.sqrt(u * u + v * v) * cone) continue; } if (!under && p.a[i * 4 + 1] < -4 && d > 60) continue; b.add(p, i); } }
    }
    for (const b of this.batches) b.flush();
  }
  invalidate() { this.lx = 1e9; }
  /** Models and pictures still to be made. */ get busy() { return !!this.todo || !FU.uFarA.value; }
}
