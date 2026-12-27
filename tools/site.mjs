// What the tools share: a small web server for any version of the site, what a view's name stands for, and pictures of views.
//
// A version is a branch, a tag or a commit, read straight from git as it was committed, so nothing has to be checked out and
// the working folder stays as it is. Or it is a folder with a checkout in it, with whatever isn't committed yet: "." is this one.
import { execFile, execFileSync } from "child_process";
import fs from "fs";
import http from "http";
import path from "path";

export const REPO = path.resolve(import.meta.dirname, "..");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".glb": "model/gltf-binary", ".woff2": "font/woff2", ".wasm": "application/wasm", ".svg": "image/svg+xml", ".webp": "image/webp", ".jpg": "image/jpeg", ".png": "image/png", ".mp3": "audio/mpeg" };

export const git = (...args) => execFileSync("git", ["-C", REPO, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();

// how to read one file of a version's site
export function reader(version = REPO) {
  const folder = [path.join(version, "site"), version].find(f => fs.existsSync(path.join(f, "index.html")));
  if (folder) return file => fs.promises.readFile(path.join(folder, file));
  try {
    git("cat-file", "-e", `${version}:site/index.html`);
  } catch {
    throw new Error(`${version}: neither a branch, tag or commit with the site in it, nor a folder`);
  }
  return file => new Promise((done, fail) => execFile("git", ["-C", REPO, "cat-file", "blob", `${version}:site/${file}`], { encoding: "buffer", maxBuffer: 2 ** 27 }, (e, body) => (e ? fail(e) : done(body))));
}

// Serves a version of the site to this machine only, on a free port unless told which. A tool can put files of its own beside it.
// slow: how many seconds the room takes to come in, as on a slow line
export async function serve(version, port = 0, own = {}, slow = 0) {
  const read = reader(version);
  const answer = async url => {
    const file = path.normalize(decodeURIComponent(url.split("?")[0])).replace(/\/$/, "/index.html").slice(1);
    return [own[file] ?? (await read(file)), TYPES[path.extname(file)] || "application/octet-stream"];
  };
  const trickle = async (r, body) => {
    for (const part = Math.ceil(body.length / slow / 20); body.length && !r.destroyed; body = body.subarray(part)) {
      r.write(body.subarray(0, part));
      await new Promise(next => setTimeout(next, 50));
    }
    r.end();
  };
  const server = http.createServer((q, r) => answer(q.url).then(
    ([body, type]) => {
      r.writeHead(200, { "content-type": type, "cache-control": "no-cache" });
      if (slow && type === TYPES[".glb"]) trickle(r, body);
      else r.end(body);
    },
    () => r.writeHead(404).end()
  ));
  await new Promise((done, fail) => server.once("error", fail).listen(port, "127.0.0.1", done));
  return { port: server.address().port, url: `http://127.0.0.1:${server.address().port}/`, close: () => server.close() };
}

// A view: home, a station's name, lit-<station> (pointed at), or name@x_y_z@x_y_z (from one point toward another, in Blender's
// coordinates). Any of them can go on with @25 (a still of that second, not of the usual 3.2) and &more=parameters, and start
// with night- for dark mode, when it is night
export function view(name) {
  const night = name.startsWith("night-"), [place, ...more] = name.replace(/^night-/, "").split("&"), [v, ...rest] = place.split("@");
  const time = rest.length % 2 ? +rest.pop() : undefined, [eye, at] = rest.map(p => p.split("_").map(Number)), lit = v.startsWith("lit-");
  const station = eye || lit || v === "home" ? null : v, params = more.map(p => `&${p.replaceAll("_", ",")}`).join("") + (lit ? `&lit=${v.slice(4)}` : "");
  return {
    file: (night ? "night-" : "") + v + (time === undefined ? "" : `-${time}`),
    colorScheme: night ? "dark" : "light",
    address: params + (eye ? `&eye=${eye}&at=${at}` : "") + (station ? `#${station}` : ""),
    station, params, eye, at, time,
    needs: station ?? (lit ? v.slice(4) : null), // the station that has to be there for it
  };
}

// Views in rolls: those that differ only in where the camera stands, and when, can be taken from one page, which loads the room
// once. The ones without a camera of their own come first, because a page opened from elsewhere doesn't know the way home
export function rolls(names) {
  const byPage = {};
  for (const name of names) {
    const { colorScheme, params, station } = view(name);
    (byPage[[colorScheme, params, station]] ??= []).push(name);
  }
  return Object.values(byPage).map(roll => roll.sort((a, b) => !!view(a).eye - !!view(b).eye));
}

// Still pictures of a roll of views, as a visitor's window of that size would show them: yields [name, PNG]. dpr: how many pixels the
// screen has to one of the window's
export async function* photograph(browser, site, roll, width, height, ss, dpr = 1) {
  const p = await browser.newPage({ viewport: { width: +width, height: +height }, deviceScaleFactor: +dpr, colorScheme: view(roll[0]).colorScheme });
  p.on("console", m => { if (["error", "warning"].includes(m.type()) && !/ReadPixels|404/.test(m.text())) console.log(m.type(), m.text().slice(0, 1500)); });
  p.on("pageerror", e => console.log("PAGEERROR", e.message));
  try {
    for (const name of roll) {
      const { address, eye, at, time, needs } = view(name), open = name !== roll[0] && (await p.evaluate(() => !!window.CABIN?.shoot)); // old versions of the site can't
      if (!open) {
        await p.goto(`${site.url}?still&ss=${ss}${address}`);
        await p.waitForFunction("window.READY", null, { timeout: 240000 });
        await p.waitForTimeout(1000);
        if (needs && (await p.evaluate(name => !!window.CABIN?.places && !CABIN.places[name], needs))) {
          throw new Error(`there is no ${needs} in this version${needs === "writing" ? ": it has no posts" : ""}`);
        }
      }
      if (open || time !== undefined) await p.evaluate(shot => CABIN.shoot(...shot), [eye, at, time]);
      yield [name, await p.screenshot({ timeout: 120000 })];
    }
  } finally {
    await p.close();
  }
}
