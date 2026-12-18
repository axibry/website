// Starts the cabin: loads the room, listens to the pointer, and decides when to draw.
// stage.js draws, view.js moves the camera, extras.js holds what isn't in the model, ui.js is everything in HTML.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";
import { P, query, STILL, calm, dark, sorry } from "./common.js";
import { canvas, cam, scene, renderer, shared, screen, initTextures, mat, castSun, bakeCracks, resize, coarser, paint } from "./stage.js";
import { sky, steam, animate, hangMoon } from "./extras.js";
import { places, makeView } from "./view.js";
import { makeUI } from "./ui.js";
import { makeSound } from "./sound.js";

const MOMENT = 3.2;       // the time shown in stills, and to visitors who asked for less motion
const IDLE = 1000 / 30;   // ms between frames when steam, fire, orrery or night stars move
const SCREEN_MS = 120;    // ms between desk terminal redraws
const DUSK = 2.5;         // seconds from day to night, or back
const SLOW = 24;          // a frame longer than this many ms is slow
const SCREEN_POS = P(-2.7, 2.88, 1.15);
const screenNdc = new THREE.Vector3();
const LIVE_DAY = new Set(["home", "about", "projects", "lab", "links"]);
const LIVE_NIGHT = new Set(["home", "about", "projects", "lab", "links", "colophon"]);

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
let before = 0;
function draw(t, snap) {
  const moment = calm.matches ? MOMENT : t;
  shared.time.value = moment;
  const dt = Math.min(0.1, Math.max(0, t - before));
  before = t;
  const turning = turn(dt, snap);
  animate(moment);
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
const progress = e => {
  const total = e.total || 2.4e6;
  load.textContent = `Lighting the stove ${Math.min(99, Math.round((e.loaded / total) * 100))}%`;
};

async function start() {
  const draco = new DRACOLoader().setDecoderPath("./vendor/addons/libs/draco/gltf/");
  draco.preload();
  const loading = new GLTFLoader().setDRACOLoader(draco).loadAsync("./assets/cabin.glb", progress);
  await new Promise(r => setTimeout(r, 0)); // let network requests flush before painting 34 procedural canvases
  initTextures();
  const { scene: room } = await loading;
  draco.dispose();
  room.traverse(o => {
    if (!o.isMesh) return;
    o.material = mat(o.material.name);
    if (o.geometry.attributes._lamp && !query.has("lamps")) shared.baked.value = 1;
    if (o.material.name.startsWith("o_")) o.renderOrder = o.material.uniforms.sky.value ? 6 : 5;
    if (o.material.name === "o_moon") hangMoon(o);
  });
  scene.add(room);
  room.updateMatrixWorld(true);

  const castNothing = [sky, steam]; // nor does the forest outside
  room.traverse(o => { if (o.isMesh && o.material.name.startsWith("o_")) castNothing.push(o); });
  castSun(castNothing);
  bakeCracks(room);

  // Compile every program and upload every texture now, while the loading text still shows. With KHR_parallel_shader_compile
  // the compiling happens off the main thread; without this it all lands in the first frame, which stalls for a moment.
  // Without the extension compileAsync() is compile() and a short wait, but it warns: do the same quietly
  room.traverse(o => { const t = o.isMesh && o.material.uniforms?.tex?.value; if (t) renderer.initTexture(t); });
  if (renderer.extensions.has("KHR_parallel_shader_compile")) await renderer.compileAsync(scene, cam);
  else { renderer.compile(scene, cam); await new Promise(r => setTimeout(r, 10)); }

  if (!STILL) {
    load.style.opacity = 0;
    run();
    return;
  }
  load.remove();
  await ui.ready;
  if (query.has("lit")) {
    view.light(query.get("lit"));
    ui.mark(query.get("lit"));
  }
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
  get frames() { return renderer.info.render.frame; },
  get sound() { return sound.state; },
  audio: sound.debug,
};

start().catch(e => {
  console.error(e);
  sorry();
});
