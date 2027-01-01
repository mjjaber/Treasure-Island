import type { Deed } from '../deeds';
import { CINDER_DEEDS } from './stone/cinder';
import { GRIM_DEEDS } from './stone/grim';
import { WICK_DEEDS } from './stone/wick';
import { EMBER_DEEDS } from './stone/ember';
import { GULL_DEEDS } from './stone/gull';

/** What the spots of the two forts and the three havens do. */
export const STONE_DEEDS: Record<string, Deed> = { ...GRIM_DEEDS, ...CINDER_DEEDS, ...WICK_DEEDS, ...EMBER_DEEDS, ...GULL_DEEDS };
