// The walker: a horned beast, kin to the skull over the bed, that crosses the forest now and then. It comes out from behind
// the trees on the left, stops to look in at the window, and goes on. Where it is depends only on the time, so renders repeat.
// Shapes are in the beast's own metres: x forward, y up, z to its right, which is the side the window sees.
import * as THREE from "three";
import { P } from "./common.js";
import { WALKER } from "./materials.js";
import { mat, shared } from "./stage.js";

// ---- when it comes
const EVERY = 95;    // seconds from one visit to the next
const FIRST = 8;     // the first starts this long after the page opened. Stills and the loading picture (1.8 to 4.6 s) never see it
const SPEED = 0.62;  // metres a second
const LOOK = 6;      // seconds it stands and looks in
const EASE = 1.6;    // seconds to stop, and to set off again
const SEEN = [6.5, 28.5]; // the seconds of a visit in which the corner of the window that colophon shows could have it in view
const SIZE = 1.22;

// ---- where it goes: Blender's x and y, between the trees and round the toadstools
const PATH = [[-7.2, 8.3], [-5, 8.6], [-3.35, 8.95], [-0.9, 9.75], [1.5, 10], [4.3, 10], [6.4, 9.9], [8.6, 9.6]];
const curve = new THREE.CatmullRomCurve3(PATH.map(([x, y]) => P(x, y, 0)));
const LENGTH = curve.getLength();
const STRIDE = 1.62 * SIZE, DOWN = 0.8; // metres to a full stride, and how much of it each foot spends on the ground
const reach = x => { let i = 0; while (i < 400 && curve.getPointAt(i / 400).x < x) i++; return (i / 400) * LENGTH; };
const HALT = reach(1.0); // where it stops: its head clear of the window's hub

const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);

// ---- joints: what turns, and about which point. A leg's two bones and the lamp are drawn round their own joint, the rest in place
const joints = [], root = new THREE.Group();
function joint(parent, x = 0, y = 0, own = false) {
  const g = new THREE.Group(); g.about = V(x, y); g.origin = own ? V(0, 0) : g.about; g.position.copy(g.about).sub(parent.about ?? V(0, 0));
  parent.add(g); joints.push(g); return g;
}
const body = joint(root), neck = joint(body, 0.66, 2.02), head = joint(neck, 1.4, 2.56), lamp = joint(neck, 1.215, 1.845, true), tail = joint(body, -0.92, 1.88);

// ---- shapes. The whole beast is one mesh, so that it costs one draw call. Each point carries its part (a line is inked where that
// changes), which colour of WALKER (materials.js) it has, how much lighter than its shape says it is drawn, and which joint moves it
const all = { position: [], uv: [], color: [], index: [], lit: [] };
const noise = (x, y, z) => Math.sin(x * 1.7 + y * 2.3 + 1.1) * Math.sin(y * 1.9 - z * 2.7 + 0.4) * 0.6 + Math.sin(x * 4.1 - z * 3.3 + 2) * Math.sin(y * 4.7 + z * 1.3) * 0.4;
class Shape {
  constructor(joint, colour) { this.joint = joint; this.colour = Object.keys(WALKER).indexOf(colour); }
  // part: 0 to 255. lift: how much lighter, a number or a function of the height. as: light it as if all of it faced this way
  put(points, uvs, faces, part, { lift = 0, as } = {}) {
    const o = all.position.length / 3, { x, y, z } = this.joint.origin, j = joints.indexOf(this.joint);
    for (const q of points) { all.position.push(q.x - x, q.y - y, q.z - z); all.color.push(part / 255, this.colour, lift.call ? lift(q.y) : lift, j); }
    for (const q of uvs) all.uv.push(q[0], q[1]);
    for (const f of faces) all.index.push(f[0] + o, f[1] + o, f[2] + o);
    if (as) all.lit.push([o, points.length, as]);
    return this;
  }
  // a body drawn along a line: rows of [x, y, half height, half width]. The rings are upright ovals; z: how far off the middle it runs
  loft(rows, part, { n = 18, lump = 0, z = 0, ...look } = {}) {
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
    return this.put(pts, uvs, faces, part, look);
  }
  // turned round an upright axis at x, z: rows of [radius, y] from the bottom up
  lathe(x, z, rows, part, { n = 14, ...look } = {}) {
    const pts = [], uvs = [], faces = [];
    rows.forEach(([r, y], i) => {
      for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2; pts.push(V(x + Math.cos(a) * r, y, z + Math.sin(a) * r)); uvs.push([(k / n) * r * 6, y]); }
      if (i) for (let k = 0; k < n; k++) { const q = (i - 1) * n + k, s = (i - 1) * n + ((k + 1) % n); faces.push([q, q + n, s], [s, q + n, s + n]); }
    });
    return this.put(pts, uvs, faces, part, look);
  }
  // a tapering tube through points: radius(0..1)
  tube(points, radius, part, { n = 9, steps = 6, ...look } = {}) {
    const c = new THREE.CatmullRomCurve3(points), N = (points.length - 1) * steps, pts = [], uvs = [], faces = []; let up = null;
    for (let i = 0; i <= N; i++) {
      const t = i / N, q = c.getPoint(t), d = c.getTangent(t); up = up || (Math.abs(d.y) < 0.9 ? V(0, 1) : V(1, 0)); up = up.clone().addScaledVector(d, -up.dot(d)).normalize();
      const s = d.clone().cross(up), r = radius(t);
      for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2; pts.push(q.clone().addScaledVector(up, Math.cos(a) * r).addScaledVector(s, Math.sin(a) * r)); uvs.push([t * c.getLength(), (k / n) * r * 6]); }
      if (i) for (let k = 0; k < n; k++) { const o = (i - 1) * n + k, e = (i - 1) * n + ((k + 1) % n); faces.push([o, e, o + n], [e, e + n, o + n]); }
    }
    return this.put(pts, uvs, faces, part, look);
  }
  ball(at, r, part, { s = [1, 1, 1], n = 14, lump = 0, ...look } = {}) {
    const pts = [], uvs = [], faces = [], m = n >> 1;
    for (let j = 0; j <= m; j++) for (let k = 0; k < n; k++) {
      const a = (j / m) * Math.PI, b = (k / n) * Math.PI * 2, d = V(Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b)), f = r * (1 + lump * noise(at.x * 9 + d.x * 2.2, at.y * 9 + d.y * 2.2, at.z * 9 + d.z * 2.2));
      pts.push(V(at.x + d.x * f * s[0], at.y + d.y * f * s[1], at.z + d.z * f * s[2])); uvs.push([b * r, a * r]);
      if (j) { const o = (j - 1) * n + k, e = (j - 1) * n + ((k + 1) % n); faces.push([o, e, o + n], [e, e + n, o + n]); }
    }
    return this.put(pts, uvs, faces, part, look);
  }
  // a lock of hair along a line of points: broad at the root, pointed at the tip. out: the way it lifts at each point
  strand(line, out, width, part, look) {
    const pts = [], uvs = [], faces = [], N = line.length - 1; let along = 0;
    line.forEach((q, i) => {
      const t = i / N, side = line[Math.min(N, i + 1)].clone().sub(line[Math.max(0, i - 1)]).cross(out[i]).normalize(), w = width * (i === N ? 0 : (1 - t * t * 0.75) * (0.75 + 0.5 * t));
      if (i) along += q.distanceTo(line[i - 1]);
      for (const k of [-1, 0, 1]) { pts.push(q.clone().addScaledVector(side, k * w * 0.5).addScaledVector(out[i], k ? 0 : width * 0.16 * (1 - t))); uvs.push([along, k * w * 0.5 + line[0].x]); }
      if (i) { const o = (i - 1) * 3; for (const k of [0, 1]) faces.push([o + k, o + k + 1, o + k + 3], [o + k + 1, o + k + 4, o + k + 3]); }
    });
    return this.put(pts, uvs, faces, part, look);
  }
  // a straight one, lifting off towards its tip
  lock(root, down, out, length, width, part, bend = 0, look) {
    const side = down.clone().cross(out).normalize(), line = [0, 0.2, 0.4, 0.6, 0.8, 1].map(t => root.clone().addScaledVector(down, length * t).addScaledVector(out, 0.015 + length * 0.2 * t * (1 - 0.55 * t)).addScaledVector(side, bend * t * t));
    return this.strand(line, line.map(() => out), width, part, look);
  }
}
let seed = 5;
const rnd = (a, b) => { seed = (seed * 16807) % 2147483647; return a + ((b - a) * seed) / 2147483647; };
const any = () => Math.round(rnd(0, 255));

// ---- the coat. Its locks overlap in rows, and each row is a part of its own, so that a line follows the tips of the row above. A
// lock is one flat tone, that of the body under its root: lit by its own small faces, the flank breaks up into splinters
const COAT = 79, ROW = [79, 89, 99], PALE = 0.3; // PALE: light enough to stand out against the forest
const at = (rows, x) => { let i = 1; while (i < rows.length - 1 && rows[i][0] < x) i++; const a = rows[i - 1], b = rows[i], t = THREE.MathUtils.clamp((x - a[0]) / (b[0] - a[0]), 0, 1); return a.map((v, k) => v + (b[k] - v) * t); };
// the point on a body drawn from `rows`, x along it and an angle down from its spine on side s, and the way it faces there
const skin = (rows, x, a, s) => { const [, y, h, w] = at(rows, x); return V(x, y + Math.cos(a) * h, s * Math.sin(a) * w); };
const facing = (rows, x, a, s, e = 0.06) => skin(rows, x + e, a, s).sub(skin(rows, x - e, a, s)).cross(skin(rows, x, a + e, s).sub(skin(rows, x, a - e, s))).multiplyScalar(-s).normalize();
// one lock on such a body: it lies along the flank as far as the widest part and hangs from there, so its tip covers the roots of the next row
function hair(shape, rows, x, a, s, length, width, row, sweep, bend) {
  const line = [], out = [], look = { as: facing(rows, x, a, s), lift: PALE + rnd(-0.04, 0.04) }, N = 6; let down = a, drop = 0;
  for (let i = 0; i <= N; i++) {
    const t = i / N, along = x + sweep * length * t + bend * t * t, o = facing(rows, along, Math.min(down, 1.7), s);
    line.push(skin(rows, along, down, s).addScaledVector(o, 0.015 + length * 0.17 * t * (1 - 0.4 * t)).add(V(0, -drop))); out.push(o);
    const [, , h, w] = at(rows, along); if (down < 1.65) down += length / N / Math.hypot(h * Math.sin(down), w * Math.cos(down)); else drop += length / N;
  }
  shape.strand(line, out, width, ROW[row], look);
}

// the trunk of the body, with hair hanging from its flanks and a garden on its back
const TRUNK = [[-0.95, 1.74, 0.03, 0.03], [-0.93, 1.74, 0.17, 0.14], [-0.82, 1.76, 0.31, 0.24], [-0.56, 1.80, 0.39, 0.30], [-0.2, 1.83, 0.42, 0.33], [0.14, 1.90, 0.47, 0.35], [0.44, 1.96, 0.49, 0.35], [0.7, 1.95, 0.42, 0.31], [0.88, 1.92, 0.28, 0.23], [0.97, 1.90, 0.06, 0.06]];
const coat = new Shape(body, "coat").loft(TRUNK, COAT, { n: 22, lump: 0.05, lift: PALE });
for (const s of [-1, 1]) for (const [row, angle, len, wide] of [[0, 0.9, 0.42, 0.21], [1, 1.45, 0.42, 0.18], [2, 2.0, 0.46, 0.18]])
  for (let x = -0.93; x < 0.88; x += 0.1 * rnd(0.8, 1.2)) hair(coat, TRUNK, x, angle + rnd(-0.08, 0.08), s, len * rnd(row ? 0.75 : 0.9, 1.2), wide * rnd(0.8, 1.2), row, Math.min(0, x + 0.6) * -0.5 + rnd(-0.25, 0), rnd(-0.05, 0.05));
const moss = new Shape(body, "moss"), caps = new Shape(body, "shroom"), stems = new Shape(body, "stem"), fern = new Shape(body, "sprig");
for (const [x, r, z] of [[-0.62, 0.2, 0.02], [-0.36, 0.24, -0.06], [-0.1, 0.26, 0.05], [0.18, 0.29, -0.02], [0.44, 0.3, 0.03], [0.66, 0.22, 0], [0.02, 0.2, 0.2], [0.34, 0.22, 0.22], [-0.44, 0.17, 0.18]]) { const [, y, h] = at(TRUNK, x); moss.ball(V(x, y + h * (z > 0.1 ? 0.78 : 0.93), z), r, 158, { s: [1.15, 0.5, 1], lump: 0.3 }); }
for (const [x, z, h, r] of [[0.28, 0.1, 0.34, 0.15], [0.44, 0.16, 0.2, 0.1], [0.12, 0.13, 0.17, 0.085], [-0.3, 0.08, 0.26, 0.12], [-0.44, 0.13, 0.15, 0.075], [0.5, -0.05, 0.28, 0.11]]) {
  const [, y, hh] = at(TRUNK, x), b = y + hh * 0.98, part = any();
  stems.tube([V(x, b, z), V(x + 0.02, b + h * 0.5, z), V(x, b + h, z)], t => r * (0.3 - 0.12 * t), part, { n: 7, steps: 3 });
  caps.lathe(x, z, [[0.001, b + h - r * 0.22], [r * 0.9, b + h - r * 0.3], [r, b + h - r * 0.18], [r * 0.8, b + h + r * 0.2], [r * 0.42, b + h + r * 0.42], [0.001, b + h + r * 0.5]], part, { n: 16 });
}
for (const [x, z, l] of [[-0.12, 0.08, 0.4], [0.58, 0.08, 0.34], [-0.62, 0.02, 0.36]]) { const [, y, h] = at(TRUNK, x); for (let k = 0; k < 7; k++) { const a = k * 0.9 + x * 5, d = V(Math.cos(a), 0, Math.sin(a)); fern.lock(V(x, y + h * 0.95, z), d.clone().multiplyScalar(0.62).add(V(0, 0.8)).normalize(), d.clone().multiplyScalar(-0.8).add(V(0, 0.6)).normalize(), l * rnd(0.8, 1.15), 0.085, any()); } }

// ---- neck and head
const NAPE = [[0.42, 1.98, 0.36, 0.27], [0.66, 2.06, 0.36, 0.27], [0.9, 2.2, 0.31, 0.23], [1.12, 2.36, 0.25, 0.185], [1.3, 2.49, 0.2, 0.155], [1.42, 2.56, 0.16, 0.13], [1.5, 2.6, 0.03, 0.03]];
const mane = new Shape(neck, "coat").loft(NAPE, COAT, { n: 20, lump: 0.05, lift: PALE });
for (const s of [-1, 1]) for (const [row, angle, len, from, to] of [[0, 0.55, 0.36, 0.6, 1.4], [1, 1.35, 0.38, 0.56, 1.36], [2, 2.1, 0.46, 0.6, 1.32]])
  for (let x = from; x < to; x += 0.09 * rnd(0.8, 1.2)) hair(mane, NAPE, x, angle + rnd(-0.08, 0.08), s, len * rnd(row ? 0.75 : 0.9, 1.2), rnd(0.13, 0.19), row, rnd(-0.3, -0.05), rnd(-0.04, 0.04));
const HEAD = [[1.3, 2.52, 0.03, 0.03], [1.33, 2.53, 0.12, 0.1], [1.43, 2.53, 0.165, 0.135], [1.55, 2.46, 0.17, 0.14], [1.68, 2.35, 0.135, 0.108], [1.82, 2.21, 0.1, 0.078], [1.95, 2.08, 0.088, 0.072], [2.03, 1.99, 0.075, 0.062], [2.06, 1.95, 0.02, 0.02]];
const face = new Shape(head, "face").loft(HEAD, 133, { n: 18 }), marks = new Shape(head, "mark"), horn = new Shape(head, "horn"), eyes = new Shape(head, "eye"), dark = new Shape(head, "hoof"), tufts = new Shape(head, "coat");
{ // dark marks on the pale face: a blade down the forehead, a patch round each eye that runs down the cheek, and the muzzle
  const top = (i, up, w) => { const a = HEAD[i - 1], b = HEAD[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), [x, y, h] = HEAD[i]; return [x - ((b[1] - a[1]) / l) * (h - 0.014 + up), y + ((b[0] - a[0]) / l) * (h - 0.014 + up), 0.024, w]; };
  marks.loft([top(2, 0, 0.001), top(2, 0.004, 0.03), top(3, 0.005, 0.05), top(4, 0.004, 0.026), top(5, 0.002, 0.004)], 153, { n: 10 });
  marks.loft([[1.945, 2.085, 0.02, 0.02], [1.955, 2.075, 0.094, 0.079], [2.0, 2.02, 0.09, 0.077], [2.045, 1.968, 0.079, 0.067], [2.075, 1.93, 0.03, 0.026]], 163, { n: 16 });
  for (const s of [-1, 1]) marks.loft([[1.5, 2.535, 0.002, 0.002, s * 0.1], [1.535, 2.51, 0.052, 0.05, s * 0.1], [1.6, 2.45, 0.066, 0.052, s * 0.1], [1.68, 2.365, 0.05, 0.042, s * 0.083], [1.78, 2.26, 0.028, 0.026, s * 0.069], [1.88, 2.155, 0.002, 0.002, s * 0.062]], 173, { n: 12 });
}
for (const s of [-1, 1]) {
  face.ball(V(1.56, 2.555, s * 0.105), 0.062, 133, { s: [1.25, 0.75, 0.9] }); // the brow
  eyes.ball(V(1.6, 2.462, s * 0.142), 0.036, 232, { s: [1.1, 1, 0.75], n: 14 });
  dark.ball(V(2.015, 2.035, s * 0.06), 0.022, 232, { s: [1.3, 0.8, 0.8], n: 8 }); // nostril
  tufts.lock(V(1.4, 2.53, s * 0.12), V(-0.12, -0.5, s * 0.8).normalize(), V(0.95, 0.1, 0).normalize(), 0.27, 0.12, 112, s * 0.03, { lift: PALE }); // ear, its flat side to the front
  const c = [V(1.42, 2.62, s * 0.09), V(1.36, 2.72, s * 0.24), V(1.2, 2.86, s * 0.42), V(1.06, 3.08, s * 0.5), V(1.08, 3.32, s * 0.46), V(1.24, 3.5, s * 0.38)];
  horn.tube(c, t => 0.068 * (1 - 0.86 * t ** 1.3) * (1 + 0.1 * Math.cos(t * 62)), 178 + s * 13, { n: 10, steps: 9 });
}
for (let k = 0; k < 5; k++) tufts.lock(V(1.68 + k * 0.045, 2.21 - k * 0.048, (k % 2) * 0.012), V(-0.42 + k * 0.05, -1, 0).normalize(), V(0, 0, 1), 0.2 + 0.05 * k * (4 - k) * 0.5, 0.1, 112, 0, { lift: PALE }); // beard
// a collar, and the lamp somebody hung on it
const strap = new Shape(neck, "strap"), brass = new Shape(neck, "brass");
strap.loft([[0.9, 2.14, 0.36, 0.28], [0.93, 2.16, 0.405, 0.33], [1.02, 2.225, 0.39, 0.315], [1.06, 2.255, 0.34, 0.265]], 38, { n: 24 });
brass.loft([[0.915, 2.15, 0.39, 0.315], [0.92, 2.153, 0.422, 0.345], [0.945, 2.17, 0.418, 0.342], [0.95, 2.175, 0.38, 0.31]], 51, { n: 24 }).loft([[1.005, 2.213, 0.38, 0.305], [1.01, 2.216, 0.41, 0.335], [1.035, 2.235, 0.404, 0.33], [1.04, 2.24, 0.36, 0.29]], 61, { n: 24 });
for (const s of [-1, 1]) for (const a of [1.2, 1.75, 2.3, 2.8]) brass.ball(V(0.985, 2.19, 0).add(V(-0.56 * Math.cos(a) * 0.41, 0.83 * Math.cos(a) * 0.41 - 0.045, s * Math.sin(a) * 0.36)), 0.036, 79 + Math.round(a * 26), { n: 10 });
const lantern = new Shape(lamp, "brass");
lantern.tube([V(0, 0.02), V(0, -0.12)], () => 0.014, 51, { n: 6, steps: 1 }).lathe(0, 0, [[0.03, -0.17], [0.09, -0.165], [0.06, -0.13], [0.015, -0.1]], 64).lathe(0, 0, [[0.001, -0.43], [0.02, -0.42], [0.065, -0.38], [0.085, -0.35], [0.03, -0.34]], 71);
for (let k = 0; k < 4; k++) { const c = Math.cos(k * 1.571 + 0.6), e = Math.sin(k * 1.571 + 0.6); lantern.tube([V(c * 0.06, -0.16, e * 0.06), V(c * 0.1, -0.255, e * 0.1), V(c * 0.06, -0.35, e * 0.06)], () => 0.009, 79, { n: 5, steps: 3 }); }
new Shape(lamp, "lamp").lathe(0, 0, [[0.055, -0.345], [0.088, -0.29], [0.088, -0.22], [0.055, -0.165]], 102);

// ---- tail
const brush = new Shape(tail, "coat").tube([tail.about, V(-1.08, 1.8), V(-1.17, 1.55), V(-1.16, 1.3)], t => 0.045 - 0.018 * t, COAT, { n: 8, lift: PALE });
for (let k = 0; k < 7; k++) { const a = k * 0.9, out = V(Math.cos(a), 0.1, Math.sin(a)).normalize(); brush.lock(V(-1.16, 1.36, 0), V(Math.cos(a) * 0.16, -1, Math.sin(a) * 0.16).normalize(), out, rnd(0.3, 0.42), 0.09, COAT, 0, { as: out, lift: PALE }); }

// ---- legs: two long bones each, solved from where the foot stands. Fore legs bend forwards at the knee, hind legs back at the hock
const LEGS = [[-0.62, 1, 0, -1], [0.56, 1, 0.25, 1], [-0.62, -1, 0.5, -1], [0.56, -1, 0.75, 1]].map(([x, s, phase, bend]) => { // hip x, side, when it steps, which way it bends
  const upper = 0.80, lower = 0.92, top = joint(root, 0, 0, true), shin = joint(root, 0, 0, true), part = 89 + Math.round(26 * phase), b = new Shape(shin, "coat"), lift = s > 0 ? 0.1 : -0.3; // the far pair is in shade
  new Shape(top, "coat").tube([V(0, 0.2), V(0, -0.1), V(0, -upper * 0.6), V(0, -upper)], t => (0.15 - 0.095 * Math.min(1, t * 1.25)) * Math.min(1, 0.45 + t * 2.4), part, { n: 10, steps: 4, lift: y => lift - 0.8 * THREE.MathUtils.smoothstep(y, -0.55, -0.35) }).ball(V(0, -upper), 0.075, part, { n: 12, s: [1, 1.15, 0.9], lift }); // and so are the thighs, under the belly
  b.tube([V(0, 0), V(0, -lower * 0.45), V(0, -lower * 0.92)], t => 0.05 - 0.014 * Math.sin(Math.min(1, t * 1.2) * 2.6), part, { n: 9, steps: 4, lift });
  for (let k = 0; k < 5; k++) { const c = (k / 5) * 6.283; b.lock(V(Math.cos(c) * 0.03, -lower * 0.78, Math.sin(c) * 0.03), V(Math.cos(c) * 0.3, -1, Math.sin(c) * 0.3).normalize(), V(Math.cos(c), 0.2, Math.sin(c)).normalize(), 0.17, 0.075, part, 0, { lift }); }
  new Shape(shin, "hoof").loft([[0.012, -lower + 0.09, 0.045, 0.045], [0.02, -lower + 0.05, 0.062, 0.058], [0.035, -lower - 0.035, 0.088, 0.075], [0.035, -lower - 0.04, 0.005, 0.005]], 133, { n: 12 });
  return { x, s, phase, bend, upper, lower, top, shin };
});

function build() {
  const g = new THREE.BufferGeometry().setIndex(all.index);
  for (const [name, size] of [["position", 3], ["uv", 2], ["color", 4]]) g.setAttribute(name, new THREE.Float32BufferAttribute(all[name], size));
  g.computeVertexNormals();
  for (const [from, count, way] of all.lit) for (let k = from; k < from + count; k++) g.attributes.normal.setXYZ(k, way.x, way.y, way.z);
  const m = mat("o_walker");
  m.defines = { ...m.defines, WALKER: joints.length, HUES: Object.keys(WALKER).length };
  Object.assign(m.uniforms, { joints: { value: joints.map(j => j.matrixWorld) }, hues: { value: Object.values(WALKER).map(c => new THREE.Color(c)) } });
  return Object.assign(new THREE.Mesh(g, m), { renderOrder: 5, frustumCulled: false, visible: false }); // with the rest of the forest
}
export const walker = build();
root.scale.setScalar(SIZE);

// ---- the ground, felt out once when the room has loaded
const LANE = 0.17 * SIZE, STEPS = 90, ground = [[], []];
export function settle(mesh) {
  const at = [], q = V(0, 0), { index, attributes } = mesh.geometry, X = [], Y = [], Z = [];
  for (const k of [0, 1]) for (let i = 0; i <= STEPS; i++) { const p = curve.getPointAt(i / STEPS), d = curve.getTangentAt(i / STEPS), f = k ? LANE : -LANE; at.push([p.x - d.z * f, p.z + d.x * f, -Infinity]); }
  for (let i = 0; i < attributes.position.count; i++) { q.fromBufferAttribute(attributes.position, i).applyMatrix4(mesh.matrixWorld); X.push(q.x); Y.push(q.y); Z.push(q.z); }
  // every triangle against the few points it could lie over: a ray for each point took half a second
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i), b = index.getX(i + 1), c = index.getX(i + 2), x0 = Math.min(X[a], X[b], X[c]), x1 = Math.max(X[a], X[b], X[c]), z0 = Math.min(Z[a], Z[b], Z[c]), z1 = Math.max(Z[a], Z[b], Z[c]);
    if (z1 < -11 || z0 > -7) continue; // nowhere near the path
    const ux = X[b] - X[a], uz = Z[b] - Z[a], vx = X[c] - X[a], vz = Z[c] - Z[a], area = ux * vz - uz * vx;
    if (area) for (const p of at) {
      if (p[0] < x0 || p[0] > x1 || p[1] < z0 || p[1] > z1) continue;
      const wx = p[0] - X[a], wz = p[1] - Z[a], u = (wx * vz - wz * vx) / area, v = (ux * wz - uz * wx) / area;
      if (u >= -1e-6 && v >= -1e-6 && u + v <= 1.000001) p[2] = Math.max(p[2], Y[a] + u * (Y[b] - Y[a]) + v * (Y[c] - Y[a]));
    }
  }
  at.forEach((p, i) => ground[i > STEPS ? 1 : 0].push(p[2] > -Infinity ? p[2] : 0));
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
const _hip = V(0, 0), _foot = V(0, 0), _d = V(0, 0), _f = V(0, 0), _q = new THREE.Quaternion(), DOWNWARD = V(0, -1), _lamp = V(0, 0);
// is it going by where colophon can see it? That view stands still by day, and is drawn only for this (main.js)
export const passing = time => { const t = (time - FIRST) % EVERY; return t > SEEN[0] && t < SEEN[1]; };
let met = false; // the first frame, behind the loading cover, has him in it whatever the time, or the card would stall when he walks on
export function walk(time) {
  const t = ((time - FIRST) % EVERY + EVERY) % EVERY, [s, still] = gone(t);
  walker.visible = !met || (time >= FIRST && s < LENGTH); met = true;
  shared.carried.value.w = walker.visible ? 1 : 0;
  if (!walker.visible) return;
  const u = Math.min(1, s / LENGTH), p = curve.getPointAt(u), d = curve.getTangentAt(u), beat = ((s - HALT) / STRIDE) * Math.PI * 2, go = 1 - still;
  root.position.copy(p).setY(0); root.rotation.y = Math.atan2(-d.z, d.x);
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
  root.updateMatrixWorld(true); _lamp.setFromMatrixPosition(lamp.matrixWorld); shared.carried.value.set(_lamp.x, _lamp.y - 0.28 * SIZE, _lamp.z, 1);
}
