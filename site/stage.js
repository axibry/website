// The renderer: materials, light, and the two passes that make a frame.
// The room is drawn into three targets (colour, normal + distance, ids), then one more pass inks the edges.
import * as THREE from "three";
import { P, query, sorry } from "./common.js";
import { MATS } from "./materials.js";
import { DAY, NIGHT } from "./lamps.js";
import { vert, frag, postFrag, crackFrag } from "./shaders.js";
import { makeTextures } from "./textures.js";
import { makeScreen } from "./screen.js";

THREE.ColorManagement.enabled = false; // the palette is painted straight in screen colours

export const canvas = document.getElementById("gl");
export const scene = new THREE.Scene();
export const cam = new THREE.PerspectiveCamera(50, 1, 0.1, 200);
export let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
} catch (e) {
  sorry();
  throw e;
}
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;

// ---- light (the lamps themselves are in lamps.js)
const SHADOW = 2048;
const sunDir = P(1.5, 12, 6.5).normalize();
const sunCam = new THREE.OrthographicCamera(-5, 5, 5, -5, 1, 30);
sunCam.position.copy(sunDir).multiplyScalar(14);
sunCam.lookAt(0, 0, 0);
sunCam.updateMatrixWorld();
const shadowRT = new THREE.WebGLRenderTarget(SHADOW, SHADOW, {
  format: THREE.RedFormat, // unused colour attachment (only depthTexture is sampled): R8 saves 12.6 MB over RGBA8
  depthTexture: new THREE.DepthTexture(SHADOW, SHADOW),
});
shadowRT.depthTexture.compareFunction = THREE.LessEqualCompare;
shadowRT.depthTexture.minFilter = shadowRT.depthTexture.magFilter = THREE.LinearFilter;

// The sun never moves: its shadows are drawn once. At night the moon shines from the same place, so they serve for it too. `without`: meshes that cast none
export function castSun(without) {
  without.forEach(o => (o.visible = false));
  const depthMat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, colorWrite: false });
  scene.overrideMaterial = depthMat;
  renderer.setRenderTarget(shadowRT);
  renderer.render(scene, sunCam);
  renderer.setRenderTarget(null);
  scene.overrideMaterial = null;
  depthMat.dispose();
  without.forEach(o => (o.visible = true));
}

// The plaster's cracks cost two voronoi searches (9 then 25 cells, twice) per pixel, on the biggest surfaces in the room.
// They depend only on where the pixel is on its wall, so they are drawn once, here, into a texture covering every wall
// coordinate the plaster can have: each of p's two axes is one of x, y or z, so one square spans them all
const CRACK = 2048;
export async function bakeCracks(room, step) {
  const box = new THREE.Box3();
  room.traverse(o => { if (o.isMesh && o.material.name === "plaster") box.expandByObject(o); });
  if (box.isEmpty()) return;
  const lo = Math.min(box.min.x, box.min.y, box.min.z) - 0.05, hi = Math.max(box.max.x, box.max.y, box.max.z) + 0.05;
  const rt = new THREE.WebGLRenderTarget(CRACK, CRACK, { type: THREE.HalfFloatType, format: THREE.RGFormat, depthBuffer: false, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter });
  const crackBox = { value: new THREE.Vector4(lo, lo, 1 / (hi - lo), 1 / (hi - lo)) };
  const pass = fullscreen(new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    depthTest: false,
    vertexShader: "out vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }",
    fragmentShader: crackFrag,
    uniforms: { crackBox },
  }));
  // Slice the 2048x2048 Voronoi bake into strips when loading live so a single draw call never monopolises the GPU
  const strips = step ? 8 : 1, h = CRACK / strips;
  for (let i = 0; i < strips; i++) {
    renderer.setRenderTarget(rt);
    if (strips > 1) {
      rt.scissorTest = true;
      rt.scissor.set(0, i * h, CRACK, h);
      renderer.autoClear = i === 0;
    }
    renderer.render(pass, flat);
    renderer.autoClear = true;
    rt.scissorTest = false;
    renderer.setRenderTarget(null);
    if (step && i + 1 < strips) await step();
  }
  pass.children[0].material.dispose();
  shared.crack.value = rt.texture;
  shared.crackBox.value.copy(crackBox.value);
}

// ---- materials
// Uniforms every material shares
export const shared = {
  time: { value: 0 },
  px: { value: 1 },
  sunDir: { value: sunDir },
  baked: { value: 0 }, // 1 when the model holds the night lamps' light
  night: { value: 0 }, // 0 is day, 1 is night
  LP: { value: DAY.map(l => P(...l[0])) },
  LC: { value: DAY.map(l => new THREE.Vector3(...l[1])) },
  LR2: { value: DAY.map(l => 1 / (l[2] * l[2])) },
  LW: { value: DAY.map(l => (l[1][0] + l[1][1] + l[1][2]) * 0.4) },
  NP: { value: NIGHT.map(l => P(...l[0])) },
  NC: { value: NIGHT.map(l => new THREE.Vector3(...l[1])) },
  NR2: { value: NIGHT.map(l => 1 / (l[2] * l[2])) },
  sunMap: { value: shadowRT.depthTexture },
  sunMat: { value: new THREE.Matrix4().multiplyMatrices(sunCam.projectionMatrix, sunCam.matrixWorldInverse) },
  // the box of the station being pointed at, and how strongly it glows
  hotA: { value: new THREE.Vector3() },
  hotB: { value: new THREE.Vector3() },
  hotK: { value: 0 },
  crack: { value: null },
  crackBox: { value: new THREE.Vector4(1e6, 1e6, 1, 1) }, // far away: until bakeCracks runs, frag works the cracks out itself
};

export let screen = null; // the desk terminal, initialised while cabin.glb downloads
let textures = null;
export function initTextures() {
  if (textures) return;
  screen = makeScreen();
  textures = makeTextures();
  textures.screen = screen.t;
  screen.draw(1);
}

const rgb = hex => {
  const c = new THREE.Color(hex);
  return new THREE.Vector3(c.r, c.g, c.b);
};

let made = 0;
export function mat(name) {
  const [colour, kind, o = {}] = MATS[name] || (console.warn("no material", name), ["#f0f", 0]);
  return new THREE.ShaderMaterial({
    name,
    glslVersion: THREE.GLSL3,
    defines: { KIND: kind, OUTSIDE: o.out ? 1 : 0, IS_SKY: o.sky ? 1 : 0 },
    vertexShader: vert,
    fragmentShader: frag,
    side: o.two || kind === 4 ? THREE.DoubleSide : THREE.FrontSide,
    uniforms: {
      ...shared,
      base: { value: rgb(colour) },
      kind: { value: kind },
      lineW: { value: o.lw ?? 1 },
      jit: { value: o.jit ?? 0.18 },
      outside: { value: o.out ? 1 : 0 },
      sky: { value: o.sky ?? 0 },
      gleam: { value: o.gleam ?? 0 },
      sheen: { value: o.sheen ?? 1 },
      sway: { value: new THREE.Vector3(...(o.sway || [0, 0, 0])) },
      seed: { value: ++made / 255 },
      tex: { value: textures?.[name] || null },
    },
  });
}

// ---- the passes
const flat = new THREE.Camera();
const fullscreen = material => {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  mesh.frustumCulled = false;
  return new THREE.Scene().add(mesh);
};

const ink = {
  tC: { value: null },
  tN: { value: null },
  tI: { value: null },
  res: { value: new THREE.Vector2() },
  lw: { value: 1 },
  time: shared.time,
  night: shared.night,
  NL: { value: NIGHT.map(() => new THREE.Vector3()) },
  NL2: { value: new Float32Array(NIGHT.length) },
  NCW: { value: NIGHT.map(l => new THREE.Vector3(...l[1]).multiplyScalar(Math.pow(l[2] / 1.5, 2.4))) },
  camFwd: { value: new THREE.Vector3() },
  eye: { value: cam.position },
  unproject: { value: new THREE.Matrix4() },
};
const inkPass = fullscreen(new THREE.ShaderMaterial({
  glslVersion: THREE.GLSL3,
  depthTest: false,
  vertexShader: "out vec2 vUv; out vec3 vRay; uniform mat4 unproject; uniform vec3 eye; void main(){ vUv=uv; vec4 f=unproject*vec4(position.xy,1.,1.); vRay=f.xyz/f.w-eye; gl_Position=vec4(position.xy,0.,1.); }",
  fragmentShader: postFrag,
  uniforms: ink,
}));
const _midRay = new THREE.Vector4();

let inked = null;
const copyUniforms = { t: { value: null } };
const copyPass = fullscreen(new THREE.ShaderMaterial({
  depthTest: false,
  vertexShader: "varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }",
  fragmentShader: "varying vec2 v; uniform sampler2D t; void main(){ gl_FragColor=texture2D(t,v); }",
  uniforms: copyUniforms,
}));

// Drawn at about twice the screen's pixels, so the ink is smooth, capped at a 4K pixel budget for large screens
const MAX_PIXELS = 3840 * 2160;
let supersample = +query.get("ss") || 2;
let lastK = supersample;
let targets;

export function resize() {
  const w = innerWidth, h = innerHeight, dpr = Math.min(devicePixelRatio, 2);
  renderer.setPixelRatio(dpr);
  renderer.setSize(w, h, false);
  const raw = supersample >= 2 ? Math.max(dpr, supersample) : supersample;
  const cap = Math.sqrt(MAX_PIXELS / Math.max(1, w * h));
  const k = query.has("ss") ? raw : Math.min(raw, Math.max(1, cap));
  lastK = k;
  const W = Math.round(w * k), H = Math.round(h * k);

  targets?.dispose();
  targets = new THREE.WebGLRenderTarget(W, H, { count: 3, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const [colour, normal, ids] = targets.textures;
  normal.type = THREE.HalfFloatType;
  ids.type = THREE.UnsignedByteType; // RGBA8: (id, matId, lw, outside/hot) halves ids bandwidth & fixes FP16 seam loss
  colour.minFilter = colour.magFilter = THREE.LinearFilter;

  // Skip the intermediate inked target & copy pass whenever targets match the canvas's physical pixels (e.g. dpr=2 Retina)
  if (W !== canvas.width || H !== canvas.height) {
    if (!inked) {
      inked = new THREE.WebGLRenderTarget(W, H, { depthBuffer: false });
      copyUniforms.t.value = inked.texture;
    } else {
      inked.setSize(W, H);
    }
  } else if (inked) {
    inked.dispose();
    inked = null;
  }

  ink.tC.value = colour;
  ink.tN.value = normal;
  ink.tI.value = ids;
  ink.res.value.set(W, H);
  const s = Math.max(0.75, H / k / 1000) * k; // line widths follow the window's height
  ink.lw.value = 1.5 * s;
  shared.px.value = 0.62 * s;
  cam.aspect = w / h;
}

// For a slow graphics card: fewer pixels. False when there are none left to give up
export function coarser() {
  if (supersample <= 1 || lastK <= 1) return false;
  supersample = Math.max(1, Math.min(supersample, lastK) - 0.5);
  resize();
  return true;
}

// ---- depth first. three.js orders opaque draws by material before distance, and every mesh has its own material, so
// without this about 1.8 fragments per pixel run the costly `frag`. The room's depth is drawn first by twins of each
// material that share its vertex shader (so swaying cloth lands on the same pixels; `invariant gl_Position` keeps the
// depths equal) and colour nothing. Then the real materials draw only where they are the nearest surface.
const twins = []; // [mesh, its material, its depth twin]
let twinned = 0;
function twin(m) {
  return new THREE.ShaderMaterial({
    glslVersion: m.glslVersion,
    uniforms: m.uniforms,
    vertexShader: m.vertexShader,
    fragmentShader: "void main(){}",
    side: m.side,
    colorWrite: false,
  });
}
function syncTwins() {
  let n = 0;
  scene.traverse(o => { if (o.isMesh) n++; });
  if (n === twinned) return; // something was added: twin whatever draws into the depth buffer
  scene.traverse(o => {
    const m = o.material;
    if (!o.isMesh || !m.isShaderMaterial || m.userData.twin === false || twins.some(t => t[0] === o)) return;
    if (!m.depthWrite || m.transparent) { m.userData.twin = false; return; }
    twins.push([o, m, twin(m)]);
    m.depthWrite = false; // its depth is already there
    m.depthFunc = THREE.LessEqualDepth;
  });
  twinned = n;
}
function prepass() {
  syncTwins();
  for (const [mesh, , depth] of twins) mesh.material = depth;
  renderer.render(scene, cam); // clears, then lays down depth
  for (const [mesh, main] of twins) mesh.material = main;
  renderer.autoClear = false;
}

// Precompile every unique shader program (room variants, depth twins, sky, steam, ink and copy passes) while cabin.glb
// downloads. With KHR_parallel_shader_compile all of them compile concurrently off the main thread; without it, each
// unique program compiles on its own turn so the browser stays responsive instead of freezing in one long stall.
export function warmup(step) {
  const parallel = renderer.extensions.has("KHR_parallel_shader_compile");
  const geo = new THREE.PlaneGeometry(1, 1);
  const temps = [];
  const seen = new Set();
  const jobs = []; // [object, camera, targetScene]

  const add = (material, cam_ = cam, target = scene) => {
    const mesh = new THREE.Mesh(geo, material);
    temps.push(material);
    jobs.push([mesh, cam_, target]);
  };
  for (const [, kind, o = {}] of Object.values(MATS)) {
    const side = o.two || kind === 4 ? THREE.DoubleSide : THREE.FrontSide;
    const key = `${kind}|${o.out ? 1 : 0}|${o.sky ? 1 : 0}|${side}`;
    if (seen.has(key)) continue;
    seen.add(key);
    add(new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      defines: { KIND: kind, OUTSIDE: o.out ? 1 : 0, IS_SKY: o.sky ? 1 : 0 },
      vertexShader: vert,
      fragmentShader: frag,
      side,
      uniforms: shared,
    }));
  }
  for (const side of [THREE.FrontSide, THREE.DoubleSide]) {
    add(new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      vertexShader: vert,
      fragmentShader: "void main(){}",
      side,
      colorWrite: false,
      uniforms: shared,
    }));
  }
  // sky, steam and orrery are already in scene; inkPass and copyPass live in their own fullscreen scenes
  scene.traverse(o => {
    const m = o.isMesh && o.material;
    if (!m?.isShaderMaterial) return;
    const key = `s|${m.vertexShader}|${m.fragmentShader}|${m.side}|${JSON.stringify(m.defines || {})}`;
    if (seen.has(key)) return;
    seen.add(key);
    jobs.push([o, cam, scene]);
    if (m.depthWrite && !m.transparent && m.vertexShader !== vert) add(twin(m));
  });
  jobs.push([inkPass, flat, inkPass], [copyPass, flat, copyPass]);

  const kick = ([obj, c, target]) => {
    const before = renderer.info.programs.length;
    renderer.compile(obj, c, target);
    return renderer.info.programs.slice(before);
  };
  const run = (async () => {
    if (parallel) {
      for (const j of jobs) kick(j);
      return;
    }
    // Without KHR_parallel_shader_compile, compile() only queues shader links into the GPU command buffer; the first
    // draw would then stall for every shader at once. Finalising one program per frame via getUniforms() drains each
    // shader on its own turn so the browser can still paint between them
    for (const j of jobs) {
      if (step) await step();
      const added = kick(j);
      if (step) for (const p of added) p.getUniforms?.();
    }
  })();

  // After room is in scene: bind cached programs to every real mesh & depth twin, wait for parallel compiles, then drop dummies
  return {
    async finish() {
      await run;
      syncTwins();
      for (const [mesh, , depth] of twins) mesh.material = depth;
      renderer.compile(scene, cam);
      for (const [mesh, main] of twins) mesh.material = main;
      renderer.compile(scene, cam);
      renderer.compile(inkPass, flat);
      renderer.compile(copyPass, flat);
      if (parallel) {
        await renderer.compileAsync(scene, cam);
        await renderer.compileAsync(inkPass, flat);
        await renderer.compileAsync(copyPass, flat);
        // ensure depth twin programs have finished parallel link too
        for (const [mesh, , depth] of twins) mesh.material = depth;
        await renderer.compileAsync(scene, cam);
        for (const [mesh, main] of twins) mesh.material = main;
      }
      for (const m of temps) m.dispose();
      geo.dispose();
    },
  };
}

export function paint() {
  cam.updateProjectionMatrix();
  ink.unproject.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse);
  if (shared.night.value > 0) {
    _midRay.set(0, 0, 1, 1).applyMatrix4(ink.unproject.value);
    ink.camFwd.value.set(_midRay.x / _midRay.w, _midRay.y / _midRay.w, _midRay.z / _midRay.w).sub(cam.position).normalize();
    const np = shared.NP.value, nl = ink.NL.value, nl2 = ink.NL2.value;
    for (let i = 0; i < np.length; i++) {
      nl[i].subVectors(np[i], cam.position);
      nl2[i] = nl[i].lengthSq();
    }
  }
  renderer.setRenderTarget(targets);
  prepass();
  renderer.render(scene, cam);
  renderer.autoClear = true;
  if (inked) {
    renderer.setRenderTarget(inked);
    renderer.render(inkPass, flat);
    renderer.setRenderTarget(null);
    renderer.render(copyPass, flat);
  } else {
    renderer.setRenderTarget(null);
    renderer.render(inkPass, flat);
  }
}
