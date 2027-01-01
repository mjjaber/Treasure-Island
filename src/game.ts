import * as THREE from 'three';
import { Act, Env, Ev, Item, Mob, MobType, PlayerS, SAYS, ShipS, spec, Voyage, level, Fac } from './sim/types';
import { Sim, syncDoors } from './sim/sim';
import { toWorld } from './sim/shipmath';
import { FOES } from './sim/foes';
import { Pets } from './player/pets';
import { Powers } from './player/powers';
import { Link, MAX_CREW, Net, newCode, PROTO } from './net/net';
import { Player } from './player/player';
import { Hands } from './player/hands';
import { Input } from './core/input';
import { Hud } from './ui/hud';
import { View, Scene3 } from './render/view';
import { sound } from './core/audio';
import type { Mood } from './core/music';
import { adrift, holdText, loose, paces } from './player/guide';
import { save, store } from './core/save';
import { clash, freshen, turned } from './core/fresh';
import { clamp, damp, dampAngle, fx, fz, hyp, r2, r3, wrapPi, yawTo } from './core/math';
import { ground, Island, islandAt, islands, Npc } from './world/world';
import { showerAt } from './render/sky';
import { setStorm, stormAt, waveHeight } from './world/waves';
import { followShip, offsets } from './sim/buoy';
import { DIVES } from './world/layout';
import { LOOT } from './render/items';
import { SPECIES } from './world/fish';
import { drawVoyage } from './ui/chart';
import { Menus } from './ui/menus';
import { packLine } from './player/fishing';
import { packCreel, spots, unpackCreel } from './world/angling';
import { Explore } from './player/explore';
import { Salvage } from './player/salvage';
import { Steps } from './player/steps';
import { Undersea } from './player/undersea';
import { Friends } from './player/folk';
import { Beasts } from './player/beasts';
import { Tale } from './player/tales';
import { memo, recall } from './player/deeds';
import { Logbook } from './player/logbook';
import { ISLES } from './world/isle';
import { floats } from './player/harbour';
import { hello, knock, pose, sailorLook, text } from './sim/door';
import { praise } from './sim/levels';

const V = new THREE.Vector3(), W = new THREE.Vector3(); const LOCK = new Set(['scatter']), OPEN = new Set<string>();
export type Mode = 'title' | 'play';
interface Hint { t: string; k: string; n: number; }
const HINTS: Record<string, Hint> = {
  move: { t: 'Left thumb walks, right thumb looks around.', k: 'WASD to walk, mouse to look, Space to jump.', n: 1 },
  harp: { t: 'Drag to aim, then fire. The line pulls in whatever floats.', k: 'Aim and fire. The line pulls in whatever floats. R cuts it.', n: 3 },
  hauled: { t: 'It runs, and we go with it! Keep the guns on it. An anchor tires it faster, but the line wears.', k: 'It runs, and we go with it! Keep the guns on it. An anchor tires it faster, but the line wears.', n: 3 },
  aloft: { t: 'Hit it while it is in the air. It counts double.', k: 'Hit it while it is in the air. It counts double.', n: 2 },
  mercy: { t: 'Leave your post to let it go. Or fire, and end it.', k: 'Leave your post to let it go. Or fire, and end it.', n: 9 },
  perch: { t: 'A bird is waiting on a perch nearby. Walk up to it.', k: 'A bird is waiting on a perch nearby. Walk up to it.', n: 2 },
  bird: { t: 'It rides on your shoulder now, and your crew can see it. All your birds are in the menu.', k: 'It rides on your shoulder now, and your crew can see it. All your birds are in the menu.', n: 2 },
  arms: { t: 'Tap the same tool again to change between the ones you own. The armoury is in the menu.', k: 'Press the same number again to change between the ones you own. The armoury is in the menu.', n: 2 },
  fence: { t: 'Keep tapping for a chain of strokes. Hold the shield to raise your blade.', k: 'Keep clicking for a chain of strokes. Hold the right mouse button to raise your blade.', n: 2 },
  riposte: { t: 'Parried! Strike now, it hurts twice as much.', k: 'Parried! Strike now, it hurts twice as much.', n: 2 },
  run: { t: 'In a hurry? Push the left thumb past the ring to run.', k: 'In a hurry? Hold Shift to run.', n: 2 },
  aboard: { t: 'Your ship. The wheel is at the back, sails by the mast, anchor at the front.', k: 'Your ship. The wheel is at the back, sails by the mast, anchor at the front.', n: 1 },
  helm: { t: 'Left thumb steers. More sail is faster. Less sail and Anchor bring her to a stop.', k: 'A and D steer. W lets out sail, S hauls it up. Space drops the anchor.', n: 2 },
  sails: { t: 'Push up for more sail. Left and right turn the yards to catch the wind.', k: 'W and S set the sail. A and D turn the yards to catch the wind.', n: 1 },
  barrel: { t: 'Point the barrel where you want to go, then fire yourself.', k: 'Aim where you want to go, then click to fire yourself. R climbs out.', n: 2 },
  cannon: { t: 'Drag to aim. The dots show where the shot will land.', k: 'Aim with the mouse. The dots show where the shot will land. R climbs into the barrel.', n: 2 },
  anchor: { t: 'The anchor is down. Hold the anchor button to raise it.', k: 'The anchor is down. Hold Space to raise it.', n: 2 },
  swim: { t: 'Look down and push forward to dive.', k: 'Look down and press W to dive. Space swims up.', n: 2 },
  air: { t: 'Running out of breath. Surface, or swim through a bubble vent.', k: 'Running out of breath. Surface, or swim through a bubble vent.', n: 3 },
  dolphin: { t: 'A dolphin! Stay close and hold its fin.', k: 'A dolphin! Stay close and press E to hold its fin.', n: 3 },
  tow: { t: 'Steer with either thumb. Push up to go faster. Dive deep, then aim up to leap. Seek: it finds treasure for you.', k: 'Steer with the mouse or A and D. W goes faster. Dive, then look up to leap. E lets go, R asks it to find treasure.', n: 3 },
  folk: { t: 'Somebody lives down here. Swim up slowly and talk. Near them you can breathe.', k: 'Somebody lives down here. Swim up slowly and press E to talk. Near them you can breathe.', n: 2 },
  clam: { t: 'A giant clam with a pearl inside. Hold to reach in right after it opens, before it shuts.', k: 'A giant clam with a pearl inside. Hold E right after it opens, before it shuts.', n: 2 },
  deepchest: { t: 'Something is stuck in the sand. Hold to pull it free.', k: 'Something is stuck in the sand. Hold E to pull it free.', n: 1 },
  float: { t: 'Heavy, is it? Tie an air bag to it with Float it up, and pick it up from the surface with the ship.', k: 'Heavy, is it? Press R to tie an air bag to it, and pick it up from the surface with the ship.', n: 2 },
  ray: { t: 'Far from home? A lantern ray will carry you back to the ship.', k: 'Far from home? A lantern ray will carry you back to the ship.', n: 2 },
  shovel: { t: 'Stand on the cross and dig three times in one spot.', k: 'Stand on the cross and dig three times in one spot.', n: 2 },
  cast: { t: 'Fish live here. Stand still by the water and tap Cast a line.', k: 'Fish live here. Stand still by the water and press E to cast a line.', n: 1 },
  rod: { t: 'Hold to draw back, let go to cast. A quick tap does nicely too.', k: 'Hold the mouse to draw back, let go to cast. A quick click does nicely too.', n: 2 },
  fwait: { t: 'Now wait. A nibble is only a nibble. Strike when the float dives.', k: 'Now wait. A nibble is only a nibble. Click when the float dives.', n: 2 },
  freel: { t: 'Hold to reel in. Slide your thumb away from the fish to calm the line.', k: 'Hold to reel in. Move the mouse, or press A or D, away from the fish to calm the line.', n: 3 },
  creel: { t: 'Your creel is in the satchel. Taverns and Tidekeepers buy fish.', k: 'Press B for your creel. Taverns and Tidekeepers buy fish.', n: 1 },
  order: { t: 'Cooks pay more for what is on their board. Ask at any tavern.', k: 'Cooks pay more for what is on their board. Ask at any tavern.', n: 1 },
  spot: { t: 'The water is boiling with fish. Cast in there.', k: 'The water is boiling with fish. Cast in there.', n: 2 },
  box: { t: 'Tap to play. Your crew can join in on the same tune.', k: 'Click to play. Your crew can join in on the same tune.', n: 1 },
  spy: { t: 'Tap to raise the glass.', k: 'Click or right-click to raise the glass.', n: 1 },
  holes: { t: 'You are taking on water. Go below, hold to patch, then bail.', k: 'You are taking on water. Go below, hold E to patch, then bail.', n: 3 },
  hide: { t: 'Small shot only annoys the head. Turn the cannons on it.', k: 'Small shot only annoys the head. Turn the cannons on it.', n: 2 },
  kraken: { t: 'Shoot the arms off with the cannons, or cut them when they hit the deck.', k: 'Shoot the arms off with the cannons, or cut them when they hit the deck.', n: 3 },
  loot: { t: 'Carry it to your ship, then sell it at a haven.', k: 'Carry it to your ship, then sell it at a haven.', n: 2 },
  sell: { t: 'The harbourmaster on the dock will unload the whole ship for you.', k: 'The harbourmaster on the dock will unload the whole ship for you.', n: 2 },
};

export class Game implements Scene3 {
  env: Env = { t: 0, day: 0.36, wind: 0.6, windF: 0.8, storm: 0, sx: 300, sz: -100, fog: 0, ink: 0, inkX: 0, inkZ: 0, fort: 13, vault: 0 };
  ships: ShipS[] = []; mobs: Mob[] = []; items: Item[] = []; players = new Map<number, PlayerS>(); voyage: Voyage | null = null; meId = 1;
  sim: Sim | null = null; mode: Mode = 'title'; player!: Player; hands!: Hands; menus!: Menus; net: Net; paused = false; firstPerson = false; lookYaw = 0; mirror: '' | 'self' | 'ship' = ''; /** the mirror shows the head close up */ mirrorFace = false; private mirrorD = 0; mark: { x: number; z: number } | null = null; roster = new Map<number, { name: string; peer: string; kind: string; uid?: string; run?: number }>(); netStatus = ''; rejoin = 0; away = false; muted = false; live = true; frames = 0; simMs = 0;
  private crankA = 0; private sendT = 0; private snapT = 0; private itemT = 0; private itemK = ''; private metaK = ''; private voyK = ''; private seq = 0; private lastSeq = -1; private nextPid = 2; private evq: Ev[] = []; private snapAt = 0; private miniT = 0; private bossN = 0; private orbit = 0; private hintQ = ''; private timer: Worker | null = null; private bgLast = 0; private audio = new Map<string, HTMLAudioElement>(); private fadeEl = document.getElementById('fade')!; private wet = document.getElementById('wet')!; private joinT = 0; private tgt = { ships: new Map<number, number[]>(), mobs: new Map<number, { x: number; y: number; z: number; yaw: number; vx: number; vz: number; at: number }>(), players: new Map<number, { x: number; y: number; z: number; yaw: number; pitch: number; vx: number; vz: number; at: number }>() }; private statT = 0; private leakT = 0;
  /** Cook's orders already filled by this crew. */
  orders = new Set<string>();
  /** Who we are to a host, also after the page was closed: the way back to a crew remembers it. */
  uid = Math.random().toString(36).slice(2); /** and which page of theirs this is */ private run = Math.random(); private knocked = false; /** for the crew card: somebody knocked who could not come in */ news = '';
  get me() { return this.meId; }
  get online() { return this.net.role !== 'solo'; }
  constructor(public view: View, public input: Input, public hud: Hud) {
    this.net = new Net({ open: (l) => this.linkOpen(l), msg: (l, m) => this.linkMsg(l, m), close: (l, w) => this.linkClose(l, w), status: (s) => this.status(s), voice: (id, s) => { let a = this.audio.get(id); if (!s) { a?.remove(); this.audio.delete(id); return; } if (!a) { a = document.createElement('audio'); a.autoplay = true; a.setAttribute('playsinline', ''); document.body.append(a); this.audio.set(id, a); } a.srcObject = s; void a.play().catch(() => {}); }, resync: () => { this.metaK = this.itemK = this.voyK = ''; } });
    this.player = new Player(this); this.hands = new Hands(view.cam); this.hands.watch = () => { const p = this.player; return { swim: p.swim, under: view.under, ground: p.b.ground, vy: p.b.vy, speed: p.speed, zoom: p.zoom, line: p.angler.grip, palms: p.angler.palms, guard: p.fence.up }; }; this.player.angler.reach = true; this.menus = new Menus(this);
    hud.onTool = (t) => this.reach(t); hud.onBtn = (b) => { if (b[0] === '+' || b[0] === '-') this.player.button(b.slice(1), b[0] === '+'); else if (b === 'bm') this.menus.pause(); else if (b === 'bc') this.menus.crew(); else if (b === 'bp') this.menus.chart(); else if (b === 'obj') this.menus.voyage(); else if (b === 'bk') this.menus.fish.creel(); else if (b === 'bs') this.sayMenu(); else if (b === 'bv') this.behind(); };
    input.onKey = (c) => this.key(c); document.addEventListener('visibilitychange', () => this.vis());
  }
  // ───────────── starting and stopping ─────────────
  /** A quiet ship under way behind the title. */
  showTitle() {
    this.mode = 'title'; this.sim = new Sim(); this.crest(); const s = this.sim.spawnShip(save.kind, save.ship, save.name, 0); Object.assign(s, { x: -190, z: -130, yaw: 1.15, anchor: 0, anchorDown: false, sailT: 0.75, sail: 0.75, v: 5 }); this.sim.env.day = 0.69; this.sim.env.t = 40; this.sim.quiet = true; this.adopt(); this.meId = 1; const sp = spec(s); this.players.set(1, this.mkPlayer(1, save.name, 1.5, sp.deckY, 1, s.id)); this.hud.show(false); this.input.enabled = false; this.input.unlock(); this.paused = false; this.mirror = ''; sound.mood = 'title'; this.hands.root.visible = false; document.getElementById('scope')!.style.opacity = '0'; this.fadeEl.style.opacity = '0'; this.view.gov.hold(1);
  }
  private mkPlayer(id: number, name: string, x: number, y: number, z: number, space: number): PlayerS { return { id, name, look: [...save.look], x, y, z, yaw: 0, pitch: 0, space, anim: 'idle', tool: 'sword', hp: 100, carry: 0, st: '', sp: 0, dead: false, seen: 0 }; }
  private adopt() { const s = this.sim!; this.env = s.env; this.ships = s.ships; this.mobs = s.mobs; this.items = s.items; this.players = s.players; this.voyage = s.voyage; }
  /** Start a new sea with this browser as the host. */
  start() {
    this.sim = new Sim(); this.sim.hunt.friend = !!save.stats.mercy; this.crest(); this.sim.spawnShip(save.kind, save.ship, this.shipName(), 0); this.meId = 1; this.nextPid = 2; this.sim.join(this.mkPlayer(1, save.name, 0, 0, 0, 0)); this.adopt(); this.begin(); const h = islands[0]; const P = h.plaza, D = h.dock; this.player.place(D.x + D.dx * 5, 1.5, D.z + D.dz * 5, 0, yawTo(P.x - D.x, P.z - D.z)); syncDoors(this.env); this.hint('move');
  }
  /** Our ship shows who we are and what we have beaten. */
  private crest() { const S = this.sim, t = save.stats; if (!S) return; S.crest = { seed: save.seed, feats: [t.krakens ?? 0, t.maws ?? 0, t.sharks ?? 0, t.sunk ?? 0] }; if (S.mine) Object.assign(S.mine, S.crest); }
  /** Go on with a sea from the logbook. */
  carryOn(s: Sim) { this.sim = s; this.crest(); s.players.clear(); this.meId = 1; this.nextPid = 2; s.join(this.mkPlayer(1, save.name, 0, 0, 0, 0)); this.adopt(); this.begin(); setStorm(this.env); syncDoors(this.env); }
  shipName() { return `${save.name.split(' ')[0]}'s Lantern`; }
  steps = new Steps(this); undersea = new Undersea(this); explore = new Explore(this); salvage = new Salvage(this); friends = new Friends(this); tale = new Tale(this); private beasts = new Beasts(); log = new Logbook(this);
  private begin() { this.mode = 'play'; this.explore.reset(); this.salvage.reset(); for (const k in memo) delete memo[k]; this.orders.clear(); this.mark = null; this.evq = []; this.itemK = this.metaK = this.voyK = ''; this.lastSeq = -1; const p = this.player; p.hp = 100; p.dead = 0; p.carry = 0; p.carryK = ''; p.tool = 'sword'; p.angler.stop(); p.playing = false; p.third = !!save.set.third; this.powers.reset(); p.unstation(); this.hud.show(true); this.hud.station(''); this.menus.close(true); this.input.reset(); this.input.enabled = true; sound.mood = 'day'; setStorm({ storm: 0, sx: 0, sz: 0 }); void this.keepAwake(); this.view.gov.hold(1.5); save.stats.trips = (save.stats.trips ?? 0) + 1; store(); this.hud.gold(save.gold); this.act(['creel', ...save.creel]); this.tale.begin(); if (this.input.touch && innerHeight > innerWidth) this.hud.tip('Turn your phone sideways for a wider view.', 5); }
  /** The voyage stays in the logbook, unless there is nothing left to go back to. */
  quit(msg = '', over = false) { if (over) this.log.clear(true); else this.log.write(); this.net.stop(); this.roster.clear(); this.audio.forEach((a) => a.remove()); this.audio.clear(); this.rejoin = 0; this.away = false; clearTimeout(this.joinT); this.stopTimer(); this.player.pal.letGo(); this.player.unstation(); this.player.angler.stop(); this.view.tackle.feed(new Map(), 0, null, false); this.showTitle(); this.menus.title(msg); if (!msg) void this.freshen(); }
  /** A game that has stayed open for days may be an old one. The quiet title is the place to fetch the new one. */
  freshen() { return freshen(() => this.mode === 'title' && this.menus.idle); }
  async keepAwake() { try { await (navigator as unknown as { wakeLock?: { request(t: string): Promise<unknown> } }).wakeLock?.request('screen'); } catch { /* optional */ } }

  // ───────────── input routing ─────────────
  private key(c: string) {
    if (c === 'Unlock') { if (this.mode === 'play' && !this.menus.open && !this.input.touch && document.hasFocus()) this.menus.pause(); return; } if (c === 'Escape' || (c === 'KeyM' && this.menus.is('chart')) || (c === 'Tab' && this.menus.is('voyage'))) { if (this.menus.open) this.menus.back(); else if (this.mode === 'play') this.menus.pause(); return; } if (this.mode !== 'play' || this.menus.open) return; const p = this.player; const d = /^Digit([1-8])$/.exec(c); if (d) { this.reach(['sword', 'pistol', 'scatter', 'shovel', 'spyglass', 'box', 'rod', 'fruit'][+d[1] - 1]); return; }
    if (c === 'KeyQ') p.setTool(p.last); else if (c === 'WheelDown') p.cycle(1); else if (c === 'WheelUp') p.cycle(-1); else if (c === 'KeyM') this.menus.chart(); else if (c === 'Tab' || c === 'KeyJ') this.menus.voyage(); else if (c === 'KeyT') this.sayMenu(); else if (c === 'KeyP') this.menus.crew(); else if (c === 'KeyB') this.menus.fish.creel(); else if (c === 'KeyV') { if (p.st?.t === 'helm') p.tp = !p.tp; else this.behind(); }
  }
  readonly powers = new Powers(this); readonly pets = new Pets(this);
  /** Reach for a tool. For the one already in hand: change to the next of its kind. */
  private reach(t: string) { if (t === this.player.tool) this.powers.next(t); else this.player.setTool(t); }
  /** Look over one's own shoulder, or through one's own eyes. */
  behind() { const p = this.player; p.third = !p.third; save.set.third = p.third; store(); sound.play('ui'); }
  private sayMenu() { if (!this.input.touch) this.input.unlockQuiet(); this.hud.sayMenu([...SAYS.map((s, i) => ['s' + i, s, false] as [string, string, boolean]), ['ewave', 'Wave', true], ['edance', 'Dance a jig', true], ['echeer', 'Cheer', true], ['esit', 'Sit down', true], ['flare', 'Signal flare', true]], (id) => { if (id[0] === 's') this.act(['say', +id.slice(1)]); else if (id === 'flare') { this.player.wpos(V); this.act(['flare', r2(V.x), r2(V.y + 2), r2(V.z)]); } else { this.player.emote = id.slice(1); this.act(['emote', id.slice(1)]); } if (!this.input.touch) this.input.lock(); }); }
  hint(k: string) { const h = HINTS[k]; if (!h || (save.tips[k] ?? 0) >= h.n || this.hintQ === k) return; this.hintQ = k; save.tips[k] = (save.tips[k] ?? 0) + 1; store(); this.hud.tip(this.input.touch ? h.t : h.k, 7); setTimeout(() => { if (this.hintQ === k) this.hintQ = ''; }, 20000); }
  fade(on: boolean) { const o = on ? '1' : '0'; if (this.fadeEl.style.opacity !== o) this.fadeEl.style.opacity = o; }
  lockedTools() { return save.own.tool.includes('scatter') ? OPEN : LOCK; }
  openChart() { this.menus.chart(); }
  talk(n: Npc) { this.menus.talk(n); this.view.folk.speak(n.id); }
  npcNear(x: number, z: number, r: number): Npc[] { const i = islandAt(x, z, 30); if (!i?.npcs.length || this.player.space) return []; return i.npcs.filter((n) => hyp(n.x - x, n.z - z) < r && Math.abs(n.y - this.player.b.y) < 3); }
  myShip() { return this.ships.find((s) => s.team === 0); }
  rayHome() { this.fade(true); sound.play('bubble'); setTimeout(() => { const s = this.myShip(); if (s && s.sink < 0.1 && this.mode === 'play' && !this.player.dead) { const sp = spec(s); this.player.place(sp.spawn.x, sp.deckY + 0.1, sp.spawn.z, s.id, 0); } this.fade(false); }, 560); }
  levels(): Record<Fac, number> { return { map: level(save.rep.map), lamp: level(save.rep.lamp), tide: level(save.rep.tide) }; }
  /** Deliver news at once, also while a menu holds the world still. */
  settle() { if (this.sim) this.pump(); }
  act(a: Act) { if (this.sim) this.sim.act(this.meId, a); else this.net.links[0]?.send(['a', a]); }
  crank(d: number) { this.crankA += d; if (this.crankA > 0.03) { this.act(['crank', r3(this.crankA)]); this.crankA = 0; if (Math.random() < 0.45) sound.play('crank'); } }

  // ───────────── the loop ─────────────
  /** seconds for which one's own arms stand still, because steel has met something */ still = 0;
  frame(ms: number) {
    const t0 = performance.now(), dt = Math.min(ms / 1000, 0.1); this.frames++; this.still = Math.max(0, this.still - dt); this.input.poll(dt); const solo = !this.online; this.paused = this.mode === 'play' && solo && this.menus.open;
    if (this.mode === 'title') { this.sim!.step(dt); this.sim!.events.length = 0; this.adopt(); this.titleCam(dt); }
    else { if (!this.paused) { this.advance(dt); let d = dt; while (d > 0.0001) { const h = Math.min(d, 0.034); this.player.update(h); d -= h; } this.powers.update(dt); this.pets.update(dt); this.pushMe(); } if (this.mirror) this.mirrorCam(dt); this.netSend(dt); }
    const t1 = performance.now(); this.simMs += (t1 - t0 - this.simMs) * 0.05; this.view.tackle.feed(this.players, this.meId, this.mode === 'play' ? this.player.angler.line : null, this.firstPerson && !this.mirror);
    this.view.pals.feed(this.player.pal, this.mode === 'play' ? this.players : new Map(), this.meId); this.view.sync(this, this.paused && !this.mirror ? 0.0001 : dt, this.firstPerson && !this.mirror); this.view.lean(this.menus.beside && !this.mirror, dt); this.view.render(this, dt, this.lookYaw); if (this.mode === 'play') { this.hudStep(dt); if (!this.paused) this.log.step(dt); } this.soundStep(dt); this.view.gov.frame(ms, performance.now() - t0);
  }
  private advance(dt: number) { if (this.sim) { let d = dt; while (d > 0.0001) { const h = Math.min(d, 0.034); this.sim.step(h); d -= h; } this.adopt(); this.pump(); } else this.glide(dt); }
  private pump() { const E = this.sim!.events; if (!E.length) return; const L = E.splice(0); for (const e of L) this.on(e); if (this.net.links.length) this.evq.push(...L); }
  private pushMe() { const q = this.players.get(this.meId), p = this.player; if (!q) return; q.x = p.b.x; q.y = p.b.y; q.z = p.b.z; q.yaw = p.st?.t === 'helm' ? 0 : p.pal.riding ? p.pal.yaw : p.yaw; q.pitch = p.pal.riding ? p.pal.pitch : p.pitch; q.space = p.space; q.anim = p.anim; q.tool = p.inHand; q.fi = packLine(p.angler.line); q.hp = p.hp; q.sp = p.speed; q.dead = p.dead > 0; q.st = p.pal.riding ? 'fin' : p.st ? (p.st.t === 'cannon' ? 'c' + p.st.i : p.st.t === 'harp' ? 'h' + p.st.i : p.st.t) : p.playing ? 'j' + p.song : ''; q.look = save.look; q.name = save.name; }
  private titleCam(dt: number) { const s = this.ships[0]; if (!s) return; const c = this.view.cam; if (this.mirror === 'self' || this.mirror === 'ship') { this.mirrorCam(dt); return; } this.orbit += dt * 0.035; const a = s.yaw + 2.2 + Math.sin(this.orbit) * 0.35, R = 25; const wide = innerWidth > innerHeight; V.set(s.x + Math.sin(a) * R, 0, s.z + Math.cos(a) * R); V.y = Math.max(3.2, waveHeight(V.x, V.z, this.env.t) + 2.2); c.position.copy(V); const y = yawTo(s.x - V.x, s.z - V.z) + (wide ? 0.3 : 0); c.rotation.set(wide ? 0.13 : -0.02, y, 0, 'YXZ'); this.lookYaw = y; this.firstPerson = false; if (c.fov !== 62) { c.fov = 62; c.updateProjectionMatrix(); } if (hyp(s.x, s.z) > 900) { s.x = -190; s.z = -130; } }
  private mirrorCam(dt: number) {
    const c = this.view.cam, me = this.players.get(this.meId); this.orbit += dt; const wide = innerWidth > innerHeight; if (this.mirror === 'ship') { const s = this.myShip(); if (!s) return; const a = s.yaw + 2.4 + Math.sin(this.orbit * 0.12) * 0.5, R = spec(s).L * 1.15; c.position.set(s.x + Math.sin(a) * R, 6.5, s.z + Math.cos(a) * R); c.position.y = Math.max(6.5, ground(c.position.x, c.position.z) + 2); const y = yawTo(s.x - c.position.x, s.z - c.position.z) - (wide ? 0.3 : 0); c.rotation.set(-0.02 - (wide ? 0 : 0.16), y, 0, 'YXZ'); this.lookYaw = y; if (c.fov !== 60) { c.fov = 60; c.updateProjectionMatrix(); } return; }
    // turn to the camera, with the trader behind it out of the picture
    this.hands.root.visible = false; if (me && this.mode === 'play') me.yaw = this.player.yaw + Math.PI;
    if (!me) return; me.look = save.look; me.anim = 'idle'; me.sp = 0; me.pitch = 0; const s = this.ships.find((q) => q.id === me.space), yaw = me.yaw + (s?.yaw ?? 0) + Math.sin(this.orbit * 0.5) * 0.3; if (s) toWorld(s, me.x, me.y, me.z, W); else W.set(me.x, me.y, me.z); this.mirrorD += ((this.mirrorFace ? 1 : 0) - this.mirrorD) * Math.min(1, dt * 5); const m = this.mirrorD, d = (wide ? 2.7 : 3.6) * (1 - m) + (wide ? 0.95 : 1.3) * m; c.position.set(W.x + fx(yaw) * d, W.y + 1.45 + 0.2 * m, W.z + fz(yaw) * d); const y = yaw + Math.PI - (wide ? 0.36 + 0.02 * m : 0), fov = 55 - 13 * m; c.rotation.set((wide ? -0.1 : -0.35) * (1 - m) + (wide ? -0.01 : -0.2) * m, y, 0, 'YXZ'); this.lookYaw = y; if (Math.abs(c.fov - fov) > 0.01) { c.fov = fov; c.updateProjectionMatrix(); }
  }

  // ───────────── heads-up display ─────────────
  private hudStep(dt: number) {
    const p = this.player, h = this.hud, s = this.myShip(), e = this.env; p.wpos(W); const wx = W.x, wz = W.z; h.gold(save.gold); h.vitals(p.hp, p.air, p.swim); h.guard(p.tool === 'sword' && !p.st && !p.carry && !p.swim && !p.dead); h.tool(p.tool, this.lockedTools(), p.st?.t === 'cannon' ? 'cannon' : p.st?.t === 'harp' ? 'harpoon' : p.angler.icon); h.fish.step(this, dt); this.explore.step(dt, wx, W.y, wz, !!p.space); this.salvage.step(dt, wx, W.y, wz, p.swim); this.friends.step(dt); this.tale.step(dt); this.beasts.step(dt, this.mobs, wx, wz, e.t); p.angler.scout(dt, wx, wz); h.live(this.online); let n = 0; if (s) for (let q = s.holes; q; q &= q - 1) n++; const near = s && (p.space === s.id || hyp(s.x - wx, s.z - wz) < 60); if (n && !near) { this.leakT -= dt; if (this.leakT < 0) { this.leakT = 14; h.toast('Your ship is taking on water!'); } } else this.leakT = 0; h.ship(s && (near || n) ? { sail: s.sail, anchor: s.anchor, holes: n, water: s.water, balls: s.balls, planks: s.planks, food: s.food } : null); if (n && p.space) this.hint('holes');
    h.mates([...this.players.values()].filter((q) => q.id !== this.meId).map((q) => ({ n: q.name, hp: q.hp, dead: q.dead }))); const marks: { a: number; c: string; l: string }[] = []; const head = (x: number, z: number) => -yawTo(x - wx, z - wz); const put = (x: number, z: number, c: string, name = '') => { const d = hyp(x - wx, z - wz); marks.push({ a: head(x, z), c, l: (name ? name + ' ' : '') + Math.round(d) + 'm' }); }; if (s && p.space !== s.id && hyp(s.x - wx, s.z - wz) > 14) put(s.x, s.z, '#ffc860', 'Ship'); const o = this.objective(wx, wz); h.objective(o.title, o.text); if (o.at) put(o.at.x, o.at.z, '#f2694c'); if (this.mark) put(this.mark.x, this.mark.z, '#3fb8ae'); for (const q of this.players.values()) if (q.id !== this.meId) { this.view.at(q, this, V); if (hyp(V.x - wx, V.z - wz) > 12) put(V.x, V.z, '#8ff0e0', q.name.split(' ')[0]); } if (p.swim && !p.space) { const q = this.friends.eye(wx, wz); if (q) put(q.x, q.z, '#e8d0ff', 'Glint'); } for (const i of floats(this.items, wx, wz)) put(i.x, i.z, '#ff9a6a', 'Float'); h.compass(this.lookYaw, marks);
    this.miniT -= dt; const v = this.voyage, isl = v && v.isl >= 0 ? islands[v.isl] : null, mm = !!v && !v.done && !!isl && (v.kind === 'xmap' || v.kind === 'bounty') && hyp(isl.x - wx, isl.z - wz) < isl.r + 60 && !p.st; if (this.miniT < 0) { this.miniT = 0.2; h.mini(mm ? (c) => drawVoyage(c, v!, { x: wx, z: wz, yaw: p.worldYaw() }) : null); }
    const k = this.mobs.find((m) => m.type === 'k'), arms = this.mobs.filter((m) => m.type === 't' && m.st !== 'sink'); if (k && k.y > -12) h.boss('The Kraken', k.hp / k.mhp); else if (arms.length) { if (!this.bossN || arms.length > this.bossN) this.bossN = arms.length; h.boss(`The Kraken: ${arms.length} arm${arms.length > 1 ? 's' : ''} left`, arms.reduce((a, m) => a + Math.max(0, m.hp) / m.mhp, 0) / this.bossN); } else { this.bossN = 0; const m = this.mobs.find((q) => q.type === 'm' || (q.type === 'w' && !['friend', 'bye', 'dead'].includes(q.st))), b = m ?? this.mobs.find((q) => { if (q.type !== 'd' || q.v !== 4) return false; this.view.at(q, this, V); return hyp(V.x - wx, V.z - wz) < 50; }); const fo = !b && this.mobs.find((q) => q.type === 'v' && FOES[q.v]?.boss && hyp(q.x - wx, q.z - wz) < (q.v === 6 ? 200 : 55)); if (fo) h.boss(fo.name ?? FOES[fo.v].name, fo.hp / fo.mhp); else h.boss(b ? (b.type === 'm' ? 'Gallowmaw' : b.type === 'w' ? 'Hollowback' : b.name ?? 'Drifter captain') : null, b ? b.hp / b.mhp : 1); }
    const wet = this.view.under ? '1' : '0'; if (this.wet.style.opacity !== wet) this.wet.style.opacity = wet; h.update(dt, p.hp); void e; this.statT -= dt; if (save.set.fps && this.statT < 0) { this.statT = 0.5; const g = this.view.gov; h.fps(`${Math.round(g.fps)} fps, ${Math.round(g.px() * 100)}% res, tier ${g.tier}`); } else if (!save.set.fps) h.fps('');
  }
  /** News of Hollowback. */
  private whale(e: Ev) {
    const h = this.hud, v = this.view, k = e[1], m = this.mobs.find((q) => q.type === 'w'), x = +e[2], z = +e[3], c = v.cam.position, t = this.env.t, boom = (r: number, a: number) => { v.shake = Math.max(v.shake, a * clamp(1 - hyp(x - c.x, z - c.z) / r, 0, 1)); }; if (m && hyp(m.x - c.x, m.z - c.z) > 400) return;
    if (k === 'ram') { h.toast('It is coming straight at us. Hold on!'); sound.play('whalecall', m?.x, 0, m?.z, 1.4); } else if (k === 'dive') h.toast('It has gone down. Watch for the shadow.');
    else if (k === 'leap') { v.hunt.crash(x, z, t, v.parts, 0.8); sound.play('splash', x, 0, z, 2); sound.play('whalecall', x, 0, z, 1.6); boom(120, 0.6); this.hint('aloft'); } else if (k === 'fall') { v.hunt.crash(x, z, t, v.parts, 1.6); sound.play('whalefall', x, 0, z, 2); boom(160, 1.6); } else if (k === 'slap') { v.hunt.crash(x, z, t, v.parts, 1); sound.play('whalefall', x, 0, z, 1.3); boom(110, 1); }
    else if (k === 'yield') { h.banner('It lies still', 'A great gold eye looks up at the rail. It is for you to say.'); this.hint('mercy'); sound.play('whalecall', m?.x, 0, m?.z, 0.5); }
    else if (k === 'dead') { sound.sting(); h.banner('Hollowback is dead', 'The sea is very quiet. Gather what it carried.'); }
    else if (k === 'free') { const first = !save.stats.mercy, gold = first ? 1500 : 500; save.stats.mercy = (save.stats.mercy ?? 0) + 1; save.gold += gold; save.stats.earned = (save.stats.earned ?? 0) + gold; store(); h.banner('You let it go', first ? 'It coughs up what it has swallowed, and it will know your sails again' : 'It knew you would'); h.toast(`The Tidekeepers heard of it: ${gold} gold`, 'gold'); sound.play('legend'); sound.play('whalecall', m?.x, 0, m?.z, 1.2); }
  }
  /** What to do next, worked out from the state of the world so it can never get stuck. */
  objective(wx: number, wz: number): { title: string; text: string; at?: { x: number; z: number } } {
    const v = this.voyage, s = this.myShip(), p = this.player, hav = islands.filter((i) => i.type === 'haven').sort((a, b) => hyp(a.x - wx, a.z - wz) - hyp(b.x - wx, b.z - wz))[0], home = hyp(hav.x - wx, hav.z - wz) < hav.r + 50, dock = { x: hav.dock.x + hav.dock.dx * (hav.dock.len - 12), z: hav.dock.z + hav.dock.dz * (hav.dock.len - 12) };
    const tale = this.tale.objective(wx, wz); if (tale && !this.away && (tale.strong || !v || v.done) && (!p.carry || p.carryK === 'soup')) return tale;
    if (this.away) return { title: 'Waiting for the host', text: 'Their game is asleep. It picks up when they come back.' }; const cargo = s ? this.items.filter((i) => i.space === s.id && !i.holder && LOOT[i.k]?.value).length : 0; if (p.carry && LOOT[p.carryK]?.value && !home) return { title: LOOT[p.carryK].name, text: !s ? 'Hold on to it.' : p.space === s.id ? 'Put it down on the deck.' : 'Carry it to your ship.', at: s && !p.space ? s : undefined };
    const lost = (!v || v.done) && !p.carry && !home ? loose(this.items, wx, wz) : null; if (lost) return { title: lost.name, text: lost.n > 1 ? `${lost.n} treasures are lying about. Carry them to your ship.` : 'Pick it up and carry it to your ship.', at: lost.at };
    if (!v || v.done) { if (cargo || (p.carry && home)) { const n = hav.npcs.find((q) => q.role === 'harbour'); return { title: p.carry ? 'Sell it here' : `${cargo} treasure${cargo > 1 ? 's' : ''} aboard`, text: holdText(cargo + (p.carry && home ? 1 : 0), home, hav.name), at: home && n ? n : dock }; } const left = adrift(this.items, wx, wz); if (left) return { title: 'Treasure adrift', text: left.text, at: left.at }; if (home && save.stats.earned && !save.tale.lamp && !save.tale.soup && !save.tips.story) { const k = hav.npcs.find((q) => q.role === 'keeper'); if (k) return { title: 'Work, or a story', text: 'The traders have contracts. The tavern keeper has a tale.', at: k }; } const n = hav.npcs.find((q) => q.role === 'mapwright'); return { title: 'Find work', text: home ? 'Talk to the Mapwright, the Lamplighter or the Tidekeeper.' : `Contracts are waiting in ${hav.name}. Or go where you like.`, at: home && n ? n : dock }; }
    const at = { x: v.x, z: v.z }, d = hyp(v.x - wx, v.z - wz); if (v.kind === 'haul') { const left = this.items.filter((i) => i.voy === v.id && !i.space && !i.holder); const to = islands[v.isl]; if (hyp(to.x - wx, to.z - wz) < to.r + 50) return { title: v.title, text: 'Sell the crates to the harbourmaster or any trader.', at: to.npcs.find((q) => q.role === 'harbour') ?? at }; if (left.length) return { title: v.title, text: `Load ${left.length} more crate${left.length > 1 ? 's' : ''}.`, at: left[0] }; }
    if (s && p.space === s.id && s.anchor < 0.5 && s.v > 1.5 && v.kind !== 'hunt' && d < v.r + 20) { const near = v.isl < 0 || d < islands[v.isl].r + 34; if (near || s.sailT > 0.4) return { title: v.title, text: near ? 'Drop the anchor.' : 'Take in some sail. The beach is close.', at }; }
    if (d > v.r + 20 || (v.kind === 'hunt')) { if (s && p.space !== s.id && hyp(s.x - wx, s.z - wz) < 260 && d > v.r + 60) return { title: v.title, text: 'Board your ship.', at: s }; if (s && p.space === s.id && s.anchor > 0.3 && s.v < 0.5) return { title: v.title, text: 'Raise the anchor.', at }; if (s && p.space === s.id && s.sailT < 0.05 && s.v < 1) return { title: v.title, text: 'Let out the sails.', at }; return { title: v.title, text: v.kind === 'hunt' ? 'Find her and sink her. Cannons are on both sides.' : `Sail to ${v.where}.`, at }; }
    if (v.kind === 'xmap') return { title: v.title, text: v.need > 1 ? `Dig at the crosses with your shovel. ${v.got} of ${v.need} found.` : 'Match the coast to your map, then dig with your shovel.' }; if (v.kind === 'riddle') { const q = paces(v, wx, wz); return { title: v.title, text: q ? `${v.text.split('\n')[2] ?? ''} ${q}` : v.text.split('\n').slice(1).join(' ') }; } if (v.kind === 'bounty') return { title: v.title, text: `Defeat ${v.boss} and take the flame.`, at }; if (v.kind === 'dive') return { title: v.title, text: `Drop anchor and dive. ${v.got} of ${v.need} recovered.`, at }; return { title: v.title, text: v.text, at };
  }
  /** The voices of an island by day and by night. */
  private calls(name: string) { const m = ISLES[name]?.mood; return this.view.sky.night > 0.5 ? m?.callsNight ?? m?.calls : m?.calls; }
  /** Which music fits what is going on. The biggest thing wins. */
  private moment(c: { x: number; y: number; z: number }, me: ShipS | undefined, st: number, isl: Island | null): Mood {
    const S = this.view.sky, near = (m: Mob, d: number) => hyp(m.x - c.x, m.z - c.z) < d;
    if (this.finale > this.env.t) return 'finale';
    for (const m of this.mobs) if (m.type === 'v' && FOES[m.v]?.boss && m.st !== 'sleep' && near(m, 120)) return m.v === 5 ? 'ghost' : 'boss';
    if (this.mobs.some((m) => m.type === 'k' || m.type === 'm')) return 'boss';
    if (this.mobs.some((m) => m.type === 'w' && m.st !== 'friend' && m.st !== 'bye' && m.st !== 'dead')) return 'whale';
    const fight = this.mobs.some((m) => m.type === 't' || (m.type === 'd' && !m.space && near(m, 22)) || (m.type === 's' && m.st === 'rush') || (m.type === 'v' && m.st !== 'sleep' && near(m, 30))) || (!!me && this.ships.some((q) => q.team === 1 && !q.sink && hyp(q.x - me.x, q.z - me.z) < 190)); if (fight) return 'fight';
    if (this.view.under) return 'below'; if (st > 0.55) return 'storm';
    const d = this.env.day, land = isl && !this.player.space && hyp(c.x - isl.x, c.z - isl.z) < isl.r * 1.05;
    if (S.night > 0.8 && S.lights > 0.45) return 'north'; if (land && isl.type === 'haven' && S.night > 0.35) return 'tavern'; if (S.night > 0.6) return 'night'; if (d > 0.19 && d < 0.31) return 'dawn'; if (d > 0.7 && d < 0.82) return 'dusk';
    if (land) return isl.type === 'haven' ? 'haven' : 'isle'; return me && this.player.space === me.id && me.v > 4.5 ? 'sail' : 'day';
  }
  /** until when the last music of the story plays */ finale = -1;
  private soundStep(dt: number) {
    const c = this.view.cam.position; sound.listener(c.x, c.y, c.z, this.lookYaw); const s = this.ships.find((q) => q.id === this.player.space); const st = stormAt(c.x, c.z), isl = islandAt(c.x, c.z, 40); sound.update(dt, { under: this.view.under, speed: this.mode === 'title' ? 3 : s?.v ?? 0, wind: this.env.windF, storm: st, rain: showerAt(this.env.t), roof: this.view.inHold, aboard: !!s, shore: isl ? 1 - clamp(Math.abs(hyp(c.x - isl.x, c.z - isl.z) - isl.r * 0.85) / 55, 0, 1) : 0, night: this.view.sky.night, land: isl && !s && !this.view.under && hyp(c.x - isl.x, c.z - isl.z) < isl.r * 1.05 ? isl.type : '', depth: -c.y, whale: !!this.view.whale(), calls: isl && !this.view.under ? this.calls(isl.name) : undefined });
    this.undersea.update(dt); this.steps.update(); sound.beds(dt, this.view.under ? this.undersea.noises : isl?.noises ?? [], this.view.under, this.view.sky.night);
    if (this.mode === 'title') { sound.mood = 'title'; return; } const me = this.myShip(); sound.mood = this.moment(c, me, st, isl); const band = [...this.players.values()].filter((q) => q.st[0] === 'j').sort((a, b) => a.id - b.id); band.forEach((q, i) => { this.view.at(q, this, V); sound.shanty(q.id, +band[0].st[1], this.env.t, V.x, V.y + 1, V.z, i); });
  }

  // ───────────── things that happen ─────────────
  on(e: Ev) {
    const v = this.view, P = v.parts, h = this.hud, me = this.meId, n = (i: number) => +e[i], mine = e[1] === me, c = v.cam.position; const shake = (x: number, z: number, k: number, R: number) => { const d = hyp(x - c.x, z - c.z); if (d < R) v.shake = Math.max(v.shake, k * (1 - d / R)); };
    switch (e[0]) {
      case 'can': { const s = this.ships.find((q) => q.id === e[2]); if (n(1)) v.addBall(n(1), n(4), n(5), n(6), n(7), n(8), n(9), s?.team === 1); const sv = v.shipView(n(2)); if (sv) sv.kick[n(3)] = 1; P.smoke(n(4), n(5), n(6), n(7) * 0.06, n(8) * 0.06, n(9) * 0.06, 1); v.flashAt(n(4), n(5), n(6), 1, 0.7, 0.35, 1); sound.play('cannon', n(4), n(5), n(6)); shake(n(4), n(6), 0.45, 30); break; }
      case 'bx': v.endBall(n(1)); if (e[5] === 's') { P.splash(n(2), n(3), n(4), 2.6); sound.play('splash', n(2), n(3), n(4), 1.4); } else if (e[5] === 'g') { P.chips(n(2), n(3), n(4), 14, 0.6, 0.5, 0.36, 1.4); P.smoke(n(2), n(3), n(4), 0, 1, 0, 0.8); sound.play('thud', n(2), n(3), n(4)); } else if (e[5] === 'f') { P.chips(n(2), n(3), n(4), 12, 0.6, 0.3, 0.5, 1.2); sound.play('hit', n(2), n(3), n(4), 1.6); } else { P.chips(n(2), n(3), n(4), 16, 0.62, 0.42, 0.26, 1.5); P.smoke(n(2), n(3), n(4), 0, 0.6, 0, 0.6); } break;
      case 'crack': { const s = this.ships.find((q) => q.id === e[1]); if (!s) break; toWorld(s, n(2), n(3), n(4), V); sound.play('crack', V.x, V.y, V.z, 1.3); P.chips(V.x, V.y + 0.5, V.z, 8, 0.5, 0.34, 0.2); if (this.player.space === s.id) v.shake = Math.max(v.shake, 0.6); if (s.team === 0) this.hint('holes'); break; }
      case 'boom': P.boom(n(1), n(2), n(3), n(4) / 8); v.flashAt(n(1), n(2) + 1, n(3), 1, 0.65, 0.3, 2); sound.play('boom', n(1), n(2), n(3)); shake(n(1), n(3), 1, 50); v.startle(n(1), n(3), 30); break;
      case 'dmg': if (mine && e[5] === 'shark') sound.play('jaws'); if (mine) this.player.hurt(n(2), n(3), n(4), String(e[5]), n(6) || 0); break;
      case 'harp': case 'line': v.hunt.news(e, P); if (e[3] === 'w') { const s = this.ships.find((q) => q.id === n(1)); if (s && this.player.space === s.id) { shake(s.x, s.z, 0.6, 40); this.hint('hauled'); } } break;
      case 'whale': this.whale(e); break; case 'spit': case 'spat': v.spit.news(e, P); break;
      case 'zap': { const c3 = [[0.44, 0.9, 1], [1, 0.55, 0.85], [0.72, 1, 0.48]][n(4) % 3]; for (let i = 0; i < 60; i++) { const a = Math.random() * 6.28, u = Math.random() * 2 - 1, q = Math.sqrt(1 - u * u) * 5; P.add(n(1), n(2), n(3), Math.cos(a) * q, u * 4, Math.sin(a) * q, 0.07 + Math.random() * 0.07, 0.5, c3[0], c3[1], c3[2], -1, 0, 0); } v.flashAt(n(1), n(2), n(3), c3[0], c3[1], c3[2], 1.5); sound.play('zap', n(1), n(2), n(3)); break; }
      case 'quake': { const k = n(4), R = k > 1 ? 46 : 42; for (let i = 0; i < 30 + k * 14; i++) { const a = (i / (30 + k * 14)) * 6.283, q = k > 2 ? 9 : 4; P.add(n(1) + Math.cos(a), n(2) + 0.2, n(3) + Math.sin(a), Math.cos(a) * q, 0.9 + Math.random() * 1.5, Math.sin(a) * q, 0.3 + Math.random() * 0.35, k > 2 ? 1.1 : 0.7, 0.62, 0.55, 0.44, 0.75, 0.6, 2); } P.chips(n(1), n(2) + 0.3, n(3), 18, 0.5, 0.46, 0.4, 1.6); sound.play('quake', n(1), n(2), n(3)); shake(n(1), n(3), 0.35 + k * 0.2, R * 0.6); break; }
      case 'wake': case 'legend': case 'gleam': this.powers.news(e); break;
      case 'mh': { const o = v.mobObj(n(1)); o?.ch?.hurt(); o?.fo?.hurt(); if (o?.t) o.t.hurt.value = 1; break; }
      case 'die': { const big = e[2] === 'k' || e[2] === 'm' || e[2] === 'w' || (e[2] === 'v' && !!FOES[n(3)]?.boss); if (e[2] === 'd') P.spark(n(4), n(5) + 1, n(6), 14, 0.5, 1, 0.7); if (e[2] !== 't') P.chips(n(4), n(5) + 0.8, n(6), big ? 40 : 12, 0.6, 0.55, 0.45, big ? 3 : 1); sound.play(big ? 'roar' : 'die', n(4), n(5), n(6)); const k = e[2] === 'd' ? 'foes' : e[2] === 's' ? 'sharks' : e[2] === 'k' ? 'krakens' : e[2] === 'm' ? 'maws' : e[2] === 'w' ? 'whales' : e[2] === 'v' ? (big ? 'bosses' : 'foes') : ''; if (e[2] === 'v') { const q = [[1, 0.8, 0.3], [1, 0.5, 0.3], [0.6, 1, 0.75], [1, 0.6, 1], [1, 0.65, 0.25], [0.4, 1, 0.9], [0.55, 0.85, 1]][n(3)]; P.spark(n(4), n(5) + 1, n(6), big ? 90 : 26, q[0], q[1], q[2]); if (big) { v.flashAt(n(4), n(5) + 1.5, n(6), q[0], q[1], q[2], 3); v.shake = Math.max(v.shake, 0.7); } } if (k) { save.stats[k] = (save.stats[k] ?? 0) + 1; store(); this.crest(); } this.pets.saw(String(e[2])); break; }
      case 'rew': { const g = Math.round(n(1) * this.pets.purse), k = e[2] as Fac | 'any'; save.gold += g; save.stats.earned = (save.stats.earned ?? 0) + g; if (k === 'any') { for (const f of ['map', 'lamp', 'tide'] as Fac[]) this.rep(f, n(3) / 3); } else this.rep(k, n(3)); store(); h.toast(`${e[4]}: ${g} gold`, 'gold'); sound.play('coin'); break; }
      case 'folk': this.friends.on(e, mine); break; case 'tale': this.tale.on(e, mine); break; case 'deed': this.explore.deed(e); break; case 'memo': recall(String(e[1])); break; case 'deep': this.salvage.took(n(2), mine); break; case 'deepguard': this.salvage.guarded(n(1)); break;
      case 'secret': { const q = islands[n(2)]?.secrets[n(3)]; if (!q) break; v.startle(q.x, q.z, 20); P.spark(q.x, q.y + 0.6, q.z, 30, 1, 0.8, 0.4); v.flashAt(q.x, q.y + 1, q.z, 1, 0.75, 0.35, 1); sound.play('win'); h.toast('Something hidden has come to light', 'gold'); save.stats.secrets = (save.stats.secrets ?? 0) + (mine ? 1 : 0); store(); break; }
      case 'toast': if (!e[1] || mine) h.toast(String(e[2])); break;
      case 'banner': h.banner(String(e[1]), String(e[2])); if (/slain|beaten/.test(String(e[1]))) sound.sting(); else if (/complete|open/.test(String(e[1]))) sound.play('win'); break;
      case 'sfx': sound.play(String(e[1]), n(2), n(3), n(4)); if (e[1] === 'hammer' && !this.sim) { /* heard by all */ } break;
      case 'give': if (mine) { this.player.carry = n(2); this.player.carryK = String(e[3]); if (n(2)) { sound.play('clack'); this.hint('loot'); } } break;
      case 'loot': if (mine) h.toast(`Found ${e[2]} cannonballs, ${e[3]} planks, ${e[4]} fruit`); break;
      case 'ate': if (mine) { this.player.hp = Math.min(100, this.player.hp + 35); sound.play('eat'); } break;
      // fishing: the host's word on what is in the creel, what was caught and what was eaten
      case 'creel': if (mine) { save.creel = packCreel(unpackCreel(e.slice(2))); store(); this.menus.fish.changed(); } break;
      case 'fish': if (mine) this.menus.fish.caught(n(2), n(3), !!n(4), n(5)); else { const q = this.players.get(n(1)); if (q && SPECIES[n(2)]?.rarity > 1) h.toast(`${q.name} caught a ${SPECIES[n(2)].name}!`); } break;
      case 'rep': if (mine) { this.rep(e[2] as Fac, n(3)); store(); } break;
      case 'meal': if (mine) this.menus.fish.ate(n(2), n(3), !!n(4)); break;
      case 'order': this.orders.add(String(e[1])); this.menus.fish.changed(); break;
      case 'voy': h.banner(String(e[1]), e[2] ? String(e[2]) : ''); sound.play('page'); break;
      case 'dug': v.startle(n(1), n(3), 10); sound.play('win'); P.chips(n(1), n(2) + 0.3, n(3), 22, 0.62, 0.48, 0.32, 1.3); v.mark(n(1), n(2), n(3), true); h.toast('You struck wood!', 'gold'); save.stats.chests = (save.stats.chests ?? 0) + 1; store(); break;
      case 'dirt': { const y = ground(n(2), n(3)); v.mark(n(2), y, n(3), false); if (mine) { const q = this.voyage; h.toast(q && q.kind === 'riddle' && !q.done && q.pts.some((k) => hyp(k.x - n(2), k.z - n(3)) < 10) ? 'Close. The sand is softer here.' : 'Nothing but sand.'); } break; }
      case 'emote': { const q = this.players.get(n(1)); if (e[2] === 'bang') { if (q && !mine) { v.at(q, this, V); const y = q.yaw + (this.ships.find((s) => s.id === q.space)?.yaw ?? 0); P.smoke(V.x + fx(y), V.y + 1.4, V.z + fz(y), fx(y), 0, fz(y), 0.4); sound.play('pistol', V.x, V.y + 1, V.z); v.chars.get(q.id)?.swing(); } } break; }
      case 'say': { const q = this.players.get(n(1)); this.view.chars.get(n(1))?.say(1.5); h.chat(q?.name ?? 'Crew', SAYS[n(2)] ?? ''); sound.play('ui'); break; }
      case 'flare': v.flare(n(1), n(2), n(3)); sound.play('pistol', n(1), n(2), n(3)); break;
      case 'sinking': { const s = this.ships.find((q) => q.id === e[1]); if (s) { P.boom(s.x, 2, s.z, 0.9); sound.play('crash', s.x, 0, s.z); } if (n(2) === 0) { h.banner('She is going down', 'Swim clear'); sound.play('lose'); save.stats.lost = (save.stats.lost ?? 0) + 1; } else { h.banner(`${e[3]} is sunk`, 'Gather what floats'); sound.play('win'); save.stats.sunk = (save.stats.sunk ?? 0) + 1; this.crest(); } store(); break; }
      case 'crash': { const s = this.ships.find((q) => q.id === e[1]); if (!s) break; sound.play('crash', s.x, 0, s.z); shake(s.x, s.z, Math.min(1, n(2) * 0.12), 40); P.chips(s.x + fx(s.yaw) * 7, 1, s.z + fz(s.yaw) * 7, 18, 0.55, 0.38, 0.24, 1.4); break; }
      case 'shot': { P.smoke(n(2), n(3), n(4), (n(5) - n(2)) * 0.05, 0, (n(7) - n(4)) * 0.05, 0.4); v.flashAt(n(2), n(3), n(4), 0.5, 1, 0.7, 0.8); sound.play('pistol', n(2), n(3), n(4)); for (let i = 1; i < 9; i++) { const k = i / 9; P.add(n(2) + (n(5) - n(2)) * k, n(3) + (n(6) - n(3)) * k, n(4) + (n(7) - n(4)) * k, 0, 0, 0, 0.05, 0.16, 0.6, 1, 0.75, -0.9); } break; }
      // the bow drops off a crest and bursts through the next wave
      case 'plunge': { const s = this.ships.find((q) => q.id === e[1]); if (!s) break; const k = n(2), sp = spec(s); for (let i = 0; i < 7; i++) { const a = i / 3 - 1; toWorld(s, a * sp.B * 0.55, 0.6, -sp.L * (0.5 - Math.abs(a) * 0.14), V); P.splash(V.x, Math.max(V.y, waveHeight(V.x, V.z, this.env.t)), V.z, 1.2 + k * 1.6); } toWorld(s, 0, 1, -sp.L * 0.45, V); sound.play('splash', V.x, V.y, V.z, 1.4); sound.play('thud', V.x, V.y, V.z, 0.5 + k); if (this.player.space === s.id) { this.player.legs.jolt(k, !!this.player.st); v.shake = Math.max(v.shake, 0.25 + k * 0.35); } break; }
      case 'broach': { const s = this.ships.find((q) => q.id === e[1]); if (!s) break; for (let i = -3; i <= 3; i++) { toWorld(s, n(2) * spec(s).B * 0.5, 1.4, i * 2, V); P.splash(V.x, V.y, V.z, 1.5); } sound.play('splash', s.x, s.y, s.z, 1.3); if (this.player.space === s.id) { this.player.legs.jolt(0.7, !!this.player.st); h.toast('She is taking it over the side. Point her bow at the waves!'); } break; }
      case 'slam': { const s = this.ships.find((q) => q.id === e[1]); if (!s) break; toWorld(s, n(2), spec(s).deckY, n(3), V); P.chips(V.x, V.y + 0.3, V.z, 22, 0.6, 0.42, 0.26, 1.6); P.splash(V.x, V.y + 0.4, V.z, 1.4); sound.play('crash', V.x, V.y, V.z, 0.9); shake(V.x, V.z, 0.9, 24); break; }
      case 'kraken': if (n(1) === 1) { h.banner('Kraken!', 'The sea has gone black'); sound.play('roar'); v.shake = 1; v.startle(c.x, c.z, 200); this.hint('kraken'); } break;
      case 'bolt': v.strike(n(1), n(2)); { const d = hyp(n(1) - c.x, n(2) - c.z); setTimeout(() => sound.play('thunder', undefined, undefined, undefined, clamp(1.1 - d / 400, 0.2, 1)), Math.min(2500, d * 3)); } break;
    }
  }
  private rep(f: Fac, n: number) { const a = level(save.rep[f]); save.rep[f] += Math.round(n); const b = level(save.rep[f]); if (b > a) { this.hud.banner(`Level ${b}`, praise(f, b, a)); sound.play('win'); } }

  // ───────────── multiplayer ─────────────
  async openCrew(code = newCode()) { if (this.online || !this.sim) return this.net.code; this.roster.clear(); this.netStatus = 'wait'; const c = await this.net.host(code); this.startTimer(); return c; }
  closeCrew() { this.net.stop(); for (const id of [...this.players.keys()]) if (id !== this.meId) this.sim?.leave(id); this.roster.clear(); this.stopTimer(); this.netStatus = ''; this.menus.refresh(); }
  join(code: string) { const w = this.log.read(true); if (w?.code === code && w.uid) this.uid = w.uid; this.quitNet(); this.knocked = false; this.rejoin = 1; this.netStatus = 'search'; void this.net.join(code); }
  cancelJoin() { clearTimeout(this.joinT); this.rejoin = 0; this.net.stop(); this.netStatus = ''; }
  private quitNet() { clearTimeout(this.joinT); this.net.stop(); this.roster.clear(); }
  private status(s: string) { this.netStatus = s; if (s === 'fail' && this.net.role === 'client') { const c = this.net.code; this.net.stop(); this.netStatus = 'retry'; if (this.rejoin && this.rejoin++ < 14) this.joinT = window.setTimeout(() => void this.net.join(c), 900); else { this.netStatus = 'gone'; if (this.mode === 'play') { this.quit('Lost touch with the crew.'); return; } } this.net.code = c; } this.menus.refresh(); }
  /** A guest says who they are, and again until there is an answer: a line can break just then, and the link outlives it. */
  private linkOpen(l: Link) { if (this.net.role !== 'client' || l.pid) return; l.send(['hi', { v: PROTO, name: save.name, look: save.look, peer: this.net.peerId, uid: this.uid, run: this.run }]); setTimeout(() => { if (this.net.links.includes(l)) this.linkOpen(l); }, 5000); }
  private linkClose(l: Link, why: string) { if (this.net.role === 'host') { const r = this.roster.get(l.pid); if (l.pid) { this.sim?.leave(l.pid); this.roster.delete(l.pid); if (r) this.hud.toast(`${r.name} has gone ashore.`); this.metaK = ''; } } else if (this.net.role === 'client') { const c = this.net.code; if (why === 'left') { this.quit('The host has ended the voyage.', true); return; } if (why === 'no') return; if (this.mode === 'play') { this.away = true; this.hud.toast('Lost the host. Reconnecting.'); } this.rejoin = 1; this.net.stop(); this.joinT = window.setTimeout(() => void this.net.join(c), 700); } this.menus.refresh(); }
  private linkMsg(l: Link, m: any[]) {
    if (this.net.role === 'host') { if (!m[1]) return; /* a guest never says nothing */ if (m[0] === 'hi') m[1] = hello(m[1]); }
    const S = this.sim; if (this.net.role === 'host' && S) { switch (m[0]) {
      case 'hi': { if (m[1].v !== PROTO) { const w = clash(+m[1].v, PROTO); l.send(['no', w.guest, w.why]); if (this.news !== w.host) { this.news = w.host; this.hud.tip(w.host, 9); this.menus.refresh(); setTimeout(() => { this.news = ''; this.menus.refresh(); }, 60000); } return; } if (m[1].probe) { l.send(['yo']); return; } if (l.pid) { l.send(['ok', { id: l.pid, code: this.net.code }]); this.metaK = this.itemK = this.voyK = ''; return; } for (const [pid, r] of [...this.roster]) if (r.uid && r.uid === m[1].uid) { const o = this.net.links.find((q) => q.pid === pid); if (o && (r.run === m[1].run || performance.now() - o.last > 4000)) this.net.drop(o, 'replaced'); /* or else it is a second window of the same browser, and the two would throw each other out for ever */ } if (this.players.size >= MAX_CREW) { l.send(['no', 'That crew is full.', 'full']); return; } const id = this.nextPid++; l.pid = id; const name = String(m[1].name ?? 'Sailor').slice(0, 18), look = (Array.isArray(m[1].look) ? m[1].look : save.look).slice(0, 6).map((q: unknown) => Math.abs(Math.floor(+(q as number) || 0))); const s = S.mine, q = this.mkPlayer(id, name, 0, 2, 0, s?.id ?? 0); q.look = look; if (s) { const sp = spec(s); q.x = sp.spawn.x; q.y = sp.deckY; q.z = sp.spawn.z; } S.join(q); this.roster.set(id, { name, peer: String(m[1].peer ?? ''), kind: l.kind, uid: String(m[1].uid ?? ''), run: m[1].run }); l.send(['ok', { id, code: this.net.code }]); this.metaK = this.itemK = this.voyK = ''; this.netSend(1); l.send(['e', [['memo', this.memories()]]]); this.hud.toast(`${name} has come aboard!`, 'gold'); sound.play('win'); this.menus.refresh(); this.ringAll(); break; }
      case 'p': { const q = this.players.get(l.pid); if (!q) return; q.seen = performance.now(); pose(q, m[1], this.ships); break; }
      case 'a': knock(S, l.pid, m[1]); break;
      case 'me': { const q = this.players.get(l.pid), r = this.roster.get(l.pid); if (q && r) { q.look = sailorLook(m[1].look); q.name = text(m[1].name, 18, q.name); r.name = q.name; r.peer = text(m[1].peer, 99, r.peer); this.metaK = ''; } break; }
    } return; }
    if (this.net.role !== 'client') return; switch (m[0]) {
      case 'no': { const c = this.net.code, t = turned(m[2], String(m[1])); clearTimeout(this.joinT); this.net.drop(l, 'no'); this.net.stop();
        // full, and we were aboard a moment ago: the fourth place may be our own, kept for the page that was closed. Knock once more when it has been given up.
        if (m[2] === 'full' && !this.knocked && this.log.read(true)?.code === c) { this.knocked = true; this.netStatus = 'full'; this.joinT = window.setTimeout(() => void this.net.join(c), 15000); this.menus.refresh(); break; }
        this.rejoin = 0; this.netStatus = ''; if (this.mode === 'play') this.quit(t); else { this.showTitle(); this.menus.title(t); } if (m[2] === 'ver') this.menus.newer(c); break; }
      case 'ok': { if (l.pid) break; const again = this.mode === 'play'; this.knocked = false; l.pid = m[1].id; this.meId = m[1].id; this.rejoin = 1; this.away = false; this.netStatus = l.kind; this.sim = null; this.ships = []; this.mobs = []; this.items = []; this.voyage = null; this.players = new Map(); this.players.set(this.meId, this.mkPlayer(this.meId, save.name, 0, 2, 0, 0)); this.tgt.ships.clear(); this.tgt.mobs.clear(); this.tgt.players.clear(); this.snapAt = 0; this.lastSeq = -1; this.wantSpawn = !again || !!this.player.space; if (!again) { this.begin(); this.fade(true); } else { this.player.carry = 0; this.act(['creel', ...save.creel]); } this.log.write(); break; } // after a break the host knows us under a new number, with an empty creel
      case 'm': this.meta(m[1]); break; case 's': this.snap(m); break; case 'e': for (const e of m[1] as Ev[]) this.on(e); break; case 'i': { const L = m[1] as any[]; this.items = L.map((a) => ({ id: a[0], k: a[1], x: a[2], y: a[3], z: a[4], yaw: a[5], space: a[6], holder: a[7], fl: !!(a[8] & 1), bag: !!(a[8] & 2), fuse: a[9], voy: a[10] })); break; } case 'v': this.voyage = m[1]; break;
    }
  }
  private wantSpawn = false; private info = new Map<number, Pick<ShipS, 'kind' | 'team' | 'look' | 'name' | 'seed' | 'feats' | 'scars'>>();
  private meta(d: { s: any[]; r: any[] }) { this.info.clear(); for (const a of d.s) this.info.set(a[0], { kind: a[1], team: a[2], look: a[3], name: a[4], seed: +a[5] || undefined, feats: Array.isArray(a[6]) ? (a[6] as ShipS['feats']) : undefined, scars: Array.isArray(a[7]) ? a[7] : undefined }); for (const s of this.ships) { const i = this.info.get(s.id); if (i) Object.assign(s, i); } this.roster.clear(); for (const a of d.r) { this.roster.set(a[0], { name: a[1], peer: a[3], kind: '' }); let q = this.players.get(a[0]); if (!q) { q = this.mkPlayer(a[0], a[1], 0, -50, 0, 0); this.players.set(a[0], q); } if (a[0] !== this.meId) { q.name = a[1]; q.look = a[2]; } } for (const id of [...this.players.keys()]) if (id !== this.meId && !this.roster.has(id)) this.players.delete(id); this.ringAll(); this.menus.refresh(); }
  ringAll() { const L = [...this.roster.entries()].filter(([id]) => id !== this.meId).map(([, r]) => r.peer).filter(Boolean); this.net.ring(L); }
  async mic(on: boolean) { const ok = await this.net.setMic(on, [...this.roster.entries()].filter(([id]) => id !== this.meId).map(([, r]) => r.peer).filter(Boolean)); if (!ok) this.hud.toast('The microphone is blocked. Allow it in your browser settings.'); this.menus.refresh(); }
  /** Tell the host about a new coat or hat. */
  tellLook() { if (this.net.role === 'client') this.net.links[0]?.send(['me', { look: save.look, name: save.name, peer: this.net.peerId }]); else this.metaK = ''; }
  private netSend(dt: number) {
    if (this.net.role === 'solo') return; this.sendT -= dt; if (this.net.role === 'client') { if (this.sendT > 0) return; this.sendT = 0.066; const q = this.players.get(this.meId), l = this.net.links[0]; if (q && l && !this.away) l.send(['p', [r2(q.x), r2(q.y), r2(q.z), r2(q.yaw), r2(q.pitch), q.space, q.anim, q.tool, Math.round(q.hp), q.st, r2(q.sp), q.dead ? 1 : 0, q.fi ?? []]], true); if (this.snapAt && performance.now() - this.snapAt > 3000 !== this.away && l) { this.away = !this.away; if (this.away) this.hud.toast('The host has stepped away. Holding the sea still.'); } return; }
    if (!this.net.links.length || !this.sim) { this.evq.length = 0; return; } if (this.evq.length) { this.net.all(['e', this.evq]); this.evq = []; } this.itemT -= dt; if (this.itemT < 0) { this.itemT = 0.12; const k = this.items.map((i) => `${i.id}${i.holder}${i.space}${i.fl ? 1 : 0}${i.bag ? 1 : 0}${Math.ceil(i.fuse)}${Math.round(i.x / (i.fl ? 3 : 0.2))}${Math.round(i.z / (i.fl ? 3 : 0.2))}`).join('|'); if (k !== this.itemK) { this.itemK = k; this.net.all(['i', this.items.map((i) => [i.id, i.k, r2(i.x), r2(i.y), r2(i.z), r2(i.yaw), i.space, i.holder, (i.fl ? 1 : 0) | (i.bag ? 2 : 0), r2(i.fuse), i.voy ?? 0])]); } const me = this.players.get(this.meId)!; const M = { s: this.ships.map((s) => [s.id, s.kind, s.team, s.look, s.name, s.seed ?? 0, s.feats ?? 0, s.scars ?? 0]), r: [[this.meId, me.name, me.look, this.net.peerId], ...[...this.roster].filter(([id]) => id !== this.meId).map(([id, r]) => [id, r.name, this.players.get(id)?.look ?? [0, 0, 0, 0, 0, 0], r.peer])] }, mk = JSON.stringify(M); if (mk !== this.metaK) { this.metaK = mk; this.net.all(['m', M]); } const vk = JSON.stringify(this.voyage && { ...this.voyage, x: Math.round(this.voyage.x / 4), z: Math.round(this.voyage.z / 4) }); if (vk !== this.voyK) { this.voyK = vk; this.net.all(['v', this.voyage]); } }
    this.snapT -= dt; if (this.snapT > 0) return; this.snapT = 0.066; const e = this.env; const P = [...this.players.values()]; const near = (x: number, z: number) => P.some((p) => { this.view.at(p, this, W); return hyp(W.x - x, W.z - z) < 300; });
    this.net.all(['s', this.seq++, [r3(e.t), +e.day.toFixed(4), r3(e.wind), r2(e.windF), r2(e.storm), Math.round(e.sx), Math.round(e.sz), r2(e.fog), r2(e.ink), r2(e.inkX), r2(e.inkZ), e.fort, e.vault, e.almanac ?? 0, e.deep ?? '', e.tale ?? '', r2(e.gx ?? 0), r2(e.gz ?? 0), e.lit ?? 0], this.ships.map((s) => { const o = offsets(s); return [s.id, r2(s.x), r2(o[0]), r2(s.z), r3(s.yaw), r3(o[1]), r3(o[2]), r2(s.v), r3(s.yr), r2(s.wheel), r2(s.sail), r2(s.sailT), r2(s.trim), r2(s.trimT), (s.auto ? 1 : 0) | (s.anchorDown ? 2 : 0), r2(s.anchor), s.holes, s.patched, r3(s.water), r3(s.sink), s.balls, s.planks, s.food, s.held, s.cd.map(r2)]; }), this.mobs.filter((m) => m.space || near(m.x, m.z)).map((m) => [m.id, m.type, m.v, r2(m.x), r2(m.y), r2(m.z), r2(m.yaw), Math.round(m.hp), m.mhp, m.st, r2(m.t), m.space, r2(m.tx), r2(m.tz), r2(m.a ?? 0), r2(m.sp ?? 0), m.name ?? 0]), P.map((p) => [p.id, r2(p.x), r2(p.y), r2(p.z), r2(p.yaw), r2(p.pitch), p.space, p.anim, p.tool, Math.round(p.hp), p.carry, p.st, r2(p.sp), p.dead ? 1 : 0, p.fi ?? []])], true);
  }
  private snap(m: any[]) {
    if (m[1] <= this.lastSeq) return; this.lastSeq = m[1]; const now = performance.now(), e = this.env, a = m[2]; if (this.away) this.away = false; if (!this.snapAt || Math.abs(a[0] - e.t) > 0.4) e.t = a[0]; else e.t += (a[0] - e.t) * 0.1; this.snapAt = now; const old = e.fort * 2 + e.vault; [e.day, e.wind, e.windF, e.storm, e.sx, e.sz, e.fog, e.ink, e.inkX, e.inkZ, e.fort, e.vault, e.almanac, e.deep, e.tale, e.gx, e.gz, e.lit] = a.slice(1); if (old !== e.fort * 2 + e.vault) syncDoors(e); setStorm(e);
    const T = this.tgt; const sid = new Set<number>(); for (const q of m[3]) { sid.add(q[0]); let s = this.ships.find((k) => k.id === q[0]); const i = this.info.get(q[0]); if (!s) { if (!i) continue; s = { id: q[0], ...i, x: q[1], y: q[2], z: q[3], yaw: q[4], pitch: q[5], roll: q[6], v: q[7], yr: q[8] } as ShipS; this.ships.push(s); } T.ships.set(q[0], [q[1], q[2], q[3], q[4], q[5], q[6], now, q[7], q[8]]); s.wheel = q[9]; s.sail = q[10]; s.sailT = q[11]; s.trim = q[12]; s.trimT = q[13]; s.auto = !!(q[14] & 1); s.anchorDown = !!(q[14] & 2); s.anchor = q[15]; s.holes = q[16]; s.patched = q[17]; s.water = q[18]; s.sink = q[19]; s.balls = q[20]; s.planks = q[21]; s.food = q[22]; s.held = q[23]; s.cd = q[24]; } if (this.ships.some((s) => !sid.has(s.id))) this.ships = this.ships.filter((s) => sid.has(s.id));
    const mid = new Set<number>(); for (const q of m[4]) { mid.add(q[0]); let b = this.mobs.find((k) => k.id === q[0]); const was = T.mobs.get(q[0]), gap = was ? Math.max(0.03, (now - was.at) / 1000) : 1; if (!b) { b = { id: q[0], type: q[1] as MobType, v: q[2], x: q[3], y: q[4], z: q[5], yaw: q[6] } as Mob; this.mobs.push(b); } if (b.space !== q[11]) { b.x = q[3]; b.y = q[4]; b.z = q[5]; } T.mobs.set(q[0], { x: q[3], y: q[4], z: q[5], yaw: q[6], vx: was ? clamp((q[3] - was.x) / gap, -20, 20) : 0, vz: was ? clamp((q[5] - was.z) / gap, -20, 20) : 0, at: now }); b.hp = q[7]; b.mhp = q[8]; if (b.st !== q[9] || Math.abs((b.t ?? 0) - q[10]) > 0.3) b.t = q[10]; b.st = q[9]; b.space = q[11]; b.tx = q[12]; b.tz = q[13]; b.a = q[14]; b.sp = q[15]; b.name = q[16] || undefined; } if (this.mobs.some((b) => !mid.has(b.id))) { this.mobs = this.mobs.filter((b) => mid.has(b.id)); for (const k of T.mobs.keys()) if (!mid.has(k)) T.mobs.delete(k); }
    for (const q of m[5]) { let p = this.players.get(q[0]); if (!p) continue; if (q[0] === this.meId) { p.carry = q[10]; continue; } const was = T.players.get(q[0]), gap = was ? Math.max(0.03, (now - was.at) / 1000) : 1, jump = !was || p.space !== q[6] || Math.hypot(q[1] - p.x, q[3] - p.z) > 8; if (jump) { p.x = q[1]; p.y = q[2]; p.z = q[3]; p.yaw = q[4]; } T.players.set(q[0], { x: q[1], y: q[2], z: q[3], yaw: q[4], pitch: q[5], vx: jump ? 0 : (q[1] - was!.x) / gap, vz: jump ? 0 : (q[3] - was!.z) / gap, at: now }); p.space = q[6]; p.anim = q[7]; p.tool = q[8]; p.hp = q[9]; p.carry = q[10]; p.st = q[11]; p.sp = q[12]; p.dead = !!q[13]; p.fi = q[14]; }
    if (this.wantSpawn) { const s = this.myShip(); if (s) { this.wantSpawn = false; const sp = spec(s); this.player.place(sp.spawn.x + (this.meId % 3) * 0.7 - 0.7, sp.deckY + 0.1, sp.spawn.z, s.id, 0); this.fade(false); this.hint('move'); setTimeout(() => { if (this.mode === 'play') this.hint('aboard'); }, 7500); } }
  }
  /** Between snapshots a client sails on by dead reckoning and eases toward the truth. */
  private glide(dt: number) {
    if (this.away) return; const e = this.env, now = performance.now(), T = this.tgt; e.t += dt; for (const s of this.ships) { const q = T.ships.get(s.id); if (!q) continue; s.v = damp(s.v, q[7], 8, dt); s.yr = damp(s.yr, q[8], 8, dt); s.yaw = wrapPi(s.yaw + s.yr * dt); s.x += fx(s.yaw) * s.v * dt; s.z += fz(s.yaw) * s.v * dt; const age = Math.min(0.4, (now - q[6]) / 1000), y = q[3] + q[8] * age, tx = q[0] + fx(y) * q[7] * age, tz = q[2] + fz(y) * q[7] * age; if (hyp(tx - s.x, tz - s.z) > 12) { s.x = tx; s.z = tz; s.yaw = y; } s.x = damp(s.x, tx, 3.5, dt); s.z = damp(s.z, tz, 3.5, dt); s.yaw = dampAngle(s.yaw, y, 3.5, dt); followShip(s, e.t, dt, q[1], q[4], q[5]); }
    for (const m of this.mobs) { const q = T.mobs.get(m.id); m.t += dt; if (!q) continue; const a = Math.min(0.25, (now - q.at) / 1000); m.x = damp(m.x, q.x + q.vx * a, 11, dt); m.z = damp(m.z, q.z + q.vz * a, 11, dt); m.y = damp(m.y, q.y, 11, dt); m.yaw = dampAngle(m.yaw, q.yaw, 10, dt); } for (const p of this.players.values()) { const q = T.players.get(p.id); if (!q || p.id === this.meId) continue; const a = Math.min(0.2, (now - q.at) / 1000); p.x = damp(p.x, q.x + q.vx * a, 12, dt); p.z = damp(p.z, q.z + q.vz * a, 12, dt); p.y = damp(p.y, q.y, 14, dt); p.yaw = dampAngle(p.yaw, q.yaw, 12, dt); p.pitch = damp(p.pitch, q.pitch, 12, dt); } for (const i of this.items) { if (i.fuse > 0) i.fuse -= dt; if (i.bag && !i.fl) i.y += dt * 2.3; }
  }
  // A hidden tab gets no animation frames. A worker keeps the host's sea moving so the crew can play on.
  private startTimer() { if (this.timer) return; try { this.timer = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),50)'], { type: 'text/javascript' }))); this.timer.onmessage = () => { if (!document.hidden || this.net.role !== 'host') return; const now = performance.now(), dt = Math.min(0.5, (now - (this.bgLast || now)) / 1000); this.bgLast = now; if (this.mode !== 'play') return; this.advance(dt); this.netSend(dt); }; } catch { /* the host simply pauses when hidden */ } }
  private stopTimer() { this.timer?.terminate(); this.timer = null; }
  private vis() { this.bgLast = 0; if (document.hidden) { this.input.reset(); sound.sleep(true); } else { sound.sleep(false); this.net.wake(); this.view.gov.hold(1.5); if (this.mode === 'play') void this.keepAwake(); } }
  /** Handy from the console and the tests. */
  world = { ground, islands, spec, dives: DIVES, save, spots: () => spots(this.env) }; /** what was done on the islands so far, as a newcomer hears it */ memories = () => JSON.stringify(memo);
}
