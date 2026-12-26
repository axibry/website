// Ambient sound for the cabin: CC0 / Public Domain field recordings placed in the room,
// paired with subtle Web Audio hums for the stove boiler, orrery, desk terminal and dozing robot.
// The beast that goes by outside is heard as well: its steps land when its feet do (visit.js), and the crickets hush for it.
// Nothing is fetched until the visitor turns sound on. The listener rides on the camera,
// and day/night forest ambience cross-fades with shared.night.
import * as THREE from "three";
import { P, calm } from "./common.js";
import { EVERY, FIRST, BREATH, T2, T3, gone, along, footfalls } from "./visit.js";

// Where each sound stands, in Blender coordinates (x right, y toward window, z up)
export const AT = {
  window:   [0.35,  3.80, 2.00], // outside the great round window
  stove:    [2.55,  0.15, 0.74], // red reactor-stove firebox
  orrery:   [0.64, -0.62, 0.95], // floating holographic star-map projector (Projects)
  terminal: [-2.70, 2.88, 1.15], // round survey terminal on the desk (Writing)
  robot:    [1.95,  2.35, 0.65], // old robot dozing by its charging box (Colophon)
  cat:      [-1.05, 2.54, 1.15], // driftwood cat tree beside the window (About)
};

export const SOURCES = ["room", "window", "stove", "orrery", "terminal", "robot", "cat", "steps", "breath"];
export const COMP_THRESHOLD = -10;

// The orrery's ring speeds and its whole turn in rad/s, as in extras.js (RINGS, animate): they time its chimes
const ORBITS = [0.9, 0.6, 0.4], TURN = 0.15;
const TAU = Math.PI * 2;

export const FILES = {
  fire:         "assets/audio/fire.mp3",
  purr:         "assets/audio/purr.mp3",
  forestDay:    "assets/audio/forest-day.mp3",
  forestNight:  "assets/audio/forest-night.mp3",
  space:        "assets/audio/space.mp3",
  steps:        "assets/audio/steps.mp3",
  breath:       "assets/audio/breath.mp3",
};
// Not loops but sets of short sounds, one every so many seconds, each played by itself (voice)
const SETS = { steps: 1, breath: 2 };
// What window glass does to them. The thinner the pane, the higher up it starts to dull, and this is thin old glass, 2 mm: next to 250 Hz
// it takes 3 dB more off at 500 Hz, 9 at 1000, 15 at 2000 and 16 at 4000, and one high shelf follows that to within a decibel
const GLASS = { hz: 800, db: -16 };
const THUD = { hz: 160, db: -5 }; // less of the very lowest, which the stove hides anyway and small speakers can't play
const ECHO = 0.45; // how much of the room's echo goes with it
const HUSH = 0.65; // how much of the crickets' song stops while it is near
const PURR_HUSH = 0.85; // how much the cats' purring drops while they wake and crane after the beast
const GLAD = [1.4, 2.5]; // how much louder a cat purrs for a visitor who clicks on it: heard from close by, and from across the room

const STORE = "cabin-sound";
const FADE_IN = 0.9;
const FADE_OUT = 0.45;
const SMOOTH = 0.06;

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

// Strip MP3 encoder padding from both ends and crossfade the tail onto the head so loops never click
function seamless(ctx, raw, trimSec = 0.06, xfadeSec = 0.35) {
  const sr = raw.sampleRate;
  const trim = Math.min(Math.floor(trimSec * sr), Math.floor(raw.length * 0.05));
  const usable = raw.length - trim * 2;
  const xf = Math.min(Math.floor(xfadeSec * sr), Math.floor(usable * 0.25));
  const len = Math.max(1, usable - xf);
  const out = ctx.createBuffer(raw.numberOfChannels, len, sr);
  for (let c = 0; c < raw.numberOfChannels; c++) {
    const src = raw.getChannelData(c);
    const dst = out.getChannelData(c);
    for (let i = 0; i < len; i++) dst[i] = src[trim + i];
    for (let i = 0; i < xf; i++) {
      const t = i / xf;
      dst[i] = src[trim + i] * Math.sin(t * Math.PI * 0.5) + src[trim + len + i] * Math.cos(t * Math.PI * 0.5);
    }
  }
  return out;
}

// Soft warm pink-ish noise buffer for subtle timber room air
function makeRoomAir(ctx, seconds = 6) {
  const sr = ctx.sampleRate, len = sr * seconds;
  const buf = ctx.createBuffer(2, len, sr);
  let seed = 1337;
  const rand = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296) * 2 - 1;
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0;
    for (let i = 0; i < len; i++) {
      const w = rand();
      b0 = 0.99886 * b0 + w * 0.0555179;
      b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.96900 * b2 + w * 0.1538520;
      b3 = 0.86650 * b3 + w * 0.3104856;
      b4 = 0.55000 * b4 + w * 0.5329522;
      b5 = -0.7616 * b5 - w * 0.0168980;
      d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + w * 0.5362) * 0.045;
    }
  }
  return seamless(ctx, buf, 0.05, 0.8);
}

function setParam(param, val, now, instant) {
  if (instant) {
    param.setValueAtTime(val, now);
  } else {
    param.setTargetAtTime(val, now, SMOOTH);
  }
}

function makePanner(ctx, pos, refDistance, rolloffFactor) {
  const p = ctx.createPanner();
  p.panningModel = "HRTF";
  p.distanceModel = "inverse";
  p.refDistance = refDistance;
  p.maxDistance = 20;
  p.rolloffFactor = rolloffFactor;
  const v = P(...pos);
  p.positionX.value = v.x;
  p.positionY.value = v.y;
  p.positionZ.value = v.z;
  return p;
}

function loopNode(ctx, buf, rate = 1, offset = 0) {
  const s = ctx.createBufferSource();
  s.buffer = buf;
  s.loop = true;
  s.playbackRate.value = rate;
  s.start(0, offset % buf.duration);
  return s;
}

// The room's answer to a sound that comes in from outside, softly and for about a third of a second: noise that dies away,
// one for each ear, the same every time
function makeEcho(ctx) {
  const sr = ctx.sampleRate, n = Math.round(sr * 0.3), buf = ctx.createBuffer(2, n, sr);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    let seed = 7 + c, low = 0, lower = 0, sum = 0;
    for (let i = 0; i < n; i++) {
      seed = (seed * 16807) % 2147483647;
      low += (seed / 1073741823.5 - 1 - low) * 0.2; // nothing much over 1500 Hz, where the rugs and quilts take it,
      lower += (low - lower) * 0.02; // nor under 140, where it would boom
      d[i] = (low - lower) * Math.min(1, i / (0.012 * sr)) * Math.exp(-i / (0.055 * sr));
      sum += d[i] * d[i];
    }
    for (let i = 0; i < n; i++) d[i] /= Math.sqrt(sum);
  }
  const echo = ctx.createConvolver();
  echo.channelCount = 1;
  echo.channelCountMode = "explicit";
  echo.normalize = false;
  echo.buffer = buf;
  return echo;
}

// Build the full cabin audio graph onto any BaseAudioContext (live AudioContext or OfflineAudioContext)
function buildGraph(ctx, buffers, only = null) {
  const want = name => !only || only.includes(name);

  // Master bus with gentle warm glue and safety limiter
  const master = ctx.createGain();
  master.gain.value = 1;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = COMP_THRESHOLD;
  comp.knee.value = 12;
  comp.ratio.value = 3;
  comp.attack.value = 0.02;
  comp.release.value = 0.25;
  master.connect(comp).connect(ctx.destination);

  // Per-source trim buses (unity gain by default; exposed via CABIN.audio for live mixing/soloing)
  const mix = {};
  function addBus(name) {
    const g = ctx.createGain();
    g.gain.value = 1;
    g.connect(master);
    mix[name] = g;
    return g;
  }

  const timers = [];
  const pingNodes = new Set();
  let pingBooked = 0;
  const winPos = P(...AT.window);
  const camPos = new THREE.Vector3();
  const fwd = new THREE.Vector3();
  const up = new THREE.Vector3();
  const right = new THREE.Vector3();
  const toSrc = new THREE.Vector3();
  const focused = []; // { pos: THREE.Vector3, gain: GainNode, base: number, floor: number, nightBoost: number, sharp: number }

  // sharp > 1 narrows the focus, so a source comes forward only when faced nearly head-on
  function addFocus(pos, base, floor = 0.35, nightBoost = 0, sharp = 1) {
    const g = ctx.createGain();
    g.gain.value = base;
    focused.push({ pos: P(...pos), gain: g, base, floor, nightBoost, sharp });
    return g;
  }

  // ---- 1. Room-wide cabin warmth (subtle interior air so quiet nooks still breathe)
  if (want("room")) {
    const air = loopNode(ctx, makeRoomAir(ctx, 7));
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 320;
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 55;
    const g = ctx.createGain();
    g.gain.value = 0.065;
    air.connect(hp).connect(lp).connect(g).connect(addBus("room"));
  }

  // ---- 2. Alien forest outside the great round window (stereo, day/night crossfade + glass filter)
  let winDayGain = null, winNightGain = null, winDayLp = null, winNightLp = null, winPan = null, winBus = null, crickets = null;
  if (want("window")) {
    winBus = ctx.createGain();
    winBus.gain.value = 0.24;
    winPan = ctx.createStereoPanner();
    winPan.pan.value = 0;

    winDayLp = ctx.createBiquadFilter();
    winDayLp.type = "lowpass";
    winDayLp.frequency.value = 1200;
    winDayLp.Q.value = 0.55;
    winDayGain = ctx.createGain();
    winDayGain.gain.value = 0.34;
    loopNode(ctx, buffers.forestDay, 1, 1.3).connect(winDayLp).connect(winDayGain).connect(winPan);

    winNightLp = ctx.createBiquadFilter();
    winNightLp.type = "lowpass";
    winNightLp.frequency.value = 2600;
    winNightLp.Q.value = 0.55;
    winNightGain = ctx.createGain();
    winNightGain.gain.value = 0;
    crickets = ctx.createGain(); // see hush()
    loopNode(ctx, buffers.forestNight, 1, 0.7).connect(winNightLp).connect(crickets).connect(winNightGain).connect(winPan);

    winPan.connect(winBus).connect(addBus("window"));
  }

  // ---- 3. Red reactor-stove (hearth crackle sample + warm low boiler hum)
  if (want("stove")) {
    const pan = makePanner(ctx, AT.stove, 1.65, 1.1);
    const foc = addFocus(AT.stove, 1.0, 0.42);
    foc.connect(pan).connect(addBus("stove"));

    const fg = ctx.createGain();
    fg.gain.value = 1.05;
    loopNode(ctx, buffers.fire, 1, 2.1).connect(fg).connect(foc);

    // Subtle low metallic reactor/boiler warmth beneath the fire crackle
    const humBus = ctx.createGain();
    humBus.gain.value = 0.072;
    const humLp = ctx.createBiquadFilter();
    humLp.type = "lowpass";
    humLp.frequency.value = 210;
    for (const [hz, amp] of [[61, 0.75], [122.4, 0.28], [183, 0.1]]) {
      const o = ctx.createOscillator();
      o.type = "sine";
      o.frequency.value = hz;
      const g = ctx.createGain();
      g.gain.value = amp;
      o.connect(g).connect(humLp);
      o.start(0);
    }
    // Very slow breathing pressure swell on the reactor
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.13;
    const lfoG = ctx.createGain();
    lfoG.gain.value = 0.016;
    lfo.connect(lfoG).connect(humBus.gain);
    lfo.start(0);
    humLp.connect(humBus).connect(foc);
  }

  // ---- 4. Holographic star-map orrery: each planet strikes one soft glass note per orbit, so the
  // three periods (7.0, 10.5, 15.7 s) drift through a slow polyrhythm that follows the rings, over a
  // faint D3/A3 glow from the sun. Its focus is narrow: clear from the table, faint from the side.
  if (want("orrery")) {
    const pan = makePanner(ctx, AT.orrery, 2.2, 3);
    const foc = addFocus(AT.orrery, 1.0, 0.15, 0.25, 3);
    foc.connect(pan).connect(addBus("orrery"));

    const bus = ctx.createGain();
    bus.gain.value = 0.071;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 3200;
    lp.connect(bus).connect(foc);
    // inner ring E5, middle A4, outer D4; the strike's place in each loop staggers the first notes
    for (const [speed, hz, amp, delay] of [[ORBITS[0], 659.26, 0.5, 0.9], [ORBITS[1], 440, 0.62, 3.4], [ORBITS[2], 293.66, 0.8, 6.2]]) {
      const period = TAU / speed;
      const buf = glassLoop(ctx, period, hz, amp, delay);
      loopNode(ctx, buf).connect(lp);
    }
    const glow = ctx.createGain();
    glow.gain.value = 0.023;
    for (const [hz, amp] of [[146.83, 0.7], [220, 0.3]]) {
      const o = ctx.createOscillator();
      o.frequency.value = hz;
      const g = ctx.createGain();
      g.gain.value = amp;
      o.connect(g).connect(glow);
      o.start(0);
    }
    const lfo = ctx.createOscillator();
    lfo.frequency.value = TURN / TAU;
    const lg = ctx.createGain();
    lg.gain.value = 0.01;
    lfo.connect(lg).connect(glow.gain);
    lfo.start(0);
    glow.connect(foc);
  }

  // ---- 5. Desk survey terminal (analog CRT hum + faint Cassini telemetry + soft radar ping)
  if (want("terminal")) {
    const pan = makePanner(ctx, AT.terminal, 1.0, 1.9);
    const foc = addFocus(AT.terminal, 1.0, 0.2);
    foc.connect(pan).connect(addBus("terminal"));

    // Quiet warm CRT/power-supply hum
    const hum = ctx.createGain();
    hum.gain.value = 0.075;
    for (const [hz, amp] of [[118, 0.72], [236, 0.22], [354, 0.08]]) {
      const o = ctx.createOscillator();
      o.type = "sine";
      o.frequency.value = hz;
      const g = ctx.createGain();
      g.gain.value = amp;
      o.connect(g).connect(hum);
      o.start(0);
    }
    hum.connect(foc);

    // Barely-there alien survey telemetry from NASA Cassini
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 1280;
    bp.Q.value = 1.4;
    const tg = ctx.createGain();
    tg.gain.value = 0.34;
    loopNode(ctx, buffers.space, 0.88, 9.2).connect(bp).connect(tg).connect(foc);

    // Soft muted survey ping every ~3.33 s, synced to screen.js `fract(time * 0.3 + 0.69)`
    const PING_RATE = 0.3, PING_PHASE = 0.69;
    const triggerPing = at => {
      const o = ctx.createOscillator();
      o.type = "sine";
      o.frequency.setValueAtTime(1046.5, at);
      o.frequency.exponentialRampToValueAtTime(987.8, at + 0.18);
      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, at);
      env.gain.linearRampToValueAtTime(0.052, at + 0.012);
      env.gain.exponentialRampToValueAtTime(0.0001, at + 0.36);
      o.connect(env).connect(foc);
      o.start(at);
      o.stop(at + 0.4);
      pingNodes.add(o);
      o.onended = () => pingNodes.delete(o);
    };
    if (ctx instanceof OfflineAudioContext) {
      const dur = ctx.length / ctx.sampleRate;
      for (let t = 1.1; t < dur - 0.5; t += 1 / PING_RATE) triggerPing(t);
    } else {
      const bookPing = () => {
        if (ctx.state !== "running" || calm.matches) return;
        const now = performance.now() / 1000, lag = ctx.outputLatency || 0;
        const a = Math.max(pingBooked, now + lag + 0.06), b = now + lag + 1.2;
        pingBooked = b;
        const shift = ctx.currentTime - now - lag;
        for (let k = Math.ceil(a * PING_RATE + PING_PHASE); ; k++) {
          const t = (k - PING_PHASE) / PING_RATE;
          if (t >= b) break;
          if (t >= a) triggerPing(t + shift);
        }
      };
      timers.push(setInterval(bookPing, 500));
      bookPing();
    }
  }

  // ---- 6. Old robot dozing by its charging box (Colophon) — sleepy low-voltage charging purr
  if (want("robot")) {
    const pan = makePanner(ctx, AT.robot, 0.9, 2.0);
    const foc = addFocus(AT.robot, 1.0, 0.2, 0.25);
    foc.connect(pan).connect(addBus("robot"));

    const robotGain = ctx.createGain();
    robotGain.gain.value = 0.15;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 380;

    // Gentle sleepy fifth drone (82.4 Hz E2 + 164.8 Hz E3 + 247 Hz B3)
    for (const [hz, amp] of [[82.4, 0.65], [164.8, 0.3], [247.2, 0.1]]) {
      const o = ctx.createOscillator();
      o.type = "triangle";
      o.frequency.value = hz;
      const g = ctx.createGain();
      g.gain.value = amp;
      o.connect(g).connect(lp);
      o.start(0);
    }
    // Slow breathing pulse as the robot dozes on charge (0.21 Hz, phase-locked to the night core shader on live playback)
    const breathe = ctx.createOscillator();
    breathe.frequency.value = 0.21;
    if (!(ctx instanceof OfflineAudioContext) && ctx.createPeriodicWave) {
      const phi = (performance.now() / 1000 - 3.2 - ctx.currentTime) * 0.21 * TAU;
      breathe.setPeriodicWave(ctx.createPeriodicWave(new Float32Array([0, Math.sin(phi)]), new Float32Array([0, Math.cos(phi)]), { disableNormalization: true }));
    }
    const bg = ctx.createGain();
    bg.gain.value = 0.04;
    breathe.connect(bg).connect(robotGain.gain);
    breathe.start(0);
    lp.connect(robotGain).connect(foc);
  }

  // ---- 7. Cats on the driftwood cat tree beside the window (About)
  let purrHush = null, purrGlad = null;
  if (want("cat")) {
    const pan = makePanner(ctx, AT.cat, 0.95, 1.85);
    const foc = addFocus(AT.cat, 1.0, 0.25);
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 1800;
    purrHush = ctx.createGain(); // see hush()
    purrGlad = ctx.createGain(); // see glad()
    const g = ctx.createGain();
    g.gain.value = 0.85;
    loopNode(ctx, buffers.purr, 1, 0.3).connect(lp).connect(purrHush).connect(purrGlad).connect(g).connect(foc).connect(pan).connect(addBus("cat"));
  }

  // ---- 8. The beast outside (walker.js): every footfall as that foot comes down, and the breath of something large that has
  // come to smell the window. All of it comes in through the window, so what counts is how near to that the beast is
  const voices = [], waiting = new Set(); // waiting: booked, and not over yet
  const cues = []; // what it does in one visit, each { t: seconds into the visit, play(when, visit) }
  const nearest = Math.min(...footfalls.map(f => f.at.distanceTo(winPos))); // metres from the window: there its steps are loudest
  let echo = null;
  if (want("steps") || want("breath")) {
    const wet = ctx.createGain();
    wet.gain.value = ECHO;
    echo = makeEcho(ctx);
    echo.connect(wet).connect(master);
  }
  // the spot on the window that a sound out there comes in by, on its way to the camera. From behind the wall, that is the window's edge
  const spot = new THREE.Vector3();
  const entry = at => spot.lerpVectors(camPos, at, (winPos.z - camPos.z) / (at.z - camPos.z)).sub(winPos).clampLength(0, 1.2).add(winPos);
  function voice(name, level, lead) { // lead: seconds from the start of a sound to its moment, such as the weight coming down
    const glass = ctx.createBiquadFilter(), thud = ctx.createBiquadFilter(), g = ctx.createGain(), pan = makePanner(ctx, AT.window, 4, 0.85), bus = addBus(name);
    glass.type = "highshelf";
    glass.frequency.value = GLASS.hz;
    glass.gain.value = GLASS.db;
    thud.type = "lowshelf";
    thud.frequency.value = THUD.hz;
    thud.gain.value = THUD.db;
    glass.connect(thud).connect(g).connect(pan).connect(bus).connect(echo);
    voices.push({ g, level });
    return (t, at, pick, gain, rate = 1) => cues.push({ t, play(when, visit) {
      const s = ctx.createBufferSource(), v = ctx.createGain(), sounds = Math.round(buffers[name].duration / SETS[name]);
      s.buffer = buffers[name];
      s.playbackRate.value = rate;
      v.gain.value = gain * Math.min(1, nearest / at.distanceTo(winPos)) ** 4;
      const start = Math.max(ctx.currentTime, when - lead / rate);
      entry(at);
      pan.positionX.setValueAtTime(spot.x, start);
      pan.positionY.setValueAtTime(spot.y, start);
      pan.positionZ.setValueAtTime(spot.z, start);
      s.connect(v).connect(glass);
      s.start(start, (pick(visit) % sounds) * SETS[name], SETS[name] - 0.03);
      waiting.add(s);
      s.onended = () => waiting.delete(s);
    } });
  }
  if (want("steps")) {
    const step = voice("steps", 0.53, 0.095);
    // the fore feet carry more of it. No two steps running are the same, nor two visits
    footfalls.forEach(({ t, at, fore }, i) => step(t, at, visit => i * 3 + (i >> 3) + visit * 5, (fore ? 1 : 0.78) * (1 + 0.16 * Math.sin(i * 7.3)), 1 + 0.05 * Math.sin(i * 4.7)));
  }
  if (want("breath")) { // four blows, then four sniffs
    const breathe = voice("breath", 0.26, 0.05), nose = t => along(gone(t)[0] + 1.6).setY(2.7);
    // it breathes out as its flanks fall (walker.js), more softly on the move, and as they rise at the window it smells the air
    for (let k = 0; k < 8; k++) { const t = ((k + 0.25) * TAU) / BREATH; breathe(t, nose(t), visit => (k + visit) % 4, t > T2 - 1 && t < T3 ? 1 : 0.45); }
    [1.5, 2.1, 2.75].forEach((wait, n) => breathe(T2 + wait, nose(T2), visit => 4 + ((n + visit) % 4), 0.55 + 0.1 * n));
  }
  // Book everything heard between two moments of the page's clock. shift: what turns that clock into the audio's
  function book(a, b, shift) {
    for (let visit = Math.max(0, Math.floor((a - FIRST) / EVERY)); cues.length; visit++) {
      const start = FIRST + visit * EVERY;
      if (start + cues[0].t >= b) return;
      for (const c of cues) if (start + c.t >= a && start + c.t < b) c.play(start + c.t + shift, visit);
    }
  }
  let booked = 0;
  // when the sound goes off, the audio's clock stands still but the beast walks on: what it was about to do would come too late
  function unbook() {
    for (const s of waiting) s.stop();
    waiting.clear();
    booked = 0;
    for (const o of pingNodes) { try { o.stop(); } catch {} }
    pingNodes.clear();
    pingBooked = 0;
  }
  if (cues.length) {
    cues.sort((a, b) => a.t - b.t);
    if (!(ctx instanceof OfflineAudioContext)) timers.push(setInterval(() => { // record() books its own
      if (ctx.state !== "running" || calm.matches) return; // with less motion asked for, it never comes
      const now = performance.now() / 1000, lag = ctx.outputLatency || 0, a = Math.max(booked, now + lag + 0.1); // any sooner would be too late
      booked = now + lag + 1.2;
      book(a, booked, ctx.currentTime - now - lag);
    }, 500));
  }

  // The crickets fall quiet for the beast, and the cats pause their purring while they wake and crane after it.
  // time: seconds on the page's clock, when: the same moment on the audio's
  function hush(time, when, instant = false) {
    const t = calm.matches ? -1 : (time - FIRST) % EVERY; // seconds into a visit. With less motion asked for, there are none
    if (crickets) setParam(crickets.gain, 1 - HUSH * (smoothstep(0, 8, t) - smoothstep(T3 + 4, T3 + 22, t)), when, instant);
    if (purrHush) setParam(purrHush.gain, 1 - PURR_HUSH * (smoothstep(3, 7, t) - smoothstep(T3 + 5, T3 + 12, t)), when, instant);
  }

  // A cat is glad of a visitor's click: its purr swells for a few seconds. eye: where the visitor is
  function glad(eye, when) {
    if (!purrGlad) return;
    const g = purrGlad.gain, much = GLAD[0] + (GLAD[1] - GLAD[0]) * smoothstep(1.5, 5, eye.distanceTo(P(...AT.cat)));
    g.cancelScheduledValues(when);
    g.setTargetAtTime(much, when + 0.35, 0.3);
    g.setTargetAtTime(1, when + 4.6, 1.1);
  }

  // Update AudioListener orientation/position, directional gaze focus, window glass occlusion, and day/night crossfade
  function update(eye, at, night = 0, instant = false, time = performance.now() / 1000) {
    const now = ctx.currentTime;
    camPos.copy(eye);
    fwd.copy(at).sub(eye).normalize();
    up.set(0, 1, 0);
    right.crossVectors(fwd, up).normalize();

    const L = ctx.listener;
    if (L.positionX) {
      setParam(L.positionX, camPos.x, now, instant);
      setParam(L.positionY, camPos.y, now, instant);
      setParam(L.positionZ, camPos.z, now, instant);
      setParam(L.forwardX, fwd.x, now, instant);
      setParam(L.forwardY, fwd.y, now, instant);
      setParam(L.forwardZ, fwd.z, now, instant);
      setParam(L.upX, 0, now, instant);
      setParam(L.upY, 1, now, instant);
      setParam(L.upZ, 0, now, instant);
    } else if (L.setPosition) {
      L.setPosition(camPos.x, camPos.y, camPos.z);
      L.setOrientation(fwd.x, fwd.y, fwd.z, 0, 1, 0);
    }

    const n = clamp(night, 0, 1);

    // Gentle gaze focus: what the camera faces comes warmly forward; things beneath or behind recede
    for (const s of focused) {
      toSrc.copy(s.pos).sub(camPos).normalize();
      const align = smoothstep(0.15, 0.94, toSrc.dot(fwd)) ** s.sharp;
      const gain = s.base * (s.floor + (1 - s.floor) * align) * (1 + s.nightBoost * n);
      setParam(s.gain.gain, gain, now, instant);
    }

    toSrc.copy(winPos).sub(camPos).normalize();
    const facing = smoothstep(0.35, 0.96, toSrc.dot(fwd));
    for (const { g, level } of voices) setParam(g.gain, level * (0.45 + 0.55 * facing), now, instant);
    if (winBus) {
      const near = clamp((9.0 - camPos.distanceTo(winPos)) / 5.0, 0, 1);
      // Opening the glass: strongest when actually close to AND facing the round window (About)
      const open = near * facing;
      setParam(winDayLp.frequency, 1050 + open * 2800, now, instant);
      setParam(winNightLp.frequency, 2200 + open * 3000, now, instant);
      setParam(winBus.gain, 0.16 + open * 0.28 + facing * 0.05, now, instant);
      // Equal-power day <-> night crossfade balanced for perceived loudness
      setParam(winDayGain.gain, Math.cos(n * Math.PI * 0.5) * 0.34, now, instant);
      setParam(winNightGain.gain, Math.sin(n * Math.PI * 0.5) * 0.66, now, instant);
      // Gentle stereo pan toward the window without collapsing stereo width
      setParam(winPan.pan, clamp(toSrc.dot(right) * 0.45, -0.45, 0.45), now, instant);
    }
    hush(time, now, instant);
  }

  return { master, comp, mix, update, hush, glad, book, unbook, timers };
}

// A soft-mallet glass strike loop (a beating fundamental pair + two inharmonic overtones ringing down across the loop
// boundary), synthesized via damped phasor recurrences instead of per-sample sin/exp so first-click audio wake stays fast
function glassLoop(ctx, period, hz, amp, delay) {
  const sr = ctx.sampleRate, len = Math.round(period * sr);
  const buf = ctx.createBuffer(1, len, sr), d = buf.getChannelData(0);
  const start = Math.ceil(delay * sr), u0 = start / sr - delay;
  const maxN = len * 2 - start; // covers current strike and full wrap across the next cycle
  const attackN = Math.ceil(0.006 * sr);
  const partials = [[hz, 1.6, 0.62], [hz + 0.7, 1.3, 0.38], [hz * 2.76, 0.45, 0.2], [hz * 5.4, 0.16, 0.07]];
  for (const [f, tau, w] of partials) {
    const n = Math.min(maxN, Math.ceil(tau * 11.5 * sr)); // -100 dB cutoff
    const dec = Math.exp(-1 / (sr * tau)), step = TAU * f / sr;
    const cs = dec * Math.cos(step), sn = dec * Math.sin(step);
    const e0 = amp * w * Math.exp(-u0 / tau);
    let x = e0 * Math.cos(TAU * f * u0), y = e0 * Math.sin(TAU * f * u0);
    let idx = start % len;
    const atk = Math.min(n, attackN);
    for (let k = 0; k < atk; k++) {
      const m = Math.min(1, (u0 + k / sr) / 0.006);
      d[idx] += y * m;
      const nx = x * cs - y * sn;
      y = x * sn + y * cs;
      x = nx;
      if (++idx === len) idx = 0;
    }
    for (let k = atk; k < n; k++) {
      d[idx] += y;
      const nx = x * cs - y * sn;
      y = x * sn + y * cs;
      x = nx;
      if (++idx === len) idx = 0;
    }
  }
  return buf;
}

async function loadBuffers(ctx, only = null, base = "./", cache = null) {
  const need = new Set();
  const want = name => !only || only.includes(name);
  if (want("stove")) need.add("fire");
  if (want("cat")) need.add("purr");
  if (want("window")) { need.add("forestDay"); need.add("forestNight"); }
  if (want("terminal")) need.add("space");
  for (const name in SETS) if (want(name)) need.add(name);

  const entries = await Promise.all(
    [...need].map(async key => {
      const url = base + FILES[key];
      if (cache?.has(url)) return [key, cache.get(url)];
      const res = await fetch(url);
      if (!res.ok) throw new Error(`audio ${FILES[key]}: ${res.status}`);
      const decoded = await ctx.decodeAudioData(await res.arrayBuffer());
      const buf = SETS[key] ? decoded : seamless(ctx, decoded);
      cache?.set(url, buf);
      return [key, buf];
    }),
  );
  return Object.fromEntries(entries);
}

// Live cabin sound controller wired to the HUD #sound button
export function makeSound(button, only = null) {
  let ctx = null, graph = null, ready = null, fadeTimer = null;
  let want = false, loading = false, wake = null;
  let lastEye = P(-0.1, -5.0, 1.75), lastAt = P(0.12, 0, 1.62), lastNight = 0;
  const tmpAt = new THREE.Vector3();

  // Check if visitor previously opted in
  let saved = false;
  try { saved = localStorage.getItem(STORE) === "1"; } catch {}

  function save(v) {
    try { localStorage.setItem(STORE, v ? "1" : "0"); } catch {}
  }

  function syncBtn() {
    if (!button) return;
    // Never show the button as "on" while silently waiting for a user gesture after reload
    const active = want && !wake;
    const on = active && !loading;
    button.classList.toggle("on", active);
    button.classList.toggle("busy", loading);
    button.setAttribute("aria-pressed", String(active));
    button.setAttribute("aria-busy", String(loading));
    const label = loading ? "Loading cabin sound" : on ? "Turn sound off" : wake ? "Resume cabin sound" : "Turn sound on";
    button.setAttribute("aria-label", label);
    button.title = label;
  }

  function initCtx() {
    if (ctx) return ctx;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) throw new Error("Web Audio unsupported");
    ctx = new AudioCtx();
    return ctx;
  }

  async function ensure() {
    if (ready) return ready;
    loading = true;
    syncBtn();
    const ac = initCtx();
    ready = loadBuffers(ac, only).then(buffers => {
      graph = buildGraph(ac, buffers, only);
      graph.master.gain.setValueAtTime(0.0001, ac.currentTime);
      graph.update(lastEye, lastAt, lastNight, true);
      loading = false;
      syncBtn();
      return graph;
    }).catch(err => {
      loading = false;
      want = false;
      ready = null;
      ac.close().catch(() => {});
      ctx = null;
      syncBtn();
      console.error("sound", err);
      throw err;
    });
    return ready;
  }

  async function fadeIn() {
    clearTimeout(fadeTimer);
    if (!ctx) return;
    if (ctx.state === "suspended") await ctx.resume();
    if (!want || document.hidden || !graph) return;
    graph.update(lastEye, lastAt, lastNight, true);
    const now = ctx.currentTime;
    graph.master.gain.cancelScheduledValues(now);
    graph.master.gain.setValueAtTime(Math.max(0.0001, graph.master.gain.value), now);
    graph.master.gain.linearRampToValueAtTime(1, now + FADE_IN);
  }

  function fadeOut(suspend = true) {
    clearTimeout(fadeTimer);
    if (!ctx || !graph) return;
    const now = ctx.currentTime;
    graph.master.gain.cancelScheduledValues(now);
    graph.master.gain.setValueAtTime(Math.max(0.0001, graph.master.gain.value), now);
    graph.master.gain.linearRampToValueAtTime(0.0001, now + FADE_OUT);
    if (suspend) {
      fadeTimer = setTimeout(() => {
        if (want && !document.hidden) return;
        graph.unbook();
        ctx?.suspend().catch(() => {});
      }, FADE_OUT * 1000 + 60);
    }
  }

  async function turnOn() {
    want = true;
    save(true);
    syncBtn();
    try {
      // Unlock AudioContext synchronously within the user gesture (required by iOS Safari)
      const ac = initCtx();
      if (ac.state === "suspended") ac.resume().catch(() => {});
      await ensure();
      if (want && !document.hidden) await fadeIn();
    } catch {}
  }

  function turnOff() {
    want = false;
    save(false);
    syncBtn();
    fadeOut(true);
  }

  if (button) {
    syncBtn();
    button.addEventListener("click", () => {
      const resuming = !!wake;
      clearWake();
      if (want && !resuming) turnOff();
      else turnOn();
    });
  }

  // If the visitor left sound on in a previous visit, resume on their first gesture (or a single #sound click)
  function clearWake() {
    if (!wake) return;
    removeEventListener("pointerdown", wake, true);
    removeEventListener("keydown", wake, true);
    wake = null;
  }
  if (button && saved) {
    want = true;
    wake = e => {
      if (e.target?.closest?.("#sound")) return; // let the button's own click handler start sound in one click
      if (e.type === "keydown" && (e.key === "Escape" || e.key === "Shift" || e.key === "Control" || e.key === "Alt" || e.key === "Meta")) return;
      clearWake();
      if (want) turnOn();
    };
    syncBtn();
    addEventListener("pointerdown", wake, { capture: true, passive: true });
    addEventListener("keydown", wake, { capture: true, passive: true });
  }

  document.addEventListener("visibilitychange", () => {
    if (!want || !graph) return;
    if (document.hidden) fadeOut(true);
    else fadeIn();
  });
  calm.addEventListener("change", () => { if (calm.matches) graph?.unbook(); });

  // DevTools console helpers (exposed on window.CABIN.audio) for live soloing, muting & level tweaks
  const parseNames = args => args.flatMap(a => String(a).split(",")).map(s => s.trim()).filter(Boolean);
  function rampBus(node, value) {
    const now = ctx.currentTime;
    node.gain.cancelScheduledValues(now);
    node.gain.setValueAtTime(node.gain.value, now);
    node.gain.linearRampToValueAtTime(value, now + 0.02);
  }
  const debug = {
    sources: SOURCES,
    get mix() { return graph?.mix || null; },
    get reduction() { return graph?.comp.reduction ?? 0; },
    levels() {
      if (!graph) return null;
      return Object.fromEntries(Object.entries(graph.mix).map(([k, g]) => [k, Number(g.gain.value.toFixed(3))]));
    },
    solo(...args) {
      if (!graph) return;
      const keep = new Set(parseNames(args));
      for (const [k, g] of Object.entries(graph.mix)) rampBus(g, keep.size === 0 || keep.has(k) ? 1 : 0);
    },
    mute(...args) {
      if (!graph) return;
      const names = parseNames(args);
      for (const k of names.length ? names : Object.keys(graph.mix)) if (graph.mix[k]) rampBus(graph.mix[k], 0);
    },
    unmute(...args) {
      if (!graph) return;
      const names = parseNames(args);
      for (const k of names.length ? names : Object.keys(graph.mix)) if (graph.mix[k]) rampBus(graph.mix[k], 1);
    },
  };

  return {
    debug,
    get state() {
      if (!want) return "off";
      if (loading) return "loading";
      if (wake) return "waiting";
      return ctx?.state === "running" ? "on" : "suspended";
    },
    listen(cam, night) {
      lastEye.copy(cam.position);
      cam.getWorldDirection(tmpAt);
      lastAt.copy(cam.position).add(tmpAt);
      lastNight = night;
      if (graph && ctx?.state === "running") {
        graph.update(lastEye, lastAt, night, false);
      }
    },
    purr() { if (graph && ctx?.state === "running") graph.glad(lastEye, ctx.currentTime); }, // only if the sound is on
  };
}

// Chrome loads its tables for HRTF panners in a thread of their own, and an offline context that begins to render before that
// thread does now and then waits for it for ever. So the first recording makes a panner and gives them a head start. It keeps
// that panner, or the tables would go with the last one, and the next recording would run the same risk
let ears, begun;
const headStart = sampleRate => (begun ??= new Promise(done => {
  ears = new OfflineAudioContext(1, 1, sampleRate).createPanner();
  ears.panningModel = "HRTF";
  setTimeout(done, 250);
}));

// Offline renderer used by tools/listen.mjs to render WAV previews & measure levels
const offlineCache = new Map();
export async function record(eye, at, night = 0, seconds = 20, only = null, base = "./", from = 0, purr = []) {
  const sr = 44100;
  const ctx = new OfflineAudioContext(2, Math.round(sr * seconds), sr);
  const buffers = await loadBuffers(ctx, only, base, offlineCache);
  const graph = buildGraph(ctx, buffers, only);
  graph.update(P(...eye), P(...at), night, true, from);
  graph.book(from, from + seconds, -from);
  for (const t of purr) graph.glad(P(...eye), t); // a cat is clicked on, so many seconds into it
  if (graph.mix.window || graph.mix.cat) for (let t = 0.1; t < seconds; t += 0.1) graph.hush(from + t, t);
  // Gentle 0.4 s fade-in and fade-out for clean WAV auditioning
  const m = graph.master.gain;
  m.setValueAtTime(0.0001, 0);
  m.linearRampToValueAtTime(1, Math.min(0.4, seconds * 0.1));
  m.setValueAtTime(1, Math.max(0.4, seconds - 0.4));
  m.linearRampToValueAtTime(0.0001, seconds);
  await headStart(sr);
  return ctx.startRendering();
}
