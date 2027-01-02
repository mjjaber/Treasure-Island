import { personOf } from './people/folk';
import { JONAH } from '../world/jonah';
import type { MateS } from '../sim/mate';
import { Isles } from './isles';
import { DeepsView } from './deeps';
import { Merfolk, merStranger } from './merfolk';
import { SoupView } from './soup';
import { SagaView } from './saga';
import { JobsView } from './jobs';
import { Fireworks } from './fireworks';
import { REED } from '../world/saga';
import { TaleView } from './tale';
import { HuntView, Whale } from './hunt';
import { PetsView } from './pets';
import { Foe, Spit } from './foes';
import { LegendsView } from './legends';
import { Spray } from './spray';
import { applyMood } from './mood';
import { Pals } from './pals';
import { SEAT } from '../player/dolphin';
import * as THREE from 'three';
import { openChest, settled, swing } from './chest';
import { CREW } from '../world/purse';
import type { HandS } from '../sim/hands';
import { setPages } from './people/pages';
import { G, initMaterials, initTextures, M, makeMat, rawMat, setLook } from './materials';
import { Pipeline } from './post';
import { makeSurf } from './surf';
import { Ocean } from './ocean';
import { Sky } from './sky';
import { TerrainView } from './terrain';
import { Weather } from './weather';
import { Reef } from './reef';
import { SeaLife } from './sealife';
import { Life } from './life';
import { Tackle } from './tackle';
import { Spots } from './spots';
import type { Ctx, Scenery } from './ctx';
import { PropsView } from './props';
import { Town, vaultDoor } from './buildings';
import { diveSites } from './dives';
import { Glows, Particles, Wake } from './fx';
import { luckOf } from './ship/luck';
import { EMBLEMS, GHOST, HULLS, Paint, PROWS, SAILS, ShipModel } from './shipModel';
import { shipLook } from '../sim/door';
import { Wrecks } from './people/wreck';
import { Character, strangers } from './character';
import { Townsfolk } from './folk';
import { Cloak } from './cloak';
import { cloakOf, MORNING_CLOAK, WRACK } from '../world/cloaks';
import { crabMesh, krakenMesh, sharkGeo, swimmer, Tentacle } from './creatures';
import { itemGeo, LOOT } from './items';
import { Governor, Tier, TIERS } from './quality';
import { buildWorld, ground, Island, islands, nearestIsland } from '../world/world';
import { DIVES } from '../world/layout';
import { stormAt, waveHeight } from '../world/waves';
import { clamp, damp, fx, fz, hyp, sat, TAU, wrapPi } from '../core/math';
import type { Env, Item, Mob, PlayerS, ShipLook, ShipS } from '../sim/types';
import { spec } from '../sim/types';
import { BALL_G, shipMat, tentacle, toWorld } from '../sim/shipmath';
import { sound } from '../core/audio';
import { arc, DOTS } from '../sim/arc';
import { Ahead } from './ahead';

export interface Scene3 { env: Env; ships: ShipS[]; mobs: Mob[]; items: Item[]; players: Map<number, PlayerS>; meId: number; /** the co-captain, if there is one */ hired?: HandS[]; mate?: MateS; }
/** People on a moving deck keep themselves upright: they follow only a third of its tilt. */
const upright = (o: THREE.Object3D, s: ShipS, yaw: number) => { E.set(s.pitch * 0.32, s.yaw, s.roll * 0.32, 'YXZ'); o.quaternion.setFromEuler(E).multiply(QY.setFromAxisAngle(UP, yaw)); };
const E = new THREE.Euler(), QY = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
interface SV { m: ShipModel; w: Wake; key: string; kick: number[]; mat: THREE.Matrix4; spray: number; }
interface MV { fo?: Foe; wh?: Whale; mf?: Merfolk; ch?: Character; /** ship it stands on */ on?: number; o: THREE.Object3D; t?: Tentacle; st: string; y: number; pitch: number; px: number; pz: number; }
const V = new THREE.Vector3(), W = new THREE.Vector3(), Q = new THREE.Quaternion();
export const paintOf = (l: ShipLook, team: number): Paint => { if (team) return GHOST; l = shipLook(l); const h = HULLS[l[0] % HULLS.length], s = SAILS[l[1] % SAILS.length]; const dark = ((s.a >> 8) & 255) < 110; return { hull: h.hull, trim: h.trim, deck: h.deck, sailA: s.a, sailB: s.b, pattern: s.p, emblem: l[2] % EMBLEMS.length, embCol: dark ? 0xf3e6c8 : l[1] === 0 ? 0x2f6f74 : l[1] === 6 ? 0x3a6f78 : 0xfff4dc, glow: 0xffc860, prow: l[3] % PROWS.length }; };

const lookOf = (t: number) => ({ hi: TIERS[t].hi, soft: TIERS[t].soft, detail: TIERS[t].detail, nl: TIERS[t].lights }), postOf = (T: Tier) => ({ shadow: T.shadow, radius: T.shR, msaa: T.msaa, rays: T.rays, every: T.shN });
export class View {
  r!: THREE.WebGLRenderer; scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(70, 1, 0.12, 4800); ocean!: Ocean; sky!: Sky; terr: TerrainView[] = []; props!: PropsView; pipe!: Pipeline; parts = new Particles(); glows = new Glows(); weather!: Weather; reef!: Reef; sealife!: SeaLife; pals = new Pals(); isles!: Isles; deeps!: DeepsView; tale!: TaleView; soup!: SoupView; saga!: SagaView; jobs!: JobsView; fire!: Fireworks; /** how far your own small lamp reaches, times the usual */ torch = 1; life!: Life; /** Scenery modules, updated in this order every frame. */ private scenery: Scenery[] = []; private cx!: Ctx; gov!: Governor; under = false; inHold = 0; shake = 0; flash = 0; camY = 0; private dives: THREE.Mesh[] = []; ships = new Map<number, SV>(); private mobs = new Map<number, MV>(); private wrecks = new Wrecks(); private items = new Map<number, THREE.Mesh>(); chars = new Map<number, Character>(); private balls = new Map<number, { o: THREE.Mesh; v: THREE.Vector3; t: number; ghost: boolean }>(); /** traders and villagers */ folk!: Townsfolk; private digs: THREE.Mesh[] = []; private light = { x: 0, y: 0, z: 0, t: 0, r: 1, g: 1, b: 1 };  private doors: { m: THREE.Mesh; f: number }[] = []; private flares: { x: number; y: number; z: number; t: number }[] = []; private bubT = 0; cinema = false; private lanternN = 0; tackle = new Tackle(this); arc!: THREE.InstancedMesh; w = 1; h = 1;
  async init(canvas: HTMLCanvasElement, tier: number, progress: (p: number, s: string) => void, max = tier) {
    const wait = () => new Promise((r) => setTimeout(r, 0)); progress(0.05, 'Charting the sea'); await wait(); this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false, stencil: false }); this.r.outputColorSpace = THREE.LinearSRGBColorSpace; this.r.info.autoReset = true; this.r.setClearColor(0x1b3550);
    await wait(); buildWorld(); progress(0.35, 'Painting islands'); await wait(); initTextures(); if (!Pipeline.ok(this.r)) tier = 0; this.pipe = new Pipeline(this.r); setLook(lookOf(tier)); initMaterials(); const T = TIERS[tier]; this.ocean = new Ocean(T.front, T.rows); this.sky = new Sky(); this.props = new PropsView(); this.weather = new Weather(); this.reef = new Reef(); this.sealife = new SeaLife(); this.life = new Life(); this.isles = new Isles(); this.scenery = [this.reef, this.sealife, this.life, new Town(tier), new Spots(this.tackle), this.tackle, this.pals, this.isles, (this.deeps = new DeepsView()), (this.tale = new TaleView()), (this.soup = new SoupView()), (this.saga = new SagaView()), (this.jobs = new JobsView()), (this.fire = new Fireworks()), new Spray(), (this.hunt = new HuntView()), (this.legends = new LegendsView()), (this.pets = new PetsView()), (this.folk = new Townsfolk())]; for (let k = 0; k < islands.length; k++) { const i = islands[k], t = new TerrainView(i); this.terr.push(t); this.scene.add(t.group); if (k % 3 === 0) { progress(0.35 + (k / islands.length) * 0.5, 'Painting islands'); await wait(); } } this.dives = diveSites(); this.dives.forEach((m) => this.scene.add(m));
    this.scene.add(this.ocean.mesh, this.sky.group, this.props.group, this.weather.group, ...this.scenery.map((q) => q.group), this.spit.group, this.parts.mesh, this.glows.mesh, this.cam); this.makeBits(); this.fire.flash = (x, y, z, r, g, b, k) => this.flashAt(x, y, z, r, g, b, k); strangers(); merStranger(); this.gov = new Governor(tier, (t) => this.applyTier(t), () => { this.sized = false; }, max, (t) => this.ready(t)); this.ahead = new Ahead(this.r, this.scene, this.cam); this.rest = new Ahead(this.r, this.scene, this.cam); this.spare(); this.applyTier(tier); this.resize(); addEventListener('resize', () => this.resize()); progress(0.87, 'Sinking treasure'); await wait(); DeepsView.warm(tier); progress(0.9, 'Lighting lanterns'); await wait();
  }
  private surfN = 0; /** a new sharpness empties the canvas, so it waits until just before something is drawn */ private sized = true; /** the next quality level, and what is built after the start */ private ahead!: Ahead; private rest!: Ahead; private caught = false;
  /** A raider that never sails: it keeps the shaders and the cloth of all raiders, breaches and floods from being thrown away with the last one and made again with the next. */
  private spare() { const m = new ShipModel('cutter', GHOST); m.pose({ wheel: 0, sail: 1, trim: 0, anchor: 0, holes: 1, patched: 2, water: 0.5, belly: 1, aim: [] }); m.root.visible = m.root.matrixWorldAutoUpdate = false; this.scene.add(m.root); /* and a cloak nobody wears */ const c = new Cloak(1); c.group.visible = false; this.scene.add(c.group); }
  /** Asked by the governor until the level can be shown without a stop. */
  private ready(t: number) { const T = TIERS[t]; return this.ahead.ready(t, () => ({ look: lookOf(t), tex: T.tex === this.surfN ? 0 : T.tex, more: [() => this.sky.map.ahead(t, this.r), ...(T.hi ? [() => this.pipe.ahead(postOf(T))] : [])] })); }
  /** Shaders are made ready here while the game goes on, a few at a time. Plants, reef and animals are built in the first moments of the game: once all of them are there, whatever has not been drawn yet is made ready too. */
  private prepare(dt: number) {
    if (!this.ahead.idle || this.rest.idle) this.ahead.step(dt); else this.rest.step(dt);
    if (!this.caught && this.ahead.idle && !this.props.busy && !this.reef.busy && !this.sealife.busy) { this.caught = true; this.rest.drop(); this.rest.ready(this.gov.tier, () => ({ look: lookOf(this.gov.tier), tex: 0, more: [] })); }
  }
  applyTier(t: number): void { const T = TIERS[t]; if (T.hi && !this.pipe.on && !Pipeline.ok(this.r)) return this.applyTier(0); if (T.tex && this.surfN !== T.tex) { G.uSurf.value?.renderTarget?.dispose(); G.uSurf.value = this.ahead.take(T.tex) ?? makeSurf(this.r, T.tex); this.surfN = T.tex; } this.ahead.drop(); this.rest.drop(); this.caught = false; setPages(this.r, t); this.ocean.setQuality(T.front, T.rows, T.hq); setLook(lookOf(t)); for (const q of [this.weather, ...this.scenery]) q.setTier(t, T); this.pipe.configure(T.hi, postOf(T)); this.sky.setTier(t, T, this.r); this.props.density = T.density; this.props.lodD = T.lodD; this.props.maxD = T.maxD; this.props.invalidate(); this.parts.budget = T.parts; }
  resize() { const w = innerWidth, h = innerHeight; this.w = w; this.h = h; this.r.setPixelRatio(this.gov.px()); this.r.setSize(w, h, false); this.pipe.resize(w * this.gov.px(), h * this.gov.px()); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.sky.px = this.gov.px(); }
  private makeBits() {
    for (const k of [13, 14]) { const f = islands[k], q = f.fortPoint(0, 2), m = new THREE.Mesh(vaultDoor(), M.base); m.position.set(q.x, 9, q.z); m.rotation.y = f.buildings[0].yaw; this.scene.add(m); this.doors.push({ m, f: k }); }
    this.arc = new THREE.InstancedMesh(itemGeo('fuse')!, M.base, DOTS); this.arc.frustumCulled = false; this.arc.visible = false; this.scene.add(this.arc);
  }
  addBall(id: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, ghost: boolean) { const o = new THREE.Mesh(itemGeo(ghost ? 'ghostball' : 'ball')!, M.base); o.position.set(x, y, z); this.scene.add(o); this.balls.set(id, { o, v: new THREE.Vector3(vx, vy, vz), t: 0, ghost }); }
  endBall(id: number) { const b = this.balls.get(id); if (b) { b.o.removeFromParent(); this.balls.delete(id); } }
  flashAt(x: number, y: number, z: number, r = 1, g = 0.7, b = 0.35, k = 1) { Object.assign(this.light, { x, y, z, t: 0.16 * k, r, g, b }); }
  /** Something big happened here: everybody of the crew within r metres looks surprised. */
  startle(x: number, z: number, r: number) { for (const c of this.chars.values()) if (Math.hypot(c.root.getWorldPosition(W).x - x, W.z - z) < r) c.startle(); }
  /** Never right beside the camera: from there a bolt is only a white pole. */
  strike(x: number, z: number) { const c = this.cam.position, d = hyp(x - c.x, z - c.z), k = d < 80 ? 80 / Math.max(d, 1) : 1; this.weather.strike(c.x + (x - c.x) * k, c.z + (z - c.z) * k); }
  flare(x: number, y: number, z: number) { this.flares.push({ x, y, z, t: 0 }); }
  shipView(id: number) { return this.ships.get(id); }
  mobObj(id: number) { return this.mobs.get(id); }

  /** Bring meshes in line with the world. `skip` hides the local body in first person. */
  /** The whale that is close by, if there is one. */
  whale() { return this.sealife?.roam.seen('whale') ?? null; }
  sync(s: Scene3, dt: number, firstPerson: boolean) {
    const t = s.env.t, cam = this.cam.position;
    for (const [id, v] of this.ships) if (!s.ships.some((q) => q.id === id)) { v.m.root.removeFromParent(); v.m.dispose(); v.w.dispose(); this.ships.delete(id); this.hunt.drop(id); }
    for (const q of s.ships) {
      let v = this.ships.get(q.id); const key = q.kind + q.look.join() + q.team + (q.seed ?? ''); if (!v || v.key !== key) { if (v) { v.m.root.removeFromParent(); v.m.dispose(); } const m = new ShipModel(q.kind, paintOf(q.look, q.team), luckOf(q)); this.scene.add(m.root); const w = v?.w ?? new Wake(); this.scene.add(w.mesh); v = { m, w, key, kick: spec(q).cannons.map(() => 0), mat: new THREE.Matrix4(), spray: 0 }; this.ships.set(q.id, v); }
      const d = hyp(q.x - cam.x, q.z - cam.z); v.m.root.visible = d < 1100; v.w.mesh.visible = d < 260 && !this.under; v.m.root.position.set(q.x, q.y, q.z); v.m.root.rotation.set(q.pitch, q.yaw, q.roll, 'YXZ'); shipMat(q, v.mat); v.m.root.updateMatrixWorld(); if (d > 700) continue; if (q.feats) v.m.dress(q.feats); if (!q.team) this.hunt.aim(q, v.m.root, d, s.players, dt); const sp = spec(q); const aim = sp.cannons.map((c, i) => { v!.kick[i] = Math.max(0, v!.kick[i] - dt * 2.6); let yaw = 0, pitch = 0.05; for (const p of s.players.values()) if (p.space === q.id && p.st === 'c' + i) { yaw = clamp(wrapPi(p.yaw - (c.side > 0 ? -Math.PI / 2 : Math.PI / 2)), -0.62, 0.62); pitch = clamp(p.pitch, -0.14, 0.95); /* higher than it shoots: see player/flight.ts */ } return { yaw, pitch, kick: v!.kick[i] }; });
      const th = s.env.wind - q.yaw - q.trim * 0.75, eff = Math.max(0, Math.cos(th)); v.m.pose({ wheel: q.wheel, sail: q.sail, trim: q.trim, anchor: q.anchor, holes: q.holes, patched: q.patched, water: q.water, belly: 0.25 + eff * 0.9, aim, scars: q.scars, hoard: d < 40 ? this.hoard(s, q.id) : 0 }); if (v.w.mesh.visible) v.w.update(q, t, dt);
      if (d < 130 && q.v > 4 && !this.under) { v.spray += dt * (q.v - 3) * 1.4; while (v.spray > 1) { v.spray--; for (const a of [-1, 1]) { toWorld(q, a * 0.9, 0.2, -sp.L * 0.44, V); const rx = Math.cos(q.yaw) * a, rz = -Math.sin(q.yaw) * a; this.parts.bow(V.x, Math.max(V.y, waveHeight(V.x, V.z, t)), V.z, rx, rz, fx(q.yaw), fz(q.yaw), q.v); } } }
    }
    this.spit.update(dt, this.parts); this.hunt.items = s.items; this.syncChars(s, dt, firstPerson); this.syncMate(s, dt); this.syncHired(s, dt); this.pets.feed(s.players, s.meId, this.chars, s.ships, firstPerson); this.syncMobs(s, dt); this.syncItems(s, dt); this.syncBalls(dt, t);
    for (const d of this.doors) { const open = s.env.vault === 1 && s.env.fort === d.f; d.m.position.y = damp(d.m.position.y, open ? 4.2 : 9, 1.2, dt); } for (const f of [...this.flares]) { f.t += dt; f.y += dt * (f.t < 1.6 ? 34 : -2.4); if (Math.random() < dt * 40) this.parts.add(f.x, f.y, f.z, 0, -2, 0, 0.3, 0.9, 1, 0.45, 0.3, -0.9, 0.5); if (f.t > 9) this.flares.splice(this.flares.indexOf(f), 1); }
  }
  legends!: LegendsView; pets!: PetsView; readonly spit = new Spit(); hunt!: HuntView;
  /** How rich the ship looks inside, from what lies on board. */
  private hoard(s: Scene3, id: number) { let v = 0; for (const i of s.items) if (i.space === id && !i.holder) v += LOOT[i.k]?.value ?? 0; return 1 - Math.exp(-v / 700); }
  /** Jonah Marrow: null until somebody comes near enough to see him. */ jonah: Character | null = null;
  /** How long he has been waiting for his clothes: without them he is not himself, so he stays out of sight for a while. */ private bare = 0;
  private syncMate(s: Scene3, dt: number) {
    const d = s.mate, sh = d?.space ? s.ships.find((q) => q.id === d.space) : undefined; if (!d || (d.space && !sh) || d.y < -50) { if (this.jonah) this.jonah.root.visible = false; return; } if (sh) toWorld(sh, d.x, d.y, d.z, V); else V.set(d.x, d.y, d.z); const far = V.distanceTo(this.cam.position); if (far > 140 || (far > 90 && !this.jonah)) { if (this.jonah) this.jonah.root.visible = false; return; }
    const c = (this.jonah ??= (() => { const c = new Character([0, 0, 0, 0, 0, 0], personOf(JONAH)?.size ?? 1, '', JONAH); c.seed(3); this.scene.add(c.root); return c; })()); this.bare += dt; c.root.visible = c.dressed || this.bare > 15; c.root.position.copy(V); if (sh) upright(c.root, sh, d.yaw); else c.root.rotation.set(0, d.yaw, 0, 'YXZ'); c.hold(TOOL_ITEM[d.tool] ?? ''); c.via(d.x, d.z, d.yaw); c.regard = d.anim === 'helm' || d.anim === 'dig' || d.anim === 'cannon' ? false : null; c.update(dt, d.anim as never, d.sp, 0, sh ? sh.wheel : 0);
  }
  /** The hired crew. */ private hired = new Map<number, Character>();
  private syncHired(s: Scene3, dt: number) {
    const L = s.hired ?? [], sh = s.ships.find((q) => q.team === 0); for (const [n, c] of this.hired) if (!sh || !L.some((h) => h.n === n)) { c.dispose(); this.hired.delete(n); } if (!sh) return;
    for (const h of L) { toWorld(sh, h.x, h.y, h.z, V); const far = V.distanceTo(this.cam.position); let c = this.hired.get(h.n); if (far > 130 || (far > 80 && !c)) { if (c) c.root.visible = false; continue; } if (!c) { const name = CREW[h.n].name; c = new Character([0, 0, 0, 0, 0, 0], personOf(name)?.size ?? 1, '', name); c.seed(7 + h.n); this.scene.add(c.root); this.hired.set(h.n, c); }
      const bare = (c.root.userData.bare = (c.root.userData.bare ?? 0) + dt); c.root.visible = c.dressed || bare > 15; c.root.position.copy(V); upright(c.root, sh, h.yaw); c.hold(TOOL_ITEM[h.tool] ?? h.tool); c.via(h.x, h.z, h.yaw); c.regard = h.anim === 'cannon' || h.anim === 'dig' || h.anim === 'tally' ? false : null; c.update(dt, h.anim as never, h.sp, 0, 0); }
  }
  /** One of them says something. */ speak(n: number, sec: number) { this.hired.get(n)?.say(sec); }
  private syncChars(s: Scene3, dt: number, fp: boolean) { for (const [id, c] of this.chars) if (!s.players.has(id)) { c.dispose(); this.chars.delete(id); } for (const p of s.players.values()) { let c = this.chars.get(p.id); const k = p.look.slice(0, 12).join() + '/' + (p.look[14] ?? 0); if (c && c.root.name !== k) { c.dispose(); this.chars.delete(p.id); c = undefined; } if (!c) { c = new Character(p.look); c.root.name = k; this.chars.set(p.id, c); this.scene.add(c.root); } const vis = !(fp && p.id === s.meId); c.root.visible = vis; if (!vis) continue; c.wrap(cloakOf(p.look)); const sh = p.space ? s.ships.find((q) => q.id === p.space) : undefined; if (sh) { toWorld(sh, p.x, p.y, p.z, V); c.root.position.copy(V); upright(c.root, sh, p.yaw); } else { c.root.position.set(p.x, p.y, p.z); c.root.rotation.set(0, p.yaw, 0, 'YXZ'); const q = p.st === 'fin' ? this.pals.pose(p.id) : null; if (q) { c.root.rotation.set(q.pitch, q.yaw, q.roll, 'YXZ'); V.set(0, -SEAT, 0).applyEuler(c.root.rotation); c.root.position.set(q.x + V.x, q.y + V.y, q.z + V.z); } } const it = p.carry ? s.items.find((i) => i.id === p.carry) : undefined; c.hold(p.st === 'fin' ? '' : it ? it.k : p.tool.includes('.') ? p.tool : TOOL_ITEM[p.tool] ?? ''); c.via(p.x, p.z, p.yaw); c.update(dt, p.dead ? 'dead' : (p.anim as never), p.sp, p.pitch, sh ? sh.wheel : 0); } }
  private syncMobs(s: Scene3, dt: number) {
    Foe.ships = s.ships;
    const t = s.env.t; for (const [id, v] of this.mobs) if (!s.mobs.some((m) => m.id === id)) { if (v.ch && v.o.visible && v.o.position.distanceTo(this.cam.position) < 70) this.wrecks.take(v.ch, this.cam.position, ground, v.on ? this.ships.get(v.on)?.m.root : undefined); else { v.ch?.dispose(); v.mf?.dispose(); v.fo?.drop(); v.t?.dispose(); v.o.removeFromParent(); } this.mobs.delete(id); } this.wrecks.update(dt);
    const ks = s.ships.find((q) => q.team === 0); for (const m of s.mobs) { let v = this.mobs.get(m.id); if (!v) { if (m.type === 'd') { const reed = m.name === REED, ch = new Character(reed ? 5 : m.v, reed ? 1.08 : m.v === 4 ? 1.35 : 1); ch.hold(m.v === 3 ? 'pistol' : m.v === 4 ? 'shovel' : 'sword'); if (m.v === 4) { ch.hold(reed ? 'sword.dawn' : 'sword'); ch.wrap(reed ? MORNING_CLOAK : WRACK); } v = { ch, o: ch.root, st: '', y: m.y, pitch: 0, px: m.x, pz: m.z }; } else if (m.type === 't') { const tn = new Tentacle(); v = { t: tn, o: tn.mesh, st: '', y: 0, pitch: 0, px: 0, pz: 0 }; } else if (m.type === 'c') v = { o: crabMesh(), st: '', y: 0, pitch: 0, px: 0, pz: 0 }; else if (m.type === 'w') { const wh = new Whale(); v = { wh, o: wh.o, st: '', y: 0, pitch: 0, px: 0, pz: 0 }; } else if (m.type === 'k') v = { o: krakenMesh(), st: '', y: 0, pitch: 0, px: 0, pz: 0 }; else if (m.type === 'v') { const fo = new Foe(m.v, m.id); v = { fo, o: fo.o, st: '', y: 0, pitch: 0, px: 0, pz: 0 }; for (const q of fo.extra()) this.scene.add(q); } else if (m.type === 'f') { const mf = new Merfolk(m.v); v = { mf, o: mf.root, st: '', y: m.y, pitch: 0, px: m.x, pz: m.z }; } else { const g = new THREE.Group(), q = swimmer(sharkGeo(m.type === 'm'), m.type === 'm' ? 3.2 : 7, m.type === 'm' ? 0.13 : 0.17, 1.6, 0.9); q.scale.setScalar(m.type === 'm' ? 5 : 1.05); g.add(q); v = { o: g, st: '', y: m.y, pitch: 0, px: m.x, pz: m.z }; } v.o.traverse((q) => (q.castShadow = true)); this.scene.add(v.o); this.mobs.set(m.id, v); }
      const far = hyp(m.x - this.cam.position.x, m.z - this.cam.position.z) > 260 && !m.space; if (m.type === 't') { tentacle(m, ks, t, v.t!.p); v.t!.hurt.value = Math.max(0, v.t!.hurt.value - dt * 4); v.o.visible = m.t >= 0; if (m.st === 'rise' && v.st !== 'rise' && m.t >= 0) { const w = waveHeight(m.x, m.z, t); this.parts.splash(m.x, w, m.z, 3); sound.play('splash', m.x, w, m.z, 1.6); } if (m.t >= 0) v.st = m.st; if (Math.random() < dt * 3) this.parts.splash(m.x, waveHeight(m.x, m.z, t), m.z, 0.8); continue; }
      if (v.fo) { const d = Math.hypot(m.x - this.cam.position.x, m.z - this.cam.position.z), on = d < (m.v === 6 ? 420 : 170); v.o.visible = on; for (const q of v.fo.extra()) q.visible = on; if (on) v.fo.live(m, dt, t, this.parts, d); continue; }
      if (v.wh) { v.o.visible = true; v.wh.live(m, dt, t, this.parts, hyp(m.x - this.cam.position.x, m.z - this.cam.position.z) > 320); continue; }
      v.o.visible = !far; if (far) continue; const sh = m.space ? s.ships.find((q) => q.id === m.space) : undefined; if (v.ch) { const sp = m.sp ?? hyp(m.x - v.px, m.z - v.pz) / Math.max(dt, 0.001); v.px = m.x; v.pz = m.z; const up = m.st === 'rise' ? sat(m.t / 1.2) : 1; if (m.st === 'rise' && v.st !== 'rise') { this.parts.chips(m.x, m.y + 0.2, m.z, 12, 0.5, 0.4, 0.28); sound.play('rise', m.x, m.y, m.z); } if (m.st === 'hit' && v.st === 'wind') { v.ch.swing(); this.at(m, s, V); sound.play('swing', V.x, V.y, V.z); } if (m.st === 'stun' && v.st !== 'stun') v.ch.hurt(); v.st = m.st; if (m.st === 'stun' && Math.random() < dt * 14) { const a = t * 7; this.parts.spark(v.o.position.x + Math.cos(a) * 0.35, v.o.position.y + 1.95, v.o.position.z + Math.sin(a) * 0.35, 1, 1, 0.9, 0.4); } if (sh) { toWorld(sh, m.x, m.y, m.z, V); v.o.position.copy(V); upright(v.o, sh, m.yaw); } else { v.o.position.set(m.x, m.y - (1 - up) * 1.9, m.z); v.o.rotation.set(0, m.yaw, 0); } v.on = m.space; v.ch.wear(m.mhp ? 1 - m.hp / m.mhp : 0); v.ch.via(m.x, m.z, m.yaw); v.ch.update(dt, m.st === 'aim' ? 'aim' : m.st === 'wind' ? 'attack' : sp > 0.5 ? 'walk' : 'idle', Math.min(4, sp)); this.parts.budget > 0.5 && m.v === 4 && Math.random() < dt * 8 && this.parts.spark(v.o.position.x, v.o.position.y + 1.6, v.o.position.z, 1, 1, 0.5, 0.25); }
      else if (m.type === 'c') { v.o.position.set(m.x, m.y, m.z); v.o.rotation.y = m.yaw + 1.57; } else if (m.type === 'k') { v.o.position.set(m.x, m.y, m.z); v.o.rotation.y = m.yaw; v.o.rotation.x = Math.sin(t * 0.8) * 0.05; if (Math.random() < dt * 5) { const a = Math.random() * TAU, x = m.x + Math.cos(a) * 4, z = m.z + Math.sin(a) * 4; this.parts.splash(x, waveHeight(x, z, t), z, 1.1); } } else if (v.mf) v.mf.live(m, dt, s.players.values()); else { const vy = (m.y - v.y) / Math.max(dt, 0.001); v.y = m.y; v.pitch = damp(v.pitch, clamp(vy * 0.12, -0.6, 0.6), 4, dt); v.o.position.set(m.x, m.y, m.z); v.o.rotation.set(v.pitch, m.yaw, 0, 'YXZ'); if (m.type === 'm' && m.y > -3 && Math.random() < dt * 9) this.parts.splash(m.x, waveHeight(m.x, m.z, t), m.z, 0.9); } }
  }
  /** World position of a thing that may be standing on a ship. */
  at(p: { x: number; y: number; z: number; space: number }, s: Scene3, o: THREE.Vector3) { const q = p.space ? s.ships.find((k) => k.id === p.space) : undefined; return q ? toWorld(q, p.x, p.y, p.z, o) : o.set(p.x, p.y, p.z); }
  private syncItems(s: Scene3, dt: number) { const t = s.env.t, pot = s.items.find((i) => i.k === 'soup'); this.soup.steamAt = pot ? this.items.get(pot.id)?.position ?? null : null; for (const [id, o] of this.items) if (!s.items.some((i) => i.id === id)) { o.removeFromParent(); this.items.delete(id); } for (const i of s.items) { let o = this.items.get(i.id); let was = false; if (o && o.userData.k !== i.k) { was = true; o.removeFromParent(); this.items.delete(i.id); o = undefined; } if (!o) { const open = i.k.startsWith('open'), g = open ? null : itemGeo(i.k); if (!g && !open) continue; o = open ? openChest(+i.k[4]) : new THREE.Mesh(g!, M.base); if (open && !was) settled(o); o.userData.k = i.k; o.castShadow = true; o.rotation.order = 'YXZ'; this.scene.add(o); this.items.set(i.id, o); } o.visible = !i.holder; if (o.userData.lid) swing(o, dt); else if (!!i.bag !== !!o.children.length) { if (i.bag) { const q = new THREE.Mesh(itemGeo('airbag')!, M.base); q.castShadow = true; o.add(q); } else o.clear(); } if (i.holder) continue; if (i.space) { const q = s.ships.find((k) => k.id === i.space); if (!q) continue; toWorld(q, i.x, i.y, i.z, V); o.position.copy(V); o.rotation.set(q.pitch, q.yaw + i.yaw, q.roll); } else if (i.fl) { o.position.set(i.x, waveHeight(i.x, i.z, t) + 0.05, i.z); o.rotation.set(Math.sin(t * 1.3 + i.id) * 0.18, i.yaw, Math.cos(t * 1.1 + i.id) * 0.18); } else { o.position.set(i.x, i.y, i.z); o.rotation.set(0, i.yaw, 0); if (i.bag) { o.rotation.set(Math.sin(t * 2.1 + i.id) * 0.12, i.yaw + t * 0.3, Math.cos(t * 1.7) * 0.12); if (Math.random() < dt * 18) this.parts.add(i.x + (Math.random() - 0.5) * 0.4, i.y + 0.5, i.z + (Math.random() - 0.5) * 0.4, 0, 0.5, 0, 0.05, 1.4, 0.8, 0.96, 1, 0.5); } } const d = o.position.distanceTo(this.cam.position); o.visible = d < 320; if (i.fuse > 0 && Math.random() < dt * 36) this.parts.spark(o.position.x, o.position.y + 0.5, o.position.z, 1, 1, 0.7, 0.3); else if (d < 45 && Math.random() < dt * 0.7) this.parts.add(o.position.x + (Math.random() - 0.5) * 0.6, o.position.y + 0.35, o.position.z + (Math.random() - 0.5) * 0.6, 0, 0.35, 0, 0.08, 0.8, 1, 0.9, 0.55, -1, 0.05); } }
  private syncBalls(dt: number, t: number) { for (const [id, b] of this.balls) { b.t += dt; b.v.y -= BALL_G * dt; b.o.position.addScaledVector(b.v, dt); const p = b.o.position; if (b.t > 0.05 && Math.random() < dt * 55) this.parts.add(p.x, p.y, p.z, 0, 0.2, 0, 0.16, 0.5, b.ghost ? 0.5 : 0.85, b.ghost ? 1 : 0.85, b.ghost ? 0.7 : 0.85, b.ghost ? -0.6 : 0.35, 0.5); if (b.t > 7 || p.y < waveHeight(p.x, p.z, t) - 1.5) { b.o.removeFromParent(); this.balls.delete(id); } } }
  mark(x: number, y: number, z: number, ok: boolean) { const m = new THREE.Mesh(itemGeo('dirt')!, M.base); m.position.set(x, y - 0.06, z); m.scale.setScalar(ok ? 1.2 : 0.8); this.scene.add(m); this.digs.push(m); if (this.digs.length > 16) this.digs.shift()!.removeFromParent(); }

  /** Sky, sea, lights and everything that depends on where the camera ended up. */
  private aside = 0;
  /** While a card covers one side of the screen, the picture slides over, so that whoever is talking can be seen. */
  lean(on: boolean, dt: number) {
    const was = this.aside; this.aside = damp(was, on ? 1 : 0, 7, dt); if (this.aside < 0.002 && !on) { this.aside = 0; if (was) this.cam.clearViewOffset(); return; }
    const w = this.w, h = this.h, k = this.aside; if (w > h) this.cam.setViewOffset(w, h, w * 0.23 * k, 0, w, h); else this.cam.setViewOffset(w, h, 0, h * 0.2 * k, w, h);
  }
  render(s: Scene3, dt: number, yaw: number) {
    const e = s.env, c = this.cam.position, t = e.t; this.cam.updateMatrixWorld(); const wh = waveHeight(c.x, c.z, t), own = s.ships; let dry = false; this.camY = c.y - wh;
    let best: [number, ShipS][] = []; for (const q of own) { const d = hyp(q.x - c.x, q.z - c.z); best.push([d, q]); } best.sort((a, b) => a[0] - b[0]); for (let i = 0; i < 2; i++) { const q = best[i]?.[1], d = best[i]?.[0] ?? 999; const D = G.uHD.value[i]; if (!q || d > 90 || q.sink > 0.25) { D.set(0, 1, 0, 0); continue; } const sp = spec(q); G.uHI.value[i].copy(this.ships.get(q.id)!.mat).invert(); D.set(sp.B / 2, sp.L / 2, sp.deckY + 0.2, sp.draft); V.copy(c).applyMatrix4(G.uHI.value[i]); if (Math.abs(V.x) < sp.B / 2 && Math.abs(V.z) < sp.L / 2 && V.y > sp.holdY - 0.3 + q.water * (sp.deckY - sp.holdY)) dry = true; if (i === 0) this.inHold = damp(this.inHold, dry && V.y < sp.deckY + 0.3 ? 1 : 0, 5, dt); }
    this.under = c.y < wh - 0.02 && !dry && ground(c.x, c.z) < 0.5; G.uCam.value.copy(c); G.uWind.value.set(fx(e.wind), e.windF * 0.8 + e.storm * 0.8, fz(e.wind)); const st = stormAt(c.x, c.z); this.sky.update(c, e.day, t, st, e.fog, this.under, -c.y + wh); if (e.ink > 0.01) { const k = e.ink * 0.45 * (1 - sat((hyp(c.x - e.inkX, c.z - e.inkZ) - 60) / 120)); G.uSkyTop.value.lerp(new THREE.Color(0.12, 0.08, 0.2), k); G.uFogCol.value.lerp(new THREE.Color(0.3, 0.22, 0.36), k); G.uFogSun.value.lerp(new THREE.Color(0.5, 0.32, 0.4), k); } this.ocean.ink.set(e.inkX, e.inkZ, 75, e.ink);
    applyMood(c.x, c.z, this.sky.night, st, this.under);
    if (this.inHold > 0.01) { G.uSunCol.value.multiplyScalar(1 - this.inHold * 0.82); G.uAmbSky.value.multiplyScalar(1 - this.inHold * 0.35); } this.flash = Math.max(0, this.flash - dt * 5); G.uFlash.value = Math.max(this.flash, this.weather.flash) * (0.6 + 0.4 * Math.sin(t * 60));
    const T = TIERS[this.gov.tier], isl = nearestIsland(c.x, c.z); this.cam.getWorldDirection(V); const X = (this.cx ??= { cam: c, parts: this.parts, ground } as Ctx); Object.assign(X, { yaw, pitch: Math.asin(clamp(V.y, -1, 1)), fov: 2 * Math.atan(Math.tan(this.cam.fov * (Math.PI / 360)) * this.cam.aspect), dt, t, env: e, day: ((e.day % 1) + 1) % 1, night: this.sky.night, storm: st, under: this.under, depth: wh - c.y, isl, shore: hyp(isl.x - c.x, isl.z - c.z) - isl.r, tier: this.gov.tier, T, ships: s.ships, mobs: s.mobs });
    for (const v of this.terr) v.update(c.x, c.z, T.near, this.under); this.dives.forEach((m, i) => (m.visible = hyp(DIVES[i].x - c.x, DIVES[i].z - c.z) < (this.under ? 110 : 60))); this.props.update(c.x, c.z, this.under ? -1 : Math.max(0, c.y), yaw, this.cam.fov * (Math.PI / 180) * this.cam.aspect); this.weather.update(X, this.inHold); for (const q of this.scenery) q.update(X); this.ocean.update(this.cam, yaw, t); this.lights(s, dt); this.parts.update(dt);
    if (this.under) { this.bubT -= dt; if (this.bubT < 0) { this.bubT = 0.13; const a = Math.random() * TAU, d = 2 + Math.random() * 9; this.parts.add(c.x + Math.cos(a) * d, c.y - 3 + Math.random() * 5, c.z + Math.sin(a) * d, 0, 0.25, 0, 0.025, 4, 0.7, 0.95, 1, 0.5, 0, 0); } for (const d of DIVES) if (hyp(d.x - c.x, d.z - c.z) < 60) for (let i = 0; i < 2; i++) if (Math.random() < dt * 14) { const q = ventAt(d, i); this.parts.add(q.x + (Math.random() - 0.5) * 0.5, d.floor + 0.3, q.z + (Math.random() - 0.5) * 0.5, 0, 2 + Math.random(), 0, 0.025 + Math.random() * 0.045, 3.5, 0.6, 0.95, 1, 0.45, 0.012, -0.3); } }
    if (this.gov.blind) return; // the last picture stays for a moment
    if (!this.sized) { this.sized = true; this.resize(); } this.prepare(dt);
    this.sky.prepare(this.r);
    this.ocean.stir(this.r, this.cam, this.pipe.on);
    this.pipe.render(this.scene, this.cam, this.under, this.ships.get(s.players.get(s.meId)?.space ?? 0)?.mat ?? null);
  }
  private lights(s: Scene3, dt: number) {
    const g = this.glows, c = this.cam.position, n = this.sky.night, L = G.uLp.value, C = G.uLc.value, e = s.env; g.begin(); const cand: [number, number, number, number, number, number, number, number, number][] = []; for (const [x, y, z, R, a, b, h] of [...this.tale.lamps, ...this.soup.lamps, ...this.saga.lamps, ...this.jobs.lamps]) cand.push([(x - c.x) ** 2 + (y - c.y) ** 2 + (z - c.z) ** 2, x, y, z, R, a, b, h, 0]); for (const [x, y, z] of this.deeps.lamps) cand.push([(x - c.x) ** 2 + (y - c.y) ** 2 + (z - c.z) ** 2, x, y, z, 11, 1.5, 1.02, 0.36, 0]); const k = 0.35 + n * 0.95; const add = (x: number, y: number, z: number, R: number, r: number, gg: number, b: number, size: number) => { const d = (x - c.x) ** 2 + (y - c.y) ** 2 + (z - c.z) ** 2; cand.push([d, x, y, z, R, r, gg, b, size]); if (d < 360 * 360) g.put(x, y, z, size * (1 + Math.sqrt(d) * 0.004), r * 0.5 * k, gg * 0.5 * k, b * 0.5 * k); };
    for (const q of s.ships) { if (q.sink > 0.4 || hyp(q.x - c.x, q.z - c.z) > 420) continue; const sp = spec(q), v = this.ships.get(q.id); if (!v) continue; const gh = q.team === 1, r = gh ? 0.45 : 1, gg = gh ? 1 : 0.72, b = gh ? 0.7 : 0.34; V.set(sp.lantern.x, sp.lantern.y, sp.lantern.z).applyMatrix4(v.mat); add(V.x, V.y, V.z, 15, r * (0.25 + n), gg * (0.25 + n), b * (0.25 + n), 1.3); if (this.inHold > 0.1 && hyp(q.x - c.x, q.z - c.z) < 20) { V.set(0, sp.deckY - 0.5, sp.hatch.z0 - 1.6).applyMatrix4(v.mat); add(V.x, V.y, V.z, 9, 1 * this.inHold, 0.66 * this.inHold, 0.34 * this.inHold, 0.5); V.set(0, sp.deckY - 0.1, sp.zq + 2).applyMatrix4(v.mat); cand.push([0, V.x, V.y, V.z, 8, 0.9 * this.inHold, 0.6 * this.inHold, 0.35 * this.inHold, 0]); } V.set(0, sp.masts[0].h + 0.16, sp.masts[0].z).applyMatrix4(v.mat); g.put(V.x, V.y, V.z, 0.8, r * 0.4 * k, gg * 0.4 * k, b * 0.4 * k); }
    for (const i of islands) { const d = hyp(i.x - c.x, i.z - c.z); if (d < 420 && !this.under) for (const l of i.lanterns) { const gr = i.type === 'fort';  if (l.c) { const q = (l.day ?? 0.15) + n; add(l.x, l.y, l.z, l.r ?? 12, l.c[0] * q, l.c[1] * q, l.c[2] * q, l.size ?? 1.2); continue; } const w = (0.15 + n) * (l.p ?? 1); add(l.x, l.y, l.z, gr ? 14 : 12, (gr ? 0.4 : 1) * w, (gr ? 1 : 0.7) * w, (gr ? 0.65 : 0.32) * w, gr ? (l.p ? 1.3 : 2.6) : 1.2); } if (i.type === 'volcano' && d < 1300) g.put(i.x, 30, i.z, 26, 0.5 * (0.4 + n), 0.17 * (0.4 + n), 0.05); if (i.type === 'fort' && e.fort === i.id && !e.vault && !this.under) { const q = i.fortPoint(0, 8); g.put(q.x, 30.3, q.z, 9 + Math.sin(e.t * 2) + d * 0.02, 0.3, 0.95, 0.55); for (let h = 0; h < 5; h++) g.put(q.x, 50 + h * 26, q.z, 15 + h * 2, 0.07, 0.24, 0.14); } }
    for (const m of s.mobs) { const v = this.mobs.get(m.id); if (!v?.o.visible) continue; if (v.mf && n > 0.05) { const k = v.mf.lamp(V) * n; cand.push([V.distanceToSquared(c), V.x, V.y, V.z, 6, 0.16 * k, 0.5 * k, 0.44 * k, 0]); } if (m.type !== 'd') continue; const p = v.o.position; const hot = m.v === 4, w = 0.24 + 0.34 * n; add(p.x, p.y + (hot ? 1.34 : 0.99), p.z, 5, (hot ? 1 : 0.4) * w, (hot ? 0.5 : 1) * w, (hot ? 0.3 : 0.65) * w, hot ? 0.52 : 0.33); /* a halo round the lantern; the wood is lit by the lantern itself */ } for (const i of s.items) { if (i.holder) continue; const o = this.items.get(i.id); if (!o?.visible) continue; const p = o.position; if (i.k === 'core') add(p.x, p.y, p.z, 4, 0.35, 0.9, 0.55, 0.5); else if (i.k === 'bosscore') add(p.x, p.y, p.z, 5, 1, 0.5, 0.3, 0.7); else if (i.k === 'chest4' || i.k === 'pearl') add(p.x, p.y, p.z, 5, 0.6, 0.9, 0.8, 0.8); else if (i.fl) g.put(p.x, p.y + 0.5, p.z, 0.7, 0.28, 0.2, 0.08); } for (const f of this.flares) add(f.x, f.y, f.z, 60, 1.6, 0.6, 0.4, 7);
    const l = this.light; if (l.t > 0) { l.t -= dt; cand.push([-1, l.x, l.y, l.z, 18, l.r * 3, l.g * 3, l.b * 3, 0]); } const pn = n * (this.under ? 0.8 : 0.34); if (pn > 0.05) cand.push([1, c.x + fx(0) * 0.2, c.y + 0.3, c.z, 8 * this.torch, pn * this.torch, pn * 0.75 * this.torch, pn * 0.45 * this.torch, 0]); cand.sort((a, b) => a[0] - b[0]); for (let i = 0; i < 4; i++) { const q = cand[i]; if (!q || q[0] > 70 * 70) { L[i].set(0, -999, 0, 1); C[i].set(0, 0, 0); } else { const fl = 0.94 + 0.06 * Math.sin(e.t * 9 + i * 2); L[i].set(q[1], q[2], q[3], q[4]); C[i].set(q[5] * fl * 1.5, q[6] * fl * 1.5, q[7] * fl * 1.5); } } g.end(); this.lanternN = cand.length;
  }
  /** Dots showing where a shot will land. */
  showArc(pos: THREE.Vector3 | null, dir?: THREE.Vector3, v = 62, pull = BALL_G) { const a = this.arc; a.visible = !!pos; if (!pos || !dir) return; const m = new THREE.Matrix4(); a.count = arc(pos, dir, v, pull, this.cx?.t ?? 0, (i, x, y, z) => { const k = 0.91 + i * 0.16; a.setMatrixAt(i, m.compose(V.set(x, y, z), Q.identity(), W.set(k, k, k))); }); a.instanceMatrix.needsUpdate = true; }
}
export const TOOL_ITEM: Record<string, string> = { sword: 'sword', pistol: 'pistol', scatter: 'scatter', shovel: 'shovel', spyglass: 'spyglass', box: 'squeezebox', rod: 'rod', fruit: 'fruit', bucket: 'bucket', plank: 'plank' };
/** Two air vents beside every dive site. */
export const ventAt = (d: { x: number; z: number; yaw: number }, i: number) => ({ x: d.x + Math.cos(d.yaw + (i ? 2.6 : -0.6)) * (i ? 7 : 6), z: d.z + Math.sin(d.yaw + (i ? 2.6 : -0.6)) * (i ? 7 : 6) });
import { GB } from './geo';
