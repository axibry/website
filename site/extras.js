// The parts of the scene that aren't in the model: the sky, the projector's orrery, smoke from the censer and the kettle, and
// the fireflies outside.
import * as THREE from "three";
import { P } from "./common.js";
import { cam, scene, shared, mat, ink, inkPass } from "./stage.js";
import { skyFrag, smokeVert, smokeFrag, flyVert, flyFrag } from "./shaders.js";
import { STATIONS } from "./stations.js";
import { walker, walk } from "./walker.js";
import { tonight } from "./moon.js";
import { FIRST, EVERY, LENGTH, curve, along, gone } from "./visit.js";

scene.add(walker);

// The model's vertex colours carry part id, tint and baked shadow; shapes made here need them too
function plain(geometry) {
  const c = new Float32Array(geometry.attributes.position.count * 4);
  for (let i = 0; i < c.length; i += 4) c.set([0.37, 0.5, 1, 1], i);
  geometry.setAttribute("color", new THREE.BufferAttribute(c, 4));
  return geometry;
}

// ---- sky
export const sky = new THREE.Mesh(
  new THREE.SphereGeometry(150, 32, 24),
  new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: `out vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,
    fragmentShader: skyFrag,
    uniforms: { night: shared.night, time: shared.time, moonAt: { value: new THREE.Vector3() }, moonSun: shared.moonSun, starCfg: shared.starCfg },
  }),
);
sky.renderOrder = 10; // draw last so opaque room geometry rejects >90% of sky pixels via Early-Z
scene.add(sky);

// ---- the moon: small and pale in the day sky. At night it is larger, and stands where the window has a gap in the trees
const MOON = { day: P(-4.5, 95, 16.5), night: P(-3.2, 95, 9.4), grown: 1.6 }; // day is where scene/props.py puts it
let moon = null;
export function hangMoon(mesh) { moon = mesh; }

// The sun goes round behind the moon at new and behind us at full. It lights the right side as the moon waxes (northern
// hemisphere), tilted slightly from below as after sunset. w holds the illuminated fraction (0..1)
const away = new THREE.Vector3(), right = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), LEAN = 0.35;
function lightMoon() {
  const turn = tonight() * 2 * Math.PI, to = shared.moonSun.value;
  away.copy(MOON.night).sub(cam.position).normalize();
  right.crossVectors(away, UP).normalize().applyAxisAngle(away, LEAN * Math.sign(Math.sin(turn)));
  away.multiplyScalar(Math.cos(turn)).addScaledVector(right, Math.sin(turn));
  to.set(away.x, away.y, away.z, 0.5 - 0.5 * Math.cos(turn));
}

function moveMoon() {
  const n = shared.night.value, size = 1 + (MOON.grown - 1) * n, at = sky.material.uniforms.moonAt.value;
  at.lerpVectors(MOON.day, MOON.night, n);
  moon.scale.setScalar(size);
  moon.position.copy(at).addScaledVector(MOON.day, -size);
}

// ---- the projector on the table: a small orrery of light
const FLOAT = 0.95; // its height above the floor
const orrery = new THREE.Group();
const orbits = []; // [group to spin, speed]
{
  // the projector dish sits at (-.12, .12) on the table, which is turned by -.12 and centred on (.75, -.75)
  const a = -0.12, dx = -0.12, dy = 0.12;
  orrery.position.copy(P(dx * Math.cos(a) - dy * Math.sin(a) + 0.75, dx * Math.sin(a) + dy * Math.cos(a) - 0.75, FLOAT));

  const glow = (geometry, material, lineWidth) => {
    const mesh = new THREE.Mesh(plain(geometry), mat(material));
    mesh.material.uniforms.lineW.value = lineWidth;
    return mesh;
  };
  orrery.add(glow(new THREE.IcosahedronGeometry(0.075, 1), "glowwarm", 0.6));

  // radius, speed, tilt, ring colour, planet colour, planet size (the speeds also time the chimes: ORBITS in sound.js)
  const RINGS = [
    [0.15, 0.9, 0.4, "glowcyan", "glowpink", 0.022],
    [0.22, -0.6, -0.5, "glowpink", "glowwarm", 0.03],
    [0.29, 0.4, 0.9, "glowcyan", "glowpink", 0.026],
  ];
  for (const [radius, speed, tilt, ringColour, planetColour, size] of RINGS) {
    const orbit = new THREE.Group(), spin = new THREE.Group();
    const ring = glow(new THREE.TorusGeometry(radius, 0.0065, 6, 64), ringColour, 0);
    const planet = glow(new THREE.SphereGeometry(size, 14, 10), planetColour, 0.6);
    planet.position.x = radius;
    orbit.rotation.x = tilt;
    spin.add(planet);
    orbit.add(ring, spin);
    orrery.add(orbit);
    orbits.push([spin, speed]);
  }
  scene.add(orrery);
}

// ---- smoke: from the censer over the bed, and from the spout of the kettle on the table. It is drawn with the ink pass,
// over the finished picture (smokeVert and smokeFrag). Both plumes go where warm air goes: up, and towards the ridge
const SMOKE = [
  // out of the slit in the censer: in front of the bunting, under the purlin and up behind the front beam
  { size: 1, climb: 0.13, apart: 0.06, path: [[-2.555, -0.29, 2.41], [-2.545, -0.32, 2.49], [-2.5, -0.46, 2.63], [-2.38, -0.58, 2.78], [-2.15, -0.66, 2.9], [-1.85, -0.72, 2.99], [-1.55, -0.76, 3.1], [-1.25, -0.8, 3.26], [-0.95, -0.82, 3.46], [-0.65, -0.82, 3.68]] },
  { size: 0.7, climb: 0.17, apart: 0, path: [[1.515, -0.473, 0.67], [1.55, -0.49, 0.82], [1.53, -0.51, 1.0], [1.47, -0.53, 1.22], [1.38, -0.55, 1.46], [1.27, -0.57, 1.7], [1.15, -0.58, 1.95]] },
];
{
  const STEPS = 96, data = { position: [], along: [], whole: [], uv: [], plume: [] }, index = [];
  for (const { size, climb, apart, path } of SMOKE) {
    const points = path.map(p => P(...p)), curve = new THREE.CatmullRomCurve3(points), whole = points.at(-1).clone().sub(points[0]);
    for (let i = 0; i <= STEPS; i++) {
      const n = data.uv.length / 2;
      for (const side of [-1, 1]) {
        data.position.push(...curve.getPointAt(i / STEPS));
        data.along.push(...curve.getTangentAt(i / STEPS));
        data.whole.push(...whole);
        data.uv.push(side, i / STEPS);
        data.plume.push(size, curve.getLength() / size, apart, climb);
      }
      if (i < STEPS) index.push(n, n + 1, n + 3, n, n + 3, n + 2);
    }
  }
  const geometry = new THREE.BufferGeometry().setIndex(index), corners = data.uv.length / 2;
  for (const name in data) geometry.setAttribute(name, new THREE.Float32BufferAttribute(data[name], data[name].length / corners));
  const smoke = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    side: THREE.DoubleSide,
    transparent: true, // so it comes after the picture it is painted on
    depthTest: false, // the pass has no depth of its own: the shader looks it up
    depthWrite: false,
    vertexShader: smokeVert,
    fragmentShader: smokeFrag,
    uniforms: { time: shared.time, night: shared.night, px: shared.px, tN: ink.tN, view: { value: cam.matrixWorldInverse }, proj: { value: cam.projectionMatrix } },
  }));
  smoke.frustumCulled = false;
  inkPass.add(smoke);
}

// ---- fireflies between the trees, after dark. Each climbs a little as it lights up, and sinks back once it is out. Like the smoke
// they are drawn over the finished picture (flyVert and flyFrag), or their glow couldn't be seen through
const FLIES = 72;
const flies = (() => {
  let seed = 11;
  const rnd = (a, b) => { seed = (seed * 16807) % 2147483647; return a + ((b - a) * seed) / 2147483647; };
  // half of them live where the home view (view.js) sees them through the window, half where About does
  const EYES = [STATIONS.about.eye, [-0.1, -5, 1.75]];
  const shown = (x, y, z, [ex, ey, ez]) => { const k = (3.2 - ey) / (y - ey); return Math.hypot(ex + (x - ex) * k - 0.35, ez + (z - ez) * k - 2) < 1.45; };
  const data = { position: [], uv: [], fly: [], side: [] }, index = [], path = curve.getSpacedPoints(200);
  for (let i = 0; i < FLIES; i++) {
    let x, y, z, up;
    do { // over the path and the ferns either side of it, most of them near and low. The ground climbs away from the path (outside() in props.py)
      y = 4.1 + 9.5 * rnd(0, 1) ** 1.4;
      const off = rnd(-1, 1) * (1 + 0.3 * y);
      x = 0.35 + 1.2 * Math.sin(y * 0.35) + off;
      up = 0.22 + 2.7 * rnd(0, 1) ** 1.9;
      z = -0.3 + Math.max(0, Math.abs(off) - 1.1) * 0.22 + up;
    } while (!shown(x, y, z, EYES[i % 2]));
    const at = P(x, y, z), fly = [rnd(3.6, 6.5), rnd(0, 1), rnd(0.8, 1.25), up < 0.55 ? 1 : 0]; // see flyVert
    const side = at.z > path.find(p => p.x > at.x).z ? 1 : -1; // of the beast's path: 1 is the window's. It makes way to that side
    for (const corner of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { data.position.push(...at); data.uv.push(...corner); data.fly.push(...fly); data.side.push(side); }
    index.push(...[0, 1, 2, 0, 2, 3].map(k => i * 4 + k));
  }
  const geometry = new THREE.BufferGeometry().setIndex(index);
  for (const name in data) geometry.setAttribute(name, new THREE.Float32BufferAttribute(data[name], data[name].length / (FLIES * 4)));
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    transparent: true,
    premultipliedAlpha: true, // the glow covers what is behind it, and the light it throws is added on top
    depthTest: false, // as for the smoke
    depthWrite: false,
    vertexShader: flyVert,
    fragmentShader: flyFrag,
    uniforms: { time: shared.time, night: shared.night, tC: ink.tC, tN: ink.tN, tI: ink.tI, view: { value: cam.matrixWorldInverse }, proj: { value: cam.projectionMatrix }, beast: { value: new THREE.Vector4() }, eye: { value: cam.position } },
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = -1; // the smoke is nearer
  inkPass.add(mesh);
  return mesh;
})();
// where the beast is, and which way it heads, for them to make way: from 12 s before it sets out, so that the first ones have the time.
// Before its first visit it is as far off as it has yet to walk
function warn(time) {
  const t = time - FIRST, [s] = gone(t < 0 ? t : ((t + 12) % EVERY) - 12), at = along(s), way = curve.getTangentAt(THREE.MathUtils.clamp(s / LENGTH, 0, 1));
  flies.material.uniforms.beast.value.set(at.x, at.z, way.x, way.z);
}
let met = false; // drawn once behind the loading cover, by day too, so that nothing is left to set up when night falls

export function animate(t) {
  if (moon) { moveMoon(); lightMoon(); }
  flies.visible = !met || shared.night.value > 0;
  met = true;
  if (flies.visible) warn(t);
  walk(t);
  for (const [spin, speed] of orbits) spin.rotation.z = (t + 9) * speed;
  orrery.rotation.y = t * 0.15;
  orrery.position.y = FLOAT + Math.sin(t) * 0.015;
}
