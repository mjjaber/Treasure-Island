import { CELL, Island, Prop } from '../world/world';
import { fbm, noise2 } from '../core/rng';
import { clamp, hyp, smooth } from '../core/math';

/**
 * What the ground of an island is made of, at every corner of its height grid. Worked out corner by corner when something
 * asks for it (terrain chunks, the far view, grass), so that starting the game stays quick.
 * `top` is the colour of the plants that grow there (alpha: glowing lava), `low` the sand or soil under them (alpha: fallen
 * petals), `rock` the stone (alpha: petals are pink rather than orange). `spl` = share of sand, grass, rock, path; what is
 * missing to 1 in sand + grass + path is leaf litter.
 */
export class Ground {
  top: Uint8Array; low: Uint8Array; rock: Uint8Array; spl: Uint8Array; private done: Uint8Array;
  /** light taken away by trees and rocks, leaf litter under trees, and worn paths: 0..1 */
  private occ: Float32Array; private litter: Float32Array; private trail: Float32Array;
  constructor(private s: Island) {
    const m = s.n * s.n; this.top = new Uint8Array(m * 4); this.low = new Uint8Array(m * 4); this.rock = new Uint8Array(m * 4); this.spl = new Uint8Array(m * 4); this.done = new Uint8Array(m); this.occ = new Float32Array(m).fill(1); this.litter = new Float32Array(m); this.trail = new Float32Array(m);
    for (const p of s.props) { const o = SHADE[p.t]; if (!o) continue; this.splat(p.x, p.z, o[0] * p.s, (k, f) => { this.occ[k] *= 1 - o[1] * f; this.litter[k] = Math.max(this.litter[k], o[2] * Math.min(1, f * 1.7)); }); }
    for (const p of s.path) this.splat(p.x, p.z, s.type === 'haven' ? 5 : 3.4, (k, f) => (this.trail[k] = Math.max(this.trail[k], f)));
  }
  private splat(x: number, z: number, R: number, f: (k: number, falloff: number) => void) {
    const { n, half } = this.s, u = (x - this.s.x + half) / CELL, v = (z - this.s.z + half) / CELL, q = R / CELL;
    for (let j = Math.max(0, Math.ceil(v - q)); j <= Math.min(n - 1, v + q); j++) for (let i = Math.max(0, Math.ceil(u - q)); i <= Math.min(n - 1, u + q); i++) { const d = hyp(i - u, j - v) / q; if (d < 1) f(j * n + i, 1 - d); }
  }
  /** Fill in one corner if nobody has yet. Returns its index. */
  at(i: number, j: number) {
    const { s } = this, n = s.n, k = j * n + i; if (this.done[k]) return k; this.done[k] = 1;
    const { half, h, pal } = s, sd = s.def.seed, x = s.x - half + i * CELL, z = s.z - half + j * CELL, y = h[k], l = h[k - (i > 0 ? 1 : 0)], r = h[k + (i < n - 1 ? 1 : 0)], u = h[k - (j > 0 ? n : 0)], d = h[k + (j < n - 1 ? n : 0)];
    const sl = hyp(r - l, d - u) / (2 * CELL), N = fbm(x * 0.05, z * 0.05, 3, sd), N2 = noise2(x * 0.3, z * 0.3, sd + 3), N3 = noise2(x * 0.021, z * 0.021, sd + 9), dc = hyp(x - s.x, z - s.z), volc = s.type === 'volcano';
    // how dark it is here: hollows and the feet of trees and rocks
    const curv = clamp((l + r + u + d) / 4 - y, -1.5, 1.5), ao = clamp(1 - curv * 0.17, 0.64, 1.12) * this.occ[k] * (0.95 + N2 * 0.1);
    let dirt = smooth(0.1, 0.62, this.trail[k] + (N2 - 0.5) * 0.35) * smooth(0.9, 1.7, y) * smooth(0.95, 0.6, sl);
    if (s.type === 'haven') dirt = Math.max(dirt, smooth(2.5, -1, hyp(x - s.plaza.x, z - s.plaza.z) - 11 + (N2 - 0.5) * 2) * smooth(0.5, 1.4, y)); if (s.type === 'fort') dirt = Math.max(dirt, smooth(30, 24, dc) * 0.85);
    const g0 = s.isle?.grassy, g = smooth(g0 ?? (s.type === 'bar' ? 2.5 : 1.9), g0 === undefined ? 3.3 : g0 + 0.8, y + (N - 0.5) * 2.4) * smooth(1.02, 0.66, sl) * (volc ? smooth(34, 20, y) : 1), lit = g * sat01(this.litter[k] * (0.55 + N2 * 0.9)) * (1 - dirt);
    const rk = Math.max(smooth(0.6, 0.92, sl + (N2 - 0.5) * 0.22) * smooth(-1, 2, y + 1), volc ? smooth(20, 32, y + (N - 0.5) * 8) : 0, y < -2 ? smooth(0.45, 0.8, sl) : 0);
    const q = k * 4, put = (o: Uint8Array, c: number[], a: number, dim = ao) => { o[q] = clamp(c[0] * dim * 255, 0, 255); o[q + 1] = clamp(c[1] * dim * 255, 0, 255); o[q + 2] = clamp(c[2] * dim * 255, 0, 255); o[q + 3] = clamp(a * 255, 0, 255); };
    let c = blend(hex(pal.grass), hex(pal.grass2), smooth(0.34, 0.66, N)); c = blend(c, [c[0] * 1.08, c[1] * 1.01, c[2] * 0.86], smooth(0.55, 0.8, N3) * 0.8); if (volc) c = blend(c, hex(0x4a4448), smooth(18, 34, y));
    put(this.top, c, volc ? smooth(0.168, 0.12, dc / s.r) * smooth(33, 31, y) : 0);
    c = blend(hex(pal.sand), hex(pal.sandWet), smooth(1.0, -0.4, y)); if (y < -2) c = blend(c, hex(0x93a58c), smooth(-2, -12, y) * 0.7); put(this.low, matt(c, smooth(-0.3, 1.1, y)), s.type === 'bloom' ? sat01(this.litter[k] * 1.3) : 0);
    c = blend(hex(pal.rock), hex(pal.rock2), N2 * 0.55 + smooth(0.4, 0.7, N3) * 0.2); if (volc) c = blend(c, hex(0x2a2430), smooth(22, 42, y)); put(this.rock, c, sd % 2 ? 0 : 1);
    this.spl[q] = (1 - g) * (1 - dirt) * 255; this.spl[q + 1] = Math.max(0, g * (1 - dirt) - lit) * 255; this.spl[q + 2] = rk * 255; this.spl[q + 3] = dirt * 255; if (lit < 0.02) this.spl[q] = Math.max(this.spl[q], 255 - this.spl[q + 1] - this.spl[q + 3]); return k;
  }
  /** Ground colour (sRGB 0..1) and how much grass grows at a point; the cheap way, from the closest corner square. */
  sample(x: number, z: number, out: { r: number; g: number; b: number; grass: number; litter: number; sand: number; rock: number }) {
    const { s } = this, n = s.n, u = clamp((x - s.x + s.half) / CELL, 0, n - 1.001), v = clamp((z - s.z + s.half) / CELL, 0, n - 1.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j; out.r = out.g = out.b = out.grass = out.litter = out.sand = out.rock = 0;
    for (let q = 0; q < 4; q++) { const k = this.at(i + (q & 1), j + (q >> 1)) * 4, w = (q & 1 ? a : 1 - a) * (q >> 1 ? b : 1 - b) / 255, t = this.top, p = this.spl; out.r += t[k] * w; out.g += t[k + 1] * w; out.b += t[k + 2] * w; const dry = 1 - p[k + 2] / 255; out.rock += p[k + 2] * w; out.grass += p[k + 1] * w * dry; out.sand += p[k] * w * dry; out.litter += Math.max(0, 255 - p[k] - p[k + 1] - p[k + 3]) * w * dry; }
  }
}
/** Shade and leaf litter around things: radius in metres, darkness, litter. */
const SHADE: Partial<Record<Prop['t'], [number, number, number]>> = { tree: [5.6, 0.34, 0.95], treeB: [8.5, 0.4, 1], bloom: [5, 0.28, 1], pine: [3.6, 0.28, 0.7], cypress: [2.6, 0.4, 0.5], palm: [3.4, 0.24, 0.16], palmB: [3.4, 0.24, 0.16], banana: [2.4, 0.3, 0.45], bush: [1.9, 0.4, 0.3], bushF: [1.9, 0.4, 0.25], monst: [1.6, 0.3, 0.4], rockL: [5.4, 0.42, 0], rockM: [2.9, 0.4, 0], log: [2.2, 0.3, 0.6] };
const sat01 = (v: number) => Math.max(0, Math.min(1, v)), hex = (h: number) => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255], blend = (a: number[], b: number[], t: number) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
/** Dry sand gives back a little more than a third of the light. Any paler, and a beach at noon is one white blot without grain or footprints. */
const MATT = 0.36, matt = (c: number[], k: number) => { const l = 0.21 * c[0] ** 2.2 + 0.72 * c[1] ** 2.2 + 0.07 * c[2] ** 2.2, f = l > MATT ? 1 + ((MATT / l) ** 0.4545 - 1) * k : 1; return [c[0] * f, c[1] * f, c[2] * f]; };
const all = new Map<Island, Ground>();
export const groundOf = (i: Island) => { let g = all.get(i); if (!g) all.set(i, (g = new Ground(i))); return g; };
