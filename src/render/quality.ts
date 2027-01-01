/** Picks a starting tier from the hardware, then keeps adjusting resolution (and, if needed, the tier, down and up again) to hold the display's frame rate. */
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
/** Where to start, and how far up the picture may climb by itself when there is room. */
export function detect(): { tier: number; max: number; gpu: string } {
  let gpu = ''; try { const c = document.createElement('canvas'), g = c.getContext('webgl2'); if (g) { const e = g.getExtension('WEBGL_debug_renderer_info'); gpu = String(g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER)); g.getExtension('WEBGL_lose_context')?.loseContext(); } } catch { /* keep defaults */ }
  const mobile = /android|iphone|ipad|mobile/i.test(navigator.userAgent) || navigator.maxTouchPoints > 1; return { ...rate(gpu, mobile), gpu };
}
export function rate(gpu: string, mobile: boolean): { tier: number; max: number } {
  const s = gpu.toLowerCase(); if (/swiftshader|llvmpipe|software|basic render/.test(s)) return { tier: 0, max: 0 };
  if (mobile) {
    if (/apple|immortalis|xclipse/.test(s)) return { tier: 2, max: 2 }; const ad = /adreno.*?(\d{3})/.exec(s); if (ad) return { tier: +ad[1] >= 640 && +ad[1] !== 642 ? 2 : +ad[1] >= 600 ? 1 : 0, max: 2 };
    if (/mali-g(7[1-9]|6[18]|61|71)/.test(s)) return { tier: 2, max: 2 }; if (/mali-(4|t)|mali-g31|powervr.*(ge|sgx)/.test(s)) return { tier: 0, max: 1 }; return { tier: 1, max: 2 };
  }
  if (/nvidia|radeon rx|geforce|apple m|rtx|gtx/.test(s)) return { tier: 3, max: 3 }; if (/hd graphics [2-5]\d{2,3}|hd graphics \(|gma/.test(s)) return { tier: 0, max: 1 }; if (/iris.*xe|arc|radeon.*\d{3}m/.test(s)) return { tier: 2, max: 3 }; return { tier: 1, max: 3 };
}
const BLIND = 7;
export class Governor {
  scale = 1; tier: number; auto = true; fps = 60; cpu = 0; private acc = 0; private n = 0; private slow = 0; private good = 0; private ceil = 1; private ceilT = 0; private hz = 16.7; private hist: number[] = []; private settle = 1.5;
  private up = 0; private wait = 0; private fails = TIERS.map(() => 0); private probe = 0; private probeT = 0; private fast = 99; private cap = false; /** how long a sharpness that was too much is left alone */ private lock = 45; private climbed = false; /** moments in a row that had a hitch */ private rough = 0; /** a level chosen by hand that is not ready yet */ private asked = -1; /** the richer look is being made ready, which costs time: until it is done the pace says nothing about the phone */ private early = false;
  constructor(tier: number, private onTier: (t: number) => void, private onScale: () => void, private max = tier, /** Gets a level ready while the present one goes on being drawn. True once it can be shown without a stutter. */ private ready: (t: number) => boolean = () => true) { this.tier = tier; if (tier === 0) this.scale = 0.7; }
  px() { const t = TIERS[this.tier]; return Math.max(0.3, Math.min(globalThis.devicePixelRatio || 1, t.cap) * this.scale); }
  /** A level chosen by hand: shown as soon as it is ready, or at once if it has to be. Choosing the present one again only calls off a change that was on its way. */
  set(t: number, now = false) { const same = t === this.tier && !now; if (!now && !same && !this.ready(t)) { this.asked = t; return; } this.asked = -1; this.early = false; this.lock = 45; this.climbed = false; this.tier = t; this.scale = Math.max(this.scale, TIERS[t].min); this.settle = 1.5; this.ceil = 1; this.fails.fill(0); this.up = 0; if (!same) this.onTier(t); this.onScale(); }
  hold(s = 1) { this.settle = Math.max(this.settle, s); this.acc = this.n = 0; }
  /** True for a few frames in which nothing should be drawn: that shows how often the screen itself refreshes. */
  get blind() { return this.probe > 0; }
  private move(t: number, scale: number, settle: number) { this.tier = t; this.scale = scale; this.slow = this.good = this.up = 0; this.early = false; this.lock = 45; this.climbed = false; this.onTier(t); this.onScale(); this.settle = settle; }
  /** Milliseconds per frame in the last moments. A hitch now and then is not a slow phone and does not count; hitches that keep coming do. */
  private pace() { const win = this.hist.slice(-this.n), mid = [...win].sort((a, b) => a - b)[win.length >> 1], calm = win.filter((v) => v < mid * 4); this.rough = calm.length < win.length ? this.rough + 1 : 0; const L = this.rough < 4 ? calm : win; return L.reduce((a, b) => a + b) / L.length; }
  frame(ms: number, cpuMs: number) {
    if (this.asked >= 0) this.set(this.asked); if (ms > 250) return; if (this.probe > 0) { if (--this.probe < 3) this.fast = Math.min(this.fast, ms); if (!this.probe) { this.cap = this.fast > 28; this.settle = 0.3; this.acc = this.n = 0; this.hist.length = 0; } return; }
    this.hist.push(ms); if (this.hist.length > 90) this.hist.shift(); this.acc += ms; this.n++; this.cpu += (cpuMs - this.cpu) * 0.05; if (this.settle > 0) { this.settle -= ms / 1000; if (this.settle <= 0) this.acc = this.n = 0; return; } if (this.acc < 700) return; const avg = this.pace(), sec = this.acc / 1000; this.fps = 1000 / avg; this.acc = this.n = 0; if (!this.auto || this.asked >= 0) return; if (this.early) { this.early = !this.ready(this.tier + 1); return; }
    // 50 and 60 Hz screens both aim for their own refresh rate; faster screens aim for at least 60. Phones saving battery draw 30 times a second however little there is to draw.
    const sorted = [...this.hist].sort((a, b) => a - b), q = sorted[Math.floor(sorted.length * 0.2)]; if (this.cap && q < 27) this.cap = false; this.hz = this.cap ? 33.4 : q > 18.5 && q < 21 ? 20 : 16.7; this.ceilT -= sec; this.wait -= sec; this.probeT -= sec; if (this.ceilT < 0) this.ceil = 1;
    if (!this.cap && q > 30 && avg < 37 && this.probeT < 0) { this.probe = BLIND; this.fast = 99; this.probeT = 40; return; }
    // the rich look may run a little under the screen's rate (about 50 fps) before it gives up sharpness, and the plain look is the last resort
    const t = TIERS[this.tier], rich = this.cap ? 1.1 : this.tier > 0 ? 1.24 : 1.055, down = this.tier > 1 || (this.tier === 1 && avg > this.hz * (this.cap ? 1.2 : 1.6));
    if (avg > this.hz * rich) {
      this.good = this.up = 0; if (++this.slow < 2 && avg < this.hz * 1.4) return; this.slow = 0; if (this.climbed) this.lock = Math.min(180, this.lock * 2); this.climbed = false; this.ceil = Math.max(t.min, this.scale * 0.95); this.ceilT = this.lock; // the same sharpness failing again and again: leave it alone for longer and longer
      if (this.scale > t.min + 0.01 && this.cpu < this.hz * 0.8) { this.scale = Math.max(t.min, this.scale * Math.max(0.72, Math.sqrt(this.hz / avg) * 0.97)); this.onScale(); this.settle = 0.5; if (down && this.scale < t.min + 0.01) this.ready(this.tier - 1); /* nothing more to give up after this: have the plainer look at hand */ }
      else if (down) { if (!this.ready(this.tier - 1)) { this.slow = 1; return; } this.fails[this.tier]++; this.wait = 50 * this.fails[this.tier]; this.move(this.tier - 1, Math.max(TIERS[this.tier - 1].min, Math.min(1, this.scale * 1.1)), 1.5); }
    } else if (avg < this.hz * 1.055) {
      this.slow = 0; if (++this.good > 7 && this.scale < this.ceil - 0.02) { this.good = 4; this.climbed = true; this.scale = Math.min(this.ceil, this.scale * 1.07); this.onScale(); this.settle = 0.4; }
      // all is well at full sharpness for a while: try the next look. One that failed twice is not tried again.
      if (this.scale > 0.97 && this.tier < this.max && this.fails[this.tier + 1] < 2 && this.wait < 0 && this.cpu < this.hz * 0.5) { if (++this.up > 4 && !this.ready(this.tier + 1)) this.early = true; else if (this.up > 14) this.move(this.tier + 1, Math.max(TIERS[this.tier + 1].min, 0.8), 2.5); } else this.up = 0;
    }
  }
}
