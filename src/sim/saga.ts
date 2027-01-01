import { clamp, hyp, TAU } from '../core/math';
import { atDoor, BOTTLE, COLD, CRAB, DOOR, DUEL, HILL, KEY, MAGPIE, MORNING, NIGHT, QUICK, REED, RIVAL, sagaPlaces, SONG, WIDOW } from '../world/saga';
import { ground, islandAt, islands } from '../world/world';
import { CAIRN, COILER, FOES, LADY, PINCER } from './foes';
import type { Act, PlayerS, ShipS } from './types';
import { spec } from './types';
import type { Sim } from './sim';

/** Marks the people of this story among the mobs. */
const CAST = -11;
const BEAST: Record<number, number> = { [CRAB]: PINCER, [HILL]: CAIRN, [WIDOW]: LADY, [COLD]: COILER };
/** How long the songs of the glass choir are. */
export const SONGS = [3, 4, 5];
/** The host's side of The Map With No Edge. It runs beside everything else; the other tales have the sky while they are told. */
export class Saga {
  /** chapter, or -1 */ k = -1; private t = 0; private look = 0; private foe = 0; private song: number[] = []; private heard = 0; private round = 0; private half = false; private away = 0;
  constructor(private S: Sim) {}
  private to(k: number, who = 0) { this.k = k; this.t = 0; this.half = false; this.foe = 0; this.song = []; this.heard = this.round = 0; this.S.env.saga = k + 1; if (k >= 0) { this.S.ev('saga', who, 'part', k); const b = BEAST[k]; if (b !== undefined) this.S.foes.rest.delete(b); } }
  /** The story holds the sky: from the road of lights to the morning. */
  get sky() { return this.k >= NIGHT && this.out(); }
  private out() { const s = this.S.mine; return !!s && !s.sink && hyp(s.x, s.z) > 0 && [...this.S.players.values()].some((p) => p.space === s.id) && !islands.some((i) => hyp(i.x - s.x, i.z - s.z) < i.r + 60); }
  /** Times the normal speed of the day. */
  get clock() {
    const d = this.S.env.day, late = d > 0.86 || d < 0.08; if (this.k === WIDOW) { const B = islands.find((i) => i.name === FOES[LADY].lair![0])!; return !late && this.S.alive().some((p) => { const w = this.S.place(p); return hyp(w.x - B.x, w.z - B.z) < B.r + 30; }) ? 22 : late ? 0.3 : 1; }
    if (this.k === MORNING) return this.t < 9 ? 0.05 : d > 0.27 && d < 0.8 ? 1 : 13; if (this.k >= NIGHT && this.out()) return late ? 0.05 : 24; return 1;
  }
  act(p: PlayerS, a: Act): boolean {
    if (a[0] !== 'saga') return false; const P = sagaPlaces(), w = this.S.place(p), near = (q: { x: number; y: number; z: number }, r: number) => !p.space && hyp(w.x - q.x, w.z - q.z) < r && Math.abs(p.y - q.y) < 4;
    switch (a[1]) {
      case 'begin': if (this.k < 0) { const k = clamp(Math.floor(+a[2] || 0), 0, KEY); this.to(k > NIGHT ? NIGHT : k); } break;
      case 'stop': if (this.k >= 0) { this.end(); this.S.ev('saga', 0, 'stop'); } break;
      case 'bottle': if (this.k === BOTTLE && near(P.lamp, 5)) this.to(CRAB, p.id); break;
      case 'feather': if (this.k === MAGPIE && near(P.magpie, 6)) this.to(COLD, p.id); break;
      case 'hum': if (this.k === SONG && near(P.choir, 7)) this.play(); break;
      case 'bell': if (this.k === SONG && near(P.choir, 7)) this.ring(clamp(Math.floor(+a[2] || 0), 0, 4)); break;
      case 'key': if (this.k === KEY && p.space && p.space === this.S.mine?.id && atDoor(w.x, w.z) < 200) this.to(MORNING, p.id); break;
    }
    return true;
  }
  /** The choir hums the tune again. */
  private play() { const r = this.S.r; if (!this.song.length) for (let i = 0; i < SONGS[this.round]; i++) { let n = r.int(0, 4); if (n === this.song[i - 1]) n = (n + 1 + r.int(0, 3)) % 5; this.song.push(n); } this.heard = 0; this.S.ev('saga', 0, 'song', this.song.join(''), this.round); }
  private ring(n: number) {
    const S = this.S; if (!this.song.length) { S.ev('saga', 0, 'bell', n, 0); return; } const good = this.song[this.heard] === n; S.ev('saga', 0, 'bell', n, good ? 1 : -1); if (!good) { this.heard = 0; return; }
    if (++this.heard < this.song.length) return; this.song = []; this.heard = 0; this.round++; if (this.round < SONGS.length) { S.ev('saga', 0, 'verse', this.round); return; } const P = sagaPlaces().choir; S.spawnItem('chest2', P.x + 1, P.y + 1, P.z, 0, { keep: S.env.t + 900 }); this.to(QUICK);
  }
  /** One of the great ones was beaten. */
  felled(v: number) { if (BEAST[this.k] === v) this.to(this.k + 1); }
  /** A ship of the others went down. */
  sunk(s: ShipS) { if (this.k === QUICK && s.id === this.foe) this.to(WIDOW); }
  /** Somebody of the story fell. */
  fell(name?: string) { if (this.k === DUEL && name === REED) this.to(KEY); }
  private end() { this.k = -1; this.S.env.saga = 0; const S = this.S; S.mobs = S.mobs.filter((m) => m.voy !== CAST); }
  step(dt: number) {
    if (this.k < 0) return; const S = this.S, s = S.mine; this.t += dt; this.look -= dt; const now = this.look < 0; if (now) this.look = 0.7; if (!now && this.k !== MORNING) return;
    if (this.k === QUICK) { // she is never far away, if you are out at sea
      const q = S.ships.find((k) => k.id === this.foe); if (q && (q.sink || (s && hyp(q.x - s.x, q.z - s.z) < 800))) { this.away = 0; return; } if (!s || s.sink || this.t < 8 || S.krak || S.hunt.whale || S.tales.storm || !this.out() || islands.some((i) => i.type === 'haven' && hyp(i.x - s.x, i.z - s.z) < i.r + 160)) return; if ((this.away += 0.7) < 6) return;
      for (let i = 0; i < 50; i++) { const a = S.r.range(0, TAU), d = S.r.range(170, 340), x = s.x + Math.cos(a) * d, z = s.z + Math.sin(a) * d; if (hyp(x, z) > 1120 || ground(x, z) > -10 || islandAt(x, z, 8)) continue; const e = S.enemy(x, z, s.kind === 'brig' || S.players.size > 1 ? 'brig' : 'cutter', RIVAL); S.chase(e, s); this.foe = e.id; this.away = 0; S.ev('saga', 0, 'quick'); break; }
    } else if (this.k === NIGHT) { if (s && this.out() && atDoor(s.x, s.z) < 78) { S.ev('saga', 0, 'rise'); this.to(DUEL); } }
    else if (this.k === DUEL) {
      if (!s || s.sink || atDoor(s.x, s.z) > 330) { S.mobs = S.mobs.filter((m) => m.voy !== CAST); this.to(NIGHT); return; } const sp = spec(s), n = S.players.size, H = S.mobs.find((m) => m.voy === CAST && m.v === 4);
      if (!H) { if (this.t > 7 && [...S.players.values()].some((p) => p.space === s.id && p.hp > 0)) S.mob('d', 0, sp.capstan.z + 2.4, 4, { st: 'rise', space: s.id, y: sp.deckY, voy: CAST, name: REED, mhp: 300 + n * 90, home: { x: 0, z: 0, r: 12 } }); return; }
      if (!this.half && H.hp < H.mhp * 0.5) { this.half = true; S.ev('saga', 0, 'half'); for (let i = 0; i < 1 + n; i++) S.mob('d', (i % 2 ? 1 : -1) * 1.1, sp.capstan.z + 1.6 + i * 1.3, i % 3, { st: 'rise', space: s.id, y: sp.deckY, voy: CAST, home: { x: 0, z: 0, r: 12 } }); }
    } else if (this.k === KEY) { if (s && atDoor(s.x, s.z) > 420) this.to(NIGHT); else S.mobs = S.mobs.filter((m) => m.voy !== CAST); }
    else if (this.k === MORNING && s && this.t > 6 && this.t - dt <= 6) { // and there was a good deal of gold as well
      ['chest4', 'idol', 'chest3', 'chest4', 'chest3', 'idol', 'chest2', 'chest3'].forEach((k, i) => { const a = (i / 8) * TAU; S.spawnItem(k, s.x + Math.cos(a) * 11, 0, s.z + Math.sin(a) * 11, 0, { keep: S.env.t + 1200 }); });
    } else if (this.k === MORNING && this.t > 90) this.end();
  }
}
export { DOOR };
