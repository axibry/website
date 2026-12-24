// What the tools share: a small web server for any version of the site, what a view's name stands for, and a picture of a view.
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

// Serves a version of the site to this machine only, on a free port unless told which. A tool can put files of its own beside it
export async function serve(version, port = 0, own = {}) {
  const read = reader(version);
  const answer = async url => {
    const file = path.normalize(decodeURIComponent(url.split("?")[0])).replace(/\/$/, "/index.html").slice(1);
    return [own[file] ?? (await read(file)), TYPES[path.extname(file)] || "application/octet-stream"];
  };
  const server = http.createServer((q, r) => answer(q.url).then(
    ([body, type]) => r.writeHead(200, { "content-type": type, "cache-control": "no-cache" }).end(body),
    () => r.writeHead(404).end()
  ));
  await new Promise((done, fail) => server.once("error", fail).listen(port, "127.0.0.1", done));
  return { port: server.address().port, url: `http://127.0.0.1:${server.address().port}/`, close: () => server.close() };
}

// A view: home, a station's name, lit-<station> (pointed at), or name@x_y_z@x_y_z (from one point toward another, in Blender's
// coordinates, and any more parameters after them). night- in front of any of them for dark mode, when it is night
export function view(name) {
  const night = name.startsWith("night-"), v = name.replace(/^night-/, ""), [, eye, at] = v.split("@"), commas = s => s.replaceAll("_", ",");
  return {
    file: name.split("@")[0],
    colorScheme: night ? "dark" : "light",
    address: v.startsWith("lit-") ? `&lit=${v.slice(4)}` : at ? `&eye=${commas(eye)}&at=${commas(at)}` : v === "home" ? "" : `#${v}`,
  };
}

// A still picture of a view, as a visitor's window of that size would show it: PNG
export async function photograph(browser, site, name, width, height, ss) {
  const { colorScheme, address } = view(name), p = await browser.newPage({ viewport: { width: +width, height: +height }, colorScheme });
  p.on("console", m => { if (["error", "warning"].includes(m.type()) && !/ReadPixels|404/.test(m.text())) console.log(m.type(), m.text().slice(0, 1500)); });
  p.on("pageerror", e => console.log("PAGEERROR", e.message));
  try {
    await p.goto(`${site.url}?still&ss=${ss}${address}`);
    await p.waitForFunction("window.READY", null, { timeout: 240000 });
    await p.waitForTimeout(1000);
    return await p.screenshot({ timeout: 120000 });
  } finally {
    await p.close();
  }
}
