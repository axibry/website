// node tools/shot.mjs out-dir view[,view] [w] [h] [ss] [--dpr n] [--root version] [--fast|--gpu] : a picture of each view, a ?still frame of
// the site in a headless browser (browser.mjs says what --fast and --gpu do). Views are named as in site.mjs: home, a station,
// lit-<station>, name@x_y_z@x_y_z, night-<any of these>, and @25 after any of them for another second. Ask for all the cameras
// you want in one go: the room loads only once for them. --root shows another version: a branch, tag, commit or folder. --dpr: a screen
// with so many pixels to one of the window's, as phones have (412 729 2 --dpr 2.625)
import fs from "fs";
import { launch, argv, option } from "./browser.mjs";
import { photograph, rolls, serve, view } from "./site.mjs";

const site = await serve(option("--root")), dpr = option("--dpr", 1), [,, out, views = "home", w = 1600, h = 900, ss = 2] = argv, browser = await launch();
fs.mkdirSync(out, { recursive: true });
for (const roll of rolls(views.split(","))) {
  const left = [...roll];
  let t = Date.now();
  try {
    for await (const [name, png] of photograph(browser, site, roll, w, h, ss, dpr)) {
      fs.writeFileSync(`${out}/${view(name).file}.png`, png);
      console.log(left.shift(), Date.now() - t, "ms");
      t = Date.now();
    }
  } catch (e) {
    console.log("FAIL", left.join(" "), e.message.slice(0, 200));
  }
}
await browser.close();
site.close();
