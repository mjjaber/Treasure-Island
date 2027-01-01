import type { Look } from '../render/character';
import type { ShipLook } from '../sim/types';
import type { ShipKind } from '../world/shipspec';
const KEY = 'saltlight.v1';
export interface Save { name: string; look: Look; gold: number; rep: { map: number; lamp: number; tide: number }; ship: ShipLook; kind: ShipKind; own: { hull: number[]; sail: number[]; prow: number[]; hat: number[]; tool: string[] }; set: { vol: number; mus: number; sens: number; invert: boolean; tier: number; arc: boolean; roll: number; fps: boolean }; tips: Record<string, number>; stats: Record<string, number>;
  /** rod in use (see RODS), and the rods owned */ rod: number; rods: number[]; /** what is in the creel: species, grams, species, grams... */ creel: number[];
  /** the fish log: for each species caught, how many and the heaviest in grams */ log: Record<string, [number, number]>; /** logbook pages already paid for */ pages: string[]; /** islands you have set foot on, and places found there: 'island/place' */ been: Record<string, number>; seen: Record<string, 1>; /** a little luck earned by letting fish go */ luck: number; }
const NAMES = ['Salty Wren', 'Copper Finch', 'Briny Otter', 'Lucky Marlow', 'Quiet Pike', 'Amber Gale', 'Crooked Tern', 'Merry Dray', 'Pepper Loomis', 'Rusty Plover'];
const fresh = (): Save => ({ name: NAMES[Math.floor(Math.random() * NAMES.length)], look: [Math.floor(Math.random() * 6), Math.floor(Math.random() * 8), Math.floor(Math.random() * 6), 1, Math.floor(Math.random() * 4), 0], gold: 0, rep: { map: 0, lamp: 0, tide: 0 }, ship: [0, 0, 0, 0], kind: 'cutter', own: { hull: [0], sail: [0], prow: [0], hat: [0, 1], tool: [] }, set: { vol: 0.8, mus: 0.55, sens: 1, invert: false, tier: -1, arc: true, roll: 0.45, fps: false }, tips: {}, stats: {}, rod: 0, rods: [0], creel: [], log: {}, pages: [], been: {}, seen: {}, luck: 0 });
export const save: Save = (() => { const f = fresh(); try { const s = JSON.parse(localStorage.getItem(KEY) ?? 'null'); if (s) return { ...f, ...s, rep: { ...f.rep, ...s.rep }, own: { ...f.own, ...s.own }, set: { ...f.set, ...s.set } }; } catch { /* private mode */ } return f; })();
let t = 0; export const store = () => { clearTimeout(t); t = window.setTimeout(flush, 400); }; export const flush = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* private mode */ } };
addEventListener('pagehide', flush);
