// node tools/flies.mjs [--root version] [--visits 8] [--fast|--gpu] : do the fireflies keep clear of the beast outside? Goes through
// its first visits (site/visit.js), four moments a second. Where every firefly is, and how bright, comes out of the shader that draws
// them (flyVert, by transform feedback), and is held against the beast's own mesh as seen from home, about and colophon. For after a
// change to the beast's shape, path or times, or to where the fireflies live and how they make way. Where each one is depends on the
// second, so one visit says little about the next. All should be none, and the nearest no nearer than about 20 cm, or its coat cuts
// into their glow
import { launch, option } from "./browser.mjs";
import { serve } from "./site.mjs";

const visits = +option("--visits", 8), site = await serve(option("--root")), browser = await launch();
try {
  const page = await browser.newPage({ viewport: { width: 400, height: 225 }, colorScheme: "dark" });
  page.on("pageerror", e => console.log("PAGEERROR", e.message));
  await page.goto(`${site.url}?still&ss=1`);
  await page.waitForFunction("window.READY", null, { timeout: 240000 });
  for (const line of await page.evaluate(follow, visits)) console.log(line);
} finally {
  await browser.close();
  site.close();
}

// in the page
async function follow(visits) {
  const THREE = await import("three"), { inkPass } = await import("./stage.js"), { walker } = await import("./walker.js"), { animate } = await import("./extras.js");
  const { STATIONS } = await import("./stations.js"), { shared } = await import("./stage.js"), { FIRST, EVERY } = await import("./visit.js"), { P } = await import("./common.js");
  const flies = inkPass.children.find(m => m.geometry?.attributes.fly);
  if (!flies) return ["no fireflies in this version"];
  const STEP = 0.25, LIT = 0.15, BODY = 1.3; // seconds; how bright counts; metres: what is lower is legs, and may have lights in front
  const EYES = { home: CABIN.places.home.eye, about: P(...STATIONS.about.eye), colophon: P(...STATIONS.colophon.eye) };

  // ---- the shader's own answer to where each fly is, and how bright: [x, y, z, on]
  const gl = document.createElement("canvas").getContext("webgl2"), { geometry, material } = flies, count = geometry.attributes.position.count, prog = gl.createProgram();
  const add = (type, body) => { const s = gl.createShader(type); gl.shaderSource(s, `#version 300 es\nprecision highp float;\n${body}`); gl.compileShader(s); gl.attachShader(prog, s); };
  add(gl.VERTEX_SHADER, `in vec3 position; in vec2 uv;\n${material.vertexShader}`);
  add(gl.FRAGMENT_SHADER, "out vec4 o; void main(){ o=vec4(1.); }");
  gl.transformFeedbackVaryings(prog, ["vF"], gl.INTERLEAVED_ATTRIBS);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return [gl.getProgramInfoLog(prog)];
  gl.useProgram(prog);
  const each = (what, one, f) => { for (let i = 0; i < gl.getProgramParameter(prog, what); i++) f(one.call(gl, prog, i)); };
  each(gl.ACTIVE_ATTRIBUTES, gl.getActiveAttrib, ({ name }) => {
    const { array, itemSize } = geometry.attributes[name] ?? {}, at = gl.getAttribLocation(prog, name);
    if (!array) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, array, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, itemSize, gl.FLOAT, false, 0, 0);
  });
  const got = new Float32Array(count * 4), unit = new THREE.Matrix4().elements;
  gl.bindBuffer(gl.ARRAY_BUFFER, null);
  gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, gl.createBuffer());
  gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER, got.byteLength, gl.STREAM_READ);
  gl.enable(gl.RASTERIZER_DISCARD);
  function seenFrom(eye) {
    each(gl.ACTIVE_UNIFORMS, gl.getActiveUniform, ({ name }) => {
      const at = gl.getUniformLocation(prog, name), v = name === "eye" ? eye : name === "night" ? 1 : material.uniforms[name].value;
      if (v.isMatrix4) gl.uniformMatrix4fv(at, false, unit); // no camera: places in the world
      else if (v.isVector4) gl.uniform4f(at, ...v);
      else if (v.isVector3) gl.uniform3f(at, ...v);
      else gl.uniform1f(at, v);
    });
    gl.beginTransformFeedback(gl.POINTS);
    gl.drawArrays(gl.POINTS, 0, count);
    gl.endTransformFeedback();
    gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER, 0, got);
    return Array.from({ length: count / 4 }, (_, i) => got.slice(i * 16, i * 16 + 4)); // the first corner of each
  }

  // ---- the beast's points as it stands at this moment, and how near a place is to its skin
  const { position, color } = walker.geometry.attributes, index = walker.geometry.index.array, joints = walker.material.uniforms.joints.value;
  const at = Array.from({ length: position.count }, () => new THREE.Vector3()), face = new THREE.Triangle(), q = new THREE.Vector3(), near = new THREE.Vector3();
  const pose = () => at.forEach((p, i) => p.fromBufferAttribute(position, i).applyMatrix4(joints[Math.round(color.getW(i))]));
  function gap(to, best) {
    for (let i = 0; i < index.length; i += 3) {
      const a = at[index[i]];
      if (Math.abs(a.x - to.x) > best + 0.6 || Math.abs(a.y - to.y) > best + 0.6 || Math.abs(a.z - to.z) > best + 0.6) continue; // no face is longer
      best = Math.min(best, face.set(a, at[index[i + 1]], at[index[i + 2]]).closestPointToPoint(to, near).distanceTo(to));
    }
    return best;
  }

  const inside = {}, before = {};
  let least = 9;
  for (let visit = 0; visit < visits; visit++) for (let t = 0; t < 32; t += STEP) {
    shared.time.value = FIRST + visit * EVERY + t;
    animate(shared.time.value);
    if (!walker.visible) continue;
    pose();
    for (const [view, eye] of Object.entries(EYES)) {
      const flat = at.map(p => { const z = eye.z - p.z; return [(p.x - eye.x) / z, (p.y - eye.y) / z, 1 / z]; }); // as a picture sees it
      seenFrom(eye).forEach(([x, y, z, on], i) => {
        if (on < LIT) return;
        const far = eye.z - z, u = (x - eye.x) / far, v = (y - eye.y) / far;
        if (Math.hypot(eye.x + u * (eye.z + 3.2) - 0.35, eye.y + v * (eye.z + 3.2) - 2) > 1.5) return; // not through the window
        least = gap(q.set(x, y, z), least);
        let nearer = 0, farther = 0, body = false;
        for (let k = 0; k < index.length; k += 3) {
          const a = flat[index[k]], b = flat[index[k + 1]], c = flat[index[k + 2]], ax = a[0] - u, ay = a[1] - v, bx = b[0] - u, by = b[1] - v, cx = c[0] - u, cy = c[1] - v;
          const A = bx * cy - cx * by, B = cx * ay - ax * cy, C = ax * by - bx * ay, sum = A + B + C;
          if (!sum || (A < 0 || B < 0 || C < 0) && (A > 0 || B > 0 || C > 0)) continue;
          const hit = sum / (A * a[2] + B * b[2] + C * c[2]);
          if (hit < far) nearer++;
          else { farther++; body ||= eye.y + v * hit > BODY; }
        }
        const list = nearer && farther ? inside : farther && body ? before : null;
        if (list) ((list[view] ??= {})[i] ??= { lasts: 0, from: `${t} s into visit ${visit + 1}` }).lasts += STEP;
      });
    }
  }
  const tell = list => (list ? `${Object.keys(list).length} (${Object.entries(list).map(([i, { lasts, from }]) => `#${i} for ${lasts} s, from ${from}`).join("; ")})` : "none");
  return [...Object.keys(EYES).map(view => `${view.padEnd(9)} shining inside the beast: ${tell(inside[view])}; in front of its body: ${tell(before[view])}`), `the nearest came to ${(least * 100).toFixed(0)} cm of its coat, in ${visits} visit${visits > 1 ? "s" : ""}`];
}
