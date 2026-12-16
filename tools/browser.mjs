// The browser that shot.mjs and art.mjs render in. By default headless Chromium on SwiftShader (the CPU): slow, but the same
// everywhere, byte for byte. With --gpu anywhere on the command line, a visible window of full Chromium instead
// (npx playwright-core install chromium), which can reach the graphics card: headless Chromium falls back to SwiftShader even
// when there is one. GPU pictures differ from SwiftShader's along edges, so compare renders made the same way.
import { chromium } from "playwright-core";

export const GPU = process.argv.includes("--gpu");
export const argv = process.argv.filter(a => a !== "--gpu");

export async function launch() {
  if (!GPU) return chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const b = await chromium.launch({ headless: false, args: ["--ignore-gpu-blocklist"] });
  const p = await b.newPage();
  const r = await p.evaluate(() => {
    const g = document.createElement("canvas").getContext("webgl2"), e = g && g.getExtension("WEBGL_debug_renderer_info");
    return g ? (e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : g.getParameter(g.RENDERER)) : "no WebGL2";
  });
  await p.close();
  if (/SwiftShader|llvmpipe|no WebGL2/i.test(r)) { await b.close(); throw new Error(`--gpu: no graphics card in reach, the browser got ${r}`); }
  console.log("gpu:", r);
  return b;
}
