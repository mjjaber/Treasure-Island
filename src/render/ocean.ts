import * as THREE from 'three';
import { G, HULL_GLSL, LIGHT_GLSL, rawMat, setSeaUniforms, SHADE_GLSL } from './materials';
import { MAP_HALF } from '../world/world';
import { MEAN, NW, SEA_GLSL as WAVES_GLSL } from '../world/waves';
import { makeShoreTex, SHORE_GLSL, TIDE_GLSL } from './shore';
import { makeWaterTex } from './watertex';
import { CLOUDY_SKY_GLSL, CLOUDY_SKY_U, SKY_U } from './sky';
import { foam } from './foam';
import { Rng } from '../core/rng';

const N = NW;
/** Ripple layers: metres per tile, turn (radians), drift direction and speed (m/s). The last one is the slow drift of foam. */
const LAYERS: [number, number, number, number][] = [[17.3, 0.65, 0.5, 1.15], [5.1, -0.9, -0.5, 0.62], [1.57, 0.25, 1.9, 0.36], [7.9, 0, 1.1, 0.12]];

/** Uniforms and helpers used on both sides. */
const SEA_GLSL = /* glsl */ `
${WAVES_GLSL}${SHORE_GLSL}${TIDE_GLSL}
/** How far the surf lifts the waterline just here, in metres. */
float surfLift(vec2 xz,float dep){ float k=smoothstep(1.5,.1,dep); return k<=0.?0.:k*(swash(beat(xz,uFogP.w)).x*RUNUP-.06); }
`;

const VERT = /* glsl */ `
uniform sampler2D uMap;
/** vG: slope of the everyday swell. vQ: height, strength of the swell, how near to a crest (1 = breaking). vB: storm wave: slope, height, strength. */
varying vec3 vW; varying vec2 vG; varying vec4 vF,vB; varying vec3 vQ; varying vec3 vH0,vH1;
#ifndef HI
varying vec4 vS;
#else
varying vec2 vC; uniform sampler2D uNoise;
#endif
void main(){
  vec3 wp=(modelMatrix*vec4(position,1.)).xyz; float dist=length(position.xz);
  float dep=24.-texture2D(uMap,wp.xz*${(0.5 / MAP_HALF).toFixed(9)}+.5).r*32.;
  // the same sums as waveHeight() in world/waves.ts, because ships and swimmers float on them
  float r=rageAt(wp.xz),amp=calmAt(wp.xz,dep,r); vec3 big=giantsAt(wp.xz,r,dist),sw=swellAt(wp.xz,dist)*amp; float h=sw.x+big.x; vec4 s=shoreAt(wp.xz);
  // at the beach the sheet follows the surf, a hand above it: the fragment shader draws the exact edge
  wp.y=h+(surfLift(wp.xz,s.x)+.07*smoothstep(.7,.05,s.x))*(1.-smoothstep(70.,150.,dist))+position.y;
  vG=sw.yz; vB=vec4(big.yz,big.x,r); vQ=vec3(h,amp,mix(sw.x/max(amp*3.2,.1),big.x/9.,min(r*1.6,1.))); vW=wp; vF=fogAt(wp);
  #ifndef HI
  vS=s;
  #else
  { vec2 u=(wp.xz-uCloud.xy)*.00115; float k=textureLod(uNoise,u,1.).g*.65+textureLod(uNoise,u*2.3+.37,2.).g*.35; vC=vec2(1.-uFogP.y*smoothstep(.62-uCloud.z*.28,.78-uCloud.z*.2,k),textureLod(uNoise,wp.xz*.0041+vec2(uFogP.w*.0016,uFogP.w*.0011),2.).g); }
  #endif
  vH0=(uHI[0]*vec4(wp,1.)).xyz; vH1=(uHI[1]*vec4(wp,1.)).xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
  gl_Position.z=max(gl_Position.z,-gl_Position.w*.9995); // with the eye at the waterline the near plane would cut a hole into the sheet: keep what is closer than that
}`;

/** Shared by both looks: the ship-shaped hole, the painted foam map. */
const FRAG_HEAD = /* glsl */ `
uniform vec4 uInk,uFn,uFf,uStill; uniform sampler2D uFoam; uniform vec4 uOff[2]; uniform float uPix;
varying vec3 vW; varying vec2 vG; varying vec4 vF,vB; varying vec3 vQ; varying vec3 vH0,vH1;
/** What ships, rocks and splashes painted here: sharp half near by, coarse half further out. */
vec4 stirred(vec2 p){
  if(uFn.w<.5) return vec4(0.); vec2 a=(p-uFn.xy)/uFn.z,b=(p-uFf.xy)/uFf.z; float m=max(abs(a.x),abs(a.y)),q=max(abs(b.x),abs(b.y)); if(q>=1.) return vec4(0.);
  return m<.98?texture2D(uFoam,vec2(a.x*.25+.25,a.y*.5+.5)):texture2D(uFoam,vec2(b.x*.25+.75,b.y*.5+.5))*smoothstep(1.,.8,q); }
/** No surf and hardly a ripple, 0..1: a lagoon that holds its breath. */
float stillAt(vec2 p){ return uStill.w*smoothstep(uStill.z,uStill.z*.86,distance(p,uStill.xy)); }
float inkAt(vec2 p){ return uInk.w*(1.-smoothstep(uInk.z*.55,uInk.z,length(p-uInk.xy))); }
`;

/** The sea with a graphics card. */
const FRAG_HI = SHADE_GLSL + /* glsl */ `
const mat2 R1=mat2(${rot(LAYERS[0][1])}),R2=mat2(${rot(LAYERS[1][1])}),R3=mat2(${rot(LAYERS[2][1])});
uniform float uRain; varying vec2 vC; // cloud shadow as in cloudLit(), wind patches: both are broad enough for the corners of the sheet
vec2 rip(vec2 uv){ return texture2D(uRip,uv).rg*2.-1.; }
/** Swell per pixel: slope (x, z), height, and how fast it is falling. Waves too small for the pixel (pl metres long) fade out. */
vec4 swell(vec2 p,float pl){ vec4 o=vec4(0.); for(int i=0;i<${N};i++){ vec4 w=uWave[i]; float f=smoothstep(2.,7.,uWaveL[i]/pl); float a=dot(p,w.xy)+w.w; float e=exp(sin(a)-1.); float d=w.z*e*cos(a)*f; o.xy+=w.xy*d; o.z+=w.z*(e-${MEAN})*f; o.w+=d*sqrt(length(w.xy)*9.8); } return o; }
/** Rings where raindrops land: slope of the water (x, z), and the splash itself. */
vec3 drops(vec2 p,float t){ vec3 o=vec3(0.); for(int i=0;i<2;i++){ vec2 q=(i==0?p:R2*p+vec2(3.7,1.3))*(i==0?1.55:2.3),c=floor(q),h=fract(sin(vec2(dot(c,vec2(127.1,311.7)),dot(c,vec2(269.5,183.3))))*43758.5453);
  float a=t*1.5+h.x*9.,k=fract(a); vec2 d=q-c-(.32+.36*fract(h.yx*17.+floor(a)*vec2(.37,.61))); float r=length(d)+1e-4,w=r-k*.3; o.xy+=d/r*sin(w*55.)*smoothstep(.085,0.,abs(w))*(1.-k)*(1.-k); o.z+=smoothstep(.04,.01,r)*smoothstep(.14,.02,k); } return o; }
/** Depth of a usual beach D metres out, see coast() in world/world.ts. */
float beachAt(float D){ D=max(D,0.); return D*(.09+.3*smoothstep(0.,9.,D)); }
/** One or two taps of the sun's shadow map: ships, palms and cliffs on the water. */
float shadeOn(vec3 wp){ if(uShP.y<.5) return 1.; vec3 s=(uShM*vec4(wp,1.)).xyz; vec2 e=abs(s.xy-.5)*2.; float f=smoothstep(1.,.8,max(e.x,e.y)); if(f<=0.||s.z>.999) return 1.; s.z-=.0015; float p=uShP.z*1.4;
  #ifdef SOFT
  float v=(texture(uShadow,vec3(s.xy+vec2(p,p*.6),s.z))+texture(uShadow,vec3(s.xy-vec2(p,p*.6),s.z)))*.5;
  #else
  float v=texture(uShadow,s);
  #endif
  return mix(1.,v,f); }

/** Looking up from below: a round window onto the sky, and around it a silver ceiling that mirrors the deep. */
vec3 below(vec2 p,vec3 V,float L){
  float pl=L*uPix/max(abs(V.y),.08); vec4 sw=swell(p,pl)*vec4(vQ.yy,vQ.y,1.);
  vec2 g=sw.xy+vB.xy+(rip(R1*p/${LAYERS[0][0]}+uOff[0].xy)*R1)*.30+(rip(R2*p/${LAYERS[1][0]}+uOff[0].zw)*R2)*.26; vec3 n=normalize(vec3(g.x,-1.,g.y));
  float c=max(dot(V,n),0.),k=1.-1.769*(1.-c*c); float win=smoothstep(-.03,.16,k);
  vec3 T=k>0.?refract(-V,n,1.33):normalize(vec3(-V.x,.02,-V.z)); float s=max(dot(T,uSunDir),0.),up=clamp(T.y,0.,1.);
  vec3 sky=mix(uAmbSky*1.5+uSunCol*.22,uSkyTop*1.5+uAmbSky*.3,up*up); float cl=texture2D(uNoise,T.xz/(T.y+.25)*.22+uFogP.w*.0009).g; sky=mix(sky,uSunCol*.55+uAmbSky*.75,smoothstep(.5,.72,cl)*.55);
  float s8=s*s; s8*=s8; s8*=s8; float s64=s8*s8; s64*=s64; s64*=s64; sky+=uSunCol*(s8*.35+s64*1.6+pow(s64,10.)*26.);
  vec3 R=reflect(-V,n); vec3 mir=mix(uFogCol,uFogSun,clamp(R.y*.5+.62,0.,1.)); float gl=dot(g,normalize(uSunDir.xz+1e-4)); mir+=uFogSun*(smoothstep(.02,.34,gl)*.55+smoothstep(.16,.42,abs(gl))*.35)*(.35+.65*clamp(c*1.6,0.,1.));
  vec3 col=mix(mir,sky*vec3(.72,1.,1.02),win); col+=uFogSun*.55*smoothstep(0.,.10,k)*smoothstep(.34,.08,k);
  // daylight leaking through the waves, in moving nets
  float net=caustic(vec3(p.x,0.,p.y)*1.4); col+=uFogSun*net*.16*(1.-win*.6);
  col=mix(col,vec3(.012,.006,.022),inkAt(p)*.9);
  vec3 W=exp(-L*uFogP.x*vec3(1.7,.72,.6)); return col*W+mix(uFogCol,uFogSun,clamp(-V.y*.5+.5,0.,1.))*(1.-W); }

void main(){
  if(hull(vH0,uHD[0])||hull(vH1,uHD[1])) discard;
  vec3 V=uCam-vW; float L=length(V); V/=L; vec2 p=vW.xz; float t=uFogP.w;
  if(uFogP.z>.5){ gl_FragColor=vec4(outc(below(p,V,L)),1.); return; }
  vec4 sh=shoreAt(p); float dep=sh.x,D=sh.y; float vy=max(V.y,.02),px=L*uPix,pl=px/max(vy,.04);

  // 1. shape of the surface -----------------------------------------------------------------------------------------
  #ifdef SOFT
  vec4 sw=swell(p,pl); sw*=vQ.y; float hn=sw.z/max(vQ.y*3.2,.1),fall=sw.w/max(vQ.y,.1);
  #else
  vec4 sw=vec4(vG,vQ.x-vB.z,0.); float hn=sw.z/max(vQ.y*3.2,.1),fall=0.;
  #endif
  float rg0=min(vB.w*1.6,1.); hn=mix(hn,vB.z/9.+hn*.12,rg0); sw.xy+=vB.xy; float gale=vQ.y+vB.w*.7; // gale: what wind and waves together do to the surface
  // cat's paws: broad patches of livelier and calmer water
  #ifdef SOFT
  float pat=texture2D(uNoise,p*.0041+vec2(t*.0016,t*.0011)).g;
  #else
  float pat=vC.y;
  #endif
  float gust=smoothstep(.34,.66,pat),live=(.55+.75*gust)*(.72+.45*min(vQ.y,1.3));
  vec4 r1=texture2D(uRip,R1*p/${LAYERS[0][0]}+uOff[0].xy); vec2 g=((r1.rg*2.-1.)*R1)*.29*live+(rip(R2*p/${LAYERS[1][0]}+uOff[0].zw)*R2)*.23*live;
  #ifdef SOFT
  if(L<46.) g+=(rip(R3*p/${LAYERS[2][0]}+uOff[1].xy)*R3)*.17*live*smoothstep(46.,14.,L);
  #endif
  float calm=mix(.55,1.,smoothstep(.2,3.5,dep)),stl=stillAt(p); calm*=1.-.78*stl; g*=calm; sw.xy*=1.-.7*stl;
  vec4 st=stirred(p); g+=sw.xy+st.ba;

  // 2. surf: rollers walk in, break, and run up the sand ------------------------------------------------------------
  float film=1.,amt=0.,roll=0.;
  if(D<30.){
    float b=beat(p,t); vec2 ss=texture2D(uRip,p*.047).ba; float sc=(ss.y-.5)*3.2+(ss.x-.45)*1.1; // scallops
    const float LAM=11.5; float q=b+(D+sc)/LAM,f=fract(q),x=(f>.82?f-1.:f)*LAM; float seg=.35+.65*smoothstep(.3,.62,texture2D(uNoise,p*.021+floor(q+.18)*.37).g);
    float brk=(1.-stl)*smoothstep(21.,8.,D)*smoothstep(5.5,2.4,dep)*smoothstep(-1.,1.5,D),bump=exp(-x*x*(x<0.?1.9:.16));
    roll=bump*brk*seg; g+=sh.zw*(x*(x<0.?-1.9:-.16)*bump*.34*brk*seg);
    amt=smoothstep(-.35,.15,x)*exp(-max(x,0.)*mix(.62,.3,brk))*brk*seg*1.15+.3*smoothstep(10.,1.,D)*smoothstep(0.,5.,x)*smoothstep(9.4,7.4,x)*brk;
    // the sheet that slides up the beach
    float p1=fract(b),lv=(swash(b).x*RUNUP-.06+(ss.y-.5)*.085)*smoothstep(1.5,.1,dep),pe=min(pl*.13,.22),wd=vQ.x+lv+dep+pe*.4; film=smoothstep(0.,.035+pe,wd); // pe: the edge is never thinner than a pixel
    float rise=smoothstep(.0,.1,p1)*smoothstep(.62,.3,p1),lip=smoothstep(.10+.10*rise+pe*1.6,pe*.5,wd); amt=max(amt,lip*(.62+.5*rise)); amt=max(amt,smoothstep(.62,.05,wd)*(.34+.34*rise));
  }

  // 3. white water --------------------------------------------------------------------------------------------------
  // born on the crest in ragged tufts, trailing off behind it as the wave walks on
  float rough=(pat-.5)*.8+(r1.a-.5)*.9+(r1.b-.46)*.35,blow=smoothstep(.0,.85,gale); float cap=smoothstep(.44,.90,hn+rough),tail=smoothstep(.05,.7,hn+rough*.5)*smoothstep(.10,1.2,fall)*smoothstep(.42,.62,pat+(r1.a-.5)*.3);
  float white=(cap*.74+tail*.38)*blow;
  #ifdef SOFT
  if(gale>.75){ // a gale draws the foam out into long streaks down the wind
    vec2 wd=uWind.xz/max(length(uWind.xz),.01),q=vec2(dot(p,wd)*.013,dot(p,vec2(-wd.y,wd.x))*.095); float s1=texture2D(uRip,q+vec2(t*.006,(r1.a-.5)*.05)).b; white+=smoothstep(.30,.85,s1)*smoothstep(.75,1.4,gale)*(.34+.34*smoothstep(-.3,.6,hn)); }
  #endif
  // storm waves: stretches of the crest topple and roll down the face, the back keeps the lace
  if(vB.w>.02){ float bn=vB.z/9.,fs=-dot(vB.xy,vec2(.995,.05)); vec2 cu=p*.0115-fract(vec2(t*.196,t*.0098)); // walks along with the crests
    float seg=smoothstep(.42,.60,texture2D(uNoise,cu).g+(r1.a-.5)*.12),top=smoothstep(.62,1.05,bn+(r1.b-.46)*.3); roll=max(roll,top*seg*smoothstep(-.12,.1,fs)*.9);
    white=max(white,(top*smoothstep(-.14,.08,fs)*1.1+smoothstep(.25,.85,bn)*smoothstep(.05,.3,fs)*.62)*seg*rg0); white=max(white,smoothstep(0.,.8,bn)*smoothstep(.06,-.16,fs)*(.30+.25*seg)*rg0); }
  amt=max(amt,white*smoothstep(3.,8.,dep))*(1.-stl); amt=max(amt,min(st.r,.9+.1*st.r)+amt*.3*min(st.r*4.,1.)); float ink=inkAt(p); amt*=1.-ink*.85;
  float fo=0.,thick=0.;
  if(amt>.03){ vec2 lp=p+g*.55; float la=texture2D(uRip,lp*.127+uOff[1].zw).b;
    #ifdef SOFT
    la=mix(la,texture2D(uRip,lp.yx*.43-uOff[1].wz*2.).b,mix(.34,.62,smoothstep(7.,1.,D)));
    #endif
    float cut=1.03-amt*1.02,w=.10+min(pl*.05,.5)+.14*(1.-min(amt,1.)); fo=smoothstep(cut,cut+w,la)*smoothstep(.03,.2,amt); thick=smoothstep(cut,cut+mix(.5,.95,min(amt,1.)),la); } // the fuller the foam, the more of its lace has to show as light and shade
  fo*=film;

  float drip=0.; if(uRain>.03&&L<36.){ vec3 d=drops(p,t)*min(uRain*1.4,1.)*smoothstep(36.,12.,L); g+=d.xy*.24; drip=d.z*.7+clamp(dot(d.xy,V.xz)*.6,-.03,.4); }

  // 4. light ---------------------------------------------------------------------------------------------------------
  float slope2=.0011+.013*smoothstep(.02,2.6,pl)*(.5+.7*gust); // ripples too small to see still spread the light
  vec3 n=normalize(vec3(-g.x,1.,-g.y)); float nv=clamp(dot(n,V),.0,1.); float rg=sqrt(slope2);
  float F=.02+.98*pow(1.-nv,5.*exp(-2.69*rg))/(1.+22.7*rg*sqrt(rg)); F*=mix(.55,1.,film);
  float lit=vC.x*shadeOn(vec3(p.x,vW.y+.05,p.y));
  vec3 R=reflect(-V,n); R.y=abs(R.y)+rg*1.3+.03; R=normalize(R); vec3 sky=skyAt(R); // of all the small facets, those leaning towards the eye show most
  #ifdef SOFT
  sky=mix(sky,cloudySky(R),.9-.25*smoothstep(.06,.13,rg)); // the clouds lie on the water too
  #endif

  // the water itself: the same colours that veil() gives to things seen through it, so the sea floor fades out evenly
  float path=max(dep,0.)/sqrt(1.-(1.-vy*vy)*.565); vec3 lw=uAmbSky*.6+uSunCol*.5*max(uSunDir.y,.15)*(.5+.5*lit);
  vec3 body=mix(uShallow,uDeep,1.-exp(-path*.085))*lw*(1.-exp(-path*vec3(.10,.15,.14)))+vec3(.62,.50,.30)*(uAmbSky*.8+uSunCol*.75*lit)*exp(-path*vec3(.5,.115,.10));
  vec2 vh=V.xz/max(length(V.xz),.01),su=uSunDir.xz/max(length(uSunDir.xz),.01); float face=clamp(.25+dot(g,vh)*2.6,0.,1.),crest=smoothstep(-.35,.95,hn),back=clamp(-dot(vh,su)*.5+.5,0.,1.); back*=back;
  vec3 glow=mix(uShallow,vec3(.05,.55,.42)*dot(uShallow,vec3(.5)),.25)*(uSunCol*lit*.95+uAmbSky*.25); float thin=smoothstep(.45,.9,r1.a)*live; // where the surface is thin, daylight gets through
  body*=.80+.30*crest+clamp(dot(-g,su)*.9,-.25,.35); body+=glow*(crest*crest*(.06+.20*face)+crest*face*back*.60*(1.-.5*uSunDir.y)+thin*(.035+.05*crest)+roll*.34);
  body=mix(body,uShallow*1.25*(lw*1.1+uSunCol*lit*.12)+.02*lw,clamp(st.g*.72,0.,.8)); body=mix(body,vec3(.012,.006,.022),ink*.93);
  // a low line of sight can pass right over the falling sea floor: follow it down the beach, and close the surface where it gets deep (q*q: islands are round)
  float over=0.; if(D<54.){ float tn=max(vy/max(length(V.xz),.05),.02),c=-dot(vh,sh.zw),k=1.15*clamp(dep/max(beachAt(D),.05),.8,1.7),q=max(dep/tn,3.); for(int i=0;i<6;i++) q=min(k*beachAt(D+q*c+q*q*.007)/tn,90.); over=max(smoothstep(.15,.7,q*tn-dep),smoothstep(.21,.12,tn));
    q=min((max(dep,0.)+.9)/tn,40.); over=max(over,smoothstep(-.45,.15,shoreAt(p-vh*q).x-q*tn)*smoothstep(1.5,1.,tn))*smoothstep(54.,46.,D)*smoothstep(.02,.16,vW.y+dep); }
  // the same over the flats further out, where the floor is not a beach: two steps along the line of sight find the depth it really ends in
  if(D>44.&&dep<6.6){ float tn=max(vy/max(length(V.xz),.05),.02); if(tn<.3){ float q=min(shoreAt(p-vh*min(max(dep,.3)/tn,90.)).x/tn,90.); q=max(q,min(shoreAt(p-vh*max(q,0.)).x/tn,90.)); over=max(over,max(smoothstep(.5,2.2,q*tn-dep),smoothstep(38.,70.,q))*smoothstep(44.,52.,D)*smoothstep(.02,.5,dep)); } }
  float solid=max(max(smoothstep(2.6,6.6,dep),over),smoothstep(90.,190.,L)*smoothstep(.2,1.3,dep)); solid=max(solid,max(ink*.95,clamp(st.g*.7,0.,.8))); solid=max(solid,roll*.38);

  // sun or moon on the water: every facet that happens to mirror it
  vec3 Hh=V+uSunDir; vec2 dg=-Hh.xz/max(Hh.y,.03)-g; float hv=dot(normalize(Hh),V),Fh=.02+.98*pow(1.-hv,5.); float e=dot(dg,dg); vec3 spec=vec3(0.);
  if(e<.35){ float wide=exp(-e/(2.*slope2))/(8.*slope2*max(vy,.16)); float gl=0.;
    #ifdef SOFT
    { // glints keep their size on the screen at every distance, so the path sparkles all the way to the horizon
      float lo=log2(max(px,.0015)*170.),o=floor(lo); vec2 u=R2*p*exp2(-o); vec2 a=textureLod(uRip,u+uOff[0].zw*3.,0.).rg,c=textureLod(uRip,u.yx*.5-uOff[0].xy*3.,0.).rg; vec2 q=(mix(a,c,lo-o)*2.-1.)*(.14+.5*rg); float e2=dot(dg-q,dg-q); gl=exp(-e2/.0016)*smoothstep(.25,.0,e)*(3.+5.*smoothstep(.1,1.5,pl)); }
    #endif
    spec=uSunCol*lit*(min(wide*Fh,5.)*.62+gl*sqrt(Fh)*1.5); }
  #if NL > 2
  if(uNight>.08) for(int i=0;i<NL;i++){ vec3 d=uLp[i].xyz-vW; float q=dot(d,d),r=uLp[i].w*2.4; if(q>r*r) continue; vec3 h=V+d*inversesqrt(q); vec2 z=-h.xz/max(h.y,.03)-g; spec+=uLc[i]*exp(-dot(z,z)/.05)*.5*(1.-q/(r*r))*uNight; }
  #endif

  // 5. put it together (premultiplied: what is not covered shows the sea floor) --------------------------------------
  float al=1.-(1.-F)*(1.-solid); vec3 col=sky*F+body*(1.-F)*solid;
  vec3 fc=(uAmbSky*.92+uSunCol*lit*(.34+.52*max(dot(n,uSunDir),0.))+vec3(uFlash))*mix(vec3(.50,.72,.77),vec3(.86,.885,.90),thick); fc*=1.-.30*rg0*smoothstep(.62,.30,texture2D(uRip,p*.061+g*.3).b)-.16*rg0*smoothstep(.6,.3,r1.b); float fk=fo*mix(.72,.96,thick); fc=mix(fc,vec3(dot(fc,vec3(.3,.5,.2)))*vec3(.80,.97,1.08),.7*uNight)*(1.-.35*uNight); // by moonlight foam is grey, not blue
  col=mix(col,fc,fk); al=mix(al,1.,fk); col+=spec*(1.-fk)+lampsAt(vW,n)*(fk*.8+.03)+(uAmbSky*.9+uSunCol*.2)*drip; col=max(col,0.)*film; al*=film;
  gl_FragColor=vec4(outc(mix(col,vF.rgb*al,vF.a)),al); }`;

/** The sea without one: two texture samples, everything else per corner. */
const FRAG_LO = /* glsl */ `
uniform sampler2D uRip; varying vec4 vS;
void main(){
  if(hull(vH0,uHD[0])||hull(vH1,uHD[1])) discard;
  float t=uFogP.w; vec3 V=uCam-vW; float L=length(V); V/=L; vec2 p=vW.xz; vec4 a=texture2D(uRip,p*.075+uOff[0].xy); float dep=vS.x,D=vS.y;
  vec2 g=vG+vB.xy+(a.rg*2.-1.)*.24/(1.+L*.012); vec3 n=normalize(vec3(-g.x,1.,-g.y)); float hn=vQ.z;
  if(uFogP.z>.5){ float w=abs(dot(n,V)),win=smoothstep(.55,.78,w); vec3 c=mix(uFogCol*1.15,uFogSun*1.3+uSunCol*.14,win); c+=uSunCol*.7*pow(max(dot(-V,uSunDir),0.),24.)*win+uFogSun*smoothstep(.5,.95,a.b)*.3; c=mix(c,mix(uFogCol,uFogSun,.6),clamp(vF.a,0.,1.)*.8); gl_FragColor=vec4(outc(c),1.); return; }
  float q=1.-max(dot(n,V),0.),q2=q*q,F=.03+.5*q2*q2; vec3 R=reflect(-V,n); R.y=abs(R.y)+.03; vec3 sky=skyAt(R);
  float crest=clamp(hn*.9+.25,0.,1.); vec2 vh=V.xz,su=uSunDir.xz; float back=clamp(-dot(vh,su),0.,1.);
  vec3 lw=uAmbSky*.85+uSunCol*.62; vec3 body=mix(uDeep,uShallow,exp(-max(dep,0.)*.10))*lw*1.08+vec3(.52,.44,.28)*lw*exp(-max(dep,0.)*vec3(1.6,.7,.7))+uShallow*(uSunCol+uAmbSky*.3)*crest*crest*(.30+.5*back*back);
  vec4 st=stirred(p); body=mix(body,uShallow*1.5*lw,clamp(st.g*.7,0.,.8)); float ink=inkAt(p); body=mix(body,vec3(.012,.006,.022),ink*.93);
  float film=1.,amt=smoothstep(.5,1.,hn)*smoothstep(.2,1.,vQ.y)*.6;
  if(D<24.){ float b=beat(p,t),f=fract(b+(D+(a.a-.5)*3.)/11.5); amt=max(amt,exp(-f*5.)*smoothstep(.0,.03,f)*smoothstep(18.,7.,D)*smoothstep(-1.,1.,D)*.9); float wd=vQ.x+dep+surfLift(p,dep)+(a.a-.5)*.06; film=smoothstep(0.,.05,wd); amt=max(amt,smoothstep(.34,.02,wd)*.85); }
  amt=max(amt*(1.-stillAt(p)),st.r)*(1.-ink); float fo=0.; if(amt>.03){ float lace=mix(a.b,texture2D(uRip,p.yx*.21-uOff[0].yx*1.7).b,.6/(1.+L*.01)); fo=smoothstep(1.-amt,1.2-amt,lace)*smoothstep(.03,.2,amt); }
  vec3 col=mix(body,sky,F); float s=max(dot(R,uSunDir),0.); s*=s; s*=s; s*=s; float s2=s*s; s2*=s2; s2*=s2; col+=uSunCol*(s*.05+s2*s2*.85);
  vec3 fc=min(uAmbSky+uSunCol*.75,vec3(1.1)); fc=mix(fc,vec3(dot(fc,vec3(.3,.5,.2)))*vec3(.80,.97,1.08),.7*uNight)*(1.-.35*uNight); col=mix(col,fc,fo*.88/(1.+L*.002)); float al=max(mix(.22,1.,smoothstep(.1,6.5,dep)),max(F*1.1,fo)); if(D<20.) al=max(al,smoothstep(.34,.20,V.y)*smoothstep(.05,.3,vW.y+dep)); al=max(al,1.-exp(-L*.009))*film; // low sight lines pass over the falling sea floor: close the surface
  gl_FragColor=vec4(outc(mix(col,vF.rgb,vF.a))*al,al); }`;

/** Under water: slanting shafts of daylight that come and go. They stand in a square grid that wraps round the camera, and fade out at its rim. */
const SHAFTS = 24, SHAFT_VERT = /* glsl */ `
attribute vec4 iS; varying vec2 vU; varying vec4 vK; varying vec3 vW; const float R=19.;
void main(){
  vec3 T=refract(-uSunDir,vec3(0.,1.,0.),.752); T.y=min(T.y,-.5); vec2 o=mod(iS.xy*2.*R-uCam.xz,2.*R)-R; float y=mix(.1,uCam.y-11.,uv.y);
  vec3 wp=vec3(uCam.x+o.x,y,uCam.z+o.y); wp.xz+=T.xz/T.y*(y-uCam.y); vec3 s=normalize(cross(T,wp-uCam)+vec3(1e-4)); float w=(.7+1.7*iS.w)*(.7+.7*uv.y); wp+=s*position.x*w;
  float on=.5+.5*sin(uFogP.w*(.22+.2*iS.w)+iS.z*40.); vU=vec2(position.x,uv.y); vK=vec4(iS.z,w,smoothstep(R,R*.55,length(o))*on*on,0.); vW=wp; gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.); }`;
const SHAFT_FRAG = /* glsl */ `
uniform sampler2D uRip; varying vec2 vU; varying vec4 vK; varying vec3 vW;
void main(){
  vec3 V=vW-uCam; float L=length(V); V/=L; float x=vU.x,e=1.-x*x; float ray=texture2D(uRip,vec2(x*vK.y*.085+vK.x,vK.x*7.+uFogP.w*.005)).a*.6+texture2D(uRip,vec2(x*vK.y*.03-vK.x,vK.x*3.-uFogP.w*.004)).a*.4; // every shaft is a bundle of finer rays
  float a=e*e*(.10+1.5*smoothstep(.36,.68,ray))*vK.z*smoothstep(0.,.42,vU.y+(ray-.5)*.3)*smoothstep(1.,.5,vU.y)*exp(vW.y*.07)*smoothstep(1.,5.,L)*exp(-L*.045);
  float to=max(dot(V,uSunDir),0.); gl_FragColor=vec4(outc((uFogSun*1.1+uSunCol*vec3(.10,.26,.25))*a*(1.0+1.5*to*to)),0.); }`;
function makeShafts() {
  const g = new THREE.InstancedBufferGeometry(), r = new Rng(77), d = new Float32Array(SHAFTS * 4); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]);
  for (let i = 0; i < SHAFTS; i++) d.set([((i % 6) + r.next()) / 6, (Math.floor(i / 6) + r.next()) / 4, r.next(), r.next()], i * 4); g.setAttribute('iS', new THREE.InstancedBufferAttribute(d, 4)); g.instanceCount = SHAFTS;
  const o = new THREE.Mesh(g, rawMat({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, vertexShader: LIGHT_GLSL + SHAFT_VERT, fragmentShader: LIGHT_GLSL + SHAFT_FRAG })); o.frustumCulled = false; o.renderOrder = 6; o.visible = false; return o;
}
function rot(a: number) { const c = Math.cos(a).toFixed(5), s = Math.sin(a).toFixed(5); return `${c},${s},${(-Math.sin(a)).toFixed(5)},${c}`; }

/** One camera-centred radial sheet: dense in front of the camera, sparse behind it. */
export class Ocean {
  mesh: THREE.Mesh; mat: THREE.ShaderMaterial;
  /** x, z, radius, strength of the kraken's ink */
  ink = new THREE.Vector4(0, 0, 1, 0); private off = [new THREE.Vector4(), new THREE.Vector4()]; private pix = { value: 0.002 }; private yaw = 0; private hi = true; private shafts = makeShafts();
  constructor(front = 84, rows = 62) {
    G.uRip.value = makeWaterTex();
    this.mat = rawMat({
      uniforms: { uInk: { value: this.ink }, uShore: { value: makeShoreTex() }, uFoam: foam.tex, uFn: foam.near, uFf: foam.far, uOff: { value: this.off }, uPix: this.pix, ...CLOUDY_SKY_U, uRain: SKY_U.uRain },
      transparent: true, depthWrite: true, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: LIGHT_GLSL + SEA_GLSL + HULL_GLSL + VERT, fragmentShader: `${LIGHT_GLSL}${SEA_GLSL}${HULL_GLSL}${FRAG_HEAD}\n#ifdef HI\n#ifdef SOFT\n${CLOUDY_SKY_GLSL}\n#endif\n${FRAG_HI}\n#else\n${FRAG_LO}\n#endif\n`,
    });
    this.mesh = new THREE.Mesh(this.geo(front, rows), this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; this.mesh.matrixAutoUpdate = false; this.mesh.add(this.shafts);
  }
  private geo(front: number, rows: number) {
    const ang: number[] = [], half = 1.22; for (let i = 0; i <= front; i++) ang.push(-half + (i / front) * half * 2); const bk = 15; for (let i = 1; i < bk; i++) ang.push(half + (i / bk) * (Math.PI * 2 - half * 2)); ang.push(Math.PI * 2 - half);
    const rad = [0.01]; let r = 0.9; for (let i = 1; i < rows; i++) { rad.push(r); r *= 1 + 0.045 + 0.085 * Math.min(1, i / rows * 1.3); } const k = 2600 / rad[rows - 1]; for (let i = 1; i < rows; i++) rad[i] *= Math.pow(k, Math.pow(i / (rows - 1), 2));
    rad.splice(1, 0, 0.14, 0.36); // short triangles by the camera: long ones crack when the near plane cuts them
    rows = rad.length;
    const p: number[] = [], ix: number[] = [], W = ang.length; for (const q of rad) for (const a of ang) p.push(-Math.sin(a) * q, 0, -Math.cos(a) * q);
    for (let j = 0; j < rows - 1; j++) for (let i = 0; i < W - 1; i++) { const a = j * W + i; if (j > 0) ix.push(a, a + 1, a + W + 1); ix.push(a, a + W + 1, a + W); }
    // right under the eye those triangles are needles with hairline gaps between them: a coarse disc a finger lower, drawn last, shows only there
    const C = 22, R = [0.001, 0.22, 0.6, 1.3], o = p.length / 3; R.forEach((q, j) => { for (let i = 0; i <= C; i++) { const a = ((i + 0.37 + j * 0.5) / C) * Math.PI * 2; p.push(-Math.sin(a) * q, -0.012 - q * 0.015, -Math.cos(a) * q); } });
    for (let j = 0; j < R.length - 1; j++) for (let i = 0; i < C; i++) { const a = o + j * (C + 1) + i, b = a + C + 1; ix.push(a, a + 1, b + 1, a, b + 1, b); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); return g;
  }
  setQuality(front: number, rows: number, hq: boolean) { this.mesh.geometry.dispose(); this.mesh.geometry = this.geo(front, rows); this.hi = hq; foam.setSize(!hq ? 192 : rows < 50 ? 320 : rows < 60 ? 512 : 640, rows < 50 ? 40 : 50); }
  update(cam: THREE.Camera, yaw: number, t: number) {
    setSeaUniforms(t); this.yaw = yaw; foam.tick(t);
    // how far each layer has drifted, in tiles; whole tiles are dropped here, where numbers are exact
    LAYERS.forEach(([m, a, dir, v], i) => { const o = this.off[i >> 1], x = (-Math.cos(dir - 0) * v * t) / m, z = (-Math.sin(dir) * v * t) / m, c = Math.cos(a), s = Math.sin(a), u = (c * x - s * z) % 1, w = (s * x + c * z) % 1; if (i & 1) { o.z = u; o.w = w; } else { o.x = u; o.y = w; } });
    this.mesh.matrix.makeRotationY(yaw).setPosition(cam.position.x, 0, cam.position.z); this.mesh.matrixWorldNeedsUpdate = true;
  }
  /** Just before the picture is drawn: paint wakes and splashes into the foam map. */
  stir(r: THREE.WebGLRenderer, cam: THREE.PerspectiveCamera, hdr: boolean) { this.shafts.visible = this.hi && G.uFogP.value.z > 0.5; const d = r.getDrawingBufferSize(V2); this.pix.value = (2 * Math.tan(cam.fov * (Math.PI / 360))) / Math.max(d.y, 1); foam.draw(r, cam.position.x, cam.position.z, -Math.sin(this.yaw), -Math.cos(this.yaw), hdr && this.hi); }
}
const V2 = new THREE.Vector2();
