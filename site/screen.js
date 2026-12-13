// The desk terminal's round screen: a window onto a survey map that scrolls past a small craft.
// The map is drawn once, then slid along under the instruments at every draw.
import * as THREE from "three";

const SIZE = 512, MID = SIZE / 2;
const LENGTH = 1536;        // of the map, which repeats end to end
const CELL = 8;             // the height field's grid, in pixels
const SPEED = 9;            // pixels a second
const C = { deep: "#0a444f", water: "#0d5560", shelf: "#146b72", land: "#1d8584", line: "#7dffe0", site: "#ff8fb0", mark: "#ffd27a" };

// things to sample: where they are on the map, and their size
const SITES = [[150, 130, 10], [186, 168, 7], [352, 330, 11], [120, 520, 9], [392, 610, 7], [366, 655, 11],
  [170, 800, 8], [330, 960, 10], [140, 1110, 11], [112, 1152, 7], [390, 1260, 9], [200, 1400, 8]];

// ---- the land: gradient noise whose rows wrap, so the map's ends meet
const hash = (x, y) => {
  let n = Math.imul(x + 101, 374761393) + Math.imul(y + 57, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};
const ease = t => t * t * t * (t * (t * 6 - 15) + 10);
const mix = (a, b, t) => a + (b - a) * t;

function noise(x, y, rows, salt) {
  const X = Math.floor(x), Y = Math.floor(y), fx = x - X, fy = y - Y;
  const slope = (i, j) => {
    const a = hash(X + i + salt, (Y + j) % rows) * Math.PI * 2;
    return Math.cos(a) * (fx - i) + Math.sin(a) * (fy - j);
  };
  return mix(mix(slope(0, 0), slope(1, 0), ease(fx)), mix(slope(0, 1), slope(1, 1), ease(fx)), ease(fy));
}

const height = (x, y) =>
  noise(x / 128, y / 128, LENGTH / 128, 0) + 0.4 * noise(x / 64, y / 64, LENGTH / 64, 40) + 0.12 * noise(x / 32, y / 32, LENGTH / 32, 80);

// ---- the map
function drawMap() {
  const canvas = document.createElement("canvas");
  canvas.width = SIZE;
  canvas.height = LENGTH;
  const g = canvas.getContext("2d");
  g.lineCap = g.lineJoin = "round";

  const cols = SIZE / CELL, rows = LENGTH / CELL, field = [];
  for (let j = 0; j <= rows; j++) field.push(Array.from({ length: cols + 1 }, (_, i) => height(i * CELL, (j % rows) * CELL)));

  // Marching squares. Each cell gives the part of itself above `level` (to fill) and the edge of that part (to stroke)
  function contour(level, fill, width, strength = 1) {
    const above = new Path2D(), edge = new Path2D();
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const corners = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([x, y]) => [x * CELL, y * CELL, field[y][x] - level]);
      const inside = [], cuts = [];
      corners.forEach((a, k) => {
        const b = corners[(k + 1) % 4];
        if (a[2] > 0) inside.push(a);
        if (a[2] > 0 !== b[2] > 0) {
          const t = a[2] / (a[2] - b[2]), cut = [mix(a[0], b[0], t), mix(a[1], b[1], t)];
          inside.push(cut);
          cuts.push(cut);
        }
      });
      if (fill) inside.forEach(([x, y], k) => (k ? above.lineTo(x, y) : above.moveTo(x, y)));
      for (let k = 0; k + 1 < cuts.length; k += 2) {
        edge.moveTo(...cuts[k]);
        edge.lineTo(...cuts[k + 1]);
      }
    }
    if (fill) {
      g.fillStyle = g.strokeStyle = fill;
      g.lineWidth = 1; // hides the seams between cells
      g.fill(above);
      g.stroke(above);
    }
    g.strokeStyle = C.line;
    g.lineWidth = width;
    g.globalAlpha = strength;
    g.stroke(edge);
    g.globalAlpha = 1;
  }

  g.fillStyle = C.deep;
  g.fillRect(0, 0, SIZE, LENGTH);
  contour(-0.2, C.water, 2, 0.35);
  contour(-0.04, C.shelf, 2, 0.45);
  contour(0.08, C.land, 6); // the shore
  for (const level of [0.16, 0.24, 0.32, 0.4, 0.48, 0.56]) contour(level, null, 3);

  // a scatter of small readings around each site
  g.fillStyle = C.mark;
  SITES.forEach(([x, y], k) => {
    for (let i = 0; i < 9; i++) {
      const a = hash(i, k) * 7, d = 22 + hash(i, k + 50) * 46, w = 4 + hash(i, k + 90) * 4;
      g.fillRect(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.7, w, w);
    }
  });
  return canvas;
}

// ---- the instruments, which stay still
function drawDial() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  const g = canvas.getContext("2d");
  g.lineCap = "round";

  // a dark rim with a scale around it
  g.strokeStyle = C.deep;
  g.lineWidth = 50;
  g.beginPath();
  g.arc(MID, MID, 236, 0, 7);
  g.stroke();
  g.strokeStyle = C.line;
  g.lineWidth = 5;
  g.beginPath();
  g.arc(MID, MID, 209, 0, 7);
  g.stroke();
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2, long = i % 4 === 0;
    g.lineWidth = long ? 6 : 3;
    g.beginPath();
    g.moveTo(MID + Math.cos(a) * 218, MID + Math.sin(a) * 218);
    g.lineTo(MID + Math.cos(a) * (long ? 236 : 227), MID + Math.sin(a) * (long ? 236 : 227));
    g.stroke();
  }

  // the course: a lane from the dock at the bottom to an arrow at the top
  g.globalAlpha = 0.55;
  g.fillStyle = C.deep;
  g.fillRect(MID - 15, 52, 30, 370);
  g.globalAlpha = 1;
  g.lineWidth = 5;
  g.beginPath();
  for (const x of [MID - 15, MID + 15]) {
    g.moveTo(x, 58);
    g.lineTo(x, 400);
  }
  g.stroke();
  g.fillStyle = C.line;
  g.beginPath();
  g.moveTo(MID, 18);
  g.lineTo(MID + 25, 60);
  g.lineTo(MID - 25, 60);
  g.fill();
  g.fillStyle = C.shelf;
  g.strokeStyle = C.mark;
  g.lineWidth = 7;
  g.beginPath();
  g.arc(MID, 424, 32, 0, 7);
  g.fill();
  g.stroke();

  // a bearing, picked out on the scale
  g.lineWidth = 12;
  g.beginPath();
  g.arc(MID, MID, 227, -0.72, -0.44);
  g.stroke();
  return canvas;
}

export function makeScreen() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  const g = canvas.getContext("2d"), map = drawMap(), dial = drawDial();
  const t = new THREE.CanvasTexture(canvas);
  t.flipY = false;
  t.anisotropy = 8;

  const ring = (x, y, r, colour, width) => {
    g.strokeStyle = colour;
    g.lineWidth = width;
    g.beginPath();
    g.arc(x, y, r, 0, 7);
    g.stroke();
  };
  const dot = (x, y, r, colour) => {
    g.fillStyle = colour;
    g.beginPath();
    g.arc(x, y, r, 0, 7);
    g.fill();
  };

  return {
    t,
    draw(s) {
      const slid = Math.round(s * SPEED) % LENGTH; // whole pixels, so the join stays invisible
      g.drawImage(map, 0, slid);
      g.drawImage(map, 0, slid - LENGTH);

      // a ping spreads from the craft, and the sites it has just passed light up
      const ping = ((s * 0.3) % 1) * 209;
      g.globalAlpha = 1 - ping / 209;
      ring(MID, MID, ping, C.mark, 5);
      g.globalAlpha = 1;
      for (const [x, along, r] of SITES) {
        const y = (along + slid) % LENGTH, behind = ping - Math.hypot(x - MID, y - MID);
        dot(x, y, r, C.site);
        if (behind > 0 && behind < 70) ring(x, y, r + 9, C.site, 4);
      }

      g.drawImage(dial, 0, 0);
      dot(MID, MID, 20, C.deep);
      dot(MID, MID, 14, C.mark);
      t.needsUpdate = true;
    },
  };
}
