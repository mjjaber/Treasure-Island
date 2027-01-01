import { TAU, smooth, clamp } from '../core/math';
/** Swell model shared by the ocean vertex shader and the CPU (buoyancy, swimming). [angle, wavelength, amplitude] */
const DEF: [number, number, number][] = [[0.35, 92, 2.7], [-0.55, 54, 1.9], [1.2, 31, 1.15], [-1.3, 19, 0.62], [2.3, 11.5, 0.34]];
export const NW = DEF.length;
export const waves = DEF.map(([a, L, A]) => { const k = TAU / L; return { kx: Math.cos(a) * k, kz: Math.sin(a) * k, A, w: Math.sqrt(9.8 * k), L }; });
export const MEAN = 0.46576;
export const sea = { base: 0.5, sx: 0, sz: 0, sr: 1, si: 0 };
/** Wave strength at a point: calm base + the roaming storm cell. */
export const seaState = (x: number, z: number) => {
  const d = Math.hypot(x - sea.sx, z - sea.sz);
  return sea.base + sea.si * (1 - smooth(sea.sr * 0.45, sea.sr, d));
};
let depthFn: (x: number, z: number) => number = () => 30;
export const setDepthFn = (f: typeof depthFn) => { depthFn = f; };
export const shoal = (x: number, z: number) => clamp(depthFn(x, z) / 11, 0.05, 1);
export function waveHeight(x: number, z: number, t: number) {
  let h = 0;
  for (let i = 0; i < NW; i++) { const w = waves[i]; h += w.A * (Math.exp(Math.sin(x * w.kx + z * w.kz - w.w * t) - 1) - MEAN); }
  return h * seaState(x, z) * shoal(x, z);
}
