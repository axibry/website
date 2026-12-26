// The timetable of the beast's visits: when it comes, the way it goes, how far along it is, and when each foot lands.
// walker.js draws it from this and sound.js plays its steps, so that what is seen and what is heard agree.
// Seconds count from the start of a visit, metres from the start of its path.
import * as THREE from "three";
import { P, query } from "./common.js";

export const EVERY = 120;   // seconds from one visit to the next
// The first starts this long after the page opened: it is there for those who stay a while. ?creature: for those who work on it.
// Stills and the loading picture (1.8 to 4.6 s) never see it
export const FIRST = query.has("creature") ? 8 : 120;
export const SPEED = 0.62;  // metres a second
export const LOOK = 6;      // seconds it stands and looks in
export const EASE = 1.6;    // seconds to stop, and to set off again
export const SIZE = 1.22;
export const BREATH = 1.5;  // its flanks rise and fall with the sine of this many radians a second

// ---- where it goes: Blender's x and y, between the trees and round the toadstools
const PATH = [[-7.2, 8.3], [-5, 8.6], [-3.35, 8.95], [-0.9, 9.75], [1.5, 10], [4.3, 10], [6.4, 9.9], [8.6, 9.6]];
export const curve = new THREE.CatmullRomCurve3(PATH.map(([x, y]) => P(x, y, 0)));
export const LENGTH = curve.getLength();
const reach = x => { let i = 0; while (i < 400 && curve.getPointAt(i / 400).x < x) i++; return (i / 400) * LENGTH; };
export const HALT = reach(1.0); // where it stops: in the middle of the window, seen from home
// the point s metres along, straight on past either end
export function along(s) { const u = THREE.MathUtils.clamp(s / LENGTH, 0, 1); return curve.getPointAt(u).addScaledVector(curve.getTangentAt(u), s - u * LENGTH); }

// ---- how far along it is, t seconds into a visit, and how much it is standing still (0..1)
export const smooth = u => u * u * (3 - 2 * u);
const half = u => u * u * u - (u * u * u * u) / 2;
export const T1 = (HALT - (SPEED * EASE) / 2) / SPEED, T2 = T1 + EASE, T3 = T2 + LOOK, T4 = T3 + EASE; // it slows, stands, sets off, is at full pace
export function gone(t) {
  if (t < T1) return [t * SPEED, 0];
  if (t < T2) { const u = (t - T1) / EASE; return [HALT - (SPEED * EASE) / 2 + SPEED * EASE * (u - half(u)), smooth(u)]; }
  if (t < T3) return [HALT, 1];
  if (t < T4) { const u = (t - T3) / EASE; return [HALT + SPEED * EASE * half(u), 1 - smooth(u)]; }
  return [HALT + (SPEED * EASE) / 2 + (t - T4) * SPEED, 0];
}
// the other way round: when it has gone s metres
function reached(s) {
  let from = s < HALT ? s / SPEED : T3, to = s < HALT ? T2 : T4 + (s - HALT) / SPEED;
  for (let k = 0; k < 40; k++) { const mid = (from + to) / 2; if (gone(mid)[0] < s) from = mid; else to = mid; }
  return to;
}

// ---- its feet: how far each stands before or behind the middle (in the beast's own metres), its side, and when in a stride it steps
export const FEET = [[-0.62, 1, 0], [0.56, 1, 0.25], [-0.62, -1, 0.5], [0.56, -1, 0.75]];
export const STRIDE = 1.62 * SIZE, DOWN = 0.8; // metres to a full stride, and how much of it each foot spends on the ground
export const LATE = 0.02; // it stops this much of a stride after the first foot has come down
// every footfall of a visit in turn: when, where, and whether it is a fore foot. It is heard for some way before and after it can be seen
const BEYOND = 3.5;
export const footfalls = FEET.flatMap(([x, , phase]) => {
  const list = [];
  for (let n = Math.ceil((-BEYOND - HALT) / STRIDE + LATE + phase); ; n++) {
    const s = HALT + (n - LATE - phase) * STRIDE;
    if (s > LENGTH + BEYOND) return list;
    list.push({ t: reached(s), at: along(s + (DOWN * STRIDE) / 2 + x * SIZE), fore: x > 0 });
  }
}).sort((a, b) => a.t - b.t);
