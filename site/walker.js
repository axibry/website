// The walker: a horned beast, kin to the skull over the bed, that crosses the forest now and then. It comes out from behind
// the trees on the left, stops to look in at the window, and goes on. Where it is depends only on the time, so renders repeat.
// Shapes are in the beast's own metres: x forward, y up, z to its right, which is the side the window sees.
import * as THREE from "three";
import { P } from "./common.js";
import { mat, shared } from "./stage.js";

// ---- when it comes
const EVERY = 95;    // seconds from one visit to the next
const FIRST = 8;     // the first starts this long after the page opened. Stills and the loading picture (1.8 to 4.6 s) never see it
const SPEED = 0.62;  // metres a second
const LOOK = 6;      // seconds it stands and looks in
const EASE = 1.6;    // seconds to stop, and to set off again
const SIZE = 1.22;

// ---- where it goes: Blender's x and y, between the trees and round the toadstools
const PATH = [[-7.2, 8.3], [-5, 8.6], [-3.35, 8.95], [-0.9, 9.75], [1.5, 10], [4.3, 10], [6.4, 9.9], [8.6, 9.6]];
const curve = new THREE.CatmullRomCurve3(PATH.map(([x, y]) => P(x, y, 0)));
const LENGTH = curve.getLength();
const STRIDE = 1.62 * SIZE, DOWN = 0.8; // metres to a full stride, and how much of it each foot spends on the ground
const reach = x => { let i = 0; while (i < 400 && curve.getPointAt(i / 400).x < x) i++; return (i / 400) * LENGTH; };
const HALT = reach(1.0); // where it stops: its head clear of the window's hub

// ---- shapes: everything of one colour is one mesh. `id` is the part id, and a line is inked where it changes
const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);
const noise = (x, y, z) => Math.sin(x * 1.7 + y * 2.3 + 1.1) * Math.sin(y * 1.9 - z * 2.7 + 0.4) * 0.6 + Math.sin(x * 4.1 - z * 3.3 + 2) * Math.sin(y * 4.7 + z * 1.3) * 0.4;
class Shape {
  constructor() { this.p = []; this.uv = []; this.c = []; this.i = []; }
  put(points, uvs, faces, id, tint = 0.5) {
    const o = this.p.length / 3;
    for (const q of points) this.p.push(q.x, q.y, q.z);
    for (const q of uvs) this.uv.push(q[0], q[1]);
    for (let k = 0; k < points.length; k++) this.c.push(id, tint, 1, 1);
    for (const f of faces) this.i.push(...f.map(n => n + o));
    return this;
  }
  // a body drawn along a line: rows of [x, y, half height, half width]. The rings are upright ovals; z: how far off the middle it runs
  loft(rows, id, { n = 18, lump = 0, tint, z = 0 } = {}) {
    const pts = [], uvs = [], faces = []; let along = 0;
    rows.forEach(([x, y, h, w, dz = 0], i) => {
      const a = rows[Math.max(0, i - 1)], b = rows[Math.min(rows.length - 1, i + 1)], t = new THREE.Vector2(b[0] - a[0], b[1] - a[1]).normalize();
      if (i) along += Math.hypot(x - rows[i - 1][0], y - rows[i - 1][1]);
      for (let k = 0; k < n; k++) {
        const r = (k / n) * Math.PI * 2, f = 1 + lump * noise(x * 3, y * 3 + Math.cos(r) * 2, Math.sin(r) * 3);
        pts.push(V(x - t.y * Math.cos(r) * h * f, y + t.x * Math.cos(r) * h * f, z + dz + Math.sin(r) * w * f));
        uvs.push([Math.min(r, Math.PI * 2 - r) * (h + w) * 0.5, along]); // u runs down from the spine on both sides, so hair hangs
      }
      if (i) for (let k = 0; k < n; k++) { const q = (i - 1) * n + k, s = (i - 1) * n + ((k + 1) % n); faces.push([q, s, q + n], [s, s + n, q + n]); }
    });
    return this.put(pts, uvs, faces, id, tint);
  }
  // turned round an upright axis at x, z: rows of [radius, y] from the bottom up
  lathe(x, z, rows, id, { n = 14, tint } = {}) {
    const pts = [], uvs = [], faces = [];
    rows.forEach(([r, y], i) => {
      for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2; pts.push(V(x + Math.cos(a) * r, y, z + Math.sin(a) * r)); uvs.push([(k / n) * r * 6, y]); }
      if (i) for (let k = 0; k < n; k++) { const q = (i - 1) * n + k, s = (i - 1) * n + ((k + 1) % n); faces.push([q, q + n, s], [s, q + n, s + n]); }
    });
    return this.put(pts, uvs, faces, id, tint);
  }
  // a tapering tube through points: radius(0..1)
  tube(points, radius, id, { n = 9, steps = 6, tint } = {}) {
    const c = new THREE.CatmullRomCurve3(points), N = (points.length - 1) * steps, pts = [], uvs = [], faces = []; let up = null;
    for (let i = 0; i <= N; i++) {
      const t = i / N, q = c.getPoint(t), d = c.getTangent(t); up = up || (Math.abs(d.y) < 0.9 ? V(0, 1) : V(1, 0)); up = up.clone().addScaledVector(d, -up.dot(d)).normalize();
      const s = d.clone().cross(up), r = radius(t);
      for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2; pts.push(q.clone().addScaledVector(up, Math.cos(a) * r).addScaledVector(s, Math.sin(a) * r)); uvs.push([t * c.getLength(), (k / n) * r * 6]); }
      if (i) for (let k = 0; k < n; k++) { const o = (i - 1) * n + k, e = (i - 1) * n + ((k + 1) % n); faces.push([o, e, o + n], [e, e + n, o + n]); }
    }
    return this.put(pts, uvs, faces, id, tint);
  }
  ball(at, r, id, { s = [1, 1, 1], n = 14, lump = 0, tint } = {}) {
    const pts = [], uvs = [], faces = [], m = n >> 1;
    for (let j = 0; j <= m; j++) for (let k = 0; k < n; k++) {
      const a = (j / m) * Math.PI, b = (k / n) * Math.PI * 2, d = V(Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b)), f = r * (1 + lump * noise(at.x * 9 + d.x * 2.2, at.y * 9 + d.y * 2.2, at.z * 9 + d.z * 2.2));
      pts.push(V(at.x + d.x * f * s[0], at.y + d.y * f * s[1], at.z + d.z * f * s[2])); uvs.push([b * r, a * r]);
      if (j) { const o = (j - 1) * n + k, e = (j - 1) * n + ((k + 1) % n); faces.push([o, e, o + n], [e, e + n, o + n]); }
    }
    return this.put(pts, uvs, faces, id, tint);
  }
  // a lock of hair: flat on the body at its root, lifting off at the tip, so that ink lands only on the tips
  lock(root, down, out, length, width, id, bend = 0, tint) {
    const side = down.clone().cross(out).normalize(), pts = [], uvs = [], faces = [], N = 5;
    for (let i = 0; i <= N; i++) {
      const t = i / N, c = root.clone().addScaledVector(down, length * t).addScaledVector(out, 0.015 + length * 0.2 * t * (1 - 0.55 * t)).addScaledVector(side, bend * t * t), w = width * (i === N ? 0 : (1 - t * t * 0.75) * (0.75 + 0.5 * t));
      for (const k of [-1, 0, 1]) { pts.push(c.clone().addScaledVector(side, k * w * 0.5).addScaledVector(out, k ? 0 : width * 0.16 * (1 - t))); uvs.push([length * t, k * w * 0.5 + root.x]); }
      if (i) { const o = (i - 1) * 3; for (const k of [0, 1]) faces.push([o + k, o + k + 1, o + k + 3], [o + k + 1, o + k + 4, o + k + 3]); }
    }
    return this.put(pts, uvs, faces, id, tint);
  }
  mesh(name, { lw, two } = {}) {
    const g = new THREE.BufferGeometry().setIndex(this.i);
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.c, 4));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat(name));
    if (lw !== undefined) m.material.uniforms.lineW.value = lw;
    if (two) m.material.side = THREE.DoubleSide;
    m.renderOrder = 5; // with the rest of the forest
    m.frustumCulled = false;
    return m;
  }
}
const group = (...children) => { const g = new THREE.Group(); g.add(...children); return g; };
let seed = 5;
const rnd = (a, b) => { seed = (seed * 16807) % 2147483647; return a + ((b - a) * seed) / 2147483647; };
const COAT = 0.31; // ids are kept in 8 bits: x.x5 and odd tenths fall between two of them, and would be inked all over

// ---- the trunk of the body, with hair hanging from its flanks and a garden on its back
const TRUNK = [[-0.95, 1.74, 0.03, 0.03], [-0.93, 1.74, 0.17, 0.14], [-0.82, 1.76, 0.31, 0.24], [-0.56, 1.80, 0.39, 0.30], [-0.2, 1.83, 0.42, 0.33], [0.14, 1.90, 0.47, 0.35], [0.44, 1.96, 0.49, 0.35], [0.7, 1.95, 0.42, 0.31], [0.88, 1.92, 0.28, 0.23], [0.97, 1.90, 0.06, 0.06]];
const at = (rows, x) => { let i = 1; while (i < rows.length - 1 && rows[i][0] < x) i++; const a = rows[i - 1], b = rows[i], t = THREE.MathUtils.clamp((x - a[0]) / (b[0] - a[0]), 0, 1); return a.map((v, k) => v + (b[k] - v) * t); };
const coat = new Shape().loft(TRUNK, COAT, { n: 22, lump: 0.05 });
for (const s of [-1, 1]) for (const [row, angle, len, wide, step] of [[0, 1.05, 0.34, 0.17, 0.15], [1, 1.5, 0.42, 0.19, 0.145], [2, 2.05, 0.5, 0.2, 0.135]])
  for (let x = -0.84 + row * 0.05; x < 0.86; x += step * rnd(0.85, 1.15)) {
    const [, y, h, w] = at(TRUNK, x), a = angle + rnd(-0.08, 0.08), out = V(0, Math.cos(a) * w, s * Math.sin(a) * h).normalize();
    coat.lock(V(x, y + Math.cos(a) * h, s * Math.sin(a) * w), V(rnd(-0.22, 0), -1, s * (row < 2 ? 0.12 : -0.05)).normalize(), out, len * rnd(0.8, 1.2), wide * rnd(0.85, 1.15), COAT, rnd(-0.03, 0.03));
  }
const moss = new Shape(), caps = new Shape(), stems = new Shape(), fern = new Shape();
for (const [x, r, z] of [[-0.62, 0.2, 0.02], [-0.36, 0.24, -0.06], [-0.1, 0.26, 0.05], [0.18, 0.29, -0.02], [0.44, 0.3, 0.03], [0.66, 0.22, 0], [0.02, 0.2, 0.2], [0.34, 0.22, 0.22], [-0.44, 0.17, 0.18]]) { const [, y, h] = at(TRUNK, x); moss.ball(V(x, y + h * (z > 0.1 ? 0.78 : 0.93), z), r, 0.62, { s: [1.15, 0.5, 1], lump: 0.3 }); }
for (const [x, z, h, r] of [[0.28, 0.1, 0.34, 0.15], [0.44, 0.16, 0.2, 0.1], [0.12, 0.13, 0.17, 0.085], [-0.3, 0.08, 0.26, 0.12], [-0.44, 0.13, 0.15, 0.075], [0.5, -0.05, 0.28, 0.11]]) {
  const [, y, hh] = at(TRUNK, x), b = y + hh * 0.98, id = rnd(0, 1);
  stems.tube([V(x, b, z), V(x + 0.02, b + h * 0.5, z), V(x, b + h, z)], t => r * (0.3 - 0.12 * t), id, { n: 7, steps: 3 });
  caps.lathe(x, z, [[0.001, b + h - r * 0.22], [r * 0.9, b + h - r * 0.3], [r, b + h - r * 0.18], [r * 0.8, b + h + r * 0.2], [r * 0.42, b + h + r * 0.42], [0.001, b + h + r * 0.5]], id, { n: 16 });
}
for (const [x, z, l] of [[-0.12, 0.08, 0.4], [0.58, 0.08, 0.34], [-0.62, 0.02, 0.36]]) { const [, y, h] = at(TRUNK, x); for (let k = 0; k < 7; k++) { const a = k * 0.9 + x * 5, d = V(Math.cos(a), 0, Math.sin(a)); fern.lock(V(x, y + h * 0.95, z), d.clone().multiplyScalar(0.62).add(V(0, 0.8)).normalize(), d.clone().multiplyScalar(-0.8).add(V(0, 0.6)).normalize(), l * rnd(0.8, 1.15), 0.085, rnd(0, 1)); } }

// ---- neck and head, turning about the base of the neck
const NECK = V(0.66, 2.02), POLL = V(1.4, 2.56);
const NAPE = [[0.42, 1.98, 0.36, 0.27], [0.66, 2.06, 0.36, 0.27], [0.9, 2.2, 0.31, 0.23], [1.12, 2.36, 0.25, 0.185], [1.3, 2.49, 0.2, 0.155], [1.42, 2.56, 0.16, 0.13], [1.5, 2.6, 0.03, 0.03]];
const mane = new Shape().loft(NAPE, COAT, { n: 20, lump: 0.05 });
for (const s of [-1, 1]) for (const [angle, len, from, to] of [[0.7, 0.3, 0.62, 1.36], [1.5, 0.42, 0.56, 1.34], [2.3, 0.5, 0.6, 1.3]])
  for (let x = from; x < to; x += 0.115 * rnd(0.85, 1.2)) { const [, y, h, w] = at(NAPE, x), a = angle + rnd(-0.1, 0.1), out = V(0, Math.cos(a) * w, s * Math.sin(a) * h).normalize(); mane.lock(V(x + Math.max(0, -Math.cos(a)) * 0.2, y + Math.cos(a) * h * 0.92, s * Math.sin(a) * w * 0.96), V(rnd(-0.3, -0.1), -1, s * 0.1).normalize(), out, len * rnd(0.8, 1.2), 0.16 * rnd(0.85, 1.2), COAT, rnd(-0.03, 0.03)); }
const HEAD = [[1.3, 2.52, 0.03, 0.03], [1.33, 2.53, 0.12, 0.1], [1.43, 2.53, 0.165, 0.135], [1.55, 2.46, 0.17, 0.14], [1.68, 2.35, 0.135, 0.108], [1.82, 2.21, 0.1, 0.078], [1.95, 2.08, 0.088, 0.072], [2.03, 1.99, 0.075, 0.062], [2.06, 1.95, 0.02, 0.02]];
const face = new Shape().loft(HEAD, 0.52, { n: 18 }), marks = new Shape(), horn = new Shape(), eyes = new Shape(), dark = new Shape(), tufts = new Shape();
{ // dark marks on the pale face: a blade down the forehead, a patch round each eye that runs down the cheek, and the muzzle
  const top = (i, up, w) => { const a = HEAD[i - 1], b = HEAD[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), [x, y, h] = HEAD[i]; return [x - ((b[1] - a[1]) / l) * (h - 0.014 + up), y + ((b[0] - a[0]) / l) * (h - 0.014 + up), 0.024, w]; };
  marks.loft([top(2, 0, 0.001), top(2, 0.004, 0.03), top(3, 0.005, 0.05), top(4, 0.004, 0.026), top(5, 0.002, 0.004)], 0.6, { n: 10 });
  marks.loft([[1.945, 2.085, 0.02, 0.02], [1.955, 2.075, 0.094, 0.079], [2.0, 2.02, 0.09, 0.077], [2.045, 1.968, 0.079, 0.067], [2.075, 1.93, 0.03, 0.026]], 0.64, { n: 16 });
  for (const s of [-1, 1]) marks.loft([[1.5, 2.535, 0.002, 0.002, s * 0.1], [1.535, 2.51, 0.052, 0.05, s * 0.1], [1.6, 2.45, 0.066, 0.052, s * 0.1], [1.68, 2.365, 0.05, 0.042, s * 0.083], [1.78, 2.26, 0.028, 0.026, s * 0.069], [1.88, 2.155, 0.002, 0.002, s * 0.062]], 0.68, { n: 12 });
}
for (const s of [-1, 1]) {
  face.ball(V(1.56, 2.555, s * 0.105), 0.062, 0.52, { s: [1.25, 0.75, 0.9] }); // the brow
  eyes.ball(V(1.6, 2.462, s * 0.142), 0.036, 0.91, { s: [1.1, 1, 0.75], n: 14 });
  dark.ball(V(2.015, 2.035, s * 0.06), 0.022, 0.91, { s: [1.3, 0.8, 0.8], n: 8 }); // nostril
  tufts.lock(V(1.4, 2.52, s * 0.13), V(-0.35, -0.55, s * 0.75).normalize(), V(-0.2, 0.7, s * 0.4).normalize(), 0.3, 0.13, 0.44, 0.02); // ear
  const c = [V(1.42, 2.62, s * 0.09), V(1.36, 2.72, s * 0.24), V(1.2, 2.86, s * 0.42), V(1.06, 3.08, s * 0.5), V(1.08, 3.32, s * 0.46), V(1.24, 3.5, s * 0.38)];
  horn.tube(c, t => 0.068 * (1 - 0.86 * t ** 1.3) * (1 + 0.1 * Math.cos(t * 62)), 0.7 + s * 0.05, { n: 10, steps: 9 });
}
for (let k = 0; k < 3; k++) tufts.lock(V(1.7 + k * 0.07, 2.2 - k * 0.075, 0), V(-0.3, -1, 0).normalize(), V(0, 0, 1), 0.3 - k * 0.05, 0.13, 0.44 + k * 0.01); // beard
// a collar, and the lamp somebody hung on it
const strap = new Shape(), brass = new Shape(), flame = new Shape();
strap.loft([[0.9, 2.14, 0.36, 0.28], [0.93, 2.16, 0.405, 0.33], [1.02, 2.225, 0.39, 0.315], [1.06, 2.255, 0.34, 0.265]], 0.15, { n: 24 });
brass.loft([[0.915, 2.15, 0.39, 0.315], [0.92, 2.153, 0.422, 0.345], [0.945, 2.17, 0.418, 0.342], [0.95, 2.175, 0.38, 0.31]], 0.2, { n: 24 }).loft([[1.005, 2.213, 0.38, 0.305], [1.01, 2.216, 0.41, 0.335], [1.035, 2.235, 0.404, 0.33], [1.04, 2.24, 0.36, 0.29]], 0.24, { n: 24 });
const bells = new Shape(); for (const s of [-1, 1]) for (const a of [1.2, 1.75, 2.3, 2.8]) bells.ball(V(0.985, 2.19, 0).add(V(-0.56 * Math.cos(a) * 0.41, 0.83 * Math.cos(a) * 0.41 - 0.045, s * Math.sin(a) * 0.36)), 0.036, 0.31 + a * 0.1, { n: 10 });
const HOOK = V(1.215, 1.845), lantern = new Shape();
lantern.tube([V(0, 0.02), V(0, -0.12)], () => 0.014, 0.2, { n: 6, steps: 1 }).lathe(0, 0, [[0.03, -0.17], [0.09, -0.165], [0.06, -0.13], [0.015, -0.1]], 0.25).lathe(0, 0, [[0.001, -0.43], [0.02, -0.42], [0.065, -0.38], [0.085, -0.35], [0.03, -0.34]], 0.28);
for (let k = 0; k < 4; k++) { const c = Math.cos(k * 1.571 + 0.6), e = Math.sin(k * 1.571 + 0.6); lantern.tube([V(c * 0.06, -0.16, e * 0.06), V(c * 0.1, -0.255, e * 0.1), V(c * 0.06, -0.35, e * 0.06)], () => 0.009, 0.31, { n: 5, steps: 3 }); }
flame.lathe(0, 0, [[0.055, -0.345], [0.088, -0.29], [0.088, -0.22], [0.055, -0.165]], 0.4);
const lamp = group(lantern.mesh("o_brass"), flame.mesh("o_lamp"));

const pin = (g, p) => { g.children.forEach(m => m.position.sub(p)); g.position.copy(p); return g; }; // turn about p
const head = pin(group(face.mesh("o_face"), marks.mesh("o_mark"), horn.mesh("o_horn"), eyes.mesh("o_eye", { lw: 0 }), dark.mesh("o_hoof"), tufts.mesh("o_coat", { two: true })), POLL);
const neck = pin(group(mane.mesh("o_coat", { two: true }), head, strap.mesh("o_strap"), brass.mesh("o_brass"), bells.mesh("o_brass")), NECK);
lamp.position.copy(HOOK).sub(NECK); neck.add(lamp);
// ---- tail
const ROOT = V(-0.92, 1.88), tuft = new Shape().tube([ROOT, V(-1.08, 1.8), V(-1.17, 1.55), V(-1.16, 1.3)], t => 0.045 - 0.018 * t, COAT, { n: 8 });
for (let k = 0; k < 7; k++) { const a = k * 0.9; tuft.lock(V(-1.16, 1.36, 0), V(Math.cos(a) * 0.16, -1, Math.sin(a) * 0.16).normalize(), V(Math.cos(a), 0.1, Math.sin(a)).normalize(), rnd(0.3, 0.42), 0.09, COAT); }
const tail = pin(group(tuft.mesh("o_coat", { two: true })), ROOT);
const body = group(coat.mesh("o_coat", { two: true }), moss.mesh("o_moss"), stems.mesh("o_stem"), caps.mesh("o_shroom"), fern.mesh("o_sprig", { two: true }), neck, tail);

// ---- legs: two long bones each, solved from where the foot stands. Fore legs bend forwards at the knee, hind legs back at the hock
const LEGS = [[-0.62, 1, 0, -1], [0.56, 1, 0.25, 1], [-0.62, -1, 0.5, -1], [0.56, -1, 0.75, 1]].map(([x, s, phase, bend]) => { // hip x, side, when it steps, which way it bends
  const upper = 0.80, lower = 0.92, a = new Shape(), b = new Shape(), h = new Shape(), id = 0.35 + 0.1 * phase;
  a.tube([V(0, 0.2), V(0, -0.1), V(0, -upper * 0.6), V(0, -upper)], t => (0.15 - 0.095 * Math.min(1, t * 1.25)) * Math.min(1, 0.45 + t * 2.4), id, { n: 10, steps: 4 }).ball(V(0, -upper), 0.075, id, { n: 12, s: [1, 1.15, 0.9] });
  b.tube([V(0, 0), V(0, -lower * 0.45), V(0, -lower * 0.92)], t => 0.05 - 0.014 * Math.sin(Math.min(1, t * 1.2) * 2.6), id, { n: 9, steps: 4 });
  for (let k = 0; k < 5; k++) { const c = (k / 5) * 6.283; b.lock(V(Math.cos(c) * 0.03, -lower * 0.78, Math.sin(c) * 0.03), V(Math.cos(c) * 0.3, -1, Math.sin(c) * 0.3).normalize(), V(Math.cos(c), 0.2, Math.sin(c)).normalize(), 0.17, 0.075, id); }
  h.loft([[0.012, -lower + 0.09, 0.045, 0.045], [0.02, -lower + 0.05, 0.062, 0.058], [0.035, -lower - 0.035, 0.088, 0.075], [0.035, -lower - 0.04, 0.005, 0.005]], 0.52, { n: 12 });
  const top = group(a.mesh("o_coat")), shin = group(b.mesh("o_coat", { two: true }), h.mesh("o_hoof"));
  return { x, s, phase, bend, upper, lower, top, shin };
});
export const walker = group(body, ...LEGS.flatMap(l => [l.top, l.shin]));
walker.scale.setScalar(SIZE);
walker.visible = false;

// ---- the ground, felt out once when the room has loaded
const LANE = 0.17 * SIZE, STEPS = 90, ground = [[], []];
export function settle(mesh) {
  const ray = new THREE.Raycaster(), down = V(0, -1);
  for (const k of [0, 1]) for (let i = 0; i <= STEPS; i++) {
    const p = curve.getPointAt(i / STEPS), d = curve.getTangentAt(i / STEPS), q = p.clone().add(V(-d.z, 0, d.x).multiplyScalar(k ? LANE : -LANE)).setY(30);
    ray.set(q, down); ground[k].push(ray.intersectObject(mesh)[0]?.point.y ?? 0);
  }
}
const height = (lane, s) => { const f = THREE.MathUtils.clamp(s / LENGTH, 0, 1) * STEPS, i = Math.min(STEPS - 1, Math.floor(f)); return ground[lane][i] + (ground[lane][i + 1] - ground[lane][i]) * (f - i); };

// ---- how far along it is, t seconds into a visit, and how much it is standing still (0..1)
const smooth = u => u * u * (3 - 2 * u), half = u => u * u * u - (u * u * u * u) / 2;
const T1 = (HALT - (SPEED * EASE) / 2) / SPEED, T2 = T1 + EASE, T3 = T2 + LOOK, T4 = T3 + EASE;
function gone(t) {
  if (t < T1) return [t * SPEED, 0];
  if (t < T2) { const u = (t - T1) / EASE; return [HALT - (SPEED * EASE) / 2 + SPEED * EASE * (u - half(u)), smooth(u)]; }
  if (t < T3) return [HALT, 1];
  if (t < T4) { const u = (t - T3) / EASE; return [HALT + SPEED * EASE * half(u), 1 - smooth(u)]; }
  return [HALT + (SPEED * EASE) / 2 + (t - T4) * SPEED, 0];
}
const _hip = V(0, 0), _foot = V(0, 0), _d = V(0, 0), _f = V(0, 0), _q = new THREE.Quaternion(), DOWNWARD = V(0, -1), _m = new THREE.Matrix4();
const _lamp = V(0, 0);
export function walk(time) {
  const t = ((time - FIRST) % EVERY + EVERY) % EVERY, [s, still] = gone(t);
  walker.visible = time >= FIRST && s < LENGTH && ground[0].length > 0;
  shared.carried.value.w = walker.visible ? 1 : 0;
  if (!walker.visible) return;
  const u = s / LENGTH, p = curve.getPointAt(u), d = curve.getTangentAt(u), beat = ((s - HALT) / STRIDE) * Math.PI * 2, go = 1 - still;
  walker.position.copy(p).setY(0); walker.rotation.y = Math.atan2(-d.z, d.x);
  const L = 0.62 * SIZE, front = (height(0, s + L) + height(1, s + L)) / 2, rear = (height(0, s - L) + height(1, s - L)) / 2;
  body.position.y = ((front + rear) / 2) / SIZE - 0.02 + 0.022 * Math.cos(beat * 2 + 0.6) * go + 0.008 * Math.sin(t * 1.5) * still;
  body.rotation.set(0.025 * Math.sin(beat) * go, 0, Math.atan2(front - rear, 2 * L) + 0.014 * Math.sin(beat * 2 + 1.4) * go);
  // as it stands it turns its head to the window; the head nods with each step
  const look = THREE.MathUtils.smoothstep(t, T1 + 0.5, T2 + 1.2) - THREE.MathUtils.smoothstep(t, T3 - 1, T3 + 0.8);
  neck.rotation.set(0.1 * look, -0.92 * look + 0.05 * Math.sin(beat) * go, 0.05 * Math.sin(beat * 2) * go - 0.05 - 0.1 * look + 0.015 * Math.sin(t * 1.5) * still, "YZX");
  head.rotation.set(0.07 * look * Math.sin(t * 0.9), -0.82 * look, -0.42 * look, "YZX");
  tail.rotation.set(0.22 * Math.sin(t * 1.7), 0, 0.08 * Math.sin(t * 1.1));
  lamp.rotation.set(-neck.rotation.x + 0.1 * Math.sin(beat + 0.8) * go, 0, -neck.rotation.z - body.rotation.z + 0.12 * Math.sin(beat * 2 - 0.9) * go + 0.03 * Math.sin(t * 2.2));
  body.updateMatrix();
  for (const l of LEGS) {
    const c = (s - HALT) / STRIDE + 0.02 + l.phase, n = Math.floor(c), f = c - n, swing = f > DOWN ? (f - DOWN) / (1 - DOWN) : 0;
    const stand = HALT + (n - 0.02 - l.phase + smooth(swing)) * STRIDE + (DOWN * STRIDE) / 2, lane = l.s > 0 ? 1 : 0, where = stand + l.x * SIZE;
    _foot.set((where - s) / SIZE, height(lane, where) / SIZE + 0.24 * Math.sin(Math.PI * swing) + 0.035, l.s * 0.17);
    _hip.set(l.x, 1.66, l.s * 0.18).applyMatrix4(body.matrix);
    _d.subVectors(_foot, _hip); const a = l.upper, b = l.lower, far = Math.min(_d.length(), (a + b) * 0.999); _d.normalize();
    const lean = Math.acos(THREE.MathUtils.clamp((a * a + far * far - b * b) / (2 * a * far), -1, 1)) * l.bend;
    _f.set(_d.x * Math.cos(lean) - _d.y * Math.sin(lean), _d.x * Math.sin(lean) + _d.y * Math.cos(lean), _d.z).normalize();
    l.top.position.copy(_hip); l.top.quaternion.copy(_q.setFromUnitVectors(DOWNWARD, _f));
    l.shin.position.copy(_hip).addScaledVector(_f, a); _d.subVectors(_foot, l.shin.position).normalize(); l.shin.quaternion.copy(_q.setFromUnitVectors(DOWNWARD, _d));
  }
  walker.updateMatrixWorld(true); lamp.getWorldPosition(_lamp); shared.carried.value.set(_lamp.x, _lamp.y - 0.28 * SIZE, _lamp.z, 1);
}
