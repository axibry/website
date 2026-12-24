// node tools/edges.mjs : draws the hand-inked edges of the panel, its boxes and the bar's buttons, and writes them to site/edges.css.
// They are border images, so they stay put while the panel scrolls: strips that repeat along an edge, and frames that stretch to fit
// a box. An SVG in a url() can't read CSS variables, so day and night each have their own copies. The back button has one size, so it
// is in index.html instead, where it can; `node tools/edges.mjs back` prints its two outlines.
import fs from "fs";
import path from "path";
const TAU = Math.PI * 2, n1 = n => String(+n.toFixed(1)), pt = p => `${n1(p[0])} ${n1(p[1])}`;
// waves: [size, how many to the length, where it starts]
const wave = (waves, u) => waves.reduce((s, [a, k, p]) => s + a * Math.sin(TAU * (k * u + p)), 0);
const ease = x => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };
// a smooth curve through points, as SVG path segments
const through = p => p.slice(1).map((b, i) => { const a = p[i], z = p[i - 1] || a, c = p[i + 2] || b;
  return `C${pt([a[0] + (b[0] - z[0]) / 6, a[1] + (b[1] - z[1]) / 6])} ${pt([b[0] - (c[0] - a[0]) / 6, b[1] - (c[1] - a[1]) / 6])} ${pt(b)}`; }).join("");
// what the pen leaves along points [x, y, width]: up one side of the line and back down the other
function ink(points) {
  const side = s => points.map(([x, y, w], i) => { const a = points[i - 1] || points[i], b = points[i + 1] || points[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [x - (s * w * (b[1] - a[1])) / l / 2, y + (s * w * (b[0] - a[0])) / l / 2]; });
  const there = side(1), back = side(-1).reverse();
  return `M${pt(there[0])}${through(there)}L${pt(back[0])}${through(back)}z`;
}
const uri = svg => `url("data:image/svg+xml,${svg.replaceAll('"', "'").replaceAll("#", "%23").replaceAll("<", "%3C").replaceAll(">", "%3E")}")`;
const svg = (w, h, body) => uri(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`);
const shape = (d, fill, opacity = 1) => `<path d="${d}" fill="${fill}"${opacity < 1 ? ` fill-opacity="${opacity}"` : ""}/>`;

// ---- the panel's lines. Each is a strip that repeats every LONG px, and `round` makes a whole number of them fit.
// The side's strip lies OUT px outside the panel, for the shadow and the outer half of the ink, and goes LAP px in over the paper.
// The panel scrolls, so whatever is in it is cut off, dead straight, BORDER px in from its side. For that cut never to show, it has to
// fall inside the ink wherever something reaches it: the woven band and the line under it do, at the top, so there the pen runs
// straight. Further down only paper meets the ink, and it is free to wander.
const LONG = 420, OUT = 10, BORDER = 3, LAP = 5, DEEP = OUT + BORDER + LAP, STEPS = 30;
const along = (at, wander, width, swell) => Array.from({ length: STEPS + 1 }, (_, i) => { const u = i / STEPS, d = Math.min(u, 1 - u) * LONG; return [u * LONG, at + wander(u, d), width + swell(u, d)]; });
// shadow, paper from the middle of the ink inwards, ink. Drawn left to right along the top; down: turned to run down the side
function edge(line, { ink: dark, paper }, down) {
  const f = p => (down ? [p[1], p[0], p[2]] : p), far = OUT + BORDER + 1;
  return svg(down ? DEEP : LONG, down ? LONG : DEEP, shape(ink(line.map(([x, y]) => f([x, y - 5, 7]))), "#13071a", 0.28) + (down ? shape(`M${pt(f([0, far]))}L${line.map(p => pt(f(p))).join("L")}L${pt(f([LONG, far]))}z`, paper) : "") + shape(ink(line.map(f)), dark));
}
const free = d => ease((d - 26) / 70);
const SIDE = along(12.6, (u, d) => free(d) * wave([[1.1, 1, 0.1], [0.75, 3, 0.3], [0.4, 7, 0.8]], u), 3.5, (u, d) => free(d) * wave([[0.8, 2, 0.4], [0.5, 5, 0.05]], u));
// on phones the edge runs along the top, with the woven band under all of it: the ink has to cover the cut everywhere, so it wanders less
const TOP = along(12.7, u => wave([[0.5, 1, 0.1], [0.35, 3, 0.3], [0.2, 7, 0.8]], u), 3.6, u => wave([[0.35, 2, 0.4], [0.25, 5, 0.05]], u));
// the line under the woven band, which runs on beneath it; the paper starts in the middle of the ink, and keeps clear of
// the strip's ends and its last row: browsers blend those into the opposite side, as if the strip were repeated every way
// corner: at the left, where it meets the panel's side, the ink pools a little
const HEM = 8, END = HEM - 1, RULE = along(3.6, u => wave([[0.5, 2, 0.6], [0.35, 5, 0.2]], u), 2.9, u => wave([[0.5, 2, 0.4], [0.35, 5, 0.05]], u));
const hem = ({ ink: dark, paper }, corner) => svg(LONG, HEM, shape(`M1 ${END}L${RULE.map(([x, y]) => pt([Math.max(1, Math.min(LONG - 1, x)), y])).join("L")}L${LONG - 1} ${END}z`, paper) + shape(ink(RULE), dark) + (corner ? shape(`M0 0H1.5C2 1.3 4 2 9 2.4L13 4.6C6 4.9 2.4 5.4 1.4 ${END}H0z`, dark) : ""));

// ---- a box. The ink is what lies between two outlines: the outer one has nearly sharp corners, in the inner one the ink pools in
// them. The sides lean and bow a little, and are heavier to the right and below, away from the light.
// corners: from the top left, clockwise. turn: how far from each corner its curve begins. bow: how far each side swells, top first
const n2 = v => String(+v.toFixed(2)).replace(/^(-?)0\./, "$1."), at = p => `${n2(p[0])} ${n2(p[1])}`;
function outline(corners, turn, bow) {
  const sides = corners.map((a, i) => { const k = (i + 1) % 4, b = corners[k], l = Math.hypot(b[0] - a[0], b[1] - a[1]), x = (b[0] - a[0]) / l, y = (b[1] - a[1]) / l;
    return { from: [a[0] + x * turn[i], a[1] + y * turn[i]], mid: [(a[0] + b[0]) / 2 + y * bow[i] * 2, (a[1] + b[1]) / 2 - x * bow[i] * 2], to: [b[0] - x * turn[k], b[1] - y * turn[k]], corner: b }; });
  return `M${at(sides[0].from)}${sides.map((s, i) => `Q${at(s.mid)} ${at(s.to)}Q${at(s.corner)} ${at(sides[(i + 1) % 4].from)}`).join("")}z`;
}
// w and h: about the size of the boxes it will be stretched over, or its curves turn into bumps. pen: the ink's width above, right, below, left
function box(w, h, [above, right, below, left], lean = 1) {
  const c = [[1.6, 2.1], [-1.7, 1.2], [-0.9, -1.1], [1, -0.7]].map(([x, y]) => [x * lean, y * lean]), put = (dx, dy, m) => c.map(([x, y], i) => [(i % 3 ? w : 0) + x * m + dx[i % 3 ? 1 : 0], (i > 1 ? h : 0) + y * m + dy[i > 1 ? 1 : 0]]);
  return [outline(put([0, 0], [0, 0], 1), [1.3, 1.6, 1.8, 1.4], [0.5, 0.3, 0.4, -0.3]), outline(put([left, -right], [above, -below], 0.7), [3.2, 2.6, 3.4, 2.8], [0.2, 0.1, -0.3, -0.4])];
}
// Solid ink with the paper laid on it: drawn side by side, they would let what's behind them show through as a hairline.
// bar: a stripe down the left, between the ink and the paper, and a little way under the paper
function frame(w, h, pen, { ink: dark, paper, bar }) {
  const [outer, inner] = box(w, h, pen), past = d => box(w, h, [...pen.slice(0, 3), pen[3] + d])[1];
  return svg(w, h, shape(outer, dark) + (bar ? `<path d="${inner}${past(9)}" fill="${bar}" fill-rule="evenodd"/>` : "") + shape(bar ? past(4.6) : inner, paper));
}
if (process.argv[2] === "back") { console.log(box(40, 40, [2.4, 3.6, 3.8, 2.4], 1.2).join("\n")); process.exit(); }
const day = { ink: "#21102b", paper: "#fdebd2", soft: "#f5dfba", shadow: "#13071a", quote: "#d8344a" }, night = { ink: "#7e5499", paper: "#23122f", soft: "#2f1940", shadow: "#08020c", quote: "#ffb938" };
const vars = c => `--edge:${edge(SIDE, c, true)};--edge-top:${edge(TOP, c, false)};--hem:${hem(c, true)};--hem-top:${hem(c, false)};--box-quote:${frame(320, 120, [2.2, 3.4, 3.8, 2.2], { ink: c.ink, paper: c.soft, bar: c.quote })};--box-code:${frame(320, 120, [2.2, 3.4, 3.8, 2.4], { ink: c.ink, paper: "#21102b" })}`;
const same = [`--tag:${frame(110, 40, [2.2, 3.6, 4, 2.4], { ink: "#21102b", paper: "#ffb938" })}`, `--key:${frame(48, 40, [1.7, 2.5, 2.7, 1.8], { ink: "#b0803a", paper: "#311842" })}`, `--key-hot:${frame(48, 40, [1.8, 2.7, 2.9, 2], { ink: "#ffb938", paper: "#3a1c4a" })}`].join(";");
fs.writeFileSync(path.resolve(import.meta.dirname, "../site/edges.css"), `/* drawn by tools/edges.mjs: change them there */
:root{${same};${vars(day)}}
@media (prefers-color-scheme:dark){:root:not([data-theme="day"]){${vars(night)}}}
:root[data-theme="night"]{${vars(night)}}
`);
console.log("site/edges.css", fs.statSync(path.resolve(import.meta.dirname, "../site/edges.css")).size, "bytes");
