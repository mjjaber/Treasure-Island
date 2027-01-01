import * as THREE from 'three';
import { sound, voices } from '../core/audio';
import { clamp, hyp } from '../core/math';
import { save, store } from '../core/save';
import type { Game } from '../game';
import { FIREBIRD, Pet, perches, PETS, quills } from '../world/pets';

voices({
  squawk: (v) => { const f = 620 + Math.random() * 260; v.tone(0, 'sawtooth', f, f * 1.7, 0.08, 0.09, 0.01); v.tone(0.09, 'sawtooth', f * 1.7, f * 0.8, 0.09, 0.16, 0.01); v.air(0, 0.14, 0.24, f * 3, f * 2, 'bandpass', 3, 0.01); if (Math.random() < 0.6) { v.tone(0.3, 'sawtooth', f * 1.2, f * 1.9, 0.06, 0.1, 0.01); v.air(0.3, 0.1, 0.14, f * 3, f * 4, 'bandpass', 3, 0.01); } },
  alarmbird: (v) => { for (let i = 0; i < 3; i++) { v.tone(i * 0.17, 'sawtooth', 900, 1500, 0.1, 0.12, 0.01); v.air(i * 0.17, 0.16, 0.12, 3200, 2400, 'bandpass', 2, 0.01); } },
  tickbird: (v) => { for (let i = 0; i < 4; i++) v.air(i * 0.12, 0.2, 0.025, 3800, 2600, 'bandpass', 6); v.bell(0.5, 88, 0.06); },
  ghostbird: (v) => { v.tone(0, 'sine', 740, 1108, 0.07, 0.7, 0.2); v.tone(0.35, 'sine', 1108, 660, 0.06, 0.9, 0.2); },
  firebird: (v) => { [76, 81, 85, 88].forEach((n, i) => { const f = 440 * 2 ** ((n - 69) / 12); v.tone(i * 0.13, 'sine', f * 0.97, f, 0.08, 0.9, 0.04); v.tone(i * 0.13, 'triangle', f * 2, f * 2, 0.02, 0.7, 0.04); }); v.air(0, 0.1, 0.9, 900, 3200, 'bandpass', 1, 0.2); },
  quill: (v) => { [69, 73, 76, 81, 85].forEach((n, i) => v.bell(i * 0.07, n, 0.09)); v.air(0, 0.1, 0.8, 1200, 6000, 'bandpass', 1.4, 0.1); },
  reborn: (v) => { v.air(0, 0.7, 1.6, 200, 3600, 'bandpass', 0.6, 0.3); v.tone(0, 'sine', 55, 110, 0.4, 1.6, 0.1); [57, 64, 69, 73, 76, 81, 88].forEach((n, i) => v.bell(0.3 + i * 0.09, n, 0.12)); },
});
type Use = { label: string; icon: string; hold?: number; run: () => void };
const W = new THREE.Vector3();
const KILL = ['Ha! Flat!', 'Did you see that? I did that.', 'Next!', 'That one still owed me a cracker.', 'Down he goes!'], HURT = ['You are leaking!', 'Eat something! Run! Both!', 'This is not how it is done!'], STORM = ['Oh no. Oh no no no. Waves.', 'Hold on to me! No, I will hold on to you!'];
/** The bird on our shoulder: how we win it, what it says, and what it does for us. */
export class Pets {
  private talk = 20; private ward = 0; private ash = 0; private warn = 0; private heal = 0; private near = new Set<number>(); private told = ''; private digT = 0; private missed = 0;
  constructor(private g: Game) {}
  get n() { return save.look[12] ?? 0; }
  get on(): Pet | null { return this.n ? PETS[this.n] ?? null : null; }
  private has(k: string) { return this.on?.gift === k; }
  get purse() { return this.has('purse') ? 1.1 : 1; } get edge() { return this.has('edge') ? 1.17 : this.has('aurora') ? 1.12 : 1; } get pace() { return this.has('swift') ? 1.25 : 1; } get glow() { return this.has('lamp') ? 2 : this.has('aurora') ? 1.8 : this.has('rise') ? 1.5 : 1; }
  /** Somebody else comes along, or nobody. */
  call(n: number) { if (n && !save.pets.includes(n)) return; const l = [...save.look]; while (l.length < 12) l.push(0); l[12] = n; save.look = l as never; const me = this.g.players.get(this.g.meId); if (me) me.look = [...save.look] as never; this.g.tellLook(); store(); if (n) { this.voice(); this.talk = 6; } }
  voice() { const n = this.n; this.g.player.wpos(W); sound.play(n === 8 ? 'tickbird' : n === 9 ? 'ghostbird' : n >= FIREBIRD ? 'firebird' : 'squawk', W.x, W.y + 1.5, W.z, 0.7); }
  say(t: string, wait = 30) { const p = this.on; if (!p) return; this.g.hud.chat(p.name, t); this.voice(); this.g.view.pets.chatter(this.g.meId); this.talk = wait + Math.random() * wait; }
  gain(n: number) {
    if (save.pets.includes(n) || !PETS[n]) return; const p = PETS[n], g = this.g; save.pets.push(n); save.stats.pets = save.pets.length; this.call(n); g.player.wpos(W); g.view.parts.spark(W.x, W.y + 1.5, W.z, 40, ...p.c); g.view.flashAt(W.x, W.y + 1.5, W.z, ...p.c, p.legend ? 3 : 1.2); if (p.legend) sound.sting('wonder'); sound.play(p.legend ? 'legend' : 'win'); g.hud.banner(p.name, p.what); g.hud.toast(p.does, 'gold'); g.hint('bird'); this.talk = 7;
  }
  uses(x: number, y: number, z: number, add: (x: number, z: number, r: number, u: Use) => void) {
    for (const q of perches()) {
      if (save.pets.includes(q.n) || hyp(q.x - x, q.z - z) > 4 || Math.abs(q.y - y) > 2.5) continue; const p = PETS[q.n], h = this.g.hud, night = this.g.view.sky.night > 0.5, no = (t: string) => () => { h.toast(t); sound.play('squawk', q.x, q.y + 1.3, q.z); }, N = p.n ?? 0; let label = 'Hold out your arm', icon = 'hand', run = () => this.gain(q.n), ok = true;
      if (p.want === 'gold') { label = `Hire it for ${N} gold`; icon = 'chest'; ok = save.gold >= N; run = ok ? () => { save.gold -= N; h.gold(save.gold); sound.play('coin'); this.gain(q.n); } : no(`It looks into your purse and laughs. ${N} gold.`); }
      else if (p.want === 'fish' || p.want === 'big') { let k = -1; for (let i = 0; i < save.creel.length; i += 2) if (p.want === 'fish' ? k < 0 || save.creel[i + 1] < save.creel[k + 1] : save.creel[i + 1] >= 3000 && (k < 0 || save.creel[i + 1] < save.creel[k + 1])) k = i; label = 'Offer a fish'; icon = 'fish'; ok = k >= 0; run = ok ? () => { save.creel.splice(k, 2); sound.play('eat'); this.gain(q.n); } : no(p.want === 'big' ? 'It wants a fish of three kilos or more from your creel.' : 'It wants a fish. Catch one: any will do.'); }
      else if (p.want === 'night' && !night) run = no('It is asleep with its eyes open. Come back at night.');
      else if (p.want === 'feathers') { const k = save.quills.length, all = quills().length; label = k >= all ? 'Lay the feathers in the nest' : 'An empty nest, still warm'; icon = 'fire'; ok = k >= all; run = ok ? () => { sound.play('reborn', q.x, q.y + 1, q.z, 1.4); const P = this.g.view.parts; for (let i = 0; i < 90; i++) P.add(q.x + (Math.random() - 0.5) * 1.2, q.y + 0.8, q.z + (Math.random() - 0.5) * 1.2, (Math.random() - 0.5) * 3, 2 + Math.random() * 8, (Math.random() - 0.5) * 3, 0.15 + Math.random() * 0.3, 1 + Math.random(), 1, 0.45 + Math.random() * 0.4, 0.12, -1, 0.4, -1); this.g.view.shake = Math.max(this.g.view.shake, 0.6); this.gain(q.n); } : no(`The stone is warm. Five golden feathers would fit here. You have ${k}.`); }
      add(q.x, q.z, 2.8, { label, icon, hold: ok ? 1.3 : undefined, run });
    }
  }
  /** Something died. */
  saw(k: string) { if (this.on && k !== 't' && Math.random() < 0.3 && this.talk < 40) this.say(KILL[Math.floor(Math.random() * KILL.length)], 25); }
  /** The ghost takes the blow. */
  shield(n: number) { if (!this.has('shield') || this.ward > 0 || n < 4) return false; this.ward = 30; const g = this.g; g.player.wpos(W); g.view.parts.spark(W.x, W.y + 1.3, W.z, 26, 0.45, 1, 0.92); sound.play('ghostbird', W.x, W.y + 1, W.z, 1.5); g.hud.toast('Echo took that one'); return true; }
  /** The phoenix burns, and we stand up again. */
  rise() { if (!this.has('rise') || this.ash > 0) return false; this.ash = 180; const g = this.g, p = g.player; p.hp = 70; p.air = 1; p.wpos(W); const P = g.view.parts; for (let i = 0; i < 80; i++) { const a = Math.random() * 6.28, v = 2 + Math.random() * 6; P.add(W.x, W.y + 0.8, W.z, Math.cos(a) * v, 1 + Math.random() * 6, Math.sin(a) * v, 0.14 + Math.random() * 0.25, 0.7 + Math.random() * 0.7, 1, 0.5 + Math.random() * 0.35, 0.15, -1, 0.5, -0.5); } g.view.flashAt(W.x, W.y + 1, W.z, 1, 0.55, 0.15, 4); g.view.shake = Math.max(g.view.shake, 0.8); sound.play('reborn'); g.hud.banner('Not today', 'Ashes burned for you. Three minutes, and it will be back.'); for (const m of g.mobs) if (m.type === 'd' && !m.space === !p.space && hyp(m.x - p.b.x, m.z - p.b.z) < 6) g.act(['hit', m.id, 40, (m.x - p.b.x) * 2, (m.z - p.b.z) * 2]); return true; }
  get burnt() { return this.ash > 0 && this.has('rise'); }
  update(dt: number) {
    const g = this.g, p = this.on, me = g.player; this.ward -= dt; this.ash -= dt; this.warn -= dt; me.wpos(W); g.view.pets.burnt = this.burnt;
    // golden feathers are picked up in passing
    if (!me.space) for (const q of quills()) if (!save.quills.includes(q.n) && hyp(q.x - W.x, q.z - W.z) < 1.8 && Math.abs(q.y - W.y) < 2.5) { save.quills.push(q.n); store(); const k = save.quills.length; sound.play('quill'); g.view.parts.spark(q.x, q.y + 1.2, q.z, 36, 1, 0.75, 0.25); g.view.flashAt(q.x, q.y + 1.2, q.z, 1, 0.7, 0.2, 2); g.hud.banner('A golden feather', k < 5 ? `${k} of 5. It is warm, and it hums.` : 'The last one. Somewhere on Kettle Isle a nest is glowing.'); }
    if (!save.pets.length && (this.missed += dt) > 2) { this.missed = 0; for (const q of perches()) if (hyp(q.x - W.x, q.z - W.z) < 16) g.hint('perch'); }
    if (!p || me.dead) return; this.talk -= dt; if (this.has('nurse') || this.has('aurora')) { if (me.hp < 100 && (this.heal += dt) > 1) { this.heal = 0; me.hp = Math.min(100, me.hp + 1.5); } }
    if (this.has('rise') && this.ash > -1 && this.ash <= 0) { this.ash = -2; g.hud.toast('Ashes is whole again', 'gold'); this.say('Where were we?'); }
    if (this.warn < 0) {
      this.warn = 0.6; const big = (t: string) => t === 'k' || t === 'm' || t === 'w', snap = g.mobs.find((m) => m.type === 'v' && m.v === 0 && m.st === 'sleep' && hyp(m.x - W.x, m.z - W.z) < 8), s = g.ships.find((q) => q.id === me.space);
      if (this.has('watch')) for (const m of g.mobs) { if ((m.type !== 'd' && m.type !== 'v') || m.st === 'down' || this.near.has(m.id)) continue; const q = m.space && m.space === me.space ? { x: me.b.x, z: me.b.z } : W, d = hyp(m.x - q.x, m.z - q.z); if ((m.space || 0) !== (me.space || 0) || d > 11) continue; this.near.add(m.id); const back = Math.cos(Math.atan2(-(m.x - q.x), -(m.z - q.z)) - me.yaw) < 0.2; if (back) { this.say(['Behind you!', 'Turn round! TURN ROUND!', 'Your back! Your BACK!'][m.id % 3], 15); sound.play('alarmbird'); this.warn = 4; } break; }
      if (snap && !this.near.has(snap.id)) { this.near.add(snap.id); if (Math.random() < 0.6) this.say('I do not like the look of that chest.', 15); }
      if (this.has('ships')) { for (const q of g.ships) if (q.team === 1 && !this.near.has(-q.id) && hyp(q.x - W.x, q.z - W.z) < 420) { this.near.add(-q.id); this.say('Sails! Bad ones! To your guns!', 20); g.mark = { x: q.x, z: q.z }; } for (const m of g.mobs) if (big(m.type) && !this.near.has(m.id)) { this.near.add(m.id); this.say(m.type === 'w' ? 'Thar she… that is a WHALE!' : 'Something enormous is below us. I thought you should know.', 20); } } void s;
      if (this.near.size > 80) this.near.clear();
    }
    if (this.has('dig') && g.voyage && !g.voyage.done && !me.space) { this.digT -= dt; let d = 99; for (const q of g.voyage.pts) if (!q.done && (g.voyage.kind === 'xmap' || g.voyage.kind === 'riddle')) d = Math.min(d, hyp(q.x - W.x, q.z - W.z)); if (d < 38 && this.digT < 0) { this.digT = clamp(d * 0.22, 1.2, 8); this.voice(); g.view.pets.chatter(g.meId); const k = d < 2.5 ? 'Here! Here! HERE!' : d < 8 ? 'Hot!' : d < 18 ? 'Warmer!' : 'Warm!'; if (k !== this.told) { this.told = k; g.hud.chat(p.name, k); } } }
    if (this.talk < 0) { const e = g.env, bad = me.hp < 35, storm = e.storm > 0.5 && !!me.space; this.say(bad ? HURT[Math.floor(Math.random() * 3)] : storm && Math.random() < 0.5 ? STORM[Math.floor(Math.random() * 2)] : p.says[Math.floor(Math.random() * p.says.length)], 55); }
  }
  /** For the tests. */ spots = () => ({ perches: perches(), quills: quills() });
}
