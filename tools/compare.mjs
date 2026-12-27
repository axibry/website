// node tools/compare.mjs out-dir view[,view] version[=label] version[=label] […] [--size 1600x900] [--ss 2] [--dpr 1] [--title "…"] [--fast|--gpu] :
// the same views of two or more versions of the site. Prints how far each version's pictures are from the first one's, and
// makes out-dir/index.html, a page to compare them on: drag a divider, side by side, or only what changed. It needs nothing
// but its folder, so it can be sent or put online as it is. A version is a branch, tag or commit, or a folder ("." is this one);
// views are named as for shot.mjs, and home,night-home share one place on the page, with a switch for day and night
//   node tools/compare.mjs /tmp/stone home,night-home,about master=Today look/stone=Stone look/rust=Rust --fast
import fs from "fs";
import path from "path";
import { launch, argv, option, FAST } from "./browser.mjs";
import { git, photograph, REPO, rolls, serve, view } from "./site.mjs";

const [width, height] = option("--size", "1600x900").split("x").map(Number), ss = option("--ss", 2), dpr = option("--dpr", 1), title = option("--title", "Side by side");
const [,, out, views, ...named] = argv;
if (named.length < 2) throw new Error("name at least two versions: node tools/compare.mjs out-dir view[,view] version[=label] version[=label]");
const versions = named.map(v => {
  const [version, label = version] = v.split("=");
  return { version, label, slug: label.toLowerCase().replace(/[^a-z0-9]+/g, "-") };
});
if (new Set(versions.map(v => v.slug)).size < versions.length) throw new Error("each version needs a label of its own: version=label");
fs.mkdirSync(out, { recursive: true });

const browser = await launch(), desk = await browser.newPage();
for (const v of versions) v.site = await serve(v.version);

// how far one picture is from another, and the second one as WebP
const measure = (a, b) => desk.evaluate(async pngs => {
  const [one, two] = await Promise.all(pngs.map(async png => {
    const picture = new Image();
    picture.src = `data:image/png;base64,${png}`;
    await picture.decode();
    const canvas = document.createElement("canvas"), g = canvas.getContext("2d", { willReadFrequently: true });
    canvas.width = picture.width;
    canvas.height = picture.height;
    g.drawImage(picture, 0, 0);
    return { canvas, data: g.getImageData(0, 0, canvas.width, canvas.height).data };
  }));
  let any = 0, plain = 0, x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1;
  for (let i = 0, n = 0; i < two.data.length; i += 4, n++) {
    const far = Math.max(Math.abs(one.data[i] - two.data[i]), Math.abs(one.data[i + 1] - two.data[i + 1]), Math.abs(one.data[i + 2] - two.data[i + 2]));
    if (!far) continue;
    any++;
    if (far > 12) plain++;
    const x = n % two.canvas.width, y = Math.floor(n / two.canvas.width);
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  const all = two.data.length / 4;
  return { any, share: any / all, plain: plain / all, box: [x0, y0, x1, y1], webp: two.canvas.toDataURL("image/webp", 0.86).split(",")[1] };
}, [a, b].map(png => png.toString("base64")));

const percent = x => `${x > 0 && x < 0.001 ? "under 0.1" : (x * 100).toFixed(1)}%`;
const sheet = { title, versions: versions.map(v => v.label), views: [] };
// rendered two at a time only with --fast: on SwiftShader each one takes the whole computer
const shots = new Map(), jobs = rolls(views.split(",")).flatMap(roll => versions.map(v => [roll, v]));
await Promise.all(Array.from({ length: FAST ? 2 : 1 }, async () => {
  for (let job; (job = jobs.shift()); ) {
    const [roll, { site, slug }] = job;
    for await (const [name, png] of photograph(browser, site, roll, width, height, ss, dpr)) shots.set(name + slug, png);
  }
}));
for (const name of views.split(",")) {
  const { file } = view(name), place = file.replace(/^night-/, ""), time = file === place ? "day" : "night", pictures = [];
  for (const { slug, label } of versions) {
    const first = shots.get(name + versions[0].slug), r = await measure(first, shots.get(name + slug));
    fs.writeFileSync(path.join(out, `${file}-${slug}.webp`), Buffer.from(r.webp, "base64"));
    pictures.push({ src: `${file}-${slug}.webp`, differs: r.any ? percent(r.share) : "" });
    if (slug !== versions[0].slug) console.log(file.padEnd(16), `${label}:`, r.any ? `${percent(r.share)} of the pixels differ from ${versions[0].label}, ${percent(r.plain)} by more than 12 levels of 255, between ${r.box.slice(0, 2)} and ${r.box.slice(2)}` : `the same as ${versions[0].label}, pixel for pixel`);
  }
  let entry = sheet.views.find(v => v.name === place);
  if (!entry) sheet.views.push((entry = { name: place, width, height }));
  entry[time] = pictures;
}
for (const v of versions) v.site.close();
await browser.close();

// the page, with the site's own letters
const commit = v => { try { return git("rev-parse", "--short", v); } catch { return ""; } };
sheet.about = versions.map(({ label, version }) => {
  const names = [...new Set([version, commit(version)])].filter(n => n && n !== label);
  return label + (names.length ? ` (${names.join(", ")})` : "");
}).join(" · ");
for (const font of ["londrina-solid-latin-400-normal", "alegreya-sans-latin-400-normal"]) fs.copyFileSync(path.join(REPO, "site/fonts", `${font}.woff2`), path.join(out, `${font}.woff2`));
const page = fs.readFileSync(path.join(import.meta.dirname, "compare.html"), "utf8");
fs.writeFileSync(path.join(out, "index.html"), page.replace("Side by side</title>", () => `${title.replace(/[&<]/g, c => (c === "&" ? "&amp;" : "&lt;"))}</title>`).replace("/* SHEET */ {}", () => JSON.stringify(sheet).replaceAll("<", "\\u003c")));
console.log(path.resolve(out, "index.html"));
