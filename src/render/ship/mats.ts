import * as THREE from 'three';
import { LIGHT_GLSL, makeMat, rawMat } from '../materials';
import { ShipKind, SHIPS } from '../../world/shipspec';
import { Form } from './form';

/**
 * Salt, sun, shot and years. All ships share these rules; `uSeed` decides where the scars, patches and odd planks are, so
 * no two look alike. Forge writes what the shader needs to know about every point:
 *   rim = where on its face it lies and how big the face is (so paint can wear off at the edges),
 *   kin = (paint slot, number of the piece, 0 turned / 1 one timber / 2 a wall of planks and 4 more on a drowned ship, see Forge.who).
 * Everything raised or sunk adds to one height H, which bends the normal once at the end.
 */
const WEAR_VHEAD = /* glsl */ `attribute vec4 rim,kin; uniform vec4 uSeed; varying vec4 vRim,vKin;
/** No hull is built quite true: rails sag and sides bulge a little, differently on every ship. Fades out towards the rig. */
vec3 warp(vec3 q){ float up=smoothstep(1.2,2.7,q.y)*smoothstep(6.4,4.,q.y),a=q.z*.66+uSeed.x*6.28,b=q.z*1.37+uSeed.y*6.28+smoothstep(-1.5,1.5,q.x)*1.9; return vec3(.045*sin(b*.7+1.),.03*sin(a)+.018*sin(b),0.)*up; }`;
const WEAR_VERT = /* glsl */ `
  vRim=vec4(rim.xy,rim.zw*1.27); vKin=kin; if(kin.w>2.5){ float h=fract(sin(kin.w*12.99+dot(uSeed,vec4(78.2,37.7,91.3,17.1)))*4375.85); if(h>.5) p=vec3(0.,1.,0.); }
  #ifndef USE_INSTANCING
  p+=warp(p);
  #endif
  #ifndef HI
  { float L=dot(c4.rgb,vec3(.3,.55,.15)),h=fract(kin.y*.137+uSeed.x); // old tones without any per-pixel work
    if(lay>5.5&&lay<6.5) c4.rgb=mix(c4.rgb,L*vec3(1.1,1.,.88),kin.x>.5&&kin.x<2.5?.16:.42)*(.8+.24*h);
    else if(lay>12.5&&lay<13.5) c4.rgb=c4.r-c4.b>.2?mix(c4.rgb,vec3(.3,.22,.13),.35+.3*h):mix(vec3(.25,.24,.25),vec3(.5,.29,.16),h*.9);
    else if(c4.a<.05) c4.rgb=mix(c4.rgb,L*vec3(1.08,1.,.86),.3)*.8; }
  #endif`;
const WEAR_HEAD = /* glsl */ `varying vec4 vRim,vKin; uniform vec4 uSeed;
float wh(float p){ p=fract(p*.1031); p*=p+33.33; p*=p+p; return fract(p); }
float wh(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec3 bend(vec3 n,float h){ vec3 a=dFdx(vW),b=dFdy(vW),r=cross(b,n),q=cross(n,a); float d=dot(a,r); vec3 g=sign(d)*(dFdx(h)*r+dFdy(h)*q)/max(abs(d),1e-12); return normalize(n-g*min(1.,.9/max(length(g),1e-5))); }
/** Pitted iron with flaking rust. \`more\` pushes the rust on. */
vec3 iron(vec2 q,float more,inout float H,inout float gl){
  vec4 a=texture2D(uNoise,q*.77),b=texture2D(uNoise,q*1.9+a.gb*.7); float r=a.g*.55+b.g*.45+more,k=smoothstep(.42,.5,r),o=smoothstep(.53,.61,r);
  vec3 c=vec3(.052,.044,.039)*(.5+b.g); c=mix(c,vec3(.060,.029,.018)*(.5+1.1*b.g),k); c=mix(c,vec3(.108,.046,.021)*(.3+1.2*b.g),o*.65); c=mix(c,vec3(.21,.10,.045),o*smoothstep(.56,.68,b.g*.6+a.g*.4)*.5);
  c*=1.-.4*smoothstep(.03,0.,abs(r-.44)); H+=.0024*smoothstep(.4,.58,a.g)-.002*smoothstep(.5,.9,a.r); // (only from a: b jumps where a changes by one step, which a bump would show as dotted lines)
  gl=mix(.2,.02,k); return c; }`;
const WEAR = /* glsl */ `
  em*=1.; float slot=floor(vKin.x+.5),form=mod(floor(vKin.z+.5),4.),drown=step(3.5,vKin.z),pid=floor(vKin.y+.5)/255.,px=length(fwidth(vO))+1e-4,near=smoothstep(.04,.009,px),H=0.; vec3 base=vC.rgb; float lum=dot(base,vec3(.3,.55,.15)),tx=dot(alb,vec3(1.))/max(dot(base,vec3(1.)),.003);
  float cur=length(fwidth(gn))/px,trn=step(form,.5),ridge=smoothstep(mix(9.,18.,trn),mix(20.,42.,trn),cur),ed=min((1.-abs(vRim.x))*vRim.z,(1.-abs(vRim.y))*vRim.w)*max(trn,1.-ridge), // a bevel counts as an edge, the round of a spoke does not
  wall=1.-gn.y*gn.y; vec4 C=vec4(.5);
  if(ly>5.5&&ly<6.5){ // ── timber
    float v=vT.y*2.+.002,row=floor(v),f=v-row,sx=vT.x*.5+wh(vec2(mod(row,4.),2.))*.97+.5,seg=floor(sx); bool many=form>1.5;
    vec2 key=many?vec2(row,seg):vec2(pid*255.,3.); float k1=wh(key*vec2(7.31,13.7)+uSeed.xy*91.),k2=wh(key*vec2(3.17,5.9)+uSeed.zw*57.+5.),k3=fract(k1*17.3+k2*5.1);
    vec2 u=vec2(vT.x,vT.y*.55)+(many?0.:pid)*vec2(37.,11.)+uSeed.xz*3.+k3*vec2(3.7,0.); vec4 A=texture2D(uNoise,u*vec2(.14,.23)),B=texture2D(uNoise,u*vec2(.3,2.7)); C=texture2D(uNoise,u*vec2(1.5,2.4));
    float ds=many?min(f,1.-f)*.27:1.,db=many?min(fract(sx),1.-fract(sx))*2.:1.; bool coat=slot>.5&&slot<2.5||slot>5.5;
    // bare timber: silver-brown, every plank its own tone, now and then one from another tree
    vec3 old=coat?vec3(.155,.105,.066):mix(base,lum*vec3(1.25,1.02,.79),.55); float odd=step(many?(slot>1.5&&slot<2.5?.94:.86):.93,k1)*step(.5,form);
    old=mix(old,(k2<.4?vec3(.33,.225,.125):k2<.7?vec3(.15,.07,.045):vec3(.17,.165,.145))*(coat?1.:clamp(lum*4.,.5,1.3)),odd*.9);
    old*=(many?.5+.62*k3:.62+.34*k3)*(.5+B.g)*mix(.72,1.14,A.g)*(1.-.26*smoothstep(.2,.04,abs(fract(B.g*9.+C.g*.5)-.5))*near);
    if(!coat&&slot<2.5) old*=mix(1.,.56,smoothstep(.1,.34,lum))*mix(.62,1.12,smoothstep(.4,.58,A.g*.5+C.g*.5));
    #ifdef SOFT
    if(form<.5) old*=1.-.45*smoothstep(.5,.6,texture2D(uNoise,vO.xz*.9+vO.y*.7).g);
    #endif
    DECK
    // checks and splits along the grain, open seams filled with tar
    float split=0.;
    #ifdef SOFT
    float sg=texture2D(uNoise,u*vec2(.05,1.7)+.37).g-.47+(C.g-.5)*.03,cr=smoothstep(.0055+px*.8,.0015,abs(sg)*px/max(length(vec2(dFdx(sg),dFdy(sg))),1e-5)); split=cr*smoothstep(.52,.66,A.g+k3*.2)*near; old*=1.-.7*split; H-=split*.003;
    #endif
    float pale=smoothstep(.035,0.,ed+(C.g-.5)*.05)*(.25+.5*max(gn.y,0.)); old=mix(old,vec3(.33,.255,.175)*(.6+.8*B.g),pale*(coat?.4:.7));
    alb=old*tx; gloss*=.55;
    if(coat){ // ── thick old paint, an older colour under it, wood where it has gone
      float thick=A.g*.3+C.g*.36+B.g*.34,lose=smoothstep(.06,0.,ed+(C.g-.5)*.07)*.34+smoothstep(.045,0.,ds+(C.g-.5)*.04)*.07+smoothstep(.07,0.,db)*.1+max(gn.y,0.)*.05+odd*.4+(many?0.:.015), T=(slot<1.5?.415:.405)+(uSeed.w-.5)*.04+lose;
      float sf=.007+fwidth(thick)*.9,pa=smoothstep(T-sf,T+sf,thick),ub=.075*smoothstep(.5,.62,C.b*.45+A.g*.55),un=smoothstep(T-ub-sf,T-ub+sf,thick)*.8; vec3 was=uSeed.y<.33?vec3(.27,.085,.05):uSeed.y<.66?vec3(.40,.34,.225):vec3(.055,.085,.09);
      if(slot<1.5) base*=vec3(.54,.69,.68); vec3 pc=mix(base*1.12,lum*vec3(1.1,1.05,.95)+.03,.1+.16*max(gn.y,0.)+.16*k3)*(.66+.6*B.g)*(.84+.3*A.g); pc*=1.-.5*split;
      alb=mix(alb,was*(.5+.8*B.g),un*(1.-pa)); alb=mix(alb,pc*mix(1.,tx,.6),pa); H+=pa*.0012+un*.0005; alb*=1.-.35*smoothstep(.02,0.,abs(thick-T+.004))*near; gloss=max(gloss,.16*pa); }
    if(many){ float sm=smoothstep(.013+px*.6,.003,ds+(C.g-.5)*.012)*smoothstep(.09,.02,px); alb=mix(alb,vec3(.008,.007,.006),sm*.9); H-=sm*.005; float bt=smoothstep(.011+px*.5,.003,db)*near; alb*=1.-.85*bt; H-=bt*.004;
      // rows of square nail heads, black rings round them
      vec2 nd=vec2(abs(fract(vT.x/.62)-.5)*.62,abs(abs(f-.5)-.27)*.27); float q=max(nd.x,nd.y),nl=smoothstep(.0135,.0095,q)*near; alb*=1.-.55*smoothstep(.045,.01,length(nd))*near; alb=mix(alb,mix(vec3(.03,.022,.018),vec3(.15,.055,.018),C.g),nl); H+=nl*.005; }
    else if(form>.5){ vec2 h=vRim.zw,e=(1.-abs(vRim.xy))*h; float S=min(h.x,h.y),L=max(h.x,h.y); if(S>.05&&S<.16&&L>.2&&L<1.2){ vec2 nd=abs(h.x>h.y?vec2(e.x-.065,abs(vRim.y)*S-S*.5):vec2(e.y-.065,abs(vRim.x)*S-S*.5)); float nl=smoothstep(.015,.01,max(nd.x,nd.y))*near; alb*=1.-.6*smoothstep(.05,.012,length(nd))*near; alb=mix(alb,vec3(.15,.052,.018)*(.5+C.g),nl); H+=nl*.005; } }
    alb*=1.-.3*wall*smoothstep(.52,.66,texture2D(uNoise,vec2((vO.z+vO.x)*.81,vO.y*.13)+uSeed.yw).g); }
  else if(ly>12.5&&ly<13.5){ // ── metal
    vec2 q=vec2(vO.x+vO.z*.83,vO.y+vO.z*.31+vO.x*.17)+pid*3.; float gl; if(slot>4.5&&slot<5.5||base.r-base.b>.12){ // brass and old gilding: brown, green in the hollows, bright only on the ridges
      C=texture2D(uNoise,q*2.3); float a=texture2D(uNoise,q*.6).g,w=a*.22+C.g*.36+texture2D(uNoise,q*6.1+.4).g*.42; float k=smoothstep(slot>4.5?.46:.4,slot>4.5?.64:.58,w+.07*ridge+gn.y*.03); vec3 c=mix(vec3(.062,.036,.019),base*(slot>4.5?vec3(.37,.30,.20):vec3(.44,.37,.28)),k); float gr=smoothstep(.5,.66,(1.-a)*.5+C.g*.5-.09*gn.y-.1*ridge); c=mix(c,vec3(.06,.135,.095)*(.5+C.g),gr*.62); H-=.002*smoothstep(.5,.3,w);
      alb=c*(.6+.8*C.g)*tx; gloss=.5*(1.-gr)*smoothstep(.4,.56,w); vec3 mr=reflect(normalize(vW-uCam),n); alb*=mix(.6,1.1,smoothstep(-.35,.3,mr.y))+1.1*exp(-pow((mr.y-.38)*5.,2.))*gloss; n=normalize(mix(n,gn,.6)); }
    else { alb=iron(q,(form<.5?-.05:.02)-.05*ridge+(pid-.5)*.1,H,gl)*mix(1.,tx,.5); gloss=gl; n=normalize(mix(n,gn,.5));
      vec2 h=vRim.zw; float hm=min(h.x,h.y); if(form>.5&&hm>.03&&h.x+h.y<2.4){ // rivets: round the edge of a plate, down the middle of a strap
        vec2 c=vRim.xy*h,e=h-abs(c); float a=hm<.1?(h.x>h.y?c.x:c.y):e.x<e.y?c.y:c.x,gap=hm<.1?.15:.1,d=length(vec2(min(e.x,e.y)-(hm<.1?hm:.04),(fract(a/gap+.5)-.5)*gap)),rv=smoothstep(.021,.009,d)*near; H+=rv*.008; alb*=1.-.5*smoothstep(.034,.02,d)*(1.-rv)*near; } } }
  if(drown>.5&&vC.a<.9){ // years on the bottom: slime on everything that lies flat, weed hanging from every edge, cold light in the cracks
    float s1=texture2D(uNoise,vec2(vO.x+vO.z,vO.y*.6)*.43+.1).g,s2=texture2D(uNoise,vec2((vO.x+vO.z)*2.1,vO.y*.31)).g,sl=smoothstep(.44,.58,s1+.12*max(gn.y,0.)),hg=wall*smoothstep(.53,.6,s2); alb=mix(alb,vec3(.07,.10,.085)*(.4+1.2*s2),sl*.6); alb=mix(alb,vec3(.022,.05,.022)*(.5+s1*1.4),hg*.75); alb*=vec3(.8,1.,.95);
    gloss=max(gloss,.22*sl); em+=vec3(.02,.36,.30)*(.14+.86*uNight)*smoothstep(.022,.0,abs(s1-.505))*smoothstep(.5,.6,s2)*.55; }
  if(ly>10.5&&ly<11.5){ // ── canvas, rags and rope: faded by the sun, greasy from hands, brown from old water
    vec2 q=vec2(vO.x+vO.z*.83,vO.y+vO.z*.31)+pid*5.+uSeed.zw; float a=texture2D(uNoise,q*.47).g; C=texture2D(uNoise,q*2.3); alb=mix(base*mix(1.,tx,form>2.5?.15:.45),lum*vec3(1.16,1.,.74),.4)*(.3+.5*a+.44*C.g);
    alb=mix(alb,alb*vec3(.6,.45,.29),smoothstep(.49,.6,a*.65+C.g*.35)*.75); alb*=(1.-.3*smoothstep(.02,.004,abs(a-.5+(C.g-.5)*.05)))*mix(.6,1.,smoothstep(-.8,.3,gn.y));
    if(vC.a>.01){ float q=(vT.y-.035)*7.5,f=fract(q)-.5,rn=1.-4.*f*f,tw=abs(fract(vT.x*21.+f*1.1+floor(q)*.37)-.5)*2.,nr=smoothstep(.03,.008,px); alb*=mix(.66,(.2+.85*rn)*(.8+.28*tw),nr)*(.8+.4*wh(floor(q)+pid*9.)); H+=(rn*.011+tw*.003)*nr; } // many turns of rope
    else if(form<.5){ float tw=abs(fract(vT.x*17.+vT.y*6.)-.5)*2.; alb*=mix(.74,.36+.66*tw,near); H+=tw*.004*near; } }
  else if(ly>8.5&&ly<9.5){ // ── bone, clay, smoked meat: brown in the hollows, hair cracks
    vec2 q=vec2(vO.x+vO.z*.83,vO.y+vO.z*.31)+pid*3.; float a=texture2D(uNoise,q*.9).g; C=texture2D(uNoise,q*3.3); float bone=smoothstep(.2,.42,lum),g=smoothstep(.34,.62,a*.5+C.g*.5+.12*gn.y-.05*ridge); alb=base*mix(1.,tx,.4)*(.62+.5*C.g); alb=mix(alb,mix(vec3(.17,.095,.04),alb*vec3(.84,.74,.54),g),bone*.9);
    float cr=smoothstep(.02,.004,abs(C.b-.5)*.2+abs(a-.48))*near; alb*=1.-.55*cr; H-=cr*.002; gloss=.12; }
  if(ly>13.5&&vC.a<.06) alb*=.55+.8*texture2D(uNoise,vec2(vO.x+vO.z,vO.y)*2.1+pid).g;
  if(ly<.5&&form>2.5){ // ── a puddle on the floor: damp wood at its rim, then nearly black, with the lamps in it
    float wet=smoothstep(.96,.62,length(vRim.xy)+(texture2D(uNoise,vO.xz*1.7+uSeed.xy).g-.5)*.6); vec2 w=texture2D(uNoise,vO.xz*.7+t*.01).ba-.5; n=normalize(vec3(w.x*.25,1.,w.y*.25)); alb=mix(vec3(.034,.023,.014)*(.5+tx*.5),vec3(.016,.014,.010),wet); gloss=.25*wet; vec3 V=normalize(uCam-vW); for(int i=0;i<NL;i++){ vec3 L=uLp[i].xyz-vW; float q=length(L); em+=uLc[i]*clamp(1.-q/uLp[i].w,0.,1.)*pow(max(dot(n,normalize(V+L/q)),0.),90.)*.5*wet; } vec3 r=reflect(-V,n); em+=mix(vec3(.004,.003,.002),vec3(.06,.036,.016),smoothstep(.42,.64,texture2D(uNoise,(vO.xz+r.xz/max(r.y,.12)*1.9)*.31).g))*pow(1.-max(dot(n,V),0.),3.)*wet; }
  if(vC.a>.3&&ly<.5){ // ── lamp glass: soot at the top, old dirt, hottest where you look straight through it
    float d=texture2D(uNoise,vec2(vO.x+vO.z,vO.y)*1.3+pid).g,s1=texture2D(uNoise,vec2((vO.x+vO.z)*2.3,vO.y*.35)).g,k=smoothstep(.36,.62,d*.55+s1*.45),see=abs(dot(normalize(uCam-vW),gn)); alb*=mix(.3,.8,k); em*=mix(vec3(.38,.25,.14),vec3(1.),k)*mix(vec3(.5,.3,.16),vec3(1.12,1.04,.9),form>1.5?.7:see*see); if(vC.r>vC.g) em=em*vec3(1.,.75,.6)+dot(em,vec3(.3,.55,.15))*vec3(.1,.05,.06)*see; // amber, never lemon
    if(form>1.5){ float h=wh(floor(vec2(vO.x+vO.z,vO.y)/vec2(.17,.21))+uSeed.xy*9.); em*=h<.08?vec3(.12):vec3(.5+.5*h,.42+.52*h,.3+.6*h); } }
  if(vC.a<.05&&ly<.5&&form<2.5){ float d=texture2D(uNoise,vO.xz*.37+vO.y*.29+pid).g; alb=mix(alb,lum*tx*vec3(1.12,1.,.82),.35)*(.45+.6*d); }`;
const HULL = /* glsl */ `
  em=vec3(0.); { float Y=vO.y,hand=sign(vO.x); bool tr=abs(vOn.z)>.75&&vO.z>0.; float al=tr?vO.x:vO.z; int kd=vKin.w>1.5?1:0; vec2 w=vec2(vO.z+vO.x*.6,Y); float broad=texture2D(uNoise,w*vec2(.09,.16)+uSeed.zx).g,fine=texture2D(uNoise,w*vec2(.9,1.1)).g,run=texture2D(uNoise,vec2(al*1.3+hand*.31,Y*.14)+uSeed.xy).g,run2=texture2D(uNoise,vec2(al*3.1+hand*.17,Y*.24)+uSeed.yz).g;
    alb*=mix(vec3(1.),vec3(1.16,.97,.76),smoothstep(0.,.02,alb.r-alb.b)); // bare planks stay warm under a blue sky
    alb*=mix(.72,1.3,smoothstep(.36,.62,broad))*mix(1.,.82,smoothstep(1.9,.5,Y)); alb=mix(alb,dot(alb,vec3(.3,.55,.15))*vec3(1.1,1.,.86),.35*smoothstep(.5,.62,texture2D(uNoise,vec2(al*.07,Y*.4)+uSeed.wz).g));
    float weep=0.; // rust that has run down the side
    // old wounds: riveted plates, crude boards, and scars nobody has mended
    vec2 cs=vec2(2.7,1.3),cq=vec2(al,Y+.35)/cs+vec2(hand*37.+(tr?9.5:0.)+uSeed.x*5.,0.),ci=floor(cq); float c1=wh(ci+uSeed.yz*73.),c2=wh(ci*1.3+uSeed.xw*41.+7.),c3=fract(c1*31.7+c2*9.3);
    if(c1>.45&&Y>-.5){ vec2 c=(fract(cq)-.5)*cs-(vec2(c2,c3)-.5)*vec2(1.1,.34); float ti=(c3-.5)*.44; c=mat2(cos(ti),sin(ti),-sin(ti),cos(ti))*c;
      if(c2<.42){ vec2 h=vec2(.3+.2*c3,.2+.09*fract(c3*7.)),e=h-abs(c); float d=min(e.x,e.y)-(.05-.05*smoothstep(0.,.05,length(max(.05-e,0.)))) +.05,in1=smoothstep(0.,.008+px*.5,d+(fine-.5)*.012); alb*=1.-.6*smoothstep(-.06,0.,d)*(1.-in1);
        float Hp=0.,gl,a=e.x<e.y?c.y:c.x,r=length(vec2(min(e.x,e.y)-.04,(fract(a/.105+.5)-.5)*.105)),rv=smoothstep(.021,.009,r)*near; vec3 m=iron(w*1.1+c3,-.005+.03*c3,Hp,gl); m*=1.-.5*smoothstep(.036,.02,r)*(1.-rv)*near; alb=mix(alb,m,in1); gloss=mix(gloss,gl,in1); H=mix(H,Hp+.02*smoothstep(0.,.02,d)+rv*.009,in1);
        weep=max(weep,smoothstep(h.x+.03,h.x-.06,abs(c.x))*smoothstep(-h.y-.5,-h.y,c.y)*(1.-in1)*step(c.y,0.)*1.1); }
      else if(c2<.76){ float a2=(c3-.5)*.1,r=floor((c.y+.3)/.2),yy=fract((c.y+.3)/.2)*.2-.1+c.x*a2*(r-1.),L=.42+.16*wh(r+c3*50.); float xx=c.x-(wh(r*3.+c2*90.)-.5)*.2,d=min(.088-abs(yy),L-abs(xx)+(fine-.5)*.03),in1=smoothstep(0.,.008+px*.5,d)*step(-.5,r)*step(r,2.5); alb*=1.-.55*smoothstep(-.06,0.,d)*(1.-in1)*step(-1.5,r)*step(r,3.5);
        float g=texture2D(uNoise,vec2(c.x*.5+r*.37,yy*6.)).g,t=wh(r+c2*70.); vec3 b=mix(vec3(.27,.2,.13),vec3(.15,.115,.085),t)*(.45+1.1*g); vec2 nd=vec2(abs(abs(xx)-L+.075),abs(abs(yy)-.04)); float nl=smoothstep(.017,.012,max(nd.x,nd.y))*near; b*=1.-.5*smoothstep(.05,.015,length(nd))*near; b=mix(b,vec3(.17,.06,.02),nl); alb=mix(alb,b,in1); H=mix(H,.02*smoothstep(0.,.016,d)+nl*.005+g*.004,in1); gloss*=1.-in1; }
      else { float r=length(c*vec2(.85,1.)),spl=texture2D(uNoise,vec2(atan(c.y,c.x)*.95+c3*5.,.37)).g-.5,R=.1+.06*c3,rs=length(c*vec2(.42,1.3))+(fine-.5)*.16+spl*.22,ho=smoothstep(R+.015,R-.03,r+spl*.12); alb*=1.-.62*smoothstep(.55,.08,r+spl*.3); alb=mix(alb,vec3(.34,.22,.12)*(.35+1.2*fine),smoothstep(R+.09,R+.02,rs)*.9); alb=mix(alb,vec3(.012,.01,.009),ho); H-=ho*.03-smoothstep(R+.09,R+.02,rs)*fine*.012; gloss*=1.-ho; } }
    if(!tr){ for(int i=0;i<7;i++){ vec4 q=uRs[i+kd*7],m=uRt[i+kd*7]; if(m.y<=0.) continue; float k=clamp(floor((al-q.x)/max(q.z,.01)+.5),0.,m.x),dx=abs(al-q.x-k*q.z),dy=q.y-Y; weep=max(weep,smoothstep(m.y*(1.+dy*.35),m.y*.3,dx+(fine-.5)*.05)*smoothstep(-.03,.03,dy)*smoothstep(q.w,q.w*.15,dy)*(.65+.35*wh(k+q.x))); }
      // powder smoke round the gun ports
      vec4 gp=uGp[kd]; float gz=min(min(abs(al-gp.x),abs(al-gp.y)),abs(al-gp.z)); vec2 s=vec2(gz,(Y-gp.w)*.8); alb*=1.-.72*smoothstep(1.15,.25,length(s)+(broad-.5)*.9+(fine-.5)*.3); }
    // every nail row weeps, some more than others; then the long streaks of the sheer
    float nc=al/.62,ni=floor(nc); weep=max(weep,smoothstep(.034,.006,abs(nc-ni-.5+(texture2D(uNoise,vec2(ni*.37,Y*.3)).g-.5)*.07)*.62)*smoothstep(.46,.58,run+.04)*step(.3,wh(ni+hand*17.+uSeed.z*50.))*.9);
    weep*=smoothstep(.34,.56,run2)*1.15; weep=clamp(weep*smoothstep(-.2,.35,Y),0.,1.); alb=mix(alb,alb*vec3(.8,.4,.2)+vec3(.075,.021,.004)*(.4+1.2*fine),weep*.88); gloss*=1.-.6*weep;
    alb*=1.-.3*smoothstep(.54,.64,run2)*smoothstep(.45,.6,broad+.06);
    // the water's edge: salt bloom, a dark wet band, green weed, barnacles in crusts
    float e=Y+(broad-.5)*.7+(run-.5)*.5,grit=texture2D(uNoise,w*vec2(4.3,2.9)+.7).g,tide=smoothstep(.035,.0,abs(e-.66-(fine-.5)*.1))+.6*smoothstep(.02,.0,abs(e-.8-(fine-.5)*.14))+.45*smoothstep(1.05,.66,e)*smoothstep(.55,.72,run2+(grit-.5)*.5);
    alb=mix(alb,vec3(.36,.335,.28),clamp(tide,0.,1.)*smoothstep(.45,.64,grit)*smoothstep(.5,.6,e)*.3); float wb=smoothstep(.62,.5,e+(fine-.5)*.2); alb*=1.-.62*wb; gloss=max(gloss,wb*.34);
    float weed=smoothstep(.34,-.02,e+(fine-.5)*.35); alb=mix(alb,mix(vec3(.018,.036,.012),vec3(.085,.12,.028),fine)*(.5+1.2*run2),weed*.86); H+=weed*fine*.01;
    if(e<.5){ vec4 c5=texture2D(uNoise,w*.83+.2),c6=texture2D(uNoise,w*1.9); float crust=smoothstep(.47,.57,texture2D(uNoise,w*.27+uSeed.wx).g*.7+c5.g*.3+smoothstep(.3,-.9,Y)*.1)*smoothstep(.36,.1,e),b1=smoothstep(.34,.08,c5.r)*smoothstep(.45,.52,c6.g)*crust,b2=smoothstep(.36,.1,c6.r)*smoothstep(.1,.6,crust)*(1.-b1);
    float bb=max(b1,b2); alb=mix(alb,mix(vec3(.17,.16,.115),vec3(.37,.34,.27),c5.g)*(.35+.75*bb),bb*.85); alb*=1.-.4*crust*(1.-bb); H+=(b1*.02+b2*.01)*(.5+.5*near); gloss*=1.-bb; }
    if(drown>.5) em+=vec3(.02,.42,.34)*(.16+.84*uNight)*(smoothstep(.75,-.1,e+(fine-.5)*.6)*smoothstep(.5,.63,grit*.45+fine*.55)*smoothstep(.4,.58,broad)*.6+weep*.26*smoothstep(.42,.6,broad*.6+fine*.4));
  }`;
/** The deck: pale where feet go, scorched at the guns, dark and damp in the corners. */
const DECK = /* glsl */ `if(slot>2.5&&slot<3.5&&gn.y>.5&&vO.y>uDim.w-.3){ float x=vO.x,z=vO.z,ax=abs(x),hb=beam(z),wk; if(vO.y>uDk.x-.3){ vec2 d=vec2(x,z-uDk.w-.85),a=vec2(1.75,uDk.y),b=vec2(.3,uDk.w+.8)-a,c=vec2(ax,z)-a; wk=max(exp(-dot(d,d)*1.5)*1.15,exp(-pow(length(c-b*clamp(dot(c,b)/dot(b,b),0.,1.))*2.1,2.))); }
      else { float rc=length(vec2(x,z-uDk.z)); wk=exp(-pow((ax-1.3)*1.7,2.))*smoothstep(uDk.z-.6,uDk.z+.8,z); wk=max(wk,exp(-pow((rc-1.3)*1.9,2.))); wk=max(wk,exp(-pow((z-uDk.y+1.5)*1.5,2.))*smoothstep(2.9,2.2,ax));
        for(int i=0;i<3;i++){ float dz=z-uGz[i],gx=hb-.5-ax; if(abs(dz)<1.3&&gx<2.1){ float so=smoothstep(1.,.1,length(vec2(gx*.75,dz))+(A.g-.5)*.8); old*=1.-.72*so; wk*=1.-so; float tr=smoothstep(.05,.02,abs(abs(dz)-.385)+(B.g-.5)*.04)*smoothstep(0.,.3,gx)*smoothstep(1.9,1.3,gx); old=mix(old,vec3(.3,.235,.165)*(.5+B.g),tr*.6); H-=tr*.003; } } }
      wk*=.5+A.g; old*=.42; old=mix(old,vec3(.43,.345,.245)*(.5+.72*B.g)*(.82+.25*k3),clamp(wk,0.,1.)*.86); float da=smoothstep(.6,.05,hb*.96-ax+(A.g-.5)*.9)*smoothstep(.0,.4,1.-wk); old=mix(old,vec3(.035,.034,.022)*(.6+.9*B.g),da*.8); gloss=max(gloss,da*.28); }
    else if(slot<.5||vO.y<uDim.w-.3) old*=dry>.5?.8:1.;`;
/** Is this point inside the hull (and so dry, though it may be below the level of the sea)? uDim = half beam, length, floor of the hold, main deck. */
const DRY_HEAD = 'uniform vec4 uDim; float beam(float z){ float u=z/uDim.y+.5; float k=max(0.,1.-u/.46),a=max(0.,(u-.6)/.4); return uDim.x*(1.-k*k)*(1.-.22*a*a); } float inHull(vec3 q){ return step(uDim.z-.6,q.y)*step(abs(q.z),uDim.y*.5-.02)*step(abs(q.x),beam(q.z)*.925); }', DRY_VERT = `
  #ifndef HI
  dry=inHull(p);
  #endif`, DRY_FRAG = 'dry=inHull(vO);';
const KINDS: ShipKind[] = ['cutter', 'brig'], dims = { cutter: dimOf('cutter'), brig: dimOf('brig') };
/** Sizes of a ship, and where its deck gets its wear: quarterdeck, break, capstan, wheel; and the guns. */
function dimOf(k: ShipKind) { const s = SHIPS[k], z = guns(k); return { uDim: { value: new THREE.Vector4(s.B / 2, s.L, s.holdY, s.deckY) }, uDk: { value: new THREE.Vector4(s.qdY, s.zq, s.capstan.z, s.wheel.z) }, uGz: { value: [z[0], z[1], z[2] ?? 99] } }; }
function guns(k: ShipKind) { return [...new Set(SHIPS[k].cannons.map((c) => c.z))]; }
/** Everywhere rust runs down the ship's side: rows of (z of the first, height, distance to the next, how far it runs) with (how many more, half width). */
const weeps = () => {
  const a: THREE.Vector4[] = [], b: THREE.Vector4[] = [], gp: THREE.Vector4[] = []; for (const k of KINDS) { const s = SHIPS[k], F = new Form(s), from = a.length, add = (z: number, y: number, dz: number, run: number, more: number, w: number) => { a.push(new THREE.Vector4(F.side(z, y).z, y, dz, run)); b.push(new THREE.Vector4(more, w, 0, 0)); };
    add(-F.H + 1.1, F.sheer(-F.H + 1.1) - 0.4, 0, 2.1, 0, 0.17); add(-F.H * 0.72, F.rail(-F.H * 0.72) - 0.75, 0, 1.6, 0, 0.2); for (const m of s.masts) add(m.z - (F.big ? 0.5 : 0.95), F.sheer(m.z) - 0.6, (F.big ? 1.75 : 1.4) / 3, 1.5, 3, 0.07); for (const z of guns(k)) add(z - 0.3, F.sill + 0.05, 0.6, 1.7, 1, 0.075);
    while (a.length < from + 7) { a.push(new THREE.Vector4()); b.push(new THREE.Vector4()); } const z = guns(k); gp.push(new THREE.Vector4(z[0], z[1], z[2] ?? 99, F.sill + 0.3)); }
  return { uRs: { value: a }, uRt: { value: b }, uGp: { value: gp } };
};
const AGED = WEAR.replace('DECK', DECK), SHIP_HEAD = 'uniform vec4 uDk; uniform float uGz[3];' + WEAR_HEAD, BEND = '\n  n=bend(n,H);';
/** Everything on board that does not move. */
export const shipMat = (k: ShipKind) => (_ship[k] ??= makeMat('base', { uniforms: { ...dims[k] }, vhead: DRY_HEAD + WEAR_VHEAD, vert: WEAR_VERT + DRY_VERT, fhead: DRY_HEAD + SHIP_HEAD, cut: DRY_FRAG, frag: AGED + BEND })); const _ship: Partial<Record<ShipKind, THREE.ShaderMaterial>> = {};

/** Outer planking: as above, and then everything the sea and other people's guns have done to it. */
export const hullMat = () => (_hull ??= makeMat('base', {
  uniforms: weeps(), vhead: WEAR_VHEAD, vert: WEAR_VERT + `
  #ifndef HI
  c4.a=0.; { float q=floor(p.z*.55+kin.y*.37),h=fract(sin(q*12.9+kin.y*7.7+uSeed.x*40.+sign(p.x))*437.5); // a patchwork of planks, each row of corners its own
    bool pt=kin.x>1.5&&kin.x<2.5; if(h>(pt?.95:.84)) c4.rgb=vec3(.56,.44,.31); else if(h<.12&&!pt) c4.rgb=vec3(.36,.2,.15); else c4.rgb*=.66+.5*h; if(fract(h*7.3)>.8) c4.rgb=mix(c4.rgb,vec3(.5,.27,.15),.55); }
  if(p.y<.9) c4.rgb*=mix(vec3(.42,.5,.34),vec3(1.),smoothstep(.2,.9,p.y));
  #endif`,
  fhead: 'uniform vec4 uRs[14],uRt[14],uGp[2];' + WEAR_HEAD, frag: WEAR.replace('DECK', '') + HULL + BEND,
})); let _hull: THREE.ShaderMaterial;

/** Ropes never get thinner than about a pixel, so that far rigging does not sparkle. `ext.x` is the rope radius. */
export const ropeMat = () => (_rope ??= makeMat('base', {
  vhead: 'attribute vec4 ext;' + WEAR_VHEAD, vert: 'vRim=rim; vKin=kin; p+=warp(p);', wvert: 'float rd=distance(wp,uCam); \n#ifdef HI\nwp+=wn*clamp(rd*.0011-ext.x,0.,.05);\n#else\nwp+=wn*clamp(rd*.0036-ext.x,0.,.1);\n#endif\n',
  fhead: WEAR_HEAD, frag: 'vec2 rq=vT.xy; float tw=abs(fract((rq.x*9.+rq.y*5.))-.5)*2.,ol=texture2D(uNoise,vec2(rq.x*.23+vKin.y*.13,vKin.y*.37)).g; alb=mix(alb,dot(alb,vec3(.3,.55,.15))*vec3(1.15,1.,.8),.45)*(.3+.75*ol); alb*=.62+.5*tw; ao*=.7+.3*tw;',
})); let _rope: THREE.ShaderMaterial;

/** Motion of everything on board that turns, slides or swings, in one draw call. See `PART` in movers.ts for the codes. */
export const MOVE_GLSL = /* glsl */ `
attribute vec4 ext,ext2; uniform vec4 uGear; uniform vec4 uGear2; uniform vec4 uHang; uniform vec4 uGun[6];
void spin(inout vec3 v,inout vec3 n,vec3 c,vec3 ax,float a){ float s=sin(a),k=cos(a); v-=c; v=v*k+cross(ax,v)*s+ax*dot(ax,v)*(1.-k)+c; n=n*k+cross(ax,n)*s+ax*dot(ax,n)*(1.-k); }`;
export const MOVE_VERT = /* glsl */ `
  { float code=floor(ext.w+.5); vec3 c=ext.xyz;
  if(code<.5){}
  else if(code<1.5){ float am=ext2.x, ph=ext2.y; float sw=sin(t*1.7+ph)*.35+sin(t*2.63+ph*1.7)*.2; spin(p,n,c,vec3(0.,0.,1.),am*(uHang.x+sw*uHang.z)); spin(p,n,c,vec3(1.,0.,0.),am*(uHang.y+cos(t*1.43+ph)*.3*uHang.z)); }
  else if(code<2.5) spin(p,n,c,vec3(0.,0.,1.),uGear.x);
  else if(code<3.5){ vec2 d=p.xz-c.xz; float r=length(d); if(r>.3&&ext2.x>.5){ p.xz=c.xz+d/r*(.3+(r-.3)*uGear2.x); } spin(p,n,c,vec3(0.,1.,0.),ext2.x>1.5?uGear2.z:uGear.y); }
  else if(code<4.5) spin(p,n,c,vec3(0.,1.,0.),uGear.z);
  else if(code<5.5){ p.y-=uGear.w*ext2.x; p.z-=uGear.w*ext2.x*.22; spin(p,n,c-vec3(0.,uGear.w*ext2.x,0.),vec3(1.,0.,0.),sin(t*1.3)*.06*(1.-uGear2.y)*ext2.x); }
  else { int g=int(ext2.x+.5); vec4 G=uGun[g]; float side=ext2.y;
    if(code<6.5){ spin(p,n,c,vec3(1.,0.,0.),G.y); } // barrel
    if(code<7.5){ float yaw=side>0.?-1.570796+G.x:1.570796+G.x; spin(p,n,vec3(0.),vec3(0.,1.,0.),yaw); p+=vec3(ext2.z-side*G.z,0.,ext2.w); } // barrel and carriage run in and out
    else if(code<8.5) spin(p,n,c,vec3(0.,0.,1.),-side*G.w); // port lid
    else { float k=ext2.z; p.x-=side*G.z*k; p.y-=(1.-k)*k*.0; } } // gun tackle
  }`;
export type MoveU = { uGear: { value: THREE.Vector4 }; uGear2: { value: THREE.Vector4 }; uHang: { value: THREE.Vector4 }; uGun: { value: THREE.Vector4[] } };
export const moverMat = (k: ShipKind, u: MoveU) => makeMat('base', { vhead: MOVE_GLSL + DRY_HEAD + WEAR_VHEAD, vert: MOVE_VERT + WEAR_VERT + DRY_VERT, fhead: DRY_HEAD + SHIP_HEAD, cut: DRY_FRAG, frag: AGED + BEND, uniforms: { ...u, ...dims[k] } as never });

/** Water that has come into the hold. */
export const floodMat = () => (_flood ??= rawMat({
  transparent: true, side: THREE.DoubleSide, depthWrite: false,
  vertexShader: LIGHT_GLSL + 'varying vec3 vW; varying vec3 vO; void main(){ vec3 p=position; float t=uFogP.w; p.y+=sin(t*1.7+p.x*1.3+p.z*.8)*.035+sin(t*2.6-p.z*1.7)*.02; vO=p; vW=(modelMatrix*vec4(p,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }',
  fragmentShader: LIGHT_GLSL + /* glsl */ `uniform sampler2D uNoise; varying vec3 vW,vO;
  void main(){ float t=uFogP.w; vec4 a=texture2D(uNoise,vO.xz*.16+vec2(t*.021,t*.013)), b=texture2D(uNoise,vO.zx*.31-vec2(t*.017,-t*.024)); vec3 n=normalize(vec3((a.b-.5)*.5+(b.b-.5)*.4,1.,(a.a-.5)*.5+(b.a-.5)*.4)); vec3 V=normalize(uCam-vW); float f=1.-max(dot(n,V),0.); f*=f;
    vec3 l=uAmbSky*.7+lampsAt(vW,n); vec3 c=mix(vec3(.02,.1,.13),vec3(.06,.27,.28),.3+.6*a.g)*l*1.2; c+=l*f*f*.35; float net=min(a.r,b.r); c+=l*net*net*net*.5; vec3 h=normalize(V+normalize(vec3(.1,1.,.2))); c+=l*pow(max(dot(n,h),0.),90.)*.9; gl_FragColor=vec4(outc(c),.8+.15*f); }`,
})); let _flood: THREE.ShaderMaterial;

/** Jets of water pressing in through a breach. uv.x runs along the jet, uv.y across; uLevel is the height of the water in the hold, where they end. */
export const jetMat = (u: { uLevel: THREE.IUniform<number> }) => rawMat({
  transparent: true, side: THREE.DoubleSide, depthWrite: false, uniforms: u as never,
  vertexShader: LIGHT_GLSL + 'uniform float uLevel; varying float vH; varying vec2 vU; varying vec3 vW; void main(){ vec3 p=position; float t=uFogP.w; float w=sin(t*9.+uv.x*7.)*.03*uv.x; p.y+=w; p.z+=sin(t*7.+uv.x*5.)*.03*uv.x; vU=uv; vec4 q=instanceMatrix*vec4(p,1.); vH=q.y-uLevel; vW=(modelMatrix*q).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }',
  fragmentShader: LIGHT_GLSL + /* glsl */ `uniform sampler2D uNoise; varying float vH; varying vec2 vU; varying vec3 vW;
  void main(){ float t=uFogP.w; float a=texture2D(uNoise,vec2(vU.x*.5-t*1.3,vU.y*.35)).g, b=texture2D(uNoise,vec2(vU.x*1.1-t*2.1,vU.y*.7+.3)).g; float body=smoothstep(.34,.62,a*.6+b*.55-vU.x*.16); float al=body*smoothstep(1.,.72,vU.x)*.85*smoothstep(-.05,.16,vH); if(al<.02) discard; vec3 l=uAmbSky*.9+uSunCol*.25+lampsAt(vW,vec3(0.,1.,0.)); gl_FragColor=vec4(outc(mix(vec3(.3,.62,.68),vec3(.95,1.,1.),smoothstep(.5,.72,b))*l),al); }`,
});
