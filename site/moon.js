// The phase of tonight's real moon, for the one outside the window. ?moon=0.25 shows another: 0 new, 0.25 first quarter,
// 0.5 full, 0.75 last quarter. A still has a full moon, so that pictures made on different days agree.
import { query, STILL } from "./common.js";

const DEG = Math.PI / 180, DAY = 86400e3;

// How far the moon has gone round from the sun, as we see it, from 0 to 1. Meeus, Astronomical Algorithms, ch. 48: the mean
// angle and its six largest corrections. Without them it can be more than half a day out
export function phase(ms) {
  const T = (ms / DAY + 2440587.5 - 2451545) / 36525;
  const D = (297.8501921 + 445267.1114034 * T) * DEG, sun = (357.5291092 + 35999.0502909 * T) * DEG, moon = (134.9633964 + 477198.8675055 * T) * DEG;
  const more = 6.289 * Math.sin(moon) - 2.1 * Math.sin(sun) + 1.274 * Math.sin(2 * D - moon) + 0.658 * Math.sin(2 * D) + 0.214 * Math.sin(2 * moon) + 0.11 * Math.sin(D);
  const turn = (D + more * DEG) / (2 * Math.PI);
  return turn - Math.floor(turn);
}

const asked = parseFloat(query.get("moon"));
export const tonight = () => (Number.isFinite(asked) ? ((asked % 1) + 1) % 1 : STILL ? 0.5 : phase(Date.now()));
