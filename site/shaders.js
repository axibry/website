const NOISE=`
float h1(float n){return fract(sin(n*91.345)*47453.5453);}
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec2 h22(vec2 p){float n=h2(p);return vec2(n,h2(p+n*7.13+1.7));}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return vn(p)*.6+vn(p*2.1+7.)*.28+vn(p*4.3+3.)*.12;}
// distance to the nearest voronoi border, and the cell's hash
vec2 voro(vec2 x){vec2 n=floor(x),f=fract(x),mg,mr;float md=8.,id=0.;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(i,j),r=g+h22(n+g)*.8+.1-f;float d=dot(r,r);if(d<md){md=d;mr=r;mg=g;id=h2(n+g+.5);}}
 md=8.;for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){vec2 g=mg+vec2(i,j),r=g+h22(n+g)*.8+.1-f;if(dot(mr-r,mr-r)>1e-5)md=min(md,dot(.5*(mr+r),normalize(r-mr)));}return vec2(md,id);}
`;
export const vert=`in vec4 color; out vec3 vP,vN,vV; out vec2 vUv; out vec4 vC; uniform float sway,time;
void main(){ vec4 w=modelMatrix*vec4(position,1.); 
 vP=w.xyz; vN=normalize(mat3(modelMatrix)*normal); vUv=uv; vC=color; vec4 v=viewMatrix*w; vV=v.xyz; gl_Position=projectionMatrix*v; }`;
export const frag=`precision highp float; precision highp sampler2DShadow;
layout(location=0) out vec4 oC; layout(location=1) out vec4 oN; layout(location=2) out vec4 oI;
in vec3 vP,vN,vV; in vec2 vUv; in vec4 vC;
uniform float lineW,hotK; uniform vec3 hotA,hotB; uniform vec3 base,sunDir,LP[5],LC[5]; uniform float kind,jit,outside,sky,time,seed,px,LR[5]; uniform sampler2D tex; uniform sampler2DShadow sunMap; uniform mat4 sunMat;
${NOISE}
// a constant-width ink line where d (any field) crosses 0; gone once the pattern is too fine to read
float ln(float d,float w){float f=max(fwidth(d),1e-6);return (1.-smoothstep(w-.6,w+.6,abs(d)/f));}
float fine(vec2 p,float n){return 1.-smoothstep(n*.5,n,max(length(dFdx(p)),length(dFdy(p))));}
vec3 hue(vec3 c,float a){const vec3 k=vec3(.57735);return c*cos(a)+cross(k,c)*sin(a)+k*dot(k,c)*(1.-cos(a));}
float shadow(){ vec3 n=normalize(vN); vec4 s=sunMat*vec4(vP+n*.03,1.); vec3 q=s.xyz*.5+.5; if(any(lessThan(q,vec3(0.)))||any(greaterThan(q,vec3(1.)))) return 0.; return texture(sunMap,vec3(q.xy,q.z-.0012)); }
void main(){
 vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N; vec3 Vd=normalize(cameraPosition-vP); vec3 c=base; float ink=0.,id=vC.r,w=px;
 c=mix(c,hue(c,(vC.g-.5)*.5)*(.82+.36*vC.g),jit);
 vec3 a=abs(N); vec2 p=a.y>a.x&&a.y>a.z?vP.xz:a.x>a.z?vP.zy:vP.xy;
 float gloss=0.,glow=0.;
 if(kind==1.){ vec2 q=vec2(vUv.x*1.1,vUv.y*13.)+id*40.; float n=fbm(q*vec2(.9,.55)+vec2(0.,fbm(q*.5)*1.6))*7.; float f=fine(q,.55); 
   float br=step(.42,vn(vec2(vUv.x*3.+id*9.,floor(n)*3.7))); ink=ln(fract(n)-.5,w*.7)*f*br*.85; 
   vec2 k=vec2(vUv.x*.9+id*7.,vUv.y*4.); vec2 kc=floor(k)+.5; if(h2(kc+3.)>.86){ float d=length((k-kc)*vec2(3.2,1.)); ink=max(ink,max(ln(d-.28,w*.7),ln(d-.14,w*.7))*f); c*=d<.28?.82:1.; }
   c*=mod(floor(n),3.)==0.?.93:1.; }
 else if(kind==2.){ vec2 q=p*1.25+vec2(fbm(p*3.),fbm(p*3.+9.))*.32; vec2 v=voro(q); float m=smoothstep(.5,.56,fbm(p*.75+4.)); ink=ln(v.x-.012,w*.8)*m; 
   vec2 v2=voro(q*3.1); ink=max(ink,ln(v2.x-.02,w*.6)*smoothstep(.62,.66,fbm(p*.9+14.))); 
   float patch_=step(.64,fbm(p*.8+31.)); c=mix(c,c*vec3(.9,.78,.92),patch_); ink=max(ink,ln(fbm(p*.8+31.)-.64,w*.8)*.9);
   c=mix(c,c*vec3(1.04,.9,.86),step(.55,fbm(p*.5+2.)));
   vec2 s=p*9.,sc=floor(s); vec2 sr=s-sc-.2-.6*h22(sc); float an=h2(sc+9.)*3.14; sr=mat2(cos(an),-sin(an),sin(an),cos(an))*sr; if(h2(sc)>.86) ink=max(ink,step(abs(sr.y),.028)*step(abs(sr.x),.12)*fine(s,.3)); }
 else if(kind==3.){ vec2 s=p*11.+id*30.; float n=fbm(s*.35)*4.; ink=ln(fract(n)-.5,w*.6)*step(.58,vn(s*.6))*fine(s,.6)*.8; vec2 sc=floor(s); if(h2(sc)>.88) ink=max(ink,step(length(s-sc-.2-.6*h22(sc+5.)),.07)*fine(s,.3)); }
 else if(kind==4.||(kind==6.&&base.r>.99&&base.b>.99)){ c=texture(tex,vUv).rgb; if(kind==6.) glow=1.; }
 else if(kind==5.){ gloss=1.; vec2 s=p*14.+id*9.,sc=floor(s); if(h2(sc)>.9){ vec2 r=s-sc-.5; ink=step(abs(r.x+r.y*.6),.05)*step(abs(r.y),.3)*fine(s,.35)*.8; } }
 else if(kind==6.){ glow=1.; float f=dot(N,Vd); c=f>.6?mix(c,vec3(1.,1.,.9),.6):c; }
 else if(kind==7.){ float s=outside>.5?2.2:9.; vec2 q=p*s+id*20.; float n=fbm(q*1.6)*5.; ink=ln(fract(n)-.5,w*.75)*step(.5,vn(q*2.7))*fine(q*1.6,.5)*.9; c*=mod(floor(n),2.)==0.?1.:.88; if(outside<.5) ink=max(ink*.0,ln(vUv.x-.5,w*.7)); }
 else if(kind==8.){ float v=vUv.y*22.+id*5.; float b=floor(v/2.); if(h1(b+id*3.)>.62){ float z=abs(fract(vUv.x*14.)-.5)*1.4; float y=fract(v/2.)-.15; c=y>z?hue(c,1.1)*1.15:c; ink=ln(y-z,w*.8)*fine(vec2(vUv.x*14.,v),.4); } ink=max(ink,ln(fract(v/2.+.5)-.5,w*.7)*fine(vec2(v),.4)); }
 else if(kind==9.){ gloss=2.; }
 else if(kind==10.){ vec2 q=vec2(vP.x*.7+vP.z*.7,vP.y)*9.; float f=fbm(vec2(q.x*1.2,q.y*.8-time*2.2)+id)+.22-(q.y-5.6)*.12; c=f>.8?vec3(1.,.96,.7):f>.6?vec3(1.,.75,.2):f>.42?vec3(1.,.42,.12):vec3(.8,.16,.2); glow=1.; }
 vec3 lit=c;
 if(sky>.5){ float d=dot(N,normalize(vec3(.75,.35,.6))); if(base.g<.5){ float b=vP.y*.55+sin(vP.x*.35+vP.y*.2)*1.1; c=mix(c,vec3(1.,.72,.45),step(.45,fract(b*.33))); } lit=mix(c,vec3(1.,.83,.6),.12); if(d<.12) lit=mix(lit,vec3(.98,.6,.58),.62); oC=vec4(lit,1.); oN=vec4(N,60.); oI=vec4(id,.5,0.,0.); return; }
 float sun=0.; vec3 tint=vec3(0.); float I=0.;
 if(glow<.5){
  if(outside>.5){ float d=dot(N,normalize(vec3(.35,.8,-.25))); float b=fbm(p*1.1+3.); I=d+b*.5; lit=I>.75?c*vec3(1.2,1.12,.92):I>.15?c:c*vec3(.5,.48,.82); }
  else {
   float ao=vC.b; sun=step(.5,shadow())*step(.05,dot(N,sunDir));
   vec3 warm=vec3(0.); for(int i=0;i<5;i++){ vec3 L=LP[i]-vP; float d=length(L); L/=d; float k=clamp(dot(N,L)*.75+.35,0.,1.)/(1.+d*d/(LR[i]*LR[i])); I+=k*dot(LC[i],vec3(.4)); warm+=LC[i]*k; }
   I=I*(.45+.55*ao)+.14*N.y+.08; float edge=(fbm(p*5.)-.5)*.07; I+=edge;
   float t1=.25,t2=.47,t3=.92; vec3 tn=normalize(warm+.35); tn/=max(tn.r,max(tn.g,tn.b));
   // four flat tones: violet shadow, plum half-tone, local colour, lamp-lit
   vec3 s0=c*vec3(.46,.33,.62)+vec3(.05,.02,.12), s1=c*vec3(.8,.62,.8)+vec3(.025,.0,.06), s2=c, s3=c*mix(vec3(1.),tn,.5)*1.12+vec3(.07,.035,0.);
   lit=I<t1?s0:I<t2?s1:I<t3?s2:s3;
   if(sun>.5) lit=min(c*vec3(1.28,1.2,.88)+vec3(.17,.15,.04),1.);
   // hatching, along the surface, where the shadow is deepest
   if(sun<.5&&kind!=9.){ vec2 q=p*mat2(.8,-.6,.6,.8); float hs=q.y*34.+vn(q*7.)*1.1; float br=step(.3,vn(vec2(q.x*5.,floor(hs)*2.3))); float m=smoothstep(t1+.02,t1-.1,I)+smoothstep(.6,.42,ao)*.9; ink=max(ink,ln(fract(hs)-.5,w*.6*clamp(m,0.,1.))*step(.15,m)*br*fine(vec2(hs),.5)*.75); }
   if(gloss>0.){ vec3 H=reflect(-Vd,N); float s=dot(H,normalize(vec3(.1,.45,-1.))); float s2_=dot(H,normalize(LP[0]-vP)); if(gloss<1.5){ if(s>.9) lit=mix(lit,vec3(.82,1.,.93),.75); else if(s2_>.86) lit=mix(lit,vec3(1.,.86,.5),.75); else if(s<-.25&&s>-.5) lit*=vec3(.75,.68,.9); }
     else { float f=dot(N,Vd); lit=mix(c*.8,c*1.15+.08,step(.5,f)); if(N.y<-.1) lit=c*vec3(.7,.55,.85); if(s>.8) lit=vec3(1.,1.,.95); } }
  } }
 else lit=c;
 float dist=-vV.z; float lw=lineW;
 if(outside>.5){ // stepped aerial perspective, teal, then rose, against the gold sky
   float f=clamp((dist-8.)/23.,0.,1.); f=floor(f*6.+.5)/6.; vec3 air=mix(vec3(.2,.68,.72),vec3(.93,.5,.68),smoothstep(.25,1.,f)); if(kind!=6.) lit=mix(lit,air,f*.66); ink*=1.-f; lw=1.-f*.85; }
 vec3 inkc=outside>.5?vec3(.1,.16,.34):vec3(.13,.055,.17);
 float hot=all(greaterThan(vP,hotA))&&all(lessThan(vP,hotB))?hotK:0.; lit=mix(lit,lit*1.1+vec3(.09,.07,.03),hot); // a station being pointed at
 lit=mix(lit,inkc,clamp(ink,0.,1.)*(glow>.5?0.:1.));
 oC=vec4(lit,1.); oN=vec4(N,dist); oI=vec4(id+seed,lw,outside,hot);
}`;
export const postFrag=`precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D tC,tN,tI; uniform vec2 res; uniform float lw,time;
${NOISE}
vec3 skyc(vec2 u){ return vec3(0.); }
float edge(vec2 u,out float hot){ vec2 d=lw/res; vec4 n0=texture(tN,u),i0=texture(tI,u); float e=0.,z0=n0.w; vec4 a[4],b[4];
 vec2 O[4]=vec2[4](vec2(.5,0.),vec2(-.5,0.),vec2(0.,.5),vec2(0.,-.5));
 for(int i=0;i<4;i++){ a[i]=texture(tN,u+O[i]*d); b[i]=texture(tI,u+O[i]*d); }
 float zm=min(z0,min(min(a[0].w,a[1].w),min(a[2].w,a[3].w)));
 for(int i=0;i<4;i+=2){ float l=abs(1./a[i].w+1./a[i+1].w-2./z0)*z0; e=max(e,smoothstep(.03,.06,l)); e=max(e,smoothstep(.22,.4,1.-dot(a[i].xyz,a[i+1].xyz))); e=max(e,step(.0004,abs(b[i].x-b[i+1].x))); }
 float w=i0.y,zz=z0; hot=i0.a; for(int i=0;i<4;i++) if(a[i].w<zz-.004){ zz=a[i].w; w=b[i].y; hot=b[i].a; } return e*w; }
void main(){ vec2 u=vUv; // the pen wanders a little
 vec2 wob=(vec2(vn(u*res/lw/9.),vn(u*res/lw/9.+50.))-.5)*lw*.9/res; vec2 v=u+wob;
 vec3 c=texture(tC,u).rgb; float hot; float e=edge(v,hot); float out_=texture(tI,v).z; vec3 ink=mix(vec3(.13,.055,.17),vec3(.12,.2,.4),out_); ink=mix(ink,vec3(1.,.97,.7),hot);
 c=mix(c,ink,e); float g=vn(u*res/lw*1.1)*.6+vn(u*res/lw*.31)*.4-.5; c+=g*.035; o=vec4(c,1.); }`;
export const skyFrag=`precision highp float; layout(location=0) out vec4 oC; layout(location=1) out vec4 oN; layout(location=2) out vec4 oI; in vec3 vP; 
void main(){ float y=normalize(vP).y; float b=y*9.+sin(vP.x*.05+vP.y*.03)*.25; b=floor(b)/9.; vec3 c=mix(vec3(1.,.86,.6),vec3(1.,.62,.5),smoothstep(0.,.35,b)); c=mix(c,vec3(.62,.4,.72),smoothstep(.3,.8,b)); oC=vec4(c,1.); oN=vec4(0.,0.,1.,90.); oI=vec4(0.,0.,1.,0.); }`;
