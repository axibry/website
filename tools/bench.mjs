// node tools/bench.mjs [view,view] [w] [h] [ss] [frames] [--root version] [--fast|--gpu] : how long a frame takes. For each view
// (named as in site.mjs) it loads ?still, then times `frames` calls of stage.js's paint(), each waited for with a 1-pixel
// readPixels, and prints the median and fastest in ms, plus the ms from navigation until the still frame is ready.
// --root times another version: a branch, tag, commit or folder. Without --gpu this is the CPU (browser.mjs): compare runs on
// the same machine, never read the numbers as real frame rates
import { launch, argv, option } from "./browser.mjs";
import { REPO, serve, view } from "./site.mjs";

const root = option("--root", REPO), site = await serve(root), [,, views = "home,night-home", w = 1280, h = 720, ss = 2, N = 15] = argv, browser = await launch();
console.log(`${root}  ${w}x${h} ss=${ss}  ${N} frames`);
for (const name of views.split(",")) {
  const { file, colorScheme, address } = view(name), p = await browser.newPage({ viewport: { width: +w, height: +h }, colorScheme }), t = Date.now();
  p.on("pageerror", e => console.log("PAGEERROR", e.message));
  try {
    await p.goto(`${site.url}?still&ss=${ss}${address}`);
    await p.waitForFunction("window.READY", null, { timeout: 240000 });
    const load = Date.now() - t;
    const r = await p.evaluate(async N => {
      const { paint, renderer } = await import("./stage.js"), gl = renderer.getContext(), px = new Uint8Array(4);
      const one = () => {
        const t = performance.now();
        paint();
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        return performance.now() - t;
      };
      for (let i = 0; i < 3; i++) one();
      const a = Array.from({ length: N }, one).sort((x, y) => x - y);
      return { median: a[N >> 1], min: a[0] };
    }, +N);
    console.log(`${file.padEnd(14)} median ${r.median.toFixed(1).padStart(7)} ms   min ${r.min.toFixed(1).padStart(7)} ms   ready after ${load} ms`);
  } catch (e) {
    console.log("FAIL", name, e.message.slice(0, 200));
  }
  await p.close();
}
await browser.close();
site.close();
