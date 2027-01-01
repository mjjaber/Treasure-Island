import type { IsleArt, Kit } from './kit';
import { BISCUIT_ART } from './shallows/biscuit';
import { BUTTON_ART } from './shallows/button';
import { CRUMB_ART } from './shallows/crumb';
import { HUSHWATER_ART } from './shallows/hush';
import { INCH_ART } from './shallows/inch';
import { MOTHWING_ART } from './shallows/moth';
/** My `near` holds everything that `far` shows, only better: so `far` steps aside as soon as `near` is complete. */
const FAR = new Map<string, Kit>(), swap = (a: IsleArt): IsleArt => ({ near: a.near, far(k) { a.far!(k); FAR.set(k.isl.name, k); }, live(k) { const l = a.live?.(k); return (c) => { const f = FAR.get(k.isl.name); if (f) f.group.visible = false; l?.(c); }; } });
/** How the places of the two atolls and the four sandbars look. */
export const SHALLOWS_ART: Record<string, IsleArt> = { 'Mothwing Atoll': swap(MOTHWING_ART), Hushwater: swap(HUSHWATER_ART), "Nobody's Inch": swap(INCH_ART), 'The Crumb': swap(CRUMB_ART), 'Last Biscuit': swap(BISCUIT_ART), 'Spare Button': swap(BUTTON_ART) };
