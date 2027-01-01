import { sound } from '../core/audio';
import { save } from '../core/save';
import type { Game } from '../game';
import { freeze, thaw } from '../sim/logbook';
import { spec } from '../sim/types';
import { nearestIsland } from '../world/world';
import { memo } from './deeds';

// two pages: your own sea, and the way back to somebody else's crew. Visiting a friend must not cost you your own voyage.
const SEA = 'saltlight.sea', CREW = 'saltlight.crew', DAY = 86400000;
/** How an own sea is written down. Raise it only when old ones really cannot be read any more; it has nothing to do with the messages between players. */
const PAGE = 5;
interface Page { v: number; at: number; /** crew code, if the ship was open to friends */ code: string; /** a guest has no sea of their own, only the way back */ guest?: boolean; /** who the host knows us as, so that a place still kept for us is ours again */ uid?: string; /** a line for the title */ text: string; sea?: Record<string, unknown>; me?: { x: number; y: number; z: number; yaw: number; space: number; hp: number; tool: string }; memo?: Record<string, number>; mark?: { x: number; z: number } | null; orders?: string[]; }
/** Keeps the voyage on this device: written now and then, whenever gold changes hands, and the moment the page is put away. */
export class Logbook {
  private t = 20; private gold = -1;
  constructor(private g: Game) { addEventListener('pagehide', () => this.write()); document.addEventListener('visibilitychange', () => { if (document.hidden) this.write(); }); }
  step(dt: number) { this.t -= dt; if (this.gold !== save.gold) { if (this.gold >= 0) this.t = Math.min(this.t, 0.5); this.gold = save.gold; } if (this.t > 0) return; this.t = 20; this.write(); }
  clear(crew = false) { try { localStorage.removeItem(crew ? CREW : SEA); } catch { /* private mode */ } }
  write() {
    const g = this.g, s = g.sim; if (g.mode !== 'play') return; let P: Page;
    if (!s) { if (!g.net.code) return; P = { v: PAGE, at: Date.now(), code: g.net.code, guest: true, uid: g.uid, text: `With the crew of ${g.net.code}` }; }
    else {
      const m = s.mine, q = g.players.get(g.me), p = g.player; if (!m || !q) return; const loot = s.items.filter((i) => i.space === m.id && !i.holder).length, i = nearestIsland(m.x, m.z), sp = spec(m), lost = p.dead > 0;
      P = { v: PAGE, at: Date.now(), code: g.net.role === 'host' ? g.net.code : '', text: `${m.name}, near ${i.name}${loot ? `, ${loot} ${loot > 1 ? 'treasures' : 'treasure'} aboard` : ''}`, sea: freeze(s), me: lost ? { x: sp.spawn.x, y: sp.deckY + 0.1, z: sp.spawn.z, yaw: 0, space: m.id, hp: 100, tool: 'sword' } : { x: p.b.x, y: p.b.y, z: p.b.z, yaw: p.yaw, space: p.space, hp: p.hp, tool: p.tool }, memo: { ...memo }, mark: g.mark, orders: [...g.orders] };
    }
    try { localStorage.setItem(P.guest ? CREW : SEA, JSON.stringify(P)); } catch { /* private mode, or no room: then there is no going back */ }
  }
  read(crew = false): Page | null {
    try { const P = JSON.parse(localStorage.getItem(crew ? CREW : SEA) ?? 'null') as Page | null; if (!P || !!P.guest !== crew) return null; if ((!crew && P.v !== PAGE) || Date.now() - P.at > (crew ? DAY / 8 : DAY * 30)) { this.clear(crew); return null; } return P; } catch { return null; }
  }
  /** Back to where you were. False if the page cannot be read. */
  resume(crew = false): boolean {
    const g = this.g, P = this.read(crew); if (!P) return false; if (P.guest) { g.menus.joining(P.code); return true; } const s = thaw(P.sea), m = P.me; if (!s || !m) { this.clear(); return false; }
    g.carryOn(s); for (const k in P.memo) memo[k] = P.memo[k]; for (const k of P.orders ?? []) g.orders.add(k); g.mark = P.mark ?? null; const p = g.player, aboard = m.space && s.ships.some((q) => q.id === m.space);
    if (!m.space || aboard) p.place(m.x, m.y + 0.05, m.z, m.space, m.yaw); else { const q = s.mine!, sp = spec(q); p.place(sp.spawn.x, sp.deckY + 0.1, sp.spawn.z, q.id, 0); }
    p.hp = Math.max(30, m.hp || 100); p.setTool(m.tool as Parameters<typeof p.setTool>[0]); this.gold = save.gold; this.t = 20; if (P.code) void g.openCrew(P.code); sound.play('ui'); return true;
  }
}
