// The script round the window: a brush hand that curls like tendrils. It is an alphabet, and the ring says TEXT, clockwise from the top.
// SCRIPT.md shows which sign is which letter, and how to change the words
export const TEXT = ". Come in and sit down. The kettle is on and the stove is warm. Take a book from the shelf and a cushion from the bed. Mind the cats. The forest will still be there when you look up";
const GOLD = "#ffd27a", DEEP = "#f2a840", BAND = "#2f6fa0", INK = "#26204e";
const LINES = 6;                              // the text goes round once; its texture holds it as so many lines, one under another
const ROUND = (2 * Math.PI * 1.64) / 0.18;    // how long the ring is, measured in its own width
const TAU = 2 * Math.PI;
export const SCRIPT_SIZE = [2048, LINES * 192];
const FEET = 0.87, MARKS = 0.19, GAP = 0.11, WORDS = 0.45, EDGE = 0.036, STEPS = 24; // GAP is left between letters, and WORDS between the words of a verse

// How the brush is pressed along a stroke, from 0 to 1
const TEAR = t => (1 - t) ** 0.8 * Math.min(1, 0.75 + t * 3), SWELL = t => Math.sin(Math.PI * (0.05 + t * 0.95)) ** 0.8, BRUSH = t => (1 - 0.8 * t ** 1.8) * Math.min(1, 0.6 + t * 2);

// Each stroke: x, y, heading, length, bend where it starts, bend where it ends, width, press. Headings and bends are in turns; the bend changes evenly on the way, as in a tendril
const LETTERS = {
  b: [[0.07, 0.43, -0.03, 1.1, -0.41, -1.65, 0.1, BRUSH], [0.21, 0.36, 0.09, 0.38, -0.09, -0.47, 0.07, TEAR]],
  c: [[0.48, 0.26, 0.77, 1.02, -0.56, -1.24, 0.1, SWELL], [0.1, 0.24, 0.3, 0.47, -0.09, 0.06, 0.07, TEAR]],
  d: [[0, 0.4, 0.22, 0.67, -0.4, -1.43, 0.11, BRUSH], [0.25, 0.36, -0.25, 0.37, -0.05, -0.05, 0.07, SWELL]],
  f: [[0.35, 0, 0.14, 0.98, 0.27, 0.59, 0.1, TEAR], [0.33, 0.57, 0.61, 0.43, -0.17, 0.37, 0.06, SWELL]],
  g: [[0, 0.61, 0.13, 0.95, -0.63, -0.99, 0.1, SWELL], [0.28, 0.33, -0.23, 0.38, -0.08, 0.42, 0.08, TEAR]],
  h: [[0, 0.71, 0.73, 0.77, 0.24, 1, 0.09, SWELL], [0.12, 0.43, -0.22, 0.45, 0.17, -0.45, 0.07, SWELL]],
  j: [[0.51, 0, 0.18, 0.7, 0.18, 0.78, 0.11, BRUSH], [0.34, 0.41, -0.65, 0.43, 0.18, 0.53, 0.07, TEAR]],
  k: [[0, 0, 0.29, 0.69, -0.86, 0.72, 0.09, TEAR], [0.12, 0.2, 0.25, 0.49, -0.22, -0.09, 0.09, SWELL]],
  l: [[0.02, 0, 0.29, 1.04, -0.17, -1.31, 0.09, BRUSH]],
  m: [[0.12, 0.67, 0.71, 0.75, 0.56, -0.88, 0.11, BRUSH], [0.13, 0.54, -0.4, 0.49, 0.22, 0.31, 0.09, SWELL]],
  n: [[0.1, 0.62, 0.75, 0.58, 0.19, 1, 0.11, TEAR], [0.15, 0.47, -0.34, 0.5, 0.04, 0.13, 0.08, SWELL]],
  p: [[0.02, 0.09, 0.35, 0.77, -0.84, -0.77, 0.09, SWELL], [0.11, 0.3, 0.21, 0.39, -0.2, 0.31, 0.07, TEAR]],
  q: [[0, 0.64, 0.18, 0.95, -0.88, -0.43, 0.09, SWELL], [0.31, 0.34, -0.23, 0.48, -0.19, -0.34, 0.07, SWELL]],
  r: [[0.47, 0, 0.35, 0.85, -0.38, 0.82, 0.1, SWELL], [0.34, 0.37, 0.11, 0.46, 0.23, 0.53, 0.09, TEAR]],
  s: [[0, 0.31, 0.02, 0.54, 0.1, 1.48, 0.1, SWELL], [0.09, 0.33, -0.12, 0.45, 0.18, -0.54, 0.08, TEAR]],
  t: [[0, 0, 0.21, 0.59, 0.2, -0.37, 0.11, TEAR], [0.07, 0.44, -0.01, 0.48, 0.02, -0.53, 0.08, SWELL]],
  v: [[0.41, 0.05, 0.16, 0.85, 0.5, 0.68, 0.09, SWELL], [0.27, 0.41, 0.69, 0.47, -0.03, 0.53, 0.08, SWELL]],
  w: [[0.34, 0, 0.26, 0.83, 0.46, -0.88, 0.11, SWELL], [0.29, 0.17, 0.48, 0.49, -0.1, -0.46, 0.07, TEAR]],
  x: [[0, 0.12, 0.22, 0.56, -0.85, 0.22, 0.1, BRUSH], [0.14, 0.2, 0.14, 0.5, -0.14, 0.1, 0.07, TEAR]],
  y: [[0.34, 0.52, -0.01, 0.85, -0.68, -0.31, 0.1, BRUSH], [0.42, 0.08, -0.58, 0.46, 0.23, -0.37, 0.07, SWELL]],
  z: [[0, 0.62, 0.75, 0.69, 0.42, -0.48, 0.11, BRUSH], [0.02, 0.52, 0.03, 0.44, -0.01, -0.31, 0.07, TEAR]]
};
const STEM = [[0, 0, 0.23, 0.5, -0.12, 0.3, 0.085, BRUSH]]; // under a vowel that begins a word
// Vowels are marks over the letter before them: strokes, dots [x, y, radius] and rings [x, y, radius, width]
const VOWELS = { a: [[-0.09, 0.02, 0.93, 0.2, 0.3, 0.1, 0.06, TEAR]], e: [[-0.08, -0.02, 0.12, 0.2, -0.45, -0.35, 0.055, SWELL]], i: [[0, 0, 0.034]], o: [[0, 0, 0.058, 0.026]], u: [[-0.07, -0.05, 0.2, 0.22, -0.7, -0.5, 0.055, TEAR]] };

function trace([x, y, heading, long, from, to]) {
  const p = [[x, y]];
  let a = heading * TAU;
  for (let i = 0; i < STEPS; i++) {
    a += ((from + ((to - from) * (i + 0.5)) / STEPS) * TAU) / STEPS;
    x += (Math.cos(a) * long) / STEPS;
    y += (Math.sin(a) * long) / STEPS;
    p.push([x, y]);
  }
  return p;
}

// one stroke's outline, added to a path
function brush(path, stroke, dx, dy) {
  const p = trace(stroke).map(([x, y]) => [x + dx, y + dy]), press = stroke[7], left = [], right = [];
  const half = i => Math.max(0.022, stroke[6] * 1.25 * press(i / STEPS)) / 2;
  p.forEach(([x, y], i) => {
    const [ax, ay] = p[Math.max(0, i - 1)], [bx, by] = p[Math.min(STEPS, i + 1)], k = half(i) / Math.hypot(bx - ax, by - ay);
    left.push([x - (by - ay) * k, y + (bx - ax) * k]);
    right.unshift([x + (by - ay) * k, y - (bx - ax) * k]);
  });
  const start = Math.atan2(p[1][1] - p[0][1], p[1][0] - p[0][0]);
  [...left, ...right].forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y)));
  path.arc(...p[0], half(0), start - Math.PI / 2, start + Math.PI / 2, true);
  path.closePath();
}

// The letters were found at many sizes. Bring them nearer to one height, each with its left edge at 0 and its foot at FEET
const cut = strokes => {
  const p = strokes.flatMap(trace), xs = p.map(q => q[0]), ys = p.map(q => q[1]), x = Math.min(...xs), y = Math.max(...ys), tall = y - Math.min(...ys), k = (0.36 + 0.28 * tall) / tall;
  return { wide: (Math.max(...xs) - x) * k, strokes: strokes.map(([a, b, turn, long, ...rest]) => [(a - x) * k, FEET + (b - y) * k, turn, long * k, ...rest]) };
};
const SIGNS = Object.fromEntries(Object.entries(LETTERS).map(([letter, strokes]) => [letter, cut(strokes)])), CARRIER = cut(STEM);
// a word's signs: a consonant with the vowel after it, or a stem with a vowel
const signs = word => word.match(/[^aeiou][aeiou]?|[aeiou]/g).map(s => (VOWELS[s[0]] ? [CARRIER, s[0]] : [SIGNS[s[0]], s[1]]));
export const width = (word, gap = GAP) => (word === "." ? 0.75 : signs(word).reduce((sum, [sign]) => sum + sign.wide + gap, -gap));

function flower(g, x) {
  const petals = new Path2D();
  for (let i = 0; i < 8; i++) brush(petals, [0.15 * Math.cos((i * TAU) / 8), 0.15 * Math.sin((i * TAU) / 8), i / 8 + 0.02, 0.24, 0.2, 0.7, 0.088, TEAR], x, 0.5);
  g.stroke(petals);
  g.fillStyle = DEEP;
  g.fill(petals);
  for (const [r, colour] of [[0.13, GOLD], [0.055, "#e0503c"]]) {
    g.beginPath();
    g.arc(x, 0.5, r, 0, TAU);
    g.stroke();
    g.fillStyle = colour;
    g.fill();
  }
}

export function write(g, words, from, to) {
  for (const [word, start, end, gap = GAP] of words) {
    if (end < from || start > to) continue;
    g.strokeStyle = INK;
    g.lineWidth = EDGE;
    if (word === ".") { flower(g, (start + end) / 2); continue; }
    const ink = new Path2D(), rings = [];
    let x = start;
    for (const [{ strokes, wide }, vowel] of signs(word)) {
      for (const s of strokes) brush(ink, s, x, 0);
      for (const m of VOWELS[vowel] ?? []) {
        if (m.length === 8) brush(ink, m, x + wide / 2, MARKS);
        else if (m.length === 4) rings.push([x + wide / 2 + m[0], MARKS + m[1], m[2], m[3]]);
        else { ink.moveTo(x + wide / 2 + m[0] + m[2], MARKS + m[1]); ink.arc(x + wide / 2 + m[0], MARKS + m[1], m[2], 0, TAU); }
      }
      x += wide + gap;
    }
    g.stroke(ink);
    g.fillStyle = GOLD;
    g.fill(ink);
    for (const [colour, more] of [[INK, EDGE], [GOLD, 0]]) for (const [cx, cy, r, w] of rings) {
      g.beginPath();
      g.arc(cx, cy, r, 0, TAU);
      g.strokeStyle = colour;
      g.lineWidth = w + more;
      g.stroke();
    }
  }
}

/** A text as the words on the ring: small letters only, and a "." of its own for each flower. What the alphabet has no sign for is left out */
export const read = text => text.toLowerCase().normalize("NFD").replace(/['’]|\p{M}/gu, "").replace(/\./g, " . ").split(/[^a-z.]+/).filter(Boolean);

/** A text as it goes round the ring: { words, gap, apart } for each of its lines, with the gaps that are left between its words and between their letters, measured in the ring's width.
 * Plain sentences are one line. A verse has a "/" between its lines: each has a flower before it and an equal share of the ring, and what it leaves over goes between its letters as well as its words.
 * A gap from 0.2 to 0.7 looks right */
export function lay(text) {
  const verse = text.includes("/"), lines = verse ? text.split("/").map(line => [".", ...read(line.replaceAll(".", " "))]) : [read(text)];
  return lines.map(words => {
    const empty = gap => ROUND / lines.length - words.reduce((sum, word) => sum + width(word, gap), 0);
    if (!verse) return { words, gap: empty(GAP) / words.length, apart: GAP };
    const wider = empty(0) / (empty(0) - empty(GAP) + words.length * WORDS);
    return { words, gap: WORDS * wider, apart: GAP * wider };
  });
}

/** Draws the text on a canvas of SCRIPT_SIZE, with the first word centred at the top of the window. What runs over the end of the canvas goes on below: the two meet on the ring */
export function drawScript(g, w, h) {
  const line = ROUND / LINES, placed = lay(TEXT).flatMap(({ words, gap, apart }, i, { length }) => {
    let x = (i * ROUND) / length - width(words[0], apart) / 2;
    return words.map(word => { const at = x, end = at + width(word, apart); x = end + gap; return [word, at, end, apart]; });
  });
  const [word, start, end, apart] = placed[0];
  placed.push([word, start + ROUND, end + ROUND, apart]);
  g.fillStyle = BAND;
  g.fillRect(0, 0, w, h);
  g.lineJoin = "round";
  for (let i = 0; i < LINES; i++) {
    g.save();
    g.beginPath();
    g.rect(0, (i * h) / LINES, w, h / LINES);
    g.clip();
    g.setTransform(w / line, 0, 0, h / LINES, -i * w, (i * h) / LINES);
    write(g, placed, i * line - 0.1, (i + 1) * line + 0.1);
    g.restore();
  }
}

/** The ring comes from Blender with its texture ten times round. This lays it along the lines instead, clockwise from the top of the window */
export function layScript(ring) {
  const geometry = ring.toNonIndexed(), { position, uv } = geometry.attributes;
  const edges = get => { const all = Array.from({ length: position.count }, (_, i) => get(i)); return (Math.min(...all) + Math.max(...all)) / 2; };
  const cx = edges(i => position.getX(i)), cy = edges(i => position.getY(i));
  for (let i = 0; i < position.count; i += 3) {
    const corners = [i, i + 1, i + 2].map(k => [position.getX(k) - cx, position.getY(k) - cy]);
    const turn = (x, y) => (1.25 - Math.atan2(y, x) / TAU) % 1; // 0 at the top
    const middle = turn(corners[0][0] + corners[1][0] + corners[2][0], corners[0][1] + corners[1][1] + corners[2][1]);
    const line = Math.floor(middle * LINES);
    corners.forEach(([x, y], k) => {
      const off = turn(x, y) - middle;
      uv.setXY(i + k, (middle + off - Math.round(off)) * LINES - line, (line + uv.getY(i + k)) / LINES);
    });
  }
  return geometry;
}
