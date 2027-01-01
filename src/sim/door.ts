/**
 * Whatever another player's game sends passes through here. That game may be old, broken or "improved": an odd message
 * must never stop the sea, leave a hole in the numbers, or pay for nothing.
 */
import type { Look } from '../render/character';
import { clamp } from '../core/math';
import { SHIPS, ShipKind } from '../world/shipspec';
import type { Sim } from './sim';
import type { Act, PlayerS, ShipLook } from './types';

/** A number that really is one, and no further out than we can use. Anything else counts as nothing: asking an object for its number may even throw. */
export const num = (v: unknown, lo = -1e9, hi = 1e9) => { const n = typeof v === 'object' ? 0 : Number(v); return clamp(Number.isFinite(n) ? n : 0, lo, hi); };
/** A place on the chart, or near enough to it. */
export const place = (v: unknown) => num(v, -2000, 2000);
const picks = (v: unknown, n: number) => Array.from({ length: n }, (_, i) => Math.floor(Math.abs(num(Array.isArray(v) ? v[i] : 0, -99, 99))));
/** Colours and carvings are numbers in a list; what is beyond the end of a list starts again at the front (see paintOf). */
export const shipLook = (v: unknown) => picks(v, 4) as ShipLook;
/** The short list of an old game, or the whole one: face, hair, trinkets, and the bird on the shoulder, the cloak and the dye. */
export const sailorLook = (v: unknown) => picks(v, Array.isArray(v) && v.length >= 12 ? 15 : 6) as unknown as Look;
export const shipKind = (v: unknown): ShipKind | null => (Object.keys(SHIPS).includes(String(v)) ? (v as ShipKind) : null);

/** Something a guest wants done. */
export function knock(S: Sim, pid: number, a: unknown) {
  if (!pid || !Array.isArray(a) || typeof a[0] !== 'string' || a[0] === 'dev' || a.length > 99) return;
  try { S.act(pid, a as Act); } catch (e) { console.warn('An odd message went overboard:', a[0].slice(0, 20), e); }
}
/** A name, or the one we had. */
export const text = (v: unknown, n: number, was: string) => (typeof v === 'string' || typeof v === 'number' ? String(v).slice(0, n) : was);
/** Somebody knocks for the first time. Cleaned before it is read: a hello that breaks off half way would leave a pirate without a game behind. */
export const hello = (a: any) => ({ ...a, v: typeof a.v === 'number' ? a.v : 0, name: text(a.name, 18, 'Sailor'), peer: text(a.peer, 99, ''), uid: text(a.uid, 99, ''), look: Array.isArray(a.look) ? sailorLook(a.look) : null });
const word = (v: unknown, ok: RegExp) => (typeof v === 'string' && ok.test(v) ? v : '');
/** Where a guest stands and what they are doing there. */
export function pose(q: PlayerS, a: unknown, ships: { id: number }[]) {
  if (!Array.isArray(a)) return; q.x = place(a[0]); q.y = place(a[1]); q.z = place(a[2]); q.yaw = num(a[3], -99, 99); q.pitch = num(a[4], -9, 9); q.space = ships.some((s) => s.id === a[5]) ? a[5] : 0;
  q.anim = word(a[6], /^[a-z]{1,8}\d?$/) || 'idle'; q.tool = word(a[7], /^[a-z]{1,8}(\.[a-z]{1,8})?$/); q.hp = num(a[8], -999, 100); q.st = word(a[9], /^(fin|helm|sails|[chj]\d\d?)$/); q.sp = num(a[10], 0, 99); q.dead = !!a[11]; q.fi = Array.isArray(a[12]) ? a[12].slice(0, 10).map((v) => num(v)) : undefined;
}
