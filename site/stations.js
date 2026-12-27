// The places in the room. Positions are Blender's (x right, y into the room, z up).
// eye, at: where the camera stands and looks.  box: what you can click, and what lights up.
// pane: this view goes out through the window, which is so much of the way from eye to at (view.js keeps the lens for it).
export const STATIONS={
 about:   {eye:[.2,-.6,1.85],  at:[.35,4,1.95],   pane:.83, box:[[-1.55,2.85,.15],[2.2,3.35,3.85]]},
 projects:{eye:[-.1,-2.5,1.5], at:[.72,-.62,.62], box:[[-.2,-1.35,0],[1.7,-.15,.78]]},
 writing: {eye:[-1.75,1.0,1.55],at:[-2.62,2.9,1.1],box:[[-3.5,1.85,0],[-1.6,3.2,2.65]]},
 links:   {eye:[-.65,-1.18,1.48],at:[-4.15,-.22,1.10],box:[[-5.4,-1.9,0],[-3.0,1.5,2.5]]},
 colophon:{eye:[1.15,.95,1.1],  at:[1.98,2.4,.62], box:[[1.35,1.5,0],[2.4,2.75,1.2]]} };
