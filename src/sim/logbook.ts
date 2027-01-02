/**
 * Writing a whole sea down, and reading it back. Phones close pages in the background without asking; the voyage has to
 * survive that. Everything the simulation remembers is plain values, lists, maps and sets, so it is written down as it
 * is found; a new field needs no extra work here. Left out: who is aboard (they come back by themselves), shots in the
 * air, news not yet told, creels (every pirate carries their own), and the dice.
 */
import { Sim } from './sim';
const SKIP = new Set(['S', 'sim', 'r', 'players', 'balls', 'events', 'creels', 'last', 'quiet', 'kits']);
type Bag = Record<string, unknown>;
const plain = (v: object) => { const p = Object.getPrototypeOf(v); return p === Object.prototype || p === null; };
const down = (v: unknown): unknown => {
  if (typeof v === 'number') return Number.isFinite(v) ? Math.round(v * 1e4) / 1e4 : { $n: String(v) }; if (!v || typeof v !== 'object') return v;
  if (Array.isArray(v)) return v.map(down); if (v instanceof Map) return { $m: [...v].map(([k, x]) => [k, down(x)]) }; if (v instanceof Set) return { $s: [...v] };
  const o: Bag = {}; for (const k of Object.keys(v)) if (plain(v) || !SKIP.has(k)) { const x = (v as Bag)[k]; if (typeof x !== 'function' && x !== undefined) o[k] = down(x); } return plain(v) ? o : { $c: o };
};
const up = (v: unknown): unknown => {
  if (!v || typeof v !== 'object') return v; if (Array.isArray(v)) return v.map(up); const b = v as Bag; if ('$n' in b) return Number(b.$n);
  if ('$m' in b) return new Map((b.$m as [unknown, unknown][]).map(([k, x]) => [k, up(x)])); if ('$s' in b) return new Set(b.$s as unknown[]); const o: Bag = {}; for (const k of Object.keys(b)) o[k] = up(b[k]); return o;
};
/** Parts that are objects of their own keep their identity and get their memories back. */
const into = (to: Bag, from: Bag) => { for (const k of Object.keys(from)) { if (SKIP.has(k)) continue; const c = (from[k] as { $c?: Bag } | null)?.$c; if (c) { if (to[k]) into(to[k] as Bag, c); } else to[k] = up(from[k]); } };

/** Things somebody carries are written down as lying at their feet. */
export function freeze(s: Sim): Bag {
  const held = s.items.filter((i) => i.holder).map((i) => [i, { ...i }] as const); for (const [i] of held) { const p = s.players.get(i.holder); if (p) s.dropAt(i, p.x, p.y, p.z, p.space); i.holder = 0; }
  try { return (down(s) as { $c: Bag }).$c; } finally { for (const [i, was] of held) Object.assign(i, was); }
}
/** A new sea with everything from the page in it, or null if the page cannot be read. */
export function thaw(page: unknown): Sim | null {
  try { const s = new Sim(); into(s as unknown as Bag, page as Bag); const m = s.mine; if (!m || ![m.x, m.z, m.yaw, s.env.t, s.env.day].every(Number.isFinite) || !Array.isArray(s.items) || !Array.isArray(s.mobs)) return null; return s; } catch { return null; }
}
