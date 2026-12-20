// node tools/art.mjs [name,name] [--gpu] : makes all the committed cabin images in one run (previews/home.png, site/assets/og.jpg, and basic.html's art in site/assets/). Run it again when the room changes.
//   og      previews/home.png (1600x900) and site/assets/og.jpg (1200x675), the home view with the HUD visible
//   cabin   cabin-<width>.webp, the wide picture at the top of basic.html: home with the HUD hidden, trimmed above and below
//   about projects writing links colophon   pic-<name>-<width>.webp, the picture above each section
//   Each of cabin and pic-* is made twice: by day, and as <name>-<width>-night for dark mode. Make them without --gpu: the
//   graphics card's banner of 18 Dec 2026 came out visibly softer than SwiftShader's
//   trim    trim-<name>.webp, the woven bands, made from the patterns in site/textures.js
//   load    load-window*.webp, the animated & reduced-motion loading vignette (uses ffmpeg)
// With names it makes only those (e.g. `node tools/art.mjs og` or `node tools/art.mjs about,trim`). Everything takes ~17 minutes without a GPU (basic.html's banner and section pictures 14 1/2: each is rendered at 4x the pixels of a home shot), trim a few seconds; --gpu renders on the graphics card (browser.mjs)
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

// a still of the room as a PNG buffer (optionally hiding the HUD and clipping, in CSS pixels; at dpr 2 the PNG is twice as wide)
async function photograph([width, height], clip, night, query = "", { hideHud = true, dpr = 1, ss = 2 } = {}) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: dpr, colorScheme: night ? "dark" : "light" });
  page.on("pageerror", e => console.error("PAGEERROR", e.message));
  if (hideHud) {
    await page.addInitScript(() => addEventListener("DOMContentLoaded", () => {
      document.head.insertAdjacentHTML("beforeend", "<style>#hud{display:none!important}</style>");
    }));
  }
  await page.goto(`${url}?still&ss=${ss}${query}`);
  await page.waitForFunction("window.READY", null, { timeout: 240000 });
  await page.waitForTimeout(1000);
  const opts = { timeout: 240000 };
  if (clip) opts.clip = { x: clip[0], y: clip[1], width: clip[2], height: clip[3] };
  const png = await page.screenshot(opts);
  await page.close();
  return png;
}

const shrink = (png, width, quality, mime = "image/webp") => desk.evaluate(async ([b64, width, quality, mime]) => {
  const img = new Image();
  img.src = `data:image/png;base64,${b64}`;
  await img.decode();
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = Math.round((img.height * width) / img.width);
  const g = canvas.getContext("2d");
  g.imageSmoothingQuality = "high";
  g.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL(mime, quality).split(",")[1];
}, [png.toString("base64"), width, quality, mime]);

const drawTrim = () => desk.evaluate(async () => {
  const { makeTextures, glyph } = await import("./textures.js");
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

  band("about", 2520, 54, g => { // a line of script longer than the page is wide, so it never repeats
    g.fillStyle = "#2f6fa0";
    g.fillRect(0, 0, 2520, 54);
    for (let i = 0; i < 60; i++) glyph(g, 21 + i * 42, 27, 14, "#ffd27a", 4);
  });
  cut("projects", "apron", 128, 0, 256, 128);
  cut("writing", "sash", 0, 0, 256, 64);
  cut("links", "cushB", 512 / 3, 160, 512 / 3, 192);
  cut("colophon", "cushC", 128, 128, 256, 128);
  cut("foot", "frieze", 128, 0, 256, 256, 120);
  return out;
});

try {
  await desk.goto(`${url}blank`);
  if (wanted.includes("og")) {
    const png = await photograph(OG.view, null, false, "", { hideHud: false });
    saveFile(path.join(ROOT, "previews/home.png"), png);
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
          const t = LOAD.times[i];
          await page.evaluate(async ([spec, night, t]) => {
            const { P } = await import("./common.js");
            const { cam, shared, paint } = await import("./stage.js");
            const { animate } = await import("./extras.js");
            cam.clearViewOffset();
            cam.fov = spec.fov;
            cam.aspect = 1;
            cam.position.copy(P(...spec.eye));
            cam.lookAt(P(...spec.at));
            cam.updateMatrixWorld();
            shared.night.value = night ? 1 : 0;
            shared.time.value = t;
            animate(t);
            paint();
          }, [LOAD, night, t]);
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
  for (const night of [false, true]) {
    const suffix = night ? "-night" : "";
    if (wanted.includes("cabin")) {
      const png = await photograph(CABIN.view, CABIN.crop, night, "", SHARP);
      for (const width of CABIN.widths) save(`cabin-${width}${suffix}`, await shrink(png, width, QUALITY));
    }
    for (const [name, { eye, at, top }] of Object.entries(PICTURES)) {
      if (!wanted.includes(name)) continue;
      const png = await photograph(VIEW, [0, top, VIEW[0], STRIP], night, `&eye=${eye}&at=${at}`, SHARP);
      for (const width of WIDTHS) save(`pic-${name}-${width}${suffix}`, await shrink(png, width, QUALITY));
    }
  }
} finally {
  await browser.close();
  server.close();
}
