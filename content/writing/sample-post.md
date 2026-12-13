---
title: "[Sample Post] Checking the Chapbook Layout"
date: 2026-12-13
description: Dummy post exercising all Markdown elements in the chapbook layout.
---

This is a dummy post for checking the standalone writing layout — delete `content/writing/sample-post.md` and run `node tools/content.mjs` whenever you want it removed. The opening paragraph tests the illuminated drop cap, body measure, line height, and how inline `code`, **bold**, *italic*, and [links](../basic.html#writing) read against the parchment background.

## Subheadings and Rhythm

Secondary headings pick up `Londrina Solid` with clean breathing room above them and no redundant bottom border. Short notes and longer essays should feel equally comfortable at this measure.

### A Deeper Section

Third-level headings carry a small crimson/amber diamond marker before the title and sit snugly above their paragraph.

> Here is a cel-shaded pull quote or block quotation — framed with a crisp ink border, a bold left accent bar, and a hard offset shadow echoing the cabin's flat tones.

### Lists, Rules, Code and Tables

Unordered lists swap standard dots for stepped kilim diamonds:

- First bullet with a [relative link](../#about) back to a cabin station
- Second bullet with inline `const ink = "#21102b"` formatting
- Third bullet wrapping onto a second line to check hanging-indent alignment across the text column

Ordered lists keep bold crimson/amber markers:

1. Write Markdown in `content/writing/<slug>.md`
2. Run `node tools/content.mjs`
3. Inspect the compiled HTML in both light and dark mode

---

```js
// Fenced code block on deep cabin-plum paper
const P = (x, y, z) => new THREE.Vector3(x, z, -y);
console.log("Lighting the stove", P(0.35, 3.2, 2.0));
```

| Element | Where it lives | Notes |
| --- | --- | --- |
| Masthead & kilim frieze | `tools/content.mjs` | Shared with `basic.html` |
| Drop cap & callouts | `site/basic.css` | Adapts to light and dark mode |
| Post listing | `#writing` section | Auto-sorted newest first |
