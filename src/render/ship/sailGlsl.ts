/**
 * Battened fan sails. Kept apart from materials.ts because it is a piece of its own; materials.ts pulls it into kind 'sail'.
 *
 * ext  = (u across 0..1, v down 0..1, height of the yard at u, height of the boom at u)
 * ext2 = (type, distance to the stay, 1 for headsails, -) for cloth (0) and spars (1);
 *        (type, deck x, y, z) for sheets: 2 runs from a batten end to the block, 3 from the block to the deck
 * uSail  = (how far let out 0..1, belly in metres, flutter 0..1, turn of the yard)
 * uSailC = (width, height, phase, direction of a headsail's belly)
 */
export const SAIL_PANELS = 6;
export const SAIL_VHEAD = /* glsl */ `attribute vec4 ext,ext2; uniform vec4 uSail; uniform vec4 uSailC; varying vec4 vS;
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
  { float u=ext.x,v=ext.y; float H=ext.w-ext.z; vS=vec4(u,v,position.x,position.y);
  if(ext2.z>.5&&ext2.x<.5){ // headsails roll up round their stay
    float o=max(uSail.x,.04); p.x+=ext2.y*(1.-o); float k=sin(3.14159*v); float s=uSailC.w; p.z=-s*(uSail.y*4.*u*(1.-.6*u)*k*.55*(1.+.05*sin(t*.9))+sin(u*11.-t*8.3+v*6.)*(.02+uSail.z*.12)*u)*o+sin(u*25.)*.07*(1.-o)*step(.01,1.-o); n=normalize(vec3(.35*(u-.35)*uSail.y*s,0.,s>0.?-1.:1.)); }
  else if(ext2.x<1.5){ float d=sDrop(v); p.y+=(d-v)*H; float z0=sOut(u,v,t); p.z+=z0;
    float k=min(floor(v*6.),5.),f=v*6.-k; p.y-=sqrt(max(0.,1.-sOpen(k)*sOpen(k)))*.16*sin(3.14159*f);
    if(ext2.x<.5){ float e=.02; float u1=u<.5?u+e:u-e,v1=min(v+e,1.),v2=max(v-e,0.); vec3 tu=vec3((u1-u)*uSailC.x,0.,sOut(u1,v,t)-z0),tv=vec3(0.,-(sDrop(v1)-sDrop(v2))*uSailC.y,sOut(u,v1,t)-sOut(u,v2,t)); n=normalize(cross(tv,tu))*(u1>u?1.:-1.); } }
  else { // sheets: position = (x of the batten end, how far along, angle round the rope)
    float s=position.y; float mid=mix(ext.z,ext.w,sDrop(.62)); vec3 a=vec3(position.x,mix(ext.z,ext.w,sDrop(v)),sOut(1.,v,t)); float c=cos(uSail.w),q=sin(uSail.w); vec3 dk=ext2.yzw; dk.xz=vec2(dk.x*c-dk.z*q,dk.x*q+dk.z*c); vec3 bl=mix(vec3(uSailC.x*.6,mid,0.),dk,.62);
    vec3 A=ext2.x<2.5?a:bl,B=ext2.x<2.5?bl:dk; p=mix(A,B,s); p.y-=sin(s*3.14159)*(.08+.5*(1.-uSail.x)+.2*uSail.z); p.x+=sin(t*1.9+s*3.)*.03*sin(s*3.14159); vec3 o=vec3(cos(position.z),sin(position.z),sin(position.z+.8)); p+=o*(ext2.x<2.5?.014:.022); n=normalize(o); } }`;
export const SAIL_FHEAD = /* glsl */ `varying vec4 vS; uniform sampler2D uEmb; uniform vec3 uEmbC; uniform vec4 uSail,uEmbP; uniform vec4 uPatA,uPatB;
float sBox(vec2 p,vec2 b){ vec2 d=abs(p)-b; return max(d.x,d.y); }`;
/** Both looks: how much emblem paint is here (emb). */
export const SAIL_EMB = /* glsl */ `float cloth=step(10.5,vT.z)*step(vT.z,11.5); vec2 sq=(vS.zw-uEmbP.xy)/uEmbP.z+.5; emb=texture2D(uEmb,vec2(clamp(sq.x,0.,1.),clamp(sq.y,0.,1.))).r*.94*cloth*step(.2,uEmbP.z);`;
/** Rich look: paint the pattern per pixel so that its edges stay crisp, then the emblem. */
export const SAIL_ALB = /* glsl */ `if(cloth>.5){ float pan=floor(vS.y*5.9999),pt=uPatA.w; float k=pt<.5?mod(pan,2.)*.55:pt<1.5?mod(pan,2.):pt<2.5?smoothstep(.05,.95,vS.y+.05*sin(vS.x*9.)):0.; if(pt>2.5){ vec2 g=vec2(vS.z*.42,vS.w*.3); vec2 h=abs(fract(vec2(g.x+g.y,g.x-g.y))-.5); k=smoothstep(-.02,.02,(h.x-.25)*(h.y-.25)*8.); } alb=mix(uPatA.rgb,uPatB.rgb,k); }
  alb=mix(alb,uEmbC*uEmbC,emb);`;
/** Rich look: seams, stitches, batten pockets, patches, old stains; thin cloth glows when the sun stands behind it. */
export const SAIL_FRAG = /* glsl */ `if(cloth>.5){ vec2 m=vS.zw; float f=fract(vS.y*6.); float px=fwidth(m.x)+fwidth(m.y)+.002; float seam=abs(fract(m.x/.78)-.5)*.78; seam=abs(seam-.39); float s1=1.-smoothstep(.005,.012+px,abs(seam)); float st=step(.45,fract(m.y*13.))*(1.-smoothstep(.004,.009+px,abs(seam-.032)));
    float hem=min(f,1.-f)*1.4; float pocket=1.-smoothstep(.085,.1+px,hem); float edge=1.-smoothstep(.012,.03,min(vS.x,1.-vS.x));
    float dn=texture2D(uNoise,m*.07).g,dm=texture2D(uNoise,m*.31+.4).g; float line=(s1*.3+st*.2+pocket*.1)*smoothstep(.07,.012,px); alb*=1.-line; alb*=mix(vec3(1.),vec3(.95,.9,.81),smoothstep(.45,.7,dn)*.6+.25*vS.y); alb*=.98+.14*dm; alb*=1.-edge*.25;
    // patches sewn on by somebody who had other cloth at hand
    vec2 pg=m/vec2(1.9,1.35); vec2 id=floor(pg); float r=fract(sin(dot(id,vec2(12.99,78.23))+uSail.w*0.)*43758.5); if(r>.83){ vec2 c=(fract(pg)-.5)*vec2(1.9,1.35)+vec2(r-.9,.9-r)*2.; float a=(r-.9)*3.; c=mat2(cos(a),sin(a),-sin(a),cos(a))*c; float bx=sBox(c,vec2(.3,.24)); float in1=1.-smoothstep(-.01,.01+px,bx); alb=mix(alb,alb*vec3(.86,.8,.7)+.015,in1); float stp=(1.-smoothstep(.008,.014+px,abs(bx+.03)))*step(.45,fract((c.x+c.y)*9.)); alb*=1.-stp*.4*smoothstep(.06,.02,px); }
    vec2 w=(texture2D(uNoise,vec2(m.x*.16,m.y*.5+m.x*.1)).ba-.5)*1.1; n=normalize(n+gn.zxy*0.+vec3(w.x,w.y,0.)*.55); ao*=mix(1.,.8,pocket); trans=mix(.5,.22,emb)*(1.-.45*pocket)*(1.-.5*s1); alb*=.86; gloss=0.; } else { trans=0.; }`;
/** Rags: holes and a frayed lower edge. Only the cloth is cut, never the spars. */
export const SAIL_TORN = /* glsl */ `if(vT.z>10.5&&vT.z<11.5){ float a=texture2D(uNoise,vS.zw*.045+.13).g, b=texture2D(uNoise,vS.zw*.19).g; float rag=a*.7+b*.3; float f=fract(vS.y*6.); if(rag<.36+.1*vS.y*(.5+.5*f)) discard; if(vS.y>.83&&f>.25+1.1*texture2D(uNoise,vec2(vS.z*.23,.31)).g) discard; }`;
