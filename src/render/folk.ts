import * as THREE from 'three';
import { Character } from './character';
import type { Ctx, Scenery } from './ctx';
import { itemGeo } from './items';
import { M } from './materials';
import { NEIGHBOURS, personOf } from './people/folk';
import type { Post } from '../sim/solid';
import type { Role } from './sailor';
import { damp, hyp, TAU, wrapPi } from '../core/math';
import { houseAngle } from '../world/village';
import { Island, islands } from '../world/world';

/**
 * The people of the havens, each with something to do: seven traders at their work, and a dozen neighbours who sit by the
 * fire, mend, sweep, fish, doze and gossip. Nobody here matters to the rules of the game, so every player may see a
 * slightly different moment of the same village.
 *
 * Spots come from the village plan (world/village.ts), people and clothes from people/folk.ts, movements from people/habits.ts.
 */
interface Talk { /** who speaks, -1: a pause */ who: number; t: number; of: Soul[]; }
interface Soul {
  id: number; who: string; role: Role; x: number; y: number; z: number; yaw: number; job: string; tool: string; meet: string; /** height of the seat, 0 = on their feet */ seat: number;
  c: Character | null; d: number; /** time since the last frame this one was moved in */ due: number; /** seconds of greeting left, and until the next one */ hail: number; rest: number; /** seconds of talk with the player left */ speak: number; near: boolean;
  talk?: Talk; /** round of a sweeper */ round?: { p: { x: number; z: number }[]; i: number; t: number }; v: number; /** the face this one looks at */ at: THREE.Vector3;
}
/** How many neighbours are out, by quality level. */
const OUT = [6, 9, 12, 12], SIGHT = 75;

/** Where the neighbours of a haven are, most important first. Whoever's seat is not in the plan of the village stays at home. */
export function spots(h: Island): Partial<Soul>[] {
  const all = (k: string) => h.decor.filter((d) => d.k === k), S: Partial<Soul>[] = [], P = h.plaza, D = h.dock, A0 = Math.atan2(D.dz, D.dx);
  type Place = { x: number; y: number; z: number; yaw: number }; const home = new Set<Partial<Soul>>();
  const at = (d: Place | undefined, lx: number, lz: number, face: number, o: Partial<Soul> = {}) => { if (!d || !Number.isFinite(d.x + d.y + d.z)) { const s = { who: NEIGHBOURS[S.length] }; home.add(s); S.push(s); return; } const c = Math.cos(d.yaw), s = Math.sin(d.yaw); S.push({ who: NEIGHBOURS[S.length], x: d.x + lx * c + lz * s, y: d.y, z: d.z - lx * s + lz * c, yaw: d.yaw + face, seat: 0, ...o }); };
  const chat = (n: number[]) => { const talk: Talk = { who: -1, t: 1 + n[0], of: [] }; for (const k of n) if (!home.has(S[k])) { S[k].talk = talk; talk.of.push(S[k] as Soul); } if (talk.of.length === 1) talk.of.pop()!.talk = undefined; };
  const logs = all('log'), bench = all('bench'), table = all('table')[0], rack = all('netrack')[0], end = all('pbench')[0], bed = all('hammock')[0], boat = all('boatwork')[0];
  // three by the fire: music, a story, somebody who has heard it before
  at(logs[1], -0.34, 0.02, 0, { seat: 0.43 }); at(logs[1], 0.44, 0.02, 0.15, { seat: 0.43 }); at(logs[0], 0.1, 0.02, 0, { seat: 0.43 }); chat([1, 2]);
  at(bench[h.id % 3 ? 0 : 2], -0.38, 0, 0, { seat: 0.47 }); // the end without the potted palm, and not the bench of the cat (life/ground.ts)
  const v = table?.v ?? 0; { const a = 3.6; at(table, Math.cos(a + v) * 0.98, Math.sin(a + v) * 0.98, Math.PI / 2 - a - v); } // standing at the tavern's table
  at(rack, 0.75, -1.25, 0.25, { seat: 0.42 }); if (rack) S[5].y = h.height(S[5].x!, S[5].z!);
  { const p = [A0 + 0.95, A0 + 1.75, A0 + 1.3].map((a, i) => ({ x: P.x + Math.cos(a) * (6.8 + i * 1.4), z: P.z + Math.sin(a) * (6.8 + i * 1.4) })); at({ x: p[0].x, y: table?.y ?? h.height(p[0].x, p[0].z), z: p[0].z, yaw: 0 }, 0, 0, houseAngle(A0, 1), { round: { p, i: 0, t: 14 } }); }
  at(end && { ...end, yaw: Math.atan2(-D.dx, -D.dz) }, -0.3, 0, 0, { seat: 0.47 });
  for (const i of [0, 1]) { const a = (i / 4) * TAU + v; at(table, Math.cos(a), Math.sin(a), Math.PI / 2 - a, { seat: 0.46 }); } chat([4, 8, 9]);
  at(bed, 0.2, 0, -Math.PI / 2, { seat: 0.79 }); // head on the pillow
  at(boat, -1.2, 0.2, -Math.PI / 2); if (boat) S[11].y = h.height(S[11].x!, S[11].z!);
  return S.filter((s) => !home.has(s));
}

/** Shadow on or off. Whatever has cast one once is on the layer of the shadow pass (post.ts), and would be drawn there in full if it stayed on it. */
const cast = (m: THREE.Mesh, on: boolean) => { m.castShadow = on; if (!on) m.layers.disable(1); };

export class Townsfolk implements Scenery {
  group = new THREE.Group(); private havens: { h: Island; all: Soul[]; seats: THREE.Object3D[] }[] = []; private out = 12; private slow = false;
  constructor() {
    let n = 0; for (const h of islands) if (h.type === 'haven') {
      const k = n++, tag = k ? '#' + k : '', all: Soul[] = [], soul = (o: Partial<Soul>): Soul => { const p = personOf(o.who!), s = Object.assign(o, { c: null, d: 1e9, due: 0, hail: 0, rest: 0, speak: 0, near: false, v: 0, at: new THREE.Vector3(), seat: o.seat ?? 0, job: p?.job ?? 'idle', tool: p?.tool ?? '', meet: p?.meet ?? '' }) as Soul; all.push(s); return s; };
      for (const q of h.npcs) { const hut = q.role !== 'harbour', f = hut ? (q.role === 'keeper' ? 0.74 : 0.66) : 0, e = q.role === 'lamplighter' || q.role === 'outfitter' ? 0.3 : 0; // where the goods on the counter leave a gap
        soul({ id: q.id, who: q.name, role: q.role, x: q.x - Math.sin(q.yaw) * f + Math.cos(q.yaw) * e, y: q.y, z: q.z - Math.cos(q.yaw) * f - Math.sin(q.yaw) * e, yaw: q.yaw }); } // up to the counter: world.ts has them in the middle of the shop
      for (const [i, s] of spots(h).entries()) { s.id = h.id * 10 + 100 + i; s.role = ''; soul(s); s.who += tag; }
      const seats: THREE.Object3D[] = []; for (const m of all) if (m.job === 'mend') { const tub = new THREE.Mesh(itemGeo('tub')!, M.base); tub.position.set(m.x, m.y, m.z); tub.castShadow = true; tub.visible = false; this.group.add(tub); seats.push(tub); } this.havens.push({ h, all, seats });
    }
  }
  setTier(t: number) { this.out = OUT[t] ?? 12; this.slow = t < 2; }
  /** The player talks to trader `id`, or has gone (0 seconds). */
  speak(id: number, seconds = 4) { for (const v of this.havens) for (const s of v.all) if (s.role && s.id === id) s.speak = seconds; }

  update(c: Ctx) {
    for (const { h, all, seats } of this.havens) {
      const near = !c.under && hyp(c.cam.x - h.plaza.x, c.cam.z - h.plaza.z) < 190; for (const q of seats) q.visible = near; let made = false, i = 0;
      for (const s of all) {
        const on = near && (!!s.role || i++ < this.out); s.d = on ? Math.hypot(c.cam.x - s.x, c.cam.y - s.y - 1.4, c.cam.z - s.z) : 1e9;
        if (s.d > SIGHT) { if (s.c) s.c.root.visible = false; continue; }
        if (!s.c) { if (made) continue; made = true; s.c = this.make(s); } // one a frame, so that nobody notices
        s.c.root.visible = true; s.due += c.dt; const back = s.d > 5 && (s.x - c.cam.x) * Math.sin(c.yaw) + (s.z - c.cam.z) * Math.cos(c.yaw) > 1, wait = back ? 0.25 : s.d > 45 ? 0.1 : s.d > 26 ? 0.05 : s.d > 12 && this.slow ? 0.03 : 0; /* behind the camera and far away fewer steps will do */ if (s.due < wait) continue; const dt = s.due; s.due = 0; this.live(s, dt, c);
      }
      if (near) for (const s of all) if (s.talk?.of[0] === s) this.gossip(s.talk, c.dt);
    }
  }
  private make(s: Soul) { const p = personOf(s.who), c = new Character([0, 0, 0, 0, 0, 0], p?.size ?? 1, s.role, s.who); c.seed(s.id); c.root.position.set(s.x, s.y, s.z); c.root.rotation.y = s.yaw; c.hold(s.tool); this.group.add(c.root); return c; }

  /** Everybody near a place, for whoever would walk into them. */
  posts(x: number, z: number, r: number, out: Post[]) { for (const { h, all } of this.havens) { if (hyp(x - h.plaza.x, z - h.plaza.z) > 190) continue; for (const s of all) if (s.c?.root.visible && hyp(s.x - x, s.z - z) < r) out.push({ x: s.x, y: s.y, z: s.z, r: 0.32, h: 1.7, soft: s.round ? 'n' + s.id : undefined }); } }

  /** One person, one frame. */
  private live(s: Soul, dt: number, x: Ctx) {
    const c = s.c!, trade = !!s.role, asleep = s.job === 'snooze'; s.hail -= dt; s.rest -= dt; s.speak -= dt;
    // somebody comes along
    const close = s.d < (trade ? 3.6 : 3.2), met = s.d < 6 && !asleep; if (met && !s.near && s.rest < 0) { s.hail = 1.9; s.rest = 45; c.say(1.3); } s.near = s.d < 9 && (s.near || met);
    const busy = s.round && this.sweep(s, dt); let act = s.job, hold = s.tool, v = 0;
    if (busy) { act = 'idle'; v = s.v; }
    else if (trade && (close || s.speak > 0)) { act = s.role === 'harbour' ? 'tally' : 'chat'; hold = s.meet; }
    if (s.hail > 0.25 && !busy) { const free = !s.tool || s.tool === 'mug' || trade || s.job === 'sweep' || s.job === 'paint'; if (free) { act = s.seat ? 'hail' : 'wave'; if (trade) hold = s.meet; } }
    if (s.speak > 0) c.say(0.3);
    // where to look: at the player who comes close, at the one who talks, or at the work
    const T = s.talk, mate = T ? T.of[T.who] ?? null : null, glance = Math.sin(x.t * 0.55 + s.id) > -0.3; if (trade || s.hail > 0 || s.speak > 0) c.regard = null; else if (s.d < 3.6 && glance) c.regard = null; else if (T && mate) { const o = mate === s ? T.of[(T.who + 1) % T.of.length] : mate; c.regard = o === s ? false : s.at.set(o.x, o.y + (o.seat ? o.seat + 0.78 : 1.6), o.z); } else c.regard = false;
    c.hold(hold); c.update(dt, act, v, 0, s.seat); cast(c.mesh, s.d < 24); if (c.held) { c.held.visible &&= s.d < 32; cast(c.held, s.d < 12); }
  }
  /** A sweeper does a corner of the square, then walks on to the next. Returns true on the way. */
  private sweep(s: Soul, dt: number) {
    const R = s.round!, p = R.p[R.i], dx = p.x - s.x, dz = p.z - s.z, d = hyp(dx, dz), r = s.c!.root; if (d < 0.25) { s.v = 0; R.t -= dt; if (R.t < 0) { R.t = 16 + (s.id % 7) * 2; R.i = (R.i + 1) % R.p.length; } return false; }
    const want = Math.atan2(-dx, -dz), e = wrapPi(want - r.rotation.y); r.rotation.y += e * (1 - Math.exp(-4 * dt)); s.v = damp(s.v, Math.abs(e) > 1 ? 0.1 : Math.min(0.95, d * 1.5 + 0.2), 4, dt); s.x -= Math.sin(r.rotation.y) * s.v * dt; s.z -= Math.cos(r.rotation.y) * s.v * dt; r.position.x = s.x; r.position.z = s.z; return true;
  }
  /** One talks, the others listen; then the next, and now and then nobody. */
  private gossip(T: Talk, dt: number) { T.t -= dt; if (T.t < 0) { const n = T.of.length, was = T.who; T.who = was >= 0 && Math.random() < 0.3 ? -1 : (Math.max(was, 0) + 1 + Math.floor(Math.random() * (n - 1))) % n; T.t = T.who < 0 ? 0.8 + Math.random() * 2.5 : 2 + Math.random() * 3.5; } const s = T.of[T.who]; if (s?.c && s.hail < 0) s.c.say(0.3); }
}
