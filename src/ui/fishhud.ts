/** What fishing puts on the screen: the ring round the big button, the "!" over the float, and the card with your catch. */
import type { Game } from '../game';
import { LINE } from '../player/fishing';
import { Catch, cmOf, cmText, kgText, pull, worth } from '../world/angling';
import { RARITY, SPECIES } from '../world/fish';
import { el, esc } from './dom';
import { ic } from './icons';
import './fish.css';

export interface Landed { fish: Catch; /** 0..1, small to large for its kind */ heft: number; fresh: boolean; best: boolean; /** species that leaves a full creel, or -1 */ swap: number; touch: boolean; }
export const RARE_COL = ['#7d8f86', '#2f9a94', '#3f6fc4', '#a04fc0', '#d98420'];
/** Little lanterns, one more for every step of rarity. */
export const lamps = (rarity: number) => `<span class="lamps" style="--c:${RARE_COL[rarity]}">${Array.from({ length: 5 }, (_, i) => `<i class="${i <= rarity ? 'lit' : ''}"></i>`).join('')}<b>${RARITY[rarity]}</b></span>`;
const FEEL = ['Something small', 'Something lively', 'Something strong', 'Something enormous', 'Something old, and not amused'];
/** The ring is three quarters of a circle, open at the bottom, like a dial. */
const ARC = 75;

export class FishHud {
  private ring: HTMLElement; private bang: HTMLElement; private lean: HTMLElement; private feel: HTMLElement; private fill: SVGElement; private wind: SVGElement; private needle: SVGElement; private sheet: HTMLElement | null = null; private last = new Map<Element, string>(); private side = 0; private sideA = 0; private bx = 0; private by = 0; private seen = false; private k = 0;
  constructor(private root: HTMLElement) {
    this.ring = el(`<div id="fring" hidden><svg viewBox="-60 -60 120 120"><circle class="bed" r="52" pathLength="100" stroke-dasharray="${ARC} 100"/><g class="zones"><circle class="z1" r="52" pathLength="100" stroke-dasharray="${ARC * 0.62} 100"/><circle class="z2" r="52" pathLength="100" stroke-dasharray="${ARC * 0.2} 100" stroke-dashoffset="${-ARC * 0.66}"/><circle class="z3" r="52" pathLength="100" stroke-dasharray="${ARC * 0.1} 100" stroke-dashoffset="${-ARC * 0.9}"/></g><circle class="fill" r="52" pathLength="100"/><circle class="wind0" r="43.500"/><circle class="wind" r="43.500" pathLength="100"/><g class="needle"><path d="M0 -60L5 -47L0 -43L-5 -47Z"/></g></svg><span class="fic"></span><b></b></div>`);
    this.bang = el('<div id="fbang" hidden><i>!</i><b></b></div>');
    this.lean = el('<div id="flean" hidden><svg viewBox="0 0 96 40"><path d="M30 6L14 20L30 34"/><path d="M56 6L40 20L56 34"/><path d="M82 6L66 20L82 34"/></svg></div>');
    this.feel = el('<div id="ffeel" hidden></div>'); root.append(this.feel, this.ring, this.lean, this.bang);
    this.fill = this.ring.querySelector('.fill')!; this.wind = this.ring.querySelector('.wind')!; this.needle = this.ring.querySelector('.needle')!;
  }
  private put(e: Element, css: string) { if (this.last.get(e) !== css) { this.last.set(e, css); e.setAttribute('style', css); } }
  private vis(e: HTMLElement, on: boolean) { if (e.hidden === on) e.hidden = !on; }
  /** Once a frame, after the scene is drawn. */
  step(g: Game, dt: number) {
    const a = g.player.angler, st = a.st, L = a.line, touch = g.input.touch, reel = st === LINE.reel, bite = st === LINE.bite, aim = st === LINE.aim && a.t > 0.2; document.body.classList.toggle('reeling', reel || st === LINE.land); document.body.classList.toggle('angling', a.active); document.body.classList.toggle('ringed', aim || bite);
    this.vis(this.ring, aim || bite || reel);
    if (aim || bite || reel) {
      const mode = aim ? 'aim' : bite ? 'bite' : 'reel', v = aim ? L.k : bite ? 1 : Math.min(1, L.k); this.k += (v - this.k) * Math.min(1, dt * (reel ? 14 : 30)); const k = Math.max(0.004, this.k), hot = reel && L.k > 0.9; if (this.ring.dataset.m !== mode) { this.ring.dataset.m = mode; this.ring.querySelector('b')!.textContent = aim ? '' : bite ? (touch ? 'Strike!' : 'Click!') : touch ? 'Hold' : ''; this.ring.querySelector('.fic')!.innerHTML = ic(reel ? 'reel' : bite ? 'hook' : 'rod'); }
      const col = aim ? (L.dip ? '#f2694c' : '#ffc860') : bite ? '#ffc860' : k < 0.64 ? '#5fd6b4' : k < 0.9 ? '#ffc860' : '#ff6a4a'; this.put(this.fill, `stroke:${col};stroke-dasharray:${(k * ARC).toFixed(1)} 100`); this.put(this.needle, `transform:rotate(${(-135 + k * 270).toFixed(1)}deg)`); this.put(this.wind, `stroke-dasharray:${(Math.min(1, a.progress) * 100).toFixed(1)} 100`); this.ring.classList.toggle('hot', hot); this.ring.classList.toggle('held', reel && g.input.held.fire); this.put(this.ring, hot ? `--s:${(Math.sin(performance.now() * 0.06) * (1 + a.danger * 3)).toFixed(1)}px` : '--s:0px');
    } else this.k = 0;
    // over the float
    const at = bite || reel ? g.view.tackle.onScreen(g.meId) : null; if (at) { const x = Math.min(innerWidth - 60, Math.max(60, at[0] * innerWidth)), y = Math.min(innerHeight - 90, Math.max(96, at[1] * innerHeight)), f = this.seen ? Math.min(1, dt * 12) : 1; this.bx += (x - this.bx) * f; this.by += (y - this.by) * f; } this.seen = !!at;
    this.vis(this.bang, bite && !!at); if (bite && at) this.put(this.bang, `transform:translate(${this.bx.toFixed(1)}px,${(this.by - 18).toFixed(1)}px)`);
    const want = reel ? a.against : 0, done = want && L.lean * want > 0.45; if (want && Math.sign(want) !== this.side) { if (this.sideA < 0.05) this.side = Math.sign(want); } this.sideA += ((want && Math.sign(want) === this.side ? (done ? 0.28 : Math.min(1, 0.55 + Math.abs(want))) : 0) - this.sideA) * Math.min(1, dt * 9);
    const show = this.sideA > 0.03 && this.seen; this.vis(this.lean, show); if (show) { this.put(this.lean, `opacity:${this.sideA.toFixed(2)};transform:translate(${(this.bx + this.side * 74).toFixed(1)}px,${this.by.toFixed(1)}px) scaleX(${-this.side})`); this.lean.classList.toggle('ok', !!done); }
    const say = reel && a.fish ? FEEL[Math.min(4, Math.floor(pull(a.fish) * 4.2))] : ''; this.vis(this.feel, !!say); if (say && this.feel.textContent !== say) this.feel.textContent = say;
  }
  clear() { this.card(null); for (const e of [this.ring, this.bang, this.lean, this.feel]) this.vis(e, false); document.body.classList.remove('reeling', 'angling', 'ringed'); }
  /** The catch, and what to do with it. */
  card(d: Landed | null, choose?: (keep: boolean) => void) {
    this.sheet?.remove(); this.sheet = null; document.body.classList.toggle('landed', !!d); if (!d) return;
    const s = SPECIES[d.fish.s], tags = (d.fresh ? '<em class="new">New to the log</em>' : '') + (d.best ? '<em class="best">Your best yet</em>' : '') + (!d.fresh && !d.best && d.heft > 0.8 ? '<em>A big one</em>' : ''), key = (k: string) => (d.touch ? '' : `<kbd>${k}</kbd>`);
    const e = el(`<section id="fcard" role="dialog" aria-label="${esc(s.name)}" style="--c:${RARE_COL[s.rarity]}"><div class="top">${lamps(s.rarity)}${tags}</div><h2>${esc(s.name)}</h2><div class="nums"><div><b>${kgText(d.fish.g)}</b><span>weight</span></div><div><b>${cmText(cmOf(d.fish))}</b><span>length</span></div><div><b>${worth(d.fish)}</b><span>gold</span></div></div><div class="size"><i style="left:${Math.round(d.heft * 100)}%"></i></div><p>${esc(s.note)}</p>${d.swap >= 0 ? `<p class="full">The creel is full. Keep this one and a ${esc(SPECIES[d.swap].name)} goes home.</p>` : ''}<div class="go"><button class="b free">${ic('wave')}<span>Let go</span>${key('R')}</button><button class="b p keep">${ic('creel')}<span>Keep</span>${key('E')}</button></div></section>`);
    e.querySelector('.keep')!.addEventListener('click', () => choose?.(true)); e.querySelector('.free')!.addEventListener('click', () => choose?.(false)); this.root.append(e); this.sheet = e;
  }
}
