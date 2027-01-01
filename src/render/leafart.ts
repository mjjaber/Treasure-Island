import * as THREE from 'three';
import { TAU } from '../core/math';
import { Rng } from '../core/rng';

/**
 * Two small pictures painted at boot with the 2D canvas:
 *  - the leaf atlas: tufts of leaves, blossom, needles, fronds and flowers, cut out with their alpha;
 *  - the turf: a tiling picture with short grass, fallen leaves and moss for the ground shader.
 *
 * Leaf atlas channels: R brightness (0.5 = as the plant's own colour), G how much of the flower colour,
 * B hue (0.5 neutral, above = warmer and yellower), A coverage.
 */
type Rect = readonly [number, number, number, number];
/** Places in the atlas, in eighths of its width: x, y, width, height. */
export const TILE = {
  leafA: [0, 0, 2, 2], leafB: [2, 0, 2, 2], bloomA: [4, 0, 2, 2], bloomB: [6, 0, 2, 2],
  needle: [0, 2, 2, 2], plume: [2, 2, 2, 2], bush: [4, 2, 2, 2], monstera: [6, 2, 2, 2],
  /** Half fronds: the stalk runs along the top edge, from the base on the left to the tip on the right. */
  palm: [0, 4, 4, 1], fern: [4, 4, 4, 1], palmDry: [0, 5, 4, 1], banana: [4, 5, 4, 1],
  vine: [0, 6, 4, 1], ear: [4, 6, 2, 2], hibiscus: [6, 6, 1, 1], daisy: [7, 6, 1, 1], star: [6, 7, 1, 1], petal: [7, 7, 1, 1],
  /** Fully covered with leaves: for the inside of canopies. */
  dense: [2, 7, 1, 1], clover: [0, 7, 2, 1],
} as const satisfies Record<string, Rect>;
export type Tile = keyof typeof TILE;
/** Atlas coordinates of a tile, pulled in a little so that neighbours never show. */
export const tileUV = (t: Tile) => { const [x, y, w, h] = TILE[t], e = 0.006; return { u0: (x + e * w) / 8, v0: (y + e * h) / 8, u1: (x + w - e * w) / 8, v1: (y + h - e * h) / 8 }; };

const ink = (b: number, flower = 0, hue = 0.5) => `rgb(${Math.round(Math.max(0, Math.min(1, b)) * 255)},${Math.round(flower * 255)},${Math.round(Math.max(0, Math.min(1, hue)) * 255)})`;
type C2 = CanvasRenderingContext2D;

/** One leaf from its stalk at (x, y) pointing along `a`: a dark half, a light half and a pale rib. */
function leaf(c: C2, x: number, y: number, a: number, len: number, wid: number, b: number, hue = 0.5, belly = 0.45) {
  c.save(); c.translate(x, y); c.rotate(a);
  const half = (s: number, w: number) => { c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(len * 0.06, s * w * 0.95, len * belly * 0.8, s * w * 1.22, len * (belly + 0.16), s * w * 0.98); c.bezierCurveTo(len * (belly + 0.32), s * w * 0.78, len * 0.9, s * w * 0.2, len, 0); c.closePath(); };
  const up = Math.cos(a) > 0 ? -1 : 1, side = (s: number, k: number, hu: number) => { const g = c.createLinearGradient(0, 0, len, 0); g.addColorStop(0, ink(b * k * 0.74, 0, hue + hu - 0.05)); g.addColorStop(0.55, ink(b * k, 0, hue + hu)); g.addColorStop(1, ink(b * k * 1.14, 0, hue + hu + 0.08)); c.fillStyle = g; half(s, wid); c.fill(); };
  side(-up, 0.9, -0.03); side(up, 1.05, 0.03);
  c.strokeStyle = ink(b * 1.22, 0, hue + 0.1); c.lineWidth = Math.max(0.7, len * 0.022); c.beginPath(); c.moveTo(len * 0.04, 0); c.lineTo(len * 0.86, 0); c.stroke();
  c.restore();
}
/** A flower seen from the front, `n` petals. */
function flower(c: C2, x: number, y: number, r: number, n: number, rot: number, b: number, fat = 0.62, eye = 0.24) {
  for (let i = 0; i < n; i++) {
    const a = rot + (i / n) * TAU; c.save(); c.translate(x, y); c.rotate(a);
    c.fillStyle = ink(b * (0.9 + 0.16 * Math.cos(a + 2)), 1); c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(r * 0.25, -r * fat, r * 0.95, -r * fat * 0.95, r, -r * 0.06); c.quadraticCurveTo(r * 0.93, 0, r, r * 0.06); c.bezierCurveTo(r * 0.95, r * fat * 0.95, r * 0.25, r * fat, 0, 0); c.fill();
    c.strokeStyle = ink(b * 0.74, 1); c.lineWidth = Math.max(0.6, r * 0.05); c.beginPath(); c.moveTo(r * 0.15, 0); c.lineTo(r * 0.62, 0); c.stroke(); c.restore();
  }
  if (eye > 0) { c.fillStyle = ink(0.56, 1, 1); c.beginPath(); c.arc(x, y, r * eye, 0, TAU); c.fill(); }
}
/** A loose cloud of small leaves: dark ones behind, sunny ones in front, turned outwards only roughly so that no star shows. */
function tuft(c: C2, S: number, r: Rng, o: { n: number; len: number; wid: number; hue: number; belly?: number; out?: number; fill?: number }) {
  const h = S / 2;
  for (let i = 0; i < o.n; i++) {
    const q = i / o.n, a = i * 2.39996 + r.range(-0.3, 0.3), d = h * (o.fill ?? 0.76) * Math.pow(r.next(), 0.55) * (1 - q * 0.2), L = S * o.len * r.range(0.78, 1.2), dir = a + r.range(-1, 1) * (o.out ?? 1.15), x = h + Math.cos(a) * d - Math.cos(dir) * L * 0.5, y = h + Math.sin(a) * d - Math.sin(dir) * L * 0.5, X = x + Math.cos(dir) * L, Y = y + Math.sin(dir) * L;
    if (Math.hypot(X - h, Y - h) > h * 0.97 || Math.hypot(x - h, y - h) > h * 0.95) continue; // never touch the edge of the tile
    c.save(); c.globalAlpha = 0.5; c.globalCompositeOperation = 'source-atop'; leaf(c, x + L * 0.03, y + L * 0.1, dir, L * 1.04, L * o.wid * 1.1, 0.16, o.hue - 0.1, o.belly); c.restore(); // soft shadow on the leaves below
    leaf(c, x, y, dir, L, L * o.wid, 0.3 + 0.2 * q + r.range(-0.05, 0.06) - Math.sin(a) * 0.05, o.hue + r.range(-0.1, 0.1) + q * 0.06, o.belly);
  }
}
/** Leaflets on one side of a stalk that runs along the top edge. */
function halfFrond(c: C2, W: number, H: number, r: Rng, o: { n: number; wid: number; prof: (t: number) => number; a0: number; a1: number; b: number; hue: number; gap?: number }) {
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < o.n; i++) {
    if (o.gap && r.chance(o.gap)) continue; const t = (i + 0.3 + pass * 0.4) / o.n, x = t * W * 0.965, a = o.a0 + (o.a1 - o.a0) * t + r.range(-0.07, 0.07), L = Math.min(H * 0.97 * o.prof(t) * r.range(0.88, 1.03) / Math.max(0.25, Math.sin(a)), (W - 3 - x) / Math.max(0.05, Math.cos(a)));
    if (L > 3) leaf(c, x, H * 0.02, a, L, W * o.wid * (0.65 + 0.35 * o.prof(t)), o.b + pass * 0.1 + r.range(-0.04, 0.05) + t * 0.05, o.hue + r.range(-0.06, 0.08) + t * 0.08, 0.3);
  }
  c.fillStyle = ink(o.b * 1.35, 0, o.hue + 0.14); c.beginPath(); c.moveTo(0, 0); c.lineTo(W * 0.985, 0); c.lineTo(0, H * 0.055); c.fill();
}
const PAINT: Record<Tile, (c: C2, W: number, H: number, r: Rng) => void> = {
  leafA: (c, S, _h, r) => tuft(c, S, r, { n: 104, len: 0.17, wid: 0.34, hue: 0.5, fill: 0.84 }),
  leafB: (c, S, _h, r) => tuft(c, S, r, { n: 120, len: 0.16, wid: 0.28, hue: 0.47, belly: 0.4, fill: 0.86 }),
  bush: (c, S, _h, r) => tuft(c, S, r, { n: 96, len: 0.18, wid: 0.42, hue: 0.5, belly: 0.46, out: 0.95, fill: 0.84 }),
  dense: (c, S, _h, r) => { c.fillStyle = ink(0.3); c.fillRect(0, 0, S, S); for (let i = 0; i < 70; i++) leaf(c, r.range(-0.1, 1) * S, r.range(-0.1, 1) * S, r.range(0, TAU), S * 0.3, S * 0.09, 0.3 + (i / 70) * 0.16, 0.5); },
  bloomA: (c, S, _h, r) => blossom(c, S, r, 92, 0.04, 0.056, 18), bloomB: (c, S, _h, r) => blossom(c, S, r, 130, 0.03, 0.045, 10),
  needle: (c, S, _h, r) => {
    const h = S / 2; c.lineCap = 'round';
    for (let k = 0; k < 15; k++) { const q = k / 15, a0 = r.range(0, TAU), d0 = h * (0.5 - q * 0.42), cx = h + Math.cos(a0) * d0, cy = h + Math.sin(a0) * d0; for (let i = 0; i < 30; i++) { const a = (i / 30) * TAU + r.range(-0.1, 0.1), L = h * r.range(0.3, 0.44); c.strokeStyle = ink(0.3 + q * 0.2 + r.range(-0.04, 0.07) - Math.sin(a) * 0.05, 0, 0.44 + r.range(0, 0.14)); c.lineWidth = S * 0.011; c.beginPath(); c.moveTo(cx, cy); c.quadraticCurveTo(cx + Math.cos(a) * L * 0.6, cy + Math.sin(a) * L * 0.6, cx + Math.cos(a) * L, cy + Math.sin(a) * L + L * 0.08); c.stroke(); } }
  },
  plume: (c, S, _h, r) => { // cypress: short scaly sprays that all sweep upwards
    for (let i = 0; i < 96; i++) { const q = i / 96, a = -Math.PI / 2 + r.range(-0.75, 0.75), x = S * (0.5 + r.range(-0.3, 0.3)), y = S * (0.5 + r.range(-0.22, 0.44)), L = S * r.range(0.14, 0.24); const X = Math.cos(a) * L + x, Y = Math.sin(a) * L + y; if (X < 4 || X > S - 4 || Y < 4 || y > S - 4) continue; leaf(c, x, y, a, L, S * 0.026, 0.3 + q * 0.18 + r.range(-0.04, 0.05), 0.45 + r.range(-0.04, 0.1), 0.4); }
  },
  palm: (c, W, H, r) => halfFrond(c, W, H, r, { n: 40, wid: 0.0105, a0: 1.25, a1: 0.5, b: 0.4, hue: 0.5, prof: (t) => Math.min(1, 0.45 + t * 2.2) * (1 - 0.8 * Math.pow(t, 3.2)) }),
  palmDry: (c, W, H, r) => halfFrond(c, W, H, r, { n: 32, wid: 0.008, a0: 1.3, a1: 0.45, b: 0.4, hue: 0.62, gap: 0.22, prof: (t) => Math.min(1, 0.4 + t * 2) * (1 - 0.8 * t * t * t) * 0.9 }),
  fern: (c, W, H, r) => halfFrond(c, W, H, r, { n: 27, wid: 0.0165, a0: 1.35, a1: 0.8, b: 0.4, hue: 0.53, prof: (t) => (0.72 + 0.28 * Math.sin(Math.min(1, t * 4) * 1.57)) * Math.pow(1 - t, 0.72) }),
  banana: (c, W, H, r) => {
    const edge = (t: number) => H * 0.95 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.06 + t * 0.94)), 0.55);
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, ink(0.56, 0, 0.62)); g.addColorStop(0.35, ink(0.46, 0, 0.52)); g.addColorStop(1, ink(0.42, 0, 0.48)); c.fillStyle = g;
    c.beginPath(); c.moveTo(0, 0); for (let i = 0; i <= 40; i++) c.lineTo((i / 40) * W * 0.99, edge(i / 40)); c.lineTo(W * 0.99, 0); c.fill();
    c.globalCompositeOperation = 'source-atop'; c.lineWidth = 1.1; for (let i = 2; i < 90; i++) { const t = i / 92; c.strokeStyle = ink(i % 3 ? 0.39 : 0.54, 0, 0.53); c.beginPath(); c.moveTo(t * W, 0); c.quadraticCurveTo(t * W + H * 0.1, H * 0.5, t * W + H * 0.3, H); c.stroke(); }
    c.globalCompositeOperation = 'destination-out'; c.fillStyle = '#000'; for (const t of [0.24, 0.37, 0.49, 0.57, 0.68, 0.77, 0.86]) { const w = W * r.range(0.006, 0.018), y = H * r.range(0.25, 0.6), x = t * W; c.beginPath(); c.moveTo(x + y * 0.22, y); c.lineTo(x + H * 0.3 - w, H * 1.05); c.lineTo(x + H * 0.3 + w, H * 1.05); c.fill(); } c.globalCompositeOperation = 'source-atop';
    c.fillStyle = ink(0.66, 0, 0.68); c.beginPath(); c.moveTo(0, 0); c.lineTo(W, 0); c.lineTo(0, H * 0.07); c.fill(); c.globalCompositeOperation = 'source-over';
  },
  monstera: (c, S, _h, r) => heart(c, S, r, true), ear: (c, S, _h, r) => heart(c, S, r, false),
  vine: (c, W, H, r) => {
    const y = (t: number) => H * (0.5 + 0.09 * Math.sin(t * 9)); c.strokeStyle = ink(0.34, 0, 0.56); c.lineWidth = H * 0.035; c.beginPath(); for (let i = 0; i <= 40; i++) c.lineTo((i / 40) * W * 0.93, y(i / 40)); c.stroke();
    for (let i = 0; i < 64; i++) { const t = (i + 0.5) / 66, s = i % 2 ? 1 : -1; leaf(c, t * W * 0.92, y(t), s * r.range(0.5, 1.25), H * r.range(0.28, 0.42) * (1 - t * 0.35), H * 0.085, 0.38 + (i % 3) * 0.06, 0.5 + r.range(-0.06, 0.08), 0.4); }
  },
  hibiscus: (c, S, _h, r) => { flower(c, S / 2, S / 2, S * 0.46, 5, 0.3, 0.5, 0.64, 0); c.fillStyle = ink(0.3, 1, 0.45); c.beginPath(); c.arc(S / 2, S / 2, S * 0.09, 0, TAU); c.fill(); c.strokeStyle = ink(0.62, 1, 1); c.lineWidth = S * 0.05; c.lineCap = 'round'; c.beginPath(); c.moveTo(S / 2, S / 2); c.lineTo(S * 0.66, S * 0.36); c.stroke(); void r; },
  daisy: (c, S) => { flower(c, S / 2, S / 2, S * 0.46, 11, 0, 0.5, 0.2, 0.25); },
  star: (c, S) => { flower(c, S / 2, S / 2, S * 0.46, 5, 0.9, 0.5, 0.42, 0.16); },
  petal: (c, S) => { c.fillStyle = ink(0.5, 1); c.beginPath(); c.moveTo(S * 0.1, S / 2); c.bezierCurveTo(S * 0.3, 0, S * 0.9, S * 0.1, S * 0.92, S / 2); c.bezierCurveTo(S * 0.9, S * 0.9, S * 0.3, S, S * 0.1, S / 2); c.fill(); c.strokeStyle = ink(0.42, 1); c.lineWidth = S * 0.03; c.beginPath(); c.moveTo(S * 0.14, S / 2); c.lineTo(S * 0.7, S / 2); c.stroke(); },
  clover: (c, W, H, r) => { for (let i = 0; i < 22; i++) { const x = W * r.range(0.08, 0.92), y = H * r.range(0.16, 0.84), R = H * r.range(0.09, 0.145), a0 = r.range(0, TAU), b = 0.36 + (i / 22) * 0.18; for (let k = 0; k < 3; k++) { const a = a0 + (k / 3) * TAU, X = x + Math.cos(a) * R * 0.75, Y = y + Math.sin(a) * R * 0.75; c.fillStyle = ink(b + k * 0.02, 0, 0.5); c.beginPath(); c.arc(X, Y, R * 0.72, 0, TAU); c.fill(); c.strokeStyle = ink(b * 1.3, 0, 0.56); c.lineWidth = 1.2; c.beginPath(); c.arc(x + Math.cos(a) * R * 0.3, y + Math.sin(a) * R * 0.3, R * 0.75, a - 0.7, a + 0.7); c.stroke(); } } },
};
/** A cloud of small flowers with a few leaves showing between them. */
function blossom(c: C2, S: number, r: Rng, n: number, r0: number, r1: number, leaves: number) {
  tuft(c, S, r, { n: leaves, len: 0.17, wid: 0.3, hue: 0.5, fill: 0.9 });
  for (let i = 0; i < n; i++) { const q = i / n, a = r.range(0, TAU), d = Math.pow(r.next(), 0.6) * S * (0.44 - q * 0.06), R = S * r.range(r0, r1); flower(c, S / 2 + Math.cos(a) * d, S / 2 + Math.sin(a) * d, R, 5, r.range(0, TAU), 0.34 + q * 0.2 - Math.sin(a) * 0.03 + r.range(-0.03, 0.03), 0.64, 0.17); }
}
/** A big heart-shaped leaf with its stalk at the left and its tip at the right; `split` cuts the slits of a monstera. */
function heart(c: C2, S: number, r: Rng, split: boolean) {
  const P = (x: number, y: number): [number, number] => [x * S, y * S];
  const shape = () => { c.beginPath(); c.moveTo(...P(0.2, 0.5)); c.bezierCurveTo(...P(0.02, 0.34), ...P(0.14, 0.05), ...P(0.42, 0.06)); c.bezierCurveTo(...P(0.72, 0.07), ...P(0.84, 0.34), ...P(0.975, 0.5)); c.bezierCurveTo(...P(0.84, 0.66), ...P(0.72, 0.93), ...P(0.42, 0.94)); c.bezierCurveTo(...P(0.14, 0.95), ...P(0.02, 0.66), ...P(0.2, 0.5)); c.closePath(); };
  const g = c.createLinearGradient(0, 0, 0, S); g.addColorStop(0, ink(0.5, 0, 0.54)); g.addColorStop(0.495, ink(0.42, 0, 0.5)); g.addColorStop(0.505, ink(0.5, 0, 0.52)); g.addColorStop(1, ink(0.38, 0, 0.47)); c.fillStyle = g; shape(); c.fill(); c.save(); shape(); c.clip();
  c.lineCap = 'round'; for (let i = 0; i < 7; i++) for (const s of [-1, 1]) { const t = 0.22 + i * 0.1, a = 0.95 - i * 0.07, x1 = t + Math.cos(a) * 0.5, y1 = 0.5 + s * Math.sin(a) * 0.5; c.strokeStyle = ink(0.64, 0, 0.64); c.lineWidth = S * 0.012; c.beginPath(); c.moveTo(...P(t, 0.5)); c.quadraticCurveTo(...P(t + 0.1, 0.5 + s * 0.2), ...P(x1, y1)); c.stroke(); c.strokeStyle = ink(0.36, 0, 0.47); c.lineWidth = S * 0.02; c.beginPath(); c.moveTo(...P(t + 0.05, 0.5)); c.quadraticCurveTo(...P(t + 0.15, 0.5 + s * 0.2), ...P(x1 + 0.05, y1)); c.stroke(); }
  c.strokeStyle = ink(0.7, 0, 0.66); c.lineWidth = S * 0.022; c.beginPath(); c.moveTo(...P(0.2, 0.5)); c.lineTo(...P(0.95, 0.5)); c.stroke(); c.restore();
  if (split) { c.globalCompositeOperation = 'destination-out'; c.fillStyle = '#000'; for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { const t = 0.33 + i * 0.115, a = 0.98 - i * 0.07, q = r.range(0.19, 0.24) - i * 0.022, x0 = t + Math.cos(a) * q, y0 = 0.5 + s * Math.sin(a) * q, x1 = t + Math.cos(a) * 0.62, y1 = 0.5 + s * Math.sin(a) * 0.62, w = 0.032; c.beginPath(); c.moveTo(...P(x0 - w * 0.3, y0)); c.quadraticCurveTo(...P((x0 + x1) / 2 - w, (y0 + y1) / 2), ...P(x1 - w, y1)); c.lineTo(...P(x1 + w * 1.2, y1)); c.quadraticCurveTo(...P((x0 + x1) / 2 + w, (y0 + y1) / 2), ...P(x0 + w * 0.3, y0)); c.fill(); c.beginPath(); c.ellipse(...P(t + Math.cos(a) * 0.1, 0.5 + s * Math.sin(a) * 0.1), S * 0.022, S * 0.012, s * a, 0, TAU); c.fill(); } c.globalCompositeOperation = 'source-over'; }
}

const paper = (w: number, h: number) => { const e = document.createElement('canvas'); e.width = w; e.height = h; return e.getContext('2d', { willReadFrequently: true })!; };
const texture = (data: Uint8Array | Uint8ClampedArray, n: number, repeat: boolean) => { const t = new THREE.DataTexture(data as Uint8Array<ArrayBuffer>, n, n, THREE.RGBAFormat); t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = repeat ? 4 : 2; t.needsUpdate = true; return t; };

/** Paints the leaf atlas. Work is handed back after every picture so that it can be spread over several frames. */
export function* paintLeaves(size: number): Generator<void, THREE.DataTexture> {
  const c = paper(size, size), q = size / 8; let k = 0;
  for (const name of Object.keys(TILE) as Tile[]) { const [x, y, w, h] = TILE[name]; c.save(); c.beginPath(); c.rect(x * q + 1, y * q + 1, w * q - 2, h * q - 2); c.clip(); c.translate(x * q, y * q); PAINT[name](c, w * q, h * q, new Rng(400 + k++ * 31)); c.restore(); yield; }
  const d = c.getImageData(0, 0, size, size).data;
  // give empty pixels the average colour of their tile: otherwise small mip levels get dark rims
  for (const name of Object.keys(TILE) as Tile[]) {
    const [x, y, w, h] = TILE[name], x0 = x * q, y0 = y * q, x1 = x0 + w * q, y1 = y0 + h * q; let r = 0, g = 0, b = 0, n = 0;
    for (let j = y0; j < y1; j += 3) for (let i = x0; i < x1; i += 3) { const o = (j * size + i) * 4; if (d[o + 3] > 200) { r += d[o]; g += d[o + 1]; b += d[o + 2]; n++; } }
    r /= n || 1; g /= n || 1; b /= n || 1; for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) { const o = (j * size + i) * 4; if (d[o + 3] < 24) { d[o] = r; d[o + 1] = g; d[o + 2] = b; } }
  }
  yield; return texture(new Uint8Array(d.buffer), size, false);
}

/**
 * The turf, 3 m wide and tiling. R: short grass seen from above, G: fallen leaves, brightness,
 * B: fallen leaves, which colour (0 = gap between them), A: moss cushions.
 */
export function* paintTurf(size: number): Generator<void, THREE.DataTexture> {
  const r = new Rng(77), out = new Uint8Array(size * size * 4);
  /** Paint something so that it also shows on the opposite edge when it hangs over one. */
  const tiled = (c: C2, x: number, y: number, m: number, f: () => void) => {
    const wrap = (v: number) => (v < m ? [0, size] : v > size - m ? [0, -size] : [0]);
    for (const ox of wrap(x)) for (const oy of wrap(y)) { c.save(); c.translate(x + ox, y + oy); f(); c.restore(); }
  };
  const grab = (c: C2, f: (o: number, d: Uint8ClampedArray) => void) => { const d = c.getImageData(0, 0, size, size).data; for (let o = 0; o < d.length; o += 4) f(o, d); };
  const grey = (v: number) => { const k = Math.round(Math.max(0, Math.min(1, v)) * 255); return `rgb(${k},${k},${k})`; }, u = size / 512;
  const turf = paper(size, size); turf.fillStyle = grey(0.4); turf.fillRect(0, 0, size, size); turf.lineCap = 'round';
  for (let i = 0; i < 2100; i++) { // little fans of blades, darker ones first
    if (i % 300 === 299) yield;
    const q = i / 2100, x = r.range(0, size), y = r.range(0, size), a0 = r.range(0, TAU); tiled(turf, x, y, 26 * u, () => { for (let k = 0; k < 4; k++) { const a = a0 + (k - 1.5) * 0.5, L = r.range(8, 20) * u; turf.strokeStyle = grey(0.27 + q * 0.34 + r.range(-0.08, 0.08)); turf.lineWidth = r.range(1.6, 3.2) * u; turf.beginPath(); turf.moveTo(0, 0); turf.quadraticCurveTo(Math.cos(a) * L * 0.5, Math.sin(a) * L * 0.5, Math.cos(a + 0.35) * L, Math.sin(a + 0.35) * L); turf.stroke(); } });
  }
  yield; grab(turf, (o, d) => (out[o] = d[o])); yield;
  const lit = paper(size, size); lit.fillStyle = 'rgb(70,0,0)'; lit.fillRect(0, 0, size, size);
  for (let i = 0; i < 560; i++) { if (i % 190 === 189) yield; const q = i / 560, x = r.range(0, size), y = r.range(0, size), a = r.range(0, TAU), L = r.range(15, 34) * u, w = L * r.range(0.2, 0.34), b = 0.34 + q * 0.3 + r.range(-0.08, 0.08), id = r.range(0.3, 1); tiled(lit, x, y, 36 * u, () => { lit.rotate(a); lit.fillStyle = `rgba(20,0,0,.35)`; lit.beginPath(); lit.ellipse(L * 0.5 + 2 * u, 2.5 * u, L * 0.52, w, 0, 0, TAU); lit.fill(); for (const s of [-1, 1]) { lit.fillStyle = `rgb(${Math.round(b * (s > 0 ? 255 : 205))},${Math.round(id * 255)},0)`; lit.beginPath(); lit.moveTo(0, 0); lit.quadraticCurveTo(L * 0.4, s * w * 1.7, L, 0); lit.fill(); } }); }
  yield; grab(lit, (o, d) => { out[o + 1] = d[o]; out[o + 2] = d[o + 1]; }); yield;
  const moss = paper(size, size); moss.fillStyle = grey(0.24); moss.fillRect(0, 0, size, size);
  for (let i = 0; i < 620; i++) { if (i % 210 === 209) yield; const x = r.range(0, size), y = r.range(0, size), R = r.range(6, 19) * u; tiled(moss, x, y, 22 * u, () => { const g = moss.createRadialGradient(-R * 0.25, -R * 0.25, 0, 0, 0, R); g.addColorStop(0, `rgba(200,200,200,.85)`); g.addColorStop(0.6, `rgba(130,130,130,.6)`); g.addColorStop(1, `rgba(60,60,60,0)`); moss.fillStyle = g; moss.beginPath(); moss.arc(0, 0, R, 0, TAU); moss.fill(); }); }
  yield; grab(moss, (o, d) => (out[o + 3] = d[o])); yield;
  return texture(out, size, true);
}
