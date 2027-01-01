import type { Game } from '../game';
import type { Island } from '../world/world';
import type { Spot } from '../world/isle';
import { sound } from '../core/audio';
import { BLOSSOM_DEEDS } from './deeds/blossom';
import { FIRE_DEEDS } from './deeds/fire';
import { GREEN_DEEDS } from './deeds/green';
import { NINTH_DEEDS } from './deeds/ninth';
import { SHALLOWS_DEEDS } from './deeds/shallows';
import { STONE_DEEDS } from './deeds/stone';

/**
 * What happens when somebody uses a spot on an island. The host passes the news on, so it runs for everyone in the crew:
 * sounds and moving things for all, rewards, texts and riddles only when `mine`.
 */
export type Deed = (g: Game, s: Spot, i: Island, mine: boolean) => void;
/** Small memories of an island for this voyage: which bells were rung, what is lit. Everyone in the crew keeps the same ones, because everyone gets the same news. */
export const memo: Record<string, number> = {};
/** Seconds on the crew's clock. */
export const now = (g: Game) => g.env.t;
/** A solved riddle: treasure number `n` of this island comes to light, at most once every half hour. Call it only when `mine`. */
export const secret = (g: Game, i: Island, n: number) => g.act(['secret', i.id, n]);
const BOOKS: Record<string, [string, string][]> = {};
/** Texts that can be read: register them by name, and use the name's number through `page`. */
export const pages = (k: string, l: [string, string][]) => { BOOKS[k] = l; };
export const page = (g: Game, k: string, n: number) => { const p = BOOKS[k]?.[n]; if (p) g.menus.read(p[0], p[1]); };

export const DEEDS: Record<string, Deed> = {
  /** Sit down and look. */
  rest: (g, _s, _i, mine) => { if (mine) g.player.emote = 'sit'; },
  bell: (_g, s) => sound.play('bell' + (s.n % 3), s.x, s.y + 1, s.z),
};
Object.assign(DEEDS, GREEN_DEEDS, BLOSSOM_DEEDS, FIRE_DEEDS, SHALLOWS_DEEDS, STONE_DEEDS, NINTH_DEEDS);
