// Where the camera is, and what it is pointed at. It stands at home or at a station, and springs between them.
import * as THREE from "three";
import { P, query, calm } from "./common.js";
import { cam, shared } from "./stage.js";
import { STATIONS } from "./stations.js";

const from = (key, fallback) => P(...(query.get(key)?.split(",").map(Number) || fallback));
export const places = { home: { eye: from("eye", [-0.1, -5.0, 1.75]), at: from("at", [0.12, 0, 1.62]) } };
const menu = [...document.querySelectorAll("#hud nav a")].map(a => a.hash.slice(1));
for (const [name, { eye, at, box }] of Object.entries(STATIONS)) {
  if (!menu.includes(name)) continue; // Writing, while there are no posts (tools/content.mjs): the desk is then just a desk
  places[name] = { eye: P(...eye), at: P(...at), box: new THREE.Box3().setFromPoints(box.map(p => P(...p))) };
}

const STIFF = 4.6;      // the spring's pace
const FOLLOW = 2.45;    // how quickly the view leans after the pointer, per second
const FADE = 7;         // how quickly a highlight comes and goes, per second

export function makeView(ui) {
  let goal = "home", lit = null, glow = 0, flying = false;
  const pointer = { x: 0, y: 0 }, lean = { x: 0, y: 0 };
  const now = [0, 0, 0, 0, 0, 0, 50, 0, 0]; // eye, target, field of view, offset of the picture's centre in pixels
  const dest = [0, 0, 0, 0, 0, 0, 50, 0, 0];
  const speed = now.map(() => 0);
  const target = new THREE.Vector3(), tag = new THREE.Vector3();

  // the part of the window left for the room once the HUD and a station's panel have taken theirs
  function fillFrame(out) {
    const w = innerWidth, h = innerHeight, top = ui.hudHeight();
    if (goal === "home") {
      out[6] = w / h > 1.5 ? 50 : w / h > 1 ? 56 : 68;
      out[7] = 0;
      out[8] = -top * 0.35;
      return;
    }
    const panel = ui.panelSize(), fw = w - panel.w, fh = h - top - panel.h;
    const half = Math.max(0.4, (0.6 * fh) / fw);
    out[6] = (2 * Math.atan((half * h) / fh) * 180) / Math.PI;
    out[7] = panel.w / 2;
    out[8] = (panel.h - top) / 2;
  }

  // a critically damped spring. Returns true while it is still travelling
  function travel(dt, snap) {
    const { eye, at } = places[goal];
    dest[0] = eye.x; dest[1] = eye.y; dest[2] = eye.z;
    dest[3] = at.x; dest[4] = at.y; dest[5] = at.z;
    fillFrame(dest);
    let moving = false, far = false;
    for (let i = 0; i < 9; i++) {
      const to = dest[i], d = now[i] - to, near = i < 6 ? 0.0005 : 0.05; // metres; then degrees and pixels
      if (snap || calm.matches || (Math.abs(d) < near && Math.abs(speed[i]) < near)) {
        now[i] = to;
        speed[i] = 0;
        continue;
      }
      const decay = Math.exp(-STIFF * dt), q = (speed[i] + STIFF * d) * dt;
      now[i] = to + (d + q) * decay;
      speed[i] = (speed[i] - STIFF * q) * decay;
      moving = true;
      if (Math.abs(d) > (i < 6 ? 0.02 : 0.5)) far = true;
    }
    flying = far;
    return moving;
  }

  // the view leans a little toward the pointer
  function follow(dt) {
    if (calm.matches) return false;
    const k = 1 - Math.exp(-FOLLOW * dt);
    lean.x += (pointer.x - lean.x) * k;
    lean.y += (pointer.y - lean.y) * k;
    return Math.hypot(pointer.x - lean.x, pointer.y - lean.y) > 0.002;
  }

  function aim() {
    const w = innerWidth, h = innerHeight, reach = goal === "home" ? 1 : 0.5;
    cam.position.fromArray(now, 0);
    target.fromArray(now, 3);
    const d = cam.position.distanceTo(target);
    cam.position.x += lean.x * d * 0.14 * reach;
    cam.position.y -= lean.y * d * 0.06 * reach;
    cam.lookAt(target);
    cam.fov = now[6];
    cam.setViewOffset(w, h, now[7], now[8], w, h);
    cam.updateMatrixWorld();
  }

  // light up the station being pointed at, and name it. Returns true while the light is changing
  function highlight(dt, snap) {
    const on = lit && lit !== goal, before = glow;
    if (on) {
      const { box } = places[lit];
      shared.hotA.value.copy(box.min);
      shared.hotB.value.copy(box.max);
      glow = snap ? 1 : Math.min(1, glow + dt * FADE);
      box.getCenter(tag);
      tag.y = Math.min(box.max.y, tag.y + 0.45);
      tag.project(cam);
      ui.label(lit, (tag.x * 0.5 + 0.5) * innerWidth, (0.5 - tag.y * 0.5) * innerHeight, tag.z < 1);
    } else {
      glow = Math.max(0, glow - dt * FADE);
      ui.label(null);
    }
    shared.hotK.value = glow;
    return glow !== before;
  }

  const ray = new THREE.Raycaster(), hit = new THREE.Vector3(), spot = new THREE.Vector2();
  const aimRay = e => {
    ray.setFromCamera(spot.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2), cam);
    return ray.ray;
  };

  travel(0, true);
  return {
    now,
    get goal() { return goal; },
    get lit() { return lit; },
    get travelling() { return flying; },
    go(name) { if (name !== goal) { goal = name; flying = !calm.matches; } },
    light(name) { lit = name; },
    lookToward(x, y) { pointer.x = x; pointer.y = y; },

    // one step of dt seconds. Returns true if the picture is still changing
    step(dt, snap) {
      const travelling = travel(dt, snap), following = follow(dt);
      aim();
      const fading = highlight(dt, snap);
      return travelling || following || fading;
    },

    // the nearest station under the pointer, leaving out the one we're at, and how far off it is: { name, away, ray }
    pick(e) {
      const r = aimRay(e);
      let best = null, least = Infinity;
      for (const name in places) {
        const { box } = places[name];
        if (!box || name === goal || box.containsPoint(cam.position) || !r.intersectBox(box, hit)) continue;
        const d = hit.distanceTo(cam.position);
        if (d < least) { least = d; best = name; }
      }
      return { name: best, away: least, ray: r };
    },
    onGoal: e => goal !== "home" && !!aimRay(e).intersectBox(places[goal].box, hit),
  };
}
