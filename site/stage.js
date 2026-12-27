// The renderer: materials, light, and the two passes that make a frame.
// The room is drawn into three targets (colour, normal + distance, ids), then one more pass inks the edges.
import * as THREE from "three";
import { P, query, sorry } from "./common.js";
import { MATS } from "./materials.js";
import { NIGHT } from "./lamps.js";
import { vert, frag, postFrag, crackFrag, plasterFbmFrag } from "./shaders.js";
import { makeTextures } from "./textures.js";
import { makeScreen } from "./screen.js";

THREE.ColorManagement.enabled = false; // the palette is painted straight in screen colours

export const canvas = document.getElementById("gl");
export const scene = new THREE.Scene();
export const cam = new THREE.PerspectiveCamera(50, 1, 0.1, 200);
export let renderer;
try {
  // Default canvas only receives inkPass (with the smoke blended over it) and copyPass, neither with a depth test; omitting swapchain alpha & depth
  // saves ~5.3 MB and lets the compositor treat the canvas as an opaque surface without full-screen alpha blending
  renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: "high-performance" });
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
let crackRt = null, fbmRt = null;
export async function bakeCracks(room, step) {
  const box = new THREE.Box3();
  room.traverse(o => { if (o.isMesh && o.material.name === "plaster") box.expandByObject(o); });
  if (box.isEmpty()) return;
  const lo = Math.min(box.min.x, box.min.y, box.min.z) - 0.05, hi = Math.max(box.max.x, box.max.y, box.max.z) + 0.05;
  crackRt?.dispose();
  const rt = crackRt = new THREE.WebGLRenderTarget(CRACK, CRACK, { type: THREE.HalfFloatType, format: THREE.RGFormat, depthBuffer: false, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter });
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
  pass.children[0].geometry.dispose();
  // Also bake the plaster's four low-frequency fbm fields (fm1, fm2, fp, warm patch) into a 512x512 RGBA16F LUT
  fbmRt?.dispose();
  const nextFbmRt = fbmRt = new THREE.WebGLRenderTarget(512, 512, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter });
  const fbmPass = fullscreen(new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    depthTest: false,
    vertexShader: "out vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }",
    fragmentShader: plasterFbmFrag,
    uniforms: { crackBox },
  }));
  renderer.setRenderTarget(nextFbmRt);
  renderer.render(fbmPass, flat);
  renderer.setRenderTarget(null);
  fbmPass.children[0].material.dispose();
  fbmPass.children[0].geometry.dispose();
  shared.plasterFbm.value = nextFbmRt.texture;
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
  moonSun: { value: new THREE.Vector4(0, 0, 1, 1) }, // where the sun is, seen from the moon (xyz), and illuminated fraction 0..1 (w)
  starCfg: { value: new THREE.Vector2(query.has("star") ? 5 : 58, query.has("star") ? 10 : 75) }, // shooting star (first s, period s)
  carried: { value: new THREE.Vector4() }, // the walker's lantern: where it is, and 1 while it is out there
  sunMap: { value: shadowRT.depthTexture },
  sunMat: { value: new THREE.Matrix4().multiplyMatrices(sunCam.projectionMatrix, sunCam.matrixWorldInverse) },
  // the box of the station being pointed at, and how strongly it glows
  hotA: { value: new THREE.Vector3() },
  hotB: { value: new THREE.Vector3() },
  hotK: { value: 0 },
  crack: { value: null },
  plasterFbm: { value: null },
  crackBox: { value: new THREE.Vector4(1e6, 1e6, 1, 1) }, // far away: until bakeCracks runs, frag works the cracks out itself
};

let textures = null; // painted while cabin.glb downloads
export function initTextures() {
  if (textures) return;
  textures = makeTextures();
  textures.screen = makeScreen();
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
      lineW: { value: o.lw ?? 1 },
      jit: { value: o.jit ?? 0.18 },
      sky: { value: o.sky ?? 0 },
      gleam: { value: o.gleam ?? 0 },
      sheen: { value: o.sheen ?? 1 },
      rust: { value: o.rust ?? 0 },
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

const NIGHT_POS = NIGHT.map(l => P(...l[0]));
const BASE_NCW = NIGHT.map(l => new THREE.Vector3(...l[1]).multiplyScalar(Math.pow(l[2] / 1.5, 2.4)));
export const ink = {
  tC: { value: null },
  tN: { value: null },
  tI: { value: null },
  res: { value: new THREE.Vector2() },
  lw: { value: 1 },
  pen: { value: 1 },
  time: shared.time,
  night: shared.night,
  NL: { value: NIGHT.map(() => new THREE.Vector3()) },
  NL2: { value: new Float32Array(NIGHT.length) },
  NCW: { value: BASE_NCW.map(v => v.clone()) },
  camFwd: { value: new THREE.Vector3() },
  eye: { value: cam.position },
  unproject: { value: new THREE.Matrix4() },
};
// Its scene also holds the smoke (extras.js), drawn over the inked picture
export const inkPass = fullscreen(new THREE.ShaderMaterial({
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
// A narrow window takes a wide lens (view.js), up to 96 degrees at a station on a phone, and the room gets smaller for it. The pen has to
// follow, or a rib of the robot's, 4 pixels wide there, disappears under its own outline. PLAIN: up to this lens it stays as it is
const PLAIN = 58;
let hatch = 1; // half the width of a hatching line, before that

export function resize() {
  const w = innerWidth, h = innerHeight, dpr = Math.min(devicePixelRatio, 2);
  const raw = supersample >= 2 ? Math.max(dpr, supersample) : supersample;
  const cap = Math.sqrt(MAX_PIXELS / Math.max(1, w * h));
  const k = query.has("ss") ? raw : Math.min(raw, Math.max(1, cap));
  lastK = k;
  // When k <= dpr (including Retina stepped down by coarser(), or fractional ChromeOS dpr like 0.999999999993),
  // match the canvas's physical pixels to k so the compositor upscales for free without `inked` + `copyPass`
  const native = k <= dpr + 0.01;
  renderer.setPixelRatio(native ? Math.min(dpr, k) : dpr);
  renderer.setSize(w, h, false);
  const W = native ? canvas.width : Math.round(w * k);
  const H = native ? canvas.height : Math.round(h * k);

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
  hatch = 0.62 * s;
  cam.aspect = w / h;
}

// For a slow graphics card: fewer pixels. False when there are none left to give up
export function scale() { return lastK; }
export function canCoarsen() { return supersample > 1 && lastK > 1; }
export function coarser() {
  if (!canCoarsen()) return false;
  supersample = Math.max(1, Math.min(supersample, lastK) - 0.5);
  resize();
  return true;
}

// Synchronise with the GPU behind #load without triggering Chromium's ReadPixels stall warning
export function syncGpu() {
  renderer.getContext().finish();
}

// Non-blocking GPU frame pacing: keeps at most 2 frames in flight so slower GPUs stay fed at full clock without
// overflowing Chromium's WebGL swapchain queue into 100+ ms drain stalls. Uses EXT_disjoint_timer_query_webgl2 when
// available (accurate even through virtualised GL), falling back to WebGL2 fenceSync otherwise.
// queueMicrotask advances gpuTurn at the end of every real rAF callback (unlike MessageChannel, which Blink can starve
// behind overdue BeginMainFrame tasks) while still staying constant across check.mjs's synchronous handClock() loop.
const MAX_IN_FLIGHT = 2;
const gpuQueue = [];
const queryPool = [];
let gpuTurn = 0, lastBusyTurn = -1, gpuTurnPending = false, timerExt = undefined;
function scheduleGpuTurn() {
  if (gpuTurnPending) return;
  gpuTurnPending = true;
  queueMicrotask(() => { gpuTurn++; gpuTurnPending = false; });
}
function getTimerExt(gl) {
  if (timerExt === undefined) timerExt = gl.getExtension("EXT_disjoint_timer_query_webgl2");
  return timerExt;
}

export function clearGpu(lost = false) {
  gpuQueue.length = 0;
  queryPool.length = 0;
  timerExt = undefined;
  if (lost) {
    // WebGL already discarded all GPU handles on context loss; drop references so restore doesn't call gl.delete* on stale objects
    targets = null;
    inked = null;
    crackRt = null;
    fbmRt = null;
    shared.crack.value = null;
    shared.plasterFbm.value = null;
  }
}

export function gpuBusy() {
  const gl = renderer.getContext();
  if (gl.isContextLost()) { clearGpu(); return false; }
  const now = performance.now();
  while (gpuQueue.length) {
    const head = gpuQueue[0];
    if (head.turn === gpuTurn) break; // WebGL forbids query/sync readiness within the same JS turn
    const done = head.q
      ? gl.getQueryParameter(head.q, gl.QUERY_RESULT_AVAILABLE)
      : gl.getSyncParameter(head.s, gl.SYNC_STATUS) === gl.SIGNALED;
    if (!done && now - head.t < 500) break;
    if (head.q) queryPool.push(head.q);
    else gl.deleteSync(head.s);
    gpuQueue.shift();
  }
  const sameTurn = lastBusyTurn === gpuTurn;
  lastBusyTurn = gpuTurn;
  scheduleGpuTurn();
  return !sameTurn && gpuQueue.length >= MAX_IN_FLIGHT;
}

export function paintTracked() {
  const gl = renderer.getContext();
  if (gl.isContextLost() || gpuQueue.length >= MAX_IN_FLIGHT || (gpuQueue.length > 0 && gpuQueue[gpuQueue.length - 1].turn === gpuTurn)) {
    paint();
    return;
  }
  const ext = getTimerExt(gl);
  if (ext) {
    const q = queryPool.pop() || gl.createQuery();
    gl.beginQuery(ext.TIME_ELAPSED_EXT, q);
    paint();
    gl.endQuery(ext.TIME_ELAPSED_EXT);
    gl.flush();
    gpuQueue.push({ q, s: null, turn: gpuTurn, t: performance.now() });
    scheduleGpuTurn();
    return;
  }
  paint();
  const s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  if (s) {
    gl.flush();
    gpuQueue.push({ q: null, s, turn: gpuTurn, t: performance.now() });
    scheduleGpuTurn();
  }
}

// Measure one hot paint() behind #load (hardware GPU time via EXT_disjoint_timer_query_webgl2 when available, else
// wall-clock with gl.finish()). Never called during live frames
export async function measureFrame() {
  const gl = renderer.getContext();
  const ext = gl.getExtension("EXT_disjoint_timer_query_webgl2");
  if (!ext) {
    const t0 = performance.now();
    paint();
    gl.finish();
    return performance.now() - t0;
  }
  const q = gl.createQuery();
  gl.getParameter(ext.GPU_DISJOINT_EXT); // clear any prior disjoint flag
  const t0 = performance.now();
  gl.beginQuery(ext.TIME_ELAPSED_EXT, q);
  paint();
  gl.endQuery(ext.TIME_ELAPSED_EXT);
  const cpuMs = performance.now() - t0;
  gl.flush();
  for (let i = 0; i < 200; i++) {
    await new Promise(r => setTimeout(r, 4));
    if (gl.isContextLost()) { gl.deleteQuery(q); return cpuMs; }
    if (gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) {
      const disjoint = gl.getParameter(ext.GPU_DISJOINT_EXT);
      const ns = gl.getQueryParameter(q, gl.QUERY_RESULT);
      gl.deleteQuery(q);
      return disjoint ? cpuMs : Math.max(cpuMs, ns / 1e6);
    }
  }
  gl.deleteQuery(q);
  return cpuMs;
}

// ---- depth first (occluders only). Drawing the ~18 large opaque room shell and furniture surfaces first lays down
// depth to reject hidden background and outside-forest fragments via Early-Z, while avoiding transforming all 472K scene
// triangles twice (~88% less prepass geometry and ~85% fewer prepass draw calls). Non-occluders write depth normally in
// the main pass.
const OCCLUDERS = new Set([
  "plaster", "floor", "roof", "stone", "beam", "wood", "wood2", "slate", "dark", "stove",
  "blanket", "throwB", "linen", "tapestry", "rugA", "rugB", "rugC", "rugD",
]);
const twins = []; // [mesh, its material, its depth twin]
const skipPrepass = []; // non-occluders (props, cats, outside forest, sky): hidden during prepass so they draw once
const outsideMeshes = []; // o_* meshes and sky: only visible through the round window when the camera is inside
const twinPool = new Map(); // share depth twins by (vertexShader, side, sway) to minimise prepass material/program switches
let twinned = 0;
function twin(m) {
  const sw = m.uniforms?.sway?.value;
  const vs = m.vertexShader === vert ? 0 : m.vertexShader.startsWith("#define RIG\n") ? 1 : null;
  const key = sw && vs !== null ? `${vs}|${m.side}|${sw.x},${sw.y},${sw.z}` : null;
  if (key && twinPool.has(key)) return twinPool.get(key);
  const d = new THREE.ShaderMaterial({
    glslVersion: m.glslVersion,
    uniforms: m.uniforms,
    vertexShader: m.vertexShader,
    fragmentShader: "void main(){}",
    side: m.side,
    colorWrite: false,
  });
  if (key) twinPool.set(key, d);
  return d;
}
function syncTwins() {
  let n = 0;
  scene.traverse(o => { if (o.isMesh) n++; });
  if (n === twinned) return; // something was added: classify occluders, non-occluders and outside meshes
  scene.traverse(o => {
    const m = o.material;
    if (!o.isMesh || !m.isShaderMaterial || m.userData.twin !== undefined) return;
    if (m.name?.startsWith("o_") || !m.depthWrite) outsideMeshes.push(o);
    if (!m.depthWrite || m.transparent || !OCCLUDERS.has(m.name)) {
      m.userData.twin = false;
      skipPrepass.push(o);
      return;
    }
    m.userData.twin = true;
    twins.push([o, m, twin(m)]);
    m.depthWrite = false; // its depth is already there
    m.depthFunc = THREE.LessEqualDepth;
  });
  twinned = n;
}

// The cabin is enclosed except for the round window (y=3.2, centre (0.35,2.0), r=1.5) and the open back wall behind the
// home camera (y=-5.6). When the camera is inside and neither opening intersects the viewport, skip all 165K outside tris
const WINDOW_PTS = Array.from({ length: 12 }, (_, i) => {
  const a = (i / 12) * Math.PI * 2;
  return P(0.35 + Math.cos(a) * 1.65, 3.2, 2.0 + Math.sin(a) * 1.65);
});
const BACK_PTS = [P(-3.7, -5.6, -0.1), P(3.7, -5.6, -0.1), P(3.7, -5.6, 4.6), P(-3.7, -5.6, 4.6)];
const _vp = new THREE.Matrix4();
const _polyA = Array.from({ length: 24 }, () => new THREE.Vector4());
const _polyB = Array.from({ length: 24 }, () => new THREE.Vector4());
const _clipPlanes = [
  v => v.w * 1.04 + v.x, v => v.w * 1.04 - v.x,
  v => v.w * 1.04 + v.y, v => v.w * 1.04 - v.y,
  v => v.w + v.z,        v => v.w - v.z,
];
// Zero-allocation clip-space Sutherland-Hodgman test so side-straddling openings (e.g. window when looking into the bed
// alcove at #links) still cull cleanly instead of conservatively returning true whenever any vertex crosses z=0
function rectInView(pts) {
  let src = _polyA, dst = _polyB, len = pts.length;
  for (let i = 0; i < len; i++) {
    const pt = pts[i];
    src[i].set(pt.x, pt.y, pt.z, 1).applyMatrix4(_vp);
  }
  for (let p = 0; p < 6; p++) {
    const fn = _clipPlanes[p];
    let n = 0;
    for (let i = 0; i < len; i++) {
      const a = src[i], b = src[(i + 1) % len];
      const da = fn(a), db = fn(b);
      if (da >= 0) dst[n++].copy(a);
      if ((da >= 0) !== (db >= 0)) dst[n++].lerpVectors(a, b, da / (da - db));
    }
    if (!n) return false;
    const tmp = src; src = dst; dst = tmp; len = n;
  }
  return true;
}
function outsideVisible() {
  const p = cam.position; // Three.js coords: x right, y up (Blender z), z = -Blender y
  if (p.x <= -3.55 || p.x >= 3.55 || p.y <= 0 || p.y >= 4.45 || p.z <= -3.15 || p.z >= 5.55) return true;
  _vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
  return rectInView(WINDOW_PTS) || rectInView(BACK_PTS);
}

const _hidPre = [], _hidOut = [];
function prepass() {
  syncTwins();
  _hidPre.length = 0;
  for (const o of skipPrepass) if (o.visible) { o.visible = false; _hidPre.push(o); }
  for (const [mesh, , depth] of twins) mesh.material = depth;
  renderer.render(scene, cam); // clears, then lays down occluder depth
  for (const [mesh, main] of twins) mesh.material = main;
  for (const o of _hidPre) o.visible = true;
  renderer.autoClear = false;
}

// Precompile every unique shader program (room variants, rigged cat variants, depth twins, sky, ink pass with its smoke, copy pass)
// while cabin.glb downloads. With KHR_parallel_shader_compile all of them compile concurrently off the main thread; without
// it, each unique program compiles on its own turn so the browser stays responsive instead of freezing in one long stall.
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
    if (kind === 11) continue; // the walker is in the scene already, with defines of its own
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
  const rigVert = "#define RIG\n" + vert;
  for (const [kind, side] of [[0, THREE.FrontSide], [4, THREE.DoubleSide]]) {
    add(new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      defines: { KIND: kind, OUTSIDE: 0, IS_SKY: 0 },
      vertexShader: rigVert,
      fragmentShader: frag,
      side,
      uniforms: shared,
    }));
  }
  for (const kind of [5, 6]) { // the robot's head (robot.js)
    add(new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      defines: { KIND: kind, OUTSIDE: 0, IS_SKY: 0, HELD: 1 },
      vertexShader: vert,
      fragmentShader: frag,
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
  // sky and orrery are already in scene; inkPass (which holds the smoke) and copyPass live in their own fullscreen scenes
  scene.traverse(o => {
    const m = o.isMesh && o.material;
    if (!m?.isShaderMaterial) return;
    const key = `s|${m.vertexShader}|${m.fragmentShader}|${m.side}|${JSON.stringify(m.defines || {})}`;
    if (seen.has(key)) return;
    seen.add(key);
    jobs.push([o, cam, scene]);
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
      const before = renderer.info.programs.length;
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
      } else if (step) {
        for (const p of renderer.info.programs.slice(before)) {
          await step();
          p.getUniforms?.();
        }
      }
      for (const m of temps) m.dispose();
      geo.dispose();
    },
  };
}

export function paint() {
  cam.updateProjectionMatrix();
  const half = Math.PI / 360;
  ink.pen.value = Math.min(1, Math.tan(PLAIN * half) / Math.tan(cam.fov * half));
  shared.px.value = hatch * ink.pen.value;
  ink.unproject.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse);
  if (shared.night.value > 0) {
    _midRay.set(0, 0, 1, 1).applyMatrix4(ink.unproject.value);
    ink.camFwd.value.set(_midRay.x / _midRay.w, _midRay.y / _midRay.w, _midRay.z / _midRay.w).sub(cam.position).normalize();
    const nl = ink.NL.value, nl2 = ink.NL2.value;
    for (let i = 0; i < NIGHT_POS.length; i++) {
      nl[i].subVectors(NIGHT_POS[i], cam.position);
      nl2[i] = nl[i].lengthSq();
    }
    // NIGHT[13] is the robot's chest/eyes halo: breathe gently at 0.21 Hz in lockstep with the pink core and sound.js
    const breath = 1 + 0.16 * Math.sin((shared.time.value - 3.2) * 1.3194689);
    ink.NCW.value[13].copy(BASE_NCW[13]).multiplyScalar(breath);
  }
  renderer.setRenderTarget(targets);
  prepass();
  _hidOut.length = 0;
  if (!outsideVisible()) {
    for (const o of outsideMeshes) if (o.visible) { o.visible = false; _hidOut.push(o); }
  }
  renderer.render(scene, cam);
  for (const o of _hidOut) o.visible = true;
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
