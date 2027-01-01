import { save } from '../core/save';
import { Explore } from '../player/explore';
import { ISLES } from '../world/isle';
import { Island, islands } from '../world/world';
import { islandArt } from './chart';
import { el, esc } from './dom';
import type { Menus } from './menus';

const KIND: Record<string, string> = { haven: 'Haven', atoll: 'Atoll', jungle: 'Jungle', spires: 'Spires', mesa: 'Tableland', volcano: 'Volcano', bloom: 'Blossom island', fort: 'Drowned fort', bar: 'Sandbar' };
/** The Atlas: every island you have set foot on, and what you have found there. */
export class Atlas {
  constructor(private m: Menus) {}
  static count() { let n = 0, all = 0; for (const i of islands) { all += i.sights.length; n += Explore.known(i); } return [n, all] as const; }
  open() {
    const [n, all] = Atlas.count(), b = this.m.card('atlas', 'Atlas', `${n} of ${all} places found`), G = el('<div class="atlas"></div>');
    for (const i of [...islands].sort((a, c) => +!!save.been[c.name] - +!!save.been[a.name])) {
      const met = !!save.been[i.name], k = Explore.known(i), t = el(`<button class="isle ${met ? '' : 'un'}"><canvas width="160" height="160"></canvas><b>${met ? esc(i.name) : 'Not visited'}</b><span>${met ? (i.sights.length ? `${k} of ${i.sights.length} found` : KIND[i.type]) : KIND[i.type]}</span></button>`);
      t.querySelector('canvas')!.getContext('2d')!.drawImage(islandArt(i, 0), 0, 0, 160, 160); if (met) t.addEventListener('click', () => { this.m.push(() => this.open()); this.island(i); }); else (t as HTMLButtonElement).disabled = true; G.append(t);
    }
    b.append(G);
  }
  private island(i: Island) {
    const b = this.m.card('isle', i.name, KIND[i.type]); const line = ISLES[i.name]?.line; if (line) b.append(el(`<p class="say">${esc(line)}</p>`)); if (!i.sights.length) b.append(el('<p class="say">Nothing marked here yet.</p>'));
    for (const s of i.sights) { const on = save.seen[Explore.key(i, s)]; b.append(el(`<div class="sight ${on ? '' : 'un'}"><b>${on ? esc(s.name) : 'Something still to find'}</b>${on ? `<span>${esc(s.text)}</span>` : ''}</div>`)); }
  }
}
