// The renderer: materials, light, and the two passes that make a frame.
// The room is drawn into three targets (colour, normal + distance, ids), then one more pass inks the edges.
import * as THREE from "three";
import { P, query, sorry } from "./common.js";
import { MATS } from "./materials.js";
import { DAY, NIGHT } from "./lamps.js";
import { vert, frag, postFrag } from "./shaders.js";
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
const shadowRT = new THREE.WebGLRenderTarget(SHADOW, SHADOW, { depthTexture: new THREE.DepthTexture(SHADOW, SHADOW) });
shadowRT.depthTexture.compareFunction = THREE.LessEqualCompare;
shadowRT.depthTexture.minFilter = shadowRT.depthTexture.magFilter = THREE.LinearFilter;

// The sun never moves: its shadows are drawn once. At night the moon shines from the same place, so they serve for it too. `without`: meshes that cast none
export function castSun(without) {
  without.forEach(o => (o.visible = false));
  scene.overrideMaterial = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  renderer.setRenderTarget(shadowRT);
  renderer.render(scene, sunCam);
  scene.overrideMaterial = null;
  without.forEach(o => (o.visible = true));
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
  LR: { value: DAY.map(l => l[2]) },
  NP: { value: NIGHT.map(l => P(...l[0])) },
  NC: { value: NIGHT.map(l => new THREE.Vector3(...l[1])) },
  NR: { value: NIGHT.map(l => l[2]) },
  sunMap: { value: shadowRT.depthTexture },
  sunMat: { value: new THREE.Matrix4().multiplyMatrices(sunCam.projectionMatrix, sunCam.matrixWorldInverse) },
  sway: { value: 0 },
  // the box of the station being pointed at, and how strongly it glows
  hotA: { value: new THREE.Vector3() },
  hotB: { value: new THREE.Vector3() },
  hotK: { value: 0 },
};

export const screen = makeScreen(); // the desk terminal
const textures = makeTextures();
textures.screen = screen.t;
screen.draw(1);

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
      seed: { value: ++made * 1.37 },
      tex: { value: textures[name] || null },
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
  NP: shared.NP,
  NC: shared.NC,
  eye: { value: cam.position },
  unproject: { value: new THREE.Matrix4() },
};
const inkPass = fullscreen(new THREE.ShaderMaterial({
  glslVersion: THREE.GLSL3,
  depthTest: false,
  vertexShader: "out vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }",
  fragmentShader: postFrag,
  uniforms: ink,
}));

const inked = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false });
const copyPass = fullscreen(new THREE.ShaderMaterial({
  depthTest: false,
  vertexShader: "varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }",
  fragmentShader: "varying vec2 v; uniform sampler2D t; void main(){ gl_FragColor=texture2D(t,v); }",
  uniforms: { t: { value: inked.texture } },
}));

// Drawn at about twice the screen's pixels, so the ink is smooth
let supersample = +query.get("ss") || 2;
let targets;

export function resize() {
  const w = innerWidth, h = innerHeight, dpr = Math.min(devicePixelRatio, 2);
  renderer.setPixelRatio(dpr);
  renderer.setSize(w, h, false);
  const k = supersample >= 2 ? Math.max(dpr, supersample) : supersample;
  const W = Math.round(w * k), H = Math.round(h * k);

  targets?.dispose();
  targets = new THREE.WebGLRenderTarget(W, H, { count: 3, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const [colour, normal, ids] = targets.textures;
  normal.type = ids.type = THREE.HalfFloatType;
  colour.minFilter = colour.magFilter = THREE.LinearFilter;
  inked.setSize(W, H);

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
  if (supersample <= 1) return false;
  supersample = Math.max(1, supersample - 0.5);
  resize();
  return true;
}

export function paint() {
  cam.updateProjectionMatrix();
  ink.unproject.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse);
  renderer.setRenderTarget(targets);
  renderer.render(scene, cam);
  renderer.setRenderTarget(inked);
  renderer.render(inkPass, flat);
  renderer.setRenderTarget(null);
  renderer.render(copyPass, flat);
}
