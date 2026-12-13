// node tools/banner.mjs : takes the wide picture of the cabin at the top of the basic HTML page, site/assets/cabin-<width>.webp.
// Run it again when the room changes. It is the home view with the HUD hidden, trimmed above and below. About a minute without a GPU
import { chromium } from "playwright-core";
import http from "http";
import fs from "fs";
import path from "path";

const VIEW = { width: 1600, height: 900 };
const CROP = { top: 110, height: 640 };  // the strip of the view to keep
const WIDTHS = [1600, 800];              // for large and small screens. tools/content.mjs has these sizes too
const QUALITY = 0.8;

const SITE = path.resolve(import.meta.dirname, "../site");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".wasm": "application/wasm", ".svg": "image/svg+xml" };

const server = http.createServer((req, res) => {
  const file = path.join(SITE, path.normalize(decodeURIComponent(req.url.split("?")[0])).replace(/\/$/, "/index.html"));
  fs.readFile(file, (err, body) => {
    res.writeHead(err ? 404 : 200, { "content-type": TYPES[path.extname(file)] || "application/octet-stream" });
    res.end(body);
  });
}).listen(0, "127.0.0.1");
await new Promise(ready => server.once("listening", ready));

const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
try {
  const page = await browser.newPage({ viewport: VIEW });
  page.on("pageerror", e => console.error("PAGEERROR", e.message));
  await page.addInitScript(() => addEventListener("DOMContentLoaded", () => {
    document.head.insertAdjacentHTML("beforeend", "<style>#hud{display:none!important}</style>");
  }));
  await page.goto(`http://127.0.0.1:${server.address().port}/?still&ss=2`);
  await page.waitForFunction("window.READY", null, { timeout: 240000 });
  await page.waitForTimeout(1000);
  const shot = await page.screenshot({ clip: { x: 0, y: CROP.top, width: VIEW.width, height: CROP.height }, timeout: 120000 });

  // the browser shrinks and encodes it too, so nothing else needs installing
  const desk = await browser.newPage();
  for (const width of WIDTHS) {
    const data = await desk.evaluate(async ([png, width, quality]) => {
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
    }, [shot.toString("base64"), width, QUALITY]);
    const file = path.join(SITE, "assets", `cabin-${width}.webp`);
    fs.writeFileSync(file, Buffer.from(data, "base64"));
    console.log(path.relative(process.cwd(), file), Math.round(fs.statSync(file).size / 1000), "KB");
  }
} finally {
  await browser.close();
  server.close();
}
