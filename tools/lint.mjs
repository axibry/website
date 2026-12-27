// node tools/lint.mjs : fast static integrity checks for site/, content/, and site/assets/cabin.glb (< 1 s).
import fs from "fs";
import path from "path";
import { MATS } from "../site/materials.js";
import { DAY, NIGHT, NIGHT_LAMPS } from "../site/lamps.js";
import { STATIONS } from "../site/stations.js";
import { TEXT, lay } from "../site/script.js";

const ROOT = path.resolve(import.meta.dirname, "..");
const SITE = path.join(ROOT, "site");
const CONTENT = path.join(ROOT, "content");
let bad = 0;

function check(label, problems) {
  if (!problems.length) {
    console.log("ok  ", label);
    return;
  }
  bad += problems.length;
  for (const p of problems) console.log("FAIL", `${label}: ${p}`);
}

// 1. site/assets/cabin.glb integrity (Draco, size, attributes, baked _LAMP, the cats' rig, known materials, main.js fallback size)
{
  const probs = [];
  const glbPath = path.join(SITE, "assets/cabin.glb");
  if (!fs.existsSync(glbPath)) {
    probs.push("missing site/assets/cabin.glb");
  } else {
    const buf = fs.readFileSync(glbPath);
    const mb = buf.length / 1e6;
    if (buf.length < 28 || buf.readUInt32LE(0) !== 0x46546c67) {
      probs.push("invalid GLB magic header");
    } else {
      const jsonLen = buf.readUInt32LE(12);
      const gltf = JSON.parse(buf.subarray(20, 20 + jsonLen).toString("utf8"));
      const req = gltf.extensionsRequired || [];
      if (!req.includes("KHR_draco_mesh_compression")) {
        probs.push("cabin.glb is not Draco-compressed (run `node tools/compress.mjs`)");
      }
      if (mb > 5.0) {
        probs.push(`cabin.glb is ${mb.toFixed(2)} MB (> 5 MB ceiling; forgot to compress?)`);
      }
      const mats = gltf.materials || [];
      const missingMat = [];
      const missingAttr = [];
      const missingLamp = [];
      for (const mesh of gltf.meshes || []) {
        for (const prim of mesh.primitives || []) {
          const mname = mats[prim.material]?.name;
          if (!mname || !(mname in MATS)) {
            missingMat.push(mname || `<unnamed in ${mesh.name}>`);
            continue;
          }
          const attrs = prim.attributes || {};
          for (const reqAttr of ["POSITION", "NORMAL", "TEXCOORD_0", "COLOR_0"]) {
            if (!(reqAttr in attrs)) missingAttr.push(`${mname}:${reqAttr}`);
          }
          const kind = MATS[mname][1];
          const needsLamp = !mname.startsWith("o_") && kind !== 6 && kind !== 10 && kind !== 12;
          if (needsLamp && !("_LAMP" in attrs)) missingLamp.push(mname);
        }
      }
      // the cats' rig (site/cats.js): scene extras from build.py, and _RIG on the meshes that hold them
      let rig = null;
      try { rig = JSON.parse(gltf.scenes?.[0]?.extras?.rig ?? "null"); } catch { /* reported below */ }
      const joints = Number(fs.readFileSync(path.join(SITE, "cats.js"), "utf8").match(/TAIL_JOINTS = (\d+)/)?.[1]);
      for (const name of ["tabby", "calico"]) {
        const c = rig?.[name];
        if (!c || c.frame?.length !== 16 || c.head?.ears?.length !== 2 || c.head?.eyes?.length !== 2 || c.tail?.at?.length !== joints) {
          probs.push(`cabin.glb has no usable rig for the ${name} (scene extras \`rig\`, from build.py; ${joints} tail joints)`);
        }
      }
      if (!(gltf.meshes || []).some(m => m.primitives?.some(p => "_RIG" in (p.attributes || {})))) probs.push("no mesh in cabin.glb carries _RIG");
      if (missingMat.length) probs.push(`unknown GLB materials: ${[...new Set(missingMat)].join(", ")}`);
      if (missingAttr.length) probs.push(`missing mesh attributes: ${missingAttr.slice(0, 8).join(", ")}`);
      if (missingLamp.length) {
        probs.push(
          `${missingLamp.length} interior mesh(es) missing baked _LAMP (${missingLamp.slice(0, 6).join(", ")}…) — built with --no-ao?`
        );
      }
    }
    const mainJs = fs.readFileSync(path.join(SITE, "main.js"), "utf8");
    const m = mainJs.match(/e\.total\s*\|\|\s*([0-9.eE_+-]+)/);
    if (!m) {
      probs.push("could not find fallback byte count in site/main.js");
    } else {
      const est = Number(m[1].replace(/_/g, ""));
      const ratio = Math.abs(est - buf.length) / buf.length;
      if (ratio > 0.3) {
        probs.push(
          `site/main.js fallback size (${(est / 1e6).toFixed(2)} MB) differs >30% from cabin.glb (${mb.toFixed(2)} MB)`
        );
      }
    }
  }
  check("cabin.glb integrity", probs);
}

// 2. Materials (kind === 4) <-> makeTextures() keys in site/textures.js
{
  const probs = [];
  const src = fs.readFileSync(path.join(SITE, "textures.js"), "utf8");
  const start = src.indexOf("export function makeTextures()");
  const open = src.indexOf("const T={", start);
  if (start < 0 || open < 0) {
    probs.push("could not locate `const T={...}` in site/textures.js");
  } else {
    let i = open + "const T={".length;
    let depth = 1;
    let str = null;
    const topChars = [];
    for (; i < src.length && depth > 0; i++) {
      const c = src[i];
      if (str) {
        if (c === "\\") { i++; continue; }
        if (c === str) str = null;
        continue;
      }
      if (c === '"' || c === "'" || c === "`") { str = c; continue; }
      if (c === "{" || c === "(" || c === "[") { depth++; continue; }
      if (c === "}" || c === ")" || c === "]") { depth--; continue; }
      if (depth === 1) topChars.push(c);
    }
    const texKeys = new Set();
    for (const part of topChars.join("").split(",")) {
      const m = part.match(/^\s*(\w+)\s*:/);
      if (m) texKeys.add(m[1]);
    }
    const kind4 = new Set(Object.entries(MATS).filter(([, v]) => v[1] === 4).map(([k]) => k));
    for (const k of kind4) if (!texKeys.has(k)) probs.push(`material "${k}" (pattern 4) missing from makeTextures()`);
    for (const k of texKeys) if (!kind4.has(k)) probs.push(`texture "${k}" in makeTextures() has no pattern-4 entry in MATS`);
  }
  check("materials <-> textures parity", probs);
}

// 3. Lamps <-> shaders.js array sizes & value sanity
{
  const probs = [];
  const shaders = fs.readFileSync(path.join(SITE, "shaders.js"), "utf8");
  if (NIGHT_LAMPS !== NIGHT.length) probs.push(`NIGHT_LAMPS (${NIGHT_LAMPS}) !== NIGHT.length (${NIGHT.length})`);
  for (const sym of ["LP", "LC", "LR2", "LW"]) {
    const m = shaders.match(new RegExp(`\\b${sym}\\[(\\d+)\\]`));
    if (!m || Number(m[1]) !== DAY.length) {
      probs.push(`shaders.js ${sym}[${m ? m[1] : "?"}] does not match DAY.length (${DAY.length})`);
    }
  }
  const dayLoop = shaders.match(/for\s*\(\s*int i\s*=\s*0\s*;\s*i\s*<\s*(\d+)\s*;\s*i\+\+\s*\)\s*\{\s*vec3 L=LP\[i\]/);
  if (!dayLoop || Number(dayLoop[1]) !== DAY.length) {
    probs.push(`shaders.js DAY loop bound (${dayLoop ? dayLoop[1] : "?"}) does not match DAY.length (${DAY.length})`);
  }
  for (const [label, list] of [["DAY", DAY], ["NIGHT", NIGHT]]) {
    list.forEach(([pos, col, reach], idx) => {
      if (!Array.isArray(pos) || pos.length !== 3 || !pos.every(Number.isFinite)) probs.push(`${label}[${idx}] invalid pos`);
      if (!Array.isArray(col) || col.length !== 3 || !col.every(v => Number.isFinite(v) && v >= 0)) probs.push(`${label}[${idx}] invalid color`);
      if (!Number.isFinite(reach) || reach <= 0) probs.push(`${label}[${idx}] invalid reach (${reach})`);
    });
  }
  check("lamps <-> shaders parity", probs);
}

// 4. Station & content sync across stations.js, index.html, content/*.md, basic.html, and writing/*.html
{
  const probs = [];
  const writingMdDir = path.join(CONTENT, "writing");
  const writingOutDir = path.join(SITE, "writing");
  const slugs = fs.existsSync(writingMdDir)
    ? fs.readdirSync(writingMdDir).filter(f => f.endsWith(".md")).map(f => f.slice(0, -3)).sort()
    : [];
  const ids = Object.keys(STATIONS).filter(id => id !== "writing" || slugs.length); // no posts, no Writing (content.mjs)
  const indexHtml = fs.readFileSync(path.join(SITE, "index.html"), "utf8");
  const navBlock = indexHtml.match(/<nav\b[^>]*>([\s\S]*?)<\/nav>/)?.[1] || "";
  const navIds = [...navBlock.matchAll(/href="#([A-Za-z0-9_-]+)"/g)].map(m => m[1]);
  if (navIds.join(",") !== ids.join(",")) {
    probs.push(`index.html nav (${navIds.join(",")}) should be ${ids.join(",")} (run \`node tools/content.mjs\`)`);
  }

  const basicHtml = fs.readFileSync(path.join(SITE, "basic.html"), "utf8");
  const secIds = [...basicHtml.matchAll(/<section\s+id="([A-Za-z0-9_-]+)"/g)].map(m => m[1]);
  if (secIds.join(",") !== ids.join(",")) {
    probs.push(`basic.html sections (${secIds.join(",")}) should be ${ids.join(",")} (run \`node tools/content.mjs\`)`);
  }

  for (const id in STATIONS) {
    const md = path.join(CONTENT, `${id}.md`);
    if (!fs.existsSync(md)) probs.push(`missing content/${id}.md`);
  }

  for (const slug of slugs) {
    const htmlFile = path.join(writingOutDir, `${slug}.html`);
    if (!fs.existsSync(htmlFile)) probs.push(`missing compiled site/writing/${slug}.html (run \`node tools/content.mjs\`)`);
    if (!basicHtml.includes(`href="writing/${encodeURIComponent(slug)}.html"`)) {
      probs.push(`site/basic.html missing link to writing/${slug}.html`);
    }
  }
  if (fs.existsSync(writingOutDir)) {
    for (const f of fs.readdirSync(writingOutDir).filter(f => f.endsWith(".html"))) {
      const slug = f.slice(0, -5);
      const txt = fs.readFileSync(path.join(writingOutDir, f), "utf8");
      if (txt.includes("<!-- Generated from content/writing/") && !slugs.includes(slug)) {
        probs.push(`stale generated file site/writing/${f} (no matching content/writing/${slug}.md)`);
      }
    }
  }
  check("station & content sync", probs);
}

// 5. Relative paths & local asset resolution in HTML and CSS under site/
{
  const probs = [];
  const checkRef = (sourceFile, raw) => {
    const ref = raw.trim();
    if (!ref || ref.startsWith("#") || /^(?:https?:|mailto:|tel:|data:|javascript:)/i.test(ref)) return;
    const relSrc = path.relative(ROOT, sourceFile);
    if (ref.startsWith("/")) {
      probs.push(`${relSrc} has absolute path "${ref}" (must be relative for subpath deploys)`);
      return;
    }
    const clean = decodeURIComponent(ref.split(/[?#]/)[0]);
    if (!clean) return;
    let target = path.resolve(path.dirname(sourceFile), clean);
    if (clean.endsWith("/") || (fs.existsSync(target) && fs.statSync(target).isDirectory())) {
      target = path.join(target, "index.html");
    }
    if (!target.startsWith(SITE + path.sep) && target !== SITE) {
      probs.push(`${relSrc} escapes site/: "${ref}"`);
      return;
    }
    if (!fs.existsSync(target)) {
      probs.push(`${relSrc} references missing file "${ref}"`);
    }
  };

  const htmlFiles = [
    ...fs.readdirSync(SITE).filter(f => f.endsWith(".html")).map(f => path.join(SITE, f)),
    ...(fs.existsSync(path.join(SITE, "writing"))
      ? fs.readdirSync(path.join(SITE, "writing")).filter(f => f.endsWith(".html")).map(f => path.join(SITE, "writing", f))
      : []),
  ];
  for (const f of htmlFiles) {
    const html = fs.readFileSync(f, "utf8");
    for (const m of html.matchAll(/\b(?:href|src)="([^"]*)"/g)) checkRef(f, m[1]);
    for (const m of html.matchAll(/\bsrcset="([^"]*)"/g)) {
      for (const cand of m[1].split(",")) {
        const url = cand.trim().split(/\s+/)[0];
        if (url) checkRef(f, url);
      }
    }
    for (const m of html.matchAll(/<meta\b[^>]*>/g)) {
      const tag = m[0];
      if (!/(?:property="og:image"|name="twitter:image")/.test(tag)) continue;
      const c = tag.match(/\bcontent="([^"]*)"/);
      if (c) checkRef(f, c[1]);
    }
    const im = html.match(/<script\s+type="importmap">\s*([\s\S]*?)\s*<\/script>/);
    if (im) {
      const imports = JSON.parse(im[1]).imports || {};
      for (const target of Object.values(imports)) {
        if (!target.endsWith("/")) checkRef(f, target);
        else {
          const dir = path.resolve(path.dirname(f), target);
          if (!fs.existsSync(dir)) probs.push(`${path.relative(ROOT, f)} importmap dir missing: "${target}"`);
        }
      }
    }
  }

  const cssFiles = fs.readdirSync(SITE).filter(f => f.endsWith(".css")).map(f => path.join(SITE, f));
  for (const f of cssFiles) {
    const css = fs.readFileSync(f, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    for (const m of css.matchAll(/@import\s+(?:url\(\s*)?["']?([^"')\s]+)["']?\s*\)?/g)) checkRef(f, m[1]);
    for (const m of css.matchAll(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^)\s]+))\s*\)/g)) {
      checkRef(f, m[1] ?? m[2] ?? m[3] ?? "");
    }
  }
  check("relative paths & local assets", probs);
}

// 6. Ambient audio files referenced by site/sound.js exist and stay compact
{
  const probs = [];
  const src = fs.readFileSync(path.join(SITE, "sound.js"), "utf8");
  const block = src.match(/export const FILES\s*=\s*\{([\s\S]*?)\};/);
  if (!block) {
    probs.push("could not locate `export const FILES = {...}` in site/sound.js");
  } else {
    let total = 0;
    for (const m of block[1].matchAll(/["']([^"']+\.(?:mp3|ogg|m4a|wav))["']/g)) {
      const rel = m[1];
      if (rel.startsWith("/")) { probs.push(`sound.js audio path "${rel}" must be relative`); continue; }
      const full = path.join(SITE, rel);
      if (!fs.existsSync(full)) probs.push(`sound.js references missing audio file "${rel}"`);
      else total += fs.statSync(full).size;
    }
    if (total > 2.5e6) probs.push(`site/assets/audio total is ${(total / 1e6).toFixed(2)} MB (> 2.5 MB ceiling)`);
  }
  check("ambient audio assets", probs);
}

// 7. The words round the window (site/script.js, SCRIPT.md) are of a length that suits the ring
{
  check("words round the window", lay(TEXT).flatMap(({ words, gap }, i, { length }) => {
    const letters = Math.round((Math.abs(gap - 0.35) * words.length) / 0.28), where = length > 1 ? `line ${i + 1}: ` : "";
    return gap < 0.2 ? [`${where}about ${letters} letters too many`] : gap > 0.7 ? [`${where}about ${letters} letters too few`] : [];
  }));
}

// 8. sitemap.xml and robots.txt, which content.mjs writes when it is told the site's address (SITE_URL, in the deploy): every page is
// listed, says itself that it is there, and gives the full address of a preview picture
{
  const probs = [], read = f => (fs.existsSync(path.join(SITE, f)) ? fs.readFileSync(path.join(SITE, f), "utf8") : null);
  const sitemap = read("sitemap.xml"), robots = read("robots.txt");
  if (sitemap && robots) {
    const root = robots.match(/^Sitemap: (https?:\/\/.+\/)sitemap\.xml$/m)?.[1];
    const listed = [...sitemap.matchAll(/<loc>([^<]*)<\/loc>/g)].map(m => m[1].replaceAll("&amp;", "&"));
    const posts = fs.existsSync(path.join(SITE, "writing")) ? fs.readdirSync(path.join(SITE, "writing")).filter(f => f.endsWith(".html")) : [];
    const pages = ["", "basic.html", ...posts.map(f => `writing/${encodeURIComponent(f.slice(0, -5))}.html`)].map(p => new URL(p, root ?? "http://none/").href);
    if (!root) probs.push("robots.txt doesn't give the sitemap's full address");
    else {
      for (const p of pages) if (!listed.includes(p)) probs.push(`sitemap.xml doesn't list ${p}`);
      for (const p of listed) if (!pages.includes(p)) probs.push(`sitemap.xml lists ${p}, which isn't a page`);
      for (const p of pages) {
        const html = read(decodeURIComponent(p.slice(root.length)) || "index.html").replaceAll("&amp;", "&");
        for (const tag of ['<link rel="canonical" href="', '<meta property="og:url" content="']) if (html.split(`${tag}${p}"`).length !== 2) probs.push(`${p} should have one ${tag}${p}">`);
        for (const tag of ['property="og:image"', 'name="twitter:image"']) {
          const image = html.match(new RegExp(`<meta ${tag} content="([^"]*)"`))?.[1] ?? "";
          if (!/^https?:/.test(image)) probs.push(`${p}: ${tag} isn't a full address: "${image}"`);
          else if (image.startsWith(root) && read(decodeURIComponent(image.slice(root.length))) === null) probs.push(`${p}: ${tag} isn't there: ${image}`);
        }
      }
    }
    if (!/^User-agent: \*\nAllow: \/$/m.test(robots) || /^Disallow: *\S/m.test(robots)) probs.push("robots.txt doesn't let every crawler in");
  } else if (sitemap || robots || process.env.SITE_URL) probs.push("sitemap.xml or robots.txt is missing (run `node tools/content.mjs` with SITE_URL)");
  check(sitemap ? "sitemap & robots.txt" : "sitemap & robots.txt (not made: no SITE_URL)", probs);
}

console.log(bad ? `${bad} failed` : "all ok");
process.exit(bad ? 1 : 0);
