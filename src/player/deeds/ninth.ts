import type { Deed } from '../deeds';
import { sound } from '../../core/audio';
import { memo, page, pages } from '../deeds';

const LOG: [string, string][] = [
  ['The lamp log, near the front', 'Lit at dusk. Out at dawn. Nine ships.\nLit at dusk. Out at dawn. Fog. Eleven ships, and one goose, which I have counted as a ship because it was lost.\nLit at dusk. The others signalled. Eight small lights, all the way round the edge of the sky. We wave, in our fashion.\nYsolde Tarn, keeper'],
  ['The lamp log, near the end', 'O. V. came again about the salvage. He says a dark night is worth more than a bright one. I said then he should buy a hat and sit under it.\nLit at dusk.\nO. V. came with four men. They were very polite, and they broke the glass housing, and they put it out.\nI could see a ship. I could see its lights. It could not see mine.'],
  ['The lamp log, last page', 'I have a hand lantern and a boat. It is not much of a lighthouse, but it goes where it is needed.\nIf anybody finds this: the glass is at the polisher’s, the wick is with my sisters, and there is an old singer in the east who was fond of the light.\nDo hurry. My arms are tired.'],
];
export const NINTH_DEEDS: Record<string, Deed> = {
  ninthlog: (g, _s, i, mine) => { sound.play('clack'); if (!mine) return; if (!memo[`${i.name}/log`]) pages('ninth', LOG); const n = (memo[`${i.name}/log`] = (memo[`${i.name}/log`] ?? 0) + 1); page(g, 'ninth', (n - 1) % LOG.length); },
  fogbell: (_g, s) => sound.play('bell0', s.x, s.y + 1.6, s.z, 1.4),
};
