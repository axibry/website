import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MATS } from "./materials.js";
import { makeTextures, makeScreen } from "./textures.js";
import { vert, frag, postFrag, skyFrag } from "./shaders.js";
const Q=new URLSearchParams(location.search), STILL=Q.has("still");           // ?still: one fixed frame, for previews
THREE.ColorManagement.enabled=false;                                          // the palette is painted straight in screen colours
const canvas=document.getElementById("gl"), renderer=new THREE.WebGLRenderer({canvas,antialias:false,powerPreference:"high-performance"});
renderer.outputColorSpace=THREE.LinearSRGBColorSpace;
const scene=new THREE.Scene(), cam=new THREE.PerspectiveCamera(50,1,.1,200), hex=h=>{ const c=new THREE.Color(h); return new THREE.Vector3(c.r,c.g,c.b); };
// Blender is z-up: (x,y,z) there is (x,z,-y) here
const P=(x,y,z)=>new THREE.Vector3(x,z,-y);
const LIGHTS=[[P(2.0,-.3,.75),[1.35,.62,.2],1.5],[P(-1.35,-1.35,2.35),[1.25,.85,.4],1.5],[P(-3.5,-.1,1.6),[1.0,.5,.55],1.0],[P(.35,2.3,2.0),[.75,1.15,.95],1.5],[P(-2.6,2.3,1.5),[.5,1.0,.9],.75]];
const sunDir=P(1.5,12,6.5).normalize(), sunCam=new THREE.OrthographicCamera(-5,5,5,-5,1,30); sunCam.position.copy(sunDir).multiplyScalar(14); sunCam.lookAt(0,0,0); sunCam.updateMatrixWorld();
const shadowRT=new THREE.WebGLRenderTarget(2048,2048,{depthTexture:new THREE.DepthTexture(2048,2048)}); shadowRT.depthTexture.compareFunction=THREE.LessEqualCompare; shadowRT.depthTexture.minFilter=shadowRT.depthTexture.magFilter=THREE.LinearFilter;
const shared={ time:{value:0}, px:{value:1}, sunDir:{value:sunDir}, LP:{value:LIGHTS.map(l=>l[0])}, LC:{value:LIGHTS.map(l=>new THREE.Vector3(...l[1]))}, LR:{value:LIGHTS.map(l=>l[2])},
  sunMap:{value:shadowRT.depthTexture}, sunMat:{value:new THREE.Matrix4().multiplyMatrices(sunCam.projectionMatrix,sunCam.matrixWorldInverse)}, sway:{value:0} };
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
// steam: a flat inked ribbon that curls
const steams=[[P(1.5,-.75,.87),.75],[P(2.2,-.1,2.0),.9]].map(([o,h],k)=>{ const g=white(new THREE.PlaneGeometry(1,1,3,40)), m=new THREE.Mesh(g,new THREE.ShaderMaterial({...{glslVersion:THREE.GLSL3,side:THREE.DoubleSide,fragmentShader:frag},vertexShader:`in vec4 color; out vec3 vP,vN,vV; out vec2 vUv; out vec4 vC; uniform float time,ht; 
  void main(){ float t=uv.y; float x=sin(t*7.-time*1.3)*.10*t+sin(t*13.-time*2.)*.03*t; float w=(.006+.045*sin(min(1.,t*1.05)*3.1416)*(.6+.4*sin(t*9.-time*1.6))); vec4 c=modelMatrix*vec4(0.,t*ht,0.,1.); vec4 v=viewMatrix*c; v.x+=x+position.x*w*2.; vP=vec3(0.); vN=vec3(0.,0.,1.); vUv=uv; vC=color; vV=v.xyz; gl_Position=projectionMatrix*v; }`,
  uniforms:{...shared,base:{value:new THREE.Vector3(1,.95,.88)},kind:{value:6},jit:{value:0},outside:{value:0},sky:{value:0},lineW:{value:.6},seed:{value:700+k},tex:{value:null},ht:{value:h}}})); m.uniforms; m.position.copy(o); m.frustumCulled=false; scene.add(m); return m; });
for(const s of steams) s.material.uniforms.base.value.set(.98,.95,.88);
// targets: colour, normal+distance, ids; then one pass inks the edges
let rt; const post=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,depthTest:false,vertexShader:"out vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }",fragmentShader:postFrag,uniforms:{tC:{value:null},tN:{value:null},tI:{value:null},res:{value:new THREE.Vector2()},lw:{value:1},time:shared.time}})), postCam=new THREE.Camera(), postScene=new THREE.Scene().add(post); post.frustumCulled=false;
const outRT=new THREE.WebGLRenderTarget(4,4,{depthBuffer:false}), copy=new THREE.Scene().add(Object.assign(new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({depthTest:false,vertexShader:"varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }",fragmentShader:"varying vec2 v; uniform sampler2D t; void main(){ gl_FragColor=texture2D(t,v); }",uniforms:{t:{value:outRT.texture}}})),{frustumCulled:false}));
let SS=+Q.get("ss")||2;                                                     // drawn at about twice the screen's pixels, so the ink is smooth
function size(){ const w=innerWidth,h=innerHeight,dpr=Math.min(devicePixelRatio,2); renderer.setPixelRatio(dpr); renderer.setSize(w,h,false); const k=SS>=2?Math.max(dpr,SS):SS, W=Math.round(w*k),H=Math.round(h*k);
  rt?.dispose(); rt=new THREE.WebGLRenderTarget(W,H,{count:3,minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter}); rt.textures[1].type=rt.textures[2].type=THREE.HalfFloatType; rt.textures[0].minFilter=rt.textures[0].magFilter=THREE.LinearFilter;
  outRT.setSize(W,H); const u=post.material.uniforms; [u.tC.value,u.tN.value,u.tI.value]=rt.textures; u.res.value.set(W,H); const s=Math.max(.75,H/k/1000)*k; u.lw.value=1.5*s; shared.px.value=.62*s; cam.aspect=w/h; cam.fov=w/h>1.5?50:w/h>1?56:68; cam.updateProjectionMatrix(); }
addEventListener("resize",size); size();
const VIEWS={home:[P(-.1,-5.0,1.75),P(.12,0,1.62)],nook:[P(-.9,-1.4,1.5),P(-4,-.1,.95)],table:[P(-.2,-2.4,1.45),P(.8,-.6,.62)],stove:[P(.6,-2.2,1.6),P(2.6,.2,1.1)],desk:[P(-1.4,.7,1.65),P(-2.6,3,1.15)],window:[P(.2,-.9,1.8),P(.4,4,1.95)],robot:[P(.8,.3,1.2),P(2.2,2.6,.8)],up:[P(0,-3.8,1.3),P(0,.5,3.2)]};
const eye=VIEWS.home.map(v=>v.clone()), V=Q.get("view"); if(VIEWS[V]) eye.forEach((v,i)=>v.copy(VIEWS[V][i]));
// click something to go and look at it; click elsewhere, or Escape, to step back
const ANCHORS={nook:[P(-4,-.2,.9),1.5],table:[P(.75,-.75,.6),1.0],stove:[P(2.55,.15,1.1),1.0],desk:[P(-2.6,2.8,1.2),1.0],window:[P(.35,3.2,2),1.6],robot:[P(1.95,2.3,.6),.6]}; let goal=V in VIEWS?V:"home", down=null;
const ray=new THREE.Raycaster(), hitView=e=>{ ray.setFromCamera(new THREE.Vector2(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2),cam); const h=ray.intersectObjects(scene.children,true)[0]; if(!h) return "window"; if(/^o_/.test(h.object.material.name)||h.object===sky) return "window"; let b=null,m=1; for(const k in ANCHORS){ const d=h.point.distanceTo(ANCHORS[k][0])/ANCHORS[k][1]; if(d<m){ m=d; b=k; } } return b; };
canvas.addEventListener("pointerdown",e=>down=[e.clientX,e.clientY]); canvas.addEventListener("pointerup",e=>{ if(down&&Math.hypot(e.clientX-down[0],e.clientY-down[1])<8){ const v=hitView(e); goal=v&&v!==goal?v:"home"; } down=null; }); addEventListener("keydown",e=>{ if(e.key==="Escape") goal="home"; });
let mx=0,my=0,sx=0,sy=0; addEventListener("pointermove",e=>{ mx=e.clientX/innerWidth*2-1; my=e.clientY/innerHeight*2-1; });
window.CABIN={cam,get goal(){ return goal; },get frames(){ return renderer.info.render.frame; }};                    // for tests and the console
let pt=0;
function draw(t){ shared.time.value=t; holo.children.forEach(g=>g.children.forEach(c=>{ if(c.userData.s) c.rotation.z=t*c.userData.s+c.userData.s*9; })); holo.rotation.y=t*.15; holo.position.y=.95+Math.sin(t)*.015;
  const dt=Math.min(.1,Math.max(0,t-pt)), ez=1-Math.exp(-dt*3.2); pt=t; eye.forEach((v,i)=>v.lerp(VIEWS[goal][i],ez));
  sx+=(mx-sx)*.04; sy+=(my-sy)*.04; const d=eye[0].distanceTo(eye[1]); cam.position.copy(eye[0]); cam.position.x+=sx*d*.14; cam.position.y-=sy*d*.06; cam.lookAt(eye[1]);
  renderer.setRenderTarget(rt); renderer.render(scene,cam); renderer.setRenderTarget(outRT); renderer.render(postScene,postCam); renderer.setRenderTarget(null); renderer.render(copy,postCam); }
new GLTFLoader().load("./assets/cabin.glb",g=>{
  g.scene.traverse(o=>{ if(o.isMesh) o.material=mat(o.material.name); }); scene.add(g.scene); g.scene.updateMatrixWorld(true);
  // the sun never moves: its shadows are drawn once, from the room alone
  const off=[]; scene.traverse(o=>{ if(o.isMesh&&(o===sky||steams.includes(o)||/^o_/.test(o.material.name))){ off.push(o); o.visible=false; } }); scene.overrideMaterial=new THREE.MeshBasicMaterial({side:THREE.DoubleSide}); renderer.setRenderTarget(shadowRT); renderer.render(scene,sunCam); scene.overrideMaterial=null; off.forEach(o=>o.visible=true);
  const L=document.getElementById("load"); L.style.opacity=0; if(STILL) L.remove();
  if(STILL){ draw(3.2); draw(3.2); window.READY=true; return; }
  let last=0,f0=0,fn=0; renderer.setAnimationLoop(ms=>{ const t=ms/1000; // a slow graphics card gets fewer pixels
    if(++fn===60){ const avg=(ms-f0)/60; if(f0&&avg>24&&SS>1&&!document.hidden){ SS=Math.max(1,SS-.5); size(); } f0=ms; fn=0; } if(t-last>.12){ screen.draw(t); last=t; } draw(t); });
},undefined,e=>{ console.error(e); document.getElementById("load").textContent="THE SCENE DIDN'T LOAD"; });
