export const TAU = Math.PI * 2;
export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const sat = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, v: number) => { const t = sat((v - a) / (b - a)); return t * t * (3 - 2 * t); };
/** Frame-rate independent damping. */
export const damp = (a: number, b: number, k: number, dt: number) => lerp(a, b, 1 - Math.exp(-k * dt));
export const wrapPi = (a: number) => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };
export const lerpAngle = (a: number, b: number, t: number) => a + wrapPi(b - a) * t;
export const dampAngle = (a: number, b: number, k: number, dt: number) => a + wrapPi(b - a) * (1 - Math.exp(-k * dt));
export const approach = (a: number, b: number, d: number) => (a < b ? Math.min(b, a + d) : Math.max(b, a - d));
export const hyp = (x: number, z: number) => Math.sqrt(x * x + z * z);
export const d2 = (ax: number, az: number, bx: number, bz: number) => { const x = ax - bx, z = az - bz; return x * x + z * z; };
/** Everything in the game faces -Z at yaw 0. North is -Z, east is +X. */
export const fx = (yaw: number) => -Math.sin(yaw);
export const fz = (yaw: number) => -Math.cos(yaw);
export const yawTo = (dx: number, dz: number) => Math.atan2(-dx, -dz);
export const r2 = (v: number) => Math.round(v * 100) / 100;
export const r3 = (v: number) => Math.round(v * 1000) / 1000;
