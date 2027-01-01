import type { Isle } from '../isle';
import { GLASS } from './fire/glass';
import { KETTLE } from './fire/kettle';

/** The volcano and the two spire islands. Each has a file of its own in the folder `fire`. */
export const FIRE: Record<string, Isle> = { 'Kettle Isle': KETTLE, Shatterglass: GLASS };
