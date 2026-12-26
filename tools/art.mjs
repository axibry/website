// node tools/art.mjs [name,name] [--gpu] : makes all the committed cabin images in one run (site/assets/og.jpg, load-window*.webp, and basic.html's art in site/assets/). Run it again when the room changes.
//   og      site/assets/og.jpg (1200x675), the home view with the HUD visible
//   cabin   cabin-<width>.webp, the wide picture at the top of basic.html: home with the HUD hidden, trimmed above and below
//   about projects writing links colophon   pic-<name>-<width>.webp, the picture above each section
//   Each of cabin and pic-* is made twice: by day, and as <name>-<width>-night for dark mode. Make them without --gpu: the
//   graphics card's banner of 18 Dec 2026 came out visibly softer than SwiftShader's
//   trim    trim-<name>.webp, the woven bands, made from the patterns in site/textures.js
//   load    load-window*.webp, the animated & reduced-motion loading vignette (uses ffmpeg)
// With names it makes only those (e.g. `node tools/art.mjs og` or `node tools/art.mjs about,trim`). Everything takes ~7 minutes without a GPU (basic.html's banner and section pictures 6: each is rendered at 4x the pixels of a home shot), trim a few seconds; --gpu renders on the graphics card (browser.mjs)
import { launch, argv } from "./browser.mjs";
import { execFileSync } from "child_process";
import http from "http";
import fs from "fs";
import os from "os";
import path from "path";

// Camera positions are Blender's, as in site/stations.js. tools/content.mjs has the finished widths and heights too.
// basic.html's pictures are photographed at twice the pixel density, supersampled 4x, then shrunk to each width: at 80 and
// 1600 px wide at most they looked compressed, the hatching and grain smeared, and enlarged on most screens
const SHARP = { dpr: 2, ss: 4 }, QUALITY = 0.9;
const CABIN = { view: [1600, 900], crop: [0, 110, 1600, 640], widths: [2400, 1600, 800] };
// Each section's picture is a strip of a 1300x800 view; top is where the strip starts, in pixels. Shown at most 49rem wide
const VIEW = [1300, 800], STRIP = 430, WIDTHS = [1600, 800];
const PICTURES = {
  about:    { eye: [-0.1, 0.35, 1.45],  at: [-0.72, 2.8, 1.13],  top: 92 },  // the cats at the window
  projects: { eye: [0.55, -1.75, 1.25], at: [0.62, -0.6, 0.5],   top: 215 }, // tea and charts
  writing:  { eye: [-1.9, 1.0, 1.4],    at: [-2.62, 2.9, 1.12],  top: 170 }, // the terminal
  links:    { eye: [-2.3, -0.9, 1.35],  at: [-4.0, 0.1, 0.95],   top: 150 }, // the bed
  colophon: { eye: [1.15, 0.95, 1.1],   at: [1.98, 2.4, 0.75],   top: 200 }, // the robot
};

const OG = { view: [1600, 900], width: 1200, quality: 0.88 };
const LOAD = {
  name: "load-window",
  eye: [0.35, -1.25, 2.0],
  at: [0.35, 3.12, 2.0],
  fov: 44.5,
  size: 320,
  fps: 3,
  times: Array.from({ length: 8 }, (_, i) => 3.2 + 1.4 * Math.sin((i / 8) * 2 * Math.PI)),
  // By night it has fireflies of its own. Three frames a second suit what hardly moves, as the trees, and what changes at once and then
  // rests. They don't suit a slow drift or fade: with the room's fireflies, of which about 18 came on or went out at every step while
  // the others climbed, it looked like a film with most of its frames missing. So here at most two change at a time, far apart.
  // Where each one is (Blender's metres), its size, 1 if it lights the ground, and what it does in the 8 frames: 0 out, 1 a point, 2 aglow
  flies: [
    [-1.55, 6.54, 0.60, 1.11, 0, "22222222"],
    [-1.49, 9.13, 1.13, 0.94, 0, "11111222"],
    [-0.60, 6.14, 2.33, 0.93, 0, "22111122"],
    [-0.63, 7.98, 1.11, 0.94, 0, "11111111"],
    [-0.42, 10.56, 0.22, 0.95, 1, "11111111"],
    [-0.19, 8.13, 1.89, 1.25, 0, "22221111"],
    [0.51, 7.03, 0.47, 1.12, 0, "12222111"],
    [1.15, 8.54, 0.56, 1.16, 0, "11122221"],
    [1.04, 3.87, 2.49, 1.06, 0, "22222222"],
    [2.09, 10.86, 2.19, 0.99, 0, "11111111"],
    [1.66, 7.10, 0.01, 1.06, 1, "11111111"],
    [1.54, 5.48, 1.87, 1.19, 0, "21111122"],
    [2.09, 7.46, 0.54, 1.15, 0, "11111111"],
    [1.93, 5.11, 2.32, 1.18, 0, "22211112"],
  ],
  // flyVert (site/shaders.js) without the flight. fly: how bright it is, a number of its own, its size, and whether it lights the ground
  flyVert: `in vec4 fly; out vec2 vQ; flat out vec4 vF,vK; uniform mat4 view,proj;
void main(){ vec4 v=view*vec4(position,1.); float size=fly.z*(.0095-.0017*v.z),reach=fly.x>0.?mix(size*7.2,.6,fly.w):0.;
 vF=vec4(v.xyz,fly.x); vK=vec4(size,fly.y,reach,1.); v.xy+=uv*reach; vQ=v.xy; gl_Position=proj*v; }`,
};
const all = ["og", "cabin", ...Object.keys(PICTURES), "trim", "load"];
const wanted = argv[2]?.split(",") ?? all;
const unknown = wanted.filter(name => !all.includes(name));
if (unknown.length) {
  console.error(`Unknown: ${unknown.join(", ")}. Choose from ${all.join(", ")}`);
  process.exit(1);
}

const ROOT = path.resolve(import.meta.dirname, "..");
const SITE = path.join(ROOT, "site");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".glb": "model/gltf-binary", ".woff2": "font/woff2", ".wasm": "application/wasm", ".svg": "image/svg+xml", ".webp": "image/webp" };
const BLANK = `<!DOCTYPE html><script type="importmap">{"imports":{"three":"./vendor/three.module.js"}}</script>`;

const server = http.createServer((req, res) => {
  const name = decodeURIComponent(req.url.split("?")[0]);
  if (name === "/blank") {
    res.writeHead(200, { "content-type": "text/html" });
    res.end(BLANK);
    return;
  }
  const file = path.join(SITE, path.normalize(name).replace(/\/$/, "/index.html"));
  fs.readFile(file, (err, body) => {
    res.writeHead(err ? 404 : 200, { "content-type": TYPES[path.extname(file)] || "application/octet-stream" });
    res.end(body);
  });
}).listen(0, "127.0.0.1");
await new Promise(ready => server.once("listening", ready));
const url = `http://127.0.0.1:${server.address().port}/`;

const browser = await launch();
const desk = await browser.newPage(); // shrinks, draws and encodes, so nothing else needs installing
desk.on("pageerror", e => console.error("PAGEERROR", e.message));

function saveFile(file, buf) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, buf);
  console.log(path.relative(process.cwd(), file), Math.round(fs.statSync(file).size / 1000), "KB");
}
const save = (name, base64, ext = "webp") => saveFile(path.join(SITE, "assets", `${name}.${ext}`), Buffer.from(base64, "base64"));

// A page with the room in it, kept for every picture of one theme (optionally hiding the HUD): loading the room takes ~13 s
// without a GPU, and a page per picture spent 2 1/2 of art.mjs's 14 1/2 minutes on it. It opens small: its first still is never used
async function room(night, { hideHud = true, dpr = 1, ss = 2 } = {}) {
  const page = await browser.newPage({ viewport: { width: 160, height: 90 }, deviceScaleFactor: dpr, colorScheme: night ? "dark" : "light" });
  page.on("pageerror", e => console.error("PAGEERROR", e.message));
  if (hideHud) { // unseen but in its place: the camera leaves room for it (view.js), and the crops above are cut to that
    await page.addInitScript(() => addEventListener("DOMContentLoaded", () => {
      document.head.insertAdjacentHTML("beforeend", "<style>#hud,#hud *{visibility:hidden!important}</style>");
    }));
  }
  await page.goto(`${url}?still&ss=${ss}`);
  await page.waitForFunction("window.READY", null, { timeout: 240000 });
  return page;
}

// a still of the room as a PNG buffer, from home or from eye looking at at (optionally clipped, in CSS pixels; at dpr 2 the
// PNG is twice as wide). The page draws it once (CABIN.shoot in main.js)
async function photograph(page, [width, height], clip, eye, at) {
  const now = page.viewportSize();
  if (now.width !== width || now.height !== height) { // the page resizes its canvas when it hears of it, which wipes it
    await page.evaluate(() => { window.resized = new Promise(r => addEventListener("resize", () => r(), { once: true })); });
    await page.setViewportSize({ width, height });
    await page.evaluate(() => window.resized);
  }
  await page.evaluate(([eye, at]) => CABIN.shoot(eye, at), [eye, at]);
  await page.evaluate(async () => { // the HUD, where it shows: its fonts loaded and nothing on its way in
    await document.fonts.ready;
    const ending = document.getAnimations().filter(a => a.effect?.getComputedTiming().endTime !== Infinity);
    await Promise.all(ending.map(a => a.finished.catch(() => {})));
  });
  const opts = { timeout: 240000 };
  if (clip) opts.clip = { x: clip[0], y: clip[1], width: clip[2], height: clip[3] };
  return page.screenshot(opts);
}

// willReadFrequently keeps the canvas on the CPU. Without it, Chrome now and then scales a picture by another method, and
// it comes out a few levels off all over, from the same screenshot
const shrink = (png, width, quality, mime = "image/webp") => desk.evaluate(async ([b64, width, quality, mime]) => {
  const img = new Image();
  img.src = `data:image/png;base64,${b64}`;
  await img.decode();
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = Math.round((img.height * width) / img.width);
  const g = canvas.getContext("2d", { willReadFrequently: true });
  g.imageSmoothingQuality = "high";
  g.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL(mime, quality).split(",")[1];
}, [png.toString("base64"), width, quality, mime]);

const drawTrim = () => desk.evaluate(async () => {
  const { makeTextures } = await import("./textures.js");
  const { TEXT, lay, width, write } = await import("./script.js");
  const textures = makeTextures(), out = {};
  const band = (name, width, height, draw) => {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const g = canvas.getContext("2d");
    g.lineCap = g.lineJoin = "round";
    g.imageSmoothingQuality = "high";
    draw(g);
    out[name] = canvas.toDataURL("image/webp", 0.85).split(",")[1];
  };
  // one repeat of a pattern: x, y, width and height of it in the texture
  const cut = (name, texture, x, y, w, h, height = 54) =>
    band(name, Math.round((w * height) / h), height, g => g.drawImage(textures[texture].image, x, y, w, h, 0, 0, g.canvas.width, height));

  const lines = lay(TEXT);
  const total = lines.reduce((sum, { words, gap, apart }) => sum + words.reduce((s, w) => s + width(w, apart) + gap, 0), 0);
  const h = 54, s = h * 0.74, y0 = h * 0.065, w = Math.round(total * s), placed = [];
  let x = 0.2;
  for (const { words, gap, apart } of lines) for (const word of words) {
    const at = x, end = at + width(word, apart);
    placed.push([word, at, end, apart]);
    x = end + gap;
  }
  band("about", w, h, g => { // the window ring's quatrain in its own tendril hand, wrapping seamlessly
    g.fillStyle = "#2f6fa0";
    g.fillRect(0, 0, w, h);
    g.save();
    g.translate(0, y0);
    g.scale(s, s);
    write(g, placed, -0.5, total + 0.5);
    write(g, placed.map(([word, a, b, ap]) => [word, a - total, b - total, ap]), -0.5, 0.5);
    write(g, placed.map(([word, a, b, ap]) => [word, a + total, b + total, ap]), total - 0.5, total + 0.5);
    g.restore();
  });
  cut("projects", "apron", 128, 0, 256, 128);
  cut("writing", "sash", 0, 0, 256, 64);
  cut("links", "cushB", 512 / 3, 160, 512 / 3, 192);
  band("colophon", 96, 54, g => { // the robot's rising-sun cloak, drawn at crisp band scale with round beads and clear hem
    const INK = "#26122e", s = 48, top = 7, bot = 44;
    const tri = (pts, fill, lw) => {
      g.beginPath();
      pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.closePath();
      g.fillStyle = fill;
      g.fill();
      g.lineWidth = lw;
      g.strokeStyle = INK;
      g.stroke();
    };
    const dot = (x, y, r, fill, lw) => {
      for (const ox of [-96, 0, 96]) {
        g.beginPath();
        g.arc(x + ox, y, r, 0, 7);
        g.fillStyle = fill;
        g.fill();
        g.lineWidth = lw;
        g.strokeStyle = INK;
        g.stroke();
      }
    };
    g.fillStyle = "#f3a93a";
    g.fillRect(0, 0, 96, 54);
    for (let i = 0; i < 2; i++) {
      const x = i * s, m = x + s / 2;
      tri([[x, bot], [m, top + 2], [x + s, bot]], i % 2 ? "#b8285c" : "#d8344a", 2);
      tri([[x + s * 0.22, bot], [m, top + 16], [x + s * 0.78, bot]], "#fbe3ae", 1.7);
      tri([[x + s * 0.35, bot], [m, top + 25], [x + s * 0.65, bot]], "#1c7f8c", 1.5);
      dot(x, top + 9, 3.1, "#fbe3ae", 1.3);
      dot(x, top + 18, 2.1, "#d8344a", 1.1);
    }
    for (const [y, h, c] of [[0, 4, "#3c2f86"], [4, 3, "#fbe3ae"], [bot, 4, "#3c2f86"], [bot + 4, 6, "#1c7f8c"]]) {
      g.fillStyle = c;
      g.fillRect(0, y, 96, h);
    }
    g.strokeStyle = INK;
    g.lineWidth = 1.6;
    for (const y of [4, 7, bot, bot + 4]) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(96, y);
      g.stroke();
    }
    g.globalAlpha = 0.12;
    g.lineWidth = 1;
    for (let y = 2; y < 54; y += 4) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(96, y);
      g.stroke();
    }
    g.globalAlpha = 1;
  });
  cut("foot", "frieze", 128, 0, 256, 256, 120);
  return out;
});

try {
  await desk.goto(`${url}blank`);
  if (wanted.includes("og")) {
    const page = await room(false, { hideHud: false });
    const png = await photograph(page, OG.view);
    await page.close();
    save("og", await shrink(png, OG.width, OG.quality, "image/jpeg"), "jpg");
  }
  if (wanted.includes("trim")) for (const [name, data] of Object.entries(await drawTrim())) save(`trim-${name}`, data);
  if (wanted.includes("load")) {
    const view = 540, page = await browser.newPage({ viewport: { width: view, height: view } });
    page.on("pageerror", e => console.error("PAGEERROR", e.message));
    await page.addInitScript(() => addEventListener("DOMContentLoaded", () => {
      document.head.insertAdjacentHTML("beforeend", "<style>#hud{display:none!important}</style>");
    }));
    await page.goto(`${url}?still&ss=1.5`);
    await page.waitForFunction("window.READY", null, { timeout: 240000 });
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "cabin-load-"));
    try {
      for (const night of [false, true]) {
        const suffix = night ? "-night" : "";
        for (let i = 0; i < LOAD.times.length; i++) {
          await page.evaluate(async ([spec, night, i]) => {
            const { P } = await import("./common.js");
            const { cam, shared, paint, inkPass } = await import("./stage.js");
            const { animate } = await import("./extras.js");
            const { times } = spec, t = times[i];
            cam.clearViewOffset();
            cam.fov = spec.fov;
            cam.aspect = 1;
            cam.position.copy(P(...spec.eye));
            cam.lookAt(P(...spec.at));
            cam.updateMatrixWorld();
            shared.night.value = night ? 1 : 0;
            shared.time.value = t;
            animate(t);
            if (night) {
              const { geometry, material } = inkPass.children.find(m => m.geometry?.attributes.fly), { position, fly } = geometry.attributes;
              if (material.vertexShader !== spec.flyVert) Object.assign(material, { vertexShader: spec.flyVert, needsUpdate: true });
              for (let k = 0; k < fly.count; k++) { // four corners each
                const own = k >> 2, [x, y, z, size, low, frames] = spec.flies[own] ?? [0, 0, 0, 1, 0, "00000000"];
                position.setXYZ(k, ...P(x, y, z));
                fly.setXYZW(k, [0, 0.42, 1][frames[i]], own, size, low);
              }
              position.needsUpdate = fly.needsUpdate = true;
            }
            paint();
          }, [LOAD, night, i]);
          await page.screenshot({ path: path.join(tmp, `f_${String(i).padStart(3, "0")}.png`) });
        }
        const outAnim = path.join(SITE, "assets", `${LOAD.name}${suffix}.webp`);
        const outStill = path.join(SITE, "assets", `${LOAD.name}${suffix}-still.webp`);
        execFileSync("ffmpeg", [
          "-y", "-hide_banner", "-loglevel", "error",
          "-framerate", String(LOAD.fps), "-i", path.join(tmp, "f_%03d.png"),
          "-vf", `scale=${LOAD.size}:${LOAD.size}:flags=lanczos`,
          "-c:v", "libwebp_anim", "-quality", "70", "-compression_level", "6", "-loop", "0", outAnim,
        ]);
        execFileSync("ffmpeg", [
          "-y", "-hide_banner", "-loglevel", "error",
          "-i", path.join(tmp, "f_000.png"),
          "-vf", `scale=${LOAD.size}:${LOAD.size}:flags=lanczos`,
          "-c:v", "libwebp", "-quality", "76", "-compression_level", "6", outStill,
        ]);
        console.log(path.relative(process.cwd(), outAnim), Math.round(fs.statSync(outAnim).size / 1000), "KB");
        console.log(path.relative(process.cwd(), outStill), Math.round(fs.statSync(outStill).size / 1000), "KB");
      }
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
      await page.close();
    }
  }
  const pictures = Object.entries(PICTURES).filter(([name]) => wanted.includes(name));
  if (wanted.includes("cabin") || pictures.length) for (const night of [false, true]) {
    const suffix = night ? "-night" : "", page = await room(night, SHARP);
    try {
      if (wanted.includes("cabin")) {
        const png = await photograph(page, CABIN.view, CABIN.crop);
        for (const width of CABIN.widths) save(`cabin-${width}${suffix}`, await shrink(png, width, QUALITY));
      }
      for (const [name, { eye, at, top }] of pictures) {
        const png = await photograph(page, VIEW, [0, top, VIEW[0], STRIP], eye, at);
        for (const width of WIDTHS) save(`pic-${name}-${width}${suffix}`, await shrink(png, width, QUALITY));
      }
    } finally {
      await page.close();
    }
  }
} finally {
  await browser.close();
  server.close();
}
