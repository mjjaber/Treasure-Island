/**
 * Battened fan sails. Kept apart from materials.ts because it is a piece of its own; materials.ts pulls it into kind 'sail'.
 *
 * ext  = (u across 0..1, v down 0..1, height of the yard at u, height of the boom at u)
 * ext2 = (type, distance to the stay, 1 for headsails, how far the mast leans back per metre) for cloth (0) and spars (1);
 *        (type, deck x, y, z) for sheets: 2 runs from a batten end to the block, 3 from the block to the deck; uv.y is the lean
 * uSail  = (how far let out 0..1, belly in metres, flutter 0..1, turn of the yard)
 * uSailC = (width, height, phase, direction of a headsail's belly)
 */
export const SAIL_PANELS = 6;
/** Masts lean back above this height. */
export const LEAN0 = 2.9;
export const SAIL_VHEAD = /* glsl */ `attribute vec4 ext,ext2; uniform vec4 uSeed; uniform vec4 uSail; uniform vec4 uSailC; varying vec4 vS; varying float vSn;
void sLean(inout vec3 p,float k){ float d=k*max(p.y-2.9,0.); p.xz+=d*vec2(-sin(uSail.w),cos(uSail.w)); }
float sOpen(float k){ return max(mix(uSail.x,clamp(uSail.x*6.-k,0.,1.),.6),.085); }
/** How far down a point at v hangs once the lower panels have been gathered up. */
float sDrop(float v){ float q=v*6.,s=0.; for(int i=0;i<6;i++){ float k=float(i); s+=clamp(q-k,0.,1.)*sOpen(k); } return s/6.; }
float sOut(float u,float v,float t){
  float k=min(floor(v*6.),5.),f=v*6.-k,e=sOpen(k); float cu=4.*u*(1.-u); cu=cu*(1.1-.35*u); float cv=pow(max(sin(3.14159*v),0.),.6); float puff=4.*f*(1.-f);
  float ph=uSailC.z; float breath=1.+.055*sin(t*.83+ph+u*1.7)+.03*sin(t*1.57+v*3.1+ph);
  float bel=uSail.y*breath*(cu*(.12+.88*cv)+.15*puff*(.35+.65*cu));
  float run=sin(u*9.5-t*7.3+v*5.3+ph)*(.05+.26*u*u)+sin(u*17.-t*11.7-v*3.9)*(.02+.08*u*u); // shakes along the cloth when the wind is not in it
  float ripple=sin(u*13.-t*3.1+v*17.+ph)*.012+sin(v*23.+t*2.3+u*5.)*.01;
  float fold=sqrt(max(0.,1.-e*e))*.3*sin(3.14159*f)*(mod(k,2.)<.5?1.:-1.);
  return -(bel*e+(run*uSail.z+ripple)*e*(.25+.75*puff))*(uSailC.w==0.?1.:uSailC.w)-fold; }
`;
export const SAIL_VERT = /* glsl */ `
  
  #ifndef HI
  c4.rgb*=vec3(.9,.81,.68)*(.8+.28*fract(sin(floor(ext.y*5.99)*7.1+floor(ext.x*3.2)*3.3+uSeed.x*9.)*43.7));
  #endif
  { float u=ext.x,v=ext.y; float H=ext.w-ext.z; vS=vec4(u,v,position.x,position.y); vSn=ext2.w*200.;
  if(ext2.z>.5&&ext2.x<.5){ // headsails roll up round their stay
    float o=max(uSail.x,.04); p.x+=ext2.y*(1.-o); float k=sin(3.14159*v); float s=uSailC.w; p.z=position.z-s*(uSail.y*4.*u*(1.-.6*u)*k*.55*(1.+.05*sin(t*.9))+sin(u*11.-t*8.3+v*6.)*(.02+uSail.z*.12)*u)*o+sin(u*25.)*.07*(1.-o)*step(.01,1.-o); n=normalize(vec3(.35*(u-.35)*uSail.y*s,0.,s>0.?-1.:1.)); }
  else if(ext2.x<1.5){ float d=sDrop(v); p.y+=(d-v)*H; float z0=sOut(u,v,t); p.z+=z0;
    float k=min(floor(v*6.),5.),f=v*6.-k; p.y-=sqrt(max(0.,1.-sOpen(k)*sOpen(k)))*.16*sin(3.14159*f);
    if(ext2.x<.5){ float e=.02; float u1=u<.5?u+e:u-e,v1=min(v+e,1.),v2=max(v-e,0.); vec3 tu=vec3((u1-u)*uSailC.x,0.,sOut(u1,v,t)-z0),tv=vec3(0.,-(sDrop(v1)-sDrop(v2))*uSailC.y,sOut(u,v1,t)-sOut(u,v2,t)); n=normalize(cross(tv,tu))*(u1>u?1.:-1.); } sLean(p,ext2.w); }
  else { // sheets: position = (x of the batten end, how far along, angle round the rope)
    float s=position.y; float mid=mix(ext.z,ext.w,sDrop(.62)); vec3 a=vec3(position.x,mix(ext.z,ext.w,sDrop(v)),sOut(1.,v,t)); sLean(a,uv.y); float c=cos(uSail.w),q=sin(uSail.w); vec3 dk=ext2.yzw; dk.xz=vec2(dk.x*c-dk.z*q,dk.x*q+dk.z*c); vec3 bl=mix(vec3(uSailC.x*.6,mid,0.),dk,.62);
    vec3 A=ext2.x<2.5?a:bl,B=ext2.x<2.5?bl:dk; p=mix(A,B,s); p.y-=sin(s*3.14159)*(.08+.5*(1.-uSail.x)+.2*uSail.z); p.x+=sin(t*1.9+s*3.)*.03*sin(s*3.14159); vec3 o=vec3(cos(position.z),sin(position.z),sin(position.z+.8)); p+=o*(ext2.x<2.5?.014:.022); n=normalize(o); } }
  #ifdef HI
  if(abs(ext2.x-.25)<.05) p=vec3(0.); // close to the eye the patches are painted, see SAIL_FRAG
  #endif`;
export const SAIL_FHEAD = /* glsl */ `varying vec4 vS; varying float vSn; uniform sampler2D uEmb; uniform vec4 uSeed;
#define SEED (uSeed+floor(vSn+.5)*vec4(.137,.291,.223,.317)) // every mast's sail has its own holes and patches
 uniform vec3 uEmbC; uniform vec4 uSail,uEmbP; uniform vec4 uPatA,uPatB;
float sHash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float sBox(vec2 p,vec2 b){ vec2 d=abs(p)-b; return max(d.x,d.y); }`;
/** Shot holes and torn edges, on every ship. Only the cloth is cut, never the spars. */
export const SAIL_CUT = /* glsl */ `if(vT.z>10.5&&vT.z<11.5){ float rg=texture2D(uNoise,vec2(vS.z*.11,vS.w*.83)+SEED.xy).g,f=fract(vS.y*6.); if(vS.x>1.-.05*max(rg-.33,0.)*(4.*f*(1.-f))*3.||vS.x<.03*max(rg-.45,0.)*(4.*f*(1.-f))*3.) discard; if(vS.y>.84&&f>.93+.28*(texture2D(uNoise,vec2(vS.z*.33,.31)+SEED.zw).g-.42)) discard;
  vec2 g=vS.zw/vec2(1.45,1.15),i=floor(g); float h=sHash(i+SEED.xz*77.); if(h>.8){ vec2 c=(fract(g)-.5)*vec2(1.45,1.15)+(vec2(sHash(i+3.),sHash(i+9.))-.5)*.6; if(length(c*vec2(1.,.8))+(texture2D(uNoise,vS.zw*.9).g-.5)*.13<.02+.3*(h-.8)) discard; } }`;
/** Both looks: how much emblem paint is here (emb). */
export const SAIL_EMB = /* glsl */ `float cloth=step(10.5,vT.z)*step(vT.z,11.5); vec2 sq=(vS.zw-uEmbP.xy)/uEmbP.z+.5;
  #ifdef HI
  sq+=(texture2D(uNoise,vS.zw*.17).ba-.5)*.045+(texture2D(uNoise,vS.zw*.9).ba-.5)*.012; // painted by hand, from a ladder
  #endif
  emb=texture2D(uEmb,vec2(clamp(sq.x,0.,1.),clamp(sq.y,0.,1.))).r*.94*cloth*step(.2,uEmbP.z);`;
/** Rich look: paint the pattern per pixel so that its edges stay crisp, then the emblem. */
export const SAIL_ALB = /* glsl */ `if(cloth>.5){ float pan=floor(vS.y*5.9999),pt=uPatA.w; float k=pt<.5?mod(pan,2.)*.55:pt<1.5?mod(pan,2.):pt<2.5?smoothstep(.05,.95,vS.y+.05*sin(vS.x*9.)):0.; if(pt>2.5){ vec2 g=vec2(vS.z*.42,vS.w*.3); vec2 h=abs(fract(vec2(g.x+g.y,g.x-g.y))-.5); k=smoothstep(-.02,.02,(h.x-.25)*(h.y-.25)*8.); } alb=mix(uPatA.rgb,uPatB.rgb,k); }`;
/** Rich look: canvas that has been out in every weather: cloths of different age, stitched seams, batten pockets, other cloth sewn over the holes, tide marks, mildew at the foot; thin places glow when the sun stands behind them. */
export const SAIL_FRAG = /* glsl */ `if(cloth>.5){ vec2 m=vS.zw; float f=fract(vS.y*6.); float px=fwidth(m.x)+fwidth(m.y)+.002; float cu=m.x/.78,seam=abs(fract(cu)-.5)*.78; seam=abs(seam-.39); float s1=1.-smoothstep(.006,.016+px,abs(seam)); float st=step(.45,fract(m.y*11.))*(1.-smoothstep(.004,.01+px,abs(seam-.034)));
    float hem=min(f,1.-f)*1.4; float pocket=1.-smoothstep(.085,.1+px,hem); float edge=1.-smoothstep(.012,.035,min(vS.x,1.-vS.x));
    float dn=texture2D(uNoise,m*.061+SEED.xy).g,dm=texture2D(uNoise,m*.31+.4).g,ds=texture2D(uNoise,vec2(m.x*.9,m.y*.11)+SEED.zw).g,l=dot(alb,vec3(.3,.55,.15)),dye=clamp((max(alb.r,max(alb.g,alb.b))-min(alb.r,min(alb.g,alb.b)))/max(l,.02)-.5,0.,1.);
    // sun and salt: plain cloth goes brown, dyed cloth goes pale
    alb=mix(alb*vec3(.75,.67,.57),mix(alb,vec3(l)*vec3(1.1,1.,.82),.2)*.88,dye); float own=sHash(vec2(floor(cu),SEED.x*9.)); alb*=.84+.24*own; alb*=.72+.56*dm*.5+.28*dn;
    alb=mix(alb,alb*vec3(.62,.5,.36),smoothstep(.5,.66,dn)*.75); float ring=abs(dn-.52)+(dm-.5)*.03; alb*=1.-.3*smoothstep(.014+px*.15,.002,ring); // stains with a brown rim
    alb*=mix(vec3(1.),vec3(.6,.56,.42),smoothstep(.45,.66,ds)*(.25+.6*vS.y)*.8); alb*=mix(vec3(1.),vec3(.50,.47,.36),smoothstep(.72,1.05,vS.y+(dm-.5)*.3)*.75);
    alb*=1.-(s1*.5+st*.3+pocket*.2)*smoothstep(.09,.014,px); alb=mix(alb,alb*vec3(.7,.38,.2),smoothstep(.16,.0,length(vec2((fract(cu)-.5)*.78,hem-.06))+(dm-.5)*.1)*.7); alb*=1.-edge*.4;
    // other cloth, sewn on by somebody with a big needle; never over the emblem
    vec2 pg=m/vec2(1.75,1.35)+SEED.yz*5.,id=floor(pg); float r=sHash(id+SEED.xw*31.),q=fract(r*57.31),open=step(.4,max(abs(sq.x-.5),abs(sq.y-.5))); if(r>.66){ vec2 c=(fract(pg)-.5)*vec2(1.75,1.35)+(vec2(q,fract(q*7.))-.5)*.3; float a=(q-.5)*.9; c=mat2(cos(a),sin(a),-sin(a),cos(a))*c; vec2 hb=vec2(.24+.2*fract(q*13.),.2+.13*fract(q*29.)); float bx=sBox(c,hb)+(dm-.5)*.03,in1=(1.-smoothstep(-.006,.006+px,bx))*open;
      vec3 o=q<.25?vec3(.23,.085,.05):q<.45?vec3(.12,.155,.15):q<.7?vec3(.36,.25,.11):q<.85?mix(vec3(.36,.29,.19),vec3(.27,.085,.05),smoothstep(-.02-px*4.,.02+px*4.,abs(fract(c.y*5.)-.5)-.25)):vec3(.19,.15,.1); alb=mix(alb,o*(.55+.9*dm),in1*.9); alb*=1.-.35*smoothstep(.05,0.,abs(bx))*(1.-in1)*open;
      float stp=(1.-smoothstep(.007,.014+px,abs(bx+.012)))*step(.5,fract((abs(c.x)>hb.x-.03?c.y:c.x)*13.))*open*smoothstep(.06,.02,px); alb=mix(alb,vec3(.5,.42,.29),stp*.8); }
    // the emblem: thick paint brushed on, flaked where the cloth folds
    float worn=mix(.58,1.,smoothstep(.34,.43,texture2D(uNoise,vec2(m.x*.5,m.y*.8)).g*.5+dm*.5))*(1.-.5*s1)*(1.-.35*pocket); emb*=worn; alb=mix(alb,uEmbC*uEmbC*(.55+.6*dm),emb);
    vec2 w=(texture2D(uNoise,vec2(m.x*.16,m.y*.5+m.x*.1)).ba-.5)*1.2+(texture2D(uNoise,m*.6).ba-.5)*.5; n=normalize(mix(n,gn,.55)+vec3(w.x,w.y,0.)*.55); ao*=mix(1.,.8,pocket); trans=mix(.42,.16,emb)*(1.-.5*pocket)*(1.-.5*s1)*(1.15-.5*dn); gloss=0.; }
  else { trans=0.; float a=texture2D(uNoise,vS.zw*vec2(.4,1.1)).g; alb=mix(alb,dot(alb,vec3(.3,.55,.15))*vec3(1.2,1.,.78),.5)*(.35+.6*a); }`;
/** Rags: holes and a frayed lower edge. Only the cloth is cut, never the spars. */
export const SAIL_TORN = /* glsl */ `if(vT.z>10.5&&vT.z<11.5){ float a=texture2D(uNoise,vS.zw*.045+.13).g, b=texture2D(uNoise,vS.zw*.19).g; float rag=a*.7+b*.3; float f=fract(vS.y*6.); if(rag<.36+.1*vS.y*(.5+.5*f)) discard; if(vS.y>.83&&f>.25+1.1*texture2D(uNoise,vec2(vS.z*.23,.31)).g) discard; }`;
