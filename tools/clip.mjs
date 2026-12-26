// node tools/clip.mjs out.mp4 view from to [--fly station] [--click what@s] [--size 1280x720] [--fps 30] [--ss 1.25] [--root version] [--fast|--gpu] :
// films the room between two moments, in seconds since the page opened: for anything that moves. It runs the live page on a
// clock worked by hand, so nothing stutters however long a picture takes to draw (with --fast about half a second), and the
// same film comes out every time. Views are named as for shot.mjs. Only the room is filmed, without panel or HUD, so a station
// fills the picture; --fly sets off for a station after the first second, and frames it as the site does, beside its panel.
// --click clicks on a cat, on a station's click box or at a point of the picture (x,y), so many seconds into the film; for more
// clicks, more of them with a + between.
//   node tools/clip.mjs /tmp/visit.mp4 'about&creature' 14 34 --fps 15 --fast     the beast outside comes, looks in and goes
//   node tools/clip.mjs /tmp/flight.mp4 home 5 9 --fly writing --fast
//   node tools/clip.mjs /tmp/cat.mp4 about 5 12 --click tabby@1+calico@3 --fast     the cats answer a click
// To look at a clip as one picture, a frame a second:   ffmpeg -i visit.mp4 -vf fps=1,scale=480:-1,tile=4x5 -frames:v 1 visit.png
// To give it the sound of the same moments:   node tools/listen.mjs /tmp/audio about 20 --from 14
//   ffmpeg -i visit.mp4 -i /tmp/audio/about.wav -c:v copy -c:a aac -shortest visit-with-sound.mp4
import { spawn } from "child_process";
import { once } from "events";
import { launch, argv, option } from "./browser.mjs";
import { serve, view } from "./site.mjs";

const [width, height] = option("--size", "1280x720").split("x").map(Number), fps = +option("--fps", 30), ss = option("--ss", 1.25), fly = option("--fly"), clicks = (option("--click")?.split("+") ?? []).map(c => c.split("@")), root = option("--root");
const [,, out, name, from, to] = argv;
if (!out || !(+to > +from)) throw new Error("node tools/clip.mjs out.mp4 view from to");
if (width <= 760) console.log("760 px wide or less is a phone's view, through a wider lens");
const { colorScheme, address, params, station } = view(name);

// requestAnimationFrame and performance.now on a clock worked by hand. It stands still while the room loads, however long that
// takes, so that every film begins alike
function handClock() {
  const real = window.requestAnimationFrame.bind(window), waiting = [];
  let now = 0, held = false;
  performance.now = () => now;
  window.requestAnimationFrame = f => (held ? waiting.push(f) : real(() => (held ? waiting.push(f) : f(now))));
  window.FILM = {
    hold() { held = true; },
    get held() { return waiting.length > 0; },
    tick(ms) {
      now += ms;
      for (const f of waiting.splice(0)) f(now);
    },
  };
}

// The page takes its steps without drawing, and one picture is painted when asked for, if the page drew at all since the last
async function takeOver(station) {
  const { paint, renderer } = await import("./stage.js"), { render } = renderer, { home, [station]: place } = CABIN.places;
  if (place) for (const k of ["eye", "at"]) home[k].copy(place[k]);
  let drew = true;
  FILM.steps = (n, ms) => {
    renderer.render = () => { drew = true; };
    for (let i = 0; i < n; i++) FILM.tick(ms);
    renderer.render = render;
  };
  FILM.picture = () => {
    if (!drew) return null;
    drew = false;
    paint();
    return document.getElementById("gl").toDataURL("image/jpeg", 0.95).split(",")[1];
  };
}

// where on the page something is: a point as it stands, else a cat's head, or the middle of a station's click box
async function find(what) {
  if (what.includes(",")) return what.split(",").map(Number);
  const { RIG } = await import("./cats.js"), { cam, places } = CABIN, cat = ["tabby", "calico"].indexOf(what);
  const at = cat < 0 ? places[what].box.getCenter(cam.position.clone()) : RIG.headP.value[cat].clone().applyMatrix4(RIG.catW.value[cat]);
  at.project(cam);
  return [((at.x + 1) / 2) * innerWidth, ((1 - at.y) / 2) * innerHeight];
}

const site = await serve(root), browser = await launch(), started = Date.now();
try {
  const page = await browser.newPage({ viewport: { width, height }, colorScheme });
  page.on("pageerror", e => console.log("PAGEERROR", e.message));
  await page.addInitScript(handClock);
  await page.goto(`${site.url}?ss=${ss}${station ? params : address}`);
  await page.waitForFunction(() => document.documentElement.classList.contains("shown"), null, { timeout: 240000 });
  await page.evaluate(() => FILM.hold());
  await page.waitForFunction(() => FILM.held, null, { polling: 20 });
  await page.evaluate(takeOver, station);

  // to the first moment in steps of a tenth of a second or so, then at 60 a second, as for a visitor, whatever the film's rate
  const lead = Math.ceil(from * 10), steps = Math.max(1, Math.round(60 / fps)), pictures = Math.round((to - from) * fps);
  await page.evaluate(([n, ms]) => FILM.steps(n, ms), [lead, (from * 1000) / lead]);
  const film = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(fps), "-c:v", "mjpeg", "-i", "-", "-c:v", "libx264", "-preset", "slow", "-crf", "19", "-pix_fmt", "yuv420p", "-movflags", "+faststart", out], { stdio: ["pipe", "inherit", "inherit"] });
  const ended = once(film, "close");
  let last = null;
  for (let i = 0; i < pictures; i++) {
    if (fly && i === Math.round(fps)) {
      await page.evaluate(to => new Promise(done => {
        addEventListener("hashchange", () => done(), { once: true });
        location.hash = to;
      }), fly);
    }
    for (const [what, s] of clicks) if (i === Math.round(s * fps)) {
      const at = await page.evaluate(find, what);
      await page.mouse.click(...at);
      console.log(`${s} s: a click on ${what} at ${at.map(Math.round)}`); // the film doesn't show the pointer
    }
    const picture = await page.evaluate(([n, ms]) => {
      FILM.steps(n, ms);
      return FILM.picture();
    }, [steps, 1000 / fps / steps]);
    if (picture) last = Buffer.from(picture, "base64");
    if (!film.stdin.write(last)) await once(film.stdin, "drain");
    if (i % 100 === 99) console.log(`${i + 1} of ${pictures} pictures, ${((Date.now() - started) / 1000).toFixed(0)} s`);
  }
  film.stdin.end();
  const [failed] = await ended;
  if (failed) throw new Error("ffmpeg failed");
  console.log(`${out}: ${pictures} pictures in ${((Date.now() - started) / 1000).toFixed(0)} s`);
} finally {
  await browser.close();
  site.close();
}
