/** The galley: a round iron stove on tiles, with a pan, a kettle and a pipe. Its door faces the middle of the ship. */
import { GB } from './geo';
const IRON = 0x34343e, EDGE = 0x4c4c58, BRASS = 0xd8a548, GLOW = 0xff8a30;

export function stove(g: GB, x: number, y: number, z: number) {
  g.push(x, y, z, x > 0 ? Math.PI / 2 : -Math.PI / 2); // the door looks along -z of its own space
  // tiles under it, so nobody has to explain anything to the insurance
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) g.color((i + j) % 2 ? 0xb8563c : 0xcf6c4a).box((i - 1) * 0.3, 0.012, (j - 1) * 0.3, 0.285, 0.03, 0.285);
  g.color(EDGE); for (const a of [0.7, 2.4, 3.9, 5.5]) g.cyl([Math.cos(a) * 0.24, 0.02, Math.sin(a) * 0.24], [Math.cos(a) * 0.2, 0.17, Math.sin(a) * 0.2], 0.022, 0.034, 6);
  g.color(IRON).lathe([[0, 0.14], [0.22, 0.15], [0.285, 0.21], [0.3, 0.36], [0.285, 0.54], [0.25, 0.6]], 16);
  g.color(EDGE).lathe([[0.25, 0.6], [0.325, 0.605], [0.33, 0.635], [0.31, 0.65], [0, 0.652]], 18).lathe([[0.3, 0.2], [0.312, 0.215], [0.3, 0.235]], 16);
  // door with a grate, and the fire behind it
  g.color(EDGE).box(0, 0.37, -0.285, 0.27, 0.25, 0.05); g.color(GLOW, 0.9).box(0, 0.37, -0.307, 0.2, 0.17, 0.02); g.color(IRON); for (const q of [-0.068, -0.023, 0.023, 0.068]) g.box(q, 0.37, -0.318, 0.016, 0.18, 0.016); g.color(BRASS).ball(0.115, 0.37, -0.325, 0.017, 0.017, 0.017, 1);
  g.color(GLOW, 0.5).box(0, 0.195, -0.262, 0.16, 0.022, 0.02);
  // pipe with a collar and a bend
  g.color(IRON).cyl([0.05, 0.64, 0.17], [0.05, 1.42, 0.17], 0.052, 0.052, 10).cyl([0.05, 1.42, 0.17], [0.05, 1.62, 0.36], 0.054, 0.052, 10); g.color(BRASS).cyl([0.05, 1.0, 0.17], [0.05, 1.03, 0.17], 0.06, 0.06, 10);
  // pan, with supper in it
  g.color(0x24242c).lathe([[0, 0.662], [0.105, 0.662], [0.135, 0.7], [0.128, 0.702], [0.1, 0.672], [0, 0.672]], 14).cyl([-0.19, 0.69, -0.13], [-0.36, 0.715, -0.2], 0.012, 0.016, 6); g.push(-0.09, 0.683, -0.09, 0.9); g.color(0xe89a48).ball(0, 0, 0, 0.075, 0.014, 0.03, 1); g.color(0xc8702c).tri([0.06, 0.004, 0], [0.105, 0.004, 0.03], [0.105, 0.004, -0.03]); g.pop();
  // kettle
  g.push(0.14, 0.652, -0.06); g.color(0xc8763c).lathe([[0, 0], [0.075, 0.004], [0.088, 0.04], [0.07, 0.085], [0.03, 0.105], [0, 0.108]], 12).cyl([-0.06, 0.045, -0.03], [-0.125, 0.1, -0.06], 0.018, 0.01, 6); g.color(0x3a2a22).ball(0, 0.12, 0, 0.015, 0.015, 0.015, 1); const H: [number, number, number][] = []; for (let i = 0; i <= 6; i++) { const a = (i / 6) * Math.PI; H.push([Math.cos(a) * 0.066, 0.085 + Math.sin(a) * 0.08, 0]); } g.tube(H, H.map(() => 0.008), 5); g.pop();
  g.pop();
}
