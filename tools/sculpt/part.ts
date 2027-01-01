import type { Sdf, V3 } from './kit';
import { slope } from './mesh';
import type { Grid } from './grid';

/**
 * What a place on the surface looks like. A part has four colour slots (see `slots` of the part): the first is the
 * ground, `b c d` are the shares (0..1) of the other three. `shade` 1 = the plain colour, lower = dirt and depth,
 * higher = faded and worn. `gloss` 0 = dull .. 1 = mirror, on top of what the material of the slot does.
 */
export interface Paint { /** instead of the measured hollows: 1 open .. 0 dark */ hollow?: number; b: number; c: number; d: number; shade: number; gloss: number; /** given: 0..1 how sharp an edge sticks out here (wear), and how deep a groove this is (dirt) */ edge: number; deep: number; }
/** One material body of a part. The nearest layer wins and paints; layers touch with a hard edge. */
export interface Layer { f: Sdf; paint?: (o: Paint, x: number, y: number, z: number, n: V3) => void; }
/** How a piece of the surface is flattened into the texture. `of` gives centimetres on the chart; `n` the direction it faces there. */
export interface Chart { uv: (x: number, y: number, z: number) => [number, number]; n: (x: number, y: number, z: number) => V3; /** only used here */ where?: (x: number, y: number, z: number) => boolean; /** once around, in cm, if the chart is a rolled-off tube */ wrap?: number; /** preference against the other charts */ bias?: number; /** texels relative to the rest of the part */ scale?: number; }
/** A mesh made by hand instead of from a sculpt (hair, see locks.ts). `T` is the way the strands run; UV are places (0..1) on a strip of the same page; `root`: whose movement of the face a corner follows. */
export interface Hand { P: number[]; N: number[]; T: number[]; UV: number[]; /** which of `strips` */ on: number[]; ao: number[]; bind: number[]; root: number[]; I: [number[], number[], number[]]; strips: string[]; }
export interface Part {
  name: string; layers: Layer[]; lo: V3; hi: V3; /** size of the sculpting cells, cm */ cell: number; /** triangles near, mid, far */ tris: [number, number, number]; /** an extra fine mesh for your own arms, seen from 40 cm */ close?: number;
  /** texels per cm */ texel: number; charts: Chart[]; /** colours: names of the palette in src/render/people/skin.ts */ slots: string[];
  /** where triangles matter more (1 = normal) */ focus?: Sdf; /** cut openings: false = no skin here */ keep?: (x: number, y: number, z: number) => boolean; /** loose pieces smaller than this share of the whole are thrown away (0.004 if not given; lower it for buttons) */ loose?: number;
  /** bones: [a, b, share of b] */ bind: (x: number, y: number, z: number) => [number, number, number];
  /** the same for your own arms, where every finger bends: bones of AB in src/render/arms.ts, right side */ own?: (x: number, y: number, z: number) => [number, number, number];
  /** sculpted once for +X, used for both sides with the same texture */ mirror?: boolean;
  /** with `mirror`: the right half of something in the middle of the body. The cut at x = 0 is closed exactly */ half?: boolean;
  /** how strongly hollows are darkened (1), everywhere alike or by place */ sky?: number | Sdf;
  /** a flat picture instead of a body: the sheet z = 0 from the origin to this width and height (cm), seen from +z */ sheet?: [number, number];
  /** made by hand: no sculpt, no place of its own on the page */ mesh?: () => Hand; /** heads: see `fit` in src/render/people/format.ts */ fit?: () => number[];
  /** smile, brows, strain, puffed cheeks: move a point, in cm. Two or four of them */ morphs?: ((x: number, y: number, z: number) => V3)[];
  /** which way strands run, for hair: light then lies across them as a band */ grain?: (x: number, y: number, z: number) => V3;
  /** other things that throw shade on this part */ near?: Sdf[];
  /** worn on top of other clothes: how far (cm) it is pushed outwards on the middle mesh (a third of it near, twice as much far away), because coarse triangles of two layers would cut through each other */ lift?: number;
  /** parts that hide this one when worn together: triangles that lie wholly where it is negative are dropped */ under?: Record<string, Sdf>; /** how far (cm) what is left of it sinks in under each of those, so that two coarse meshes do not cut through each other */ give?: Record<string, number>;
  /** hair: a triangle also goes when one corner is this deep (cm) inside, or long locks would stab through the hat */ stab?: number;
  /** legs: below this height each side is shaded as if the other were not there, because they move apart */ apart?: number;
  /** What the light mesh is made from, if not the sculpt itself: calmer (no strands, buttons, small folds), and for clothes a shell with an inside, while the sculpt is solid. The sculpt is baked onto it. */ hull?: Sdf; /** longest way from the low mesh to the sculpt, cm */ depth?: number; /** samples per texel along each side */ fine?: number; /** own texture coordinates 0..1 instead of a place on a page (texel: 0) */ uv?: (x: number, y: number, z: number) => [number, number]; /** special surface for the shader: 1 = eyeball; the Reefborn have more, see src/render/mer/surface.ts */ kind?: number;
  /** made of sheets instead of a distance field, see grid.ts */ grid?: Grid;
}
export const blank = (): Paint => ({ b: 0, c: 0, d: 0, shade: 1, gloss: 0, edge: 0, deep: 0 });
export const field = (p: { layers: Layer[] }): Sdf => { const L = p.layers.map((l) => l.f); return L.length === 1 ? L[0] : (x, y, z) => { let d = L[0](x, y, z); for (let i = 1; i < L.length; i++) { const e = L[i](x, y, z); if (e < d) d = e; } return d; }; };
/** Paint at a place on the surface. */
export function paintAt(p: { layers: Layer[] }, x: number, y: number, z: number, n: V3, o: Paint) { o.b = o.c = o.d = o.gloss = 0; o.shade = 1; o.hollow = undefined; let b = p.layers[0], d = 1e9; for (const l of p.layers) { const e = l.f(x, y, z); if (e < d) { d = e; b = l; } } b.paint?.(o, x, y, z, n); return o; }
/** Sharpness of an outward edge (0 flat .. 1) seen at size r, for worn corners. */
export const edgeAt = (f: Sdf, x: number, y: number, z: number, n: V3, r = 0.18) => Math.max(0, Math.min(1, ((f(x - n[0] * r, y - n[1] * r, z - n[2] * r) + r) / r) * 1.6 - 0.12));
/** Openness to the sky of hollows: looks along the normal at growing distances. */
export function hollow(f: Sdf, x: number, y: number, z: number, n: V3, R: number[] = [0.25, 0.6, 1.3, 2.6]) { let k = 1; for (const r of R) { const d = f(x + n[0] * r, y + n[1] * r, z + n[2] * r); k *= 1 - 0.42 * Math.max(0, 1 - d / r); } return k; }
export { slope };
