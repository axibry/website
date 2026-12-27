// node tools/check.mjs [--lofi] [--fast] : clicks through the site in a headless browser (stations, a cat, nav, Back, Escape, deep links,
// dark mode, #theme toggle and its memory, reduced motion, idle frame throttling, a phone and its swipes, and no-JS basic.html).
// Exits 1 if anything fails, or if no check has finished for three minutes. Takes a few minutes without a GPU, nearly all of
// it in the 3D cabin: --fast runs the same checks on a quicker renderer (browser.mjs), in about 2. With --lofi it checks only
// the plain pages (basic.html and the writing posts, their pictures, 404s and console), in seconds: for changes to them alone
import { launch } from "./browser.mjs";
import { compile, readPost } from "./content.mjs";
import http from "http";
import fs from "fs";
import path from "path";

const root = path.resolve(import.meta.dirname, "../site");
const LOFI = process.argv.includes("--lofi");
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
// beast's steps (3b, since mended: headStart in sound.js): the test ran all night. Every other wait here ends sooner than this.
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
let bad = 0;
const consoleIssues = [];

const check = (what, ok, detail = "") => {
  if (!ok) bad++;
  console.log(ok ? "ok  " : "FAIL", what, ok ? "" : detail);
  expectMore(what);
};

function watch(page, tag) {
  page.setDefaultTimeout(LONG);
  page.on("pageerror", e => {
    bad++;
    console.log("FAIL", `${tag} pageerror:`, e.message);
  });
  page.on("requestfailed", req => {
    // Navigations to about:blank intentionally abort in-flight subresources; ignore net::ERR_ABORTED
    const reason = req.failure()?.errorText || "";
    if (reason === "net::ERR_ABORTED") return;
    bad++;
    console.log("FAIL", `${tag} requestfailed:`, req.url(), reason);
  });
  page.on("console", msg => {
    const t = msg.type();
    if (t === "error" || t === "warning") consoleIssues.push(`${tag} console.${t}: ${msg.text()}`);
  });
}

// How long to wait for anything, in ms. A wait ends as soon as it can, so a long limit costs time only when something is broken, and a
// short one fails on a slow computer when nothing is: with software rendering the browser may take seconds over a single frame
const LONG = 90000;

const p = await b.newPage({ viewport: { width: 800, height: 450 } });
watch(p, "desktop");
// ready: drawing, and past the loading screen
const ready = (page = p) => page.waitForFunction("window.CABIN&&CABIN.frames>6&&!document.documentElement.classList.contains(\"loading\")", null, { timeout: 120000 });
// wait until fn(arg) holds in the page, and say whether it did. Polled every 50 ms rather than on animation
// frames, which the hand-driven clock holds back
const until = (page, fn, arg, timeout = LONG) => page.waitForFunction(fn, arg, { timeout, polling: 50 }).then(() => true, () => false);

// The page's requestAnimationFrame, driven by hand once parked: __tick(steps, ms) draws that many frames of that length at
// once, so frame rates, and holding still, are counted rather than waited for (groups 4 and 6)
function handClock() {
  const realRAF = window.requestAnimationFrame.bind(window);
  let manual = false,
    clock = 0,
    pending = [],
    onParked = null;
  window.requestAnimationFrame = cb => {
    if (!manual) {
      return realRAF(t => {
        clock = t;
        cb(t);
        if (manual && onParked && pending.length) {
          const r = onParked;
          onParked = null;
          r();
        }
      });
    }
    pending.push(cb);
    return pending.length;
  };
  window.__park = () =>
    new Promise(res => {
      manual = true;
      if (pending.length) res();
      else onParked = res;
    });
  window.__tick = (steps, dt = 1000 / 60) => {
    for (let i = 0; i < steps; i++) {
      clock += dt;
      const q = pending.splice(0);
      for (const cb of q) cb(clock);
    }
  };
}

// a place is right when the camera's goal, the address, the panel and its heading (as written in basic.html) all agree.
// They arrive over a few frames and a fetch: wait until they do. On the hand-driven clock each look draws a frame too
const headings = await (async () => {
  await p.goto(U + "basic.html");
  return p.evaluate(() =>
    Object.fromEntries([...document.querySelectorAll("main>section")].map(s => [s.id, s.querySelector("h2")?.textContent]))
  );
})();

const state = () => ({
  goal: CABIN.goal,
  hash: location.hash,
  open: document.querySelector("#panel").classList.contains("open"),
  h2: document.querySelector("#words h2")?.textContent,
});
async function expect(what, goal, hash = goal === "home" ? "" : "#" + goal, page = p) {
  const ok = await until(
    page,
    ([goal, hash, h2]) => {
      window.__tick?.(1, 100);
      const open = document.querySelector("#panel").classList.contains("open");
      const h = document.querySelector("#words h2")?.textContent;
      return CABIN.goal === goal && location.hash === hash && open === (goal !== "home") && (goal === "home" || h === h2);
    },
    [goal, hash, headings[goal] ?? null]
  );
  check(what, ok, JSON.stringify(await page.evaluate(state)));
}

const middle = k =>
  p.evaluate(k => {
    const b = CABIN.places[k].box;
    const v = b.getCenter(b.min.clone()).project(CABIN.cam);
    return [(v.x * 0.5 + 0.5) * innerWidth, (0.5 - v.y * 0.5) * innerHeight];
  }, k);

const waitNight = async (to, trigger) => {
  await trigger();
  return p.evaluate(
    ([to, LONG]) =>
      new Promise(done => {
        const all = [];
        const t0 = performance.now();
        const look = () => {
          all.push(CABIN.night);
          all.at(-1) === to || performance.now() - t0 > LONG ? done(all) : requestAnimationFrame(look);
        };
        look();
      }),
    [to, LONG]
  );
};

try {
  if (!LOFI) { // the 3D cabin: groups 1 to 6
    // 1. Desktop load, click every station, Escape, HUD nav, Back, Close, deep links
    await p.goto(U + "?ss=.25");
    await ready();
    await expect("load", "home");
    for (const k of await p.evaluate(() => Object.keys(CABIN.places).filter(k => k !== "home"))) {
      const [x, y] = await middle(k);
      await p.mouse.click(Math.max(4, x), y);
      await expect("click " + k, k);
      await p.keyboard.press("Escape");
      await p.waitForFunction(
        () => CABIN.places.home.eye.toArray().every((v, i) => Math.abs(CABIN.now[i] - v) < 0.1),
        null,
        { timeout: 120000 }
      );
    }
    await expect("escape", "home");
    await p.click('#hud a[href="#links"]');
    await p.click('#hud a[href="#projects"]');
    await expect("nav", "projects");
    await p.goBack();
    await expect("back", "links");
    await p.click("#panel .close");
    await expect("close link", "home");
    await p.goto("about:blank");
    await p.goto(U + "?ss=.25#links");
    await ready();
    await expect("deep link", "links");
    await p.goto("about:blank");
    await p.goto(U + "?ss=.25#nonsense");
    await ready();
    await expect("unknown link", "home", "#nonsense");
    await p.goto("about:blank");
    await p.goto(U + "?ss=.25#constructor");
    await ready();
    await expect("a link named like a JavaScript built-in", "home", "#constructor");

    // 2. OS dark/light mode smooth transitions
    for (const [colorScheme, to] of [
      ["dark", 1],
      ["light", 0],
    ]) {
      const seen = await waitNight(to, () => p.emulateMedia({ colorScheme }));
      check(colorScheme + " mode", seen.at(-1) === to && seen.some(n => n > 0 && n < 1), String(seen.slice(-3)));
    }

    // 3. HUD #theme manual toggle + OS scheme change clears manual override
    {
      const toNight = await waitNight(1, () => p.click("#theme"));
      const stN = await p.evaluate(() => ({
        theme: document.documentElement.dataset.theme,
        pressed: document.getElementById("theme")?.getAttribute("aria-pressed"),
      }));
      check(
        "#theme toggle to night",
        toNight.at(-1) === 1 && toNight.some(n => n > 0 && n < 1) && stN.theme === "night" && stN.pressed === "true",
        JSON.stringify({ tail: toNight.slice(-3), ...stN })
      );

      const toDay = await waitNight(0, () => p.click("#theme"));
      const stD = await p.evaluate(() => ({
        theme: document.documentElement.dataset.theme,
        pressed: document.getElementById("theme")?.getAttribute("aria-pressed"),
      }));
      check(
        "#theme toggle to day",
        toDay.at(-1) === 0 && toDay.some(n => n > 0 && n < 1) && stD.theme === "day" && stD.pressed === "false",
        JSON.stringify({ tail: toDay.slice(-3), ...stD })
      );

      // We're in manual "day" override while OS is "light"; switching OS to "dark" should clear the override and follow OS
      const osDark = await waitNight(1, () => p.emulateMedia({ colorScheme: "dark" }));
      const cleared = await p.evaluate(() => document.documentElement.dataset.theme === undefined);
      check(
        "#theme yields to OS scheme change",
        cleared && osDark.at(-1) === 1,
        JSON.stringify({ cleared, tail: osDark.slice(-3) })
      );
      await p.emulateMedia({ colorScheme: "light" });
    }

    // 3a. The toggle's choice is kept for the next visit, until the system's own mode comes round to it. What the page makes of it
    // is decided before anything shows, so the room isn't needed: main.js is held back. That the room follows is checked in 3b
    for (const [system, kept, night, left] of [
      ["light", "night", true, "night"],
      ["dark", "day", false, "day"],
      ["dark", "night", true, null],
      ["light", "day", false, null],
    ]) {
      const page = await b.newPage({ colorScheme: system });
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

    // 3b. HUD #sound toggle: lazy-loaded only on click, starts cleanly, and turns back off
    {
      const before = await p.evaluate(() => ({
        state: CABIN.sound,
        pressed: document.getElementById("sound")?.getAttribute("aria-pressed"),
      }));
      check(
        "#sound off by default with zero audio fetches",
        before.state === "off" && before.pressed === "false" && audioHits.length === 0,
        JSON.stringify({ ...before, audioHits })
      );

      await p.click("#sound");
      await p.waitForFunction(() => CABIN.sound === "on");
      const onSt = await p.evaluate(() => ({
        state: CABIN.sound,
        pressed: document.getElementById("sound")?.getAttribute("aria-pressed"),
        cls: document.getElementById("sound")?.classList.contains("on"),
      }));
      check(
        "#sound loads assets and turns on",
        onSt.state === "on" && onSt.pressed === "true" && onSt.cls && audioHits.length >= 7,
        JSON.stringify({ ...onSt, fetched: audioHits.length })
      );

      // Reloading while opted in must not claim sound is on while silent, and one click on #sound must start it. The same reload
      // shows whether night, chosen by day, is still there: at once, for a dusk would take longer than the few frames so far
      await p.click("#theme");
      await p.goto("about:blank");
      await p.goto(U + "?ss=.25");
      await ready();
      const kept = await p.evaluate(() => ({ night: CABIN.night, theme: document.documentElement.dataset.theme }));
      check("#theme's choice outlasts a reload", kept.night === 1 && kept.theme === "night", JSON.stringify(kept));
      const waitSt = await p.evaluate(() => ({
        state: CABIN.sound,
        pressed: document.getElementById("sound")?.getAttribute("aria-pressed"),
        cls: document.getElementById("sound")?.classList.contains("on"),
      }));
      check(
        "#sound reload while opted in stays visually off until gesture",
        waitSt.state === "waiting" && waitSt.pressed === "false" && !waitSt.cls,
        JSON.stringify(waitSt)
      );
      await p.click("#sound");
      await p.waitForFunction(() => CABIN.sound === "on");
      const resumeSt = await p.evaluate(() => ({
        state: CABIN.sound,
        pressed: document.getElementById("sound")?.getAttribute("aria-pressed"),
        cls: document.getElementById("sound")?.classList.contains("on"),
      }));
      check(
        "#sound resumes on a single click after reload",
        resumeSt.state === "on" && resumeSt.pressed === "true" && resumeSt.cls,
        JSON.stringify(resumeSt)
      );

      await p.click("#sound");
      await until(p, () => CABIN.sound === "off" && document.getElementById("sound")?.getAttribute("aria-pressed") === "false");
      const offSt = await p.evaluate(() => ({
        state: CABIN.sound,
        pressed: document.getElementById("sound")?.getAttribute("aria-pressed"),
        cls: document.getElementById("sound")?.classList.contains("on"),
      }));
      check(
        "#sound turns off cleanly",
        offSt.state === "off" && offSt.pressed === "false" && !offSt.cls,
        JSON.stringify(offSt)
      );
      await p.click("#theme"); // not sooner: any click after a reload also wakes the sound
      const left = await p.evaluate(() => localStorage.getItem("cabin-theme"));
      check("#theme forgets the choice once it is taken back", left === null, String(left));

      // The beast outside is heard as its feet land (visit.js), and not while it is away: recorded offline, as listen.mjs does
      const tread = await p.evaluate(async () => {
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
      check(
        "the beast's steps are heard as its feet land",
        tread.due === 3 && tread.heard === 3 && tread.whileAway === 0,
        JSON.stringify(tread)
      );
      check("the crickets fall quiet for it, by night", tread.hush > 0.25 && tread.hush < 0.5, JSON.stringify(tread));
    }

    // 4. Reduced motion holds still, navigates cleanly, and snaps straight to night. On the hand-driven clock: holding still
    // is no frames drawn in two seconds of ticks, and straight to night is the first frame after the change showing all of it
    await p.close();
    {
      const ctx = await b.newContext({ viewport: { width: 800, height: 450 }, reducedMotion: "reduce" });
      await ctx.addInitScript(handClock);
      const rp = await ctx.newPage();
      watch(rp, "calm");
      await rp.goto(U + "no-posts/?ss=.25&creature");
      await rp.waitForFunction("window.CABIN&&CABIN.frames>3", null, { timeout: 120000 });
      await rp.evaluate(() => window.__park());
      // frames drawn in two seconds at 60 Hz, after three to settle
      const drawn = () =>
        rp.evaluate(() => {
          window.__tick(30, 100);
          const a = CABIN.frames;
          window.__tick(120, 1000 / 60);
          return CABIN.frames - a;
        });
      const still = await drawn();
      check("reduced motion holds still", still === 0, `frames/2s=${still}`);
      const soon = await rp.evaluate(async () => (await import("./visit.js")).FIRST);
      check("?creature brings the beast within seconds", soon < 10, `after ${soon} s`);
      await rp.click('#hud a[href="#links"]');
      await expect("reduced motion nav", "links", "#links", rp);

      // Without a post there is no Writing in the menu, its address leads home, and the desk is just a desk
      const desk = await rp.evaluate(async () => {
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
      const lean = await rp.evaluate(() => {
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
      await rp.emulateMedia({ colorScheme: "dark" });
      // the page hears of the change with the browser's next frame, which can be seconds away
      await until(rp, () => {
        window.__tick(1);
        return CABIN.night > 0;
      });
      const first = await rp.evaluate(() => CABIN.night);
      const after = await drawn();
      check("reduced motion goes straight to night, then holds still", first === 1 && after === 0, `night=${first} frames/2s=${after}`);
      await ctx.close();
    }

    // 5. Mobile viewport (390x800), with the longest menu: no horizontal overflow, bottom-sheet panel opens & closes
    {
      const mob = await b.newPage({ viewport: { width: 390, height: 800 }, hasTouch: true });
      watch(mob, "mobile");
      await mob.goto(U + "one-post/?ss=.25");
      await ready(mob);
      const noOverflow = await mob.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

      // On the way to the window it grows, and the moon outside keeps its size, as for anyone who walks up to one. The wider lens that
      // a phone takes for the other stations would shrink the moon to half of it
      const widths = () => mob.evaluate(places => places.map(([x, y, z]) => {
        const [left, right] = [-1, 1].map(side => CABIN.cam.position.clone().set(x + side, z, -y).project(CABIN.cam).x);
        return right - left;
      }), [[0.35, 3.2, 2], [-3.2, 95, 9.4]]); // of two metres at the window, and at the moon
      const far = await widths();
      await mob.tap('#hud a[href="#about"]');
      await expect("mobile nav to about", "about", "#about", mob);
      const arrived = await until(mob, () => CABIN.places.about.eye.toArray().every((v, i) => Math.abs(CABIN.now[i] - v) < 0.02));
      const [pane, moon] = (await widths()).map((v, i) => +(v / far[i]).toFixed(3));
      check("a phone comes up to the window, and the moon keeps its size", arrived && pane > 1.15 && moon > 0.97 && moon < 1.06, JSON.stringify({ arrived, pane, moon }));

      await mob.click('#hud a[href="#projects"]');
      await mob.waitForFunction(
        () => document.getElementById("panel").getBoundingClientRect().bottom <= innerHeight + 2,
        null,
        { polling: 200 }
      );
      const panelRect = await mob.evaluate(() => {
        const r = document.getElementById("panel").getBoundingClientRect();
        return { width: Math.round(r.width), top: Math.round(r.top), bottom: Math.round(r.bottom) };
      });
      await expect("mobile nav to projects", "projects", "#projects", mob);
      check(
        "mobile layout & bottom-sheet panel",
        noOverflow && panelRect.width >= 380 && panelRect.top > 150 && panelRect.bottom <= 802,
        JSON.stringify({ noOverflow, panelRect })
      );
      await mob.click("#panel .close");
      await expect("mobile close panel", "home", "", mob);

      // A finger leans the view, and a phone's narrow picture slides along: two swipes bring in the bed, which it doesn't show at
      // first, and stop where a desktop's picture ends, short of the trunk. They open nothing; a tap on the bed does, and back home
      // the view is as the finger left it. With real touches, so that it shows if the browser takes them for its own
      const cdp = await mob.context().newCDPSession(mob);
      const touch = (type, ...touchPoints) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints });
      const spots = () => mob.evaluate(places => places.map(([x, y, z]) => {
        const v = CABIN.cam.position.clone().set(x, z, -y).project(CABIN.cam);
        return [Math.round((v.x * 0.5 + 0.5) * innerWidth), Math.round((0.5 - v.y * 0.5) * innerHeight)];
      }), [[-3, 0.5, 0.7], [-2.4, -2.48, 0.3]]); // where on the screen the bed is, and the near end of the trunk
      // home again, with the flight there over: on the way the camera may already be as far to the side as the lean takes it, while the
      // bed isn't in the picture yet. leant: as far to the left as it goes
      const settled = leant => until(mob, leant => {
        const { eye, at } = CABIN.places.home;
        return CABIN.goal === "home" && [...eye, ...at].every((v, i) => Math.abs(CABIN.now[i] - v) < 0.01) && (!leant || eye.x - CABIN.cam.position.x > 0.7);
      }, leant);
      await settled(false);
      const [before] = await spots();
      for (let i = 0; i < 2; i++) {
        await touch("touchStart", { x: 40, y: 500 });
        for (const x of [140, 240, 350]) await touch("touchMove", { x, y: 520 });
        await touch("touchEnd");
      }
      const leant = await settled(true), [bed, trunk] = await spots();
      check(
        "swipes lean the view as far as the bed, and no further than a desktop's picture goes",
        leant && before[0] < 0 && bed[0] > 40 && bed[0] < 200 && trunk[0] < 0,
        JSON.stringify({ leant, before, bed, trunk })
      );
      await touch("touchStart", { x: bed[0], y: bed[1] });
      await touch("touchEnd");
      await expect("a tap on the bed", "links", "#links", mob);
      await mob.tap("#panel .close"); // a click would bring a mouse, and the view leans after that
      check("back home, the view is as the finger left it", await settled(true), String(await mob.evaluate(() => CABIN.cam.position.x)));
      await mob.close();
    }

    // 6. Idle frame throttling with a deterministic fake rAF clock
    {
      const ctx = await b.newContext({ viewport: { width: 800, height: 450 } });
      await ctx.addInitScript(handClock);
      const fp = await ctx.newPage();
      watch(fp, "clock");
      await fp.goto(U + "one-post/?ss=.25");
      await ready(fp);
      await fp.evaluate(() => window.__park());

      // Settle home, measure render passes per painted frame (depth prepass, room, ink, and copyPass when used: 3 or 4), then measure 1 s at 60 Hz
      const { passes, fpsHome } = await fp.evaluate(() => {
        window.__tick(60, 100);
        const p0 = CABIN.frames;
        window.__tick(1, 1000);
        const passes = CABIN.frames - p0;
        const a = CABIN.frames;
        window.__tick(60, 1000 / 60);
        return { passes, fpsHome: (CABIN.frames - a) / Math.max(1, passes) };
      });
      check(
        "idle home throttles to ~30 fps",
        (passes === 3 || passes === 4) && fpsHome >= 25 && fpsHome <= 35,
        `passes=${passes} fps=${fpsHome}`
      );

      // A click on a cat gets an answer, and leads nowhere: the calico, who dozes until then, lifts her head, and lays it down
      // again. The first frame after the click comes five seconds late, as on a slow computer: she must not have missed her turn
      const cat = await fp.evaluate(async () => {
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

      // Static station (#colophon in daytime) should draw 0 frames once settled. It does draw while the beast outside goes by
      // its corner of the window (walker.js), and while the robot stirs (robot.js), as it does for a visitor: wait for a second
      // without a frame first; again if either begins just then
      await fp.click('#hud a[href="#colophon"]');
      const dfStatic = await fp.evaluate(() => {
        window.__tick(80, 100);
        let drawn = 1;
        for (let tries = 0; tries < 3 && drawn; tries++) {
          for (let a = -1, s = 0; a !== CABIN.frames && s < 60; s++) {
            a = CABIN.frames;
            window.__tick(10, 100);
          }
          const a = CABIN.frames;
          window.__tick(120, 1000 / 60);
          drawn = CABIN.frames - a;
        }
        return drawn;
      });
      check("idle static station (#colophon) draws 0 frames", dfStatic === 0, `passes/2s=${dfStatic}`);

      // A click on the robot wakes it: it lifts its head, frames are drawn for that, and when it has nodded off again they stop.
      // With a finger, after ten seconds without a frame: a mouse has the page draw as it comes, and hides it if the robot's clock stood still
      const face = await fp.evaluate(async () => {
        const v = (await import("./common.js")).P(1.93, 2.25, 0.86).project(CABIN.cam);
        return [(v.x * 0.5 + 0.5) * innerWidth, (0.5 - v.y * 0.5) * innerHeight];
      });
      const woken = await fp.evaluate(([passes, clientX, clientY]) => {
        const second = () => {
          const a = CABIN.frames;
          window.__tick(30, 1000 / 30);
          return (CABIN.frames - a) / passes;
        };
        window.__tick(80, 100);
        for (const type of ["pointerdown", "pointerup"]) {
          document.getElementById("gl").dispatchEvent(new PointerEvent(type, { pointerType: "touch", pointerId: 7, isPrimary: true, clientX, clientY }));
        }
        window.__tick(20, 100);
        const up = { fps: second(), lift: CABIN.robot.pitch };
        window.__tick(180, 100);
        return { up, asleep: { fps: second(), lift: CABIN.robot.pitch }, goal: CABIN.goal };
      }, [passes, ...face]);
      check(
        "a click wakes the robot, and it nods off again",
        woken.goal === "colophon" && woken.up.fps > 25 && woken.up.lift > 0.15 && woken.asleep.fps === 0 && woken.asleep.lift < 0,
        JSON.stringify(woken)
      );

      // A finger leans a station too, opens nothing with it, and once the view has come to rest nothing is drawn again
      const leaned = await fp.evaluate(passes => {
        const send = (type, clientX) => document.getElementById("gl").dispatchEvent(new PointerEvent(type, { pointerType: "touch", pointerId: 7, isPrimary: true, clientX, clientY: 200 }));
        send("pointerdown", 100);
        send("pointermove", 200);
        send("pointermove", 260);
        send("pointerup", 260);
        window.__tick(30, 100);
        const a = CABIN.frames;
        window.__tick(60, 1000 / 60);
        return { fps: (CABIN.frames - a) / passes, off: CABIN.cam.position.distanceTo(CABIN.places.colophon.eye), goal: CABIN.goal };
      }, passes);
      check("#colophon leans with a finger, and comes to rest", leaned.fps === 0 && leaned.off > 0.05 && leaned.goal === "colophon", JSON.stringify(leaned));

      // Writing desk (#writing in daytime) should tick at IDLE (~30 fps)
      await fp.click('#hud a[href="#writing"]');
      const { fps: fpsWriting, off } = await fp.evaluate(passes => {
        window.__tick(80, 100);
        const a = CABIN.frames;
        window.__tick(60, 1000 / 60);
        return { fps: (CABIN.frames - a) / Math.max(1, passes), off: CABIN.cam.position.distanceTo(CABIN.places.writing.eye) };
      }, passes);
      check("the next station starts straight", off < 0.001, `off by ${off} m`);
      const listed = await fp.evaluate(() => ({ goal: CABIN.goal, posts: [...document.querySelectorAll('#words a[href^="writing/"]')].map(a => a.getAttribute("href")) }));
      check("with a post, Writing is there and lists it", listed.goal === "writing" && listed.posts.join() === `writing/${POST}.html`, JSON.stringify(listed));
      check("idle writing desk throttles to ~30 fps", fpsWriting >= 25 && fpsWriting <= 35, `fps=${fpsWriting}`);
      await ctx.close();
    }
  }

  // 7. No-JS basic.html & compiled writing posts
  {
    const nojsCtx = await b.newContext({ viewport: { width: 1200, height: 800 }, javaScriptEnabled: false });
    const np = await nojsCtx.newPage();
    watch(np, "basic-nojs");
    await np.goto(U + "basic.html", { waitUntil: "networkidle" });
    // Scroll every lazy image into view so Chromium actually fetches it
    const imgStatus = await np.evaluate(async () => {
      const imgs = [...document.querySelectorAll("img")];
      for (const img of imgs) {
        img.scrollIntoView();
        if (!img.complete) {
          await new Promise(res => {
            img.addEventListener("load", res, { once: true });
            img.addEventListener("error", res, { once: true });
            setTimeout(res, 5000);
          });
        }
      }
      return {
        total: imgs.length,
        broken: imgs.filter(i => !i.complete || i.naturalWidth === 0).map(i => i.getAttribute("src")),
        posts: [...document.querySelectorAll('#writing a[href^="writing/"]')].map(a => a.getAttribute("href")),
      };
    });
    check(
      "basic.html (no JS) images load",
      imgStatus.total > 0 && imgStatus.broken.length === 0,
      JSON.stringify(imgStatus)
    );
    let postOk = true;
    for (const href of imgStatus.posts) {
      await np.goto(U + href, { waitUntil: "networkidle" });
      const hasArticle = await np.evaluate(() => (document.querySelector("article")?.textContent?.trim().length || 0) > 20);
      if (!hasArticle) postOk = false;
    }
    check(`writing posts (no JS, ${imgStatus.posts.length} page(s))`, postOk);

    // basic.html without a post, and with one: the section, its link in the menu, and whatever else leads there
    const plain = async variant => {
      await np.goto(`${U}${variant}/basic.html`);
      return np.evaluate(() => ({
        sections: [...document.querySelectorAll("main>section")].map(s => s.id).join(" "),
        menu: [...document.querySelectorAll(".stations a")].map(a => a.hash.slice(1)).join(" "),
        there: document.querySelectorAll('[href*="writing"]').length > 0,
      }));
    };
    const without = await plain("no-posts"), withOne = await plain("one-post");
    check(
      "basic.html has Writing only with a post",
      without.sections === "about projects links colophon" && without.menu === without.sections && !without.there &&
        withOne.sections === "about projects writing links colophon" && withOne.menu === withOne.sections,
      JSON.stringify({ without, withOne })
    );
    await nojsCtx.close();
  }

  // 8. Clean console & zero 404s across all pages
  check("zero HTTP 404s", notFound.length === 0, notFound.join(", "));
  check("zero console warnings/errors", consoleIssues.length === 0, consoleIssues.slice(0, 5).join(" | "));
} catch (e) {
  bad++;
  console.log("FAIL", e.message.split("\n")[0]);
}

await b.close();
srv.close();
console.log(bad ? `${bad} failed` : "all ok");
process.exit(bad ? 1 : 0);
