// node tools/content.mjs : compiles content/<station>.md into site/basic.html and content/writing/*.md into site/writing/*.html, listed under Writing, newest first
import { Marked } from "marked";
import fs from "fs";
import path from "path";
import { STATIONS } from "../site/stations.js";

const ROOT = path.resolve(import.meta.dirname, "..");
const CONTENT = path.join(ROOT, "content");
const SITE = path.join(ROOT, "site");
const SITE_TITLE = "Alexei Bendebury";

const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

function splitFrontmatter(src) {
  const m = src.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!m) return { meta: {}, body: src };
  const meta = {};
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^([A-Za-z0-9_-]+)\s*:\s*(.*)$/);
    if (kv) meta[kv[1].toLowerCase()] = kv[2].trim().replace(/^["']|["']$/g, "");
  }
  return { meta, body: src.slice(m[0].length) };
}

function renderMarkdown(md, shift = 0) {
  const parser = new Marked({ gfm: true, breaks: false });
  if (shift) {
    parser.use({
      renderer: {
        heading({ tokens, depth }) {
          const d = Math.min(6, depth + shift);
          return `<h${d}>${this.parser.parseInline(tokens)}</h${d}>\n`;
        }
      }
    });
  }
  return parser.parse(md).trim();
}

const postList = () => `<ul>\n${posts.map(p =>
  `<li><a href="writing/${encodeURIComponent(p.slug)}.html">${esc(p.title)}</a>${p.date ? ` <small>${esc(p.date)}</small>` : ""}</li>`).join("\n")}\n</ul>`;

function compileSection(id) {
  const file = path.join(CONTENT, `${id}.md`);
  if (!fs.existsSync(file)) throw new Error(`Missing section markdown: ${path.relative(ROOT, file)}`);
  const { meta, body } = splitFrontmatter(fs.readFileSync(file, "utf8"));
  const tokens = new Marked({ gfm: true }).lexer(body);
  const headings = tokens.filter(t => t.type === "heading");
  const minDepth = headings.length ? Math.min(...headings.map(h => h.depth)) : 0;
  const shift = minDepth === 1 ? 1 : 0;
  const label = meta.title || (headings[0]?.text) || cap(id);
  let html = renderMarkdown(body, shift);
  if (!headings.length) html = `<h2>${esc(label)}</h2>\n${html}`;
  if (id === "writing" && posts.length) html += `\n${postList()}`;
  const indented = html.split("\n").map(l => l ? `  ${l}` : "").join("\n");
  return { id, label, html: `<section id="${esc(id)}">\n${indented}\n</section>` };
}

// Compile posts, content/writing/*.md -> site/writing/<slug>.html
const writingDir = path.join(CONTENT, "writing");
const outDir = path.join(SITE, "writing");
const posts = [];
if (fs.existsSync(writingDir)) {
  const files = fs.readdirSync(writingDir).filter(f => f.endsWith(".md")).sort();
  if (files.length) fs.mkdirSync(outDir, { recursive: true });
  for (const f of files) {
    const slug = f.slice(0, -3);
    const { meta, body } = splitFrontmatter(fs.readFileSync(path.join(writingDir, f), "utf8"));
    const tokens = new Marked({ gfm: true }).lexer(body);
    const firstH1 = tokens.find(t => t.type === "heading" && t.depth === 1);
    const title = meta.title || firstH1?.text || cap(slug.replace(/[-_]+/g, " "));
    const rendered = renderMarkdown(body, 0);
    const date = meta.date ? `\n<p><small>${esc(meta.date)}</small></p>` : "";
    // the date goes under the post's own heading, or under one made from its title
    const article = firstH1 ? rendered.replace("</h1>", () => `</h1>${date}`) : `<h1>${esc(title)}</h1>${date}\n${rendered}`;
    const postHtml = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} · ${esc(SITE_TITLE)}</title>
${meta.description ? `<meta name="description" content="${esc(meta.description)}">\n` : ""}<meta name="theme-color" content="#20102a">
<link rel="icon" href="../favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="../basic.css">
</head>
<body>
<!-- Generated from content/writing/${esc(f)} by \`node tools/content.mjs\` -->
<header>
  <nav aria-label="Back"><a href="../#writing">Back to the cabin</a> <a href="../basic.html#writing">All writing</a></nav>
</header>
<main>
<article>
${article}
</article>
</main>
</body>
</html>
`;
    fs.writeFileSync(path.join(outDir, `${slug}.html`), postHtml);
    posts.push({ slug, title, date: meta.date || "" });
  }
}
posts.sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title)); // newest first

// a post whose Markdown is gone shouldn't stay on the site
if (fs.existsSync(outDir)) {
  for (const f of fs.readdirSync(outDir)) {
    const file = path.join(outDir, f);
    if (f.endsWith(".html") && !posts.some(p => `${p.slug}.html` === f) && fs.readFileSync(file, "utf8").includes("<!-- Generated from content/writing/")) fs.rmSync(file);
  }
}

// Compile main sections (in the order declared by site/stations.js) into site/basic.html
const sections = Object.keys(STATIONS).map(compileSection);
const nav = sections.map(s => `<a href="#${esc(s.id)}">${esc(s.label)}</a>`).join(" ");
const basicHtml = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(SITE_TITLE)}</title>
<meta name="description" content="${esc(SITE_TITLE)}'s personal site (plain HTML edition).">
<meta name="theme-color" content="#20102a">
<link rel="icon" href="favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="basic.css">
</head>
<body>
<!-- Generated from content/*.md by \`node tools/content.mjs\` — edit content/*.md, not this file.
     Each <section> below is also what the 3D cabin shows when you visit that station. -->
<header>
  <h1>${esc(SITE_TITLE)}</h1>
  <p><a href="./">Visit the cabin</a>, the 3D version of this page.</p>
  <nav aria-label="Sections">
    ${nav}
  </nav>
</header>
<!-- the picture is taken by \`node tools/banner.mjs\` -->
<a class="banner" href="./"><img src="assets/cabin-1600.webp" srcset="assets/cabin-800.webp 800w, assets/cabin-1600.webp 1600w" sizes="(min-width: 72rem) 70rem, 100vw" width="1600" height="640" alt="Inside the cabin: a bed alcove, a desk, a great round window onto an alien forest, a robot and a red iron stove."></a>
<main>

${sections.map(s => s.html).join("\n\n")}

</main>
</body>
</html>
`;

fs.writeFileSync(path.join(SITE, "basic.html"), basicHtml);

console.log(`CONTENT ${sections.length} sections -> site/basic.html` + (posts.length ? `, ${posts.length} posts -> site/writing/` : ""));
