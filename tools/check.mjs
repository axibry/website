// node tools/check.mjs [part ...] [--fast] : clicks through the site in a headless browser. Exits 1 if anything fails, or if no check has
// finished for three minutes. Takes a minute and a half without a GPU, half as long with --fast: the same checks on a quicker renderer (browser.mjs).
// Its parts know nothing of each other. Name some to run only those:
//   room   every station with the mouse, nav, Back, Escape, dark mode and #theme; every place is drawn, by day and by night
//   sound  a deep link, #sound, what is kept for the next visit, and the beast's steps
//   kept   the theme kept from the last visit, before anything shows
//   calm   reduced motion, and the site without a post
//   phone  a small upright screen and real touches
//   idle   how often it draws, a cat, the robot, and the site with a post
//   plain  basic.html and the writing posts, without JavaScript and with their #theme, in seconds: for changes to them alone (--lofi means the same)
//
// What it finds must not depend on how fast the computer is, so nothing here waits for a while and then looks:
// - What the page does by itself (the camera's flights, the dusk, the cats) follows the page's clock, which is worked by hand (handClock).
//   Between two steps nothing moves, so no check catches it half way, and __rest() goes on until all has come to rest.
// - What the browser does (a click, news of dark mode, a file, a sound) takes as long as it takes. until() waits for it, and gives up only
//   when it must be broken.
// - Nothing is drawn unless a check looks at the picture. With software rendering frames take so long that the browser would be busy with
//   them nearly all the time, and everything else would come late, by seconds.
import { launch, argv } from "./browser.mjs";
import { compile, readPost } from "./content.mjs";
import http from "http";
import fs from "fs";
import path from "path";

const parts = { room, sound, kept, calm, phone, idle, plain };
const asked = argv.slice(2).map(a => (a === "--lofi" ? "plain" : a)), stranger = asked.find(a => !Object.hasOwn(parts, a));
if (stranger) {
  console.log(`There is no part "${stranger}". Choose from: ${Object.keys(parts).join(", ")}`);
  process.exit(1);
}

const root = path.resolve(import.meta.dirname, "../site");
const MT = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".glb": "model/gltf-binary",
  ".woff2": "font/woff2",
  ".wasm": "application/wasm",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".mp3": "audio/mpeg",
};

// Writing is there only while there are posts (content.mjs). Both ways are checked, whichever holds now: the server below has the
// site twice more, without a post at no-posts/ and with a single one at one-post/
const POST = "a-test";
const variants = { "no-posts": compile([]), "one-post": compile([readPost(POST, "---\ntitle: A test\ndate: 2026-01-02\n---\n\nA post for check.mjs.\n")]) };

const notFound = [];
const audioHits = [];
const srv = http
  .createServer((q, r) => {
    const whole = path.normalize(decodeURIComponent(q.url.split("?")[0])).replace(/\/$/, "/index.html");
    const [, variant, rest] = whole.match(/^\/(no-posts|one-post)(\/.*)$/) ?? [], clean = rest ?? whole;
    const own = variants[variant]?.[clean.slice(1)];
    if (own) return r.writeHead(200, { "content-type": MT[path.extname(clean)] }).end(own);
    if (clean.startsWith("/assets/audio/")) audioHits.push(clean);
    const f = path.join(root, clean);
    fs.readFile(f, (e, b) => {
      if (e) notFound.push(q.url);
      r.writeHead(e ? 404 : 200, { "content-type": MT[path.extname(f)] || "application/octet-stream" });
      r.end(b);
    });
  })
  .listen(0, "127.0.0.1");
await new Promise(r => srv.once("listening", r));

// Gives up when a step never ends. page.evaluate waits for ever, and in December 2026 the browser froze while it recorded the
// beast's steps (since mended: headStart in sound.js): the test ran all night. Every other wait here ends sooner than this.
// Leaving closes the browser too
const PATIENCE = 180000;
let alarm;
function expectMore(last) {
  clearTimeout(alarm);
  alarm = setTimeout(() => {
    console.log("FAIL", `stuck: no check has finished for ${PATIENCE / 60000} minutes. The last one was: ${last}`);
    process.exit(1);
  }, PATIENCE);
}
expectMore("none, it was still starting");

const b = await launch();
const U = `http://127.0.0.1:${srv.address().port}/`;
let bad = 0, count = 0, part = "";
const consoleIssues = [];

const check = (what, ok, detail = "") => {
  if (!ok) bad++;
  count++;
  console.log(ok ? "ok  " : "FAIL", `${part}: ${what}`, ok ? "" : detail);
  expectMore(`${part}: ${what}`);
};

function watch(page) {
  const from = part;
  page.on("pageerror", e => {
    bad++;
    console.log("FAIL", `${from} pageerror:`, e.message);
  });
  page.on("requestfailed", req => {
    // Navigations to about:blank intentionally abort in-flight subresources; ignore net::ERR_ABORTED
    const reason = req.failure()?.errorText || "";
    if (reason === "net::ERR_ABORTED") return;
    bad++;
    console.log("FAIL", `${from} requestfailed:`, req.url(), reason);
  });
  page.on("console", msg => {
    const t = msg.type();
    if (t === "error" || t === "warning") consoleIssues.push(`${from} console.${t}: ${msg.text()}`);
  });
}

// How long to wait for anything, in ms. A wait ends as soon as it can, so a long limit costs time only when something is broken. Once a
// wait has run out, something is, and the next ones needn't be so patient
let limit = 90000;
// wait until fn(arg) holds in the page, and say whether it did. Polled every 50 ms rather than on animation frames, which the hand-driven
// clock holds back
const until = (page, fn, arg) => page.waitForFunction(fn, arg, { timeout: limit, polling: 50 }).then(() => true, () => {
  limit = 10000;
  return false;
});

// The page's clock, worked by hand. __park() stops it, and from then on animation frames come only with __tick(steps, ms), so many of that
// length at once: frame rates, and holding still, are counted rather than waited for. Until then each frame counts as a 60th of a second,
// however long it takes, so that the beast outside comes just as long after the room is shown on any computer.
// The calls that draw are left out unless drawing is on. All else is done for every frame as for a visitor, and counted (CABIN.frames)
function handClock(drawing) {
  const real = window.requestAnimationFrame.bind(window), GL = WebGL2RenderingContext.prototype;
  let clock = 0, due = null, parked = null;
  window.requestAnimationFrame = cb => {
    if (due) return due.push(cb);
    return real(() => {
      cb((clock += 1000 / 60));
      if (due?.length) parked(); // the room has asked for its next frame
    });
  };
  for (const call of ["drawArrays", "drawElements", "drawArraysInstanced", "drawElementsInstanced", "drawRangeElements"]) {
    const draw = GL[call];
    GL[call] = function (...args) {
      if (drawing) draw.apply(this, args);
    };
  }
  // nor does a frame that isn't drawn take the graphics card any time: the page holds one back while two are under way (gpuBusy in stage.js)
  const { getQueryParameter, getSyncParameter } = GL;
  GL.getQueryParameter = function (query, what) {
    return (!drawing && what === this.QUERY_RESULT_AVAILABLE) || getQueryParameter.call(this, query, what);
  };
  GL.getSyncParameter = function (sync, what) {
    return !drawing && what === this.SYNC_STATUS ? this.SIGNALED : getSyncParameter.call(this, sync, what);
  };
  window.__park = () =>
    new Promise(done => {
      due = [];
      parked = done;
    }).then(() => { drawing = false; });
  window.__tick = (steps, ms = 1000 / 60) => {
    for (let i = 0; i < steps; i++) {
      clock += ms;
      for (const cb of due.splice(0)) cb(clock);
    }
  };
  // goes on until the view and the light have come to rest, and says whether they have. What never rests (the smoke, the cats) isn't asked
  window.__rest = () => {
    const look = () => [...CABIN.now, ...CABIN.cam.position, CABIN.night];
    for (let was = look(), same = 0, i = 0; i < 600; i++) {
      window.__tick(1, 100);
      const is = look();
      same = is.every((v, k) => Math.abs(v - was[k]) < 1e-6) ? same + 1 : 0;
      if (same === 3) return true;
      was = is;
    }
    return false;
  };
  // draws what the page shows now, and gives a part of it (left, top, width and height, from 0 to 1) back as pixels, scaled to so many
  const picture = async ([x, y, w, h], across, down) => {
    const { paint } = await import("./stage.js"), copy = document.createElement("canvas"), gl = document.getElementById("gl");
    copy.width = across ?? Math.round(w * gl.width);
    copy.height = down ?? Math.round(h * gl.height);
    const g = copy.getContext("2d", { willReadFrequently: true });
    drawing = true;
    paint();
    drawing = false;
    g.drawImage(gl, x * gl.width, y * gl.height, w * gl.width, h * gl.height, 0, 0, copy.width, copy.height);
    return g.getImageData(0, 0, copy.width, copy.height).data;
  };
  // how many colours there are in a small copy of it, 32 by 18: about 500 in a good picture, and one in a blank one
  window.__show = async () => new Set(new Uint32Array((await picture([0, 0, 1, 1], 32, 18)).buffer)).size;
  // how much of a part of it is as dark as the pen, from 0 to 1
  window.__ink = async part => {
    const c = await picture(part);
    let dark = 0;
    for (let i = 0; i < c.length; i += 4) if (Math.max(c[i], c[i + 1], c[i + 2]) < 70) dark++;
    return (dark * 4) / c.length;
  };
}

// a page of its own, with nothing kept from any other. drawing: whether the room is drawn while it loads
async function visitor({ drawing = false, ...options } = {}) {
  const ctx = await b.newContext({ viewport: { width: 800, height: 450 }, ...options });
  await ctx.addInitScript(handClock, drawing);
  const page = await ctx.newPage();
  page.setDefaultTimeout(limit);
  watch(page);
  return page;
}

// opens the room at an address, and stops its clock once it is shown and has gone on by itself for so many passes (three or four to a frame)
let shut = false; // it didn't open
async function enter(page, address, passes = 6) {
  await page.goto("about:blank"); // with only another # at its end, the browser would stay on the page that it has
  await page.goto(U + address);
  const shown = passes => document.documentElement.classList.contains("shown") && (CABIN.frames > passes || matchMedia("(prefers-reduced-motion:reduce)").matches);
  await until(page, `(${shown})(${passes}) || document.querySelector("#load.sorry")`);
  shut = !(await page.evaluate(shown, passes));
  if (shut) throw new Error("the room doesn't open");
  await page.evaluate(() => window.__park());
}

// a place is right when the camera's goal, the address, the panel and its heading (as written in basic.html) all agree, and the camera
// has come to rest there
const headings = await (async () => {
  const page = await b.newPage();
  await page.goto(U + "one-post/basic.html"); // it has them all
  const found = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll("main>section")].map(s => [s.id, s.querySelector("h2")?.textContent])));
  await page.close();
  return found;
})();
const state = () => ({
  goal: CABIN.goal,
  hash: location.hash,
  open: document.querySelector("#panel").classList.contains("open"),
  h2: document.querySelector("#words h2")?.textContent,
});
async function comesTo(page, goal, hash = goal === "home" ? "" : "#" + goal) {
  const told = await until(
    page,
    ([goal, hash, h2]) => {
      const open = document.querySelector("#panel").classList.contains("open"), h = document.querySelector("#words h2")?.textContent;
      return CABIN.goal === goal && location.hash === hash && open === (goal !== "home") && (goal === "home" || h === h2);
    },
    [goal, hash, headings[goal] ?? null]
  );
  return told && page.evaluate(goal => {
    const { eye, at } = CABIN.places[goal];
    return window.__rest() && [...eye, ...at].every((v, i) => Math.abs(CABIN.now[i] - v) < 0.001);
  }, goal);
}
async function expect(page, what, goal, hash) {
  const ok = await comesTo(page, goal, hash);
  check(what, ok, JSON.stringify({ ...(await page.evaluate(state)), now: await page.evaluate(() => CABIN.now.slice(0, 6).map(v => +v.toFixed(3))) }));
}

// how dark it is after each tenth of a second, once the page has heard that it is to be night (1) or day (0): its button says so. News of the
// system's mode comes only with the browser's next frame
async function dusk(page, to) {
  if (!(await until(page, to => document.getElementById("theme").getAttribute("aria-pressed") === String(!!to), to))) return ["its button doesn't say so"];
  return page.evaluate(() => Array.from({ length: 40 }, () => {
    window.__tick(1, 100);
    return CABIN.night;
  }));
}
const fades = (seen, to) => seen.at(-1) === to && seen.some(n => n > 0 && n < 1);
const theme = page => page.evaluate(() => ({ theme: document.documentElement.dataset.theme, pressed: document.getElementById("theme").getAttribute("aria-pressed") }));

// ---- a desktop and its mouse
async function room() {
  const page = await visitor({ drawing: true }), show = () => page.evaluate(() => window.__show());
  await enter(page, "?ss=.25", 30); // these are drawn: between them the page waits for the graphics card (gpuBusy), and must not get stuck
  await expect(page, "load", "home");
  const stations = await page.evaluate(() => Object.keys(CABIN.places).filter(k => k !== "home")), colours = { "home by day": await show() };

  // with the mouse there and with Escape back
  let back = true;
  for (const k of stations) {
    const [x, y] = await page.evaluate(k => {
      const { box } = CABIN.places[k], v = box.getCenter(box.min.clone()).project(CABIN.cam);
      return [(v.x * 0.5 + 0.5) * innerWidth, (0.5 - v.y * 0.5) * innerHeight];
    }, k);
    await page.mouse.click(Math.max(4, x), y);
    await expect(page, "click " + k, k);
    colours[k + " by day"] = await show();
    await page.keyboard.press("Escape");
    back = (await comesTo(page, "home")) && back;
  }
  check("escape", back, JSON.stringify(await page.evaluate(state)));

  await page.click('#hud a[href="#links"]');
  await page.evaluate(() => window.__tick(5, 100)); // and somewhere else before it is there
  await page.click('#hud a[href="#projects"]');
  await expect(page, "nav", "projects");
  await page.goBack();
  await expect(page, "back", "links");
  await page.click("#panel .close");
  await expect(page, "close link", "home");
  await page.click('#hud a[href="#about"]');
  await comesTo(page, "about");
  await page.evaluate(() => { location.hash = "#nonsense"; });
  await expect(page, "unknown link", "home", "#nonsense");

  // The system's dark and light mode, through the dusk. Every place is drawn by night too. What the graphics have to complain about lands
  // in the console, which is looked at in the end
  await page.emulateMedia({ colorScheme: "dark" });
  const toDark = await dusk(page, 1);
  check("dark mode", fades(toDark, 1), String(toDark));
  for (const k of [...stations, "home"]) {
    await page.click(k === "home" ? "#panel .close" : `#hud a[href="#${k}"]`);
    colours[k + " by night"] = (await comesTo(page, k)) && (await show());
  }
  check("every place is drawn, by day and by night", Object.values(colours).every(n => n > 300), JSON.stringify(colours));
  await page.emulateMedia({ colorScheme: "light" });
  const toLight = await dusk(page, 0);
  check("light mode", fades(toLight, 0), String(toLight));

  // #theme, and that a change of the system's mode takes over from it
  await page.click("#theme");
  const toNight = await dusk(page, 1), n = await theme(page);
  check("#theme toggle to night", fades(toNight, 1) && n.theme === "night" && n.pressed === "true", JSON.stringify({ toNight, ...n }));
  await page.click("#theme");
  const toDay = await dusk(page, 0), d = await theme(page);
  check("#theme toggle to day", fades(toDay, 0) && d.theme === "day" && d.pressed === "false", JSON.stringify({ toDay, ...d }));
  await page.emulateMedia({ colorScheme: "dark" });
  const yields = await dusk(page, 1), o = await theme(page);
  check("#theme yields to OS scheme change", yields.at(-1) === 1 && o.theme === undefined, JSON.stringify({ yields, ...o }));
}

// ---- #sound: loaded only when it is asked for, starts cleanly, and turns back off
async function sound() {
  const page = await visitor(), button = () =>
    page.evaluate(() => {
      const el = document.getElementById("sound");
      return { state: CABIN.sound, pressed: el.getAttribute("aria-pressed"), on: el.classList.contains("on") };
    });
  const playing = async () => {
    await until(page, () => CABIN.sound === "on");
    const is = await button();
    return [is.state === "on" && is.pressed === "true" && is.on, JSON.stringify({ ...is, fetched: audioHits.length })];
  };
  await enter(page, "?ss=.25#links");
  await expect(page, "deep link", "links");
  const before = await button();
  check("#sound off by default with zero audio fetches", before.state === "off" && before.pressed === "false" && audioHits.length === 0, JSON.stringify({ ...before, audioHits }));
  await page.click("#sound");
  const [on, how] = await playing();
  check("#sound loads assets and turns on", on && audioHits.length >= 7, how);

  // Reloading while opted in must not claim sound is on while silent, and one click on #sound must start it. The same reload shows whether
  // night, chosen by day, is still there: at once, for a dusk would take longer than the few frames so far
  await page.click("#theme");
  await enter(page, "?ss=.25#constructor");
  const { night, theme } = await page.evaluate(() => ({ night: CABIN.night, theme: document.documentElement.dataset.theme }));
  check("#theme's choice outlasts a reload", night === 1 && theme === "night", JSON.stringify({ night, theme }));
  await expect(page, "a link named like a JavaScript built-in", "home", "#constructor");
  const waiting = await button();
  check("#sound reload while opted in stays visually off until gesture", waiting.state === "waiting" && waiting.pressed === "false" && !waiting.on, JSON.stringify(waiting));
  await page.click("#sound");
  check("#sound resumes on a single click after reload", ...(await playing()));
  await page.click("#sound");
  await until(page, () => CABIN.sound === "off" && document.getElementById("sound").getAttribute("aria-pressed") === "false");
  const off = await button();
  check("#sound turns off cleanly", off.state === "off" && off.pressed === "false" && !off.on, JSON.stringify(off));
  await page.click("#theme"); // not sooner: any click after a reload also wakes the sound
  const left = await page.evaluate(() => localStorage.getItem("cabin-theme"));
  check("#theme forgets the choice once it is taken back", left === null, String(left));
  const back = await page.evaluate(() => ["night", null].map(kept => {
    if (kept) localStorage.setItem("cabin-theme", kept);
    else localStorage.removeItem("cabin-theme");
    dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })); // as the Back button does
    return document.documentElement.dataset.theme ?? null;
  }));
  check("back from a plain page, the cabin takes up the choice made there", back[0] === "night" && back[1] === null, JSON.stringify(back));

  // The beast outside is heard as its feet land (visit.js), and not while it is away: recorded offline, as listen.mjs does
  const tread = await page.evaluate(async () => {
    const { record } = await import("./sound.js"), { footfalls, FIRST } = await import("./visit.js");
    const from = FIRST + 7, about = [[0.2, -0.6, 1.85], [0.35, 4, 1.95]];
    const there = await record(...about, 0, 3, ["steps"], "./", from);
    // it keeps away for the first two minutes, and between two visits
    const noise = async from => Math.max(...(await record(...about, 0, 1, ["steps"], "./", from)).getChannelData(0).map(Math.abs));
    const whileAway = Math.max(await noise(15), await noise(FIRST + 52));
    const level = (a, b) => {
      const x = there.getChannelData(0).subarray((a - from) * there.sampleRate, (b - from) * there.sampleRate);
      return Math.sqrt(x.reduce((sum, v) => sum + v * v, 0) / x.length);
    };
    const due = footfalls.map(f => f.t + FIRST).filter(t => t > from + 0.4 && t < from + 2.6);
    const heard = due.filter(t => level(t - 0.03, t + 0.07) > 4 * level(t - 0.22, t - 0.12));
    const crickets = async from => {
      const x = (await record(...about, 1, 1, ["window"], "./", from)).getChannelData(0);
      return Math.sqrt(x.reduce((sum, v) => sum + v * v, 0) / x.length);
    };
    const hush = (await crickets(FIRST + 17)) / (await crickets(FIRST + 57));
    return { due: due.length, heard: heard.length, whileAway, hush };
  });
  check("the beast's steps are heard as its feet land", tread.due === 3 && tread.heard === 3 && tread.whileAway === 0, JSON.stringify(tread));
  check("the crickets fall quiet for it, by night", tread.hush > 0.25 && tread.hush < 0.5, JSON.stringify(tread));
}

// ---- #theme's choice is kept for the next visit, until the system's own mode comes round to it. What the page makes of it is decided
// before anything shows, so the room isn't needed: main.js is held back. That the room follows is checked under sound
async function kept() {
  for (const [system, kept, night, left] of [
    ["light", "night", true, "night"],
    ["dark", "day", false, "day"],
    ["dark", "night", true, null],
    ["light", "day", false, null],
  ]) {
    const page = await b.newPage({ colorScheme: system });
    page.setDefaultTimeout(limit);
    await page.route("**/main.js", r => r.abort());
    await page.addInitScript(kept => localStorage.setItem("cabin-theme", kept), kept);
    await page.goto(U);
    const seen = () => ({
      theme: document.documentElement.dataset.theme ?? null,
      left: localStorage.getItem("cabin-theme"),
      picture: document.querySelector("#load img").currentSrc.split("/").pop(),
    });
    const want = { theme: left, left, picture: night ? "load-window-night.webp" : "load-window.webp" };
    await until(page, ([seen, want]) => JSON.stringify(eval(seen)()) === want, [`(${seen})`, JSON.stringify(want)]);
    const got = await page.evaluate(seen);
    check(`${kept} kept from last time, on a ${system} system`, JSON.stringify(got) === JSON.stringify(want), JSON.stringify(got));
    await page.close();
  }
}

// ---- reduced motion holds still, navigates cleanly, and snaps straight to night. Holding still is no frames drawn in two seconds, and
// straight to night is the first frame after the change showing all of it
async function calm() {
  const page = await visitor({ reducedMotion: "reduce" });
  await enter(page, "no-posts/?ss=.25&creature");
  // frames drawn in two seconds at 60 Hz, after three to settle
  const drawn = () =>
    page.evaluate(() => {
      window.__tick(30, 100);
      const a = CABIN.frames;
      window.__tick(120);
      return CABIN.frames - a;
    });
  const still = await drawn();
  check("reduced motion holds still", still === 0, `frames/2s=${still}`);
  const soon = await page.evaluate(async () => (await import("./visit.js")).FIRST);
  check("?creature brings the beast within seconds", soon < 10, `after ${soon} s`);
  await page.click('#hud a[href="#links"]');
  await expect(page, "reduced motion nav", "links");

  // Without a post there is no Writing in the menu, its address leads home, and the desk is just a desk
  const desk = await page.evaluate(async () => {
    const { STATIONS } = await import("./stations.js"), { P } = await import("./common.js"), canvas = document.getElementById("gl");
    const heard = new Promise(done => addEventListener("hashchange", done, { once: true }));
    location.hash = "#writing";
    await heard;
    window.__tick(3, 100);
    const led = CABIN.goal, [a, b] = STATIONS.writing.box, v = P(...a.map((n, i) => (n + b[i]) / 2)).project(CABIN.cam);
    const at = { pointerType: "mouse", pointerId: 1, isPrimary: true, clientX: (v.x * 0.5 + 0.5) * innerWidth, clientY: (0.5 - v.y * 0.5) * innerHeight };
    const send = type => canvas.dispatchEvent(new PointerEvent(type, at));
    send("pointermove");
    const hand = canvas.classList.contains("hot"), lit = CABIN.lit;
    send("pointerdown");
    send("pointerup");
    window.__tick(3, 100);
    send("pointerleave");
    return { menu: [...document.querySelectorAll("#hud nav a")].map(a => a.hash).join(" "), led, hand, lit, goal: CABIN.goal, hash: location.hash };
  });
  check(
    "without a post, no Writing: not in the menu, by its address or at the desk",
    desk.menu === "#about #projects #links #colophon" && desk.led === "home" && !desk.hand && !desk.lit && desk.goal === "home" && desk.hash === "",
    JSON.stringify(desk)
  );

  // A finger leans the view, which stops where the finger does, without drifting on
  const lean = await page.evaluate(() => {
    const send = (type, clientX) => document.getElementById("gl").dispatchEvent(new PointerEvent(type, { pointerType: "touch", pointerId: 7, isPrimary: true, clientX, clientY: 250 }));
    send("pointerdown", 500);
    send("pointermove", 450);
    send("pointermove", 400);
    window.__tick(5);
    const held = CABIN.cam.position.x;
    send("pointerup", 400);
    window.__tick(30, 100);
    return { held, after: CABIN.cam.position.x, goal: CABIN.goal };
  });
  const idle = await drawn();
  check(
    "reduced motion: the view leans with a finger, and stops with it",
    lean.held > 0.1 && lean.after === lean.held && lean.goal === "home" && idle === 0,
    JSON.stringify({ ...lean, idle })
  );

  await page.emulateMedia({ colorScheme: "dark" });
  const seen = await dusk(page, 1), after = await drawn();
  check("reduced motion goes straight to night, then holds still", seen.every(n => n === 1) && after === 0, `night=${seen} frames/2s=${after}`);
}

// ---- a small upright screen (390x800) and real touches, with the longest menu
async function phone() {
  const page = await visitor({ viewport: { width: 390, height: 800 }, deviceScaleFactor: 2, hasTouch: true });
  await enter(page, "one-post/?ss=2");
  const noOverflow = await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

  // On the way to the window it grows, and the moon outside keeps its size, as for anyone who walks up to one. The wider lens that a phone
  // takes for the other stations would shrink the moon to half of it
  const widths = () => page.evaluate(places => places.map(([x, y, z]) => {
    const [left, right] = [-1, 1].map(side => CABIN.cam.position.clone().set(x + side, z, -y).project(CABIN.cam).x);
    return right - left;
  }), [[0.35, 3.2, 2], [-3.2, 95, 9.4]]); // of two metres at the window, and at the moon
  const far = await widths();
  await page.tap('#hud a[href="#about"]');
  await expect(page, "mobile nav to about", "about");
  const [pane, moon] = (await widths()).map((v, i) => +(v / far[i]).toFixed(3));
  check("a phone comes up to the window, and the moon keeps its size", pane > 1.15 && moon > 0.97 && moon < 1.06, JSON.stringify({ pane, moon }));

  await page.tap('#hud a[href="#projects"]');
  await expect(page, "mobile nav to projects", "projects");
  const sheet = await page.evaluate(() => {
    const panel = document.getElementById("panel");
    for (const slide of panel.getAnimations()) slide.finish(); // it slides up in the browser's own time
    const { width, top, bottom } = panel.getBoundingClientRect();
    return { width: Math.round(width), top: Math.round(top), bottom: Math.round(bottom) };
  });
  check("mobile layout & bottom-sheet panel", noOverflow && sheet.width >= 380 && sheet.top > 150 && sheet.bottom <= 800, JSON.stringify({ noOverflow, sheet }));

  // The lens is so wide at a station that the robot's ribs are 4 pixels thick. With a desktop's pen two thirds of his chest was ink (64% as it
  // is measured here, 44% with a finer one)
  await page.tap('#hud a[href="#colophon"]');
  await comesTo(page, "colophon");
  const ink = await page.evaluate(([x, y, z]) => {
    const { cam } = CABIN, heart = cam.position.clone().set(x, z, -y), metre = 1 / (2 * Math.tan((cam.fov * Math.PI) / 360) * cam.position.distanceTo(heart)); // in heights of the screen
    const v = heart.project(cam), across = (metre * innerHeight) / innerWidth;
    return window.__ink([v.x / 2 + 0.5 - 0.14 * across, 0.5 - v.y / 2 - 0.08 * metre, 0.28 * across, 0.36 * metre]); // from his collar to his hips
  }, [1.958, 2.359, 0.412]);
  check("the robot's ribs show on a phone", ink < 0.54, `${Math.round(ink * 100)}% of his chest is ink`);
  await page.tap("#panel .close");
  await expect(page, "mobile close panel", "home");

  // A finger leans the view, and a phone's narrow picture slides along: two swipes bring in the bed, which it doesn't show at first, and
  // stop where a desktop's picture ends, short of the trunk. They open nothing; a tap on the bed does, and back home the view is as the
  // finger left it. With real touches, so that it shows if the browser takes them for its own
  const cdp = await page.context().newCDPSession(page);
  await page.evaluate(() => {
    window.__lifted = 0;
    for (const type of ["pointerup", "pointercancel"]) addEventListener(type, () => window.__lifted++, true);
  });
  const finger = async ([x, y], ...moves) => { // sets it down, moves it, lifts it, and waits until the page has heard of it all
    const touch = (type, ...touchPoints) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints }), before = await page.evaluate(() => window.__lifted);
    await touch("touchStart", { x, y });
    for (const [x, y] of moves) await touch("touchMove", { x, y });
    await touch("touchEnd");
    await until(page, before => window.__lifted > before, before);
  };
  // once it rests: how far the camera is to the left of home, in metres, and where on the screen the bed is, and the near end of the trunk
  const look = () => page.evaluate(places => {
    window.__rest();
    const { cam, places: { home } } = CABIN, [bed, trunk] = places.map(([x, y, z]) => {
      const v = cam.position.clone().set(x, z, -y).project(cam);
      return [Math.round((v.x * 0.5 + 0.5) * innerWidth), Math.round((0.5 - v.y * 0.5) * innerHeight)];
    });
    return { left: +(home.eye.x - cam.position.x).toFixed(4), bed, trunk, goal: CABIN.goal };
  }, [[-3, 0.5, 0.7], [-2.4, -2.48, 0.3]]);
  const before = await look();
  for (let i = 0; i < 2; i++) await finger([40, 500], [140, 520], [240, 520], [350, 520]);
  const after = await look();
  check(
    "swipes lean the view as far as the bed, and no further than a desktop's picture goes",
    after.goal === "home" && after.left > 0.7 && before.bed[0] < 0 && after.bed[0] > 40 && after.bed[0] < 200 && after.trunk[0] < 0,
    JSON.stringify({ before, after })
  );
  await finger(after.bed);
  await expect(page, "a tap on the bed", "links");
  await page.tap("#panel .close"); // a click would bring a mouse, and the view leans after that
  const home = await comesTo(page, "home"), again = await look();
  check("back home, the view is as the finger left it", home && again.left === after.left, JSON.stringify({ after, again }));

  // A mouse leans a window of this shape just as far: how much the view turns depends on the window, not on what leads it
  await page.evaluate(() => addEventListener("pointermove", e => { window.__mouse = e.clientX; }, true));
  const mouse = async x => {
    await page.mouse.move(x, 440);
    await until(page, x => window.__mouse === x, x);
    return look();
  };
  const right = await mouse(389), left = await mouse(0);
  check(
    "a mouse leans a narrow window as far as a finger does",
    right.left < -0.6 && Math.abs(left.left - after.left) < 0.02 && Math.abs(left.bed[0] - after.bed[0]) < 8,
    JSON.stringify({ after, right, left })
  );
}

// ---- how often it draws while nobody does anything, and who in the room answers a click. All of it takes less than two minutes by the
// page's clock, for then the beast comes by, and the room is drawn for it and looks after it
async function idle() {
  const page = await visitor();
  await enter(page, "one-post/?ss=.25");

  // Settle home, measure render passes per painted frame (depth prepass, room, ink, and copyPass when used: 3 or 4), then measure 1 s at 60 Hz
  const { passes, fpsHome } = await page.evaluate(() => {
    window.__tick(60, 100);
    const p0 = CABIN.frames;
    window.__tick(1, 1000);
    const passes = CABIN.frames - p0;
    const a = CABIN.frames;
    window.__tick(60);
    return { passes, fpsHome: (CABIN.frames - a) / Math.max(1, passes) };
  });
  check("idle home throttles to ~30 fps", (passes === 3 || passes === 4) && fpsHome >= 25 && fpsHome <= 35, `passes=${passes} fps=${fpsHome}`);

  // A click on a cat gets an answer, and leads nowhere: the calico, who dozes until then, lifts her head, and lays it down
  // again. The first frame after the click comes five seconds late, as on a slow computer: she must not have missed her turn
  const cat = await page.evaluate(async () => {
    const { RIG } = await import("./cats.js"), raised = () => RIG.crane.value[1].z, canvas = document.getElementById("gl");
    const v = RIG.headP.value[1].clone().applyMatrix4(RIG.catW.value[1]).project(CABIN.cam);
    const at = { pointerType: "mouse", pointerId: 1, isPrimary: true, clientX: (v.x * 0.5 + 0.5) * innerWidth, clientY: (0.5 - v.y * 0.5) * innerHeight };
    const send = type => canvas.dispatchEvent(new PointerEvent(type, at));
    const before = raised();
    send("pointermove");
    const hand = canvas.classList.contains("hot"), lit = CABIN.lit;
    send("pointerdown");
    send("pointerup");
    window.__tick(1, 5000);
    window.__tick(15, 100);
    const up = raised();
    window.__tick(60, 100);
    send("pointerleave");
    return { hand, lit, before, up, later: raised(), goal: CABIN.goal, hash: location.hash };
  });
  check(
    "a click on a cat gets an answer, and leads nowhere",
    cat.hand && !cat.lit && cat.before === 0 && cat.up > 0.02 && cat.later < 0.002 && cat.goal === "home" && cat.hash === "",
    JSON.stringify(cat)
  );

  // The way to a station is drawn at every frame. Static station (#colophon in daytime) should draw 0 frames once settled. It does draw while
  // the robot stirs (robot.js), as it does for a visitor: wait for a second without a frame first; again if it begins just then
  await page.click('#hud a[href="#colophon"]');
  await until(page, () => CABIN.goal === "colophon");
  const flight = await page.evaluate(passes => {
    const a = CABIN.frames;
    window.__tick(30);
    return (CABIN.frames - a) / passes;
  }, passes);
  check("the way to a station is drawn at 60 fps", flight === 30, `${flight} frames in half a second`);
  const arrived = await comesTo(page, "colophon"), drawn = await page.evaluate(() => {
    let drawn = 1;
    for (let tries = 0; tries < 3 && drawn; tries++) {
      for (let a = -1, s = 0; a !== CABIN.frames && s < 60; s++) {
        a = CABIN.frames;
        window.__tick(10, 100);
      }
      const a = CABIN.frames;
      window.__tick(120);
      drawn = CABIN.frames - a;
    }
    return drawn;
  });
  check("idle static station (#colophon) draws 0 frames", arrived && drawn === 0, `passes/2s=${drawn}`);

  // A click on the robot wakes it: it lifts its head, frames are drawn for that, and when it has nodded off again they stop.
  // With a finger, after ten seconds without a frame: a mouse has the page draw as it comes, and hides it if the robot's clock stood still
  const woken = await page.evaluate(async passes => {
    const v = (await import("./common.js")).P(1.93, 2.25, 0.86).project(CABIN.cam);
    const at = { pointerType: "touch", pointerId: 7, isPrimary: true, clientX: (v.x * 0.5 + 0.5) * innerWidth, clientY: (0.5 - v.y * 0.5) * innerHeight };
    const second = () => {
      const a = CABIN.frames;
      window.__tick(30, 1000 / 30);
      return (CABIN.frames - a) / passes;
    };
    window.__tick(80, 100);
    for (const type of ["pointerdown", "pointerup"]) document.getElementById("gl").dispatchEvent(new PointerEvent(type, at));
    window.__tick(20, 100);
    const up = { fps: second(), lift: CABIN.robot.pitch };
    window.__tick(180, 100);
    return { up, asleep: { fps: second(), lift: CABIN.robot.pitch }, goal: CABIN.goal };
  }, passes);
  check(
    "a click wakes the robot, and it nods off again",
    woken.goal === "colophon" && woken.up.fps > 25 && woken.up.lift > 0.15 && woken.asleep.fps === 0 && woken.asleep.lift < 0,
    JSON.stringify(woken)
  );

  // A finger leans a station too, opens nothing with it, and once the view has come to rest nothing is drawn again
  const leaned = await page.evaluate(passes => {
    const send = (type, clientX) => document.getElementById("gl").dispatchEvent(new PointerEvent(type, { pointerType: "touch", pointerId: 7, isPrimary: true, clientX, clientY: 200 }));
    send("pointerdown", 100);
    send("pointermove", 200);
    send("pointermove", 260);
    send("pointerup", 260);
    window.__tick(30, 100);
    const a = CABIN.frames;
    window.__tick(60);
    return { fps: (CABIN.frames - a) / passes, off: CABIN.cam.position.distanceTo(CABIN.places.colophon.eye), goal: CABIN.goal };
  }, passes);
  check("#colophon leans with a finger, and comes to rest", leaned.fps === 0 && leaned.off > 0.05 && leaned.goal === "colophon", JSON.stringify(leaned));

  // Writing desk (#writing in daytime) should tick at IDLE (~30 fps)
  await page.click('#hud a[href="#writing"]');
  const there = await comesTo(page, "writing"), desk = await page.evaluate(passes => {
    const a = CABIN.frames;
    window.__tick(60);
    const posts = [...document.querySelectorAll('#words a[href^="writing/"]')].map(a => a.getAttribute("href"));
    return { fps: (CABIN.frames - a) / passes, off: CABIN.cam.position.distanceTo(CABIN.places.writing.eye), posts: posts.join() };
  }, passes);
  check("the next station starts straight", there && desk.off < 0.001, `off by ${desk.off} m`);
  check("with a post, Writing is there and lists it", desk.posts === `writing/${POST}.html`, desk.posts);
  check("idle writing desk throttles to ~30 fps", desk.fps >= 25 && desk.fps <= 35, `fps=${desk.fps}`);
}

// ---- basic.html and the compiled posts, first without JavaScript. No timer runs and no event comes on such a page, so what it waits for is
// asked for from here
async function plain() {
  const ctx = await b.newContext({ viewport: { width: 1200, height: 800 }, javaScriptEnabled: false }), page = await ctx.newPage();
  watch(page);
  await page.goto(U + "basic.html");
  const pictures = () => page.evaluate(() => [...document.images].map(i => (i.complete && i.naturalWidth > 0 ? null : i.getAttribute("src"))));
  const missing = [], total = (await pictures()).length, since = performance.now();
  for (let i = 0; i < total; i++) {
    await page.evaluate(i => document.images[i].scrollIntoView(), i); // the lazy ones are fetched only then
    while ((await pictures())[i] && performance.now() - since < limit) await new Promise(r => setTimeout(r, 50));
    missing.push(...(await pictures()).slice(i, i + 1).filter(Boolean));
  }
  check("basic.html (no JS) images load", total > 0 && missing.length === 0, JSON.stringify({ total, missing }));

  const posts = await page.evaluate(() => [...document.querySelectorAll('#writing a[href^="writing/"]')].map(a => a.getAttribute("href")));
  let postOk = true;
  for (const href of posts) {
    await page.goto(U + href);
    if (!(await page.evaluate(() => (document.querySelector("article")?.textContent?.trim().length || 0) > 20))) postOk = false;
  }
  check(`writing posts (no JS, ${posts.length} page(s))`, postOk);

  // basic.html without a post, and with one: the section, its link in the menu, and whatever else leads there
  const words = async variant => {
    await page.goto(`${U}${variant}/basic.html`);
    return page.evaluate(() => ({
      sections: [...document.querySelectorAll("main>section")].map(s => s.id).join(" "),
      menu: [...document.querySelectorAll(".stations a")].map(a => a.hash.slice(1)).join(" "),
      there: document.querySelectorAll('[href*="writing"]').length > 0,
    }));
  };
  const without = await words("no-posts"), withOne = await words("one-post");
  check(
    "basic.html has Writing only with a post",
    without.sections === "about projects links colophon" && without.menu === without.sections && !without.there &&
      withOne.sections === "about projects writing links colophon" && withOne.menu === withOne.sections,
    JSON.stringify({ without, withOne })
  );
  check("the plain pages have no dead #theme without JavaScript", await page.evaluate(() => getComputedStyle(document.getElementById("theme")).display === "none"));

  // With JavaScript the button turns all of the page, pictures too, whatever the system's mode; the choice goes along to a post; and
  // taking it back, or a change of the system's mode, forgets it
  for (const system of ["light", "dark"]) {
    const page = await b.newPage({ colorScheme: system });
    page.setDefaultTimeout(limit);
    watch(page);
    const other = { light: "dark", dark: "light" }[system], name = { light: "day", dark: "night" };
    const is = async want => {
      const seen = () => {
        const style = getComputedStyle(document.documentElement), theme = document.getElementById("theme"), banner = document.querySelector(".banner img");
        return JSON.stringify({
          scheme: style.colorScheme,
          paper: style.getPropertyValue("--paper"),
          button: theme.offsetWidth > 0 && theme.title,
          banner: banner && banner.currentSrc.includes("-night"),
          kept: localStorage.getItem("cabin-theme"),
        });
      };
      const night = want.scheme === "dark", all = JSON.stringify({
        scheme: want.scheme, paper: night ? "#23122f" : "#fdf0d8", button: night ? "Switch to day" : "Switch to night",
        banner: want.post ? null : night, kept: want.kept ? name[want.scheme] : null,
      });
      await until(page, ([seen, all]) => eval(seen)() === all, [`(${seen})`, all]);
      const got = await page.evaluate(seen);
      return got === all ? "" : `${got} should be ${all}`;
    };
    const wrong = [];
    await page.goto(U + "one-post/basic.html");
    wrong.push(await is({ scheme: system }));
    await page.click("#theme");
    wrong.push(await is({ scheme: other, kept: true }));
    await page.goto(`${U}one-post/writing/${POST}.html`);
    wrong.push(await is({ scheme: other, kept: true, post: true }));
    await page.click("#theme");
    wrong.push(await is({ scheme: system, post: true }));
    await page.goto(U + "one-post/basic.html");
    await page.click("#theme");
    await page.emulateMedia({ colorScheme: other });
    wrong.push(await is({ scheme: other }));
    await page.emulateMedia({ colorScheme: system });
    wrong.push(await is({ scheme: system }));
    check(`#theme turns the plain pages, on a ${system} system`, !wrong.some(Boolean), wrong.filter(Boolean).join(" | "));
    await page.close();
  }
}

// ---- all of them, or those that were asked for
for (const name of asked.length ? asked : Object.keys(parts)) {
  part = name;
  try {
    await parts[name]();
  } catch (e) {
    check("comes to its end", false, e.message.split("\n")[0]);
  }
  for (const ctx of b.contexts()) await ctx.close();
  if (shut) break; // nor will it for the others
}
part = "all";
check("zero HTTP 404s", notFound.length === 0, notFound.join(", "));
check("zero console warnings/errors", consoleIssues.length === 0, consoleIssues.slice(0, 5).join(" | "));

await b.close();
srv.close();
console.log(bad ? `${bad} failed` : `all ok: ${count} checks in ${Math.round(performance.now() / 1000)} s`);
process.exit(bad ? 1 : 0);
