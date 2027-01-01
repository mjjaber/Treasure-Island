export type IslandType = 'haven' | 'jungle' | 'atoll' | 'spires' | 'mesa' | 'volcano' | 'fort' | 'bar' | 'bloom';
export interface IslandDef { name: string; x: number; z: number; r: number; type: IslandType; seed: number; dock?: number; /** on no chart, and no contract leads here */ hidden?: boolean; }
/** The Lantern Sea. Positions in metres; north is -z. */
export const ISLANDS: IslandDef[] = [
  { name: 'Wickhaven', x: -430, z: 420, r: 92, type: 'haven', seed: 11, dock: 0.25 },
  { name: 'Port Ember', x: 560, z: -140, r: 96, type: 'haven', seed: 23, dock: 2.6 },
  { name: 'Gullsrest', x: -250, z: -760, r: 88, type: 'haven', seed: 37, dock: 1.35 },
  { name: 'Mothwing Atoll', x: -90, z: 180, r: 96, type: 'atoll', seed: 41 },
  { name: 'Thornback', x: -720, z: -30, r: 124, type: 'jungle', seed: 52 },
  { name: 'The Three Widows', x: 150, z: -330, r: 92, type: 'spires', seed: 63 },
  { name: 'Old Molar', x: 290, z: 430, r: 112, type: 'mesa', seed: 74 },
  { name: 'Kettle Isle', x: 830, z: 400, r: 128, type: 'volcano', seed: 85 },
  { name: 'Candlewood', x: -330, z: -260, r: 110, type: 'bloom', seed: 96 },
  { name: 'Saffron Hollow', x: 230, z: -800, r: 112, type: 'bloom', seed: 107 },
  { name: 'Marrow Beach', x: -760, z: -560, r: 104, type: 'jungle', seed: 118 },
  { name: 'Hushwater', x: 560, z: 800, r: 90, type: 'atoll', seed: 129 },
  { name: 'Pearl Nape', x: -140, z: 790, r: 106, type: 'jungle', seed: 140 },
  { name: 'Grimlatch Fort', x: 620, z: -610, r: 84, type: 'fort', seed: 151 },
  { name: 'Cindertooth Fort', x: -850, z: 690, r: 84, type: 'fort', seed: 162 },
  { name: 'Shatterglass', x: 940, z: -380, r: 90, type: 'spires', seed: 173 },
  { name: "Nobody's Inch", x: 110, z: 20, r: 32, type: 'bar', seed: 184 },
  { name: 'The Crumb', x: -560, z: 190, r: 28, type: 'bar', seed: 195 },
  { name: 'Last Biscuit', x: 350, z: 160, r: 30, type: 'bar', seed: 206 },
  { name: 'Spare Button', x: -480, z: -510, r: 28, type: 'bar', seed: 217 },
  { name: 'The Ninth Lamp', x: 210, z: 985, r: 40, type: 'bar', seed: 228, hidden: true },
];
export const WORLD_R = 1200;
/** Waters where the big things live. */
export const INKWELL = { name: 'The Inkwell', x: 430, z: -400, r: 120 };
export const GALLOW = { name: 'Gallow Deep', x: -560, z: -260, r: 0 };
/** Where the great whale sings. */
export const HOLLOW = { name: 'The Hollow Sound', x: -540, z: 780, r: 150 };
/** Cold water in the north, where something very long is asleep. */
export const COIL = { name: 'The Cold Coil', x: 0, z: -1040, r: 120 };
export const MAWS = { name: 'The Maw', x: 60, z: 560, r: 120 };
/** Sunken ships and ruins: [x, z, kind, depth of the floor there] */
export const DIVES: { name: string; x: number; z: number; kind: 'wreck' | 'ruin'; yaw: number; floor: number }[] = [
  { name: 'Wreck of the Patient Anna', x: -255, z: 330, kind: 'wreck', yaw: 0.6, floor: -13 },
  { name: 'Wreck of the Sour Plum', x: 410, z: 20, kind: 'wreck', yaw: 2.1, floor: -14 },
  { name: 'The Drowned Belfry', x: -60, z: -560, kind: 'ruin', yaw: 0.3, floor: -15 },
  { name: 'Wreck of the Ninth Apology', x: -560, z: -330, kind: 'wreck', yaw: -0.9, floor: -15 },
  { name: 'The Sunken Choir', x: 690, z: 160, kind: 'ruin', yaw: 1.2, floor: -16 },
  { name: 'Wreck of the Magpie', x: 90, z: 620, kind: 'wreck', yaw: 2.8, floor: -14 },
];
