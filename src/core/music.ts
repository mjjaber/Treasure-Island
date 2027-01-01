/** The score. Every piece is original and played live by small synthesised instruments; there are no audio files. */
export type Mood = 'title' | 'day' | 'isle' | 'night' | 'haven' | 'below' | 'fight' | 'dread';
type N = [number | null, number];
const _ = null;
const IONIAN = [0, 2, 4, 5, 7, 9, 11], DORIAN = [0, 2, 3, 5, 7, 9, 10], AEOLIAN = [0, 2, 3, 5, 7, 8, 10], LYDIAN = [0, 2, 4, 6, 7, 9, 11];
interface Piece {
  name: string; moods: Mood[]; /** beats per minute, beats per bar */ bpm: number; bar: number; /** MIDI note of the tonic */ key: number; scale: number[];
  /** one chord per bar, as scale steps from low to high */ chords: number[][];
  /** which chord note is plucked on each half beat of a bar; -1 is a rest */ arp: number[];
  /** the tune: [scale step or rest, beats]; fills as many bars as there are chords */ mel: N[];
  lead: 'flute' | 'string' | 'kalimba'; soft?: number;
}
const tri = (r: number, ...x: number[]) => [r, r + 4, r + 7, r + 9, ...x.map((k) => r + k)];
export const PIECES: Piece[] = [
  { name: 'Lamps on the Water', moods: ['title', 'haven'], bpm: 76, bar: 3, key: 50, scale: DORIAN, lead: 'flute',
    chords: [0, 6, 3, 3, 0, 4, 6, 0, 0, 6, 3, 4, 0, 3, 6, 0].map((r) => tri(r - (r > 3 ? 7 : 0))), arp: [0, 1, 2, 3, 2, 1],
    mel: [[0, 1], [2, .5], [3, 1], [4, .5], [6, 1.5], [4, 1.5], [5, 1], [4, .5], [3, 1], [2, .5], [3, 2.5], [_, .5], [0, 1], [2, .5], [3, 1], [4, .5], [7, 1.5], [6, 1], [5, .5], [4, 1], [2, .5], [1, 1], [-1, .5], [0, 3], [7, 1], [7, .5], [8, 1], [7, .5], [6, 1.5], [4, 1.5], [5, 1], [6, .5], [5, 1], [3, .5], [4, 3], [7, 1], [6, .5], [4, 1], [3, .5], [5, 1.5], [3, 1.5], [2, 1], [1, .5], [-1, 1], [1, .5], [0, 3]] },
  { name: 'Slack Tide', moods: ['day'], bpm: 63, bar: 4, key: 55, scale: IONIAN, lead: 'flute',
    chords: [tri(0), tri(-5), tri(-4), tri(0), tri(-2), tri(-5), tri(-4), tri(-3), tri(0), tri(-5), tri(-4), tri(-2), tri(-6), tri(-4), tri(-3), tri(0)], arp: [0, 1, 2, 3, 2, 1, 3, 2],
    mel: [[4, 1.5], [5, .5], [7, 2], [6, 1], [4, 1], [2, 2], [3, 1.5], [4, .5], [5, 1], [7, 1], [4, 3], [_, 1], [5, 1.5], [4, .5], [2, 1], [4, 1], [6, 2], [4, 1], [2, 1], [3, 1], [2, 1], [0, 1], [3, 1], [1, 3], [_, 1], [4, 1.5], [5, .5], [7, 1], [9, 1], [8, 1], [6, 1], [4, 2], [5, 1.5], [7, .5], [5, 1], [3, 1], [5, 2], [4, 1], [2, 1], [3, 1.5], [5, .5], [3, 1], [1, 1], [0, 1], [2, 1], [3, 2], [1, 2], [2, 1], [-1, 1], [0, 3], [_, 1]] },
  { name: 'A Chair by the Mast', moods: ['day', 'haven'], bpm: 70, bar: 3, key: 53, scale: IONIAN, lead: 'string',
    chords: [tri(0), tri(-4), tri(0), tri(-3), tri(-2), tri(-4), tri(-3), tri(0), tri(-2), tri(-5), tri(-4), tri(0), tri(-4), tri(-3), tri(0), tri(0)], arp: [0, 2, 1, 3, 2, 1],
    mel: [[2, 2], [4, 1], [5, 2], [3, 1], [4, 1], [2, 1], [0, 1], [1, 3], [5, 2], [4, 1], [3, 1], [5, 1], [7, 1], [6, 2], [4, 1], [4, 3], [9, 2], [7, 1], [6, 2], [4, 1], [5, 1], [3, 1], [5, 1], [4, 3], [3, 2], [0, 1], [1, 2], [-1, 1], [0, 3], [_, 3]] },
  { name: 'Under the Fig Trees', moods: ['isle'], bpm: 58, bar: 4, key: 52, scale: IONIAN, lead: 'kalimba', soft: 0.9,
    chords: [tri(0, 11), tri(-2, 11), tri(-4, 11), tri(0), tri(-4), tri(-2), tri(-3), tri(0, 11)], arp: [0, 2, 3, 1, 2, 3, 1, 2],
    mel: [[4, .5], [5, .5], [7, 1], [_, .5], [9, .5], [7, 1], [5, 1], [4, .5], [2, 1.5], [_, 1], [0, .5], [2, .5], [4, 1], [5, 1], [_, 1], [4, 2], [_, 2], [7, .5], [9, .5], [11, 1], [9, 1], [7, 1], [5, 1], [7, .5], [5, .5], [4, 2], [1, .5], [2, .5], [4, 1], [2, 2], [0, 2], [_, 2]] },
  { name: 'Blue Hour', moods: ['night'], bpm: 50, bar: 3, key: 50, scale: AEOLIAN, lead: 'flute', soft: 0.8,
    chords: [tri(0), tri(-2), tri(2), tri(-1), tri(-4), tri(0), tri(-2), tri(-3), tri(0), tri(-2), tri(2), tri(-1), tri(-4), tri(-3), tri(0), tri(0)], arp: [0, -1, 1, 2, 3, 2],
    mel: [[4, 2], [2, 1], [5, 2], [4, 1], [6, 1.5], [4, .5], [2, 1], [1, 3], [3, 2], [5, 1], [4, 3], [5, 1], [4, 1], [2, 1], [1, 3], [7, 2], [4, 1], [5, 1], [7, 1], [9, 1], [8, 1.5], [6, .5], [4, 1], [6, 3], [5, 1], [3, 1], [5, 1], [4, 2], [1, 1], [0, 3], [_, 3]] },
  { name: 'Ember Count', moods: ['night', 'isle'], bpm: 54, bar: 4, key: 57, scale: DORIAN, lead: 'kalimba', soft: 0.75,
    chords: [tri(-7, 11), tri(-4), tri(-7), tri(-8), tri(-5), tri(-4), tri(-3), tri(-7)], arp: [0, -1, 1, 3, 2, -1, 1, 2],
    mel: [[0, 1], [2, .5], [4, 1.5], [_, 1], [3, 1], [5, 2], [_, 1], [4, .5], [2, .5], [0, 2], [_, 1], [1, 1], [-1, 2], [_, 1], [2, 1], [4, .5], [6, 1.5], [_, 1], [5, 1], [3, 1], [0, 1], [_, 1], [1, 1.5], [2, .5], [1, 1], [-1, 1], [0, 3], [_, 1]] },
  { name: 'Below the Keel', moods: ['below'], bpm: 40, bar: 4, key: 48, scale: LYDIAN, lead: 'kalimba', soft: 0.6,
    chords: [tri(0, 13), tri(1, 11), tri(-3, 13), tri(-1, 11), tri(0, 11), tri(-5, 13), tri(-4, 11), tri(1, 11)], arp: [-1, -1, 2, -1, -1, 3, -1, -1],
    mel: [[9, 1.5], [_, 2.5], [8, 1], [11, 1], [_, 2], [6, 2], [_, 2], [10, 1], [8, 1], [_, 2], [7, 1], [9, 1], [11, 2], [_, 2], [13, 1], [11, 1], [9, 2], [_, 2], [8, 2], [_, 2]] },
];
const hz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
export class Music {
  readonly dry: GainNode; private wet: GainNode; private strings: { b: AudioBuffer; f: number }[] = []; private piece: Piece | null = null; private t = 0; private beat = 0; private round = 0; private rest = 2; private last = ''; private nextT = 0; private step = 0; private prev: Mood = 'title'; private bus: GainNode | null = null;
  constructor(private c: BaseAudioContext, out: AudioNode, reverb: AudioNode, private noise: AudioBuffer) {
    this.dry = c.createGain(); this.wet = c.createGain(); this.wet.gain.value = 0.55; this.dry.connect(out); this.dry.connect(this.wet).connect(reverb);
    // plucked nylon strings (Karplus-Strong), a few pitches that are shifted to the rest
    for (const f of [98, 165, 277, 466]) { const sr = c.sampleRate, n = Math.round(sr / f), len = Math.floor(sr * 2.6), b = c.createBuffer(1, len, sr), d = b.getChannelData(0), r = new Float32Array(n); let lp = 0, s = 9176; for (let i = 0; i < n; i++) { s = (s * 16807) % 2147483647; lp += ((s / 1073741823.5 - 1) - lp) * 0.34; r[i] = lp; } for (let i = 0; i < n; i++) r[i] -= 0.6 * r[(i + Math.floor(n * 0.82)) % n]; const k = Math.pow(0.001, 1 / (f * 3.4)); let p = 0; for (let i = 0; i < len; i++) { const a = r[p], q = (p + 1) % n; d[i] = a * Math.min(1, (len - i) / 4000) * 1.9; r[p] = (a * 0.5 + r[q] * 0.5) * k; p = q; } this.strings.push({ b, f: sr / (n + 0.5) }); }
  }
  private env(t: number, a: number, v: number, hold: number, rel: number, to: AudioNode = this.bus!) { const g = this.c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.setValueAtTime(v, t + Math.max(a, hold)); g.gain.setTargetAtTime(0, t + Math.max(a, hold), rel / 3); g.connect(to); return g; }
  private osc(type: OscillatorType, f: number, t: number, end: number, to: AudioNode, det = 0) { const o = this.c.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = det; o.connect(to); o.start(t); o.stop(end); return o; }
  private pluck(f: number, t: number, v: number) { const s = this.strings.reduce((a, b) => (Math.abs(Math.log(b.f / f)) < Math.abs(Math.log(a.f / f)) ? b : a)), n = this.c.createBufferSource(); n.buffer = s.b; n.playbackRate.value = f / s.f; const g = this.c.createGain(), lp = this.c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1500 + f * 2.6; g.gain.value = v; n.connect(lp).connect(g).connect(this.bus!); n.start(t); }
  private flute(f: number, t: number, d: number, v: number) { const g = this.env(t, 0.09, v, d - 0.05, 0.28), end = t + d + 0.5, o = this.osc('sine', f, t, end, g), o2 = this.c.createGain(); o2.gain.value = 0.16; o2.connect(g); this.osc('triangle', f * 2, t, end, o2); const vib = this.c.createOscillator(), vg = this.c.createGain(); vib.frequency.value = 4.6; vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(f * 0.0055, t + Math.min(0.7, d)); vib.connect(vg).connect(o.frequency); vib.start(t); vib.stop(end); const n = this.c.createBufferSource(), bp = this.c.createBiquadFilter(), ng = this.c.createGain(); n.buffer = this.noise; n.loop = true; bp.type = 'bandpass'; bp.frequency.value = f * 2; bp.Q.value = 3; ng.gain.value = 0.05; n.connect(bp).connect(ng).connect(g); n.start(t); n.stop(end); }
  private kalimba(f: number, t: number, v: number) { for (const [m, a, d] of [[1, 1, 1.5], [3.01, 0.16, 0.35], [5.4, 0.07, 0.12]] as const) { const g = this.c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * a, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + d); g.connect(this.bus!); this.osc('sine', f * m, t, t + d + 0.02, g); } }
  private pad(fs: number[], t: number, d: number, v: number) { const lp = this.c.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.3; lp.frequency.setValueAtTime(420, t); lp.frequency.linearRampToValueAtTime(950, t + d * 0.5); lp.frequency.linearRampToValueAtTime(420, t + d); lp.connect(this.env(t, d * 0.42, v, d * 0.8, 1.6)); for (const f of fs) for (const q of [-6, 6]) this.osc('triangle', f, t, t + d + 2, lp, q); }
  /** Pleasant silence is part of the score: fade out whatever plays. */
  private stop(fade: number) { const b = this.bus; if (b) { b.gain.cancelScheduledValues(this.c.currentTime); b.gain.setTargetAtTime(0, this.c.currentTime, fade / 3); setTimeout(() => b.disconnect(), fade * 1000 + 400); } this.bus = null; this.piece = null; }
  private begin(p: Piece, at: number) { this.bus = this.c.createGain(); this.bus.connect(this.dry); this.piece = p; this.last = p.name; this.t = at; this.beat = 0; this.round = 0; }
  /** Call about ten times a second with what is going on around the player. */
  update(mood: Mood, dt: number, ahead = 0.5) {
    const now = this.c.currentTime; if (mood !== this.prev) { const calm = (m: Mood) => m !== 'fight' && m !== 'dread' && m !== 'below', keep = calm(mood) && calm(this.prev) && !!this.piece; this.prev = mood; if (!keep) { this.stop(mood === 'fight' ? 0.5 : 2.2); this.rest = mood === 'below' ? 1.5 : mood === 'fight' || mood === 'dread' ? 0 : 6; this.step = 0; this.nextT = 0; } }
    if (mood === 'fight' || mood === 'dread') return this.tense(mood === 'fight', now, ahead);
    const p = this.piece; if (!p) { this.rest -= dt; if (this.rest > 0) return; const fit = PIECES.filter((q) => q.moods.includes(mood)), fresh = fit.filter((q) => q.name !== this.last), l = fresh.length ? fresh : fit; return this.begin(l[Math.floor(Math.random() * l.length)], now + 0.15); }
    while (this.piece && this.t < now + ahead) this.playBar(p);
  }
  /** Schedules one bar. Form: a quiet opening, the tune, the tune with a second voice, a breath, the tune again, a close. */
  private playBar(p: Piece) {
    const i = this.beat % p.chords.length, sec = 60 / p.bpm, r = this.round, k = p.soft ?? 1, st = (d: number) => hz(p.key + Math.floor(d / 7) * 12 + p.scale[((d % 7) + 7) % 7]), ch = p.chords[i], len = p.bar * sec, rounds = p.chords.length > 8 ? 3 : 5, closing = r === rounds - 1 && i >= p.chords.length / 2; const low = p.moods.includes('below');
    const hum = (n: number) => 1 + Math.sin((this.beat * 7 + n) * 12.9898) * 0.16;
    this.pad(low ? [st(ch[0]), st(ch[1]), st(ch[2]), st(ch[ch.length - 1])] : [st(ch[0]), st(ch[1]), st(ch[3] ?? ch[2])], this.t, len, (low ? 0.034 : 0.02) * k);
    { const g = this.env(this.t, 0.06, 0.11 * k, len * 0.6, 0.9); this.osc('sine', st(ch[0] - 7), this.t, this.t + len + 1, g); }
    if (!closing || i < p.chords.length - 1) p.arp.forEach((a, n) => { if (a < 0 || n * 0.5 >= p.bar) return; const f = st(ch[Math.min(a, ch.length - 1)] + (r % 2 && n > 3 ? 0 : 0)); if (low) this.kalimba(f * 2, this.t + n * sec * 0.5 + 0.02, 0.028 * k); else this.pluck(f, this.t + n * sec * 0.5 + (hum(n) - 1) * 0.05, (n ? 0.17 : 0.26) * k * hum(n + 3)); }); else this.pluck(st(ch[0]), this.t, 0.3 * k);
    const sing = p.chords.length > 8 ? r > 0 || i >= 0 : r !== 0 && r !== 3; const quietStart = p.chords.length > 8 && r === 0 && i < 0;
    if (sing && !quietStart) { let b = 0; const from = i * p.bar, to = from + p.bar; for (const [d, l] of p.mel) { if (b >= from && b < to && d !== null) { const t = this.t + (b - from) * sec + 0.01, up = p.lead === 'kalimba' ? 7 : 7; const f = st(d + up), dur = l * sec; if (p.lead === 'flute') this.flute(f, t, dur * 0.97, 0.075 * k); else if (p.lead === 'string') this.pluck(f, t, 0.42 * k); else this.kalimba(f, t, 0.1 * k); if (r % 2 === 1 || low) { const h = st(d + up - 2); if (p.lead === 'flute') this.kalimba(h, t, 0.04 * k); else this.flute(h, t, dur * 0.9, 0.02 * k); } } b += l; } }
    this.t += len * (closing ? 1 + 0.05 * (i - p.chords.length / 2) : 1); this.beat++; if (this.beat % p.chords.length === 0) { this.round++; if (this.round >= rounds) { this.piece = null; this.bus = null; this.rest = this.prev === 'title' ? 5 : this.prev === 'below' ? 9 : 22 + Math.random() * 26; } }
  }
  /** Battle drums and a low growl; or, with something huge in the water, a slow heartbeat. */
  private tense(fast: boolean, now: number, ahead: number) {
    if (!this.bus) { this.bus = this.c.createGain(); this.bus.connect(this.dry); } const st = (d: number, key = 50) => hz(key + Math.floor(d / 7) * 12 + AEOLIAN[((d % 7) + 7) % 7]); if (this.nextT < now) this.nextT = now + 0.05;
    const drum = (t: number, f: number, v: number, d: number) => { const g = this.c.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); g.connect(this.bus!); const o = this.osc('sine', f, t, t + d + 0.02, g); o.frequency.exponentialRampToValueAtTime(f * 0.42, t + d); }, tick = (t: number, v: number) => { const n = this.c.createBufferSource(), f = this.c.createBiquadFilter(), g = this.c.createGain(); n.buffer = this.noise; f.type = 'bandpass'; f.frequency.value = 2600; f.Q.value = 0.8; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07); n.connect(f).connect(g).connect(this.bus!); n.start(t, (t * 3.7) % 1); n.stop(t + 0.1); };
    while (this.nextT < now + ahead) { const b = this.step++, t = this.nextT; if (fast) { const k = b % 12, bar = Math.floor(b / 12) % 8, root = [0, 0, -2, -2, -4, -4, -3, -3][bar]; if (k === 0 || k === 6 || k === 9) drum(t, k ? 92 : 112, k ? 0.42 : 0.62, 0.26); if (k % 3 === 2) tick(t, 0.07); if (k % 3 !== 1) this.pluck(st(root + (k === 9 ? 4 : k === 5 ? 2 : 0)), t, 0.34); if (k === 0) this.pad([st(root - 7), st(root - 3), st(root)], t, 0.17 * 12, 0.05); const m = [7, _, _, 9, _, 8, 7, _, 6, 7, _, _, 11, _, 10, 9, _, 10, 11, _, 13, 14, _, _][b % 24]; if (m !== null && bar > 1) this.flute(st(m), t, 0.28, 0.06); this.nextT += 0.17; } else { const q = [0, -2, 1, 0][(b >> 3) % 4]; if (b % 8 === 0) this.pad([st(q - 7), st(q - 3), st(q + 1)], t, 4.2, 0.06); if (b % 4 === 0) drum(t, 64, 0.5, 0.5); if (b % 4 === 1) drum(t - 0.18, 58, 0.34, 0.5); if ([0, 3, 7].includes(b % 11)) this.kalimba(st([11, 9, 12, 8, 10][(b * 3) % 5]), t, 0.05); this.nextT += 0.5; } }
  }
}
/** A large soft room, made from fading noise. */
export function makeReverb(c: BaseAudioContext, secs = 3.2) { const n = Math.floor(c.sampleRate * secs), b = c.createBuffer(2, n, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); let lp = 0, s = 7 + ch * 991; for (let i = 0; i < n; i++) { s = (s * 16807) % 2147483647; const t = i / n, k = 0.5 * Math.pow(1 - t, 1.5) + 0.06; lp += ((s / 1073741823.5 - 1) - lp) * k; d[i] = lp * Math.pow(1 - t, 2.6) * Math.min(1, i / 900); } } const v = c.createConvolver(); v.buffer = b; return v; }
