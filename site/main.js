// Starts the cabin: loads the room, listens to the pointer, and decides when to draw.
// stage.js draws, view.js moves the camera, extras.js holds what isn't in the model, ui.js is everything in HTML.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";
import { P, query, STILL, calm, dark, sorry } from "./common.js";
import { canvas, cam, scene, renderer, shared, screen, initTextures, mat, castSun, bakeCracks, warmup, resize, coarser, paint } from "./stage.js";
import { sky, steam, animate, hangMoon } from "./extras.js";
import { places, makeView } from "./view.js";
import { makeUI } from "./ui.js";
import { makeSound } from "./sound.js";
import { makeCats, RIG } from "./cats.js";

const MOMENT = 3.2;       // the time shown in stills, and to visitors who asked for less motion
const IDLE = 1000 / 30;   // ms between frames when steam, fire, orrery or night stars move
const SCREEN_MS = 120;    // ms between desk terminal redraws
const DUSK = 2.5;         // seconds from day to night, or back
const SLOW = 24;          // a frame longer than this many ms is slow
const SCREEN_POS = P(-2.7, 2.88, 1.15);
const screenNdc = new THREE.Vector3();
const LIVE_DAY = new Set(["home", "about", "projects", "links"]);
const LIVE_NIGHT = new Set(["home", "about", "projects", "links", "colophon"]);

function idleMs() {
  const g = view.goal;
  if ((shared.night.value > 0 ? LIVE_NIGHT : LIVE_DAY).has(g)) return IDLE;
  if (g === "writing") return SCREEN_MS;
  return Infinity;
}

function screenVisible() {
  screenNdc.copy(SCREEN_POS).project(cam);
  return screenNdc.z > -1 && screenNdc.z < 1 && Math.abs(screenNdc.x) < 1.25 && Math.abs(screenNdc.y) < 1.25;
}

// ---- the pointer
let awake = true; // something changed: draw at full speed until the view settles
const ui = makeUI({
  go(name) { view.go(name); awake = true; },
  hover(name) { view.light(name); awake = true; },
});
resize();
const view = makeView(ui);
const solo = query.get("solo")?.split(",").map(s => s.trim()).filter(Boolean);
const sound = makeSound(STILL ? null : document.getElementById("sound"), solo?.length ? solo : null);

function point(name) {
  if (name !== view.lit) {
    view.light(name);
    ui.mark(name);
    awake = true;
  }
  canvas.classList.toggle("hot", !!name);
}

let down = null;
addEventListener("resize", () => { ui.measure(); resize(); awake = true; });
// a still is a fixed picture: a real pointer over a visible window (shot.mjs on the GPU) must not lean the camera or highlight
canvas.addEventListener("pointermove", e => {
  if (STILL) return;
  view.lookToward((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1);
  awake = true;
  if (e.pointerType === "mouse") point(view.pick(e));
});
canvas.addEventListener("pointerleave", () => point(null));
canvas.addEventListener("pointerdown", e => { down = [e.clientX, e.clientY]; });
canvas.addEventListener("pointerup", e => {
  if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 8) { // a click, not a drag
    const name = view.pick(e);
    point(null);
    if (name) ui.open(name);
    else if (!view.onGoal(e)) ui.open("home");
  }
  down = null;
});
calm.addEventListener("change", () => { awake = true; });

// ---- day and night (follows prefers-color-scheme by default; visitors can also toggle it from the HUD)
let themeOverride = null; // null = follow system, true = night, false = day
const wantNight = () => (themeOverride === null ? dark.matches : themeOverride);
let hour = +wantNight(); // 0 is day, 1 is night
const themeBtn = document.getElementById("theme");
function syncTheme() {
  const n = wantNight();
  if (themeOverride === null) delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = n ? "night" : "day";
  if (themeBtn) {
    themeBtn.classList.toggle("night", n);
    themeBtn.setAttribute("aria-pressed", String(n));
    const label = n ? "Switch to day" : "Switch to night";
    themeBtn.setAttribute("aria-label", label);
    themeBtn.title = label;
  }
}
syncTheme();
themeBtn?.addEventListener("click", () => { themeOverride = !wantNight(); syncTheme(); awake = true; });
dark.addEventListener("change", () => { themeOverride = null; syncTheme(); awake = true; });

// Returns true while it is getting dark or light
function turn(dt, snap) {
  const to = +wantNight();
  if (snap || calm.matches) hour = to;
  else hour += Math.max(-dt / DUSK, Math.min(dt / DUSK, to - hour));
  shared.night.value = hour * hour * (3 - 2 * hour);
  return hour !== to;
}

// ---- drawing
let before = 0, cats = null;
function draw(t, snap) {
  const moment = calm.matches ? MOMENT : t;
  shared.time.value = moment;
  const dt = Math.min(0.1, Math.max(0, t - before));
  before = t;
  const turning = turn(dt, snap);
  animate(moment);
  cats?.step(moment, dt, cam.position, STILL || calm.matches);
  awake = view.step(dt, snap) || turning;
  sound.listen(cam, shared.night.value);
  paint();
}

function run() {
  let last = -Infinity, screenAt = 0, previous = 0, drew = false, frames = 0, slow = 0;
  renderer.setAnimationLoop(ms => {
    // A slow graphics card gets fewer pixels. Slow frames are counted, not averaged, so that one long gap (a hidden tab,
    // a sleeping laptop) doesn't look like a slow card. The first frames don't count: shaders are still compiling
    if (drew && ++frames > 15) {
      if (ms - previous > SLOW) slow++;
      if (frames === 45) {
        if (slow > 15 && coarser()) awake = true;
        frames = 15;
        slow = 0;
      }
    }
    previous = ms;
    const wait = calm.matches ? Infinity : idleMs();
    drew = awake || (ms - last >= wait - 4);
    if (!drew) return;
    last = ms;
    const t = ms / 1000;
    if (!calm.matches && ms - screenAt >= SCREEN_MS - 4 && screenVisible()) {
      screen.draw(t);
      screenAt = ms;
    }
    draw(t);
  });
}

// ---- loading
const load = document.getElementById("load");
const setProgress = p => load?.style.setProperty("--p", String(Math.max(0, Math.min(1, p))));
const progress = e => {
  const got = Math.min(1, e.loaded / (e.total || 2.6e6));
  setProgress(got * 0.68);
};

let baseFrames = null; // passes from castSun / bakeCracks don't count as live cabin frames
async function start() {
  if (STILL) {
    document.documentElement.classList.remove("loading");
    ui.start();
  }
  const step = STILL ? null : () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));
  const draco = new DRACOLoader().setDecoderPath("./vendor/addons/libs/draco/gltf/");
  draco.preload();
  const loading = new GLTFLoader().setDRACOLoader(draco).loadAsync("./assets/cabin.glb", progress);
  await new Promise(r => setTimeout(r, 0)); // let network requests flush before painting 34 procedural canvases
  // Start compiling shaders while cabin.glb downloads: in parallel on GPUs with KHR_parallel_shader_compile, or one
  // unique program per frame without it so the loading view never freezes in one long stall
  const warm = warmup(step);
  if (step) await step();
  initTextures();
  const { scene: room } = await loading;
  draco.dispose();
  setProgress(0.76);
  if (step) await step();
  room.traverse(o => {
    if (!o.isMesh) return;
    o.material = mat(o.material.name);
    if (o.geometry.attributes._lamp && !query.has("lamps")) shared.baked.value = 1;
    if (o.geometry.attributes._rig) { // it holds part of a cat: only these get the pose (shaders.js) and the cats' uniforms
      o.material.vertexShader = "#define RIG\n" + o.material.vertexShader; // its depth twin copies this
      Object.assign(o.material.uniforms, RIG);
    }
    if (o.material.name.startsWith("o_")) o.renderOrder = o.material.uniforms.sky.value ? 6 : 5;
    if (o.material.name === "o_moon") hangMoon(o);
  });
  scene.add(room);
  room.updateMatrixWorld(true);
  cats = makeCats(room);

  const castNothing = [sky, steam]; // nor does the forest outside
  room.traverse(o => { if (o.isMesh && o.material.name.startsWith("o_")) castNothing.push(o); });
  castSun(castNothing);
  setProgress(0.84);
  if (step) await step();
  await bakeCracks(room, step);
  setProgress(0.92);

  // Upload procedural textures in small slices so the page stays responsive, then bind all precompiled shaders
  const upload = [];
  room.traverse(o => { const t = o.isMesh && o.material.uniforms?.tex?.value; if (t) upload.push(t); });
  for (let i = 0; i < upload.length; i++) {
    renderer.initTexture(upload[i]);
    if (step && i % 8 === 7) await step();
  }
  await warm.finish();
  setProgress(1);

  if (!STILL) {
    // Draw the first frame while the loading cover is still opaque so the reveal fades cleanly into a painted room
    baseFrames = renderer.info.render.frame;
    draw(performance.now() / 1000, true);
    await new Promise(r => requestAnimationFrame(r));
    load.classList.add("gone");
    document.documentElement.classList.replace("loading", "shown");
    ui.start(); // deep links (#about) open and fly in from home once the room is revealed
    run();
    return;
  }
  load.remove();
  await ui.ready;
  if (query.has("lit")) {
    view.light(query.get("lit"));
    ui.mark(query.get("lit"));
  }
  baseFrames = renderer.info.render.frame;
  draw(MOMENT, true);
  draw(MOMENT, true);
  window.READY = true;
}

// for tests and the console
window.CABIN = {
  cam,
  places,
  now: view.now,
  get goal() { return view.goal; },
  get lit() { return view.lit; },
  get night() { return shared.night.value; },
  get frames() { return baseFrames === null ? 0 : renderer.info.render.frame - baseFrames; },
  get sound() { return sound.state; },
  audio: sound.debug,
};

// in a still, for tools (art.mjs): draw the home view again from eye looking at at (Blender's coordinates; the usual ones
// when left out), at the window's present size, without loading the room again. One draw is enough: paint() covers every
// pixel and reads nothing of the frame before. The caller waits for the page to hear of a new size first, or that wipes it
if (STILL) {
  const usual = { eye: places.home.eye.clone(), at: places.home.at.clone() };
  window.CABIN.shoot = (eye, at) => {
    places.home.eye.copy(eye ? P(...eye) : usual.eye);
    places.home.at.copy(at ? P(...at) : usual.at);
    draw(MOMENT, true);
  };
}

start().catch(e => {
  console.error(e);
  sorry();
});
