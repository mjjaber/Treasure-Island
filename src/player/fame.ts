import { sound } from '../core/audio';
import { hyp } from '../core/math';
import { save, store } from '../core/save';
import type { Game } from '../game';
import { HATS } from '../render/character';
import { LOOT } from '../render/items';
import { FITS } from '../render/people/outfits';
import { HULLS, PROWS, SAILS } from '../render/shipModel';
import { CLOAKS, hasCloak } from '../world/cloaks';
import { CREW, kitOf, rankAt, RANKS, VALUE, WARDROBE, wish, worth } from '../world/purse';
import type { Ev } from '../sim/types';
import * as THREE from 'three';

const sum = (own: number[], L: { cost: number }[]) => own.reduce((n, k) => n + (L[k]?.cost ?? 0), 0);
/** What this pirate has made of the gold so far: the measure of the rank. */
export const fame = () => worth(save, sum(save.own.hull, HULLS) + sum(save.own.sail, SAILS) + sum(save.own.prow, PROWS) + sum(save.own.hat, HATS) + save.cloaks.reduce((n, k) => n + (CLOAKS[k]?.cost ?? 0), 0));
export const standing = () => { const v = fame(), r = rankAt(v), a = RANKS[r][0], b = RANKS[r + 1]?.[0]; return { v, r, name: RANKS[r][1], next: RANKS[r + 1]?.[1] ?? '', left: b ? b - v : 0, part: b ? (v - a) / (b - a) : 1 }; };
const V = new THREE.Vector3();
/** Gold and what it turns us into: opening chests, telling the host who works for us, and the next thing worth saving for. */
export class Fame {
  constructor(private g: Game) {}
  /** The host has to know who is on our payroll. */
  tell() { this.g.act(['kit', ...kitOf(save)]); }
  /** After a purchase. */
  spent() {
    store(); this.tell(); const s = standing(); if (s.r <= save.rank) return; save.rank = s.r; store(); if (this.g.mode !== 'play') return; sound.sting('wonder'); this.g.hud.banner(s.name, s.next ? `Your new rank. Next: ${s.next}` : 'There is no higher rank on this sea'); this.g.player.wpos(V); this.g.view.fire.show(V.x, V.z);
  }
  /** Something from a shop's window that we do not own yet. */
  private find(tier: number): string {
    const top = [300, 450, 700, 1200, 9999][tier], L: [string, () => void][] = []; HATS.forEach((h, k) => { if (h.cost && h.cost <= top && !save.own.hat.includes(k)) L.push([`${h.name}, yours to wear`, () => save.own.hat.push(k)]); }); WARDROBE.forEach((c, k) => { if (c && c <= top && !save.own.fit.includes(k)) L.push([`${FITS[k].name}, yours to wear`, () => save.own.fit.push(k)]); });
    CLOAKS.forEach((c, k) => { if (k && c.cost && !c.how && c.cost <= top && !hasCloak(save, k)) L.push([`${c.name}, yours to wear`, () => save.cloaks.push(k)]); }); HULLS.forEach((c, k) => { if (c.cost && c.cost <= top && !save.own.hull.includes(k)) L.push([`${c.name} paint for your ship`, () => save.own.hull.push(k)]); }); SAILS.forEach((c, k) => { if (c.cost && c.cost <= top && !save.own.sail.includes(k)) L.push([`${c.name} sails for your ship`, () => save.own.sail.push(k)]); });
    const q = L[Math.floor(Math.random() * L.length)]; if (!q) return ''; q[1](); return q[0];
  }
  /** ['open', who, item, tier, x, y, z, gold, jackpot, gems, balls, planks, fruit, find, trap] */
  opened(e: Ev) {
    const g = this.g, v = g.view, n = (i: number) => +e[i], tier = n(3), x = n(4), y = n(5), z = n(6), mine = n(1) === g.me, gold = Math.round(n(7) * g.pets.purse), P = v.parts, trap = String(e[14]); save.gold += gold; save.stats.earned = (save.stats.earned ?? 0) + gold; if (mine) save.stats.opened = (save.stats.opened ?? 0) + 1; g.rep('map', Math.round(VALUE[tier] * 0.11)); g.hud.gold(save.gold);
    const wet = v.under; for (let i = 0; i < 26 + tier * 16; i++) { const a = Math.random() * 6.28, r = 0.4 + Math.random() * (wet ? 0.7 : 1.5); P.add(x + (Math.random() - 0.5) * 0.4, y + 0.25, z + (Math.random() - 0.5) * 0.3, Math.cos(a) * r, (wet ? 1 : 2.6) + Math.random() * 2.6, Math.sin(a) * r, 0.05 + Math.random() * 0.05, 0.9 + Math.random() * 0.5, 1, 0.78, 0.3, -1, 0, wet ? 1.2 : 7.5); } v.flashAt(x, y + 0.6, z, 1, 0.75, 0.3, 1.6 + tier * 0.4);
    sound.play('creak', x, y, z); sound.play('coin', x, y, z); setTimeout(() => sound.play(tier > 2 || n(8) ? 'legend' : 'win', x, y, z), 260);
    if (trap === 'gas') { for (let i = 0; i < 40; i++) P.add(x, y + 0.4, z, (Math.random() - 0.5) * 2.4, 0.4 + Math.random(), (Math.random() - 0.5) * 2.4, 0.5 + Math.random() * 0.6, 2 + Math.random(), 0.5, 0.85, 0.3, 0.4, 0.7); }
    const L: [string, string][] = [['coin', `${gold.toLocaleString('en')} gold${g.online ? ' each' : ''}`]], gems = n(9); if (gems) L.push(['gem', `${gems === 1 ? 'A gem' : gems + ' gems'} to carry home`]); const sup = [[n(10), 'cannonball'], [n(11), 'plank'], [n(12), 'fruit']].filter((q) => q[0]).map(([k, w]) => `${k} ${w}${+k > 1 && w !== 'fruit' ? 's' : ''}`).join(', '); if (sup) L.push(['bag', `${sup} for the ship`]);
    if (mine && n(13)) { const f = this.find(tier); if (f) L.push(['star', f]); } if (trap) L.push(['skull', trap === 'gas' ? 'Poison dust! Step back!' : 'Its owners want it back!']); store(); if (mine || Math.hypot(v.cam.position.x - x, v.cam.position.z - z) < 30) g.hud.spoils(n(8) ? 'Jackpot!' : LOOT['chest' + tier].name, L); else g.hud.toast(`${g.players.get(n(1))?.name ?? 'A friend'} opened a chest: ${gold} gold each`, 'gold');
  }
  /** What to do with the gold, for the line at the top: only in harbour, and only when it is enough. */
  objective(wx: number, wz: number, hav: { npcs: { role: string; x: number; z: number }[] }) { const w = wish(save); if (!w || save.gold < w.cost || save.tips['wish:' + w.name]) return null; const n = hav.npcs.find((q) => q.role === (w.where === 'the tavern' ? 'keeper' : 'shipwright')); return n && hyp(n.x - wx, n.z - wz) < 400 ? { title: w.name, text: `${w.cost} gold, and you have it. Ask at ${w.where}.`, at: n } : null; }
  /** We have been to the shop and seen it: no need to be told again. */
  looked() { const w = wish(save); if (w && save.gold >= w.cost) { save.tips['wish:' + w.name] = 1; store(); } }
  /** The same while the gold is not enough. */
  saving() { const w = wish(save); return w && save.gold < w.cost ? `Saving for: ${w.name}, ${save.gold} of ${w.cost} gold.` : ''; }
  on(e: Ev) { const n = +e[1], t = String(e[2]); if (!CREW[n]) return; this.g.hud.chat(CREW[n].name.split(' ')[CREW[n].name.startsWith('Ma ') || CREW[n].name.startsWith('Big') || CREW[n].name.startsWith('Silent') ? 1 : 0], t); this.g.view.speak(n, Math.min(4, 0.8 + t.length * 0.045)); }
}
