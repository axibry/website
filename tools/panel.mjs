// node tools/panel.mjs out-dir view[,view] [w] [h] [--scale 1,1.25,2] [--clip x,y,w,h] [--zoom n] [--hover selector] [--scroll px]
//   [--browser firefox|webkit] [--root version] :
// pictures of the HUD and the panel alone, about a second each. The room doesn't load; the picture of it on the plain page stands in.
// For work on cabin.css, ui.js, edges.mjs and the words. Views are named as in site.mjs: home, a station, night- before either.
//   --scale  the screen's device pixels to a CSS pixel, one picture for each. The odd ones (1.25, 1.6) show seams that 1 and 2 hide
//   --clip   only this part, in CSS px; `panel,x,y,w,h` counts from the panel's corner
//   --zoom   enlarge what was clipped, each pixel a square
//   --browser  instead of Chromium. WebKit is Safari's, and every iPhone browser's. In tools/, once: npx playwright-core install firefox webkit
//            (WebKit also needs system libraries: npx playwright-core install-deps webkit, as root)
import fs from "fs";
import * as engines from "playwright-core";
import { launch, argv, option } from "./browser.mjs";
import { serve, view } from "./site.mjs";

const scales = option("--scale", "2").split(",").map(Number), clip = option("--clip")?.split(","), zoom = +option("--zoom", 1), hover = option("--hover"), scroll = +option("--scroll", 0), engine = option("--browser");
// in place of main.js: the panel's words and its buttons, and nothing in 3D
const main = `import { makeUI } from "./ui.js";
const ui = makeUI({ go() {}, hover() {} });
document.documentElement.classList.remove("loading");
document.getElementById("load").remove();
await ui.ready; ui.start(); await document.fonts.ready;
for (let i = 0; i < 2; i++) await new Promise(requestAnimationFrame); // a frame after it opens, the panel scrolls to its top and takes the focus
window.READY = true;`;
const site = await serve(option("--root"), 0, { "main.js": Buffer.from(main) });
const [,, out, views = "about", width = 1440, height = 900] = argv, browser = engine ? await engines[engine].launch() : await launch();
fs.mkdirSync(out, { recursive: true });

async function photograph(name, scale) {
  const { file, colorScheme, address } = view(name), page = await browser.newPage({ viewport: { width: +width, height: +height }, deviceScaleFactor: scale, colorScheme });
  page.on("pageerror", e => console.log("PAGEERROR", e.message));
  await page.goto(site.url + address);
  await page.waitForFunction("window.READY", null, { timeout: 20000 });
  const station = file.replace("night-", ""), room = station === "home" ? "cabin" : `pic-${station}`;
  await page.addStyleTag({ content: `*{transition:none!important}#gl{background:url(assets/${room}-1600${file === station ? "" : "-night"}.webp) center/cover}` });
  if (scroll) await page.evaluate(y => { document.getElementById("panel").scrollTop = y; }, scroll);
  if (hover) await page.hover(hover);
  await page.waitForLoadState("networkidle");
  let part;
  if (clip) {
    const [x, y, w, h] = clip.slice(-4).map(Number), from = clip[0] === "panel" ? await page.evaluate(() => { const r = document.getElementById("panel").getBoundingClientRect(); return [r.x, r.y]; }) : [0, 0];
    part = { x: from[0] + x, y: from[1] + y, width: w, height: h };
  }
  let picture = await page.screenshot({ clip: part });
  await page.close();
  if (zoom > 1) {
    const glass = await browser.newPage();
    await glass.setContent(`<body style="margin:0"><img style="display:block;image-rendering:pixelated" src="data:image/png;base64,${picture.toString("base64")}">`);
    await glass.evaluate(async z => { const i = document.images[0]; await i.decode(); i.style.width = `${i.naturalWidth * z}px`; }, zoom);
    picture = await glass.locator("img").screenshot();
    await glass.close();
  }
  fs.writeFileSync(`${out}/${file}${scales.length > 1 ? `-${scale}x` : ""}.png`, picture);
}

const todo = views.split(",").flatMap(name => scales.map(scale => [name, scale])), count = todo.length, start = Date.now();
await Promise.all([1, 2, 3].map(async () => { while (todo.length) await photograph(...todo.shift()); }));
console.log(count, "pictures in", out, ((Date.now() - start) / 1000).toFixed(1), "s");
await browser.close();
site.close();
