import * as THREE from 'three';
import { Island, islands, MAP_HALF, MAP_N } from '../world/world';

/**
 * The beat of the waves on a beach. The wet sand (materials.ts) and the foam (ocean.ts) both use it, so they move together.
 * One wave arrives about every seven seconds; neighbouring stretches of beach are a little early or late.
 */
export const TIDE_GLSL = /* glsl */ `
#define RUNUP .44
/** Whole part: which wave. Fraction: how far through its visit to the beach it is. */
float beat(vec2 p,float t){ return t*.145+.5*sin(p.x*.018+p.y*.009+1.)+.38*sin(p.y*.022-p.x*.013)+.11*sin(p.x*.055+p.y*.047); }
/** No two waves reach equally far. */
float reach(float n){ return .72+.28*sin(n*2.4+1.3*sin(n*.7)); }
/** x: height of the water's edge now, y: height up to which the sand is still wet. Both 0..1, times RUNUP metres. */
vec2 swash(float b){
  float n=floor(b),p=b-n,r=reach(n); float up=smoothstep(0.,1.,min(p/.34,1.)),dn=smoothstep(0.,1.,clamp((p-.3)/.7,0.,1.));
  float l=r*sin(up*1.5708)*(1.-dn); float held=reach(n-1.)*(.86-.3*(p+.66)),now=p<.34?l:r*(1.-.3*(p-.34));
  return vec2(l,max(held,now)); }
`;
/** Reads the shore map made below. Returns (depth in metres, distance to the waterline, direction out to sea). */
export const SHORE_GLSL = /* glsl */ `
uniform sampler2D uShore;
vec4 shoreAt(vec2 xz){ vec4 s=texture2D(uShore,xz*${(0.5 / MAP_HALF).toFixed(9)}+.5); float v=s.r*1.6-.95; return vec4(-2.5*v/(1.-abs(v)),s.g*64.-8.,s.ba*2.-1.); }
`;
/** Furthest distance from the shore that the map knows about. */
const FAR = 56, PX = (MAP_HALF * 2) / MAP_N;

/**
 * A map of the whole sea that is fine near the beaches, where the other one (heightMap, 12 cm steps) would show stairs:
 * R depth, squeezed so that the first metre has steps of 1-2 cm; G distance to the waterline, -8..56 m; BA the way out to sea.
 */
export function makeShoreTex() {
  const D = new Uint8Array(MAP_N * MAP_N * 4), best = new Float32Array(MAP_N * MAP_N).fill(FAR);
  D.set([enc(-25), 255, 128, 128]); new Uint32Array(D.buffer).fill(new Uint32Array(D.buffer, 0, 1)[0]);
  for (const i of islands) stamp(i, D, best);
  const t = new THREE.DataTexture(D, MAP_N, MAP_N, THREE.RGBAFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
const enc = (h: number) => Math.max(0, Math.min(255, Math.round(((h / (Math.abs(h) + 2.5) + 0.95) / 1.6) * 255)));

function stamp(isl: Island, D: Uint8Array, best: Float32Array) {
  const at = (w: number) => Math.round((w + MAP_HALF) / PX - 0.5), i0 = Math.max(1, at(isl.x - isl.half) + 1), i1 = Math.min(MAP_N - 2, at(isl.x + isl.half) - 1), j0 = Math.max(1, at(isl.z - isl.half) + 1), j1 = Math.min(MAP_N - 2, at(isl.z + isl.half) - 1), W = i1 - i0 + 1, H = j1 - j0 + 1;
  if (W < 3 || H < 3) return;
  const h = new Float32Array(W * H), sx = new Float32Array(W * H).fill(1e6), sy = new Float32Array(W * H).fill(1e6);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) h[j * W + i] = isl.height((i + i0 + 0.5) * PX - MAP_HALF, (j + j0 + 0.5) * PX - MAP_HALF);
  // where the waterline crosses between two neighbours, in cells
  const seed = (k: number, px: number, py: number, x: number, y: number) => { const a = x - px, b = y - py, c = sx[k] - px, d = sy[k] - py; if (a * a + b * b < c * c + d * d) { sx[k] = x; sy[k] = y; } };
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const k = j * W + i, a = h[k];
    if (i < W - 1 && a > 0 !== h[k + 1] > 0) { const f = i + a / (a - h[k + 1]); seed(k, i, j, f, j); seed(k + 1, i + 1, j, f, j); }
    if (j < H - 1 && a > 0 !== h[k + W] > 0) { const f = j + a / (a - h[k + W]); seed(k, i, j, i, f); seed(k + W, i, j + 1, i, f); }
  }
  // spread the nearest crossing outwards: once down the map and once up, each row both ways
  const from = (k: number, i: number, j: number, q: number) => { if (sx[q] < 1e5) seed(k, i, j, sx[q], sy[q]); };
  const row = (j: number, up: number) => {
    for (let i = 0, k = j * W; i < W; i++, k++) { from(k, i, j, k + up); if (i > 0) { from(k, i, j, k - 1); from(k, i, j, k + up - 1); } if (i < W - 1) from(k, i, j, k + up + 1); }
    for (let i = W - 2, k = j * W + i; i >= 0; i--, k--) from(k, i, j, k + 1);
  };
  for (let j = 1; j < H; j++) row(j, -W); for (let j = H - 2; j >= 0; j--) row(j, W);
  const d = new Float32Array(W * H); for (let k = 0; k < W * H; k++) d[k] = Math.max(-8, Math.min(FAR, Math.hypot(sx[k] - (k % W), sy[k] - ((k / W) | 0)) * PX)) * (h[k] > 0 ? -1 : 1);
  for (let j = 1; j < H - 1; j++) for (let i = 1; i < W - 1; i++) {
    const k = j * W + i, o = (j + j0) * MAP_N + i + i0, v = d[k]; if (v >= FAR && h[k] < -20) continue; if (Math.abs(v) > Math.abs(best[o]) && best[o] < FAR) continue;
    // a light blur takes the crease out of the map where two beaches are equally far
    const s = (d[k] * 4 + (d[k - 1] + d[k + 1] + d[k - W] + d[k + W]) * 2 + d[k - W - 1] + d[k - W + 1] + d[k + W - 1] + d[k + W + 1]) / 16, gx = d[k + 1] - d[k - 1], gy = d[k + W] - d[k - W], g = 1 / Math.max(Math.hypot(gx, gy), 0.5);
    best[o] = v; const q = o * 4, e = enc(h[k]); D[q] = D[q + 1] === 255 ? e : Math.max(D[q], e); D[q + 1] = Math.max(0, Math.min(255, Math.round(((s + 8) / 64) * 255))); D[q + 2] = Math.round(gx * g * 127 + 128); D[q + 3] = Math.round(gy * g * 127 + 128);
  }
}
