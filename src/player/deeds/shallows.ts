import type { Deed } from '../deeds';
import { BARS_DEEDS } from './shallows/bars';
import { HUSH_DEEDS } from './shallows/hush';
import { MOTH_DEEDS } from './shallows/moth';
/** What happens when somebody uses a place on the two atolls or the four sandbars. */
export const SHALLOWS_DEEDS: Record<string, Deed> = { ...MOTH_DEEDS, ...HUSH_DEEDS, ...BARS_DEEDS };
