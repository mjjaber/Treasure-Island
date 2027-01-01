/** The creel, the fish stall, the cook's board, the stove, the rod rack and the fish pages of the logbook. */
import type { Game } from '../game';
import type { Menus } from './menus';
import type { Act } from '../sim/types';
import { Catch, cmOf, cmText, CREEL, heft, kgText, Order, orders, PAGE_GOLD, priceAt, RODS, unpackCreel, WHEN_NAME, worth } from '../world/angling';
import { Habitat, HABITAT_NAME, RARITY, SPECIES } from '../world/fish';
import { islandAt, Npc } from '../world/world';
import { save, store } from '../core/save';
import { sound } from '../core/audio';
import { el, esc } from './dom';
import { ic } from './icons';
import { fishSvg } from './fishart';
import { lamps, RARE_COL } from './fishhud';

const PAGES: Habitat[] = ['shore', 'reef', 'open', 'deep', 'bloom', 'ember', 'storm'];
/** Where to go looking, for fish you have not met. */
const WHERE: Record<Habitat, string> = { shore: 'Piers and beaches', reef: 'Over coral and rocks', open: 'Out at sea', deep: 'Where the bottom is out of sight', storm: 'Under a thunderhead', bloom: 'Near the blossom isles', ember: 'Near Kettle Isle' };
const plural = (n: number, one: string, many = one + 's') => `${n} ${n === 1 ? one : many}`;
/** Health from a meal. Big fish fill you up; a stove makes the difference. */
export const mealHp = (c: Catch, cooked: boolean) => Math.round((cooked ? 45 : 14) + Math.min(cooked ? 45 : 14, Math.sqrt(c.g / 1000) * (cooked ? 16 : 6)));
type Body = HTMLElement;

export class FishMenus {
  private pick = new Set<number>(); private sel = -1;
  constructor(private g: Game, private m: Menus) {}
  get creelList() { return unpackCreel(save.creel); }
  get met() { return SPECIES.filter((s) => save.log[s.id]).length; }
  private do(a: Act) { this.g.act(a); this.g.settle(); }

  // ───────────── news from the host ─────────────
  /** The creel or the cook's board changed. */
  changed() { this.g.hud.creel(save.creel.length / 2); if (this.m.is('creel') || this.m.is('fsell') || this.m.is('forders') || this.m.is('fcook')) this.m.refresh(); }
  caught(s: number, g: number, keep: boolean, swap: number) {
    const sp = SPECIES[s]; if (!sp) return; const old = save.log[s], h = this.g.hud; save.log[s] = [(old?.[0] ?? 0) + 1, Math.max(old?.[1] ?? 0, g)]; save.stats.fish = (save.stats.fish ?? 0) + 1; store();
    if (keep) h.toast(swap >= 0 ? `${sp.name} in. A ${SPECIES[swap].name} out, and delighted.` : `${sp.name}, ${kgText(g)}. In the creel.`);
    if (!old && this.full(sp.habitat) && !save.pages.includes(sp.habitat)) { h.banner('A full page', `${HABITAT_NAME[sp.habitat]}: every fish met. There is a reward in your logbook.`); sound.play('win'); } else if (keep && save.stats.fish === 1) this.g.hint('creel');
  }
  ate(s: number, g: number, cooked: boolean) { const p = this.g.player, hp = mealHp({ s, g }, cooked); p.hp = Math.min(100, p.hp + hp); sound.play('eat'); this.g.hud.toast(cooked ? `${SPECIES[s].name}, crisp at the edges. +${hp} health.` : `Raw ${SPECIES[s].name}. +${hp} health, and a memory.`); }

  // ───────────── the creel ─────────────
  /** One fish on a tray. */
  private tile(c: Catch, under: string, cls = '') { const s = SPECIES[c.s]; return el(`<button class="tile ${cls}" style="--c:${RARE_COL[s.rarity]}">${fishSvg(c.s)}<b>${esc(s.name)}</b><span>${under}</span></button>`); }
  private empty(b: Body, t: string) { b.append(el(`<div class="nofish">${fishSvg(0, true)}<p class="say">${t}</p></div>`)); }
  creel() {
    this.sel = -1; const g = this.g, b = this.m.card('creel', 'Creel', '', 'creelcard'); this.m.live(() => {
      const L = this.creelList, top = b.scrollTop; b.innerHTML = ''; this.m.sub(`${L.length} of ${CREEL}`); if (this.sel >= L.length) this.sel = -1;
      if (!L.length) this.empty(b, 'Nothing in here but the smell. Stand still beside any water, or at the ship’s rail, and cast a line.');
      else {
        const G = el('<div class="tray"></div>'); L.forEach((c, i) => { const t = this.tile(c, kgText(c.g), i === this.sel ? 'on' : ''); t.addEventListener('click', () => { this.sel = this.sel === i ? -1 : i; sound.play('ui'); this.m.refresh(); }); G.append(t); }); for (let i = L.length; i < CREEL; i++) G.append(el('<i class="slot"></i>')); b.append(G);
        const c = L[this.sel]; if (c) { const q = el(`<div class="pickbar stickbar"><div><b>${esc(SPECIES[c.s].name)}</b><span>${kgText(c.g)}, ${cmText(cmOf(c))}, worth ${worth(c)} gold</span></div></div>`); q.append(this.m.btn('Let go', 'wave', () => { const i = this.sel; this.sel = -1; this.do(['ffree', i]); sound.play('splash'); g.hud.toast('Over the side. It did not say thank you.'); }, 's'), this.m.btn(`Eat raw, +${mealHp(c, false)}`, 'heart', () => { const i = this.sel; this.sel = -1; this.do(['fraw', i]); }, 's')); b.append(q); }
      }
      const held = b.querySelector('.stickbar'), f = el('<div class="foot"></div>'); f.append(this.m.btn(`Fish log, ${this.met} of ${SPECIES.length}`, 'book', () => { this.m.push(() => this.creel()); this.log(); }, 'p')); b.append(f, el('<p class="small gap">Taverns and Tidekeepers buy fish. The stove below deck makes them worth eating.</p>')); if (held) b.append(held); b.scrollTop = top;
    });
  }

  // ───────────── at the counter ─────────────
  sell(who: 'keeper' | 'tidekeeper', n: Npc) {
    const first = this.creelList; this.pick = new Set(first.map((_, i) => i)); const b = this.m.card('fsell', who === 'keeper' ? 'Kitchen door' : 'The Tidekeepers’ scales', n.name, 'creelcard'); let had = first.length; this.m.live(() => {
      const L = this.creelList, top = b.scrollTop; b.innerHTML = ''; if (L.length !== had) { had = L.length; this.pick = new Set(L.map((_, i) => i)); }
      if (!L.length) { this.empty(b, who === 'keeper' ? '“Empty hands, empty pots. Come back smelling of something.”' : '“Nothing to weigh. The sea is out there, when you are ready.”'); b.append(this.m.btn('Right you are', '', () => this.m.back())); return; }
      b.append(el(`<p class="say">${who === 'keeper' ? '“Plain supper fish fetch a little extra here. Tap one to keep it back.”' : '“We pay a little extra for the strange ones. Tap one to keep it back.”'}</p>`)); const G = el('<div class="tray"></div>');
      L.forEach((c, i) => { const on = this.pick.has(i), t = this.tile(c, `${kgText(c.g)} <em>${ic('coin')}${priceAt(c, who)}</em>`, on ? 'sellon' : 'off'); t.setAttribute('aria-pressed', String(on)); t.addEventListener('click', () => { if (on) this.pick.delete(i); else this.pick.add(i); sound.play('ui'); this.m.refresh(); }); G.append(t); }); b.append(G);
      const I = [...this.pick].filter((i) => i < L.length), sum = I.reduce((a, i) => a + priceAt(L[i], who), 0), go = this.m.btn(I.length ? `Sell ${I.length} fish for ${sum.toLocaleString('en')} gold` : 'Nothing picked', 'coin', () => { this.do(['fsell', who, ...I]); this.g.hint('order'); }, 'p'); (go as HTMLButtonElement).disabled = !I.length; const bar = el('<div class="pickbar stickbar"></div>'); bar.append(go); b.append(bar); b.scrollTop = top;
    });
  }
  /** What the kitchen wants today. */
  board(n: Npc) {
    const isl = islandAt(n.x, n.z, 30)!, b = this.m.card('forders', 'Cook’s orders', 'Today'); this.m.live(() => {
      const L = this.creelList, top = b.scrollTop; b.innerHTML = ''; b.append(el('<p class="say">“I can sell a fish I have. I cannot sell a fish I have been promised.”</p>')); const W = el('<div class="list orders"></div>');
      orders(isl.id, this.g.env).forEach((o: Order, i) => { const s = SPECIES[o.s], have = Math.min(o.n, L.filter((c) => c.s === o.s).length), done = this.g.orders.has(o.key), t = el(`<article class="it ${done ? 'served' : have >= o.n ? 'on' : ''}"><div class="ofish">${fishSvg(o.s)}</div><b>${esc(o.text)}</b><p>${WHERE[s.habitat]}, ${WHEN_NAME[s.when]}.</p><div class="m"><span class="pips">${Array.from({ length: o.n }, (_, k) => `<i class="${done || k < have ? 'lit' : ''}"></i>`).join('')}</span></div></article>`), m = t.querySelector('.m')!;
        if (done) m.append(el('<span>Served</span>')); else { const q = this.m.btn(`${o.pay} gold`, 'coin', () => { this.do(['forder', isl.id, i]); }, 's p') as HTMLButtonElement; q.disabled = have < o.n; m.append(q); } W.append(t); });
      b.append(W, el('<p class="small gap">The board changes every morning, and every tavern has its own.</p>')); b.scrollTop = top;
    });
  }
  /** The little stove in the bow. */
  cook() {
    const b = this.m.card('fcook', 'The stove', 'Up in the bow', 'creelcard'); this.m.live(() => {
      const L = this.creelList; b.innerHTML = ''; if (!L.length) { this.empty(b, 'A warm stove and nothing to put on it. That is the saddest thing on the ship.'); return; }
      b.append(el(`<p class="say">Pick one for the pan. You have ${Math.round(this.g.player.hp)} of 100 health.</p>`)); const G = el('<div class="tray"></div>'); L.forEach((c, i) => { const t = this.tile(c, `${kgText(c.g)} <em class="hp">${ic('heart')}+${mealHp(c, true)}</em>`); t.addEventListener('click', () => { sound.play('fuse'); this.do(['fcook', i]); }); G.append(t); }); b.append(G);
    });
  }

  // ───────────── the fish log ─────────────
  private full(h: Habitat) { return SPECIES.every((s) => s.habitat !== h || save.log[s.id]); }
  log(at?: Habitat) {
    const b = this.m.card('fishlog', 'Fish of the Lantern Sea', `${this.met} of ${SPECIES.length} met`, 'w'); this.m.live(() => {
      const top = b.scrollTop; b.innerHTML = '';
      for (const h of PAGES) {
        const L = SPECIES.filter((s) => s.habitat === h), n = L.filter((s) => save.log[s.id]).length, paid = save.pages.includes(h), full = n === L.length, H = el(`<section class="hab ${h}" data-h="${h}"><header><h3>${HABITAT_NAME[h]}</h3><span class="bar3"><i style="width:${(n / L.length) * 100}%"></i></span><span class="n">${n} of ${L.length}</span></header><div class="fishes"></div></section>`), F = H.querySelector('.fishes')!;
        if (full && !paid) H.querySelector('header')!.append(this.m.btn(`Collect ${PAGE_GOLD[h]}`, 'coin', () => { save.pages = [...save.pages, h]; save.gold += PAGE_GOLD[h]; store(); sound.play('coin'); this.g.hud.gold(save.gold); this.g.hud.toast(`${HABITAT_NAME[h]}: ${PAGE_GOLD[h]} gold`, 'gold'); this.m.refresh(); }, 's p')); else H.querySelector('header')!.append(el(`<span class="prize ${paid ? 'paid' : ''}">${ic(paid ? 'star' : 'coin')}${paid ? 'Complete' : PAGE_GOLD[h]}</span>`));
        for (const s of L) { const r = save.log[s.id], t = el(r ? `<button class="tile" style="--c:${RARE_COL[s.rarity]}">${fishSvg(s.id)}<b>${esc(s.name)}</b><span>${kgText(r[1])}, caught ${r[0]}</span></button>` : `<button class="tile unmet" style="--c:${RARE_COL[s.rarity]}">${fishSvg(s.id, true)}<b>Not met yet</b><span>${RARITY[s.rarity]}, ${WHEN_NAME[s.when]}</span></button>`); t.addEventListener('click', () => { const y = b.scrollTop; this.m.push(() => { this.log(); (document.querySelector('.card .body') as HTMLElement).scrollTop = y; }); this.page(s.id); }); F.append(t); }
        b.append(H);
      }
      b.scrollTop = top;
    }); if (at) b.querySelector(`[data-h="${at}"]`)?.scrollIntoView();
  }
  private page(id: number) {
    const s = SPECIES[id], r = save.log[id], b = this.m.card('fishpage', r ? s.name : 'Not met yet', HABITAT_NAME[s.habitat], 'n fishpage'), plate = el(`<div class="plate">${fishSvg(id, !r)}</div>`), D = el('<div></div>'); b.append(plate, D); const big = r ? { s: id, g: r[1] } : null;
    D.append(el(`<div class="top">${lamps(s.rarity)}</div>`), el(`<p class="say">${r ? esc(s.note) : 'Somebody has drawn round its shadow and written “big?” underneath.'}</p>`));
    if (big) D.append(el(`<div class="nums"><div><b>${kgText(big.g)}</b><span>heaviest</span></div><div><b>${cmText(cmOf(big))}</b><span>length</span></div><div><b>${r![0]}</b><span>caught</span></div></div>`), el(`<div class="size"><i style="left:${Math.round(heft(big) * 100)}%"></i></div>`));
    D.append(el(`<div class="rowx"><span>Where</span><span>${WHERE[s.habitat]}</span></div>`), el(`<div class="rowx"><span>When</span><span>${WHEN_NAME[s.when][0].toUpperCase() + WHEN_NAME[s.when].slice(1)}</span></div>`), el(`<div class="rowx"><span>Weight</span><span>${r ? `${kgText(s.kg[0] * 1000)} to ${kgText(s.kg[1] * 1000)}` : 'Unknown'}</span></div>`));
  }

  // ───────────── at the outfitter ─────────────
  /** Three rods on a rack. */
  rack(redraw: () => void): HTMLElement {
    const R = el('<div class="rack"></div>'); RODS.forEach((r, i) => { const has = save.rods.includes(i), on = save.rod === i, t = el(`<article class="it ${on ? 'on' : ''}">${rodSvg(i)}<b>${esc(r.name)}</b><p>${esc(r.note)}</p><div class="m"><span>Casts ${r.reach} m</span></div></article>`); const use = () => { save.rod = i; store(); this.g.player.angler.stop(); sound.play('clack'); redraw(); }; t.querySelector('.m')!.append(on ? el('<span>In use</span>') : has ? this.m.btn('Use it', '', use, 's') : this.m.btn(`${r.cost.toLocaleString('en')} gold`, 'coin', () => this.m.buy(r.cost, () => { save.rods = [...save.rods, i]; use(); }), 's p')); R.append(t); }); return R;
  }
  /** One line for menus: how full the creel is. */
  get summary() { const n = save.creel.length / 2; return n ? plural(n, 'fish', 'fish') : 'empty'; }
}
const PAINT = [['#c9974e', '#8a5c2c', '#b8483a'], ['#6a3524', '#e2b04e', '#2f9a94'], ['#27375e', '#f0c45a', '#f0c45a']];
const rodSvg = (i: number) => { const [c, n, w] = PAINT[i]; return `<svg class="rodart" viewBox="0 0 200 44" aria-hidden="true"><path d="M52 31C100 28 150 20 192 6" fill="none" stroke="#2b1e2c" stroke-width="5.500" stroke-linecap="round"/><path d="M52 31C100 28 150 20 192 6" fill="none" stroke="${c}" stroke-width="3" stroke-linecap="round"/>${[[82, 28.7], [112, 25], [140, 20.300], [164, 15]].map(([x, y]) => `<path d="M${x - 3} ${y}l6 -1" stroke="${w}" stroke-width="4"/><circle cx="${x}" cy="${y + 5}" r="2.600" fill="none" stroke="${n}" stroke-width="1.400"/>`).join('')}<path d="M10 33.500L52 31" stroke="#2b1e2c" stroke-width="11" stroke-linecap="round"/><path d="M10 33.500L52 31" stroke="#dcae7c" stroke-width="8" stroke-linecap="round"/><path d="M22 29v8M32 28.500v8M42 28v8" stroke="#a87848" stroke-width="1.300"/><circle cx="58" cy="37" r="6.200" fill="${n}" stroke="#2b1e2c" stroke-width="1.500"/><circle cx="58" cy="37" r="2.400" fill="#fff3d8"/><path d="M58 37l7 4" stroke="#2b1e2c" stroke-width="2" stroke-linecap="round"/><path d="M58 31C110 33 170 20 192 6C194 18 193 28 193 34" fill="none" stroke="#8a7a60" stroke-width=".8"/>${i === 2 ? '<circle cx="186" cy="4.500" r="6" fill="#ffd070" opacity=".4"/><circle cx="186" cy="4.500" r="2.600" fill="#ffe9a8" stroke="#2b1e2c" stroke-width=".8"/>' : `<circle cx="193" cy="36" r="2.800" fill="#f0442c" stroke="#2b1e2c" stroke-width=".8"/>`}</svg>`; };
