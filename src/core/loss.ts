/**
 * Phones take the graphics away from a page that needs too much memory, or close the page outright. After that the game
 * comes back one quality level lower, and when it happens twice in a short time it stops going straight back into play:
 * otherwise the same picture runs out of room again, for ever.
 */
const KEY = 'saltlight.loss', RUN = 'saltlight.run', SOON = 600000, DAY = 86400000;
export interface Loss { at: number; /** times in a row, each within ten minutes of the one before */ n: number; /** highest level to start with, for a day */ cap: number; /** the level picked in Settings when it happened */ hand?: number; /** a level picked by hand has been put back to Auto because of this */ told?: boolean }
const get = <T>(k: string): T | null => { try { return JSON.parse(localStorage.getItem(k) ?? 'null') as T | null; } catch { return null; } };
const put = (k: string, v: unknown) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } };
/** Write down that the picture of this level was too much. `hand`: as in recall(). */
export function lose(tier: number, now = Date.now(), hand?: number): Loss { const old = get<Loss>(KEY), L = { at: now, n: old && now - old.at < SOON ? old.n + 1 : 1, cap: Math.max(0, tier - 1), hand }; put(KEY, L); return L; }
/** At the start: where to begin, and what to tell the player. `hand`: the level picked in Settings, -1 for Auto. */
export function recall(hand: number, auto: { tier: number; max: number }, now = Date.now()) {
  const run = get<{ tier: number }>(RUN); put(RUN, null); let L = run ? lose(run.tier, now, hand) : get<Loss>(KEY); if (L && now - L.at > DAY) put(KEY, (L = null));
  // a level picked by hand since then is the player's own decision
  const cap = L && (hand < 0 || (!L.told && hand === (L.hand ?? hand))) ? L.cap : 9, back = hand > cap, want = hand >= 0 ? hand : auto.tier, tier = Math.min(want, cap); if (L && back) put(KEY, { ...L, told: true });
  const rest = !!L && L.n > 1 && now - L.at < SOON, say = rest ? 'The picture ran out of room twice. Close other apps and tabs, then go on. Your voyage is kept.' : back ? 'That picture was too much for this device. Graphics are back on Auto, and a little simpler for now.' : tier === want ? '' : run ? 'The game was closed last time, probably for want of memory. The picture is a little simpler for now.' : L && now - L.at < 120000 ? 'Your device ran short of room, so the picture is a little simpler for now.' : '';
  return { tier, max: Math.min(Math.max(tier, auto.max), cap), /** put the setting back to Auto */ back, /** do not go straight back into play */ rest, say };
}
/** While a phone is loading or playing with its screen on, a mark stands in the storage. If it is still there at the next start, the page was killed. `tier`: -1 when neither. Somebody who swipes the app away looks elsewhere first, and that takes the focus. */
export function watch(tier: () => number) {
  const off = () => put(RUN, null), mark = () => { const t = document.hidden || !document.hasFocus() ? -1 : tier(); if (t < 0) off(); else put(RUN, { tier: t }); }; mark(); setInterval(mark, 4000); document.addEventListener('visibilitychange', mark); addEventListener('focus', mark); addEventListener('blur', off); addEventListener('pagehide', off);
}
/** Four times in a row: another reload would only do the same again. */
export function rest() { const s = document.createElement('div'); s.id = 'stop'; s.innerHTML = '<div class="wm">Saltlight</div><p>This device has no room for the picture just now. Close other apps and tabs, then try again. Your voyage is kept.</p><button class="b p">Try again</button>'; s.querySelector('button')!.onclick = () => location.reload(); document.body.append(s); }
