// The old robot dozes by the bookcase, its lids half down. When a visitor comes to see it (colophon), or clicks on it there, it
// wakes: it lifts its head, looks at them, and after a while nods off again. Now and then it stirs of its own accord.
// The model holds it in one piece with the room, one mesh to a material, so its head is cut out of those meshes here, once, and
// turned as a whole. Between two stirrings it keeps perfectly still, and by day colophon draws no frames then (main.js asks `busy`).
// In ?still pictures, and for visitors who asked for less motion, it sits as it was modelled, with its eyes open.
import * as THREE from "three";
import { P, query } from "./common.js";
import { AT } from "./sound.js";
import { bounce, chase, dof, smooth, stream } from "./cats.js";

const D = Math.PI / 180;
const V = a => new THREE.Vector3(...a);

// Its head in the head's own frame, as scene/robot.py builds it: metres, x to its left, y to the back, z up from the neck
const HEAD = { of: ["enamel", "copper", "brass", "iron", "metal2", "glowcyan", "glowwarm", "glowpink"], wide: 0.225, from: -0.002, to: 0.48 };
const NECK = V([0, 0.012, 0]); // it turns about the top of the spine
const ANTENNA = V([0.05, 0.02, 0.3]); // and the antenna swings about its foot
const EYE = { x: 0.066, y: -0.142, z: 0.165, out: 0.42, r: 0.0405 }; // out: how far each looks to its own side
const LID = { of: "copper", part: 0.93, across: 14, down: 5 };
// Where it is to be clicked on, in its own frame (it faces -y): its legs, and the rest of it
const BOXES = [[[-0.36, -0.86, 0], [0.36, 0.2, 0.46]], [[-0.3, -0.34, 0.4], [0.3, 0.26, 1.12]]].map(b => new THREE.Box3(...b.map(p => new THREE.Vector3(...p))));

// ?robotpose=yaw,pitch,roll,lid,antenna holds it in one pose, ?still too, to look at it closely (degrees; lid 0 open to 1 shut)
const HOLD = query.get("robotpose")?.split(",").map(Number);

// How it sleeps: how far from the pose it was modelled in (degrees), and how far its lids are down
const SLEEP = { yaw: -8, pitch: -7, roll: 5, lid: 0.56 };
const YAW = [-60, 50], PITCH = [-16, 30]; // how far its neck goes
const REST = [22, 45]; // seconds between two stirrings
const GREET = 0.9; // seconds after a visitor sets out for it that it hears them

const toThree = new THREE.Matrix4().set(1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 1); // Blender's axes -> three.js's
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (x, [a, b]) => Math.min(b, Math.max(a, x));

// ---- its head, cut out of the room: the triangles that lie in it, as meshes of their own that share the room's points
function cut(room, toHead) {
  const parts = [[], []], q = V([0, 0, 0]), found = []; // of its head, of its antenna
  room.traverse(o => { if (o.isMesh && HEAD.of.includes(o.material.name)) found.push(o); });
  for (const mesh of found) {
    const { geometry: g, material: { name } } = mesh, at = g.attributes.position, index = g.index.array, which = new Uint8Array(at.count);
    for (let i = 0; i < at.count; i++) {
      q.fromBufferAttribute(at, i).applyMatrix4(toHead);
      if (q.z < HEAD.from || q.z > HEAD.to || Math.hypot(q.x, q.y) > HEAD.wide) continue;
      if ((name === "iron" || name === "metal2") && q.z < 0.03 && Math.hypot(q.x, q.y) < 0.04) continue; // the top of its spine
      which[i] = name === "glowpink" || (name === "metal2" && q.z > 0.27) ? 2 : 1;
    }
    const kept = [[], [], []];
    for (let i = 0; i < index.length; i += 3) {
      const [a, b, c] = [index[i], index[i + 1], index[i + 2]], k = which[a];
      kept[which[b] === k && which[c] === k ? k : 0].push(a, b, c);
    }
    [1, 2].forEach(k => {
      if (!kept[k].length) return;
      const part = new THREE.BufferGeometry();
      for (const name in g.attributes) part.setAttribute(name, g.attributes[name]);
      part.setIndex(new THREE.BufferAttribute(new index.constructor(kept[k]), 1));
      parts[k - 1].push([part, mesh]);
    });
    if (kept[1].length || kept[2].length) g.setIndex(new THREE.BufferAttribute(new index.constructor(kept[0]), 1));
  }
  return parts;
}

// ---- its lids: over each eye a shutter that comes down inside the brass rim. Both are one mesh, shaped anew as they move
function makeLids(eyes, lamp) {
  const { across, down, part } = LID, each = (across + 1) * (down + 1), n = 2 * each, index = [];
  const position = new Float32Array(3 * n), normal = new Float32Array(3 * n), color = new Float32Array(4 * n), light = new Float32Array(3 * n);
  for (let e = 0; e < 2; e++) for (let j = 0; j < down; j++) for (let i = 0; i < across; i++) {
    const a = e * each + j * (across + 1) + i, b = a + across + 1;
    index.push(a, a + 1, b + 1, a, b + 1, b);
  }
  for (let i = 0; i < n; i++) { color.set([part, 0.5, 0.9, 1], 4 * i); light.set(lamp, 3 * i); }
  const g = new THREE.BufferGeometry().setIndex(index);
  for (const [name, array, size] of [["position", position, 3], ["normal", normal, 3], ["uv", new Float32Array(2 * n), 2], ["color", color, 4], ["_lamp", light, 3]]) g.setAttribute(name, new THREE.BufferAttribute(array, size));
  const p = V([0, 0, 0]), m = V([0, 0, 0]);
  let was = null;
  // shut: 0 to 1. Its edge hangs lower in the middle, and toward the outer corner of the eye
  g.shape = shut => {
    if (shut === was) return;
    was = shut;
    eyes.forEach((eye, e) => {
      const R = EYE.r, edge = x => R * (1.25 - 2.4 * shut - 0.2 * (1 - (x / R) ** 2) * (1 - shut)) - (e ? 1 : -1) * 0.14 * x;
      let X = R; // how far out the lid still covers anything
      while (X > 0 && edge(X) > Math.sqrt(R * R - X * X) && edge(-X) > Math.sqrt(R * R - X * X)) X -= R / 64;
      for (let j = 0, k = e * each; j <= down; j++) for (let i = 0; i <= across; i++, k++) {
        const x = Math.sin(((i / across) * 2 - 1) * Math.PI / 2) * X, top = Math.sqrt(Math.max(0, R * R - x * x));
        const y = top + (Math.min(top, Math.max(-top, edge(x))) - top) * (1 - j / down), r = Math.hypot(x, y) / R; // rows go up, so that it faces out
        p.set(x, y, 0.0345 - 0.01 * r ** 2.2).applyMatrix4(eye).toArray(position, 3 * k);
        m.set(x * 9, y * 9, 1).normalize().transformDirection(eye).toArray(normal, 3 * k);
      }
    });
    g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true;
  };
  return g;
}

export function makeRobot(room) {
  const data = room.userData.rig && JSON.parse(room.userData.rig).robot;
  if (!data) return null;
  const frame = m => new THREE.Matrix4().multiplyMatrices(toThree, new THREE.Matrix4().set(...m));
  const own = frame(data.frame), toOwn = own.clone().invert(); // its own frame -> the world, and back
  const W = frame(data.head), L = W.clone().invert(); // and its head's
  const turned = new THREE.Matrix4(), swung = new THREE.Matrix4(); // where its head is now, and its antenna, from where they were modelled
  const back = [{ value: new THREE.Matrix4() }, { value: new THREE.Matrix4() }]; // the same undone, for the patterns painted on them (shaders.js)

  const mine = new Map(); // a material -> the same one, for a part that moves
  const held = (m, k) => {
    const key = m.name + k;
    if (!mine.has(key)) mine.set(key, new THREE.ShaderMaterial({ // the uniforms themselves stay shared: the time, the night, its number for the ink
      name: m.name, glslVersion: m.glslVersion, vertexShader: m.vertexShader, fragmentShader: m.fragmentShader, side: m.side,
      defines: { ...m.defines, HELD: 1 },
      uniforms: { ...m.uniforms, held: back[k] },
    }));
    return mine.get(key);
  };
  const about = new THREE.Sphere(V([0, 0, 0.2]).applyMatrix4(W), 0.45); // room for any pose, so that it isn't left out at the edge of a view
  const place = (geometry, from, k) => {
    const part = new THREE.Mesh(geometry, held(from.material, k));
    geometry.boundingSphere = about;
    part.matrixAutoUpdate = false;
    part.matrix = [turned, swung][k]; // shared: one pose moves all its parts
    from.parent.add(part);
    return part;
  };
  const moving = cut(room, L).map((parts, k) => parts.map(([geometry, from]) => place(geometry, from, k))).flat();

  // the lamplight that falls on its face, for its lids: that is baked into the model's points
  const face = moving.find(o => o.material.name === "enamel")?.geometry, lamp = [0, 0, 0];
  if (face?.attributes._lamp) {
    const { _lamp: light, position } = face.attributes, q = V([0, 0, 0]);
    let count = 0;
    for (const i of new Set(face.index.array)) {
      q.fromBufferAttribute(position, i).applyMatrix4(L);
      if (q.y > -0.1 || q.z < 0.1 || q.z > 0.24) continue;
      for (let c = 0; c < 3; c++) lamp[c] += light.getComponent(i, c);
      count++;
    }
    for (let c = 0; c < 3; c++) lamp[c] /= count || 1;
  }
  const eyes = [-1, 1].map(s => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(Math.PI / 2, 0, s * EYE.out, "ZYX")).setPosition(s * EYE.x, EYE.y, EYE.z).premultiply(W));
  let from = null;
  room.traverse(o => { if (o.isMesh && o.material.name === LID.of) from ??= o; });
  const lids = place(makeLids(eyes, lamp), from, 0);
  moving.push(lids);

  // ---- how it holds itself
  const UP = V([0, 1, 0]).transformDirection(L), SIDE = V([1, 0, 0]), FORE = V([0, -1, 0]), OUT = V([0, 1, 0]);
  const brow = V([0, -0.1, EYE.z]).applyMatrix4(W), facing = FORE.clone().transformDirection(W);
  const _q = new THREE.Quaternion(), _r = new THREE.Quaternion(), _m = new THREE.Matrix4(), _n = new THREE.Matrix4(), _d = V([0, 0, 0]);
  const around = (at, q) => _m.makeTranslation(at.x, at.y, at.z).multiply(_n.makeRotationFromQuaternion(q)).multiply(_n.makeTranslation(-at.x, -at.y, -at.z));
  function pose({ yaw, pitch, roll, lid, fore, aside }) {
    _q.setFromAxisAngle(UP, yaw).multiply(_r.setFromAxisAngle(SIDE, -pitch)).multiply(_r.setFromAxisAngle(FORE, roll));
    turned.copy(W).multiply(around(NECK, _q));
    _q.setFromAxisAngle(SIDE, fore).multiply(_r.setFromAxisAngle(OUT, aside));
    swung.copy(turned).multiply(around(ANTENNA, _q)).multiply(L);
    turned.multiply(L);
    back[0].value.copy(turned).invert();
    back[1].value.copy(swung).invert();
    lids.visible = lid > 0.02;
    if (lids.visible) lids.geometry.shape(Math.min(1, lid));
    for (const o of moving) o.matrixWorldNeedsUpdate = true;
  }
  function rest() { // exactly as modelled
    for (const m of [turned, swung, back[0].value, back[1].value]) m.identity();
    lids.visible = false;
    for (const o of moving) o.matrixWorldNeedsUpdate = true;
  }
  rest();

  // ---- what it does
  const rand = stream(4099), between = ([a, b]) => a + (b - a) * rand();
  const things = { stove: P(...AT.stove), cats: P(...AT.cat), orrery: P(...AT.orrery) };
  const head = { yaw: dof(), pitch: dof(), roll: dof(), lid: dof(), fore: dof(), aside: dof() };
  // where it is looking (null: nowhere, it sleeps), how sound asleep it is (1: as SLEEP says; more, and it nods), how it tilts its head
  const mind = { look: null, nod: 1, tilt: 0, lid: SLEEP.lid, pace: 1.6 };
  let plan = [], next = Infinity, settled = false, begun = false, at = "home", blinked = -9;

  const awake = () => mind.look !== null;
  const nodOff = (t, catches) => catches ? [
    [t, { lid: 0.36, tilt: 2 }],
    [t + 0.9, { look: null, nod: 0.45, pace: 1.3 }],
    [t + 2.1, { lid: 0.82, nod: 1.7, pace: 1.7 }], // too far:
    [t + 3.5, { lid: 0.1, nod: 0.2, pace: 8 }], // it catches itself
    [t + 4.6, { lid: SLEEP.lid, nod: 1, pace: 1.2 }],
  ] : [[t, { lid: 0.4, tilt: 0 }], [t + 0.7, { look: null, nod: 1, lid: SLEEP.lid, pace: 1.3 }]];
  function greet(t) {
    const tilt = (rand() < 0.5 ? -1 : 1) * between([6, 9]);
    plan = awake() ? [[t, { look: "visitor", tilt: -mind.tilt || tilt, blink: true, twitch: 1 }], ...nodOff(t + between([3.5, 4.5]), true)] : [
      [t, { lid: 0.3, twitch: 1 }],
      [t + 0.35, { lid: 0.75 }],
      [t + 0.55, { lid: 0, look: "visitor", nod: 0, pace: 3 }],
      [t + 2.3, { tilt }],
      [t + 3.4, { blink: true }],
      ...nodOff(t + between([5.2, 6.4]), true),
    ];
  }
  function stir(t) {
    const r = rand();
    if (r < 0.2) plan = [[t, { twitch: 1.3, lid: 0.45 }], [t + 0.5, { twitch: -1 }], [t + 1.2, { lid: SLEEP.lid }]]; // only its antenna, at some dream
    else if (r < 0.45) plan = [[t, { nod: 1.8, lid: 0.8, pace: 1.6 }], [t + 1.7, { nod: 0, lid: 0, pace: 9 }], [t + 2.5, { look: "visitor", pace: 3 }], ...nodOff(t + 4, false)]; // starts awake
    else { // a look round
      const first = ["stove", "cats", "visitor", "orrery"][Math.floor(rand() * 4)], second = first === "visitor" ? "stove" : "visitor";
      plan = [[t, { lid: 0.2 }], [t + 0.4, { look: first, nod: 0, pace: 2.4 }], ...(rand() < 0.5 ? [[t + 2.8, { look: second }]] : []), ...nodOff(t + between([4.4, 5.6]), rand() < 0.4)];
    }
  }
  function aim(p) { // how far to turn, and to lift its head, to look at p
    _d.copy(p).sub(brow);
    return [wrap(Math.atan2(-_d.z, _d.x) - Math.atan2(-facing.z, facing.x)), Math.atan2(_d.y, Math.hypot(_d.x, _d.z)) - Math.asin(facing.y)];
  }

  function step(t, dt, eye) {
    if (!begun) { // the room appears, and it is asleep
      begun = true;
      next = t + between([8, 14]);
      for (const k of ["yaw", "pitch", "roll"]) head[k].x = SLEEP[k] * D;
      head.lid.x = SLEEP.lid;
    }
    if (t >= next && !plan.length) stir(t);
    if (settled && !plan.length && !head.aside.v) return; // not a wheel turns
    while (plan.length && t >= plan[0][0]) {
      const { blink, twitch, ...rest } = plan.shift()[1];
      Object.assign(mind, rest);
      if (blink) blinked = t;
      if (twitch) { head.aside.v += twitch * 3.2; head.fore.v += twitch * 1.4; }
      if (!plan.length) next = t + between(REST);
    }
    let yaw = SLEEP.yaw * D * mind.nod, pitch = SLEEP.pitch * D * mind.nod, roll = SLEEP.roll * D * mind.nod;
    if (awake()) {
      [yaw, pitch] = aim(mind.look === "visitor" ? eye : things[mind.look]);
      yaw = clamp(yaw / D, YAW) * D + 0.7 * D * Math.sin(t * 0.9); // never quite still
      pitch = clamp(pitch / D, PITCH) * D + 0.5 * D * Math.sin(t * 1.3 + 1);
      roll = mind.tilt * D;
    }
    const before = [head.pitch.v, head.yaw.v + head.roll.v];
    chase(head.yaw, yaw, mind.pace, dt);
    chase(head.pitch, pitch, mind.pace * 1.15, dt);
    chase(head.roll, roll, mind.pace * 0.8, dt);
    chase(head.lid, mind.lid, mind.lid < head.lid.x ? 11 : 4.5, dt); // they go up faster than they sink
    // the antenna is left behind as the head sets off, and swings on when it stops
    head.fore.v += (head.pitch.v - before[0]) * 0.9;
    head.aside.v -= (head.yaw.v + head.roll.v - before[1]) * 0.9;
    bounce(head.fore, 0, 24, 0.13, dt);
    bounce(head.aside, 0, 21, 0.13, dt);
    settled = !plan.length && !awake() && Object.values(head).every(o => Math.abs(o.v) < 0.002) && Math.abs(head.yaw.x - yaw) + Math.abs(head.pitch.x - pitch) + Math.abs(head.lid.x - mind.lid) < 0.001;
    if (settled) for (const o of Object.values(head)) o.v = 0;
    const since = t - blinked, shut = smooth(since / 0.08) * (1 - smooth((since - 0.12) / 0.17));
    pose({ yaw: head.yaw.x, pitch: head.pitch.x, roll: head.roll.x, lid: Math.max(head.lid.x, shut), fore: head.fore.x, aside: head.aside.x });
  }

  const _ray = new THREE.Ray();
  let called = false;
  return {
    get head() { return { yaw: head.yaw.x, pitch: head.pitch.x, lid: head.lid.x }; }, // for tests
    // a click on it, once the visitor is there (from anywhere else, it is what opens colophon): main.js asks whom a ray meets
    at(ray) {
      if (at !== "colophon" || !begun) return null;
      _ray.copy(ray).applyMatrix4(toOwn);
      const away = Math.min(...BOXES.map(box => (_ray.intersectBox(box, _d) ? _d.applyMatrix4(own).distanceTo(ray.origin) : Infinity)));
      return away < Infinity ? { who: "robot", away } : null;
    },
    hover() { head.aside.v += 2.4; }, // the antenna hears the pointer
    call() { called = true; }, // it hears that with the next frame: while it sleeps none are drawn by day, and its clock stands still
    // does it move now, or is it about to? t: seconds on the page's clock
    busy: t => !begun || !settled || t >= next,
    // t, dt in seconds; eye: where the camera is; goal: where it is going; still: keep it as modelled
    step(t, dt, eye, goal, still) {
      if (HOLD) return pose({ yaw: HOLD[0] * D, pitch: (HOLD[1] || 0) * D, roll: (HOLD[2] || 0) * D, lid: HOLD[3] || 0, fore: (HOLD[4] || 0) * D, aside: (HOLD[4] || 0) * D });
      if (still) {
        if (begun) rest();
        begun = false;
        return;
      }
      if (goal !== at) {
        at = goal;
        if (goal === "colophon") greet(t + GREET);
      }
      if (called) greet(t);
      called = false;
      step(t, dt, eye);
    },
  };
}
