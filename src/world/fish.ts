/** Every fish in the Lantern Sea. Shared by fishing, the schools you meet while diving and the logbook. */
export type Habitat = 'shore' | 'reef' | 'open' | 'deep' | 'storm' | 'bloom' | 'ember';
export type Body = 'slim' | 'round' | 'tall' | 'flat' | 'eel' | 'puff' | 'long' | 'squid';
export interface Species {
  id: number; name: string; note: string; habitat: Habitat; /** 0 common .. 4 legend */ rarity: number; /** kilograms, smallest and largest */ kg: [number, number];
  /** what one average fish sells for */ gold: number; /** how hard it pulls, 0..1 */ fight: number; /** when it bites */ when: 'any' | 'day' | 'night' | 'dusk';
  body: Body; /** back, belly, markings, fins */ col: [number, number, number, number]; marks: 'none' | 'bands' | 'stripes' | 'spots' | 'mask' | 'glow'; /** typical length in metres */ len: number;
}
const f = (name: string, habitat: Habitat, rarity: number, kg: [number, number], gold: number, fight: number, when: Species['when'], body: Body, len: number, marks: Species['marks'], col: Species['col'], note: string): Omit<Species, 'id'> => ({ name, habitat, rarity, kg, gold, fight, when, body, len, marks, col, note });
export const SPECIES: Species[] = [
  f('Tinpot Sprat', 'shore', 0, [0.1, 0.5], 12, 0.1, 'any', 'slim', 0.22, 'stripes', [0x5f93a8, 0xeaf3ee, 0xbfe3ea, 0x8fb8c4], 'Shiny, cheerful, and not very bright.'),
  f('Buttered Wrasse', 'shore', 0, [0.3, 1.4], 20, 0.2, 'day', 'round', 0.32, 'mask', [0xe8b04a, 0xfff0c4, 0xc46a2c, 0xf2d27a], 'Tastes exactly as you would hope.'),
  f('Dockside Gudgeon', 'shore', 0, [0.2, 1.1], 16, 0.15, 'any', 'long', 0.3, 'spots', [0x8a7a5c, 0xe6dcc0, 0x4c4438, 0xb09a70], 'Lives on crumbs and gossip.'),
  f('Pennant Goby', 'shore', 1, [0.2, 0.9], 45, 0.3, 'day', 'slim', 0.24, 'bands', [0xf06a4c, 0xffe6d0, 0xffffff, 0xffc04a], 'Flies its own flag.'),
  f('Parrot Lantern', 'reef', 0, [0.5, 2.5], 28, 0.3, 'day', 'round', 0.42, 'mask', [0x2fb8b0, 0xd8fff0, 0xff8a6a, 0x5ae0d0], 'Chews coral all day and hums.'),
  f('Sailcloth Angel', 'reef', 1, [0.3, 1.6], 55, 0.3, 'any', 'tall', 0.34, 'bands', [0xffd24a, 0xfff6d8, 0x2a3350, 0xffe88a], 'Tall, thin and terribly proud.'),
  f('Cobalt Tang', 'reef', 0, [0.3, 1.2], 30, 0.25, 'day', 'tall', 0.3, 'mask', [0x2a66e0, 0x8ab8ff, 0x141a3a, 0xffd23a], 'The bluest thing in the sea, and it knows.'),
  f('Rosy Snapper', 'reef', 1, [1, 5], 70, 0.45, 'dusk', 'round', 0.55, 'stripes', [0xe85a5a, 0xffe0d4, 0xffb0a0, 0xff8a7a], 'Blushes when looked at.'),
  f('Nettle Puffer', 'reef', 2, [0.5, 2.2], 110, 0.35, 'any', 'puff', 0.32, 'spots', [0xd8b060, 0xfff8e0, 0x6a4a2c, 0xf0d080], 'Mostly air and resentment.'),
  f('Opal Triggerfish', 'reef', 3, [1, 4], 260, 0.6, 'day', 'tall', 0.45, 'glow', [0x6ae0d8, 0xfff0ff, 0xff9ae0, 0xb0a0ff], 'Shows a different colour to everyone.'),
  f('Silver Runner', 'open', 0, [1, 5], 36, 0.4, 'any', 'slim', 0.6, 'stripes', [0x4a7a9a, 0xf0f6f8, 0xa8c8d8, 0x6a98b0], 'Always late for something.'),
  f('Brigand Mackerel', 'open', 0, [0.8, 3], 32, 0.35, 'day', 'slim', 0.48, 'bands', [0x2f6a6a, 0xf0f4e8, 0x163a40, 0x4a8a88], 'Hunts in gangs. Wears the stripes.'),
  f('Ribbon Oarfish', 'open', 2, [4, 14], 170, 0.55, 'night', 'eel', 1.6, 'glow', [0xc0d0dc, 0xf4f8ff, 0xff6a5a, 0xff8a70], 'One long fish, or several in a queue.'),
  f('Sunward Tuna', 'open', 2, [12, 48], 220, 0.8, 'day', 'round', 1.3, 'none', [0x24487a, 0xe8eef4, 0xffd24a, 0xffc83a], 'Pulls like a cart horse going downhill.'),
  f('Moonlit Sailfish', 'open', 3, [18, 62], 420, 0.9, 'night', 'long', 1.9, 'stripes', [0x2a3a8a, 0xdfe8ff, 0x8ab0ff, 0x5a6ae0], 'Jumps for the moon. Close, some nights.'),
  f('Gloamfish', 'deep', 1, [0.8, 3.4], 80, 0.4, 'night', 'round', 0.42, 'glow', [0x2a2a4a, 0x6a6a98, 0x7affe0, 0x4a4a7a], 'Brings its own candle.'),
  f('Vicar Eel', 'deep', 2, [3, 11], 160, 0.65, 'any', 'eel', 1.4, 'mask', [0x2c2c34, 0xf0e8d8, 0xf0e8d8, 0x40404c], 'Black coat, white collar, long sermons.'),
  f('Anvil Grouper', 'deep', 2, [15, 70], 240, 0.75, 'day', 'puff', 1.2, 'spots', [0x6a5a50, 0xc8b8a0, 0x3a3030, 0x8a7868], 'Not so much caught as persuaded.'),
  f('Glass Squid', 'deep', 2, [1, 5], 190, 0.5, 'night', 'squid', 0.6, 'glow', [0xd8a8c8, 0xffe8f4, 0x8affea, 0xf0c0dc], 'You can see what it had for supper.'),
  f('The Old Lamplighter', 'deep', 4, [60, 140], 1500, 1, 'night', 'puff', 1.9, 'glow', [0x3a3448, 0x8a7a90, 0xffd070, 0x5a4a68], 'Grandfather of every light below. Please say sorry.'),
  f('Squall Pike', 'storm', 2, [5, 20], 230, 0.8, 'any', 'long', 1.1, 'stripes', [0x4a5a68, 0xd0dce0, 0xa8f0ff, 0x6a8090], 'Only bites when the sky does.'),
  f('Thunderjack', 'storm', 3, [8, 30], 480, 0.95, 'any', 'round', 0.95, 'glow', [0x3a3a6a, 0xc8d8ff, 0xfff07a, 0x6a6ae0], 'Hold the rod by the wooden part.'),
  f('Petal Koi', 'bloom', 1, [1, 6], 95, 0.35, 'day', 'round', 0.55, 'spots', [0xfff4ec, 0xffffff, 0xff7a9a, 0xffc8d8], 'Drifts under the blossom isles, smelling faintly of tea.'),
  f('Saffron Sturgeon', 'bloom', 3, [10, 44], 390, 0.75, 'dusk', 'long', 1.5, 'bands', [0xe0902a, 0xfff0c8, 0xa8501c, 0xffc050], 'Older than most maps.'),
  f('Cinder Cod', 'ember', 1, [2, 9], 100, 0.5, 'any', 'round', 0.7, 'glow', [0x4a2c2c, 0xd87a4a, 0xff8a3a, 0x7a3a2c], 'Arrives half cooked.'),
  f('Kettle Dragonet', 'ember', 3, [3, 12], 450, 0.85, 'night', 'flat', 0.8, 'glow', [0xd8402c, 0xffd08a, 0xffb03a, 0xff6a3a], 'Whistles when it boils.'),
  f('Lantern Sea Bass', 'open', 4, [40, 95], 1200, 1, 'dusk', 'round', 1.7, 'glow', [0x2f5a7a, 0xfff0c0, 0xffd070, 0xe8a03a], 'The one in all the songs. It has heard them too.'),
].map((s, id) => ({ ...s, id }));
export const RARITY = ['Common', 'Handsome', 'Rare', 'Marvel', 'Legend'] as const;
export const HABITAT_NAME: Record<Habitat, string> = { shore: 'Shallows', reef: 'Coral reefs', open: 'Open sea', deep: 'Deep water', storm: 'Storms', bloom: 'Blossom isles', ember: 'Kettle Isle' };
