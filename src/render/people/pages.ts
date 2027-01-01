import * as THREE from 'three';
import { MAGIC, PartData, readBlock } from './format';
import coatsUrl from './coats.bin?url';
import sailorUrl from './sailor.bin?url';
import wearUrl from './wear.bin?url';

/**
 * Loads baked people and keeps their texture pages.
 *
 * All sets share two texture arrays (relief and paint, one layer per page), so a head from one set, a hat from another and
 * boots from a third are still drawn in one go. Files are only fetched when somebody needs them, after the first screen.
 */
const FILES: Record<string, string> = { sailor: sailorUrl, wear: wearUrl, coats: coatsUrl };
export type SetName = keyof typeof FILES;
/** Every file there is (for the studio). */
export const ALL: SetName[] = Object.keys(FILES);
interface Loaded { base: number; pages: number; parts: Map<string, PartData>; pictures: Blob[]; /** its pages are painted */ done?: boolean; }
const sets = new Map<string, Loaded>(), asked = new Map<string, Promise<void>>(), waiting = new Set<() => void>(); let pages = 0;
/** Shared uniforms: relief (normal x, y, hollows, gloss) and paint (shares of colours 2, 3, 4, shade). */
export const PAGES = { uRelief: { value: null as THREE.Texture | null }, uPaint: { value: null as THREE.Texture | null } };
let gl: THREE.WebGLRenderer | null = null, size = 1024, aniso = 4, dirty = 0; const targets: THREE.WebGLArrayRenderTarget[] = [];

/** The page size for a quality level. Call at the start and whenever the level changes. */
export function setPages(r: THREE.WebGLRenderer, tier: number) { const s = tier >= 2 ? 1024 : tier === 1 ? 512 : 0, first = !gl; gl = r; aniso = tier >= 2 ? 4 : 1; if (s === size && !first) return; size = s; if (pages) void compose(); }
/** Asks for a set; `then` runs once it can be drawn (at once if it is there already). */
export function want(name: SetName, then?: () => void) { if (ready(name)) { then?.(); return; } if (then) waiting.add(then); if (!asked.has(name)) asked.set(name, load(name).catch((e) => { console.warn('people:', name, e); setTimeout(() => { asked.delete(name); if (waiting.size) want(name); }, 15000); /* no network: everybody stays a stand-in, and we ask again later */ })); }
export const ready = (name: SetName) => !!sets.get(name)?.done;
/** Asks for several sets; `then` may run a few times before all of them are there, so it has to check `ready` itself. */
export function wantAll(names: SetName[], then: () => void) { const left = names.filter((n) => !ready(n)); if (!left.length) then(); for (const n of left) want(n, then); }
/** Forget a wish from `want`. */
export const unwant = (then: () => void) => waiting.delete(then);
/** A part and the page it is painted on. */
export function part(name: string): { d: PartData; page: number } | null { for (const s of sets.values()) { const d = s.parts.get(name); if (d) return { d, page: s.base + d.page }; } return null; }

async function inflate(b: Uint8Array): Promise<Uint8Array> { if (typeof DecompressionStream !== 'undefined') try { return new Uint8Array(await new Response(new Blob([b as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()); } catch { /* old Safari knows no raw streams */ } return (await import('three/examples/jsm/libs/fflate.module.js')).inflateSync(b); }
async function load(name: SetName) {
  while (!gl) await new Promise((q) => setTimeout(q, 50)); await new Promise((q) => setTimeout(q, 400)); // the first screen goes first
  const r = await fetch(FILES[name]); if (!r.ok) throw new Error(String(r.status)); const b = new Uint8Array(await r.arrayBuffer()), v = new DataView(b.buffer); if (v.getUint32(0, true) !== MAGIC) throw new Error('not a people file');
  const z = v.getUint32(4, true), n = v.getUint32(8, true); let at = 12 + n * 4; const block = await inflate(b.subarray(at, at + z)); at += z; const pictures: Blob[] = []; for (let i = 0; i < n; i++) { const l = v.getUint32(12 + i * 4, true); pictures.push(new Blob([b.subarray(at, at + l)], { type: 'image/webp' })); at += l; }
  const { head, parts } = readBlock(block), s: Loaded = { base: pages, pages: head.pages, parts: new Map(parts.map((p) => [p.name, p])), pictures }; pages += head.pages; sets.set(name, s); await compose();
}
const bitmap = (b: Blob) => createImageBitmap(b, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }).catch(() => createImageBitmap(b));

/** Paints all pictures into the texture arrays: four grey tiles become the four channels of a page. */
async function compose() {
  const job = ++dirty, list = [...sets.values()], px: { im: ImageBitmap; page: number; k: number }[] = []; for (const s of list) for (let i = 0; i < s.pictures.length; i++) { const k = i & 1; if (!k && !size) continue; px.push({ im: await bitmap(s.pictures[i]), page: s.base + (i >> 1), k }); if (job !== dirty) return; }
  const r = gl!, make = (n: number) => new THREE.WebGLArrayRenderTarget(n, n, Math.max(1, pages), { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: Math.min(aniso, r.capabilities.getMaxAnisotropy()) }), out = [size ? make(size) : null, make(512)];
  const m = new THREE.ShaderMaterial({ uniforms: { uT: { value: null } }, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 vU; void main(){ vU=position.xy*.25+.25; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'varying vec2 vU; uniform sampler2D uT; void main(){ gl_FragColor=vec4(texture2D(uT,vU).r,texture2D(uT,vU+vec2(.5,0.)).r,texture2D(uT,vU+vec2(0.,.5)).r,texture2D(uT,vU+.5).r); }' });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); const q = new THREE.Mesh(g, m); q.frustumCulled = false; const sc = new THREE.Scene(), cam = new THREE.Camera(), old = r.getRenderTarget(), auto = r.autoClear; sc.add(q); r.autoClear = false; px.sort((a, b) => a.k - b.k);
  px.forEach((p, i) => { const t = new THREE.Texture(p.im as never); t.format = THREE.RedFormat; t.flipY = false; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; m.uniforms.uT.value = t; const o = out[p.k]!; o.texture.generateMipmaps = i === px.length - 1 || px[i + 1].k !== p.k; r.setRenderTarget(o, p.page); r.render(sc, cam); t.dispose(); p.im.close(); });
  r.setRenderTarget(old); r.autoClear = auto; g.dispose(); m.dispose(); for (const o of targets.splice(0)) o.dispose(); for (const o of out) if (o) targets.push(o); PAGES.uRelief.value = out[0]?.texture ?? out[1]!.texture; PAGES.uPaint.value = out[1]!.texture; for (const s of list) s.done = true; const go = [...waiting]; waiting.clear(); for (const f of go) f();
}
