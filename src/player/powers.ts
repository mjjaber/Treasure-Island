import * as THREE from 'three';
import { sound, voices } from '../core/audio';
import { clamp, hyp } from '../core/math';
import { save, store } from '../core/save';
import type { Game } from '../game';
import type { Ev, Mob } from '../sim/types';
import { kindOf, legend, LEGENDS, rests } from '../world/legends';

voices({
  // stone lets go of steel, and something far below turns over
  waking: (v) => { v.tone(0, 'sine', 41, 55, 0.4, 3.2, 0.4); v.air(0, 0.25, 1.6, 300, 90, 'lowpass', 1, 0.3); [57, 56, 52].forEach((n, i) => v.bell(0.25 + i * 0.42, n, 0.1)); },
  // it is yours: a chord that opens like a door
  legend: (v) => { [45, 57, 64, 69, 73, 76, 81, 85, 88].forEach((n, i) => { v.bell(i * 0.13, n, 0.11); v.tone(i * 0.13, 'triangle', 440 * 2 ** ((n - 69) / 12), 440 * 2 ** ((n - 69) / 12), 0.05, 4 - i * 0.2, 0.3); }); v.air(0, 0.2, 2.4, 400, 5200, 'bandpass', 0.7, 0.5); },
  legendpick: (v) => { v.bell(0, 69, 0.08); v.bell(0.07, 76, 0.07); v.air(0, 0.1, 0.4, 900, 4600, 'bandpass', 2, 0.02); },
  surf: (v) => { v.air(0, 0.5, 0.7, 2400, 260, 'lowpass', 0.8, 0.05); v.tone(0, 'sine', 120, 50, 0.3, 0.4); },
  crescent: (v) => { v.air(0, 0.14, 0.5, 900, 4200, 'bandpass', 3, 0.02); v.tone(0, 'sine', 880, 1320, 0.07, 0.6, 0.02); v.tone(0.02, 'sine', 1320, 1976, 0.04, 0.6, 0.02); },
  zap: (v) => { for (let i = 0; i < 4; i++) v.air(i * 0.035, 0.3 - i * 0.05, 0.05, 5200, 1400, 'highpass', 1); v.tone(0, 'sawtooth', 190, 60, 0.12, 0.16); },
  kindled: (v) => { v.air(0, 0.3, 0.45, 300, 1500, 'bandpass', 0.8, 0.04); v.tone(0, 'triangle', 110, 70, 0.12, 0.3); },
  hushshot: (v) => { v.air(0, 0.13, 0.35, 1800, 500, 'bandpass', 2, 0.02); v.bell(0.02, 88, 0.05); v.bell(0.1, 95, 0.03); },
  breath: (v) => { v.air(0, 0.7, 0.9, 260, 1700, 'bandpass', 0.6, 0.04); v.tone(0, 'sawtooth', 82, 46, 0.26, 0.7, 0.03); },
});
const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), F = new THREE.Vector3();
type Use = { label: string; icon: string; hold?: number; run: () => void };
const WAVE = 0, MOON = 1, BOLT = 2, FIRE = 3;

/** What weapons with names do in the hand of their owner, and how they come to have one. */
export class Powers {
  private fires: { id: number; t: number; d: number }[] = []; private moons: { p: THREE.Vector3; d: THREE.Vector3; t: number; hit: Set<number>; n: number }[] = []; private glint = 0; private tries = 0;
  constructor(private g: Game) {}
  /** Everything of a kind that we own, the plain one first. */
  static owned = (kind: string) => [kind, ...LEGENDS.filter((l) => kindOf(l.id) === kind && save.arms.includes(l.id)).map((l) => l.id)];
  /** What we hold when we reach for a tool of this kind. */
  id(kind: string) { const w = save.wield[kind]; return w && save.arms.includes(w) && kindOf(w) === kind ? w : kind; }
  of(kind: string) { return legend(this.id(kind)) ?? null; }
  /** Times the usual harm. */
  k(kind: string) { const l = this.of(kind); return (l ? l.k * (l.power === 'moon' && this.g.view.sky.night > 0.5 ? 1.35 : 1) : 1) * this.g.pets.edge; }
  wield(id: string) { const k = kindOf(id); save.wield[k] = id; store(); sound.play(id === k ? 'clack' : 'legendpick'); const l = legend(id); this.g.hud.toast(l ? l.name : 'The old one', l ? 'gold' : ''); this.glint = 0; }
  /** Reaching twice for the same tool: the next one we own. */
  next(kind: string) { const L = Powers.owned(kind); if (L.length < 2) return false; this.wield(L[(L.indexOf(this.id(kind)) + 1) % L.length]); return true; }

  // ───────────── in a fight ─────────────
  private tell(k: number, a: THREE.Vector3, b: THREE.Vector3, n: number) { const r = (v: number) => +v.toFixed(2); this.show(k, a, b, n); this.g.act(['gleam', k, r(a.x), r(a.y), r(a.z), r(b.x), r(b.y), r(b.z), n]); }
  private show(k: number, a: THREE.Vector3, b: THREE.Vector3, n: number) {
    const V = this.g.view.legends, c = LEGENDS[n]?.c ?? [1, 1, 1]; if (k === WAVE) { V.wave(a, c, this.g.view.parts); sound.play('surf', a.x, a.y, a.z); } else if (k === MOON) { V.crescent(a, b, c); sound.play('crescent', a.x, a.y, a.z); } else if (k === BOLT) { V.bolt(a, b, this.g.view.parts); this.g.view.flashAt(b.x, b.y, b.z, 0.5, 0.75, 1, 1.4); sound.play('zap', b.x, b.y, b.z); } else if (k === FIRE) { V.breath(a, b, this.g.view.parts); this.g.view.flashAt(a.x + b.x, a.y, a.z + b.z, 1, 0.5, 0.15, 2); sound.play('breath', a.x, a.y, a.z); }
  }
  private at(m: Mob, o: THREE.Vector3) { this.g.view.at(m, this.g, o); o.y += m.type === 'd' ? 1.1 : 0.3; return o; }
  private alight(id: number, d: number) { const f = this.fires.find((q) => q.id === id); if (f) { f.t = 3; f.d = Math.max(f.d, d); return; } this.fires.push({ id, t: 3, d }); const m = this.g.mobs.find((q) => q.id === id); if (m) { this.at(m, A); sound.play('kindled', A.x, A.y, A.z); } }
  /** A stroke or a shot went home. */
  hit(kind: string, id: number, dmg: number) {
    const l = this.of(kind), g = this.g; if (!l) return; const n = LEGENDS.indexOf(l), me = g.player; if (l.power === 'burn' || l.power === 'dragon') this.alight(id, l.power === 'burn' ? 7 : 6);
    if (l.power === 'drink' || l.power === 'dawn') { me.hp = Math.min(100, me.hp + Math.min(9, dmg * 0.16)); const m = g.mobs.find((q) => q.id === id); if (m) { this.at(m, A); me.wpos(B); B.y += 1.1; for (let i = 0; i < 5; i++) { const t = 0.35 + Math.random() * 0.25; g.view.parts.add(A.x, A.y, A.z, (B.x - A.x) / t, (B.y - A.y) / t, (B.z - A.z) / t, 0.07, t, l.c[0], l.c[1], l.c[2], -1); } } }
    if (l.power === 'bolt') { const m = g.mobs.find((q) => q.id === id); if (!m) return; const near = g.mobs.filter((q) => q.id !== id && q.hp > 0 && q.type !== 'f' && q.type !== 't' && this.at(q, B).distanceTo(this.at(m, A)) < 7).slice(0, 2); this.at(m, A); for (const q of near) { this.at(q, B); this.tell(BOLT, A, B, n); g.act(['hit', q.id, Math.round(dmg * 0.5), 0, 0]); } if (!near.length) { B.copy(A).y += 4; this.tell(BOLT, B, A, n); } }
  }
  /** A heavy stroke has landed, on somebody or on nothing. */
  heavy(eye: THREE.Vector3, look: THREE.Vector3) {
    const l = this.of('sword'), g = this.g; if (!l) return; const n = LEGENDS.indexOf(l);
    if (l.power === 'wave') { g.player.wpos(A); F.set(look.x, 0, look.z).normalize(); C.copy(A).addScaledVector(F, 1.4); C.y += 0.2; this.tell(WAVE, C, F, n); for (const m of g.mobs) { if (m.type === 't' || m.type === 'f') continue; this.at(m, B).sub(A); const d = hyp(B.x, B.z); if (d > 5.5 || B.x * F.x + B.z * F.z < d * 0.1) continue; g.player.shove(m.id, 9, (B.x / (d || 1)) * 12, (B.z / (d || 1)) * 12); } }
    else if (l.power === 'moon' || l.power === 'dawn') { C.copy(eye).addScaledVector(look, 1); C.y -= 0.35; this.tell(MOON, C, look, n); this.moons.push({ p: C.clone(), d: look.clone(), t: 0, hit: new Set(), n }); }
  }
  /** A shot was fired. */
  fired(kind: string, eye: THREE.Vector3, look: THREE.Vector3) { const l = this.of(kind); if (l?.power === 'dragon') { C.copy(eye).addScaledVector(look, 0.9); C.y -= 0.15; this.tell(FIRE, C, look, LEGENDS.indexOf(l)); } }
  reset() { this.fires = []; this.moons = []; }
  update(dt: number) {
    const g = this.g, P = g.view.parts; for (const f of [...this.fires]) { const m = g.mobs.find((q) => q.id === f.id), was = f.t; f.t -= dt; if (!m || f.t <= 0) { this.fires.splice(this.fires.indexOf(f), 1); continue; } this.at(m, A); if (Math.random() < dt * 26) P.add(A.x + (Math.random() - 0.5) * 0.5, A.y - 0.5 + Math.random() * 0.9, A.z + (Math.random() - 0.5) * 0.5, 0, 1.1, 0, 0.2, 0.5, 1, 0.5, 0.12, -1, 0.1); if (Math.floor(was / 0.5) !== Math.floor(f.t / 0.5)) g.act(['hit', f.id, f.d, 0, 0]); }
    for (const q of [...this.moons]) { q.t += dt; q.p.addScaledVector(q.d, dt * 17); if (q.t > 0.85) { this.moons.splice(this.moons.indexOf(q), 1); continue; } for (const m of g.mobs) { if (q.hit.has(m.id) || m.type === 'f' || m.hp <= 0) continue; this.at(m, A); const R = m.type === 'k' || m.type === 'm' ? 4.5 : 1.25; if (A.distanceTo(q.p) < R) { q.hit.add(m.id); g.player.shove(m.id, Math.round(26 * (LEGENDS[q.n]?.k ?? 1)), q.d.x * 5, q.d.z * 5); P.spark(A.x, A.y, A.z, 8, ...LEGENDS[q.n].c); } } }
    // light drips from a blade with a name
    const me = g.player, l = this.of(me.tool); this.glint -= dt; if (l && this.glint < 0 && !me.carry && !me.st && !me.dead && P.budget > 0.3) { this.glint = 0.11; const ok = g.firstPerson ? g.hands.along(0.1 + Math.random() * 0.85, A) : (g.view.chars.get(g.meId)?.along(Math.random(), A) ?? false); if (ok) { const up = l.power === 'burn' || l.power === 'dragon' || l.power === 'dawn' ? 0.5 : l.power === 'wave' ? -0.5 : 0.08, s = g.firstPerson ? 0.012 : 0.035; P.add(A.x, A.y, A.z, (Math.random() - 0.5) * 0.2, up * (0.5 + Math.random()), (Math.random() - 0.5) * 0.2, s, 0.6 + Math.random() * 0.5, l.c[0], l.c[1], l.c[2], -1); } }
  }
  // ───────────── finding them ─────────────
  uses(x: number, y: number, z: number, add: (x: number, z: number, r: number, u: Use) => void) {
    for (const r of rests()) { if (Math.abs(r.x - x) > 4 || Math.abs(r.z - z) > 4 || Math.abs(r.y - y) > 2.5 || save.arms.includes(r.l.id) || this.g.mobs.some((m) => m.name === r.l.keeper)) continue; add(r.x, r.z, 2.6, { label: `Pull ${r.l.name} free`, icon: 'hand', hold: 1.6, run: () => this.g.act(['wake', r.n]) }); }
  }
  /** News from the host. */
  news(e: Ev) {
    const g = this.g, n = (i: number) => +e[i], h = g.hud;
    if (e[0] === 'gleam') { if (n(1) !== g.meId) this.show(n(2), A.set(n(3), n(4), n(5)), B.set(n(6), n(7), n(8)), clamp(n(9) | 0, 0, LEGENDS.length - 1)); return; }
    const r = rests().find((q) => q.n === n(1)), l = LEGENDS[n(1)]; if (!l) return; g.player.wpos(A); const near = (d: number, x = r?.x ?? n(2), z = r?.z ?? n(4)) => hyp(A.x - x, A.z - z) < d;
    if (e[0] === 'wake') { if (!near(90)) return; h.banner(l.keeper, `“${['Put that back.', 'That is mine.', 'You will have to ask nicely.', 'Everybody wants it. Nobody wants it twice.'][(this.tries++ + n(1)) % 4]}”`); sound.play('waking'); sound.play('roar', r?.x, r?.y, r?.z, 0.6); g.view.shake = Math.max(g.view.shake, 0.7); if (r) g.view.parts.chips(r.x, r.y + 0.3, r.z, 24, 0.5, 0.48, 0.45, 1.6); return; }
    if (!near(75)) return; if (save.arms.includes(l.id)) { save.gold += 400; store(); h.toast(`${l.keeper} pays 400 gold to be left alone`, 'gold'); return; } this.gain(l.id);
  }
  gain(id: string) { const l = legend(id); if (!l || save.arms.includes(id)) return; const g = this.g, k = kindOf(id); save.arms.push(id); save.wield[k] = id; save.stats.legends = save.arms.length; if (k === 'scatter' && !save.own.tool.includes('scatter')) save.own.tool.push('scatter'); store(); g.hud.banner(l.name, l.what); g.hud.toast(l.does, 'gold'); sound.sting(); sound.play('legend'); g.view.shake = Math.max(g.view.shake, 0.3); g.player.carry || g.player.setTool(k); g.player.wpos(A); for (let i = 0; i < 40; i++) { const a = i * 0.7, q = 0.4 + i * 0.02; g.view.parts.add(A.x + Math.cos(a) * q, A.y + i * 0.06, A.z + Math.sin(a) * q, -Math.sin(a), 1.2, Math.cos(a), 0.1, 1.1, l.c[0], l.c[1], l.c[2], -1); } g.hint('arms'); }
}
