/** Picks a starting tier from the hardware, then keeps adjusting resolution (and, if needed, the tier) to hold the display's frame rate. */
export interface Tier {
  name: string; /** highest pixel ratio */ cap: number; /** lowest resolution scale */ min: number;
  /** Per-pixel light, textures, shadows and the finishing pass. Off only for machines without a graphics card. */ hi: boolean;
  /** shadow map size (0 = off), half width in metres, redrawn every n frames */ shadow: number; shR: number; shN: number; soft: boolean; msaa: number; rays: boolean; /** surface texture size */ tex: number;
  /** ocean mesh */ front: number; rows: number; hq: boolean; detail: boolean; clouds: number;
  /** share of small plants and sea life, 0..1 */ density: number; lodD: number; maxD: number; near: number; parts: number; structD: number; lights: number;
}
export const TIERS: Tier[] = [
  { name: 'Lowest', cap: 0.8, min: 0.34, hi: false, shadow: 0, shR: 0, shN: 1, soft: false, msaa: 0, rays: false, tex: 0, front: 40, rows: 36, hq: false, detail: false, clouds: 10, density: 0.25, lodD: 26, maxD: 330, near: 30, parts: 0.45, structD: 300, lights: 2 },
  { name: 'Low', cap: 1, min: 0.55, hi: true, shadow: 1024, shR: 34, shN: 2, soft: false, msaa: 0, rays: false, tex: 256, front: 54, rows: 44, hq: true, detail: true, clouds: 16, density: 0.5, lodD: 34, maxD: 430, near: 42, parts: 0.7, structD: 440, lights: 2 },
  { name: 'Medium', cap: 1.6, min: 0.6, hi: true, shadow: 1536, shR: 46, shN: 2, soft: true, msaa: 4, rays: true, tex: 512, front: 72, rows: 54, hq: true, detail: true, clouds: 24, density: 0.8, lodD: 52, maxD: 600, near: 58, parts: 1, structD: 660, lights: 4 },
  { name: 'High', cap: 2, min: 0.7, hi: true, shadow: 2048, shR: 62, shN: 1, soft: true, msaa: 4, rays: true, tex: 512, front: 96, rows: 66, hq: true, detail: true, clouds: 34, density: 1, lodD: 80, maxD: 850, near: 84, parts: 1, structD: 850, lights: 4 },
];
export function detect(): { tier: number; gpu: string } {
  let gpu = ''; try { const c = document.createElement('canvas'), g = c.getContext('webgl2'); if (g) { const e = g.getExtension('WEBGL_debug_renderer_info'); gpu = String(g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER)); g.getExtension('WEBGL_lose_context')?.loseContext(); } } catch { /* keep defaults */ }
  const s = gpu.toLowerCase(), cores = navigator.hardwareConcurrency || 4, mem = (navigator as unknown as { deviceMemory?: number }).deviceMemory ?? 4, mobile = /android|iphone|ipad|mobile/i.test(navigator.userAgent) || navigator.maxTouchPoints > 1;
  if (/swiftshader|llvmpipe|software|basic render/.test(s)) return { tier: 0, gpu }; if (mobile) { if (/apple/.test(s)) return { tier: 2, gpu }; const ad = /adreno.*?(\d{3})/.exec(s); if (ad) return { tier: +ad[1] >= 730 ? 2 : +ad[1] >= 610 ? 1 : 0, gpu }; if (/mali-g(7[1-9]|6[18]|61|71)/.test(s) && cores >= 8) return { tier: 2, gpu }; return { tier: mem <= 3 || cores <= 4 ? 0 : 1, gpu }; }
  if (/nvidia|radeon rx|geforce|apple m|rtx|gtx/.test(s)) return { tier: 3, gpu }; if (/intel|uhd|iris|radeon|vega/.test(s)) return { tier: /hd graphics [2-5]\d{2,3}|hd graphics \(|gma/.test(s) ? 0 : 1, gpu }; return { tier: 1, gpu };
}
export class Governor {
  scale = 1; tier: number; auto = true; fps = 60; cpu = 0; private acc = 0; private n = 0; private slow = 0; private good = 0; private ceil = 1; private ceilT = 0; private hz = 16.7; private hist: number[] = []; private settle = 1.5;
  constructor(tier: number, private onTier: (t: number) => void, private onScale: () => void) { this.tier = tier; if (tier === 0) this.scale = 0.7; }
  px() { const t = TIERS[this.tier]; return Math.max(0.3, Math.min(window.devicePixelRatio || 1, t.cap) * this.scale); }
  set(t: number) { this.tier = t; this.scale = Math.max(this.scale, TIERS[t].min); this.settle = 1.5; this.ceil = 1; this.onTier(t); this.onScale(); }
  hold(s = 1) { this.settle = Math.max(this.settle, s); this.acc = this.n = 0; }
  frame(ms: number, cpuMs: number) {
    if (ms > 250) return; this.hist.push(ms); if (this.hist.length > 90) this.hist.shift(); this.acc += ms; this.n++; this.cpu += (cpuMs - this.cpu) * 0.05; if (this.settle > 0) { this.settle -= ms / 1000; if (this.settle <= 0) this.acc = this.n = 0; return; } if (this.acc < 700) return; const avg = this.acc / this.n; this.fps = 1000 / avg; this.acc = this.n = 0; if (!this.auto) return;
    // 50 and 60 Hz screens both aim for their own refresh rate; faster screens aim for at least 60
    const sorted = [...this.hist].sort((a, b) => a - b), q = sorted[Math.floor(sorted.length * 0.2)]; this.hz = q > 18.5 && q < 21 ? 20 : 16.7; const t = TIERS[this.tier], rich = t.hi && this.tier > 0 ? 1.24 : 1.055; this.ceilT -= 0.7; if (this.ceilT < 0) this.ceil = 1;
    // the rich look may run a little under the screen's rate (about 50 fps) before it gives up sharpness
    if (avg > this.hz * rich) { this.good = 0; if (++this.slow < 2 && avg < this.hz * 1.4) return; this.slow = 0; this.ceil = Math.max(t.min, this.scale * 0.95); this.ceilT = 45; if (this.scale > t.min + 0.01 && this.cpu < this.hz * 0.8) { this.scale = Math.max(t.min, this.scale * Math.max(0.72, Math.sqrt(this.hz / avg) * 0.97)); this.onScale(); this.settle = 0.5; } else if (this.tier > 0) { this.tier--; this.scale = Math.max(TIERS[this.tier].min, Math.min(1, this.scale * 1.1)); this.onTier(this.tier); this.onScale(); this.settle = 1.5; } }
    else if (avg < this.hz * 1.055) { this.slow = 0; if (++this.good > 7 && this.scale < this.ceil - 0.02) { this.good = 4; this.scale = Math.min(this.ceil, this.scale * 1.07); this.onScale(); this.settle = 0.4; } }
  }
}
