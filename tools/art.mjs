// node tools/art.mjs [name,name] : makes all the cabin art on the basic HTML pages, in site/assets/. Run it again when the room changes.
//   cabin   cabin-<width>.webp, the wide picture at the top: the home view with the HUD hidden, trimmed above and below
//   about projects writing lab links colophon   pic-<name>.webp, the picture above each section
//   Each of those is made twice: by day, and as <name>-night for dark mode
//   trim    trim-<name>.webp, the woven bands, made from the patterns in site/textures.js
// With names it makes only those. Everything takes about ten minutes without a GPU, trim a few seconds
import { chromium } from "playwright-core";
import http from "http";
import fs from "fs";
import path from "path";

// Camera positions are Blender's, as in site/stations.js. tools/content.mjs has the finished widths and heights too
const CABIN = { view: [1600, 900], crop: [0, 110, 1600, 640], widths: [1600, 800] };
// Each section's picture is a strip of a 1300x800 view; top is where the strip starts, in pixels
const VIEW = [1300, 800], STRIP = 430, WIDTH = 1170;
const PICTURES = {
  about:    { eye: [-0.1, 0.35, 1.45],  at: [-0.72, 2.8, 1.13],  top: 92 },  // the cats at the window
  projects: { eye: [0.55, -1.75, 1.25], at: [0.62, -0.6, 0.5],   top: 215 }, // tea and charts
  writing:  { eye: [-1.9, 1.0, 1.4],    at: [-2.62, 2.9, 1.12],  top: 170 }, // the terminal
  lab:      { eye: [0.9, -1.5, 1.3],    at: [2.75, -0.05, 1.15], top: 200 }, // the stove
  links:    { eye: [-2.3, -0.9, 1.35],  at: [-4.0, 0.1, 0.95],   top: 150 }, // the bed
  colophon: { eye: [1.15, 0.95, 1.1],   at: [1.98, 2.4, 0.75],   top: 200 }, // the robot
};

const all = ["cabin", ...Object.keys(PICTURES), "trim"];
const wanted = process.argv[2]?.split(",") ?? all;
const unknown = wanted.filter(name => !all.includes(name));
if (unknown.length) {
  console.error(`Unknown: ${unknown.join(", ")}. Choose from ${all.join(", ")}`);
  process.exit(1);
}

const SITE = path.resolve(import.meta.dirname, "../site");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".wasm": "application/wasm", ".svg": "image/svg+xml" };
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

const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const desk = await browser.newPage(); // shrinks, draws and encodes, so nothing else needs installing
desk.on("pageerror", e => console.error("PAGEERROR", e.message));

function save(name, base64) {
  const file = path.join(SITE, "assets", `${name}.webp`);
  fs.writeFileSync(file, Buffer.from(base64, "base64"));
  console.log(path.relative(process.cwd(), file), Math.round(fs.statSync(file).size / 1000), "KB");
}

// a still of the room without the HUD, as PNG
async function photograph([width, height], [x, y, w, h], night, query = "") {
  const page = await browser.newPage({ viewport: { width, height }, colorScheme: night ? "dark" : "light" });
  page.on("pageerror", e => console.error("PAGEERROR", e.message));
  await page.addInitScript(() => addEventListener("DOMContentLoaded", () => {
    document.head.insertAdjacentHTML("beforeend", "<style>#hud{display:none!important}</style>");
  }));
  await page.goto(`${url}?still&ss=2${query}`);
  await page.waitForFunction("window.READY", null, { timeout: 240000 });
  await page.waitForTimeout(1000);
  const png = await page.screenshot({ clip: { x, y, width: w, height: h }, timeout: 240000 });
  await page.close();
  return png.toString("base64");
}

const shrink = (png, width, quality) => desk.evaluate(async ([png, width, quality]) => {
  const img = new Image();
  img.src = `data:image/png;base64,${png}`;
  await img.decode();
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = Math.round((img.height * width) / img.width);
  const g = canvas.getContext("2d");
  g.imageSmoothingQuality = "high";
  g.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/webp", quality).split(",")[1];
}, [png, width, quality]);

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
  cut("lab", "rugD", 220, 420, 220, 150);
  cut("links", "cushB", 512 / 3, 160, 512 / 3, 192);
  cut("colophon", "cushC", 128, 128, 256, 128);
  cut("foot", "frieze", 128, 0, 256, 256, 120);
  return out;
});

try {
  await desk.goto(`${url}blank`);
  if (wanted.includes("trim")) for (const [name, data] of Object.entries(await drawTrim())) save(`trim-${name}`, data);
  for (const night of [false, true]) {
    const suffix = night ? "-night" : "";
    if (wanted.includes("cabin")) {
      const png = await photograph(CABIN.view, CABIN.crop, night);
      for (const width of CABIN.widths) save(`cabin-${width}${suffix}`, await shrink(png, width, 0.8));
    }
    for (const [name, { eye, at, top }] of Object.entries(PICTURES)) {
      if (!wanted.includes(name)) continue;
      const png = await photograph(VIEW, [0, top, VIEW[0], STRIP], night, `&eye=${eye}&at=${at}`);
      save(`pic-${name}${suffix}`, await shrink(png, WIDTH, 0.76));
    }
  }
} finally {
  await browser.close();
  server.close();
}
