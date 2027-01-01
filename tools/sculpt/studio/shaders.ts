/** Compiles the shaders of people on every quality level, with their shadow casters. Draws nothing: see shaders.mjs. */
import * as THREE from 'three';
import { initMaterials, initTextures, setLook } from '../../../src/render/materials';
import { figureMat } from '../../../src/render/rig';
import { drowned, newSkin, personMat } from '../../../src/render/people/skin';
import { merMat, newFlow } from '../../../src/render/mer/surface';
import { PIECE } from '../../../src/render/people/wreck';
import { NB } from '../../../src/render/bones';
import { TIERS } from '../../../src/render/quality';

const r = new THREE.WebGLRenderer({ canvas: document.getElementById('c') as HTMLCanvasElement }); r.setSize(8, 8, false); initTextures(); initMaterials();
const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(9), 3)); g.setIndex([0, 1, 2]);
const bones = Array.from({ length: NB }, () => new THREE.Matrix4()), tint = { value: new THREE.Color(1, 1, 1) }, ember = { uHeart: { value: new THREE.Color() }, uWreck: { value: new THREE.Vector3() }, uPc: { value: PIECE } };
const kinds: Record<string, THREE.Material> = { person: personMat(bones, tint, newSkin()), drifter: personMat(bones, tint, newSkin(), drowned(ember)), merfolk: merMat(bones, tint, newSkin(), newFlow()), 'stand-in': figureMat(bones, tint) };
const gl = r.getContext(), out: string[] = []; r.debug.onShaderError = (_gl, _p, v, f) => { for (const s of [v, f]) if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) out.push(gl.getShaderInfoLog(s) ?? '?'); if (!out.length) out.push('does not link'); };
(window as unknown as { shaders: () => string[] }).shaders = () => {
  const res: string[] = []; TIERS.forEach((T, t) => { setLook({ hi: T.hi, soft: T.soft, detail: T.detail, nl: T.lights });
    for (const [k, m] of Object.entries(kinds)) for (const [what, q] of [['', m], [', shadow', m.userData.depth as THREE.Material | undefined]] as const) { if (!q) continue; out.length = 0; const s = new THREE.Scene(), o = new THREE.Mesh(g, q); o.frustumCulled = false; s.add(o); r.render(s, new THREE.Camera()); res.push(`${out.length ? 'FAIL' : 'ok  '} level ${t}: ${k}${what}${out.length ? '\n' + out.join('\n') : ''}`); } }); return res;
};
