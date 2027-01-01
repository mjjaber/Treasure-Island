/** Shared helpers for the ground of the fire group: soft steps and roads that are both cut and banked. */
export type P2 = [number, number];
export type P3 = [number, number, number];
export const sm = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** Where along a line of [x, z, height] are we? Distance from it and the height there. */
export const along = (x: number, z: number, line: P3[]): { d: number; y: number; k: number } => { let d = 1e9, y = 0, K = 0; for (let k = 1; k < line.length; k++) { const a = line[k - 1], b = line[k], dx = b[0] - a[0], dz = b[1] - a[1], l = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l)), q = Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); if (q < d) { d = q; y = a[2] + (b[2] - a[2]) * t; K = k - 1 + t; } } return { d, y, k: K }; };
/** A road along a line of [x, z, height]: cut into the slope or banked up, level within `r`, blending over `w` metres. */
export const road = (x: number, z: number, h: number, line: P3[], r: number, w = 3) => { const q = along(x, z, line); return q.d > r + w ? h : mix(q.y, h, sm(r, r + w, q.d)); };
/** From a place's own (right, forward) metres to the island's. Forward = (-sin yaw, -cos yaw). */
export const from = (x: number, z: number, yaw: number, r: number, f: number): P2 => { const c = Math.cos(yaw), s = Math.sin(yaw); return [x + r * c - f * s, z - r * s - f * c]; };
/** The other way round: how far right and forward of a place a point lies. */
export const into = (x: number, z: number, yaw: number, px: number, pz: number): P2 => { const c = Math.cos(yaw), s = Math.sin(yaw), a = px - x, b = pz - z; return [a * c - b * s, -a * s - b * c]; };
/** Inside a box of half sizes w, d (rounded corners)? Distance to its edge: below 0 inside. */
export const inBox = (r: number, f: number, w: number, d: number) => Math.hypot(Math.max(0, Math.abs(r) - w), Math.max(0, Math.abs(f) - d)) + Math.min(0, Math.max(Math.abs(r) - w, Math.abs(f) - d));
