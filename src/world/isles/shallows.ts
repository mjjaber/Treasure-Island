import type { Isle } from '../isle';
import { HUSHWATER } from './shallows/hush';
import { MOTHWING } from './shallows/moth';
/** Two atolls and four sandbars. Each has a file of its own, or shares one with the other bars. */
export const SHALLOWS: Record<string, Isle> = { 'Mothwing Atoll': MOTHWING, Hushwater: HUSHWATER };
