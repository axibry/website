import { DAY, NIGHT, NIGHT_LAMPS } from "./lamps.js";
import { TAIL_JOINTS } from "./cats.js";
import { SCREEN_GLSL } from "./screen.js";
// Static lamp arrays compiled as GLSL constants so Three.js doesn't re-flatten and compare 138 floats across 123 materials every frame
const glF = n => { const s = Number(n).toFixed(6).replace(/0+$/, ""); return s.endsWith(".") ? s + "0" : s; };
const glV3 = ([x, y, z]) => `vec3(${glF(x)},${glF(y)},${glF(z)})`;
const glP3 = ([x, y, z]) => glV3([x, z, -y]); // Blender -> Three.js P(x, y, z)
const LAMPS_GLSL = `
const vec3 LP[5]=vec3[5](${DAY.map(l => glP3(l[0])).join(",")});
const vec3 LC[5]=vec3[5](${DAY.map(l => glV3(l[1])).join(",")});
const float LR2[5]=float[5](${DAY.map(l => glF(1 / (l[2] * l[2]))).join(",")});
const float LW[5]=float[5](${DAY.map(l => glF((l[1][0] + l[1][1] + l[1][2]) * 0.4)).join(",")});
const vec3 NP[${NIGHT_LAMPS}]=vec3[${NIGHT_LAMPS}](${NIGHT.map(l => glP3(l[0])).join(",")});
const vec3 NC[${NIGHT_LAMPS}]=vec3[${NIGHT_LAMPS}](${NIGHT.map(l => glV3(l[1])).join(",")});
const float NR2[${NIGHT_LAMPS}]=float[${NIGHT_LAMPS}](${NIGHT.map(l => glF(1 / (l[2] * l[2]))).join(",")});`;
// where the gate in the forest stands, for its light on the path
const GATE="vec3(1.9,1.6,-20.)";
const NOISE=`
float h1(float n){return fract(sin(n*91.345)*47453.5453);}
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec2 h22(vec2 p){float n=h2(p);return vec2(n,h2(p+n*7.13+1.7));}
float h2f(vec2 p){p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 a=fract(i*vec2(123.34,456.21)),b=fract((i+1.)*vec2(123.34,456.21));return mix(mix(h2f(a),h2f(vec2(b.x,a.y)),f.x),mix(h2f(vec2(a.x,b.y)),h2f(b),f.x),f.y);}
float fbm(vec2 p){return vn(p)*.6+vn(p*2.1+7.)*.28+vn(p*4.3+3.)*.12;}
`;
const VORO=`
// distance to the nearest voronoi border
float voro(vec2 x){vec2 n=floor(x),f=fract(x),mg,mr;float md=8.;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(i,j),r=g+h22(n+g)*.8+.1-f;float d=dot(r,r);if(d<md){md=d;mr=r;mg=g;}}
 md=8.;for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){vec2 g=mg+vec2(i,j),r=g+h22(n+g)*.8+.1-f;if(dot(mr-r,mr-r)>1e-5)md=min(md,dot(.5*(mr+r),normalize(r-mr)));}return md;}
`;
// rare cel-shaded nocturnal shooting star across the canopy gap (starCfg: first s, period s; absent at 3.2 s & reduced motion).
// Shared by skyFrag and IS_SKY==1 so atmospheric meteors pass in front of the moon and ringed planet, yet behind the forest.
const SHOOTING_STAR=`
vec4 shootingStar(vec3 d){
 if(time<starCfg.x) return vec4(0.);
 float cyc=floor((time-starCfg.x)/starCfg.y);
 float jit=starCfg.y>20.?h1(cyc*13.7+4.2)*18.:0.;
 float u=(time-starCfg.x-cyc*starCfg.y-jit)/1.45;
 if(u<=0.||u>=1.) return vec4(0.);
 float k=mod(cyc,3.);
 vec2 a=k<.5?vec2(.24,.118):k<1.5?vec2(-.13,.110):vec2(.26,.165);
 vec2 b=k<.5?vec2(-.13,.015):k<1.5?vec2(.24,.018):vec2(-.11,.028);
 vec2 p=vec2(atan(d.x,-d.z),asin(d.y)),dir=b-a; float L=length(dir); vec2 fwd=dir/L,perp=vec2(-fwd.y,fwd.x);
 float headS=u*(1.2-.2*u),life=smoothstep(0.,.10,u)*(1.-smoothstep(.80,1.,u));
 float tailL=(.11+.045*smoothstep(0.,.4,u))*smoothstep(0.,.18,u)*(1.-smoothstep(.70,1.,u));
 vec2 hp=a+dir*headS,rel=p-hp; float along=-dot(rel,fwd),across=abs(dot(rel,perp));
 vec4 s=vec4(0.);
 if(along>0.&&along<tailL){
  float t=along/tailL,taper=pow(1.-t,1.35),wOut=.0034*taper*life,wIn=.0015*taper*life;
  if(across<wOut) s=vec4(.52,.86,1.,t<.72?.92:.52);
  if(across<wIn&&t<.78) s=vec4(1.,.96,.76,1.);
 }
 vec2 q=abs(rel); float r=.0052*life*(.85+.15*sin(u*32.));
 float star4=max(step(q.x+q.y,r*.82),step(min(q.x,q.y)*5.5+max(q.x,q.y),r*2.4));
 if(star4>.5) s=vec4(1.,.99,.86,1.);
 for(int i=1;i<=3;i++){
  float fi=float(i),td=tailL*(.26+.26*fi);
  vec2 fp=hp-fwd*td+perp*(h1(cyc*19.+fi*7.3)-.5)*.0048,fq=abs(p-fp);
  if(fq.x+fq.y<.0016*life*(1.-.16*fi)&&s.a<.9) s=vec4(.88,.95,1.,.9);
 }
 return s;
}`;
export const vert=`invariant gl_Position; in vec4 color; in vec3 _lamp; out vec3 vP,vN,vV,vL; out vec2 vUv; out vec4 vC; uniform vec3 sway; uniform float time;
// the cats (cats.js), only in the materials that hold part of one (main.js defines RIG): SwiftShader pays for this on every
// vertex that has it, branch taken or not. _rig: (part/31, how much the head's turn and the breath carry it, how far along the
// tail). Parts 1-7 are the tabby's, 9-15 the calico's: body, head, ear, ear, eye, eye, tail. Each is posed in its cat's own
// frame (Blender's axes), q
#ifdef RIG
in vec4 _rig; uniform float rig;
uniform mat4 catW[2],catL[2],tailM[${2 * TAIL_JOINTS}]; uniform vec4 headQ[2],neckQ[2],crane[2],earQ[4],breath[2],blink; uniform vec3 headP[2],earP[4],eyeC[4],eyeU[4],breathC[2]; uniform vec2 tailS[2];
vec3 qrot(vec4 q,vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
vec4 qpart(vec4 q,float h){ float a=acos(clamp(q.w,-1.,1.)),s=sin(a); return s<1e-5?vec4(0,0,0,1):vec4(q.xyz*(sin(h*a)/s),cos(h*a)); }
vec2 ramp(float a,float b,float x){ float t=clamp((x-a)/(b-a),0.,1.); return vec2(t*t*(3.-2.*t),6.*t*(1.-t)/(b-a)); } // smoothstep and its slope
void pose(inout vec3 p,inout vec3 n){
 int g=int(_rig.x*31.+.5),c=g>8?1:0,k=g-8*c; vec3 q=(catL[c]*vec4(p,1.)).xyz,m=mat3(catL[c])*n;
 if(k==3||k==4){ int e=2*c+k-3; q=earP[e]+qrot(earQ[e],q-earP[e]); m=qrot(earQ[e],m); }
 if(k==5||k==6){ int e=2*c+k-5; q-=eyeU[e]*dot(q-eyeC[e],eyeU[e])*blink[e]; } // the lids meet
 if(k==7){ float u=(_rig.w-tailS[c].x)/tailS[c].y; // each joint's turn is spread over the length after it
  if(u>0.){ int j=int(u); mat4 T; if(j>=${TAIL_JOINTS}) T=tailM[c*${TAIL_JOINTS}+${TAIL_JOINTS - 1}]; else { float f=smoothstep(0.,1.,fract(u)); T=(j>0?tailM[c*${TAIL_JOINTS}+j-1]:mat4(1.))*(1.-f)+tailM[c*${TAIL_JOINTS}+j]*f; }
   q=(T*vec4(q,1.)).xyz; m=mat3(T)*m; } }
 q+=breath[c].x*_rig.z*(q-breathC[c])*breath[c].yzw;
 vec3 o=q;
 if(_rig.y>0.){ vec4 r=qpart(k==1?neckQ[c]:headQ[c],_rig.y); q=headP[c]+qrot(r,q-headP[c]); m=qrot(r,m); }
 // craning: the head goes all the way, the sitting one's body the higher up the more, the lying one's the nearer its neck
 if(k<7){ float u=1.; vec3 g=vec3(0),T=crane[c].xyz;
  if(k==1&&c==0){ vec2 z=ramp(.05,.26,o.z); u=z.x; g.z=z.y; }
  else if(k==1){ vec2 d=o.xy-headP[1].xy; float l=max(length(d),1e-4); vec2 a=ramp(.15,.045,l),z=ramp(.02,.1,o.z); u=a.x*z.x; g=vec3(d/l*a.y*z.x,a.x*z.y); }
  m=normalize(m-g*dot(T,m)/(1.+dot(T,g)));
  float t=crane[c].w*u,S=sin(t),C=cos(t); mat2 R=mat2(C,S,-S,C); vec2 h=headP[c].xy;
  q+=T*u; q.xy=h+R*(q.xy-h); m.xy=R*m.xy; }
 p=(catW[c]*vec4(q,1.)).xyz; n=mat3(catW[c])*m; }
#endif
#ifdef WALKER
uniform mat4 joints[WALKER]; // the beast outside (walker.js): color.a is the joint that moves this point
#endif
void main(){
#ifdef WALKER
 mat4 J=joints[int(color.a+.5)]; vec4 w=J*vec4(position,1.); vec3 nw=mat3(J)*normal;
#else
 vec4 w=modelMatrix*vec4(position,1.); vec3 nw=mat3(modelMatrix)*normal;
#endif
#ifdef RIG
 if(rig>.5&&_rig.x>.01){ vec3 p=w.xyz; pose(p,nw); w.xyz=p; }
#endif
 if(sway.x>0.){
  if(sway.y>2.5){
   // hanging banners: top rod (uv.y=0) and bottom fringe/tassels (uv.y=1) stay locked; cloth billows gently out-of-plane
   float pin=sin(clamp(uv.y,0.,1.)*3.14159265);
   float ph=w.x*2.2+w.y*2.4;
   float b=sin(time*1.05+ph)+.35*sin(time*2.1+ph*1.5);
   w.z+=b*sway.x*pin;
  } else {
   // outside foliage: ground fronds (mode 1, or mode 2 below sway.z) stay rooted at uv.y=1; high canopies drift softly
   bool frond=sway.y>.5&&(sway.y<1.5||w.y<sway.z);
   float pin=frond?clamp(1.-uv.y,0.,1.):1.;
   float amp=frond&&sway.y>1.5?.032:sway.x;
   float ph=frond?w.x*1.4+w.z*1.1:w.x*.65+w.z*.55;
   float b=sin(time*1.05+ph)+.4*sin(time*2.15+ph*1.6);
   w.x+=b*amp*pin; w.z+=cos(time*.85+ph)*amp*.5*pin;
  }
 }
 vP=w.xyz; vN=normalize(nw); vUv=uv; vC=color; vL=_lamp; vec4 v=viewMatrix*w; vV=v.xyz; gl_Position=projectionMatrix*v; }`;
export const frag=`precision highp float; precision highp sampler2DShadow;
layout(location=0) out vec4 oC; layout(location=1) out vec4 oN; layout(location=2) out vec4 oI;
in vec3 vP,vN,vV,vL; uniform float baked; in vec2 vUv; in vec4 vC;
uniform float lineW,hotK; uniform vec3 hotA,hotB; uniform vec3 base,sunDir; uniform vec4 moonSun; uniform float jit,sky,time,seed,px; uniform sampler2D tex; uniform sampler2DShadow sunMap; uniform mat4 sunMat;
uniform float night,gleam,sheen,rust; uniform vec4 carried; // the walker's lantern
#if IS_SKY==1
uniform vec2 starCfg;
#endif
#if KIND==11
uniform vec3 hues[HUES];
#endif
#ifdef HELD
uniform mat4 held; // from where it is now to where it was modelled
#endif
${NOISE}
#if IS_SKY==1
${SHOOTING_STAR}
#endif
#if KIND==5
float dull=0.; // 1 where the metal has rusted: it doesn't shine there
#endif
#if KIND==2
${VORO}
// the plaster's cracks and low-frequency fbm fields, drawn once by bakeCracks into textures over crackBox (corner, 1/size)
uniform sampler2D crack,plasterFbm; uniform vec4 crackBox;
vec2 cracks(vec2 p,bool big,bool small){ vec2 u=(p-crackBox.xy)*crackBox.zw;
 if(all(greaterThanEqual(u,vec2(0.)))&&all(lessThanEqual(u,vec2(1.)))) return texture(crack,u).rg;
 vec2 q=p*1.25+vec2(fbm(p*3.),fbm(p*3.+9.))*.32; return vec2(big?voro(q):1.,small?voro(q*3.1):1.); }
#endif
// a constant-width ink line where d (any field) crosses 0; gone once the pattern is too fine to read
float ln(float d,float w){float f=max(fwidth(d),1e-6);return (1.-smoothstep(w-.6,w+.6,abs(d)/f));}
float fine(vec2 p,float n){return 1.-smoothstep(n*.5,n,max(length(dFdx(p)),length(dFdy(p))));}
vec3 hue(vec3 c,float a){const vec3 k=vec3(.57735);return c*cos(a)+cross(k,c)*sin(a)+k*dot(k,c)*(1.-cos(a));}
#if KIND==12
${SCREEN_GLSL}
#endif
#if IS_SKY==0 && OUTSIDE==0 && KIND!=6 && KIND!=10 && KIND!=12
${LAMPS_GLSL}
float shadow(){ vec3 n=normalize(vN); vec4 s=sunMat*vec4(vP+n*.03,1.); vec3 q=s.xyz*.5+.5; if(any(lessThan(q,vec3(0.)))||any(greaterThan(q,vec3(1.)))) return 0.; return texture(sunMap,vec3(q.xy,q.z-.0012)); }
// the room after dark: four flat tones again, but in the colours of whichever lamps are near, and I is how bright it is
vec3 nightTone(vec3 c,vec3 N,vec3 Vd,float ao,float moon,float edge,out float I){
 vec3 sum=baked>.5?vL:vec3(0.);
#if KIND==5 || KIND==9
 vec3 shine=vec3(0.),H=reflect(-Vd,N);
#if KIND==5
 float th=.976-.01*sheen-edge*.18;
#else
 float th=.965;
#endif
 float best=th;
 // the lamps' light is baked into the vertices, with its shadows, by scene/lamplight.py. Without that it is added up here, the same way
 if(baked>.5){
  for(int i=0;i<${NIGHT_LAMPS};i++){ vec3 L=NP[i]-vP; float d2=dot(L,L); if(d2<6.76){ float s=dot(H,L)*inversesqrt(d2); if(s>best){ best=s; shine=NC[i]; } } }
 } else {
  for(int i=0;i<${NIGHT_LAMPS};i++){ vec3 L=NP[i]-vP; float d2=dot(L,L); float invD=inversesqrt(d2);
   float f=1./(1.+d2*NR2[i]); sum+=NC[i]*clamp(dot(N,L)*invD*.75+.25,0.,1.)*f*f*2.4; // squared, so each lamp keeps to its own pool
   if(d2<6.76){ float s=dot(H,L)*invD; if(s>best){ best=s; shine=NC[i]; } } }
 }
#else
 if(baked<.5) for(int i=0;i<${NIGHT_LAMPS};i++){ vec3 L=NP[i]-vP; float d2=dot(L,L); float invD=inversesqrt(d2);
  float f=1./(1.+d2*NR2[i]); sum+=NC[i]*clamp(dot(N,L)*invD*.75+.25,0.,1.)*f*f*2.4; }
#endif
 I=dot(sum,vec3(.45,.4,.3))*(.4+.6*ao)+edge;
 vec3 tn=sum+.06; tn/=max(tn.r,max(tn.g,tn.b));
 vec3 t=I<.14?c*vec3(.18,.18,.37)+vec3(.04,.035,.12):I<.36?c*vec3(.42,.32,.5)+vec3(.04,.02,.09):I<.8?c*mix(vec3(.74,.64,.74),tn*.85,.5):c*mix(vec3(1.),tn,.6)*1.14+tn*.07;
 if(moon>.5){ vec3 mb=max(t,c*vec3(.5,.72,1.)+vec3(.05,.12,.24)); t=mix(t,mb,.2+.8*moonSun.w); }
#if KIND==5
 if(dull>.5) return t;
 vec3 S=shine/max(.001,max(shine.r,max(shine.g,shine.b)));
 if(best>th) t=mix(t,mix(t*1.2+c*.15,S,.35+.65*sheen),.24+.5*sheen);
 else if(dot(H,normalize(vec3(.1,.45,-1.)))>.935-edge*.18) t=mix(t,vec3(.42,.6,.9),.22+.38*sheen);
#elif KIND==9
 vec3 S=shine/max(.001,max(shine.r,max(shine.g,shine.b)));
 t=mix(t*.85,t*1.2+tn*.06,step(.5,dot(N,Vd))); if(best>.965) t=mix(S,vec3(1.),.4);
#endif
 return t; }
#endif
void main(){
 vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N; vec3 Vd=normalize(cameraPosition-vP); vec3 c=base; float ink=0.,id=vC.r,w=px;
#if KIND==11
 int hue_=int(vC.g+.5); c=hues[hue_]; bool shines=hue_>=HUES-2; // vC: part, colour, how much lighter than its shape says, joint
#elif KIND!=4 && KIND!=10
 c=mix(c,hue(c,(vC.g-.5)*.5)*(.82+.36*vC.g),jit);
#endif
#if IS_SKY==1
 vec3 lit=vec3(0.);
 float d=dot(N,normalize(vec3(.75,.35,.6))); if(base.g<.5){ float b=vP.y*.55+sin(vP.x*.35+vP.y*.2)*1.1; c=mix(c,vec3(1.,.72,.45),step(.45,fract(b*.33))); }
 if(night<1.){ lit=mix(c,vec3(1.,.83,.6),.12); if(d<.12) lit=mix(lit,vec3(.98,.6,.58),.62); }
 if(night>0.){ vec3 nl; // the moon in tonight's phase; the planet is a dim thing behind it
  if(sky>1.5){ float m=fbm(N.xy*2.3+5.); nl=m>.56?vec3(.74,.86,.95):m>.44?vec3(.87,.95,.98):vec3(.97,1.,.96);
   if(dot(N,moonSun.xyz)<0.){ nl=m>.5?vec3(.15,.21,.44):vec3(.18,.25,.49);
    if(moonSun.w<.08&&dot(N,Vd)<.34) nl=mix(nl,vec3(.38,.52,.74),.6*(1.-moonSun.w/.08)); } }
  else { nl=c*vec3(.42,.36,.66)+vec3(.05,.05,.16); if(d<.12) nl=mix(nl,vec3(.1,.08,.26),.7); }
  lit=night<1.?mix(lit,nl,night):nl; }
 if(night>0.){ vec4 st=shootingStar(normalize(vP-cameraPosition)); lit=mix(lit,st.rgb,st.a*night); }
 oC=vec4(lit,1.); oN=vec4(N,60.); oI=vec4(id,251./255.,.5,1.); return;
#else
#ifdef HELD
 vec3 at=(held*vec4(vP,1.)).xyz,a=abs(mat3(held)*N); // on what is turned as a whole (robot.js), the strokes stay where they were drawn
 vec2 p=a.y>a.x&&a.y>a.z?at.xz:a.x>a.z?at.zy:at.xy;
#else
 vec3 a=abs(N); vec2 p=a.y>a.x&&a.y>a.z?vP.xz:a.x>a.z?vP.zy:vP.xy;
#endif
#if KIND==1
 vec2 q=vec2(vUv.x*1.1,vUv.y*13.)+id*40.; float n=q.x*3.2+fbm(q*vec2(.9,.4)+vec2(0.,fbm(q*.5)*1.6))*4.; /* grain runs along the board, wavering, rather than closing into rings */ float f=fine(q,.55);
 float br=step(.42,vn(vec2(vUv.x*3.+id*9.,floor(n)*3.7))); ink=ln(fract(n)-.5,w*.7)*f*br*.85;
 vec2 k=vec2(vUv.x*.9+id*7.,vUv.y*4.); vec2 kc=floor(k)+.5; if(h2(kc+3.)>.86){ float d=length((k-kc)*vec2(3.2,1.)); ink=max(ink,max(ln(d-.28,w*.7),ln(d-.14,w*.7))*f); c*=d<.28?.82:1.; }
 c*=mod(floor(n),3.)==0.?.93:1.;
#elif KIND==2
 vec2 pu=(p-crackBox.xy)*crackBox.zw;
 bool inBox=all(greaterThanEqual(pu,vec2(0.)))&&all(lessThanEqual(pu,vec2(1.)));
 vec4 pf=inBox?texture(plasterFbm,pu):vec4(fbm(p*.75+4.),fbm(p*.9+14.),fbm(p*.8+31.),fbm(p*.5+2.));
 float fm1=pf.x,fm2=pf.y,fp=pf.z;
 if(fm1>.44||fm2>.56){
  vec2 v=inBox?texture(crack,pu).rg:cracks(p,fm1>.44,fm2>.56);
  if(fm1>.44) ink=ln(v.x-.012,w*.8)*smoothstep(.5,.56,fm1);
  if(fm2>.56) ink=max(ink,ln(v.y-.02,w*.6)*smoothstep(.62,.66,fm2));
 }
 c=mix(c,c*vec3(.9,.78,.92),step(.64,fp)); ink=max(ink,ln(fp-.64,w*.8)*.9);
 c=mix(c,c*vec3(1.04,.9,.86),step(.55,pf.w));
 vec2 s=p*9.,sc=floor(s); float stp=smoothstep(.34,.62,max(fm1,fp));
 if(stp>.01&&h2(sc)>.82){ vec2 sr=s-sc-.2-.6*h22(sc); float an=h2(sc+9.)*3.14,ca=cos(an),sa=sin(an); sr=mat2(ca,-sa,sa,ca)*sr; float dd=max(abs(sr.y)-.022,abs(sr.x)-.1); ink=max(ink,(1.-smoothstep(0.,.025,dd))*fine(s,.3)*stp*.42); }
#elif KIND==3
 vec2 s=p*11.+id*30.; float n=fbm(s*.35)*4.; ink=ln(fract(n)-.5,w*.6)*step(.58,vn(s*.6))*fine(s,.6)*.8; vec2 sc=floor(s); if(h2(sc)>.88) ink=max(ink,step(length(s-sc-.2-.6*h22(sc+5.)),.07)*fine(s,.3));
#elif KIND==4
 c=texture(tex,vUv).rgb;
#elif KIND==5
 vec2 s=p*14.+id*9.,sc=floor(s); if(h2(sc)>.92){ vec2 r=s-sc-.5; float dd=max(abs(r.x+r.y*.6)-.035,abs(r.y)-.24); ink=(1.-smoothstep(0.,.03,dd))*fine(s,.35)*.38; }
 if(rust>0.){ // where water sits: up from the feet, where the arches meet the beam, and in corners. The rest is sound paint
  float zf=vP.x<0.&&vP.z>0.?1.74:1.4, foot=smoothstep(.40,.0,vP.y-zf)*step(2.6,abs(vP.x)), head=smoothstep(.34,.05,length(vec2(abs(vP.x)-2.05,vP.y-3.0)));
  float m=vn(p*5.+9.)*.34+vn(p*13.+2.)*.2+vn(vec2(p.x*34.,p.y*2.6))*.46+.46*foot+.2*head+.3*smoothstep(.42,.16,vC.b)-.86+(rust-1.)*.62;
  if(m>-.05){ float e=rust<1.5?ln(m,w*.8):0.; if(m>0.){ dull=1.; float dp=m+(vn(p*17.)-.5)*.1; c=rust>1.5?(vn(p*6.)+.3*vn(vec2(p.x*30.,p.y*4.))>.72?vec3(.40,.24,.36):vec3(.30,.19,.36)):dp<.05?vec3(.93,.55,.25):dp<.2?vec3(.76,.36,.17):vec3(.52,.21,.15);
    vec2 u=p*52.,uc=floor(u); ink=h2(uc+7.)>.88?step(length(u-uc-.25-.5*h22(uc)),.17)*fine(u,.35)*.7:0.; } ink=max(ink,e); } }
#elif KIND==6
 float f=dot(N,Vd);
 if(night>0.&&base.r>.9&&base.g<.6&&base.b>.6&&length(vP-vec3(1.958,.412,-2.359))<.09){
  float p=.5+.5*sin((time-3.2)*1.3194689); // 0.21 Hz charging breath, synced with sound.js
  float th=mix(.6,mix(.74,.44,p),night);
  c=f>th?mix(c,vec3(1.,1.,.92),.65):c;
  c*=mix(1.,mix(.78,1.14,p),night);
 } else {
  c=f>.6?mix(c,vec3(1.,1.,.9),.6):c;
 }
#elif KIND==12
 c=terminal(vUv);
#elif KIND==7
 float s=OUTSIDE>0?2.2:9.; vec2 q=p*s+id*20.; float n=fbm(q*1.6)*5.; ink=ln(fract(n)-.5,w*.75)*step(.5,vn(q*2.7))*fine(q*1.6,.5)*.9; c*=mod(floor(n),2.)==0.?1.:.88; if(OUTSIDE==0) ink=max(ink*.0,ln(vUv.x-.5,w*.7));
#elif KIND==8
 float v=vUv.y*22.+id*5.; float b=floor(v/2.); if(h1(b+id*3.)>.62){ float z=abs(fract(vUv.x*14.)-.5)*1.4; float y=fract(v/2.)-.15; c=y>z?hue(c,1.1)*1.15:c; ink=ln(y-z,w*.8)*fine(vec2(vUv.x*14.,v),.4); } ink=max(ink,ln(fract(v/2.+.5)-.5,w*.7)*fine(vec2(v),.4));
#elif KIND==11
 vec2 q=vec2(vUv.x*4.5+h1(floor(vUv.y*15.))*7.,vUv.y*15.); float row=floor(q.y); // short strokes, lying along u
 ink=ln(fract(q.y)-.5+.3*sin(q.x*2.3+row*2.),w*.7)*step(.6,h2(vec2(row,floor(q.x))+id*9.))*smoothstep(0.,.2,fract(q.x))*fine(q,.6)*(hue_==0?.85:0.);
#elif KIND==10
 vec2 q=vec2(vP.x*.7+vP.z*.7,vP.y)*9.; float f=fbm(vec2(q.x*1.2,q.y*.8-time*2.2)+id)+.22-(q.y-5.6)*.12; c=f>.8?vec3(1.,.96,.7):f>.6?vec3(1.,.75,.2):f>.42?vec3(1.,.42,.12):vec3(.8,.16,.2);
#endif
 vec3 lit=c;
#if KIND==6 || KIND==10 || KIND==12
 lit=c*mix(vec3(1.),vec3(.98,.74,.46),night*float(OUTSIDE));
#if KIND==6
 if(base.r>.9&&base.g>.7&&base.b<.5) lit*=1.+.045*sin(time*5.3+id*19.)+.025*sin(time*11.7+id*7.);
#endif
#elif OUTSIDE==1
#if KIND==11
 float b=.5+2.*(hue_>0||gl_FrontFacing?vC.b:-.6), m0=.55; // no patches of light: they belong to the forest, and would slide over him as he walks. The inside of his coat is dark
#else
 float b=fbm(p*1.1+3.), m0=0.;
#endif
 if(night<1.){ float d=dot(N,normalize(vec3(.35,.8,-.25))); float I=d+b*.5; lit=I>.75?c*vec3(1.2,1.12,.92):I>.15?c:c*vec3(.5,.48,.82);
#if KIND==11
  if(hue_==0) lit=I>.3?c*(.95+.1*fract(vC.b*60.+.5)):I>.12?c*vec3(.76,.71,.88):c*vec3(.5,.48,.82); // his coat: no highlight, but a half-tone, and no two locks quite alike
#endif
 }
 if(night>0.){ float m=dot(N,normalize(vec3(-.25,.85,-.35)))+b*.5+m0; vec3 nl=m>.95?c*vec3(.4,.66,.86)+vec3(.05,.12,.2):m>.3?c*vec3(.2,.34,.56)+vec3(.015,.04,.11):c*vec3(.1,.14,.34)+vec3(.015,.02,.085);
  vec3 G=${GATE}-vP; float g2=dot(G,G); float g=clamp(dot(N,G)*inversesqrt(g2)*.6+.4,0.,1.)/(1.+g2*(1./14.))+(b-.5)*.1; if(g>.12) nl=mix(nl,c*vec3(1.,.74,.42),g>.3?.8:.4); // the gate lights the path
  if(carried.w>0.){ vec3 K=carried.xyz-vP; float k2=dot(K,K), k=clamp(dot(N,K)*inversesqrt(k2)*.65+.35,0.,1.)/(1.+k2*1.5)+(b-.5)*.1; if(k>.13) nl=mix(nl,c*vec3(1.1,.78,.42)+vec3(.05,.02,0.),k>.36?.92:.5); } // and the lantern what it passes
#if KIND==11
  if(hue_==HUES-3) nl=c*(m>.6?1.12:.86)+.05;
#endif
  if(gleam>0.) nl=c*(m>.6?1.12:.86)+.05; // mushrooms make their own light
  lit=night<1.?mix(lit,nl,night):nl; }
#if KIND==11
 if(shines) lit=(dot(N,Vd)>.6?mix(c,vec3(1.,1.,.9),.6):c)*mix(vec3(1.),vec3(.98,.74,.46),night)*(1.+.045*sin(time*5.3+id*19.)+.025*sin(time*11.7+id*7.));
#endif
#else
 float ao=vC.b; float sun=dot(N,sunDir)>.05?step(.5,shadow()):0.;
 float edge=(fbm(p*5.)-.5)*.07; float dark=0.;
 if(night<1.){
  float I=0.; vec3 warm=vec3(0.); for(int i=0;i<5;i++){ vec3 L=LP[i]-vP; float d2=dot(L,L); float k=clamp(dot(N,L)*inversesqrt(d2)*.75+.35,0.,1.)/(1.+d2*LR2[i]); I+=k*LW[i]; warm+=LC[i]*k; }
  I=I*(.36+.64*ao)+.14*N.y+.04; I+=edge; dark=smoothstep(.27,.15,I);
  float t1=.25,t2=.47,t3=.92; vec3 tn=normalize(warm+.35); tn/=max(tn.r,max(tn.g,tn.b));
  // four flat tones: violet shadow, plum half-tone, local colour, lamp-lit
  vec3 s0=c*vec3(.4,.28,.58)+vec3(.045,.018,.11), s1=c*vec3(.75,.57,.77)+vec3(.02,.0,.055), s2=c, s3=c*mix(vec3(1.),tn,.5)*1.12+vec3(.07,.035,0.);
  lit=I<t1?s0:I<t2?s1:I<t3?s2:s3;
  if(sun>.5){ vec3 hi=c*vec3(1.22,1.15,.88)+vec3(.12,.10,.02); lit=hi/(1.+max(vec3(0.),hi-.82)*.75); }
#if KIND==5
  vec3 H=reflect(-Vd,N); float sp=dot(H,normalize(vec3(.1,.45,-1.))); float s2_=dot(H,normalize(LP[0]-vP));
  float sh=(.35+.65*sheen)*(1.-dull);
  if(sp>.905-edge*.2) lit=mix(lit,vec3(.82,1.,.93),.75*sh); else if(s2_>.865-edge*.2) lit=mix(lit,vec3(1.,.86,.5),.75*sh); else if(sp<-.25&&sp>-.5) lit*=mix(vec3(1.),vec3(.75,.68,.9),sh);
#elif KIND==9
  vec3 H=reflect(-Vd,N); float sp=dot(H,normalize(vec3(.1,.45,-1.)));
  float f=dot(N,Vd); lit=mix(c*.8,c*1.15+.08,step(.5,f)); if(N.y<-.1) lit=c*vec3(.7,.55,.85); if(sp>.8) lit=vec3(1.,1.,.95);
#endif
 }
 if(night>0.){ float In; vec3 nl=nightTone(c,N,Vd,ao,sun,edge,In); dark=night<1.?mix(dark,smoothstep(.22,.1,In),night):smoothstep(.22,.1,In); lit=night<1.?mix(lit,nl,night):nl; }
#if KIND!=9
 // hatching, along the surface, where the shadow is deepest
 if(sun<.5){ float m=dark+smoothstep(.6,.42,ao)*.9; if(m>.05){ vec2 q=p*mat2(.8,-.6,.6,.8); float hs=q.y*34.+vn(q*7.)*1.1; float br=step(.3,vn(vec2(q.x*5.,floor(hs)*2.3))); ink=max(ink,ln(fract(hs)-.5,w*.6*clamp(m,0.,1.))*step(.15,m)*br*fine(vec2(hs),.5)*.75);
  // where it is darkest, a second set crosses the first
  if(m>.55){ vec2 q2=p*mat2(.8,.6,-.6,.8); float hs2=q2.y*30.+vn(q2*6.+5.)*1.1; float br2=step(.35,vn(vec2(q2.x*5.+9.,floor(hs2)*2.3)));
   ink=max(ink,ln(fract(hs2)-.5,w*.55*clamp((m-.55)*2.2,0.,1.))*br2*fine(vec2(hs2),.5)*.7); } } }
#endif
 if(gleam>0.){ float g=KIND==4?smoothstep(.1,.25,c.r-c.b):1.; lit=mix(lit,KIND==4?vec3(1.,.8,.42):c*1.1+.08,g*night*gleam); }
#endif
 float dist=-vV.z; float lw=lineW;
#if OUTSIDE==1
 // stepped aerial perspective, teal, then rose, against the gold sky
#if KIND==11
 float af=shines?0.:clamp((length(carried.xyz-cameraPosition)-5.2)/49.,0.,1.); // by how far off his lantern is, so all of him the same: the edge of a step would slide over him. Less than the trees there, so that he stands out
#else
 float af=clamp((dist-5.2)/22.,0.,1.); af=floor(af*6.+.5)/6.;
#endif
 vec3 air=mix(vec3(.2,.68,.72),vec3(.93,.5,.68),smoothstep(.25,1.,af)); air=mix(air,mix(vec3(.06,.2,.36),vec3(.2,.22,.5),smoothstep(.25,1.,af)),night);
#if KIND!=6
 lit=mix(lit,air,af*.72);
#endif
 ink*=max(0.,1.-af*1.1); lw=max(.08,1.-af*.92);
#endif
 vec3 inkc=OUTSIDE>0?mix(vec3(.1,.16,.34),vec3(.02,.03,.12),night):mix(vec3(.13,.055,.17),vec3(.06,.02,.11),night);
 float hot=all(greaterThan(vP,hotA))&&all(lessThan(vP,hotB))?hotK:0.; lit=mix(lit,lit*1.1+vec3(.09,.07,.03),hot); // a station being pointed at
#if KIND!=6 && KIND!=10 && KIND!=12
 lit=mix(lit,inkc,clamp(ink,0.,1.));
#endif
#if KIND==11
 oI=vec4(id,seed+float(hue_)/255.,clamp(lw,0.,1.),1.); // a line between two colours, too
#else
 oI=vec4(id,seed,clamp(lw,0.,1.),OUTSIDE>0?1.:hot*.9);
#endif
 oC=vec4(lit,1.); oN=vec4(N,dist);
#endif
}`;
export const postFrag=`precision highp float; in vec2 vUv; in vec3 vRay; out vec4 o; uniform sampler2D tC,tN,tI; uniform vec2 res; uniform float lw,pen,time,night; uniform vec3 camFwd,NL[${NIGHT_LAMPS}],NCW[${NIGHT_LAMPS}]; uniform float NL2[${NIGHT_LAMPS}];
${NOISE}
// lamplight hanging in the air: scaled by each lamp's reach and subtly hand-wobbled so close-up halos stay organic
vec3 haze(vec2 q,float depth){ vec3 d=normalize(vRay); float D=min(depth/max(.2,dot(d,camFwd)),14.); vec3 s=vec3(0.);
 for(int i=0;i<${NIGHT_LAMPS};i++){ float b=dot(NL[i],d),h2_=max(NL2[i]-b*b,.018),h=sqrt(h2_); s+=NCW[i]*(atan((D-b)/h)+atan(b/h))/(h2_+.038); }
 float l=dot(s,vec3(.4,.35,.25)); if(l<3.44) return vec3(0.); float j=(fbm(q/7.)-.5)*.28; float q_=clamp(floor(log2(l/3.8)+1.+j),0.,4.); return s/l*q_; }
float edge(vec2 u,vec2 d,out float hot,out float out_){ vec4 n0=texture(tN,u),i0=texture(tI,u); float e=0.,z0=n0.w; vec4 a[4],b[4];
 vec2 O[4]=vec2[4](vec2(.5,0.),vec2(-.5,0.),vec2(0.,.5),vec2(0.,-.5));
 // a heavy outline round each shape, light lines inside it, and both a little heavier the nearer they are. pen: finer where a wide
 // lens makes everything small (stage.js), but never under a pixel, or the lines would break up
 float nr=clamp(2.2*inversesqrt(z0),.85,1.35); nr=max(nr*pen,min(nr,1.25/lw));
 for(int i=0;i<4;i++){ a[i]=texture(tN,u+O[i]*d*.8*nr); b[i]=texture(tI,u+O[i]*d*.8*nr); }
 for(int i=0;i<4;i+=2){ float l=abs(z0/a[i].w+z0/a[i+1].w-2.); e=max(e,smoothstep(.03,.06,l)); e=max(e,smoothstep(.22,.4,1.-dot(a[i].xyz,a[i+1].xyz))); e=max(e,step(.003,abs(b[i].x-b[i+1].x)+abs(b[i].y-b[i+1].y))); }
 if(e<1.) for(int i=0;i<4;i++){ float z=texture(tN,u+O[i]*d*2.*nr).w; e=max(e,smoothstep(.07,.14,abs(z-z0)/min(z,z0))); }
 float w=i0.z,zz=z0,hw=i0.w; out_=hw>.95?1.:0.; for(int i=0;i<4;i++) if(a[i].w<zz-.004){ zz=a[i].w; w=b[i].z; hw=b[i].w; } hot=hw>.95?0.:min(1.,hw/.9); return e*w; }
void main(){ vec2 u=vUv,d=lw/res,q=u*res/lw; // the pen wanders a little
 vec2 wob=(vec2(vn(q/9.),vn(q/9.+50.))-.5)*lw*pen*.9/res; vec2 v=u+wob;
 vec3 c=texture(tC,u).rgb; float hot,out_; float e=edge(v,d,hot,out_); vec3 ink=mix(vec3(.13,.055,.17),vec3(.12,.2,.4),out_); ink=mix(ink,mix(vec3(.06,.02,.11),vec3(.03,.05,.16),out_),night); ink=mix(ink,vec3(1.,.97,.7),hot);
 c=mix(c,ink,e); float g=vn(q*1.1)*.6+vn(q*.31)*.4-.5; if(night>0.) c+=haze(q,texture(tN,u).w)*.052*night*(1.-c*.6); c+=g*.035; o=vec4(c,1.); }`;
// Smoke and steam (extras.js), painted over the inked picture, so what is behind shows through, lines and all. Each plume is
// one flat strip that turns to face the camera. The strands are worked out on it pixel by pixel, in the plume's own units, so
// that where they meet they are one body with one outline, and where they part there is a gap.
// along, whole: which way the plume goes here, and from end to end. plume: its size, its length in those units, how far either
// side of its path (along x) its two strands start, how fast they climb. They start START units up the path
export const smokeVert=`in vec3 along,whole; in vec4 plume; out vec4 vS,vK; out vec3 vC; out float vD; uniform mat4 view,proj; uniform float time,night;
${LAMPS_GLSL}
void main(){ vec4 v=view*vec4(position,1.); vec2 l=normalize((view*vec4(along,0.)).xy+1e-5),
  d=normalize(l+normalize((view*vec4(whole,0.)).xy+1e-5)+1e-4),n=vec2(-d.y,d.x); // turning only half as fast as the plume does keeps the strip from folding over
 float x=uv.x*(.085+.135*smoothstep(0.,.4,uv.y)); v.xy+=n*x*plume.x; vS=vec4(x,uv.y*plume.y,uv.y,time*plume.w/plume.x); vK=vec4(plume.z*vec2(dot(view[0].xy,n),dot(view[0].xy,d)),plume.x*20.,dot(l,n)/max(dot(l,d),.3)); vD=-v.z;
 vC=vec3(1.,.96,.9);
 if(night>0.){ vec3 sum=vec3(0.); for(int i=0;i<${NIGHT_LAMPS};i++){ vec3 L=NP[i]-position; float f=1./(1.+dot(L,L)*NR2[i]); sum+=NC[i]*f*f; } // lit by the lamps it drifts past
  vC=mix(vC,min(vec3(.50,.45,.70)+sum*.5,vec3(1.,.94,.86)),night); }
 gl_Position=proj*v; }`;
export const smokeFrag=`precision highp float; in vec4 vS,vK; in vec3 vC; in float vD; out vec4 o; uniform sampler2D tN; uniform float px,night;
const float K=7.6,START=.05; // K: radians of sway to the unit
void main(){
 // skip what is hidden behind something, with a pixel to spare: the slopes further down need their neighbours
 float clear=texelFetch(tN,ivec2(gl_FragCoord.xy),0).w-vD; if(clear+abs(dFdx(clear))+abs(dFdy(clear))<=0.) discard;
 float x=vS.x,t=vS.z,grow=.1*smoothstep(0.,.4,t),d=0.,mid=0.,thick=0.;
 for(int i=0;i<2;i++){ float f=float(i),side=2.*f-1.,m=(vS.y-vS.w*(1.+.2*f))*K+f*2.4+vK.z;
  float c=grow*(.8*sin(m)+.2*sin(m*2.2+f))+side*vK.x*(1.-smoothstep(0.,.3,t)),lean=vK.w+grow*K*(.8*cos(m)+.44*cos(m*2.2+f));
  float h=(.058-.016*f)*(.16+.84*smoothstep(0.,.45,t))*(.75+.25*sin(m*.7+f*2.)),e=abs(x-c)*inversesqrt(1.+lean*lean)-h; thick=max(thick,h);
  e=max(e,START+side*vK.y-vS.y); if(i==0) d=e; else { float k=max(.045-abs(d-e),0.); d=min(d,e)-k*k*5.5; } mid+=c*.5; }
 float fray=smoothstep(.5,1.,t); d+=fray*mix(.012,.1,.5+.5*sin((x-mid)*95.+2.*sin((vS.y-vS.w)*6.))); // it comes apart in streaks
 float g=max(length(vec2(dFdx(d),dFdy(d))),1e-6),e=d/g,rim=.026+.008*sin((vS.y-vS.w)*5.),r=(d+rim)/g; if(e>1.||clear<=0.) discard;
 float fill=mix(.40,.85,clamp(r+.5,0.,1.))*(1.-.8*fray*fray); // pale along its edges, thin in the middle
 float pen=max(1.-smoothstep(px*1.7-.6,px*1.7+.6,abs(e+px*1.4)),(1.-smoothstep(px-.6,px+.6,abs(r)))*smoothstep(-.1,.3,sin((vS.y-vS.w)*4.+x*9.))*.8);
 pen*=smoothstep(3.,22.,thick/g)*(1.-smoothstep(.45,.85,t))*.85; // lighter as the plume gets smaller, or it would be all ink
 float a=pen+fill*(1.-pen); vec3 ink=mix(vec3(.24,.12,.28),vec3(.08,.03,.15),night);
 o=vec4((ink*pen+vC*fill*(1.-pen))/max(a,1e-4),a*clamp(.5-e,0.,1.)*min(1.,clear*40.)); }`;
// Fireflies (extras.js), painted over the inked picture too. position is the middle of the patch of air one keeps to; fly: seconds
// from one flash to the next, how far into that it is at 0 s, its size, and 1 if it flies low enough to light the ground. beast: where
// that is and which way it heads (x and z of both).
// vQ: this point, seen from the camera. vF: where the fly is, seen from there, and how bright. vK: its size (the light in its
// tail), a number of its own, how far this square reaches, and which way it is heading: -1 left, 1 right
export const flyVert=`in vec4 fly; in float side; out vec2 vQ; flat out vec4 vF,vK; uniform mat4 view,proj; uniform vec4 beast; uniform vec3 eye; uniform float time,night;
vec3 where(float t){ float r=fly.y*40.,f=fract(t/fly.x+fly.y); vec3 p=position+.7*vec3(sin(t*.17+r),0.,sin(t*.14+r*2.3))+.16*vec3(sin(t*.83+r*3.1),.5*sin(t*.71+r*1.7),sin(t*.93+r*1.3))
 +.03*sin(vec3(3.1,3.7,2.9)*t+r*vec3(5.,7.,9.))+vec3(0.,.34*(smoothstep(0.,.55,f)-f),0.); // it roams, hovers, trembles, and climbs with each flash
 // and makes way for the beast, to its own side of the path. a: how far ahead of the beast's middle it is, c: how much it lacks of the 75 cm the beast needs
 vec2 q=p.xz-beast.xy,n=side*vec2(-beast.w,beast.z); float a=dot(q,beast.zw),c=.75-dot(q,n);
 p.xz+=n*.5*(c+sqrt(c*c+.25))*smoothstep(-5.5,-1.8,a)*(1.-smoothstep(2.9,6.5,a)); return p; }
// While the beast's body is behind it, seen from the eye, it keeps dark (1): so small a light doesn't show how much nearer it is, and looked as if it sank
// into the coat. Those at its feet shine on, and those above it: it reaches from 2.1 m behind its middle to 3.2 before it, up to 4.1 m on
// its back (toadstools) and 5.05 over its head (horns). b, e: how far this side of the beast the fly and the eye are
float hush(vec3 p){ vec2 n=vec2(-beast.w,beast.z); float b=dot(p.xz-beast.xy,n),e=dot(eye.xz-beast.xy,n); if(b<0.||e<=b) return 0.;
 p=eye+(p-eye)*e/(e-b); float a=dot(p.xz-beast.xy,beast.zw); return smoothstep(-2.9,-2.1,a)*(1.-smoothstep(3.2,4.,a))*smoothstep(.9,1.3,p.y)*(1.-smoothstep(4.1,4.5,p.y-.95*smoothstep(-.5,.4,a))); }
void main(){ float r=fly.y*40.,f=fract(time/fly.x+fly.y),late=fract(r*3.7)*.6,on=smoothstep(0.,.07,f)*(1.-smoothstep(.26,.6,f))*smoothstep(late,late+.4,night); // at dusk they start one by one
 vec3 p=where(time); on*=1.-hush(p); vec4 v=view*vec4(p,1.); vF=vec4(v.xyz,on);
 float size=fly.z*(.0095-.0017*v.z),reach=on>.01?mix(size*7.2,.6,fly.w):0.; // the far ones are drawn larger than they should be, or they would be lost
 vK=vec4(size,r,reach,clamp((v.x-(view*vec4(where(time-.2),1.)).x)*40.,-1.,1.)); v.xy+=uv*reach; vQ=v.xy; gl_Position=proj*v; }`;
export const flyFrag=`precision highp float; in vec2 vQ; flat in vec4 vF,vK; out vec4 o; uniform sampler2D tC,tN,tI; uniform mat4 view;
float oval(vec2 q,vec2 r,float a){ float s=sin(a),k=cos(a); q=vec2(k*q.x+s*q.y,k*q.y-s*q.x)/r; return (length(q)-1.)*min(r.x,r.y); }
void main(){ ivec2 at=ivec2(gl_FragCoord.xy); vec4 n=texelFetch(tN,at,0); float z=-vF.z,on=vF.w,a=0.; vec3 c=vec3(0.),add=vec3(0.);
 // the light it throws on what is near it outside: two flat steps. h: how high above that it is
 vec3 L=vF.xyz-vec3(vQ*(n.w/z),-n.w); float l=length(L),h=dot(mat3(view)*n.xyz,L),I=clamp(h/l*.75+.25,0.,1.)/(1.+l*l*7.)*smoothstep(vK.z,vK.z*.8,l)*smoothstep(0.,.15,h)*on,w=min(fwidth(I),.04);
 if(texelFetch(tI,at,0).w>.95) add=(texelFetch(tC,at,0).rgb*vec3(1.1,1.,.3)+vec3(.15,.1,0.))*(.55*smoothstep(.3-w,.3+w,I)+.6*smoothstep(.62-w,.62+w,I));
 // the fly itself, in units of its size: two rings of glow, not quite round, and the light in its tail
 vec2 q=(vQ-vF.xy)/vK.x; float d=length(q),e=fwidth(d),t=atan(q.y+1e-4,q.x); d*=1.+.09*sin(t*3.+vK.y)+.05*sin(t*5.-vK.y*2.);
 #define PAINT(colour,much) { float k=much; c=mix(c,colour,k); a=mix(a,1.,k); }
 #define DISC(d_) (1.-smoothstep(-e,e,d_))
 if(n.w>z){
  PAINT(vec3(.25,.9,.35),DISC(d-3.1-3.1*on)*.26*on)
  PAINT(vec3(.78,1.,.22),DISC(d-1.8-1.2*on)*.6*on)
  if(e<.36){ vec2 u=vec2(q.x/(vK.w<0.?min(vK.w,-.4):max(vK.w,.4)),q.y); float near=smoothstep(.36,.2,e)*min(1.,on*2.5); // large enough to make out its wings, then its body and head
   PAINT(vec3(.8,.95,1.),near*.5*DISC(min(oval(u-vec2(-.7,2.1),vec2(.5,1.5),.5),oval(u-vec2(.7,2.3),vec2(.5,1.5),-.25))))
   PAINT(vec3(.07,.03,.14),near*DISC(min(oval(u-vec2(.55,1.),vec2(.55,1.15),-.75),length(u-vec2(1.5,1.7))-.42))) }
  PAINT(vec3(1.,1.,.74),DISC(d-1.)*min(1.,on*1.7))
  float off=smoothstep(0.,.2,n.w-z); c*=off; a*=off; } // it fades where it comes up against something
 o=vec4(c+add,a); }`;
export const skyFrag=`precision highp float; layout(location=0) out vec4 oC; layout(location=1) out vec4 oN; layout(location=2) out vec4 oI; in vec3 vP; uniform float night,time; uniform vec3 moonAt; uniform vec4 moonSun; uniform vec2 starCfg;
${NOISE}
// one star at most in each cell of a grid laid over the sky: a small diamond, the brightest with four long points
vec3 stars(vec3 d,float cells,float keep){ vec2 p=vec2(atan(d.x,-d.z),asin(d.y))*cells,i=floor(p),h=h22(i+cells); if(h2(i+3.7)>keep) return vec3(0.); vec2 q=abs(p-i-.25-.5*h); float r=.05+.09*h.x*h.x; r*=.85+.15*sin(time*(1.+h.y*2.)+h.x*40.);
 float s=step(q.x+q.y,r); if(h.x>.82) s=max(s,step(min(q.x,q.y)*7.+max(q.x,q.y),r*2.6)); return s*(h.y>.7?vec3(1.,.82,.6):h.y>.4?vec3(.78,.92,1.):vec3(1.)); }
${SHOOTING_STAR}
void main(){ float y=normalize(vP).y; float b=y*9.+sin(vP.x*.05+vP.y*.03)*.25; b=floor(b)/9.; vec3 c=vec3(0.);
 if(night<1.){ c=mix(vec3(1.,.86,.6),vec3(1.,.62,.5),smoothstep(0.,.35,b)); c=mix(c,vec3(.62,.4,.72),smoothstep(.3,.8,b)); }
 if(night>0.){ vec3 d=normalize(vP-cameraPosition); vec3 n=mix(vec3(.12,.17,.44),vec3(.07,.07,.26),smoothstep(-.05,.3,b)); n=mix(n,vec3(.035,.03,.14),smoothstep(.25,.8,b));
  float way=fbm(d.xy*7.+3.)-abs(d.y-.16+d.x*.45)*3.2; n+=way>.36?vec3(.11,.08,.16):way>.2?vec3(.05,.04,.1):vec3(0.); // the galaxy
  n=max(n,stars(d,44.,.6)); n=max(n,stars(d,90.,.45)*.8); vec4 st=shootingStar(d); n=mix(n,max(n,st.rgb),st.a);
  float m=acos(clamp(dot(d,normalize(moonAt-cameraPosition)),-1.,1.)); n+=(m<.06?vec3(.16,.24,.3):m<.095?vec3(.08,.13,.2):m<.15?vec3(.03,.05,.1):vec3(0.))*(.2+.8*moonSun.w);
  c=night<1.?mix(c,n,night):n; }
 oC=vec4(c,1.); oN=vec4(0.,0.,1.,90.); oI=vec4(0.,0.,0.,1.); }`;

// the plaster's two crack fields and four low-frequency fbm fields over crackBox, worked out once per texel
export const crackFrag=`precision highp float; in vec2 vUv; out vec4 o; uniform vec4 crackBox;
${NOISE}
${VORO}
void main(){ vec2 p=crackBox.xy+vUv/crackBox.zw, q=p*1.25+vec2(fbm(p*3.),fbm(p*3.+9.))*.32; o=vec4(voro(q),voro(q*3.1),0.,1.); }`;
export const plasterFbmFrag=`precision highp float; in vec2 vUv; out vec4 o; uniform vec4 crackBox;
${NOISE}
void main(){ vec2 p=crackBox.xy+vUv/crackBox.zw; o=vec4(fbm(p*.75+4.),fbm(p*.9+14.),fbm(p*.8+31.),fbm(p*.5+2.)); }`;
