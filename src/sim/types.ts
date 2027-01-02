import type { ShipKind } from '../world/shipspec';
import type { Look } from '../render/character';
import { SHIPS, ShipSpec } from '../world/shipspec';
export type ShipLook = [hull: number, sail: number, emblem: number, prow: number];
/** What the owner of a ship has beaten; her trophies show it: krakens, Gallowmaws, sharks, ships sunk. */
export type Feats = [krakens: number, maws: number, sharks: number, sunk: number];
export interface ShipS {
  id: number; kind: ShipKind; team: 0 | 1; look: ShipLook; name: string;
  x: number; y: number; z: number; yaw: number; pitch: number; roll: number; v: number; yr: number;
  wheel: number; sail: number; sailT: number; trim: number; trimT: number; auto: boolean; anchor: number; anchorDown: boolean;
  holes: number; patched: number; water: number; sink: number; balls: number; planks: number; food: number; cd: number[]; held: number;
  /** what makes her one of a kind; older hosts do not send these. Scars are pairs: how far aft, and how high (negative to port). */
  seed?: number; feats?: Feats; scars?: number[];
}
export interface PlayerS { id: number; name: string; look: Look; x: number; y: number; z: number; yaw: number; pitch: number; space: number; anim: string; tool: string; hp: number; carry: number; st: string; sp: number; dead: boolean; seen: number; /** what the fishing line is doing, packed small for the crew: see LINE in player/fishing.ts */ fi?: number[]; }
export type MobType = 'd' | 's' | 'm' | 'k' | 't' | 'c' | 'f' | 'w' | 'v';
export interface Mob {
  id: number; type: MobType; v: number; x: number; y: number; z: number; yaw: number; hp: number; mhp: number; st: string; t: number; space: number; tx: number; tz: number; name?: string;
  // host only
  tgt?: number; cd?: number; home?: { x: number; z: number; r: number }; voy?: number; fort?: number; vy?: number; stuck?: number; side?: number; a?: number; sp?: number; life?: number; hitT?: number; /** the ship it leans against right now */ hull?: number; /** until when it makes no more noise about that */ bumpT?: number; /** how far the waves carry a kraken's head */ lift?: number; /** keeps a weapon with a name, see world/legends.ts */ leg?: number;
}
export interface Item { id: number; k: string; x: number; y: number; z: number; yaw: number; space: number; holder: number; fl: boolean; fuse: number; voy?: number; born?: number; /** an air bag is tied to it: it rises to the surface and stays there */ bag?: boolean; /** host only: the sea does not clear it away before this time */ keep?: number; }
export type VoyKind = 'xmap' | 'riddle' | 'bounty' | 'hunt' | 'dive' | 'haul' | 'beast' | 'race';
export type Fac = 'map' | 'lamp' | 'tide';
export interface Voyage { id: number; kind: VoyKind; fac: Fac; title: string; text: string; isl: number; pts: { x: number; z: number; done: boolean }[]; need: number; got: number; tier: number; x: number; z: number; r: number; done: boolean; where: string; boss?: string; /** beast: which of the strange ones; race: seconds allowed */ b?: number; /** race: when the time is up (env.t) */ end?: number; /** what is to be carried, if not crates */ cargo?: string; /** how well its company knew whoever took it: see levels.ts */ lv?: number; }
export interface Env { t: number; day: number; wind: number; windF: number; storm: number; sx: number; sz: number; fog: number; ink: number; inkX: number; inkZ: number; fort: number; vault: number; /** picked once by the host: decides where the fish gather and what the cooks want */ almanac?: number; /** numbers of the sea-floor treasures that are gone, with commas */ deep?: string; /** the tale being told, 'name:chapter' */ tale?: string; /** the little light that rows ahead (0, 0: not there) */ gx?: number; gz?: number; /** the ninth lamp burns */ lit?: number; /** chapter of the great hunt + 1, 0: put away */ saga?: number; }
export type Act = [string, ...(number | string)[]];
export type Ev = [string, ...(number | string)[]];
export const spec = (s: { kind: ShipKind }): ShipSpec => SHIPS[s.kind];
export const FACS: Record<Fac, { name: string; short: string; col: string; blurb: string }> = {
  map: { name: 'The Mapwrights', short: 'Mapwrights', col: '#3fb8ae', blurb: 'They draw where it is buried. You dig.' },
  lamp: { name: 'The Lamplighters', short: 'Lamplighters', col: '#f5b84a', blurb: 'They want the stolen light back from the Drifters.' },
  tide: { name: 'The Tidekeepers', short: 'Tidekeepers', col: '#6aa0ec', blurb: 'What the sea took, they would like returned.' },
};
/** Reputation needed for each level. */
export const level = (rep: number) => Math.min(20, Math.floor(Math.sqrt(rep / 90)) + 1);
export const levelAt = (l: number) => 90 * (l - 1) * (l - 1);
/** What is left of a ship, 1 .. 0: every open hole costs a little at once, and the water does the rest. She goes down at 0. */
export const hull = (s: { kind: ShipKind; holes: number; water: number }) => { let n = 0; for (let h = s.holes; h; h &= h - 1) n++; return Math.max(0, (1 - Math.min(1, s.water)) * (1 - 0.55 * (n / spec(s).holes.length))); };
export const SAYS = ['Aye!', 'Raise the anchor!', 'Drop anchor!', 'More sail!', 'Man the guns!', 'Patch the holes!', 'Bail! Bail!', 'Treasure here!', 'Enemy ship!', 'To me!', 'Well done, crew!', 'Sorry about that.'];
export const EMOTES: [string, string][] = [['wave', 'Wave'], ['dance', 'Jig'], ['cheer', 'Cheer'], ['sit', 'Sit']];
