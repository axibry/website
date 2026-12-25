// node tools/shot.mjs out-dir view[,view] [w] [h] [ss] [--root version] [--fast|--gpu] : a picture of each view, a ?still frame of
// the site in a headless browser (browser.mjs says what --fast and --gpu do). Views are named as in site.mjs: home, a station,
// lit-<station>, name@x_y_z@x_y_z, night-<any of these>. --root shows another version: a branch, tag, commit or folder
import fs from "fs";
import { launch, argv, option } from "./browser.mjs";
import { photograph, serve, view } from "./site.mjs";

const site = await serve(option("--root")), [,, out, views = "home", w = 1600, h = 900, ss = 2] = argv, browser = await launch();
fs.mkdirSync(out, { recursive: true });
for (const name of views.split(",")) {
  const t = Date.now();
  try {
    fs.writeFileSync(`${out}/${view(name).file}.png`, await photograph(browser, site, name, w, h, ss));
    console.log(name, Date.now() - t, "ms");
  } catch (e) {
    console.log("FAIL", name, e.message.slice(0, 200));
  }
}
await browser.close();
site.close();
