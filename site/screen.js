// The desk terminal's round screen: a survey map with a station in the middle, which pings the sites around it.
// The map and the scale round it are painted once. The shader adds the pings, by the time alone (SCREEN_GLSL), so nothing is
// drawn or uploaded again, and they go on as smoothly while the camera moves.
import * as THREE from "three";

const SIZE = 512, MID = SIZE / 2;
const CORNER = [3680, 4728]; // the part of the endless land that the map shows: here the station stands on an island
const CELL = 8;              // the height field's grid, in pixels
const REACH = 209;           // how far a ping spreads: to the rim
const C = { deep: "#0a444f", water: "#0d5560", shelf: "#146b72", land: "#1d8584", line: "#7dffe0", site: "#ff8fb0", mark: "#ffd27a" };

// things to sample: where they are on the map, and their size. Each at another distance, so a ping lights them one by one
const SITES = [[206, 178, 7], [136, 306, 11], [394, 208, 10], [302, 406, 9], [196, 106, 9], [400, 352, 8]];

// ---- the land: gradient noise
const hash = (x, y) => {
  let n = Math.imul(x + 101, 374761393) + Math.imul(y + 57, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};
const ease = t => t * t * t * (t * (t * 6 - 15) + 10);
const mix = (a, b, t) => a + (b - a) * t;

function noise(x, y, salt) {
  const X = Math.floor(x), Y = Math.floor(y), fx = x - X, fy = y - Y;
  const slope = (i, j) => {
    const a = hash(X + i + salt, Y + j) * Math.PI * 2;
    return Math.cos(a) * (fx - i) + Math.sin(a) * (fy - j);
  };
  return mix(mix(slope(0, 0), slope(1, 0), ease(fx)), mix(slope(0, 1), slope(1, 1), ease(fx)), ease(fy));
}

const height = (x, y) => noise(x / 128, y / 128, 0) + 0.4 * noise(x / 64, y / 64, 40) + 0.12 * noise(x / 32, y / 32, 80);

// ---- the map
function drawMap(g) {
  const cells = SIZE / CELL, field = [];
  for (let j = 0; j <= cells; j++) field.push(Array.from({ length: cells + 1 }, (_, i) => height(CORNER[0] + i * CELL, CORNER[1] + j * CELL)));

  // Marching squares. Each cell gives the part of itself above `level` (to fill) and the edge of that part (to stroke)
  function contour(level, fill, width, strength = 1) {
    const above = new Path2D(), edge = new Path2D();
    for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) {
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
  g.fillRect(0, 0, SIZE, SIZE);
  contour(-0.2, C.water, 2, 0.35);
  contour(-0.04, C.shelf, 2, 0.45);
  contour(0.08, C.land, 6); // the shore
  for (const level of [0.16, 0.24, 0.32, 0.4, 0.48, 0.56]) contour(level, null, 3);

  // a scatter of small readings around each site, and the site
  g.fillStyle = C.mark;
  SITES.forEach(([x, y], k) => {
    for (let i = 0; i < 9; i++) {
      const a = hash(i, k) * 7, d = 22 + hash(i, k + 50) * 46, w = 4 + hash(i, k + 90) * 4;
      g.fillRect(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.7, w, w);
    }
  });
  g.fillStyle = C.site;
  for (const [x, y, r] of SITES) {
    g.beginPath();
    g.arc(x, y, r, 0, 7);
    g.fill();
  }
}

// ---- the instruments over it
function drawDial(g) {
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

  // a bearing, picked out on the scale
  g.strokeStyle = C.mark;
  g.lineWidth = 12;
  g.beginPath();
  g.arc(MID, MID, 227, -0.72, -0.44);
  g.stroke();

  // the station
  for (const [r, colour] of [[20, C.deep], [14, C.mark]]) {
    g.fillStyle = colour;
    g.beginPath();
    g.arc(MID, MID, r, 0, 7);
    g.fill();
  }
}

export function makeScreen() {
  const canvas = document.createElement("canvas"), g = canvas.getContext("2d");
  canvas.width = canvas.height = SIZE;
  g.lineCap = g.lineJoin = "round";
  drawMap(g);
  drawDial(g);
  const t = new THREE.CanvasTexture(canvas);
  t.flipY = false;
  t.anisotropy = 8;
  return t;
}

const colour = hex => `vec3(${[1, 3, 5].map(i => (parseInt(hex.slice(i, i + 2), 16) / 255).toFixed(4)).join(",")})`;
// The picture at u, for frag (shaders.js), with `tex` the canvas painted above
export const SCREEN_GLSL = `const vec3 SITES[${SITES.length}]=vec3[](${SITES.map(s => `vec3(${s.map(n => n.toFixed(1)).join(",")})`).join(",")});
float ring(float d,float r,float w,float f){ return 1.-smoothstep(w-f*.5,w+f*.5,abs(d-r)); }
vec3 terminal(vec2 u){
 vec2 q=u*${SIZE}.; float d=length(q-${MID}.),f=max(fwidth(q.x)+fwidth(q.y),.01)*.7;
 vec3 c=texture(tex,u).rgb;
 // a ping spreads from the station, and the sites it has just passed light up. The outermost are still lit as the next one sets off.
 // The .69 is so that stills, taken at 3.2 s, catch it halfway out
 float ping=fract(time*.3+.69)*${REACH}.; if(ping>20.) c=mix(c,${colour(C.mark)},(1.-ping/${REACH}.)*ring(d,ping,2.5,f));
 for(int i=0;i<${SITES.length};i++){ vec2 s=SITES[i].xy; float behind=mod(ping-length(s-${MID}.),${REACH}.);
  if(behind<70.) c=mix(c,${colour(C.site)},ring(length(q-s),SITES[i].z+9.,2.,f)*smoothstep(0.,6.,behind)*smoothstep(70.,50.,behind)); }
 if(carried.w>.5){
  // live moving contact for the beast outside (carried is Three.js x,y,z where -z points out through the window)
  vec2 bp=vec2(${MID}.+carried.x*14.5,${MID}.+carried.z*14.5); float bd=length(bp-${MID}.);
  float vis=smoothstep(-4.9,-3.7,carried.x)*smoothstep(${REACH}.-3.,${REACH}.-18.,bd);
  if(vis>0.){
   vec2 dq=q-bp; float dist=length(dq), diam=abs(dq.x)+abs(dq.y), behind=mod(ping-bd,${REACH}.);
   float flare=smoothstep(0.,5.,behind)*smoothstep(95.,42.,behind);
   float pulse=.55+.45*sin(time*4.5);
   // dark bezel + bright amber-cream diamond beacon + steady faint tracking ring + bold double flare when ping crosses it
   float bezel=1.-smoothstep(12.5-f*.5,12.5+f*.5,diam);
   float core=1.-smoothstep(8.5-f*.5,8.5+f*.5,diam);
   float track=ring(dist,14.5,1.8,f)*(.38+.22*pulse);
   c=mix(c,${colour(C.deep)},bezel*vis*.9);
   c=mix(c,mix(${colour(C.mark)},vec3(1.,.99,.86),flare*.85+.25*pulse),core*vis);
   c=mix(c,${colour(C.mark)},track*vis);
   if(behind<95.){
    float r1=ring(dist,15.+behind*.20,2.8,f)*flare;
    float r2=ring(dist,12.,2.2,f)*smoothstep(0.,4.,behind)*smoothstep(55.,28.,behind);
    c=mix(c,vec3(1.,.97,.80),max(r1,r2*.85)*vis);
   }
  }
 }
 return c; }`;
