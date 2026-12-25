// The browser that the tools render in. By default headless Chromium on SwiftShader (the CPU): slow, but the same everywhere,
// byte for byte, so it is what the committed pictures, the deploy and any `cmp` use. Two switches, anywhere on the command line:
//   --fast  still headless and on the CPU, but on Mesa's llvmpipe, about 5 times as fast (needs mesa-vulkan-drivers)
//   --gpu   a visible window of full Chromium (npx playwright-core install chromium), which can reach the graphics card:
//           headless Chromium falls back to SwiftShader even when there is one
// The three don't draw quite alike (edges, above all), so compare only renders made the same way.
import { chromium } from "playwright-core";

export const GPU = process.argv.includes("--gpu");
export const FAST = process.argv.includes("--fast") && !GPU;
export const argv = process.argv.filter(a => a !== "--gpu" && a !== "--fast");

// takes "--name value" off the command line, wherever it stands
export const option = (name, usual) => {
  const i = argv.indexOf(name);
  return i < 0 ? usual : argv.splice(i, 2)[1];
};

export async function launch() {
  if (!GPU && !FAST) return chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const b = await chromium.launch(GPU ? { headless: false, args: ["--ignore-gpu-blocklist"] } : { args: ["--use-angle=vulkan", "--ignore-gpu-blocklist", "--enable-gpu"] });
  const p = await b.newPage();
  const r = await p.evaluate(() => {
    const g = document.createElement("canvas").getContext("webgl2"), e = g && g.getExtension("WEBGL_debug_renderer_info");
    return g ? (e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : g.getParameter(g.RENDERER)) : "no WebGL2";
  });
  await p.close();
  if ((GPU ? /SwiftShader|llvmpipe|no WebGL2/i : /SwiftShader|no WebGL2/i).test(r)) {
    await b.close();
    throw new Error(GPU ? `--gpu: no graphics card in reach, the browser got ${r}` : `--fast: no llvmpipe in reach (is mesa-vulkan-drivers installed?), the browser got ${r}`);
  }
  if (GPU) console.log("gpu:", r);
  return b;
}
