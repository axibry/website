// The parts of the scene that aren't in the model: the sky, the projector's orrery and the kettle's steam.
import * as THREE from "three";
import { P } from "./common.js";
import { scene, shared, mat } from "./stage.js";
import { frag, skyFrag } from "./shaders.js";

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

// ---- steam: a flat inked ribbon that curls up from the spout of the kettle on the table
export const steam = new THREE.Mesh(
  plain(new THREE.PlaneGeometry(1, 1, 3, 40)),
  new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    defines: { KIND: 6, OUTSIDE: 0, IS_SKY: 0 },
    side: THREE.DoubleSide,
    fragmentShader: frag,
    vertexShader: `invariant gl_Position; in vec4 color; out vec3 vP,vN,vV,vL; out vec2 vUv; out vec4 vC; uniform float time,ht;
      void main(){
        float t=uv.y;
        float x=sin(t*7.-time*1.3)*.10*t+sin(t*13.-time*2.)*.03*t;
        float w=.006+.045*sin(min(1.,t*1.05)*3.1416)*(.6+.4*sin(t*9.-time*1.6));
        vec4 v=viewMatrix*modelMatrix*vec4(0.,t*ht,0.,1.);
        v.x+=x+position.x*w*2.;
        vP=vL=vec3(0.); vN=vec3(0.,0.,1.); vUv=uv; vC=color; vV=v.xyz;
        gl_Position=projectionMatrix*v;
      }`,
    uniforms: {
      ...shared,
      base: { value: new THREE.Vector3(0.98, 0.95, 0.88) },
      kind: { value: 6 },
      jit: { value: 0 },
      outside: { value: 0 },
      sky: { value: 0 },
      gleam: { value: -1 }, // dimmer at night
      lineW: { value: 0.6 },
      seed: { value: 250 / 255 },
      tex: { value: null },
      ht: { value: 0.75 },
    },
  }),
);
steam.position.copy(P(1.528, -0.476, 0.695));
steam.frustumCulled = false;
scene.add(steam);

export function animate(t) {
  if (moon) moveMoon();
  for (const [spin, speed] of orbits) spin.rotation.z = (t + 9) * speed;
  orrery.rotation.y = t * 0.15;
  orrery.position.y = FLOAT + Math.sin(t) * 0.015;
}
