// Where the camera is, and what it is pointed at. It stands at home or at a station, and springs between them.
import * as THREE from "three";
import { P, query, calm } from "./common.js";
import { cam, shared } from "./stage.js";
import { STATIONS } from "./stations.js";

const from = (key, fallback) => P(...(query.get(key)?.split(",").map(Number) || fallback));
export const places = { home: { eye: from("eye", [-0.1, -5.0, 1.75]), at: from("at", [0.12, 0, 1.62]) } };
const menu = [...document.querySelectorAll("#hud nav a")].map(a => a.hash.slice(1));
for (const [name, { eye, at, box, pane }] of Object.entries(STATIONS)) {
  if (!menu.includes(name)) continue; // Writing, while there are no posts (tools/content.mjs): the desk is then just a desk
  places[name] = { eye: P(...eye), at: P(...at), box: new THREE.Box3().setFromPoints(box.map(p => P(...p))), pane };
}

const deg = Math.PI / 180;
const STIFF = 4.6;      // the spring's pace
const FOLLOW = 2.45;    // how quickly the view leans after the pointer, per second
const HOLD = 6;         // and after a finger, which expects the room to come along
const SWIPE = 260;      // pixels that a finger drags from the middle to the end of the lean: the middle of the room then keeps up with it
const WIDE = 42 * deg;  // half of what a desktop's window shows from home, side to side
const FADE = 7;         // how quickly a highlight comes and goes, per second

const clamp = v => Math.max(-1, Math.min(1, v));

export function makeView(ui) {
  let goal = "home", lit = null, glow = 0, flying = false;
  const pointer = { x: 0, y: 0 }, lean = { x: 0, y: 0 }; // from -1 to 1: where the lean is to go, and how far it has got
  let finger = matchMedia("(pointer:coarse)").matches; // whether a finger leads it, and not a mouse
  let kept = { x: 0, y: 0 }; // how a finger left home
  const now = [0, 0, 0, 0, 0, 0, 50, 0, 0, 0, 0]; // eye, target, field of view, offset of the picture's centre in pixels, slide, step back
  const dest = [0, 0, 0, 0, 0, 0, 50, 0, 0, 0, 0];
  const speed = now.map(() => 0);
  const target = new THREE.Vector3(), ear = new THREE.Vector3(), tag = new THREE.Vector3(), upright = new THREE.Vector3(0, 1, 0);

  // the part of the window left for the room once the HUD and a station's panel have taken theirs
  function fillFrame(out) {
    const w = innerWidth, h = innerHeight, top = ui.hudHeight(), usual = w / h > 1.5 ? 50 : w / h > 1 ? 56 : 68;
    if (goal === "home") {
      out[6] = usual;
      out[7] = out[10] = 0;
      out[8] = -top * 0.35;
      // a narrow picture is a part of the desktop's, and slides across it as a finger leans the view: at the end of the lean its
      // edge is where the desktop's is. This is how far it turns for that, in radians
      out[9] = finger ? Math.max(0, WIDE - Math.atan((Math.tan((out[6] / 2) * deg) * w) / h)) : 0;
      return;
    }
    const panel = ui.panelSize(), fw = w - panel.w, fh = h - top - panel.h;
    const tall = side => Math.max(0.4, (side * fh) / fw); // half of what it has to show up and down, to show so much to either side
    const { pane } = places[goal], most = (Math.tan((usual / 2) * deg) * fh) / h; // what home's lens shows up and down
    let half = tall(0.6);
    out[10] = 0;
    if (pane && half > most) {
      // A narrow picture takes a wider lens than home's. On the way to the window the trees and the moon outside would shrink with it
      // while the window grew. So the lens stays as it is and the camera further back, where the window and both cats fill the picture
      half = most;
      out[10] = Math.max(0, tall(0.54) / most - 1) * pane;
    }
    out[6] = (2 * Math.atan((half * h) / fh) * 180) / Math.PI;
    out[7] = panel.w / 2;
    out[8] = (panel.h - top) / 2;
    out[9] = 0;
  }

  // a critically damped spring. Returns true while it is still travelling
  function travel(dt, snap) {
    const { eye, at } = places[goal];
    dest[0] = eye.x; dest[1] = eye.y; dest[2] = eye.z;
    dest[3] = at.x; dest[4] = at.y; dest[5] = at.z;
    fillFrame(dest);
    let moving = false, far = false;
    for (let i = 0; i < now.length; i++) {
      const to = dest[i], d = now[i] - to, near = i < 6 || i > 8 ? 0.0005 : 0.05; // metres, radians and shares; degrees and pixels
      if (snap || calm.matches || (Math.abs(d) < near && Math.abs(speed[i]) < near)) {
        now[i] = to;
        speed[i] = 0;
        continue;
      }
      const decay = Math.exp(-STIFF * dt), q = (speed[i] + STIFF * d) * dt;
      now[i] = to + (d + q) * decay;
      speed[i] = (speed[i] - STIFF * q) * decay;
      moving = true;
      if (i < 9 && Math.abs(d) > (i < 6 ? 0.02 : 0.5)) far = true;
    }
    flying = far;
    return moving;
  }

  // the view leans a little toward the pointer
  function follow(dt) {
    const k = calm.matches ? 1 : 1 - Math.exp(-(finger ? HOLD : FOLLOW) * dt);
    lean.x += (pointer.x - lean.x) * k;
    lean.y += (pointer.y - lean.y) * k;
    return Math.hypot(pointer.x - lean.x, pointer.y - lean.y) > 0.002;
  }

  function aim() {
    const w = innerWidth, h = innerHeight, reach = goal === "home" ? 1 : 0.5;
    cam.position.fromArray(now, 0);
    target.fromArray(now, 3);
    cam.position.lerp(target, -now[10]);
    const d = cam.position.distanceTo(target);
    cam.position.x += lean.x * d * 0.14 * reach;
    cam.position.y -= lean.y * d * 0.06 * reach;
    ear.copy(cam.position).lerp(target, now[10] / (1 + now[10]));
    cam.lookAt(target);
    if (now[9] && lean.x) cam.rotateOnWorldAxis(upright, -lean.x * now[9]);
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
    ear, // where the visitor stands, and hears the room from: the camera's place, but for the step back
    get goal() { return goal; },
    get lit() { return lit; },
    get travelling() { return flying; },
    go(name) {
      if (name === goal) return;
      if (finger) { // a station starts straight, and home is found as it was left. A mouse says for itself where to lean
        if (goal === "home") kept = { ...pointer };
        Object.assign(pointer, name === "home" ? kept : { x: 0, y: 0 });
      }
      goal = name;
      flying = !calm.matches;
    },
    light(name) { lit = name; },
    // a mouse is here, from -1 to 1 across the window. With less motion it moves nothing, and only a finger leans the view
    lookToward(x, y) {
      if (calm.matches) return;
      finger = false;
      pointer.x = x;
      pointer.y = y;
    },
    // a finger has dragged the room this many pixels along: lean as for a mouse on the side that it comes from. When the finger
    // lets go the lean stays, or what it has brought in couldn't be tapped
    drag(x, y) {
      finger = true;
      pointer.x = clamp(pointer.x - x / SWIPE);
      pointer.y = clamp(pointer.y - y / SWIPE);
    },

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
