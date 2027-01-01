import fs from 'fs'; import path from 'path';
import { Seen, Shot, shoot } from './clay';
import { compact, crumbs, Mesh, simplify, skin } from './mesh';
import { blank, field, hollow, paintAt, Part } from './part';
import type { V3 } from './kit';
import { PARTS, SETS, QUALITY } from './sets';
import { Baked, bake, lighter, mend } from './bake';
import { gridShape } from './grid';
import { pack } from './pack';
import { createHash } from 'crypto'; import { serialize, deserialize } from 'v8'; import { createRequire } from 'module'; import { execSync } from 'child_process';
import { TEST_COLOURS } from './palette';

const has = (A: string[], k: string) => { const i = A.indexOf('--' + k); if (i < 0) return false; A.splice(i, 1); return true; }, opt = (A: string[], k: string, d: string) => { const i = A.indexOf('--' + k); return i < 0 ? d : A.splice(i, 2)[1]; };
/** Colour and hollows for a clay picture. */
function seen(p: Part, m: Mesh, color: boolean, ao: boolean): Seen { const f = field(p), n = m.P.length / 3, A = new Float32Array(n).fill(1), C = new Float32Array(n * 3), o = blank(), S = p.slots.map((s) => TEST_COLOURS[p.name + ':' + s] ?? TEST_COLOURS[p.name.split('.')[0] + ':' + s] ?? TEST_COLOURS[s] ?? [0.5, 0.5, 0.5]); for (let i = 0; i < n; i++) { const x = m.P[i * 3], y = m.P[i * 3 + 1], z = m.P[i * 3 + 2], N: V3 = [m.N[i * 3], m.N[i * 3 + 1], m.N[i * 3 + 2]]; if (ao) A[i] = hollow(f, x, y, z, N); paintAt(p, x, y, z, N, o); const a = Math.max(0, 1 - o.b - o.c - o.d); for (let k = 0; k < 3; k++) C[i * 3 + k] = color ? (a * S[0][k] + o.b * (S[1]?.[k] ?? 0) + o.c * (S[2]?.[k] ?? 0) + o.d * (S[3]?.[k] ?? 0)) * o.shade : 0.42; } return { ...m, A, C }; }

export async function main(A: string[], here: string) {
  const cmd = A.shift();
  if (cmd === 'look') {
    const color = has(A, 'color'), low = has(A, 'low'), wire = has(A, 'wire'), cell = +opt(A, 'cell', '0'), at = opt(A, 'at', '').split(',').map(Number), tall = +opt(A, 'tall', '0'), yaw = opt(A, 'yaw', '0,-35,-90').split(',').map(Number), pitch = +opt(A, 'pitch', '0'), size = +opt(A, 'size', '520'), names = A[0].split(','), t0 = Date.now(), M: Seen[] = []; let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (const n of names) { const p = PARTS[n]?.(); if (!p) throw new Error(`no part ${n}; have ${Object.keys(PARTS).join(' ')}`); if (p.grid) { const g = gridShape(p, low), S = p.slots.map((k) => TEST_COLOURS[k] ?? [0.5, 0.5, 0.5]), C = new Float32Array(g.C.flatMap((c) => [0, 1, 2].map((k) => (color ? S.reduce((a, q, i) => a + q[k] * c[i], 0) * Math.min(1.5, c[4]) : 0.42)))); M.push({ ...g.m, C }); for (let i = 0; i < g.m.P.length; i++) { lo[i % 3] = Math.min(lo[i % 3], g.m.P[i]); hi[i % 3] = Math.max(hi[i % 3], g.m.P[i]); } console.log(n, g.m.I.length / 3, 'triangles shown'); continue; } let m = crumbs(skin(low && p.hull ? p.hull : field(p), p.lo, p.hi, cell || p.cell, p.keep), p.loose); const dense = m.I.length / 3; if (low) m = compact({ ...m, I: await simplify(m, p.tris[0], p.focus) }).m; const s = seen(p, m, color, !low); M.push(s); if (p.mirror) { const P = Float32Array.from(m.P as Float32Array, (v, i) => (i % 3 ? v : -v)), N = Float32Array.from(m.N, (v, i) => (i % 3 ? v : -v)), I = Uint32Array.from(m.I); for (let i = 0; i < I.length; i += 3) { const q = I[i]; I[i] = I[i + 1]; I[i + 1] = q; } M.push({ ...s, P, N, I }); } lo = lo.map((v, i) => Math.min(v, p.lo[i])); hi = hi.map((v, i) => Math.max(v, p.hi[i])); console.log(n, dense, 'dense triangles,', m.I.length / 3, 'shown,', Date.now() - t0, 'ms'); }
    const c: V3 = at.length === 3 ? (at as V3) : [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2], T = tall || (hi[1] - lo[1]) * 1.05; shoot(A[1] ?? '/tmp/look.png', M, yaw.map((y): Shot => ({ yaw: y, pitch, at: c, tall: T, dist: Math.max(70, T * 3) })), size, wire);
  }
  if (cmd === 'bake' || cmd === 'pack' || cmd === 'all') {
    const name = A.shift() ?? '', set = SETS[name]; if (!set) throw new Error(`no set ${name}; have ${Object.keys(SETS).join(' ')}`); const only = A[0]?.split(','), dir = path.join(here, '.cache'), file = (n: string) => path.join(dir, `${n}.part`);
    if (cmd !== 'pack') for (const n of set.flat()) { if (only && !only.includes(n)) continue; const b = await bake(PARTS[n](), (s) => console.log(s)); fs.writeFileSync(file(n), serialize(b)); }
    if (cmd !== 'bake') {
      const L: { p: Part; b: Baked }[][] = []; for (const g of set) { const o: { p: Part; b: Baked }[] = []; for (const n of g) { if (!fs.existsSync(file(n))) throw new Error(`bake ${n} first`); const p = PARTS[n](), b = deserialize(fs.readFileSync(file(n))) as Baked; if (!b.hand && !b.bind && !p.grid && !p.sheet) b.lod = await lighter(p, b.flat); const k = mend(p, b); if (k) console.log(`  ${n}: ${k} corners turned the right way`); o.push({ p, b }); } L.push(o); }
      const P = pack(name, L); P.pictures.forEach((q, i) => fs.writeFileSync(path.join(dir, `${name}-${i}.png`), q.png)); const bin = P.bin(await webp(P.pictures.map((q, i) => ({ png: q.png, quality: QUALITY[name]?.q ?? q.quality, size: (QUALITY[name]?.size ?? 1024) >> (i & 1) })))), to = path.resolve(here, '../../src/render/people', `${name}.bin`); fs.writeFileSync(to, bin); console.log(P.note + `${to}: ${(bin.length / 1024).toFixed(0)} kB, ${createHash('md5').update(bin).digest('hex').slice(0, 8)}`); }
  }
}

/** Chromium makes the WebP pictures; Node cannot. */
async function webp(P: { png: Buffer; quality: number; size: number }[]): Promise<Buffer[]> {
  const q = createRequire(import.meta.url); let pw: any; try { pw = q('playwright'); } catch { pw = createRequire(execSync('npm root -g').toString().trim() + '/x.js')('playwright'); } const b = await pw.chromium.launch(), p = await b.newPage(), out: Buffer[] = [];
  for (const i of P) out.push(Buffer.from(await p.evaluate(async ([s, quality, size]: [string, number, number]) => { const g = globalThis as any, im = await g.createImageBitmap(await (await fetch('data:image/png;base64,' + s)).blob(), { colorSpaceConversion: 'none' }), h = im.width / 2, c = new g.OffscreenCanvas(size * 2, size * 2), x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1]]) x.drawImage(im, u * h, v * h, h, h, u * size, v * size, size, size); const d = new Uint8Array(await (await c.convertToBlob({ type: 'image/webp', quality })).arrayBuffer()); let t = ''; for (let k = 0; k < d.length; k += 8192) t += String.fromCharCode(...d.subarray(k, k + 8192)); return btoa(t); }, [i.png.toString('base64'), i.quality, i.size]), 'base64'));
  await b.close(); return out; }
