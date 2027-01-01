import type { IsleArt } from '../kit';
import { slim } from './lib';
import { lively, Stuff } from '../stuff';
import { cacti, committee, dial, enamel, flute, houses, lifts, paintings, rocks, rubble, slot, waymarks } from './mesa';

export const MOLAR_ART: IsleArt = {
  far(k) { const s = new Stuff(k); for (const _ of s.all('far')); for (const _ of enamel(s, true)); for (const _ of s.done()); },
  *near(k) { const s = slim(new Stuff(k), 0.56); yield* s.all(); yield* enamel(s); yield* slot(s); paintings(s); yield; yield* dial(s); yield* houses(s); lifts(s); yield; committee(s); yield; rocks(s); yield; flute(s); yield; yield* cacti(s); rubble(s); yield; waymarks(s); yield; yield* s.done(); },
  live: lively,
};
