// The two cats on the cat tree breathe, blink, flick their ears, look about and swish the ends of their tails, and crane their
// necks after the beast that goes by outside (walker.js). A click on one gets an answer: a look, an ear, a slow blink.
// scene/build.py marks which part of which cat every vertex is (_RIG) and where each part turns, in that cat's own frame (the
// glb's scene extras, `rig`). Here each part's pose is worked out, frame by frame; pose() in shaders.js moves the vertices.
// In ?still pictures, and for visitors who asked for less motion, the cats keep the pose they were modelled in.
import * as THREE from "three";
import { P, query } from "./common.js";
import { AT } from "./sound.js";

export const TAIL_JOINTS = 6; // along the hanging end of each tail
const D = Math.PI / 180;
const NECK = 70 * D; // the neck twists no further than this: past it the head turns on its own
const v3 = () => new THREE.Vector3(), v4 = () => new THREE.Vector4(), q4 = () => new THREE.Vector4(0, 0, 0, 1), m4 = () => new THREE.Matrix4();
const many = (n, f) => Array.from({ length: n }, f);

// Uniforms shared by the materials that hold part of a cat (main.js), at rest until makeCats has the model
export const RIG = {
  rig: { value: 0 }, // 1 while they move: at rest the shader leaves them exactly as modelled
  catW: { value: many(2, m4) }, // each cat's own frame -> the world
  catL: { value: many(2, m4) }, // and back
  headP: { value: many(2, v3) }, headQ: { value: many(2, q4) }, neckQ: { value: many(2, q4) },
  crane: { value: many(2, v4) }, // how far each neck is stretched, and (w) how far the shoulders have turned
  earP: { value: many(4, v3) }, earQ: { value: many(4, q4) },
  eyeC: { value: many(4, v3) }, eyeU: { value: many(4, v3) }, blink: { value: v4() }, // how far each eye has shut
  breath: { value: many(2, v4) }, breathC: { value: many(2, v3) }, // how full, then which way the chest swells
  tailM: { value: many(2 * TAIL_JOINTS, m4) }, tailS: { value: many(2, () => new THREE.Vector2(2, 1)) }, // where the joints start, and how far apart
};

// ?cats=breath,blink,ears,look,tail: which of these they do (all unless asked; none: keep still)
const DOES = new Set((query.get("cats") ?? "breath,blink,ears,look,tail").split(","));
// ?catpose=yaw,pitch,roll,ear,flick,blink,breath,sway,curl,crane holds both cats in one pose, ?still too, to look at it closely
// (degrees; blink, breath and crane 0..1)
const HOLD = query.get("catpose")?.split(",").map(Number);

// How each of them carries on. Times in seconds, angles in degrees. `beast` is for when it goes by outside. By how far across its
// lantern has got (x, in metres): when they hear it, look, and give it up. How they turn: how much of the way round, between
// which angles (their sign says by which side) and how fast. How they crane: how far the neck stretches (metres, in the cat's
// own frame) and the shoulders turn, and how fast. `call` is for a visitor who clicks on them: where they are to be clicked on (a
// box round them, in their own frame), how long they look, how far they turn and tilt their heads for it, and how they stretch
const MOODS = {
  // awake, sitting up: glances at whatever moves or makes a sound, ears busy, blinks (slowly, at visitors), swishes its tail's end
  tabby: {
    breath: [2.5, 0.022], look: [2.2, 8], quick: 12, yaw: [-55, 65], pitch: [-22, 14], idle: [18, 7],
    seen: { orrery: 3, stove: 2, robot: 1, window: 2, terminal: 1, calico: 1.5, visitor: 3, about: 2.5 },
    ears: { flick: [5, 16], swivel: [2, 7] }, blink: [2.5, 8], slow: 0.2,
    beast: { hears: -4.4, looks: -2.3, gone: 6.4, share: 0.83, yaw: [70, 124], quick: 5.5, reach: [0.028, 0, 0.034], shoulders: 40, slow: 3 },
    call: { box: [[-0.12, -0.1, 0], [0.12, 0.13, 0.4]], looks: 4.4, yaw: [-55, 65], tilt: 14, quick: 10, reach: [0.004, -0.016, 0.022], slow: 7 },
    tail: { swish: [5, 14], keen: [2, 4], swing: 15, curl: [4, 11], tip: 32, rest: 6 },
  },
  // dozing in a loaf: slow breaths, eyes drifting shut and half open again, an ear or the tip of its tail twitching now and then
  calico: {
    breath: [3.3, 0.03], look: [16, 40], quick: 4, yaw: [-20, 20], pitch: [-6, 10], idle: [10, 5],
    seen: { visitor: 1, window: 1, about: 2 },
    ears: { flick: [4, 13], swivel: null }, doze: true,
    beast: { hears: -2.2, looks: -0.3, gone: 5.2, share: 0.96, yaw: [-212, -150], quick: 2.6, reach: [-0.026, 0.012, 0.06], shoulders: 0, slow: 2.2 },
    call: { box: [[-0.17, -0.1, 0], [0.18, 0.11, 0.2]], looks: 4.8, yaw: [-45, 45], tilt: 8, quick: 5, reach: [-0.012, -0.004, 0.046], slow: 3.6 },
    tail: { swish: [12, 28], keen: [4, 7], swing: 9, curl: [6, 15], tip: 26, rest: 0 },
  },
};

// A seeded stream of random numbers, so a recording replays the same
export function stream(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const dof = () => ({ x: 0, v: 0, g: 0 });
// a critically damped spring: o.x follows g at pace w (1/s), as the camera does in view.js
export function chase(o, g, w, dt) {
  const d = o.x - g, q = (o.v + w * d) * dt, e = Math.exp(-w * dt);
  o.x = g + (d + q) * e;
  o.v = (o.v - w * q) * e;
}
// a springier one, which overshoots a little and settles (damping z < 1): ears, the end of a tail
export function bounce(o, g, w, z, dt) {
  for (let n = Math.ceil(dt / 0.004), h = dt / n; n-- > 0;) {
    o.v += (-w * w * (o.x - g) - 2 * z * w * o.v) * h;
    o.x += o.v * h;
  }
}
export const smooth = x => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const between = (r, [a, b]) => a + (b - a) * r();
function pick(r, weights) {
  let x = r() * Object.values(weights).reduce((a, b) => a + b, 0);
  for (const [k, w] of Object.entries(weights)) if ((x -= w) < 0) return k;
  return null;
}

const _q = new THREE.Quaternion(), _r = new THREE.Quaternion(), _p = v3(), _j = m4(), _a = m4(), _b = m4(), UP = new THREE.Vector3(0, 0, 1);
const toThree = new THREE.Matrix4().set(1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 1); // Blender's axes -> three.js's
const put = (u, q) => u.set(q.x, q.y, q.z, q.w);

// purr(): a cat is glad of the visitor
export function makeCats(room, purr) {
  const data = room.userData.rig && JSON.parse(room.userData.rig);
  if (!data) return null;
  const V = a => new THREE.Vector3(...a);

  const cats = ["tabby", "calico"].map((name, c) => {
    const d = data[name], mood = MOODS[name], rand = stream(c * 7919 + 17);
    RIG.catW.value[c].multiplyMatrices(toThree, new THREE.Matrix4().set(...d.frame));
    RIG.catL.value[c].copy(RIG.catW.value[c]).invert();
    RIG.headP.value[c].copy(V(d.head.at));
    d.head.ears.forEach((e, i) => RIG.earP.value[2 * c + i].copy(V(e.at)));
    d.head.eyes.forEach((e, i) => { RIG.eyeC.value[2 * c + i].copy(V(e.at)); RIG.eyeU.value[2 * c + i].copy(V(e.up)); });
    RIG.breathC.value[c].copy(V(d.breath.at));
    RIG.tailS.value[c].set(...d.tail.s);
    return {
      name, c, mood, rand, near: false, sees: false, calm: 0, k: d.breath.k, fwd: V(d.head.fwd), side: V(d.head.side),
      box: new THREE.Box3(...mood.call.box.map(V)), called: -99, calls: 0, until: 0, heard: -99, plan: [],
      head: { yaw: dof(), pitch: dof(), roll: dof(), crane: dof(), rise: dof(), target: null, next: 0, offset: [0, 0], drift: rand() * 99 },
      ears: d.head.ears.map(e => ({ axes: e.axes.map(V), swivel: dof(), flick: dof(), next: 0, flickAt: 0 })),
      eyes: { shut: 0, from: 0, to: 0, start: 0, length: 1, hold: 0, back: 1, quick: false, next: 0 },
      breath: { phase: rand(), period: mood.breath[0], depth: mood.breath[1], full: 0 },
      tail: { at: d.tail.at.map(V), sway: V(d.tail.sway), curlAxis: V(d.tail.curl), seg: many(TAIL_JOINTS, dof), curl: dof(), plan: [], next: 0, flickAt: 0, drift: rand() * 99 },
    };
  });
  // where a cat would turn its head to look at p (three.js world): [yaw, pitch] from the pose it was modelled in
  function aim(cat, p) {
    const q = _p.copy(p).applyMatrix4(RIG.catL.value[cat.c]).sub(RIG.headP.value[cat.c]);
    return [wrap(Math.atan2(q.y, q.x) - Math.atan2(cat.fwd.y, cat.fwd.x)), Math.atan2(q.z, Math.hypot(q.x, q.y)) - Math.asin(cat.fwd.z)];
  }
  const things = {
    orrery: P(...AT.orrery), stove: P(...AT.stove), robot: P(...AT.robot), window: P(...AT.window), terminal: P(...AT.terminal),
    calico: new THREE.Vector3().copy(RIG.headP.value[1]).applyMatrix4(RIG.catW.value[1]),
  };

  // ---- how each part moves
  // The beast outside. b: where the lantern it carries is, with w = 1 while it is out there
  function notice(cat, t, b) {
    const h = cat.head, m = cat.mood, y = cat.eyes, x = b.w && DOES.has("look") ? b.x : -Infinity;
    const near = x > m.beast.hears && x < m.beast.gone, sees = near && x > m.beast.looks;
    if (sees && !cat.sees) cat.tail.next = Math.min(cat.tail.next, t + 1);
    if (near && !cat.near) { cat.plan = []; cat.until = h.rise.g = 0; } // whoever called it is forgotten
    if (near) { // awake, and no other glances until it has gone
      if (sees) h.target = "beast";
      h.next = Math.max(h.next, t + 1);
      if (m.doze) {
        if (y.to > 0.5) Object.assign(y, { from: y.shut, to: 0, start: t, length: 0.5 });
        y.next = Math.max(y.next, t + 2.5);
      }
    } else if (cat.near) { // it has gone: back to sleep, or a look at the visitor
      h.target = m.doze ? null : "visitor";
      h.next = cat.calm = t + 3.2;
    }
    h.crane.g = sees ? 0.85 + 0.4 * smooth((x - 3) / (m.beast.gone - 3)) : 0; // further, to see the last of it
    Object.assign(cat, { near, sees });
  }

  function look(cat, t, dt, eye, b) {
    const h = cat.head, m = cat.mood;
    if (DOES.has("look") && t >= h.next) {
      h.target = pick(cat.rand, m.seen);
      h.next = t + between(cat.rand, m.look);
      h.roll.g = (cat.rand() - 0.5) * (h.target === "visitor" ? 16 : 8) * D; // a tilt of the head, now and then
      h.offset = [(cat.rand() - 0.5) * m.idle[0] * D, (cat.rand() - 0.4) * m.idle[1] * D]; // for "about": nothing in particular
    }
    const beast = h.target === "beast", asked = t < cat.until, range = beast ? m.beast.yaw : asked ? m.call.yaw : m.yaw;
    const quick = beast || t < cat.calm ? m.beast.quick : asked ? m.call.quick : m.quick;
    let [yaw, pitch] = !h.target ? [0, 0] : h.target === "about" || h.target === "away" ? h.offset : aim(cat, beast ? b : h.target === "visitor" ? eye : things[h.target]);
    // round by the side its body leaves free, and not quite all the way: a cat that shows us its face in profile seems to watch
    // what we see in the window, one with its back to us could be looking at anything
    if (beast) yaw = (yaw * range[0] < 0 ? yaw + Math.sign(range[0]) * 2 * Math.PI : yaw) * m.beast.share;
    yaw = Math.min(range[1] * D, Math.max(range[0] * D, yaw));
    pitch = Math.min(m.pitch[1] * D, Math.max(m.pitch[0] * D, pitch));
    const s = t + h.drift; // never quite still: a slow drift of a degree or so
    chase(h.yaw, yaw + (0.9 * Math.sin(s * 0.31) + 0.5 * Math.sin(s * 0.83)) * D, quick, dt);
    chase(h.pitch, pitch + 0.6 * Math.sin(s * 0.47 + 1.3) * D, quick * 0.85, dt);
    chase(h.roll, h.roll.g, quick * 0.5, dt);
    chase(h.crane, h.crane.g, m.beast.slow, dt);
    chase(h.rise, h.rise.g, m.call.slow, dt);
  }

  function ears(cat, t, dt) {
    const e = cat.mood.ears;
    for (const ear of cat.ears) {
      if (cat.near && DOES.has("ears")) { // back, toward its steps outside, and forward again once in sight. One is enough for a doze
        ear.swivel.g = cat.sees || (cat.mood.doze && ear !== cat.ears[0]) ? 0 : 46 * D;
        ear.next = t + 1;
      }
      if (DOES.has("ears")) {
        if (e.swivel && t >= ear.next) { // turn toward some sound: mostly ahead, sometimes out to the side, now and then right back
          const r = cat.rand();
          ear.swivel.g = r < 0.5 ? 0 : r < 0.8 ? (14 + 16 * cat.rand()) * D : (36 + 14 * cat.rand()) * D;
          ear.next = t + between(cat.rand, e.swivel);
        }
        if (t >= ear.flickAt) { // a twitch, sometimes two
          if (ear.flickAt) ear.flick.v += (16 + 10 * cat.rand()) * (cat.rand() < 0.5 ? 1 : -1);
          ear.flickAt = t + (cat.rand() < 0.25 ? 0.16 : between(cat.rand, e.flick));
        }
      }
      chase(ear.swivel, ear.swivel.g, 14, dt);
      bounce(ear.flick, 0, 34, 0.32, dt);
    }
  }

  function blink(cat, t) {
    const y = cat.eyes, m = cat.mood;
    if (DOES.has("blink") && t >= y.next) {
      if (m.doze) { // shut slowly, stay shut a while; open to half-awake, stay so a while
        const shut = y.to < 0.5;
        Object.assign(y, { from: y.shut, to: shut ? 0.9 : 0, start: t, length: shut ? 1.6 : 0.7 });
        y.next = t + y.length + (shut ? 3 + 9 * cat.rand() : 4 + 10 * cat.rand());
      } else { // a blink, quick or (more often when looking at the visitor) slow
        const slow = cat.rand() < (cat.head.target === "visitor" ? 0.55 : m.slow);
        Object.assign(y, { from: 0, to: 0.92, start: t, length: slow ? 0.3 : 0.07, hold: slow ? 0.45 : 0.04, back: slow ? 0.5 : 0.15, quick: true });
        y.next = t + between(cat.rand, m.blink);
      }
    }
    const a = t - y.start;
    y.shut = !y.quick ? y.from + (y.to - y.from) * smooth(a / y.length)
      : a < y.length ? y.to * smooth(a / y.length) : a < y.length + y.hold ? y.to : y.to * (1 - smooth((a - y.length - y.hold) / y.back));
  }

  function breathe(cat, dt) {
    const b = cat.breath;
    if (!DOES.has("breath")) return (b.full = 0);
    b.phase += dt / b.period;
    if (b.phase >= 1) { // each breath a little different
      b.phase %= 1;
      b.period = cat.mood.breath[0] * (0.9 + 0.2 * cat.rand());
      b.depth = cat.mood.breath[1] * (0.85 + 0.3 * cat.rand());
    }
    b.full = b.depth * (b.phase < 0.4 ? smooth(b.phase / 0.4) : 1 - smooth((b.phase - 0.4) / 0.45)); // in, out, a pause
  }

  function swish(cat, t, dt) {
    const T = cat.tail, m = cat.mood.tail;
    if (DOES.has("tail")) {
      if (t >= T.next) { // a lazy swish or two: out to one side, back past the middle, settle
        const A = m.swing * (0.6 + 0.4 * cat.rand()) * (cat.rand() < 0.5 ? 1 : -1) * D, beat = 0.75 + 0.35 * cat.rand();
        T.plan = (cat.rand() < 0.4 ? [A, -0.75 * A, 0.5 * A, 0] : [A, -0.4 * A, 0]).map((g, i) => [t + i * beat, g]);
        T.next = t + between(cat.rand, cat.sees ? m.keen : m.swish);
      }
      while (T.plan.length && t >= T.plan[0][0]) T.seg[0].g = T.plan.shift()[1];
      if (t >= T.flickAt) { // the tip curls up and lets go
        if (T.flickAt) T.curl.v += m.tip * D * (9 + 5 * cat.rand());
        T.flickAt = t + between(cat.rand, m.curl);
      }
      // and drifts, slowly; as the end swings it lifts outward too, as a swung tail's end follows through
      T.curl.g = m.rest * D * (0.5 + 0.5 * Math.sin((t + T.drift) * 0.21)) + 0.7 * Math.abs(T.seg[TAIL_JOINTS - 1].x);
    }
    chase(T.seg[0], T.seg[0].g, 3.2, dt);
    for (let j = 1; j < TAIL_JOINTS; j++) bounce(T.seg[j], T.seg[j - 1].x, 7.5, 0.5, dt); // each length follows the one before
    bounce(T.curl, T.curl.g, 9, 0.55, dt);
  }

  // ---- the uniforms, from where every part has got to
  function pose(cat) {
    const { c, head: h, tail: T } = cat;
    const { beast: { reach, shoulders }, call } = cat.mood, turned = shoulders * D * h.crane.x, yaw = h.yaw.x - turned;
    RIG.crane.value[c].set(...reach.map((r, i) => r * h.crane.x + call.reach[i] * h.rise.x), turned);
    // the head turns about the neck (up), nods about its own side and tilts about where it faces
    const turn = (q, a) => put(q, _q.setFromAxisAngle(UP, a).multiply(_r.setFromAxisAngle(cat.side, -h.pitch.x)).multiply(_r.setFromAxisAngle(cat.fwd, h.roll.x)));
    turn(RIG.headQ.value[c], yaw);
    turn(RIG.neckQ.value[c], Math.max(-NECK, Math.min(NECK, yaw)));
    cat.ears.forEach((ear, i) => { // about its own length, outward; a flick tips it back too
      const out = i ? 1 : -1;
      _q.setFromAxisAngle(ear.axes[2], out * (ear.swivel.x + 0.5 * ear.flick.x)).multiply(_r.setFromAxisAngle(ear.axes[0], -0.8 * Math.abs(ear.flick.x)));
      put(RIG.earQ.value[2 * c + i], _q);
    });
    RIG.blink.value.setComponent(2 * c, cat.eyes.shut).setComponent(2 * c + 1, cat.eyes.shut);
    RIG.breath.value[c].set(cat.breath.full, ...cat.k);
    const M = RIG.tailM.value, base = c * TAIL_JOINTS;
    for (let j = 0; j < TAIL_JOINTS; j++) { // each joint turns by how far its length has swung past the one before, and curls toward the tip
      const p = T.at[j], turn = T.seg[j].x - (j ? T.seg[j - 1].x : 0), curl = Math.max(-0.03, T.curl.x) * ((j + 1) / TAIL_JOINTS) * 0.55;
      _q.setFromAxisAngle(T.sway, turn).multiply(_r.setFromAxisAngle(T.curlAxis, curl));
      _j.makeTranslation(p.x, p.y, p.z).multiply(_a.makeRotationFromQuaternion(_q)).multiply(_b.makeTranslation(-p.x, -p.y, -p.z));
      if (j) M[base + j].multiplyMatrices(M[base + j - 1], _j); // and is carried by every joint before it
      else M[base].copy(_j);
    }
  }

  function hold([yaw = 0, pitch = 0, roll = 0, ear = 0, flick = 0, shut = 0, full = 0, sway = 0, curl = 0, crane = 0]) {
    RIG.rig.value = 1;
    for (const cat of cats) {
      Object.assign(cat.head, { yaw: { x: yaw * D }, pitch: { x: pitch * D }, roll: { x: roll * D }, crane: { x: crane }, rise: { x: 0 } });
      for (const e of cat.ears) Object.assign(e, { swivel: { x: ear * D }, flick: { x: flick * D } });
      cat.eyes.shut = shut;
      cat.breath.full = full * cat.mood.breath[1];
      cat.tail.seg.forEach(s => (s.x = sway * D)); // the whole hanging end swung, straight
      cat.tail.curl.x = curl * D;
      pose(cat);
    }
  }
  function rest() {
    RIG.rig.value = 0;
    for (const k of ["headQ", "neckQ", "earQ"]) for (const q of RIG[k].value) q.set(0, 0, 0, 1);
    for (const v of RIG.crane.value) v.set(0, 0, 0, 0);
    for (const b of RIG.breath.value) b.set(0, 0, 0, 0);
    for (const m of RIG.tailM.value) m.identity();
    RIG.blink.value.set(0, 0, 0, 0);
  }

  // ---- a click on one of them: returns whether it is glad of it. What it does then is a plan: [when, what], in order
  const flick = (ear, much) => { ear.flick.v += much; };
  const slowBlink = (cat, t, hold) => {
    Object.assign(cat.eyes, { from: 0, to: 0.95, start: t, length: 0.35, hold, back: 0.6, quick: true });
    cat.eyes.next = t + 3 + 2 * cat.rand();
  };
  function answer(cat, t) {
    const { head: h, mood: { doze, call: m }, eyes: y, ears: [left, right], tail: T, rand } = cat, side = rand() < 0.5 ? -1 : 1;
    const then = (after, f) => cat.plan.push([t + after, f]);
    cat.heard = t;
    flick(side < 0 ? left : right, 26 * side); // at once, whatever else: it has heard
    if (cat.near) return false; // the beast is far more interesting
    cat.calls = t - cat.called < 7 ? cat.calls + 1 : 1; // clicks in a row
    cat.called = t;
    if (cat.calls > 2) { // that will do: it looks away, ears back, and the end of its tail thumps
      T.plan = [16, -14, 13, -10, 0].map((g, i) => [t + 0.15 + i * 0.42, g * D]);
      if (cat.calls > 3) return false; // and stays so until it has been left alone
      cat.plan = [];
      cat.until = T.next = t + 6;
      Object.assign(h, { target: "away", next: t + 6, offset: [side * m.yaw[1] * 0.8 * D, (doze ? -4 : 9) * D] });
      h.rise.g = h.roll.g = 0;
      for (const ear of [left, right]) { ear.swivel.g = 40 * D; ear.next = t + 6; }
      if (doze) { Object.assign(y, { from: y.shut, to: 0.95, start: t, length: 0.4, quick: false }); y.next = t + 7; }
      return false;
    }
    cat.plan = [];
    cat.until = t + m.looks;
    Object.assign(h, { target: "visitor", next: cat.until });
    h.rise.g = 1;
    h.roll.g = -side * m.tilt * 0.35 * D;
    for (const ear of [left, right]) { ear.swivel.g = 0; ear.next = cat.until; }
    if (doze) { Object.assign(y, { from: y.shut, to: 0, start: t, length: 0.45, quick: false }); y.next = cat.until; }
    else y.next = t + 4; // no other blink before the slow one
    then(0.7, () => { h.roll.g = side * m.tilt * D; }); // what is it?
    then(1.1, () => { T.plan = [15, -9, 0].map((g, i) => [t + 1.1 + i * 0.8, side * g * D]); T.curl.v += 40 * D * 9; });
    then(1.9, () => slowBlink(cat, t + 1.9, 0.6)); // a cat's smile
    then(m.looks - 0.9, () => { h.rise.g = 0; h.roll.g *= 0.3; });
    if (doze) then(m.looks, () => { // and back to sleep
      Object.assign(y, { from: y.shut, to: 0.9, start: t + m.looks, length: 1.5, quick: false });
      y.next = t + m.looks + 6 + 6 * rand();
      h.target = null;
      h.next = t + m.looks + 9;
    });
    return true;
  }

  let moving = false, begun = false, clock = 0, called = null;
  function begin(t) { // they sit as modelled at first: the first glance, swish and blink come a little after the room appears
    for (const cat of cats) {
      cat.head.next = t + between(cat.rand, [1.5, 5]);
      cat.eyes.next = t + between(cat.rand, [1, 4]);
      cat.tail.next = t + between(cat.rand, [2, 6]);
      for (const ear of cat.ears) ear.next = t + between(cat.rand, [1, 6]);
    }
    begun = true;
  }
  const _ray = new THREE.Ray(), _box = new THREE.Box3(), _hit = v3();
  return {
    // whom of them a ray meets first, and how far off. From far away they are easier to hit than they are large
    at(ray) {
      let found = null;
      if (moving) for (const cat of cats) {
        const far = ray.origin.distanceTo(_p.setFromMatrixPosition(RIG.catW.value[cat.c]));
        _ray.copy(ray).applyMatrix4(RIG.catL.value[cat.c]); // the direction comes out as long as the frame is large, which intersectBox doesn't mind
        if (!_ray.intersectBox(_box.copy(cat.box).expandByScalar(0.01 * far), _hit)) continue;
        const away = _hit.applyMatrix4(RIG.catW.value[cat.c]).distanceTo(ray.origin);
        if (!found || away < found.away) found = { who: cat.name, away };
      }
      return found;
    },
    // the pointer came to rest on one of them: an ear hears it
    hover(who) {
      const cat = cats.find(cat => cat.name === who);
      if (clock - cat.heard < 2.5) return;
      cat.heard = clock;
      flick(cat.ears[Math.floor(cat.rand() * 2)], 20);
    },
    // a click on one of them. It hears that with the next frame: after a long one its answer would be over before it began
    call(who) { called = who; },
    // t, dt in seconds; eye: where the camera is; still: keep them as modelled; beast: see notice()
    step(t, dt, eye, still, beast) {
      clock = t;
      if (HOLD) return hold(HOLD);
      if (still || DOES.has("none")) {
        if (moving) rest();
        moving = false;
        return;
      }
      if (!moving) RIG.rig.value = 1;
      moving = true;
      if (!begun) begin(t);
      for (const cat of cats) {
        notice(cat, t, beast);
        if (called === cat.name) { called = null; if (answer(cat, t)) purr(); }
        while (cat.plan.length && t >= cat.plan[0][0]) cat.plan.shift()[1]();
        look(cat, t, dt, eye, beast);
        ears(cat, t, dt);
        blink(cat, t);
        breathe(cat, dt);
        swish(cat, t, dt);
        pose(cat);
      }
    },
  };
}
