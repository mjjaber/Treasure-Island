import type { IsleArt } from './kit';
import { BISCUIT_ART } from './shallows/biscuit';
import { BUTTON_ART } from './shallows/button';
import { CRUMB_ART } from './shallows/crumb';
import { HUSHWATER_ART } from './shallows/hush';
import { INCH_ART } from './shallows/inch';
import { MOTHWING_ART } from './shallows/moth';
/** How the places of the two atolls and the four sandbars look. */
export const SHALLOWS_ART: Record<string, IsleArt> = { 'Mothwing Atoll': MOTHWING_ART, Hushwater: HUSHWATER_ART, "Nobody's Inch": INCH_ART, 'The Crumb': CRUMB_ART, 'Last Biscuit': BISCUIT_ART, 'Spare Button': BUTTON_ART };
