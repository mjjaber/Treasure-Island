import * as THREE from 'three';
import { MAGIC, PartData, readBlock } from './format';
import coatsUrl from './coats.bin?url';
import merUrl from './mer.bin?url';
import drifterUrl from './drifter.bin?url';
import folkUrl from './folk.bin?url';
import headsUrl from './heads.bin?url';
import wearUrl from './wear.bin?url';

/**
 * Loads baked people and keeps their texture pages.
 *
 * All sets share two texture arrays (relief and paint, one layer per page), so a head from one set, a hat from another and
 * boots from a third are still drawn in one go. Files are only fetched when somebody needs them, after the first screen.
 */
const FILES: Record<string, string> = { heads: headsUrl, drifter: drifterUrl, folk: folkUrl, mer: merUrl, wear: wearUrl, coats: coatsUrl };
export type SetName = keyof typeof FILES;
/** Every file there is (for the studio). */
export const ALL: SetName[] = Object.keys(FILES);
interface Loaded { name: string; /** number of its first page: stays the same for ever, meshes remember it */ base: number; pages: number; parts: Map<string, PartData>; pictures: Blob[]; /** its pages are painted */ done?: boolean; /** when somebody last wore something of it */ used: number; }
const sets = new Map<string, Loaded>(), asked = new Map<string, Promise<void>>(), waiting = new Set<() => void>(); let pages = 0;
/**
 * Shared uniforms: relief (normal x, y, hollows, gloss), paint (shares of colours 2, 3, 4, shade) and the layer of each page.
 * The crew and the villages keep their layers. Drifters and Reefborn are guests: whoever has not been seen for longest makes
 * room for the other, so the arrays never have to grow past what a phone can hold.
 */
export const PAGES = { uRelief: { value: null as THREE.Texture | null }, uPaint: { value: null as THREE.Texture | null }, uLayer: { value: new Array<number>(16).fill(0) } };
const ROOM = 8, GUESTS = new Set(['drifter', 'mer']);
/** Texels along a page for relief and paint, by quality level. Level 2 is for phones: 8 pages are 36 MB there, 14 MB at level 1, 11 MB at level 0. */
const SIZES = [[0, 512], [512, 256], [768, 512], [1024, 512]];
let gl: THREE.WebGLRenderer | null = null, tier = -1, room = ROOM; const targets: (THREE.WebGLArrayRenderTarget | null)[] = [null, null]; let free: number[] = [];

/** The page size for a quality level. Call at the start and whenever the level changes. */
export function setPages(r: THREE.WebGLRenderer, t: number) { gl = r; if (t === tier) return; const old = tier < 0 ? [] : SIZES[tier]; tier = t; if (SIZES[t].every((v, i) => v === old[i])) return; if (pages) void line(() => remake(room)); }
/** Asks for a set; `then` runs once it can be drawn (at once if it is there already). */
export function want(name: SetName, then?: () => void) { if (ready(name)) { then?.(); return; } if (then) waiting.add(then); if (sets.has(name)) seen([name]); else if (!asked.has(name)) asked.set(name, load(name).catch((e) => { console.warn('people:', name, e); setTimeout(() => { asked.delete(name); if (waiting.size) want(name); }, 15000); /* no network: everybody stays a stand-in, and we ask again later */ })); }
export const ready = (name: SetName) => !!sets.get(name)?.done;
/** Forget a wish from `want`. */
export const unwant = (then: () => void) => waiting.delete(then);
/** A part and the page it is painted on. */
export function part(name: string): { d: PartData; page: number } | null { for (const s of sets.values()) { const d = s.parts.get(name); if (d) return { d, page: s.base + d.page }; } return null; }

async function inflate(b: Uint8Array): Promise<Uint8Array> { if (typeof DecompressionStream !== 'undefined') try { return new Uint8Array(await new Response(new Blob([b as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()); } catch { /* old Safari knows no raw streams */ } return (await import('three/examples/jsm/libs/fflate.module.js')).inflateSync(b); }
async function load(name: SetName) {
  while (!gl) await new Promise((q) => setTimeout(q, 50)); await new Promise((q) => setTimeout(q, 400)); // the first screen goes first
  const there = sets.get(name); if (there) return line(() => show(there));
  const r = await fetch(FILES[name]); if (!r.ok) throw new Error(String(r.status)); const b = new Uint8Array(await r.arrayBuffer()), v = new DataView(b.buffer); if (v.getUint32(0, true) !== MAGIC) throw new Error('not a people file');
  const z = v.getUint32(4, true), n = v.getUint32(8, true); let at = 12 + n * 4; const block = await inflate(b.subarray(at, at + z)); at += z; const pictures: Blob[] = []; for (let i = 0; i < n; i++) { const l = v.getUint32(12 + i * 4, true); pictures.push(new Blob([b.subarray(at, at + l)], { type: 'image/webp' })); at += l; }
  const { head, parts } = readBlock(block), s: Loaded = { name, base: pages, pages: head.pages, parts: new Map(parts.map((p) => [p.name, p])), pictures, used: performance.now() }; pages += head.pages; sets.set(name, s); await line(() => show(s));
}
/** Somebody wears things of these sets right now. False while one of them has no layers: it is then painted again. */
export function seen(names: SetName[]) { let all = true; for (const n of names) { const s = sets.get(n); if (!s) continue; s.used = performance.now(); if (!s.done) { all = false; if (!coming.has(n)) { coming.add(n); void line(() => show(s)).finally(() => coming.delete(n)); } } } return all; }
const coming = new Set<string>(); let tail: Promise<unknown> = Promise.resolve();
/** One painter at a time. */
const line = (f: () => Promise<void>) => { const p = tail.then(f); tail = p.catch((e) => console.warn('people:', e)); return p; };
const bitmap = (b: Blob) => createImageBitmap(b, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }).catch(() => createImageBitmap(b));

const array = (n: number) => new THREE.WebGLArrayRenderTarget(n, n, room, { depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: tier >= 2 ? Math.min(4, gl!.capabilities.getMaxAnisotropy()) : 1 });
/** New arrays, and everything that had a place gets one again. The old ones stay in use until the new ones are painted. */
async function remake(n: number) {
  room = n; const t = tier, old = [...targets], list = [...sets.values()].filter((s) => s.done), fresh = SIZES[t].map((k) => (k ? array(k) : null)), L = PAGES.uLayer.value.slice(); let at = 0; for (const s of list) { await paint(s, at, fresh, s === list[list.length - 1]); for (let i = 0; i < s.pages; i++) L[s.base + i] = at + i; at += s.pages; }
  targets[0] = fresh[0]; targets[1] = fresh[1]; PAGES.uRelief.value = (fresh[0] ?? fresh[1])!.texture; PAGES.uPaint.value = fresh[1]!.texture; PAGES.uLayer.value.splice(0, 16, ...L); free = Array.from({ length: n - at }, (_, i) => at + i); for (const o of old) o?.dispose(); if (t !== tier) await remake(n);
}
/** Finds layers for a set and paints it. */
async function show(s: Loaded) {
  if (s.done) return; if (!targets[1]) await remake(room);
  while (free.length < s.pages) { // guests go, the one not seen for longest first; if all of them are still around, the arrays grow after all
    const g = [...sets.values()].filter((q) => q.done && GUESTS.has(q.name) && performance.now() - q.used > 4000).sort((a, b) => a.used - b.used)[0]; if (!g) { await remake(room + s.pages - free.length); break; }
    g.done = false; for (let i = 0; i < g.pages; i++) free.push(PAGES.uLayer.value[g.base + i]); }
  free.sort((a, b) => a - b); const at = free.find((v, i) => s.pages === 1 || free[i + s.pages - 1] === v + s.pages - 1); if (at === undefined) { await remake(room); return show(s); } free = free.filter((v) => v < at || v >= at + s.pages);
  const t = tier; await paint(s, at, targets, true); for (let i = 0; i < s.pages; i++) PAGES.uLayer.value[s.base + i] = at + i; s.done = true; if (t !== tier) await remake(room); const go = [...waiting]; waiting.clear(); for (const f of go) f();
}
const PAINT_V = 'varying vec2 vU; void main(){ vU=position.xy*.25+.25; gl_Position=vec4(position.xy,0.,1.); }';
/** Four grey tiles of a picture become the four channels of a page. Four looks per texel: the arrays are often smaller than the pictures. */
const PAINT_F = 'varying vec2 vU; uniform sampler2D uT; uniform float uS; float g(vec2 o){ vec2 a=o+clamp(vU,vec2(uS),vec2(.5-uS)); return .25*(texture2D(uT,a+vec2(-uS,-uS)*.5).r+texture2D(uT,a+vec2(uS,-uS)*.5).r+texture2D(uT,a+vec2(-uS,uS)*.5).r+texture2D(uT,a+vec2(uS,uS)*.5).r); } void main(){ gl_FragColor=vec4(g(vec2(0.)),g(vec2(.5,0.)),g(vec2(0.,.5)),g(vec2(.5))); }';
/** One picture after the other: unpacked they are large, and each costs a few milliseconds. */
async function paint(s: Loaded, at: number, to: (THREE.WebGLArrayRenderTarget | null)[], last: boolean) {
  const r = gl!, m = new THREE.ShaderMaterial({ uniforms: { uT: { value: null }, uS: { value: 0 } }, depthTest: false, depthWrite: false, vertexShader: PAINT_V, fragmentShader: PAINT_F }), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); const q = new THREE.Mesh(g, m), sc = new THREE.Scene(), cam = new THREE.Camera(); q.frustumCulled = false; sc.add(q);
  for (const k of [0, 1]) { const o = to[k]; if (!o) continue; for (let i = 0; i < s.pages; i++) {
    const im = await bitmap(s.pictures[i * 2 + k]), t = new THREE.Texture(im as never), old = r.getRenderTarget(), auto = r.autoClear; t.format = THREE.RedFormat; t.flipY = false; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; m.uniforms.uT.value = t; m.uniforms.uS.value = 0.25 / o.width;
    o.texture.generateMipmaps = last && i === s.pages - 1; r.autoClear = false; r.setRenderTarget(o, at + i); r.render(sc, cam); r.setRenderTarget(old); r.autoClear = auto; t.dispose(); im.close(); } }
  g.dispose(); m.dispose();
}
