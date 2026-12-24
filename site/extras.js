// The parts of the scene that aren't in the model: the sky, the projector's orrery, and smoke from the censer and the kettle.
import * as THREE from "three";
import { P } from "./common.js";
import { cam, scene, shared, mat, ink, inkPass } from "./stage.js";
import { skyFrag, smokeVert, smokeFrag } from "./shaders.js";
import { walker, walk } from "./walker.js";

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
    uniforms: { night: shared.night, time: shared.time, moonAt: { value: new THREE.Vector3() } },
  }),
);
sky.renderOrder = 10; // draw last so opaque room geometry rejects >90% of sky pixels via Early-Z
scene.add(sky);

// ---- the moon: small and pale in the day sky. At night it is larger, and stands where the window has a gap in the trees
const MOON = { day: P(-4.5, 95, 16.5), night: P(-3.2, 95, 9.4), grown: 1.6 }; // day is where scene/props.py puts it
let moon = null;
export function hangMoon(mesh) { moon = mesh; }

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

export function animate(t) {
  if (moon) moveMoon();
  walk(t);
  for (const [spin, speed] of orbits) spin.rotation.z = (t + 9) * speed;
  orrery.rotation.y = t * 0.15;
  orrery.position.y = FLOAT + Math.sin(t) * 0.015;
}
