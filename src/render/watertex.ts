import * as THREE from 'three';
import { Rng } from '../core/rng';
import { TAU } from '../core/math';

/** Texture size. Everything in it tiles. */
const N = 256;

/**
 * The one texture the sea is made of:
 *   R, G  slope of a patch of small wind waves (0.5 = flat)
 *   B     foam lace: a height field of bubbles. Cut it high and only thin strands are left, cut it low and it closes to a sheet,
 *         which is how foam forms and dissolves
 *   A     height of the same wind waves, for glints and for shading foam
 */
export function waterPixels() {
  const px = new Uint8Array(N * N * 4), [sx, sz, h] = ripples(), lace = foamLace();
  const byte = (v: number) => Math.max(0, Math.min(255, Math.round(v * 255)));
  for (let k = 0; k < N * N; k++) { px[k * 4] = byte(0.5 + sx[k] * 0.5); px[k * 4 + 1] = byte(0.5 + sz[k] * 0.5); px[k * 4 + 2] = byte(lace[k]); px[k * 4 + 3] = byte(h[k]); }
  return px;
}
export function makeWaterTex() {
  const t = new THREE.DataTexture(waterPixels(), N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

/** Sum of sharp-crested waves that all fit a whole number of times into the tile. */
function ripples() {
  const r = new Rng(41), LUT = 2048, cs = new Float32Array(LUT), ds = new Float32Array(LUT);
  for (let i = 0; i < LUT; i++) { const a = (i / LUT) * TAU, e = Math.exp(1.3 * (Math.sin(a) - 1)); cs[i] = e; ds[i] = 1.3 * e * Math.cos(a); }
  const sx = new Float32Array(N * N), sz = new Float32Array(N * N), h = new Float32Array(N * N), seen = new Set<string>();
  // slow bends, so that crests curve and end instead of running straight across the tile
  const bx = new Float32Array(N * N), bz = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = (x / N) * TAU, v = (y / N) * TAU, o = y * N + x; bx[o] = x + 3.6 * Math.sin(v * 2 + 1.4 * Math.sin(u)) + 1.5 * Math.sin(u * 3 - v * 2); bz[o] = y + 3.6 * Math.sin(u * 2 + 1.1 * Math.sin(v + 2)) + 1.5 * Math.sin(v * 3 + u * 2 + 1); }
  for (let w = 0; w < 28; w++) {
    // most energy in a broad fan around +x, a little everywhere else, so crossing layers never line up into stripes
    const k = 2 + Math.pow(w / 27, 1.35) * 15, a = (r.next() - 0.5) * (w % 3 === 2 ? 6.28 : 3.6), kx = Math.round(Math.cos(a) * k), kz = Math.round(Math.sin(a) * k);
    if ((!kx && !kz) || seen.has(kx + ',' + kz)) continue; seen.add(kx + ',' + kz);
    const q = Math.hypot(kx, kz), amp = Math.pow(q, -1.35), ah = Math.pow(q, -0.7), ph = r.next() * LUT + LUT * 64, f = LUT / N;
    for (let o = 0; o < N * N; o++) { const i = ((kx * bx[o] + kz * bz[o]) * f + ph) & (LUT - 1); h[o] += ah * cs[i]; const d = amp * ds[i]; sx[o] += d * kx; sz[o] += d * kz; }
  }
  // scale the steepest slopes to +-1 and the height to 0..1
  let v = 0, lo = 1e9, hi = -1e9; for (let i = 0; i < N * N; i++) { v += sx[i] * sx[i] + sz[i] * sz[i]; lo = Math.min(lo, h[i]); hi = Math.max(hi, h[i]); } v = Math.sqrt(v / (2 * N * N));
  for (let i = 0; i < N * N; i++) { sx[i] = Math.max(-1, Math.min(1, sx[i] / (v * 3.1))); sz[i] = Math.max(-1, Math.min(1, sz[i] / (v * 3.1))); h[i] = (h[i] - lo) / (hi - lo); }
  return [sx, sz, h];
}

/** Bubbles of many sizes, bent by a slow noise so that no edge is straight. 0 in the middle of a hole, 1 where strands meet. */
function foamLace() {
  const r = new Rng(97), out = new Float32Array(N * N);
  const layer = (C: number) => { const p = new Float32Array(C * C * 3); for (let i = 0; i < C * C; i++) { p[i * 3] = r.next() * 0.84 + 0.08; p[i * 3 + 1] = r.next() * 0.84 + 0.08; p[i * 3 + 2] = 0.62 + r.next() * 0.75; } return p; };
  /** Distance to the nearest two bubble centres, each measured in its own radius; their smooth ratio is the strand between them. */
  const bubbles = (p: Float32Array, C: number, u: number, v: number) => {
    u = ((u % 1) + 1) % 1 * C; v = ((v % 1) + 1) % 1 * C; const ci = Math.floor(u), cj = Math.floor(v); let a = 9, b = 9;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const k = (((cj + j + C) % C) * C + ((ci + i + C) % C)) * 3, dx = ci + i + p[k] - u, dy = cj + j + p[k + 1] - v, d = Math.sqrt(dx * dx + dy * dy) / p[k + 2]; if (d < a) { b = a; a = d; } else if (d < b) b = d; }
    return [a, b];
  };
  const A = layer(7), B = layer(17), w1 = TAU, w2 = TAU * 2, w3 = TAU * 5;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N;
    const du = 0.026 * Math.sin(v * w2 + 1.3 * Math.sin(u * w1)) + 0.008 * Math.sin(v * w3 + u * w2 + 2), dv = 0.026 * Math.sin(u * w2 + 1.7 * Math.sin(v * w1 + 1)) + 0.008 * Math.sin(u * w3 - v * w2);
    const [a, b] = bubbles(A, 7, u + du, v + dv), [c, d] = bubbles(B, 17, u - dv * 0.7, v + du * 0.7);
    const big = Math.pow(Math.max(0, 1 - (b - a) * 1.25), 1.5) * (0.45 + 0.55 * Math.min(1, a * 1.15)), small = Math.pow(Math.max(0, 1 - (d - c) * 1.1), 1.4) * (0.4 + 0.6 * Math.min(1, c * 1.1));
    out[y * N + x] = Math.min(1, big * 0.74 + small * (0.18 + 0.3 * big));
  }
  return out;
}
