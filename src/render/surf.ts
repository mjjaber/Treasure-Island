import * as THREE from 'three';
/** Surface textures, painted by the graphics card at boot. One array texture, so a whole village is still one draw call. */
export const S = { plain: 0, sand: 1, grass: 2, rock: 3, cliff: 4, dirt: 5, wood: 6, bark: 7, thatch: 8, plaster: 9, stone: 10, cloth: 11, coral: 12, metal: 13, leaf: 14, tile: 15 } as const;
export type Surf = keyof typeof S;
/** How many times each texture repeats per metre, and how shiny it is. Read by the vertex shader. */
export const SURF_GLSL = /* glsl */ `
vec2 surfInfo(float l){ // repeats per metre, gloss
  if(l<.5) return vec2(.35,.04); if(l<1.5) return vec2(.3,.03); if(l<2.5) return vec2(.34,.0); if(l<3.5) return vec2(.28,.06); if(l<4.5) return vec2(.16,.05); if(l<5.5) return vec2(.34,.0);
  if(l<6.5) return vec2(.5,.14); if(l<7.5) return vec2(.55,.0); if(l<8.5) return vec2(.5,.0); if(l<9.5) return vec2(.3,.03); if(l<10.5) return vec2(.38,.06); if(l<11.5) return vec2(1.2,.02);
  if(l<12.5) return vec2(.9,.16); if(l<13.5) return vec2(.8,.6); if(l<14.5) return vec2(.8,.12); return vec2(.5,.16); }`;
const FRAG = /* glsl */ `
precision highp float; uniform float uL,uN; varying vec2 vU;
float h1(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec2 h2(vec2 p){ return vec2(h1(p),h1(p+71.7)); }
// all noise wraps with period P, so every layer tiles
float vn(vec2 u,float P){ u*=P; vec2 i=floor(u),f=fract(u); f=f*f*f*(f*(f*6.-15.)+10.); vec2 a=mod(i,P),b=mod(i+1.,P); return mix(mix(h1(a),h1(vec2(b.x,a.y)),f.x),mix(h1(vec2(a.x,b.y)),h1(b),f.x),f.y); }
float vn2(vec2 u,vec2 P){ u*=P; vec2 i=floor(u),f=fract(u); f=f*f*(3.-2.*f); vec2 a=mod(i,P),b=mod(i+1.,P); return mix(mix(h1(a),h1(vec2(b.x,a.y)),f.x),mix(h1(vec2(a.x,b.y)),h1(b),f.x),f.y); }
float fb(vec2 u,float P){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*vn(u,P); P*=2.; u+=.0; a*=.5; } return s; }
// x: distance to nearest, y: to the edge, z: cell id
vec3 vo(vec2 u,float P){ u*=P; vec2 i=floor(u),f=fract(u); float a=9.,b=9.,id=0.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y),c=mod(i+g,P),o=h2(c)*.86+.07; float d=length(g+o-f); if(d<a){ b=a; a=d; id=h1(c+3.1); } else if(d<b) b=d; } return vec3(a,b-a,id); }
// returns brightness around .5 and height 0..1
vec2 surf(float l,vec2 u){
  if(l<.5){ float n=fb(u,8.); return vec2(.42+n*.17,n); }
  if(l<1.5){ float w=fb(u,4.); float r=sin((u.y*11.+w*1.7+sin(u.x*6.2832)*.25)*6.2832)*.5+.5; r=pow(r,1.4); float g=vn(u,128.); return vec2(.44+r*.05+(g-.5)*.1+(w-.5)*.1+step(.965,h1(floor(u*200.)))*.1,r*.55+g*.25); }
  if(l<2.5){ float a=vn2(u+vec2(fb(u,8.)*.03,0.),vec2(64.,18.)),b=vn2(u.yx+fb(u,6.)*.04,vec2(58.,16.)),c=fb(u,6.); float h=max(a,b*.9); return vec2(.3+h*.24+(c-.5)*.3,h); }
  if(l<3.5){ vec2 q=u+vec2(fb(u,4.),fb(u+.37,4.))*.09; vec3 a=vo(q,5.),b=vo(q+.31,12.); float c=fb(u,10.); float h=smoothstep(0.,.16,a.y)*.5+a.z*.22+smoothstep(0.,.1,b.y)*.16+c*.25; return vec2(.28+h*.25+(c-.5)*.16,h); }
  if(l<4.5){ float c=fb(u,5.); float y=u.y*9.+c*1.5; float st=fract(y),id=h1(vec2(mod(floor(y),9.),4.)); float h=smoothstep(0.,.18,st)*smoothstep(1.,.7,st)*.55+id*.3+fb(u*vec2(1.,1.),16.)*.3; float cr=smoothstep(.0,.05,vo(u+c*.05,4.).y); h*=.55+.45*cr; return vec2(.28+h*.28+(id-.5)*.12,h); }
  if(l<5.5){ vec3 v=vo(u,14.); float c=fb(u,7.),p=step(.6,v.z)*smoothstep(.42,.2,v.x); return vec2(.38+(c-.5)*.24+p*.12,c*.4+p*.6); }
  if(l<6.5){ float pl=floor(u.y*4.),f=fract(u.y*4.); float o=h1(vec2(pl,2.)); float g=vn2(vec2(u.x+o,u.y)+vec2(0.,(fb(u+o,4.)-.5)*.05),vec2(5.,72.)),k=vn2(vec2(u.x+o,u.y),vec2(9.,150.)); float gap=smoothstep(0.,.045,f)*smoothstep(1.,.955,f); float e=abs(fract(u.x+o*.97)-.5); gap*=smoothstep(.0,.006,e); vec2 n=vec2(fract(u.x+o*.97)-.5,(f-.5)*.25); float nail=smoothstep(.014,.008,length(vec2(abs(n.x)-.03,abs(n.y)-.07))); return vec2((.34+g*.17+k*.06+(o-.5)*.12)*mix(.42,1.,gap)*(1.-nail*.5),gap*.7+g*.22+nail*.15); }
  if(l<7.5){ float w=fb(u,5.); float a=vn2(u+vec2(0.,w*.07),vec2(7.,26.)); float r=smoothstep(.25,.6,a); return vec2(.26+r*.26+(w-.5)*.16,r); }
  if(l<8.5){ float row=fract(u.x*4.+vn2(u,vec2(4.,24.))*.5); float a=vn2(u,vec2(7.,110.)),b=vn2(u+.3,vec2(4.,50.)); float h=row*.5+a*.3+b*.25; return vec2(.26+h*.3,h); }
  if(l<9.5){ float c=fb(u,6.),d=vn(u,64.); float cr=smoothstep(.012,.03,vo(u+c*.1,3.).y); return vec2((.43+(c-.5)*.2+(d-.5)*.05)*mix(.86,1.,cr),c*.5+d*.16+cr*.3); }
  if(l<10.5){ vec2 q=u*vec2(4.,8.); q.x+=.5*mod(floor(q.y),2.); vec2 i=floor(q),f=fract(q); i.x=mod(i.x,4.); float id=h1(i+9.); vec2 e=min(f,1.-f)*vec2(1.,.5); float n=fb(u,14.); float m=smoothstep(.02,.085,min(e.x,e.y)+(n-.5)*.05); return vec2(mix(.26,.38+id*.16,m)+(n-.5)*.18,m*.7+n*.3); }
  if(l<11.5){ vec2 q=u*48.; float a=sin(q.x*6.2832)*.5+.5,b=sin(q.y*6.2832)*.5+.5; float w=mod(floor(q.x*2.)+floor(q.y*2.),2.); float h=mix(a,b,w); return vec2(.43+h*.07+(fb(u,6.)-.5)*.12,h); }
  if(l<12.5){ vec3 v=vo(u+(fb(u,5.)-.5)*.06,11.); float h=smoothstep(.5,.0,v.x); float n=vn(u,70.); return vec2(.34+h*.2+(n-.5)*.1,h*.8+n*.2); }
  if(l<13.5){ float a=vn2(u,vec2(3.,120.)),c=fb(u,6.); return vec2(.42+(a-.5)*.1+(c-.5)*.24,.5+(a-.5)*.25+c*.2); }
  if(l<14.5){ vec3 v=vo(u,9.); float c=fb(u,8.); float h=smoothstep(.55,.05,v.x); return vec2(.3+h*.16+v.z*.1+(c-.5)*.16,h); }
  { vec2 q=u*vec2(6.,6.); q.y+=.0; q.x+=.5*mod(floor(q.y),2.); vec2 i=floor(q),f=fract(q); i.x=mod(i.x,6.); float id=h1(i+5.); float r=length(vec2(f.x-.5,(f.y-.35)*.8)); float h=smoothstep(.62,.5,r)*(1.-f.y*.6); return vec2(.26+h*.24+(id-.5)*.14+(fb(u,12.)-.5)*.1,h); }
}
void main(){ vec2 u=vU,e=vec2(1./uN,0.); vec2 a=surf(uL,u); float hx=surf(uL,fract(u+e.xy)).y-surf(uL,fract(u-e.xy+1.)).y, hy=surf(uL,fract(u+e.yx)).y-surf(uL,fract(u-e.yx+1.)).y; vec2 n=clamp(-vec2(hx,hy)*uN*.016,-1.,1.); gl_FragColor=vec4(a.x,a.y,n*.5+.5); }`;
export function makeSurf(r: THREE.WebGLRenderer, size: number) { const g = paintSurf(r, size); for (;;) { const s = g.next(); if (s.done) return s.value; } }
/** The same in steps, one layer at a time. */
export function* paintSurf(r: THREE.WebGLRenderer, size: number): Generator<void, THREE.Texture> {
  const N = 16, rt = new THREE.WebGLArrayRenderTarget(size, size, N, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: Math.min(4, r.capabilities.getMaxAnisotropy()) });
  const m = new THREE.ShaderMaterial({ uniforms: { uL: { value: 0 }, uN: { value: size } }, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 vU; void main(){ vU=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: FRAG });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); const q = new THREE.Mesh(g, m); q.frustumCulled = false; const sc = new THREE.Scene(), cam = new THREE.Camera(); sc.add(q);
  let i = 0; r.compile(sc, cam); try { for (; i < N; i++) { yield; m.uniforms.uL.value = i; rt.texture.generateMipmaps = i === N - 1; r.setRenderTarget(rt, i); r.render(sc, cam); r.setRenderTarget(null); } return rt.texture; } finally { g.dispose(); m.dispose(); if (i < N) rt.dispose(); }
}
