// node tools/content.mjs : compiles content/<station>.md into site/basic.html and content/writing/*.md into site/writing/*.html, listed under
// Writing, newest first. It also writes the cabin's menu (the links in site/index.html). While there are no posts there is no Writing,
// neither in basic.html nor in the menu, and what isn't in the menu can't be opened in the room either (site/view.js)
//
// SITE_URL=https://example.com node tools/content.mjs : also writes site/sitemap.xml and site/robots.txt for search engines, and
// gives every page its own full address and that of its preview picture. The deploy does this (it asks GitHub Pages for the address);
// none of it is committed. The next run without SITE_URL takes it all out again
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

// Station icons, for both menus + chapbook colophon tailpiece
const ICONS = {
  about: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="4"/><path d="M12 2.5V8M12 16v5.5M2.5 12H8M16 12h5.5"/></svg>`,
  projects: `<svg viewBox="0 0 24 24" aria-hidden="true"><ellipse cx="12" cy="12" rx="10.5" ry="4.5" transform="rotate(-28 12 12)"/><circle class="f" cx="12" cy="12" r="3"/><circle class="f" cx="20.5" cy="6.5" r="1.6"/></svg>`,
  writing: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="10" r="7.5"/><path d="M12 10l4.5-4M7 21.5h10M12 17.5v4"/><circle class="f" cx="9" cy="11.5" r="1.3"/></svg>`,
  links: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5L21.5 12 12 21.5 2.5 12zM12 7.5l4.5 4.5-4.5 4.5L7.5 12z"/></svg>`,
  colophon: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 19.5v-7a7.5 7.5 0 0 1 15 0v7zM12 5V2"/><circle class="f" cx="9" cy="13" r="1.7"/><circle class="f" cx="15" cy="13" r="1.7"/></svg>`,
  default: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3L21 12 12 21 3 12z"/><circle class="f" cx="12" cy="12" r="2.5"/></svg>`
};
const CABIN_ICON = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 11.5L12 4l9.5 7.5M5 10v10h14V10"/><circle cx="12" cy="14.5" r="3"/><circle class="f" cx="12" cy="14.5" r="1"/></svg>`;

// The cabin's own button for day and night, as site/index.html has it. site/basic.js brings it to life, and shows it
const THEME = fs.readFileSync(path.join(SITE, "index.html"), "utf8").match(/<button id="theme"[\s\S]*?<\/button>/)?.[0].replace("<button", "<button hidden");
if (!THEME) throw new Error("site/index.html: can't find #theme");

function socialTags({ type, title, description, image, date }) {
  const tags = [
    `<meta property="og:type" content="${esc(type)}">`,
    `<meta property="og:site_name" content="${esc(SITE_TITLE)}">`,
    `<meta property="og:title" content="${esc(title)}">`,
  ];
  if (description) tags.push(`<meta property="og:description" content="${esc(description)}">`);
  if (date) tags.push(`<meta property="article:published_time" content="${esc(date)}">`);
  tags.push(`<meta property="og:image" content="${esc(image)}">`);
  if (image.endsWith("assets/og.jpg")) {
    tags.push(`<meta property="og:image:width" content="1200">`);
    tags.push(`<meta property="og:image:height" content="675">`);
  }
  tags.push(`<meta name="twitter:card" content="summary_large_image">`);
  tags.push(`<meta name="twitter:title" content="${esc(title)}">`);
  if (description) tags.push(`<meta name="twitter:description" content="${esc(description)}">`);
  tags.push(`<meta name="twitter:image" content="${esc(image)}">`);
  return tags.join("\n");
}

// Sections with a picture, site/assets/pic-<id>-<width>.webp and pic-<id>-<width>-night.webp for dark mode, from `node tools/art.mjs`
// (the widths there must match these). A section without one is fine
const PICTURES = ["about", "projects", "writing", "links", "colophon"];
const PIC_WIDTHS = [800, 1600], BANNER_WIDTHS = [800, 1600, 2400];
const PIC_SIZES = "(min-width: 49rem) 49rem, 100vw"; // how wide a section's picture is shown: the folio's width (basic.css)
// every width of a picture, for the browser to choose from by how wide it is shown and the screen's pixel density
const srcset = (name, widths, night) => widths.map(w => `assets/${name}-${w}${night ? "-night" : ""}.webp ${w}w`).join(", ");

const TAILPIECE = `<svg viewBox="0 0 170 44" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 22h42M124 22h42" opacity=".45"/><circle cx="56" cy="22" r="4.5" fill="#1f8f92"/><circle cx="114" cy="22" r="4.5" fill="#c9304a"/><circle cx="85" cy="22" r="16" fill="#21102b" stroke="#ffb938" stroke-width="2.2"/><circle cx="85" cy="22" r="9.5" stroke="#ffb938" stroke-width="1.5"/><path d="M85 6v32M69 22h32M73.7 10.7l22.6 22.6M96.3 10.7L73.7 33.3" stroke="#ffb938" stroke-width="1.4"/><circle cx="85" cy="22" r="4.5" fill="#ffb938" stroke="#21102b" stroke-width="1.6"/><circle cx="85" cy="22" r="1.8" fill="#c9304a" stroke="none"/></g></svg>`;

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
  return parser.parse(md).trim().replace(/<table>[\s\S]*?<\/table>/g, m => `<div class="table-wrap">${m}</div>`);
}

const postList = posts => `<ul>\n${posts.map(p =>
  `<li><a href="writing/${encodeURIComponent(p.slug)}.html">${esc(p.title)}</a>${p.date ? ` <small>${esc(p.date)}</small>` : ""}</li>`).join("\n")}\n</ul>`;

function compileSection(id, posts) {
  const file = path.join(CONTENT, `${id}.md`);
  if (!fs.existsSync(file)) throw new Error(`Missing section markdown: ${path.relative(ROOT, file)}`);
  const { meta, body } = splitFrontmatter(fs.readFileSync(file, "utf8"));
  const tokens = new Marked({ gfm: true }).lexer(body);
  const headings = tokens.filter(t => t.type === "heading");
  const minDepth = headings.length ? Math.min(...headings.map(h => h.depth)) : 0;
  const shift = minDepth === 1 ? 1 : 0;
  const label = meta.title || (headings[0]?.text) || cap(id);
  const icon = ICONS[id] || ICONS.default;
  const badge = `<span class="sec-icon" aria-hidden="true">${icon}</span>`;
  let html = renderMarkdown(body, shift);
  if (!headings.length) html = `<h2>${badge}${esc(label)}</h2>\n${html}`;
  else html = html.replace(/<h2>/, `<h2>${badge}`);
  if (id === "writing") html += `\n${postList(posts)}`;
  const indented = html.split("\n").map(l => l ? `  ${l}` : "").join("\n");
  const open = PICTURES.includes(id)
    ? `<section id="${esc(id)}" class="pictured">\n  <picture class="pic"><source media="(prefers-color-scheme:dark)" srcset="${srcset(`pic-${id}`, PIC_WIDTHS, true)}" sizes="${PIC_SIZES}"><img src="assets/pic-${id}-1600.webp" srcset="${srcset(`pic-${id}`, PIC_WIDTHS)}" sizes="${PIC_SIZES}" width="1600" height="529" alt="" loading="lazy"></picture>`
    : `<section id="${esc(id)}">`;
  return { id, label, icon, html: `${open}\n${indented}\n</section>` };
}

// A post, from its Markdown: { slug, title, date, html }, html being the whole page, site/writing/<slug>.html
export function readPost(slug, src) {
  const { meta, body } = splitFrontmatter(src);
  const tokens = new Marked({ gfm: true }).lexer(body);
  const firstH1 = tokens.find(t => t.type === "heading" && t.depth === 1);
  const title = meta.title || firstH1?.text || cap(slug.replace(/[-_]+/g, " "));
  const rendered = renderMarkdown(body, 0);
  const date = meta.date ? `\n<div class="post-meta">${esc(meta.date)}</div>` : "";
  // the date goes under the post's own heading, or under one made from its title
  const article = firstH1 ? rendered.replace("</h1>", () => `</h1>${date}`) : `<h1>${esc(title)}</h1>${date}\n${rendered}`;
  const og = socialTags({
    type: "article",
    title,
    description: meta.description || "",
    date: meta.date || "",
    image: meta.image || "../assets/og.jpg",
  });
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} · ${esc(SITE_TITLE)}</title>
${meta.description ? `<meta name="description" content="${esc(meta.description)}">\n` : ""}<meta name="theme-color" content="#20102a">
<link rel="icon" href="../favicon.svg" type="image/svg+xml">
${og}
<link rel="stylesheet" href="../basic.css">
<script src="../basic.js"></script>
</head>
<body class="post">
<!-- Generated from content/writing/${esc(slug)}.md by \`node tools/content.mjs\` -->
<div class="folio">
<header class="masthead">
  <a class="site-name" href="../basic.html">${esc(SITE_TITLE)}</a>
  <div class="keys">${THEME}</div>
</header>
<main>
<article>
${article}
</article>
</main>
<footer class="tailpiece">
  ${TAILPIECE}
  <nav aria-label="Footer"><a href="../basic.html#writing">&larr; All writing</a></nav>
</footer>
</div>
</body>
</html>
`;
  return { slug, title, date: meta.date || "", html };
}

// Once the site's address is known: each page says where it is (canonical, og:url), and gives the full address of its preview picture,
// which some sites that show a card for a link need. robots.txt lets search engines read everything and points to the list of pages
function withAddress(pages, address) {
  const root = new URL(address.replace(/\/*$/, "/"));
  if (!/^https?:$/.test(root.protocol)) throw new Error(`SITE_URL should start with https://, not "${address}"`);
  const urls = [], out = {};
  for (const [file, html] of Object.entries(pages)) {
    const url = new URL(file === "index.html" ? "" : file.split("/").map(encodeURIComponent).join("/"), root).href;
    urls.push(url);
    out[file] = html
      .replace(PREVIEW, (_, open, image, close) => open + esc(new URL(image.replaceAll("&amp;", "&"), url).href) + close)
      .replace(/<meta property="og:type"/, tag => `<link rel="canonical" href="${esc(url)}">\n<meta property="og:url" content="${esc(url)}">\n${tag}`);
  }
  return {
    ...out,
    "robots.txt": `User-agent: *\nAllow: /\n\nSitemap: ${new URL("sitemap.xml", root).href}\n`,
    "sitemap.xml": `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(url => `  <url><loc>${esc(url)}</loc></url>`).join("\n")}
</urlset>
`,
  };
}

const PREVIEW = /(<meta (?:property="og:image"|name="twitter:image") content=")([^"]*)(">)/g;
// site/index.html is written by hand but for its menu, so what withAddress() put there in an earlier run has to come out
const withoutAddress = html => html
  .replace(/<link rel="canonical"[^>]*>\n|<meta property="og:url"[^>]*>\n/g, "")
  .replace(PREVIEW, "$1assets/og.jpg$3");

// The site's pages for these posts: { file in site/: its text }. Compiles the main sections, in the order declared by site/stations.js.
// With the site's address, the files for search engines too
export function compile(posts, address) {
  posts = [...posts].sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title)); // newest first
  const sections = Object.keys(STATIONS).filter(id => id !== "writing" || posts.length).map(id => compileSection(id, posts));
  const nav = sections.map(s => `<a href="#${esc(s.id)}">${s.icon}<span>${esc(s.label)}</span></a>`).join("\n    ");
  const cabin = withoutAddress(fs.readFileSync(path.join(SITE, "index.html"), "utf8"));
  const menu = /(<nav aria-label="Around the cabin">)[\s\S]*?(\n  <\/nav>)/;
  if (!menu.test(cabin)) throw new Error("site/index.html: can't find the cabin's menu");
  const pages = {
    "index.html": cabin.replace(menu, (_, open, close) => `${open}\n    ${nav}${close}`),
    "basic.html": basicPage(sections, nav),
    ...Object.fromEntries(posts.map(p => [`writing/${p.slug}.html`, p.html])),
  };
  return address ? withAddress(pages, address) : pages;
}

function basicPage(sections, nav) {
  const basicDesc = `${SITE_TITLE}'s personal site (plain HTML edition).`;
  const basicOg = socialTags({
    type: "website",
    title: SITE_TITLE,
    description: basicDesc,
    image: "assets/og.jpg",
  });
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(SITE_TITLE)}</title>
<meta name="description" content="${esc(basicDesc)}">
<meta name="theme-color" content="#20102a">
<link rel="icon" href="favicon.svg" type="image/svg+xml">
${basicOg}
<link rel="stylesheet" href="basic.css">
<script src="basic.js"></script>
</head>
<body>
<!-- Generated from content/*.md by \`node tools/content.mjs\` — edit content/*.md, not this file.
     Each <section> below is also what the 3D cabin shows when you visit that station, without its picture.
     The pictures and woven bands are made by \`node tools/art.mjs\`. -->
<header class="masthead">
  <h1>${esc(SITE_TITLE)}</h1>
  <nav class="stations" aria-label="Sections">
    ${nav}
  </nav>
  <div class="keys">
    ${THEME}
    <a class="cabin-link" href="./" title="Visit the 3D cabin" aria-label="Visit the 3D cabin">${CABIN_ICON}</a>
  </div>
</header>
<div class="banner"><picture><source media="(prefers-color-scheme:dark)" srcset="${srcset("cabin", BANNER_WIDTHS, true)}" sizes="100vw"><img src="assets/cabin-1600.webp" srcset="${srcset("cabin", BANNER_WIDTHS)}" sizes="100vw" width="1600" height="640" alt="A bed alcove, a desk, a great round window onto an alien forest, a robot and a red iron stove."></picture></div>
<div class="folio">
<main>

${sections.map(s => s.html).join("\n\n")}

</main>
<footer class="tailpiece">
  ${TAILPIECE}
</footer>
</div>
</body>
</html>
`;
}

// run as a command, not imported by check.mjs
if (process.argv[1] && fs.realpathSync(process.argv[1]) === import.meta.filename) {
  const from = path.join(CONTENT, "writing"), to = path.join(SITE, "writing");
  const files = fs.existsSync(from) ? fs.readdirSync(from).filter(f => f.endsWith(".md")).sort() : [];
  const posts = files.map(f => readPost(f.slice(0, -3), fs.readFileSync(path.join(from, f), "utf8")));
  const address = process.env.SITE_URL, pages = compile(posts, address);
  for (const [name, text] of Object.entries(pages)) {
    const file = path.join(SITE, name);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, text);
  }

  // without an address, don't leave old ones from a run that had it
  if (!address) for (const f of ["robots.txt", "sitemap.xml"]) fs.rmSync(path.join(SITE, f), { force: true });

  // a post whose Markdown is gone shouldn't stay on the site
  if (fs.existsSync(to)) {
    for (const f of fs.readdirSync(to)) {
      const file = path.join(to, f);
      if (f.endsWith(".html") && !pages[`writing/${f}`] && fs.readFileSync(file, "utf8").includes("<!-- Generated from content/writing/")) fs.rmSync(file);
    }
  }
  const sections = pages["basic.html"].match(/<section /g).length;
  console.log(`CONTENT ${sections} sections -> site/basic.html` + (posts.length ? `, ${posts.length} posts -> site/writing/` : ", no posts: no Writing") + (address ? `, sitemap.xml and robots.txt for ${address}` : ""));
}
