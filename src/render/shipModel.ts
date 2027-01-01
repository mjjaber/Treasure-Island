import * as THREE from 'three';
import { GB } from './geo';
import { G, look, makeMat } from './materials';
import { ShipKind, ShipSpec, SHIPS } from '../world/shipspec';
import { clamp, lerp, sat, TAU, wrapPi } from '../core/math';
import { Form } from './ship/form';
import { borrow, canvas, coloured, giveBack, paintKey, PARTS, plan, planKey, sailKey } from './ship/yard';
import { flagMat, floodMat, hullMat, jetMat, moverMat, ropeMat, shipMat } from './ship/mats';
import { holeGeo, jetGeo, patchGeo } from './ship/breach';
import { SAIL_TORN } from './ship/sailGlsl';

export interface Paint { hull: number; trim: number; deck: number; sailA: number; sailB: number; pattern: number; emblem: number; embCol: number; glow: number; prow: number; }
export const HULLS = [
  { name: 'Tarred oak', hull: 0x8a5a3c, trim: 0x2f6f74, deck: 0xc99a66, cost: 0 }, { name: 'Coral reef', hull: 0x9c5548, trim: 0xf0b25a, deck: 0xd0a070, cost: 400 }, { name: 'Midnight', hull: 0x3a3f5c, trim: 0xd9b45a, deck: 0xb08a68, cost: 700 },
  { name: 'Moss & brass', hull: 0x5c6b42, trim: 0xe0b85c, deck: 0xc2a070, cost: 900 }, { name: 'Ivory', hull: 0xd9c9ac, trim: 0xa8433c, deck: 0xc79c6c, cost: 1400 }, { name: 'Plum', hull: 0x6a3f5e, trim: 0x8fd0b8, deck: 0xc49468, cost: 1800 },
];
export const SAILS = [
  { name: 'Lantern cream', a: 0xf7e8c8, b: 0xf0d8a8, p: 0, cost: 0 }, { name: 'Coral stripes', a: 0xf26a4f, b: 0xfbe6c8, p: 1, cost: 250 }, { name: 'Teal fan', a: 0x2f9a94, b: 0x4cc0ae, p: 1, cost: 450 }, { name: 'Sunset', a: 0xffb04a, b: 0xe5573f, p: 2, cost: 800 },
  { name: 'Ink', a: 0x2b2f48, b: 0x3a4062, p: 1, cost: 1000 }, { name: 'Harlequin', a: 0xe9c45c, b: 0x8a3f6c, p: 3, cost: 1500 }, { name: 'Ghost light', a: 0xa8e8d4, b: 0xdcfaf0, p: 2, cost: 2200 },
];
export const EMBLEMS = ['Lantern', 'Moonfish', 'Crab king', 'Octopus', 'Candle skull', 'Compass'];
export const PROWS = [{ name: 'Scroll', cost: 0 }, { name: 'Lanternfish', cost: 600 }, { name: 'Heron', cost: 1200 }, { name: 'Ram', cost: 1600 }];
export const GHOST: Paint = { hull: 0x5f6a66, trim: 0x39534e, deck: 0x8c8c7c, sailA: 0x47605c, sailB: 0x38504e, pattern: 1, emblem: 4, embCol: 0xa8ffd0, glow: 0x6fffb0, prow: 3 };

const emb: (THREE.Texture | undefined)[] = [];
export function drawEmblem(c: CanvasRenderingContext2D, i: number, S: number) {
  c.save(); c.scale(S / 100, S / 100); c.fillStyle = c.strokeStyle = '#fff'; c.lineJoin = c.lineCap = 'round'; const P = (d: string) => c.fill(new Path2D(d), 'evenodd'), L = (d: string, w: number) => { c.lineWidth = w; c.stroke(new Path2D(d)); };
  if (i === 0) { P('M34 36h32l6 40H28zM42 44l-4 24h24l-4-24z'); P('M50 48c7 7 7 10 7 13a7 7 0 0 1-14 0c0-4 4-6 7-13z'); P('M38 32l12-12 12 12z'); L('M50 20c0-9 12-9 12-2', 3.5); P('M26 78h48v6H26z'); L('M14 30l10 8M12 52h12M86 30l-10 8M88 52H76', 4); }
  else if (i === 1) { c.lineWidth = 7; c.beginPath(); c.arc(52, 48, 27, 0.9, 5.4); c.stroke(); P('M28 50c10-16 34-16 44-2l14-12c-3 10-3 16 0 26L72 52C62 66 38 66 28 50zM40 47a4 4 0 1 0 .1 0z'); }
  else if (i === 2) { P('M26 56c0-18 48-18 48 0 0 16-12 22-24 22S26 72 26 56zM40 56a4 4 0 1 0 .1 0zM60 56a4 4 0 1 0 .1 0z'); L('M30 48C18 42 14 34 20 24M70 48c12-6 16-14 10-24M28 66l-12 8M72 66l12 8M32 74l-8 12M68 74l8 12', 5); P('M14 28c-2-12 8-16 14-10l-8 4 8 4c-4 6-10 6-14 2zM86 28c2-12-8-16-14-10l8 4-8 4c4 6 10 6 14 2zM34 36l2-16 8 8 6-12 6 12 8-8 2 16z'); }
  else if (i === 3) { P('M50 14c18 0 24 14 22 28-1 8-6 12-22 12s-21-4-22-12C26 28 32 14 50 14zM41 36a5 5 0 1 0 .1 0zM59 36a5 5 0 1 0 .1 0z'); L('M34 50c-4 14-18 10-16 24M42 52c0 16-12 18-8 32M50 54v32M58 52c0 16 12 18 8 32M66 50c4 14 18 10 16 24', 6); }
  else if (i === 4) { P('M26 58c0-18 12-26 24-26s24 8 24 26c0 8-4 11-8 13v11H34V71c-4-2-8-5-8-13zM40 52a7 7 0 1 0 .1 0zM60 52a7 7 0 1 0 .1 0zM50 66l-4 7h8z'); P('M45 20h10v14H45z'); P('M50 2c6 7 5 10 0 15-5-5-6-8 0-15z'); L('M42 82v8M50 82v8M58 82v8', 3.5); }
  else { c.lineWidth = 4; c.beginPath(); c.arc(50, 50, 32, 0, TAU); c.stroke(); P('M50 10l8 32 32 8-32 8-8 32-8-32-32-8 32-8zM50 42a8 8 0 1 0 .1 0z'); L('M30 30l8 8M70 30l-8 8M30 70l8-8M70 70l-8-8', 4); }
  c.restore();
}
const emblemTex = (i: number) => emb[i] ?? (emb[i] = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d')!; x.fillStyle = '#000'; x.fillRect(0, 0, 256, 256); drawEmblem(x, i, 256); const t = new THREE.CanvasTexture(c); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; return t; })());

/** Small lantern for stalls, houses and hands. */
export function lantern(g: GB, x: number, y: number, z: number, k: number, glow: number) {
  g.push(x, y, z, 0, 0, 0, k); g.color(0x5a4636); g.lathe([[0.21, 0.15], [0.2, 0.18], [0.11, 0.25], [0.07, 0.3], [0.03, 0.34], [0, 0.35]], 6); g.lathe([[0, -0.24], [0.13, -0.24], [0.18, -0.19], [0.15, -0.15], [0, -0.15]], 6);
  for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + 0.5; g.cyl([Math.cos(a) * 0.14, -0.16, Math.sin(a) * 0.14], [Math.cos(a) * 0.17, 0.17, Math.sin(a) * 0.17], 0.014, 0.014, 3, false); } g.color(glow, 1).cyl([0, -0.16, 0], [0, 0.16, 0], 0.11, 0.145, 6, false); g.pop();
}

export interface ShipPose {
  wheel: number; sail: number; trim: number; anchor: number; holes: number; patched: number; water: number; belly: number;
  /** `manned` is optional: without it a gun counts as manned once it is aimed away from its rest position. */
  aim: { yaw: number; pitch: number; kick: number; manned?: boolean }[];
}
/** Beyond this many metres a ship is drawn from the light plan. */
/** Beyond FAR metres the light version is drawn, beyond SMALL also without the small things on deck. */
const FAR = 50, SMALL = 190, _v = new THREE.Vector3(), _m = new THREE.Matrix4(), _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3();
const rgb = (h: number) => new THREE.Vector3(((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255);
/** One version (rich or light) of a ship: its fixed and moving parts, sails and flags. */
interface Rig { group: THREE.Group; parts: THREE.Mesh[]; sails: THREE.Mesh[]; jib: THREE.Mesh; flags: THREE.Mesh; keys: string[]; /** all fixed and moving parts, and the same without small things */ near: [THREE.BufferGeometry, THREE.BufferGeometry]; far: [THREE.BufferGeometry, THREE.BufferGeometry]; /** the furniture below deck */ home: THREE.BufferGeometry; }

export class ShipModel {
  root = new THREE.Group(); spec: ShipSpec; private F: Form; private ghost: boolean;
  private rich?: Rig; private light?: Rig; private now?: Rig; private mats: THREE.Material[] = [];
  private uSail = { value: new THREE.Vector4(1, 1, 0, 0) }; private uJib = { value: new THREE.Vector4(1, 1, 0, 0) }; private jibC = { value: new THREE.Vector4(3, 7, 2, 1) };
  private move = { uGear: { value: new THREE.Vector4() }, uGear2: { value: new THREE.Vector4(0, 0, 0, 0) }, uHang: { value: new THREE.Vector4() }, uGun: { value: [0, 1, 2, 3, 4, 5].map(() => new THREE.Vector4()) } };
  private cloth = { uEmb: { value: null as THREE.Texture | null }, uFlag: { value: new THREE.Vector4(0, 0.6, 0, 0) }, uTrim: { value: new THREE.Vector4() } };
  private mMove: THREE.ShaderMaterial; private mSail: THREE.ShaderMaterial[]; private mJib: THREE.ShaderMaterial; private mFlag: THREE.ShaderMaterial;
  private holes?: THREE.InstancedMesh; private patches?: THREE.InstancedMesh; private jets?: THREE.InstancedMesh; private water?: THREE.Mesh; private level = -1; private flood = { value: -9 }; private hk = 0; private pk = 0;
  // smoothed motion
  private clock = -1; private wheelA = 0; private cap = 0; private bars = 0; private swing = [0, 0, 0, 0]; private guns: { out: number; lid: number; yaw: number; pitch: number }[]; private lee = 1; private flagA = 0; private flagV = 0; private poolZ: number[] = [];

  constructor(public kind: ShipKind, public paint: Paint) {
    const s = (this.spec = SHIPS[kind]), p = paint; this.F = new Form(s); const ghost = (this.ghost = p.glow === GHOST.glow); this.guns = s.cannons.map(() => ({ out: ghost ? 1 : 0, lid: ghost ? 1 : 0, yaw: 0, pitch: 0.05 }));
    const pat = (h: number) => { const c = rgb(h); return c.multiply(c); }, a = pat(p.sailA), b = pat(p.sailB), uE = { uEmb: { value: emblemTex(p.emblem) }, uEmbC: { value: rgb(p.embCol) }, uPatA: { value: new THREE.Vector4(a.x, a.y, a.z, p.pattern) }, uPatB: { value: new THREE.Vector4(b.x, b.y, b.z, 0) } }, cut = ghost ? SAIL_TORN : '';
    this.mSail = s.masts.map((m, i) => { const size = Math.min(m.w * 0.6, (m.top - m.bot) * 0.56); return makeMat('sail', { side: THREE.DoubleSide, cut, uniforms: { ...uE, uSail: this.uSail, uSailC: { value: new THREE.Vector4(m.w, m.top - m.bot, i * 1.7, 1) }, uEmbP: { value: new THREE.Vector4(m.w * 0.06, lerp(m.bot, m.top, 0.55), size, 0) } } }); });
    this.mJib = makeMat('sail', { side: THREE.DoubleSide, cut, uniforms: { ...uE, uSail: this.uJib, uSailC: this.jibC, uEmbP: { value: new THREE.Vector4(0, 0, 0.1, 0) } } }); this.mMove = moverMat(kind, this.move as never); this.cloth.uEmb.value = emblemTex(p.emblem); this.mFlag = flagMat(this.cloth, ghost); this.mats.push(...this.mSail, this.mJib, this.mMove, this.mFlag);
    this.light = this.build(false, true)!; this.show(this.light); if (look.hi) plan(kind, p.prow, ghost, true, false); // begin drawing the rich version in idle moments
    this.pose({ wheel: 0, sail: 1, trim: 0, anchor: 0, holes: 0, patched: 0, water: 0, belly: 1, aim: [] });
  }
  /** Put one version together, or return nothing while its plan is still being drawn. */
  private build(rich: boolean, now: boolean): Rig | undefined {
    const { kind, paint: p, ghost, spec: s } = this, pl = plan(kind, p.prow, ghost, rich, now); if (!pl) return; const k1 = planKey(kind, p.prow, ghost, rich) + paintKey(p), k2 = sailKey(kind, p, rich, ghost), A = borrow(k1, () => coloured(pl, p, ghost)), C = borrow(k2, () => canvas(kind, p, rich, ghost)), group = new THREE.Group();
    const mesh = (g: THREE.BufferGeometry, m: THREE.Material, shadow = true) => { const q = new THREE.Mesh(g, m); q.castShadow = shadow; q.frustumCulled = false; group.add(q); return q; };
    const M5 = { h: hullMat(), g: shipMat(kind), r: ropeMat(), m: this.mMove, i: shipMat(kind) }, parts = PARTS.map((k, i) => { const q = mesh(A[i], M5[k], k !== 'i' && k !== 'r'); q.frustumCulled = k !== 'm'; return q; });
    const sails = s.masts.map((m, i) => { const q = mesh(C[i], this.mSail[i]); q.position.set(0, 0, m.z - 0.32); return q; }), jib = mesh(C[s.masts.length], this.mJib); jib.rotation.y = Math.PI / 2; const flags = mesh(C[s.masts.length + 1], this.mFlag); group.visible = false; this.root.add(group); return { group, parts, sails, jib, flags, keys: [k1, k2], near: [A[1], A[3]], far: [A[5], A[6]], home: A[4] };
  }
  /** The rich version casts the shadow of the light one: it looks the same and costs a quarter. */
  private shade(r: Rig, from: Rig) { for (const k of [0, 1, 3]) { const a = from.parts[k], q = new THREE.Mesh(k === 1 ? from.near[0] : k === 3 ? from.near[1] : a.geometry, a.material); q.layers.set(2); q.castShadow = true; q.frustumCulled = false; r.group.add(q); r.parts[k].castShadow = false; } }
  private show(r: Rig) { if (this.now === r) return; if (this.now) this.now.group.visible = false; r.group.visible = true; this.now = r; }

  pose(p: ShipPose) {
    const s = this.spec, t = G.uFogP.value.w as number, dt = this.clock < 0 ? 0 : clamp(t - this.clock, 0, 0.1), first = this.clock < 0; this.clock = t; const ease = (k: number) => (first ? 1 : 1 - Math.exp(-k * dt)), R = this.root.rotation;
    // which version to draw
    const cam = _v.copy(G.uCam.value as THREE.Vector3).sub(this.root.position), d = cam.length(); if (look.hi && d < (this.now === this.rich ? FAR + 14 : FAR)) { if (!this.rich && (this.rich = this.build(true, false))) this.shade(this.rich, this.light!); if (this.rich) this.show(this.rich); } else this.show(this.light!);
    const r = this.now!, yaw = R.y; cam.applyAxisAngle(_y.set(0, 1, 0), -yaw); const inside = Math.abs(cam.x) < s.B * 0.5 && Math.abs(cam.z) < s.L * 0.5 && cam.y < (cam.z > s.zq ? s.qdY : s.deckY) + 0.1, hz = (s.hatch.z0 + s.hatch.z1) / 2; const hatch = Math.hypot(cam.x, cam.y - s.deckY, cam.z - hz); r.parts[4].visible = inside || hatch < 6.5; if (r === this.rich) r.parts[4].geometry = inside || hatch < 3.2 ? r.home : this.light!.home; // from further off the hatch shows only a corner of it
    // a few steps away from the ship nobody can tell the simpler wheel, guns and lamps from the fine ones
    if (r === this.rich) { const gap = Math.hypot(Math.max(0, Math.abs(cam.x) - s.B / 2), Math.max(0, Math.abs(cam.z) - s.L / 2), Math.max(0, cam.y - s.qdY - 2)), near = gap < (r.parts[3].geometry === r.near[1] ? 14 : 12); r.parts[3].geometry = near ? r.near[1] : this.light!.near[1]; } else { const q = d > (r.parts[1].geometry === r.far[0] ? SMALL - 15 : SMALL) ? r.far : r.near; r.parts[1].geometry = q[0]; r.parts[3].geometry = q[1]; }
    r.parts[2].visible = d < 420; r.parts[3].visible = d < 300;
    // helm, capstan, anchor
    this.wheelA += (p.wheel - this.wheelA) * ease(9); this.cap += (p.anchor - this.cap) * ease(5); const heave = Math.abs(p.anchor - this.cap); this.bars += ((heave > 0.012 ? 1 : 0) - this.bars) * ease(heave > 0.012 ? 5 : 1.6); this.move.uGear.value.set(-this.wheelA * 5, this.cap * 11, this.wheelA * 0.5, this.cap * 9); this.move.uGear2.value.set(this.bars, sat(this.cap * 4), -yaw, 0);
    // hanging things are little pendulums: they lag behind the roll and overshoot
    const w = this.swing, W = G.uWind.value as THREE.Vector3; if (first) { w[0] = -R.z; w[1] = -R.x; } for (let i = 0; i < 2; i++) for (let k = 0; k < 2; k++) { const goal = i ? -R.x : -R.z; w[2 + i] += ((goal - w[i]) * 16 - w[2 + i] * 0.9) * dt * 0.5; w[i] = clamp(w[i] + w[2 + i] * dt * 0.5, -0.9, 0.9); } this.move.uHang.value.set(w[0], w[1], 0.05 + 0.13 * W.y, 0);
    // guns: run out with the lid open while somebody stands at them
    for (let i = 0; i < s.cannons.length; i++) { const a = p.aim[i] ?? { yaw: 0, pitch: 0.05, kick: 0 }, q = this.guns[i], on = this.ghost || (a.manned ?? (a.yaw !== 0 || Math.abs(a.pitch - 0.05) > 1e-4)) || a.kick > 0; q.out += ((on ? 1 : 0) - q.out) * ease(on ? 7 : 2.5); q.lid += ((on ? 1 : q.out > 0.25 ? 1 : 0) - q.lid) * ease(8); q.yaw += (a.yaw - q.yaw) * ease(18); q.pitch += (a.pitch - q.pitch) * ease(18); this.move.uGun.value[i].set(q.yaw * q.out, q.pitch, (1 - q.out) * 0.34 + a.kick * a.kick * 0.55, q.lid * 2.5); }
    // sails; the headsails set a little later and lean to the lee side
    const sway = p.trim * 0.75; this.uSail.value.set(p.sail, p.belly * 1.5, sat((0.55 - p.belly) * 2.6) * p.sail, sway); for (const q of r.sails) q.rotation.y = sway; const W2 = Math.sin(Math.atan2(W.x, W.z) - yaw); this.lee += ((W2 > 0.06 ? 1 : W2 < -0.06 ? -1 : Math.sign(this.lee) || 1) - this.lee) * ease(1.2); this.jibC.value.w = Math.abs(this.lee) < 0.02 ? 0.02 : this.lee; this.uJib.value.set(sat(p.sail * 1.15 - 0.1), 0.35 + p.belly * 0.45, this.uSail.value.z * 0.7, 0); this.cloth.uTrim.value.x = sway;
    // flags follow the wind without ever jumping, and overshoot a little
    const goal = Math.atan2(W.x, W.z) - yaw; if (first) this.flagA = goal; this.flagV += (wrapPi(goal - this.flagA) * 7 - this.flagV * 3.2) * dt; this.flagA += this.flagV * dt; this.cloth.uFlag.value.set(this.flagA, sat(0.55 + 0.45 * W.y + 0.14 * Math.sin(t * 0.61) + 0.1 * Math.sin(t * 1.37 + 1)), 0, 0);
    this.damage(p, d);
  }
  /** Breaches, the boards nailed over them, water spraying in and standing in the hold. */
  private damage(p: ShipPose, d: number) {
    const s = this.spec, N = s.holes.length; if ((p.holes || p.patched) && !this.holes) { const im = (g: THREE.BufferGeometry, m: THREE.Material, n: number) => { const q = new THREE.InstancedMesh(g, m, n); q.frustumCulled = false; q.count = 0; this.root.add(q); return q; }; this.holes = im(holeGeo(), shipMat(this.kind), N * 2); this.patches = im(patchGeo(), shipMat(this.kind), N * 2); { const m = jetMat({ uLevel: this.flood }); this.mats.push(m); this.jets = im(jetGeo(), m, N); } this.jets.renderOrder = 5; }
    if (this.holes && (this.hk !== p.holes || this.pk !== p.patched)) { const fill = (q: THREE.InstancedMesh, mask: number, faces: number[]) => { let n = 0; for (let i = 0; i < N; i++) if (mask & (1 << i)) for (const f of faces) q.setMatrixAt(n++, this.place(i, f)); q.count = n; q.instanceMatrix.needsUpdate = true; }; fill(this.holes, p.holes, [1, -1]); fill(this.patches!, p.patched, [1, -1]); fill(this.jets!, p.holes, [-1]); this.hk = p.holes; this.pk = p.patched; }
    if (this.jets) { this.jets.visible = d < 40 && this.jets.count > 0; this.holes!.visible = this.patches!.visible = d < 160; }
    const wet = p.water > 0.012; this.flood.value = s.holdY + (wet ? 0.03 + p.water * (s.deckY - s.holdY + 0.1) : -0.3); if (!this.water && wet) { this.water = new THREE.Mesh(this.pool(), floodMat()); this.water.renderOrder = 4; this.water.frustumCulled = false; this.root.add(this.water); } if (!this.water) return; this.water.visible = wet && d < 90; if (!this.water.visible) return;
    // the surface is as wide as the hull at its height
    const y = s.holdY + 0.03 + p.water * (s.deckY - s.holdY + 0.1); if (Math.abs(y - this.level) > 0.004) { this.level = y; const q = this.water.geometry.attributes.position as THREE.BufferAttribute, zs = this.poolZ; for (let j = 0, i = 0; j < zs.length; j++) { const e = this.F.lining(zs[j], Math.min(y, zs[j] > s.zq ? s.qdY - 0.2 : s.deckY - 0.05), 0.02); for (let k = 0; k <= 8; k++) q.setXYZ(i++, (k / 4 - 1) * e.x, y, e.z); } q.needsUpdate = true; }
  }
  private pool() { const H = this.spec.L / 2, zs = this.F.stations(16, -H + 2.6, H - 0.12), g = new THREE.BufferGeometry(), ix: number[] = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(zs.length * 27), 3)); for (let j = 0; j < zs.length - 1; j++) for (let k = 0; k < 8; k++) { const a = j * 9 + k; ix.push(a, a + 9, a + 10, a, a + 10, a + 1); } g.setIndex(ix); this.level = -9; this.poolZ = zs; return g; }
  /** Where breach i sits: on the outer planking (face 1) or the lining of the hold (face -1), turned with the surface. */
  private place(i: number, face: number) {
    const h = this.spec.holes[i], sd = h.side, at = (z: number, y: number, o: THREE.Vector3) => { const q = face > 0 ? this.F.side(z, y) : this.F.lining(z, y); return o.set(q.x * sd, y, q.z); }; const c = at(h.z, h.y, _v).clone(); at(h.z + 0.25, h.y, _z).sub(at(h.z - 0.25, h.y, _x)).normalize(); at(h.z, h.y + 0.2, _y).sub(at(h.z, h.y - 0.2, _x)).normalize(); _x.crossVectors(_y, _z).normalize(); if (_x.x * sd * face < 0) { _x.negate(); _z.negate(); } _y.crossVectors(_z, _x).normalize(); return _m.makeBasis(_x, _y, _z).setPosition(c);
  }
  dispose() { for (const r of [this.rich, this.light]) if (r) r.keys.forEach(giveBack); for (const m of this.mats) m.dispose(); for (const q of [this.holes, this.patches, this.jets]) q?.dispose(); this.water?.geometry.dispose(); }
}
export { sat };
