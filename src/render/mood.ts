import * as THREE from 'three';
import { lerp, smooth } from '../core/math';
import { ISLES } from '../world/isle';
import { islands } from '../world/world';
import { G } from './materials';
const A = new THREE.Color(), lum = (c: THREE.Color) => c.r * 0.3 + c.g * 0.59 + c.b * 0.11;
/** Pull a colour towards another hue, keeping how bright it was. */
const tint = (c: THREE.Color, hex: number, k: number) => { A.setHex(hex); const s = lum(c) / Math.max(0.02, lum(A)); c.lerp(A.multiplyScalar(Math.min(s, 4)), k); };
const mul = (c: THREE.Color, hex: number, k: number) => { A.setHex(hex); c.r *= lerp(1, A.r, k); c.g *= lerp(1, A.g, k); c.b *= lerp(1, A.b, k); };
/** The air of the island you are near. Runs after the sky has set the light of the hour. Storms wash it out. */
export function applyMood(x: number, z: number, night: number, storm: number, under: boolean) {
  G.uStill.value.w = 0; if (under) return; for (const i of islands) {
    const m = ISLES[i.name]?.mood; if (!m) continue; const d = Math.hypot(x - i.x, z - i.z), w = smooth(i.r * 1.9, i.r * 0.85, d) * (1 - storm * 0.8); if (w < 0.01) continue;
    if (m.haze) G.uFogP.value.x *= lerp(1, m.haze, w); const f = m.fog, n = m.fogNight ?? f; if (f && n) for (const c of [G.uFogCol.value, G.uFogSun.value]) { tint(c, f[0], f[1] * w * (1 - night)); tint(c, n[0], n[1] * w * night); }
    if (m.still) G.uStill.value.set(i.x, i.z, m.still[0], m.still[1] * smooth(i.r * 1.9, i.r * 1.3, d) * (1 - storm)); if (m.pale && f && n) for (const c of [G.uSkyTop.value, G.uShallow.value, G.uDeep.value]) tint(c, night > 0.5 ? n[0] : f[0], m.pale * w * (c === G.uSkyTop.value ? 1 : 0.8));
    if (m.sun) mul(G.uSunCol.value, m.sun, w); if (m.sky) { mul(G.uAmbSky.value, m.sky, w); mul(G.uAmbGnd.value, m.sky, w * 0.6); }
  }
}
