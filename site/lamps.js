// The lights in the room: [where, colour, reach in metres]. Positions are Blender's. They are placed by hand and must follow the model.
// By day the sun does most of the work, and five lamps are enough.
export const DAY = [
  [[2.0, -0.3, 0.75], [1.35, 0.62, 0.2], 1.5],
  [[-1.35, -1.63, 2.35], [1.25, 0.85, 0.4], 1.5],
  [[-4.24, 0.95, 1.08], [1.4, 0.92, 0.42], 1.55],
  [[0.35, 2.3, 2.0], [0.75, 1.15, 0.95], 1.5],
  [[-2.1, 2.65, 1.15], [0.95, 0.92, 0.62], 1.05],
];

// After dark, everything that glows lights what is around it
const FLAME = [1.35, 0.8, 0.3], ROSE = [1.15, 0.5, 0.6], MINT = [0.4, 1.0, 0.9];
export const NIGHT = [
  // the hanging lanterns, as in scene/build.py
  [[-1.35, -1.63, 2.5], FLAME, 1.75],
  [[-1.95, 1.6, 2.45], ROSE, 1.15],
  [[1.9, 1.55, 2.55], FLAME, 1.25],
  [[1.05, -1.63, 2.72], MINT, 0.8],
  [[-3.0, -3.2, 2.3], FLAME, 1.7],
  [[-0.45, -1.63, 2.8], ROSE, 0.7],
  [[2.35, -1.63, 2.58], FLAME, 1.25],
  [[0.0, 0.9, 3.1], FLAME, 1.6],
  [[1.95, -0.4, 0.75], [1.6, 0.6, 0.16], 1.65],  // the stove's fire
  [[-4.24, 0.95, 1.08], FLAME, 1.7],             // candles by the bed
  [[-1.88, 2.66, 0.92], FLAME, 0.7],             // the lantern on the desk
  [[-2.7, 2.6, 1.2], [0.25, 0.95, 0.85], 0.6],   // the terminal
  [[0.62, -0.62, 0.97], [1.1, 0.8, 0.5], 0.95],  // the orrery
  [[1.75, 1.75, 0.95], [1.0, 0.62, 0.5], 1.0],   // the robot's eyes and chest
];
export const NIGHT_LAMPS = NIGHT.length;
