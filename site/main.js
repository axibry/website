import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";
import { MATS } from "./materials.js";
import { makeTextures, makeScreen } from "./textures.js";
import { vert, frag, postFrag, skyFrag } from "./shaders.js";
import { STATIONS } from "./stations.js";
import { makeUI } from "./ui.js";
const Q=new URLSearchParams(location.search), STILL=Q.has("still");           // ?still: one fixed frame, for previews (&eye=x,y,z&at=x,y,z: from anywhere)
THREE.ColorManagement.enabled=false;                                          // the palette is painted straight in screen colours
const sorry=()=>{ document.getElementById("load").innerHTML='<p>The cabin couldn\u2019t be drawn here.<br><a href="basic.html">Read the basic HTML page</a></p>'; };
const canvas=document.getElementById("gl"); let renderer; try{ renderer=new THREE.WebGLRenderer({canvas,antialias:false,powerPreference:"high-performance"}); }catch(e){ sorry(); throw e; }
renderer.outputColorSpace=THREE.LinearSRGBColorSpace;
const scene=new THREE.Scene(), cam=new THREE.PerspectiveCamera(50,1,.1,200), hex=h=>{ const c=new THREE.Color(h); return new THREE.Vector3(c.r,c.g,c.b); };
// Blender is z-up: (x,y,z) there is (x,z,-y) here
const P=(x,y,z)=>new THREE.Vector3(x,z,-y);
const LIGHTS=[[P(2.0,-.3,.75),[1.35,.62,.2],1.5],[P(-1.35,-1.63,2.35),[1.25,.85,.4],1.5],[P(-4.24,.95,1.08),[1.4,.92,.42],1.55],[P(.35,2.3,2.0),[.75,1.15,.95],1.5],[P(-2.1,2.65,1.15),[.95,.92,.62],1.05]];
const sunDir=P(1.5,12,6.5).normalize(), sunCam=new THREE.OrthographicCamera(-5,5,5,-5,1,30); sunCam.position.copy(sunDir).multiplyScalar(14); sunCam.lookAt(0,0,0); sunCam.updateMatrixWorld();
const shadowRT=new THREE.WebGLRenderTarget(2048,2048,{depthTexture:new THREE.DepthTexture(2048,2048)}); shadowRT.depthTexture.compareFunction=THREE.LessEqualCompare; shadowRT.depthTexture.minFilter=shadowRT.depthTexture.magFilter=THREE.LinearFilter;
const shared={ time:{value:0}, px:{value:1}, sunDir:{value:sunDir}, LP:{value:LIGHTS.map(l=>l[0])}, LC:{value:LIGHTS.map(l=>new THREE.Vector3(...l[1]))}, LR:{value:LIGHTS.map(l=>l[2])},
  sunMap:{value:shadowRT.depthTexture}, sunMat:{value:new THREE.Matrix4().multiplyMatrices(sunCam.projectionMatrix,sunCam.matrixWorldInverse)}, sway:{value:0},
  hotA:{value:new THREE.Vector3()}, hotB:{value:new THREE.Vector3()}, hotK:{value:0} };
const T=makeTextures(), screen=makeScreen(); T.screen=screen.t; screen.draw(1);
let n=0;
export function mat(name){ const [c,k,o={}]=MATS[name]||(console.warn("no material",name),["#f0f",0]);
  return new THREE.ShaderMaterial({name,glslVersion:THREE.GLSL3,vertexShader:vert,fragmentShader:frag,side:o.two||k===4?THREE.DoubleSide:THREE.FrontSide,
    uniforms:{...shared,base:{value:hex(c)},kind:{value:k},lineW:{value:o.lw??1},jit:{value:o.jit??.18},outside:{value:o.out?1:0},sky:{value:o.sky?1:0},seed:{value:++n*1.37},tex:{value:T[name]||null}}}); }
// sky
const sky=new THREE.Mesh(new THREE.SphereGeometry(150,32,24),new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,side:THREE.BackSide,depthWrite:false,vertexShader:`out vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,fragmentShader:skyFrag})); sky.renderOrder=-1; scene.add(sky);
// the projector on the table: a small orrery of light
const holo=new THREE.Group(), white=g=>{ const c=new Float32Array(g.attributes.position.count*4); for(let i=0;i<c.length;i+=4) c.set([.37,.5,1,1],i); g.setAttribute("color",new THREE.BufferAttribute(c,4)); return g; };
{ const a=-.12, x=-.12*Math.cos(a)-.12*Math.sin(a)+.75, y=-.12*Math.sin(a)+.12*Math.cos(a)-.75; holo.position.copy(P(x,y,.95));
  const add=(g,m,o)=>{ const q=new THREE.Mesh(white(g),mat(m)); holo.add(q); return Object.assign(q.userData,o),q; };
  add(new THREE.IcosahedronGeometry(.075,1),"glowwarm",{}); for(const [r,s,rx,m,pr] of [[.15,.9,.4,"glowcyan",.022],[.22,-.6,-.5,"glowpink",.03],[.29,.4,.9,"glowcyan",.026]]){ const g=new THREE.Group(); g.rotation.x=rx; const ring=new THREE.Mesh(white(new THREE.TorusGeometry(r,.0065,6,64)),mat(m)), p=new THREE.Mesh(white(new THREE.SphereGeometry(pr,14,10)),mat(m==="glowpink"?"glowwarm":"glowpink")); p.position.x=r; const spin=new THREE.Group(); spin.add(p); spin.userData.s=s; g.add(ring,spin); holo.add(g); } holo.traverse(o=>{ if(o.isMesh) o.material.uniforms.lineW.value=/Torus/.test(o.geometry.type)?0:.6; }); scene.add(holo); }
// steam: a flat inked ribbon that curls up from the spout of the kettle on the table
const steams=[[P(1.528,-.476,.695),.75]].map(([o,h],k)=>{ const g=white(new THREE.PlaneGeometry(1,1,3,40)), m=new THREE.Mesh(g,new THREE.ShaderMaterial({...{glslVersion:THREE.GLSL3,side:THREE.DoubleSide,fragmentShader:frag},vertexShader:`in vec4 color; out vec3 vP,vN,vV; out vec2 vUv; out vec4 vC; uniform float time,ht; 
  void main(){ float t=uv.y; float x=sin(t*7.-time*1.3)*.10*t+sin(t*13.-time*2.)*.03*t; float w=(.006+.045*sin(min(1.,t*1.05)*3.1416)*(.6+.4*sin(t*9.-time*1.6))); vec4 c=modelMatrix*vec4(0.,t*ht,0.,1.); vec4 v=viewMatrix*c; v.x+=x+position.x*w*2.; vP=vec3(0.); vN=vec3(0.,0.,1.); vUv=uv; vC=color; vV=v.xyz; gl_Position=projectionMatrix*v; }`,
  uniforms:{...shared,base:{value:new THREE.Vector3(1,.95,.88)},kind:{value:6},jit:{value:0},outside:{value:0},sky:{value:0},lineW:{value:.6},seed:{value:700+k},tex:{value:null},ht:{value:h}}})); m.uniforms; m.position.copy(o); m.frustumCulled=false; scene.add(m); return m; });
for(const s of steams) s.material.uniforms.base.value.set(.98,.95,.88);
// targets: colour, normal+distance, ids; then one pass inks the edges
let rt; const post=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,depthTest:false,vertexShader:"out vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }",fragmentShader:postFrag,uniforms:{tC:{value:null},tN:{value:null},tI:{value:null},res:{value:new THREE.Vector2()},lw:{value:1},time:shared.time}})), postCam=new THREE.Camera(), postScene=new THREE.Scene().add(post); post.frustumCulled=false;
const outRT=new THREE.WebGLRenderTarget(4,4,{depthBuffer:false}), copy=new THREE.Scene().add(Object.assign(new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({depthTest:false,vertexShader:"varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }",fragmentShader:"varying vec2 v; uniform sampler2D t; void main(){ gl_FragColor=texture2D(t,v); }",uniforms:{t:{value:outRT.texture}}})),{frustumCulled:false}));
let SS=+Q.get("ss")||2;                                                     // drawn at about twice the screen's pixels, so the ink is smooth
function size(){ const w=innerWidth,h=innerHeight,dpr=Math.min(devicePixelRatio,2); renderer.setPixelRatio(dpr); renderer.setSize(w,h,false); const k=SS>=2?Math.max(dpr,SS):SS, W=Math.round(w*k),H=Math.round(h*k);
  rt?.dispose(); rt=new THREE.WebGLRenderTarget(W,H,{count:3,minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter}); rt.textures[1].type=rt.textures[2].type=THREE.HalfFloatType; rt.textures[0].minFilter=rt.textures[0].magFilter=THREE.LinearFilter;
  outRT.setSize(W,H); const u=post.material.uniforms; [u.tC.value,u.tN.value,u.tI.value]=rt.textures; u.res.value.set(W,H); const s=Math.max(.75,H/k/1000)*k; u.lw.value=1.5*s; shared.px.value=.62*s; cam.aspect=w/h; }
// ---- the camera: home, or standing at a station
const V3=(k,d)=>P(...(Q.get(k)?.split(",").map(Number)||d)), HOME={eye:V3("eye",[-.1,-5.0,1.75]),at:V3("at",[.12,0,1.62])}, PLACES={home:HOME}; for(const k in STATIONS){ const s=STATIONS[k], a=P(...s.box[0]), b=P(...s.box[1]); PLACES[k]={eye:P(...s.eye),at:P(...s.at),box:new THREE.Box3().setFromPoints([a,b])}; }
const calm=matchMedia("(prefers-reduced-motion:reduce)");
// the part of the window left for the room once the HUD and a station's panel have taken theirs
function frame(){ const w=innerWidth,h=innerHeight,top=ui.hudHeight(); if(goal==="home") return {fov:w/h>1.5?50:w/h>1?56:68,x:0,y:-top*.35};
  const p=ui.panelSize(), fw=w-p.w, fh=h-top-p.h; const v=Math.max(.4,.6*fh/fw); return {fov:2*Math.atan(v*h/fh)*180/Math.PI,x:p.w/2,y:(p.h-top)/2}; }
let goal="home"; const now=[0,0,0,0,0,0,50,0,0], vel=now.map(()=>0), want=()=>{ const g=PLACES[goal], f=frame(); return [...g.eye.toArray(),...g.at.toArray(),f.fov,f.x,f.y]; };
function move(dt,snap){ want().forEach((to,i)=>{ if(snap||calm.matches){ now[i]=to; vel[i]=0; return; } const w=4.6, d=now[i]-to, e=Math.exp(-w*dt), q=(vel[i]+w*d)*dt; now[i]=to+(d+q)*e; vel[i]=(vel[i]-w*q)*e; }); }   // a critically damped spring
const ui=makeUI({ go(name){ goal=PLACES[name]?name:"home"; }, hover(name){ lit=name; } });
addEventListener("resize",size); size(); move(0,true);
// ---- pointing at things
let lit=null, litK=0, mx=0,my=0,sx=0,sy=0,down=null; const ray=new THREE.Raycaster(), hitP=new THREE.Vector3(), v2=new THREE.Vector2();
function pick(e){ ray.setFromCamera(v2.set(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2),cam); let b=null,m=1e9; for(const k in STATIONS){ if(k===goal||PLACES[k].box.containsPoint(cam.position)) continue; if(ray.ray.intersectBox(PLACES[k].box,hitP)){ const d=hitP.distanceTo(cam.position); if(d<m){ m=d; b=k; } } } return b; }
const onGoal=e=>{ ray.setFromCamera(v2.set(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2),cam); return goal!=="home"&&!!ray.ray.intersectBox(PLACES[goal].box,hitP); };
const point=k=>{ if(k!==lit){ lit=k; ui.mark(k); } canvas.classList.toggle("hot",!!k); };
addEventListener("pointermove",e=>{ mx=e.clientX/innerWidth*2-1; my=e.clientY/innerHeight*2-1; });
canvas.addEventListener("pointermove",e=>{ if(e.pointerType==="mouse") point(pick(e)); }); canvas.addEventListener("pointerleave",()=>point(null));
canvas.addEventListener("pointerdown",e=>down=[e.clientX,e.clientY]);
canvas.addEventListener("pointerup",e=>{ if(down&&Math.hypot(e.clientX-down[0],e.clientY-down[1])<8){ const k=pick(e); point(null); if(k) ui.open(k); else if(!onGoal(e)) ui.open("home"); } down=null; });
window.CABIN={cam,now,get goal(){ return goal; },get lit(){ return lit; },places:PLACES,get frames(){ return renderer.info.render.frame; }};   // for tests and the console
let pt=0; const tag=new THREE.Vector3();
function draw(t,snap){ shared.time.value=t; holo.children.forEach(g=>g.children.forEach(c=>{ if(c.userData.s) c.rotation.z=t*c.userData.s+c.userData.s*9; })); holo.rotation.y=t*.15; holo.position.y=.95+Math.sin(t)*.015;
  const dt=Math.min(.1,Math.max(0,t-pt)); pt=t; move(dt,snap);
  if(!calm.matches){ sx+=(mx-sx)*.04; sy+=(my-sy)*.04; }
  const w=innerWidth,h=innerHeight, near=goal==="home"?1:.5; cam.position.fromArray(now,0); tag.fromArray(now,3); const d=cam.position.distanceTo(tag); cam.position.x+=sx*d*.14*near; cam.position.y-=sy*d*.06*near; cam.lookAt(tag);
  cam.fov=now[6]; cam.setViewOffset(w,h,now[7],now[8],w,h); cam.updateMatrixWorld();
  if(lit&&lit!==goal){ const b=PLACES[lit].box; shared.hotA.value.copy(b.min); shared.hotB.value.copy(b.max); litK=snap?1:Math.min(1,litK+dt*7); b.getCenter(tag); tag.y=Math.min(b.max.y,tag.y+.45); tag.project(cam); ui.label(lit,(tag.x*.5+.5)*w,(.5-tag.y*.5)*h,tag.z<1); } else { litK=Math.max(0,litK-dt*7); ui.label(null); }
  shared.hotK.value=litK;
  renderer.setRenderTarget(rt); renderer.render(scene,cam); renderer.setRenderTarget(outRT); renderer.render(postScene,postCam); renderer.setRenderTarget(null); renderer.render(copy,postCam); }
const draco=new DRACOLoader().setDecoderPath("./vendor/addons/libs/draco/gltf/");
new GLTFLoader().setDRACOLoader(draco).load("./assets/cabin.glb",async g=>{
  draco.dispose();
  g.scene.traverse(o=>{ if(o.isMesh) o.material=mat(o.material.name); }); scene.add(g.scene); g.scene.updateMatrixWorld(true);
  // the sun never moves: its shadows are drawn once, from the room alone
  const off=[]; scene.traverse(o=>{ if(o.isMesh&&(o===sky||steams.includes(o)||/^o_/.test(o.material.name))){ off.push(o); o.visible=false; } }); scene.overrideMaterial=new THREE.MeshBasicMaterial({side:THREE.DoubleSide}); renderer.setRenderTarget(shadowRT); renderer.render(scene,sunCam); scene.overrideMaterial=null; off.forEach(o=>o.visible=true);
  const L=document.getElementById("load"); L.style.opacity=0; if(STILL) L.remove();
  if(STILL){ await ui.ready; if(Q.has("lit")){ lit=Q.get("lit"); ui.mark(lit); } draw(3.2,true); draw(3.2,true); window.READY=true; return; }
  let last=0,f0=0,fn=0; renderer.setAnimationLoop(ms=>{ const t=ms/1000; // a slow graphics card gets fewer pixels
    if(++fn===60){ const avg=(ms-f0)/60; if(f0&&avg>24&&SS>1&&!document.hidden){ SS=Math.max(1,SS-.5); size(); } f0=ms; fn=0; } if(t-last>.12){ screen.draw(t); last=t; } draw(t); });
},e=>{ const n=e.total||1.92e6; document.getElementById("load").textContent=`Lighting the stove ${Math.min(99,Math.round(e.loaded/n*100))}%`; },e=>{ console.error(e); sorry(); });
