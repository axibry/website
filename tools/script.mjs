// node tools/script.mjs [out.svg "words to try"] : the script round the window (site/script.js), drawn so that it can be read.
// By itself it remakes refs/window-script.svg, the chart of the alphabet in SCRIPT.md: run it after changing a letter's shape.
// With words it writes those out instead, each with its letters under it, and says whether they would fit round the ring. A verse has
// a "/" between its lines
import fs from "fs";
import path from "path";

const one = v => +v.toFixed(1), UNIT = 100; // so many units to the ring's width
const at = (x, y) => `${one(x * UNIT)} ${one(y * UNIT)}`;
// a canvas's path, kept as SVG
class Line {
  d = "";
  moveTo(x, y) { this.d += `M${at(x, y)}`; }
  lineTo(x, y) { this.d += `L${at(x, y)}`; }
  closePath() { this.d += "Z"; }
  arc(x, y, r, from, to, back = false) {
    const go = (a, first) => { const p = [x + r * Math.cos(a), y + r * Math.sin(a)]; if (first) this[this.d && !this.d.endsWith("Z") ? "lineTo" : "moveTo"](...p); else this.d += `A${one(r * UNIT)} ${one(r * UNIT)} 0 0 ${+!back} ${at(...p)}`; };
    const round = Math.abs(to - from) > 6; // a whole circle needs two arcs
    go(from, true);
    if (round) go(from + Math.PI);
    go(to);
  }
}
globalThis.Path2D = Line;
const { write, width, read, lay, TEXT } = await import("../site/script.js");

// as much of a canvas as write() uses
class Pen {
  marks = [];
  beginPath() { this.line = new Line(); }
  arc(...a) { this.line.arc(...a); }
  stroke({ d } = this.line) { this.marks.push({ d, stroke: this.strokeStyle, wide: one(this.lineWidth * UNIT) }); }
  fill({ d } = this.line) {
    const last = this.marks.at(-1);
    if (last?.d === d && !last.fill) last.fill = this.fillStyle; else this.marks.push({ d, fill: this.fillStyle });
  }
  get svg() { return this.marks.map(m => `<path d="${m.d}" fill="${m.fill ?? "none"}"${m.stroke ? ` stroke="${m.stroke}" stroke-width="${m.wide}" stroke-linejoin="round" paint-order="stroke"` : ""}/>`).join(""); }
}
const word = (text, x, y) => { const pen = new Pen(); write(pen, [[text, 0, width(text)]], -1, 99); return `<g transform="translate(${one(x)} ${one(y)})">${pen.svg}</g>`; };
const label = (text, x, y, size = 22, more = "") => `<text x="${one(x)}" y="${one(y)}" font-size="${size}" ${more}>${text}</text>`;
const page = (wide, high, inside) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${wide} ${high}" width="${wide}" height="${high}" font-family="Georgia,serif" fill="#fff3d6"><rect width="${wide}" height="${high}" fill="#2f6fa0"/>${inside}</svg>\n`;
// each word with its letters under it, line by line. What is wider than the page is wrapped
const room = w => Math.max(width(w) * UNIT, w.length * 11);
function written(lines, wide, left = 40, top = 30) {
  let y = top, out = "";
  for (const words of lines) {
    let x = left;
    for (const w of words) {
      const w_ = room(w);
      if (x + w_ > wide - left) { x = left; y += 150; }
      out += word(w, x + (w_ - width(w) * UNIT) / 2, y) + label(w, x + w_ / 2, y + 122, 22, 'text-anchor="middle"');
      x += w_ + 34;
    }
    y += 150;
  }
  return [out, y];
}
function chart() {
  const wide = 980, cell = (wide - 80) / 7, middle = 'text-anchor="middle"';
  let out = "", y = 24;
  const heading = text => { out += label(text, 40, y + 24, 21, 'font-style="italic" fill="#ffe2a0"'); y += 38; };
  const row = (signs, across = 7) => {
    signs.forEach((s, i) => { const x = 40 + cell * ((i % across) + 0.5), top = y + Math.floor(i / across) * 140; out += word(s, x - width(s) * 50, top) + label(s === "." ? "full stop" : s, x, top + 124, 26, middle); });
    y += Math.ceil(signs.length / across) * 140 + 16;
  };
  heading("Consonants");
  row([..."bcdfghjklmnpqrstvwxyz"]);
  heading("A vowel is a mark over the consonant before it");
  row(["ma", "me", "mi", "mo", "mu"]);
  heading("At the start of a word, or after another vowel, it sits on a stem");
  row(["a", "e", "i", "o", "u", "."]);
  heading("So this reads");
  const [words, end] = written([read("come in and sit down")], wide, 40, y);
  return page(wide, end + 6, out + words);
}

const [,, out, text] = process.argv;
if (out && !text) throw new Error('say which words: node tools/script.mjs out.svg "words to try"');
if (text) {
  const lines = lay(text).map(({ words }) => words), long = Math.max(...lines.map(words => words.reduce((sum, w) => sum + room(w) + 34, 47)));
  const wide = lines.length > 1 ? Math.ceil(long) : 1400, [inside, high] = written(lines, wide); // a verse isn't wrapped
  fs.writeFileSync(out, page(wide, high, inside));
  console.log(`${out}\nread as: ${lines.map(words => words.join(" ")).join("\n         ")}`);
} else {
  const file = path.resolve(import.meta.dirname, "../refs/window-script.svg");
  fs.writeFileSync(file, chart());
  console.log(file, `${(fs.statSync(file).size / 1e3).toFixed(0)} kB`);
}
const gaps = lay(text ?? TEXT).map(({ gap }) => gap);
console.log(`gaps of ${gaps.map(gap => gap.toFixed(2)).join(", ")} between the words: ${Math.min(...gaps) < 0.2 ? "too tight, take some letters out" : Math.max(...gaps) > 0.7 ? "too loose, it can take more words" : "it fits the ring"}`);
