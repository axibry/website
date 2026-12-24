// node tools/listen.mjs out-dir [view,view,…] [seconds] [--only source,source] [--from seconds]
// node tools/listen.mjs --matrix [views] [seconds] [--geom] [--from seconds]
// node tools/listen.mjs --heard source,source [views] [seconds] [--from seconds]
// node tools/listen.mjs --geom [views]
//
// Renders the cabin's ambient sound (site/sound.js) offline from each view to 16-bit stereo WAVs
// and prints RMS and peak dBFS levels. Views are home, a station name, optional night- prefix, or "all".
// --only isolates specific sources (room, window, stove, orrery, terminal, robot, cat, steps, breath).
// --from is when on the page's clock to start: 18 unless told otherwise, as the beast outside (steps, breath) walks up to the
// window. It is heard from about 8 s to 42 s, and stands at the window from 22.4 to 28.4 s (site/visit.js).
// --matrix prints a view × source RMS & peak dBFS table across views without writing WAVs.
// --heard prints how loud each of those sources seems while everything else plays (ear.mjs), on a laptop's speakers and on
// headphones: in sones, and as a share of all the rest at that moment. Use it whenever one sound has to be made out among the others.
// --geom prints distance (m) and gaze dot(fwd, toSrc) from each view to each spatial source in AT.
// --root dir takes another checkout's site/ folder, to compare two versions.
import { chromium } from "playwright-core";
import http from "http";
import fs from "fs";
import path from "path";

const args = process.argv.slice(2);
const takeFlag = name => {
  const i = args.indexOf(name);
  if (i < 0) return false;
  args.splice(i, 1);
  return true;
};
const takeOpt = name => {
  const i = args.indexOf(name);
  if (i < 0) return null;
  return args.splice(i, 2)[1];
};

const root = path.resolve(takeOpt("--root") ?? path.join(import.meta.dirname, "../site"));
const { STATIONS } = await import(path.join(root, "stations.js"));
const matrix = takeFlag("--matrix");
const heard = takeOpt("--heard")?.split(",");
const geom = takeFlag("--geom");
const onlyArg = takeOpt("--only");
const from = +(takeOpt("--from") ?? 18);
const only = onlyArg ? onlyArg.split(",").map(s => s.trim()).filter(Boolean) : null;

const HOME = { eye: [-0.1, -5.0, 1.75], at: [0.12, 0, 1.62] };
const ALL_VIEWS = ["home", "night-home", "about", "night-about", "projects", "writing", "links", "colophon"];
const ALL_PLACES = ["home", ...Object.keys(STATIONS)];

function expandViews(spec, fallback) {
  const raw = (spec || fallback).split(",").map(s => s.trim()).filter(Boolean);
  return raw.flatMap(v => (v === "all" ? ALL_VIEWS : [v]));
}

function resolvePlace(name) {
  const v = name.replace(/^night-/, "");
  return v === "home" ? HOME : STATIONS[v];
}

// Parse AT = { name: [x, y, z], ... } from site/sound.js so --geom works without launching Chromium
function readSoundPositions() {
  const src = fs.readFileSync(path.join(root, "sound.js"), "utf8");
  const block = src.match(/export const AT\s*=\s*\{([\s\S]*?)\};/);
  if (!block) throw new Error("could not locate `export const AT = {...}` in site/sound.js");
  const at = {};
  for (const m of block[1].matchAll(/(\w+)\s*:\s*\[\s*([-\d.]+)\s*,\s*([-\d.]+)\s*,\s*([-\d.]+)\s*\]/g)) {
    at[m[1]] = [Number(m[2]), Number(m[3]), Number(m[4])];
  }
  return at;
}

// Likewise the names of the sources and the compressor's threshold
function readSoundConstants() {
  const src = fs.readFileSync(path.join(root, "sound.js"), "utf8");
  return { sources: JSON.parse(src.match(/export const SOURCES\s*=\s*(\[[^\]]*\])/)[1]), threshold: +src.match(/export const COMP_THRESHOLD\s*=\s*(-?[\d.]+)/)[1] };
}

function printGeom(viewSpec) {
  const at = readSoundPositions();
  const names = Object.keys(at);
  const views = viewSpec
    ? [...new Set(expandViews(viewSpec, "all").map(v => v.replace(/^night-/, "")))]
    : ALL_PLACES;
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const len = v => Math.hypot(v[0], v[1], v[2]);
  const norm = v => { const l = len(v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

  console.log("GEOMETRY: distance(m) and gaze dot(fwd, toSrc) [+1 ahead, 0 side, -1 behind]");
  const hdr = "VIEW".padEnd(10) + names.map(n => n.padStart(12)).join("");
  console.log(hdr);
  console.log("-".repeat(hdr.length));
  for (const v of views) {
    const place = resolvePlace(v);
    if (!place) { console.log("no such view:", v); continue; }
    const fwd = norm(sub(place.at, place.eye));
    const cells = names.map(n => {
      const vec = sub(at[n], place.eye);
      const d = len(vec);
      const dp = dot(fwd, norm(vec));
      return `${d.toFixed(1)}m(${dp >= 0 ? "+" : ""}${dp.toFixed(2)})`.padStart(12);
    });
    console.log(v.padEnd(10) + cells.join(""));
  }
}

if (geom && !matrix) {
  printGeom(args[0]);
  process.exit(0);
}

const MT = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".mjs": "text/javascript",
  ".css": "text/css",
  ".mp3": "audio/mpeg",
  ".ogg": "audio/ogg",
  ".wav": "audio/wav",
};
const HARNESS = `<!DOCTYPE html><meta charset="utf-8"><script type="importmap">{"imports":{"three":"./vendor/three.module.js"}}</script>`;

const srv = http
  .createServer((q, r) => {
    const clean = path.normalize(decodeURIComponent(q.url.split("?")[0]));
    if (clean === "/_listen.html") {
      r.writeHead(200, { "content-type": "text/html" });
      r.end(HARNESS);
      return;
    }
    const f = clean === "/_ear.mjs" ? path.join(import.meta.dirname, "ear.mjs") : path.join(root, clean);
    fs.readFile(f, (e, b) => {
      r.writeHead(e ? 404 : 200, { "content-type": MT[path.extname(f)] || "application/octet-stream" });
      r.end(b);
    });
  })
  .listen(0, "127.0.0.1");
await new Promise(r => srv.once("listening", r));

// Runs fn in a page for each view, in three browsers side by side, and gives the results in the views' order. One render in
// fifty or so hangs or crashes inside Chromium: then, or after LIMIT ms, it is tried again in a new browser
const LIMIT = 45000;
async function eachView(views, fn, ...rest) {
  const queue = [...views.entries()], results = [];
  let failed = 0;
  const open = async () => {
    const b = await chromium.launch(), p = await b.newPage();
    p.on("pageerror", e => console.log("PAGEERROR", e.message));
    p.on("console", m => { if (m.type() === "error") console.log("CONSOLE", m.text()); });
    await p.goto(`http://127.0.0.1:${srv.address().port}/_listen.html`);
    return [b, p];
  };
  await Promise.all(Array.from({ length: Math.min(3, views.length) }, async () => {
    let [b, p] = await open();
    while (queue.length) {
      const [i, name] = queue.shift(), place = resolvePlace(name);
      let timer;
      const work = p.evaluate(fn, [place.eye, place.at, name.startsWith("night-") ? 1 : 0, ...rest]).catch(e => {
        if (/closed|crashed/.test(e.message)) return "failed";
        throw e;
      });
      const result = await Promise.race([work, new Promise(done => { timer = setTimeout(done, LIMIT, "failed"); })]);
      clearTimeout(timer);
      if (result === "failed") {
        if (++failed > 5) throw new Error(`${name} fails again and again`);
        queue.unshift([i, name]);
        await b.close();
        [b, p] = await open();
      } else results[i] = result;
    }
    await b.close();
  }));
  return results;
}
const known = views => views.filter(v => resolvePlace(v) || console.log("no such view:", v));

if (heard) {
  const unknown = heard.filter(n => !readSoundConstants().sources.includes(n));
  if (unknown.length) throw new Error(`no such source: ${unknown}. Choose from ${readSoundConstants().sources}`);
  const [viewSpec = "all", seconds = 20] = args;
  const views = known(expandViews(viewSpec, "all")), t0 = Date.now();
  const tables = await eachView(views, async ([eye, at, night, seconds, from, names]) => {
    const { record, SOURCES } = await import("./sound.js"), { hear, loudness, speakers } = await import("./_ear.mjs");
    const take = async only => { const b = await record(eye, at, night, seconds, only, "./", from); return hear([b.getChannelData(0), b.getChannelData(1)]); };
    const rest = await take(SOURCES.filter(s => !names.includes(s))), own = [];
    for (const n of names) own.push(await take([n]));
    const middle = a => a.toSorted((x, y) => x - y)[a.length >> 1];
    const inSeconds = (a, pick) => Array.from({ length: Math.ceil(a.length / 100) }, (_, s) => pick(Array.from(a.subarray(s * 100, s * 100 + 100))));
    return speakers.map(through => {
      const others = inSeconds(loudness(rest, [], through), middle);
      return own.map(sound => { // its loudest moment in each second in which it really sounds, and the middle one of those
        const alone = inSeconds(loudness(sound, [], through), a => Math.max(...a)), top = Math.max(...alone);
        const amid = inSeconds(loudness(sound, [rest], through), a => Math.max(...a)), on = amid.map((_, s) => s).filter(s => alone[s] > top / 3);
        if (!on.length) return { rest: middle(others) }; // it doesn't play in this time at all
        const sones = middle(on.map(s => amid[s]));
        return { sones, share: sones / middle(on.map(s => others[s])), rest: middle(others), least: Math.min(...on.map(s => amid[s])), most: Math.max(...amid) };
      });
    });
  }, +seconds, from, heard);
  console.log(`HEARD while everything else plays (${seconds}s from ${from}s, ${Date.now() - t0} ms): sones (least to most) and share of the rest`);
  for (const [i, through] of ["A LAPTOP'S SPEAKERS", "HEADPHONES"].entries()) {
    const hdr = through.padEnd(20) + "REST".padStart(6) + heard.map(n => n.padStart(26)).join("");
    console.log(`\n${hdr}\n${"-".repeat(hdr.length)}`);
    views.forEach((name, v) => {
      const cells = tables[v][i].map(h => (h.sones === undefined ? "silent" : `${h.sones.toFixed(1)} (${h.least.toFixed(1)}-${h.most.toFixed(1)}) ${(h.share * 100).toFixed(0).padStart(3)}%`).padStart(26));
      console.log(name.padEnd(20) + tables[v][i][0].rest.toFixed(1).padStart(6) + cells.join(""));
    });
  }
} else if (matrix) {
  const [viewSpec = "all", seconds = 10] = args;
  const views = known(expandViews(viewSpec, "all"));
  const t0 = Date.now();
  const { sources, threshold } = readSoundConstants();
  const cols = ["ALL", ...(only || sources)];
  const rows = (await eachView(views, async ([eye, at, night, seconds, cols, from]) => {
    const { record } = await import("./sound.js");
    const out = {};
    for (const col of cols) {
      const buf = await record(eye, at, night, seconds, col === "ALL" ? null : [col], "./", from);
      const n = buf.length, l = buf.getChannelData(0), r = buf.getChannelData(1);
      let sum = 0, peak = 0;
      for (let i = 0; i < n; i++) {
        const a = l[i], b = r[i];
        sum += a * a + b * b;
        const m = Math.max(Math.abs(a), Math.abs(b));
        if (m > peak) peak = m;
      }
      const db = x => 20 * Math.log10(x || 1e-9);
      out[col] = { rms: db(Math.sqrt(sum / (n * 2))), peak: db(peak) };
    }
    return out;
  }, +seconds, cols, from)).map((stats, i) => ({ name: views[i], stats }));

  const hdr = "VIEW".padEnd(13) + cols.map(c => c.padStart(9)).join("");
  console.log(`RMS dBFS (${seconds}s, ${Date.now() - t0} ms):`);
  console.log(hdr);
  console.log("-".repeat(hdr.length));
  for (const { name, stats } of rows) {
    console.log(name.padEnd(13) + cols.map(c => stats[c].rms.toFixed(1).padStart(9)).join(""));
  }

  const hdrPeak = "VIEW".padEnd(13) + cols.map(c => `${c} `.padStart(9)).join("");
  console.log(`\nPEAK dBFS (* exceeds ${threshold} dBFS master compressor threshold):`);
  console.log(hdrPeak);
  console.log("-".repeat(hdrPeak.length));
  for (const { name, stats } of rows) {
    console.log(
      name.padEnd(13) +
        cols.map(c => {
          const v = stats[c].peak;
          return `${v.toFixed(1)}${v > threshold ? "*" : " "}`.padStart(9);
        }).join("")
    );
  }

  if (geom) {
    console.log("");
    printGeom(viewSpec);
  }
} else {
  const [out = ".", viewSpec = "home,night-home", seconds = 20] = args;
  const views = known(expandViews(viewSpec, "home,night-home")), t0 = Date.now();
  fs.mkdirSync(out, { recursive: true });

  const takes = await eachView(views, async ([eye, at, night, seconds, only, from]) => {
    const { record } = await import("./sound.js");
    const buf = await record(eye, at, night, seconds, only, "./", from);
    const n = buf.length, ch = [buf.getChannelData(0), buf.getChannelData(1)];
    const bytes = new DataView(new ArrayBuffer(44 + n * 4));
    const str = (o, s) => [...s].forEach((c, i) => bytes.setUint8(o + i, c.charCodeAt(0)));
    str(0, "RIFF"); bytes.setUint32(4, 36 + n * 4, true); str(8, "WAVEfmt "); bytes.setUint32(16, 16, true);
    bytes.setUint16(20, 1, true); bytes.setUint16(22, 2, true); bytes.setUint32(24, buf.sampleRate, true);
    bytes.setUint32(28, buf.sampleRate * 4, true); bytes.setUint16(32, 4, true); bytes.setUint16(34, 16, true);
    str(36, "data"); bytes.setUint32(40, n * 4, true);
    let sum = 0, peak = 0;
    for (let i = 0; i < n; i++) for (let c = 0; c < 2; c++) {
      const x = ch[c][i];
      sum += x * x; peak = Math.max(peak, Math.abs(x));
      bytes.setInt16(44 + i * 4 + c * 2, Math.max(-1, Math.min(1, x)) * 32767, true);
    }
    let bin = "";
    const u = new Uint8Array(bytes.buffer);
    for (let i = 0; i < u.length; i += 0x8000) bin += String.fromCharCode(...u.subarray(i, i + 0x8000));
    return { wav: btoa(bin), rms: Math.sqrt(sum / (n * 2)), peak };
  }, +seconds, only, from);
  const db = x => (20 * Math.log10(x || 1e-9)).toFixed(1);
  takes.forEach(({ wav, rms, peak }, i) => {
    fs.writeFileSync(path.join(out, `${views[i]}.wav`), Buffer.from(wav, "base64"));
    console.log(`${views[i].padEnd(16)} rms ${db(rms)} dBFS  peak ${db(peak)} dBFS`);
  });
  console.log(`${Date.now() - t0} ms`);
}

srv.close();
