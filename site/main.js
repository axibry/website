// Starts the cabin: loads the room, listens to the pointer, and decides when to draw.
// stage.js draws, view.js moves the camera, extras.js holds what isn't in the model, ui.js is everything in HTML.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";
import { P, query, STILL, calm, dark, sorry } from "./common.js";
import { canvas, cam, scene, renderer, shared, initTextures, mat, castSun, bakeCracks, warmup, resize, scale, canCoarsen, coarser, syncGpu, measureFrame, clearGpu, gpuBusy, paint, paintTracked } from "./stage.js";
import { layScript } from "./script.js";
import { sky, animate, hangMoon } from "./extras.js";
import { walker, settle, passing } from "./walker.js";
import { places, makeView } from "./view.js";
import { makeUI } from "./ui.js";
import { makeSound } from "./sound.js";
import { makeCats, RIG } from "./cats.js";
import { makeRobot } from "./robot.js";

const MOMENT = 3.2;       // the time shown in stills, and to visitors who asked for less motion
const IDLE = 1000 / 30;   // ms between frames when smoke, fire, orrery, terminal or night stars move
const DUSK = 2.5;         // seconds from day to night, or back
const SLOW = 24;          // a live rAF gap longer than this many ms is slow
const PROBE_SLOW = 18;    // a pure GPU frame over ~18 ms cannot hold 60 fps during camera transitions
const LIVE_DAY = new Set(["home", "about", "projects", "writing", "links"]);
const LIVE_NIGHT = new Set(["home", "about", "projects", "writing", "links", "colophon"]);

function idleMs(t) {
  const g = view.goal;
  if ((shared.night.value > 0 ? LIVE_NIGHT : LIVE_DAY).has(g)) return IDLE;
  if (g === "colophon" && (passing(t) || robot?.busy(t))) return IDLE; // the beast outside, in the corner of the window, or the robot stirs
  return Infinity;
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

// Those in the room who answer a click themselves. Each has at(ray), which says whom of them a ray meets and how far off
// ({ who, away }, or null), hover(who) for when the pointer comes to them, and call(who) for a click
const folk = [];

// what the pointer is on: a station, by its name, or somebody in front of it
function under(e) {
  const { name, away, ray } = view.pick(e);
  let on = { name, away };
  for (const some of folk) {
    const found = some.at(ray);
    if (found && found.away < on.away) on = { ...found, some };
  }
  return on;
}

let whom = null; // who of them the pointer is on
function point({ name = null, who = null, some }) {
  if (name !== view.lit) {
    view.light(name);
    ui.mark(name);
    awake = true;
  }
  if (who && who !== whom) some.hover(who);
  whom = who;
  canvas.classList.toggle("hot", !!(name || who));
}

const TAP = 8; // a press that goes no further than this many pixels is a click
let down = null, contextLost = false, restoreState = null; // down: the press under way, { id, at: [x, y], drags }
addEventListener("resize", () => { ui.measure(); if (!contextLost) { resize(); awake = true; } });
// a still is a fixed picture: a real pointer over a visible window (shot.mjs on the GPU) must not lean the camera or highlight
canvas.addEventListener("pointermove", e => {
  if (STILL) return;
  if (e.pointerType !== "mouse") { // a finger, or a pen, isn't anywhere before it touches: it drags the room along
    if (down?.id !== e.pointerId) return;
    const x = e.clientX - down.at[0], y = e.clientY - down.at[1];
    if (!down.drags && Math.hypot(x, y) < TAP) return;
    down.drags = true;
    down.at = [e.clientX, e.clientY];
    view.drag(x, y);
    awake = true;
    return;
  }
  view.lookToward((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1);
  awake = true;
  point(under(e));
});
canvas.addEventListener("pointerleave", e => {
  if (STILL) return;
  if (e.pointerType === "mouse") {
    view.lookToward(0, 0);
    awake = true;
  }
  point({});
});
canvas.addEventListener("pointerdown", e => {
  if (!e.isPrimary || e.button !== 0) return;
  if (document.documentElement.classList.contains("loading")) return; // the loading screen lets presses through
  down = { id: e.pointerId, at: [e.clientX, e.clientY] };
});
canvas.addEventListener("pointercancel", e => { if (down?.id === e.pointerId) down = null; });
canvas.addEventListener("pointerup", e => {
  if (down?.id !== e.pointerId) return;
  if (e.button === 0 && !down.drags && Math.hypot(e.clientX - down.at[0], e.clientY - down.at[1]) < TAP) { // a click, not a drag
    const { name, who, some } = under(e);
    if (who) {
      some.call(who);
      awake = true;
    } else {
      point({});
      if (name) ui.open(name);
      else if (!view.onGoal(e)) ui.open("home");
    }
  }
  down = null;
});
canvas.addEventListener("webglcontextlost", e => {
  e.preventDefault();
  contextLost = true;
  renderer.setAnimationLoop(null);
  clearGpu(true);
  sorry("The graphics context was lost.");
});
canvas.addEventListener("webglcontextrestored", async () => {
  contextLost = false;
  if (!restoreState) { location.reload(); return; }
  try {
    clearGpu();
    resize();
    castSun(restoreState.castNothing);
    await bakeCracks(restoreState.room);
    if (contextLost) return;
    document.getElementById("load")?.remove();
    baseFrames = renderer.info.render.frame;
    awake = true;
    draw(performance.now() / 1000, true);
    if (!STILL) run();
  } catch (err) {
    console.error(err);
    sorry();
  }
});
calm.addEventListener("change", () => { awake = true; });

// ---- day and night (follows prefers-color-scheme by default; visitors can also toggle it from the HUD)
const CHOICE = "cabin-theme"; // where the toggle's choice is kept until the next visit. index.html reads it, before anything shows
let themeOverride = { night: true, day: false }[document.documentElement.dataset.theme] ?? null; // null = follow system, true = night, false = day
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
function choose(night) {
  themeOverride = night;
  try {
    // going back to what the system asks for anyway is no choice worth keeping: it would pin the cabin to day the next evening
    if (night === null || night === dark.matches) localStorage.removeItem(CHOICE);
    else localStorage.setItem(CHOICE, night ? "night" : "day");
  } catch {}
  syncTheme();
  awake = true;
}
themeBtn?.addEventListener("click", () => choose(!wantNight()));
dark.addEventListener("change", () => choose(null));
addEventListener("pageshow", e => { // back from a plain page (basic.js), where the choice may have been changed
  if (!e.persisted) return;
  let kept = null;
  try { kept = localStorage.getItem(CHOICE); } catch {}
  choose(kept ? kept === "night" : null);
});

// Returns true while it is getting dark or light
function turn(dt, snap) {
  const to = +wantNight();
  if (snap || calm.matches) hour = to;
  else hour += Math.max(-dt / DUSK, Math.min(dt / DUSK, to - hour));
  shared.night.value = hour * hour * (3 - 2 * hour);
  return hour !== to;
}

// ---- drawing
let before = 0, cats = null, robot = null;
function draw(t, snap, maxDt = 0.1, track = false) {
  const moment = calm.matches ? MOMENT : t;
  shared.time.value = moment;
  const dt = Math.min(maxDt, Math.max(0, t - before));
  before = t;
  const turning = turn(dt, snap);
  animate(moment);
  cats?.step(moment, dt, cam.position, STILL || calm.matches, shared.carried.value);
  robot?.step(moment, dt, cam.position, view.goal, STILL || calm.matches);
  awake = view.step(dt, snap) || turning;
  sound.listen(view.ear, cam, shared.night.value);
  if (track) paintTracked();
  else paint();
}

// Optional ?fps HUD: shows actual painted WebGL FPS, worst frame gap, supersampling scale and canvas size
const fpsHud = !STILL && query.has("fps") ? (() => {
  const el = Object.assign(document.createElement("div"), {
    style: "position:fixed;left:10px;bottom:10px;z-index:4;will-change:transform;contain:layout style;padding:4px 8px;background:rgba(33,16,43,.85);color:#ffb938;font:13px/1.3 ui-monospace,SFMono-Regular,Menlo,monospace;border:1.5px solid #ffb938;pointer-events:none;white-space:nowrap",
  });
  document.body.append(el);
  let winT = 0, lastDrawT = 0, count = 0, worst = 0, prevActive = false;
  return (ms, drewNow, active) => {
    if (!winT) winT = ms;
    if (drewNow) {
      count++;
      if (lastDrawT && (!active || prevActive) && ms - lastDrawT < 450) worst = Math.max(worst, ms - lastDrawT);
      lastDrawT = ms;
    }
    prevActive = active;
    if (ms - winT >= 500) {
      const fps = Math.round((count * 1000) / (ms - winT));
      const k = scale().toFixed(2).replace(/\.?0+$/, "");
      const gap = worst ? ` · max ${Math.round(worst)} ms` : "";
      el.textContent = `${fps} fps${gap} · ss ${k} (${canvas.width}×${canvas.height}) · ${active ? "active" : "idle"}`;
      count = 0;
      worst = 0;
      winT = ms;
    }
  };
})() : null;

function run() {
  let last = -Infinity, previous = 0, drew = false, wasBusy = false, wasAwake = false, consecutive = 0, slow = 0;
  renderer.setAnimationLoop(ms => {
    if (contextLost) return;
    // A slow graphics card gets fewer pixels. Count slow frames only across consecutive awake frames (including GPU-paced
    // skips while awake) so 30 fps idle skips don't mask slow transitions, and one long gap doesn't look like a slow card
    if ((drew || wasBusy) && awake) {
      if (++consecutive > 10) {
        if (wasBusy || ms - previous > SLOW) slow++;
        if (consecutive === 34) {
          if (slow > 12 && coarser()) awake = true;
          consecutive = 10;
          slow = 0;
        }
      }
    } else if (!drew) {
      consecutive = 0;
      slow = 0;
    }
    const wasDrew = drew, prevAwake = wasAwake;
    const gap = ms - previous;
    const hadPrev = previous > 0;
    previous = ms;
    const wait = calm.matches ? Infinity : idleMs(ms / 1000);
    const wantDraw = awake || (ms - last >= wait - 4);
    const busy = wantDraw && gpuBusy() && awake;
    drew = wantDraw && !busy;
    wasBusy = busy;
    wasAwake = awake;
    fpsHud?.(ms, drew, awake);
    if (!drew) return;
    last = ms;
    const t = ms / 1000;
    // Waking after idle skipped frames (0 fps colophon, 30 fps idle stations): step by one rAF interval instead of
    // lurching, but keep true elapsed dt after a GPU-paced skip during active travel so camera speed stays constant
    const wakeCap = !wasDrew && !prevAwake && awake ? (hadPrev ? Math.min(0.1, Math.max(1 / 120, gap / 1000)) : 1 / 60) : 0.1;
    draw(t, false, wakeCap, true);
  });
}

// ---- loading
const load = document.getElementById("load");
const setProgress = p => load?.style.setProperty("--p", String(Math.max(0, Math.min(1, p))));
const progress = e => {
  const got = Math.min(1, e.loaded / (e.total || 2.9e6));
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
  // Start compiling shaders and preloading panel fonts/trims while cabin.glb downloads
  const warm = warmup(step);
  const panelWarm = STILL ? null : ui.warm();
  if (step) await step();
  initTextures();
  const { scene: room } = await loading;
  draco.dispose();
  setProgress(0.76);
  if (step) await step();
  room.traverse(o => {
    if (!o.isMesh) return;
    o.material = mat(o.material.name);
    if (o.material.name === "glyph") o.geometry = layScript(o.geometry);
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
  // Every cabin.glb mesh except o_moon is static; freezing their matrices skips ~240 matrix checks per frame
  room.matrixAutoUpdate = false;
  room.traverse(o => { if (o.isMesh && o.material.name !== "o_moon") o.matrixAutoUpdate = false; });
  cats = makeCats(room, () => sound.purr());
  if (cats) folk.push(cats);

  room.traverse(o => { if (o.isMesh && o.material.name === "o_ground") settle(o); });
  const castNothing = [sky, walker]; // nor does the forest outside
  room.traverse(o => { if (o.isMesh && o.material.name.startsWith("o_")) castNothing.push(o); });
  robot = makeRobot(room);
  if (robot) folk.push(robot);
  castSun(castNothing);
  setProgress(0.84);
  if (step) await step();
  await bakeCracks(room, step);
  restoreState = { room, castNothing };
  setProgress(0.92);

  // Upload procedural textures in small slices so the page stays responsive, then bind all precompiled shaders
  const upload = [];
  room.traverse(o => { const t = o.isMesh && o.material.uniforms?.tex?.value; if (t) upload.push(t); });
  for (let i = 0; i < upload.length; i++) {
    renderer.initTexture(upload[i]);
    if (step && i % 4 === 3) await step();
  }
  await warm.finish();
  setProgress(0.96);

  if (!STILL) {
    // Prime every mesh's VAO, vertex buffers, textures and MRT/prepass PSOs (including frustum-culled meshes) behind #load
    const culled = [];
    scene.traverse(o => {
      if (o.isMesh && o.frustumCulled) {
        culled.push(o);
        o.frustumCulled = false;
      }
    });
    draw(performance.now() / 1000, true);
    for (const o of culled) o.frustumCulled = true;
    syncGpu();

    // Time 2 hot frames while still covered so slower GPUs step down supersampling before the reveal instead of after
    if (!query.has("ss")) {
      while (canCoarsen()) {
        let fastest = Infinity;
        for (let i = 0; i < 2; i++) {
          await step();
          fastest = Math.min(fastest, await measureFrame());
        }
        if (fastest <= PROBE_SLOW || !coarser()) break;
      }
    }

    // Draw the reveal frame at the final resolution and wait for the GPU before fading out the loading cover
    await panelWarm;
    await step();
    baseFrames = renderer.info.render.frame;
    draw(performance.now() / 1000, true);
    syncGpu();
    setProgress(1);
    await new Promise(r => requestAnimationFrame(r));
    load.classList.add("gone");
    if (calm.matches) load.remove();
    else load.addEventListener("transitionend", e => { if (e.target === load && e.propertyName === "opacity") load.remove(); });
    document.documentElement.classList.replace("loading", "shown");
    ui.start(); // deep links (#about) open and fly in from home once the room is revealed
    run();
    return;
  }
  setProgress(1);
  load.remove();
  await ui.ready;
  const lit = query.get("lit");
  if (places[lit]) {
    view.light(lit);
    ui.mark(lit);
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
  get robot() { return robot?.head; },
  audio: sound.debug,
};

// in a still, for tools (art.mjs): draw the home view again from eye looking at at (Blender's coordinates; the usual ones
// when left out), at the window's present size, without loading the room again. One draw is enough: paint() covers every
// pixel and reads nothing of the frame before. The caller waits for the page to hear of a new size first, or that wipes it
if (STILL) {
  const usual = { eye: places.home.eye.clone(), at: places.home.at.clone() };
  window.CABIN.shoot = (eye, at, time = MOMENT) => {
    places.home.eye.copy(eye ? P(...eye) : usual.eye);
    places.home.at.copy(at ? P(...at) : usual.at);
    draw(time, true);
  };
}

start().catch(e => {
  console.error(e);
  sorry();
});
