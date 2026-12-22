// node tools/edges.mjs : draws the hand-inked edges of the panel, its boxes and the bar's buttons, and writes them to site/edges.css.
// Each line wanders by about a pixel and swells and thins like a pen's. They are border images: a strip or a frame that repeats
// or stretches along the edge, so they stay put while the panel scrolls. An SVG in a url() can't read CSS variables, so day and night
// each have their own copies.
import fs from "fs";
import path from "path";
const TAU = Math.PI * 2, n1 = n => String(+n.toFixed(1));
// waves: [size, how many to the length, where it starts]
const wave = (waves, u) => waves.reduce((s, [a, k, p]) => s + a * Math.sin(TAU * (k * u + p)), 0);
// a smooth curve through points, as SVG path segments
const through = p => p.slice(1).map((b, i) => { const a = p[i], z = p[i - 1] || a, c = p[i + 2] || b;
  return `C${n1(a[0] + (b[0] - z[0]) / 6)} ${n1(a[1] + (b[1] - z[1]) / 6)} ${n1(b[0] - (c[0] - a[0]) / 6)} ${n1(b[1] - (c[1] - a[1]) / 6)} ${n1(b[0])} ${n1(b[1])}`; }).join("");
// one stroke of the pen from a to b: it wanders to either side and its width changes. taper: how far each end thins out
function stroke([x0, y0], [x1, y1], { wander, width, swell, steps = 14, taper = 0 }) {
  const l = Math.hypot(x1 - x0, y1 - y0), dx = (x1 - x0) / l, dy = (y1 - y0) / l, L = [], R = [];
  for (let i = 0; i <= steps; i++) { const u = i / steps, o = wave(wander, u), end = taper ? Math.min(1, 0.25 + (Math.min(u, 1 - u) * l) / taper) : 1, w = ((width + wave(swell, u)) / 2) * end, x = x0 + dx * l * u, y = y0 + dy * l * u;
    L.push([x - dy * (o + w), y + dx * (o + w)]); R.unshift([x - dy * (o - w), y + dx * (o - w)]); }
  return `M${n1(L[0][0])} ${n1(L[0][1])}${through(L)}L${n1(R[0][0])} ${n1(R[0][1])}${through(R)}z`;
}
const uri = svg => `url("data:image/svg+xml,${svg.replaceAll('"', "'").replaceAll("#", "%23").replaceAll("<", "%3C").replaceAll(">", "%3E")}")`;
const svg = (w, h, body) => uri(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`);

// ---- the panel's long edge: shadow, ink, paper. It repeats every LONG px
const LONG = 420, PEN = { wander: [[1.1, 1, 0.1], [0.75, 3, 0.3], [0.4, 7, 0.8]], width: 3.4, swell: [[0.8, 2, 0.4], [0.6, 5, 0.05]], steps: 30 };
function side(ink, paper, down) { // down: the edge runs down the left of the panel; else along its top, on phones
  const at = (a, b) => (down ? [a, b] : [b, a]), pen = { ...PEN, wander: PEN.wander.map(([a, k, p]) => [down ? a : -a, k, p]) }, r = (a, b, w) => (down ? `x="${a}" width="${w}" height="${LONG}"` : `y="${a}" height="${w}" width="${LONG}"`);
  return svg(down ? 13 : LONG, down ? LONG : 13, `<rect ${r(2.5, 0, 7)} fill="#13071a" fill-opacity=".28"/><path d="${stroke(at(12.4, 0), at(12.4, LONG), { ...pen, width: 5, swell: [] })}" fill="${paper}"/><path d="${stroke(at(10, 0), at(10, LONG), pen)}" fill="${ink}"/>`);
}
// the line under the woven band
const rule = ink => svg(LONG, 6, `<path d="${stroke([0, 3], [LONG, 3], { ...PEN, wander: [[0.5, 2, 0.6], [0.35, 5, 0.2]], width: 2.9 })}" fill="${ink}"/>`);

// ---- a box: paper, its shadow, and four strokes that cross a little at the corners. 96 px square, cut 12 px in from each side
// The shadow stops where the paper starts: under it, it would show through as a hairline wherever two of the nine pieces meet
const BOX = 96, A = 7, B = 85;
function frame({ ink, paper, shadow, pen = 2.1, opacity = 1, drop = 4, quote }) {
  const run = (a, b, p, w = pen) => stroke(a, b, { wander: [[0.55, 1, p], [0.3, 2, p * 2.3]], width: w, swell: [[0.4, 1, p + 0.3], [0.2, 3, p]], steps: 9, taper: 7 });
  const lines = [run([A - 3, A], [B + 1, A], 0.1), run([B, A - 2], [B, B + 3], 0.45), run([B + 2, B], [A - 1, B], 0.7), quote ? "" : run([A, B + 1.5], [A, A - 1], 0.9)].join("");
  return svg(BOX, BOX, `${shadow ? `<path d="M${A + drop} ${B - 1}H${B - 1}V${A + drop}H${B + drop}V${B + drop}H${A + drop}z" fill="${shadow}"/>` : ""}<path d="M${A} ${A}H${B}V${B}H${A}z" fill="${paper}"/><path d="${lines}" fill="${ink}"${opacity < 1 ? ` fill-opacity="${opacity}"` : ""}/>${quote ? `<path d="${run([A + 1, B + 2], [A + 1, A - 2], 0.9, 5.4)}" fill="${quote}"/>` : ""}`);
}
const day = { ink: "#21102b", paper: "#fdebd2", soft: "#f5dfba", shadow: "#13071a", quote: "#d8344a" }, night = { ink: "#7e5499", paper: "#23122f", soft: "#2f1940", shadow: "#08020c", quote: "#ffb938" };
const vars = c => `--edge:${side(c.ink, c.paper, true)};--edge-top:${side(c.ink, c.paper, false)};--edge-rule:${rule(c.ink)};--box:${frame({ ink: c.ink, paper: c.soft, shadow: c.shadow })};--box-quote:${frame({ ink: c.ink, paper: c.soft, shadow: c.shadow, quote: c.quote })};--box-code:${frame({ ink: c.ink, paper: "#21102b", shadow: c.shadow })}`;
const same = [`--box-hot:${frame({ ink: "#21102b", paper: "#ffb938", shadow: "#13071a" })}`, `--tag:${frame({ ink: "#21102b", paper: "#ffb938", shadow: "#21102b", drop: 3 })}`, `--key:${frame({ ink: "#ffb938", opacity: 0.62, paper: "#311842", shadow: "#0d0414", pen: 1.7, drop: 2 })}`, `--key-hot:${frame({ ink: "#ffb938", paper: "#3a1c4a", shadow: "#0d0414", pen: 1.9, drop: 2 })}`].join(";");
fs.writeFileSync(path.resolve(import.meta.dirname, "../site/edges.css"), `/* drawn by tools/edges.mjs: change them there */
:root{${same};${vars(day)}}
@media (prefers-color-scheme:dark){:root:not([data-theme="day"]){${vars(night)}}}
:root[data-theme="night"]{${vars(night)}}
`);
console.log("site/edges.css", fs.statSync(path.resolve(import.meta.dirname, "../site/edges.css")).size, "bytes");
