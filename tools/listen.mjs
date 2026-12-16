// node tools/listen.mjs out-dir [view,view,…] [seconds] [--only source,source]
// Renders the cabin's ambient sound (site/sound.js) offline from each view to 16-bit stereo WAVs
// and prints RMS and peak dBFS levels. Views are home or a station name, optionally prefixed with night-.
// --only isolates specific sources (room, window, stove, kettle, orrery, terminal, robot, cat).
// Defaults: home,night-home 20
import { chromium } from "playwright-core";
import http from "http";
import fs from "fs";
import path from "path";
import { STATIONS } from "../site/stations.js";

const root = path.resolve(import.meta.dirname, "../site");
const args = process.argv.slice(2);
const oi = args.indexOf("--only");
const only = oi >= 0 ? args.splice(oi, 2)[1].split(",") : null;
const [out = ".", views = "home,night-home", seconds = 20] = args;
const HOME = { eye: [-0.1, -5.0, 1.75], at: [0.12, 0, 1.62] };
const MT = {
  ".html": "text/html",
  ".js": "text/javascript",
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
    const f = path.join(root, clean);
    fs.readFile(f, (e, b) => {
      r.writeHead(e ? 404 : 200, { "content-type": MT[path.extname(f)] || "application/octet-stream" });
      r.end(b);
    });
  })
  .listen(0, "127.0.0.1");
await new Promise(r => srv.once("listening", r));

const b = await chromium.launch();
const p = await b.newPage();
p.on("pageerror", e => console.log("PAGEERROR", e.message));
p.on("console", m => { if (m.type() === "error") console.log("CONSOLE", m.text()); });
await p.goto(`http://127.0.0.1:${srv.address().port}/_listen.html`);
fs.mkdirSync(out, { recursive: true });

for (const name of views.split(",")) {
  const night = name.startsWith("night-") ? 1 : 0;
  const v = name.replace(/^night-/, "");
  const place = v === "home" ? HOME : STATIONS[v];
  if (!place) { console.log("no such view:", name); continue; }
  const t = Date.now();
  const { wav, rms, peak } = await p.evaluate(async ([eye, at, night, seconds, only]) => {
    const { record } = await import("./sound.js");
    const buf = await record(eye, at, night, seconds, only, "./");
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
  }, [place.eye, place.at, night, +seconds, only]);
  fs.writeFileSync(path.join(out, `${name}.wav`), Buffer.from(wav, "base64"));
  const db = x => (20 * Math.log10(x || 1e-9)).toFixed(1);
  console.log(`${name.padEnd(16)} rms ${db(rms)} dBFS  peak ${db(peak)} dBFS  ${Date.now() - t} ms`);
}

await b.close();
srv.close();
