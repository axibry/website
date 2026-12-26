// Small things every module needs.
import * as THREE from "three";

// ?still: one fixed frame, for previews (&eye=x,y,z&at=x,y,z: from anywhere). ?ss=: supersampling. ?lit=: a station to highlight.
// ?lamps: work out the night lamps live from lamps.js, without shadows, instead of using the baked light.
// ?solo=: comma-separated sound sources to audition live (room,window,stove,orrery,terminal,robot,cat,steps,breath). ?fps: live FPS overlay
// ?moon=0.25: override tonight's lunar phase (0 new, 0.25 first quarter, 0.5 full, 0.75 last quarter; moon.js)
// ?creature: the beast outside sets out 8 s after the page opened, not two minutes (visit.js)
// ?star: bring the nocturnal shooting star after 5 s (and every 10 s after) for testing (extras.js)
export const query = new URLSearchParams(location.search);
export const STILL = query.has("still");

// Blender is z-up: (x,y,z) there is (x,z,-y) here
export const P = (x, y, z) => new THREE.Vector3(x, z, -y);

// .matches is true when the visitor has asked for less motion
export const calm = matchMedia("(prefers-reduced-motion:reduce)");

// .matches is true when the visitor's system is in dark mode. Then it is night in the cabin
export const dark = matchMedia("(prefers-color-scheme:dark)");

export function sorry(text = "The cabin couldn’t be drawn here.") {
  let load = document.getElementById("load");
  if (!load) {
    load = Object.assign(document.createElement("div"), { id: "load" });
    load.setAttribute("role", "status");
    document.body.append(load);
  }
  load.className = "sorry";
  load.innerHTML = `<p>${text}<br><a href="basic.html">Read the basic HTML page</a></p>`;
  return load;
}
