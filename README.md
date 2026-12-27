# Cabin

A personal website set in a cel-shaded cabin in an alien forest.

- `site/` is the whole website: static files, no build step. Serve it with `python3 -m http.server -d site 8080`.
- `content/*.md` holds all the words. `node tools/content.mjs` compiles them into `site/basic.html`, which the cabin's panels read. Posts go in `content/writing/`; the Writing section is there only while there are some.
- `site/stations.js` says where each station is, where the camera stands, and what can be clicked.
- `site/materials.js` is the palette, `site/shaders.js` the cel shading and ink, `site/textures.js` the textiles. `site/script.js` is the script round the window: `SCRIPT.md` says how to change its words.
- `scene/build.py` models the room in Blender and writes `site/assets/cabin.glb`. Run `.venv-blender/bin/python scene/build.py` (Python 3.13, `bpy==5.2.5`), then `node tools/compress.mjs`.
- `scene/geo.py` is the modelling kit; `scene/props.py` has the small things: books, bottles, plants, the forest outside. The robot has a file of its own, `scene/robot.py`.
- `tools/shot.mjs` renders previews in a headless browser: `node tools/shot.mjs /tmp/previews home,projects 1280 760 1.5`. `name@x_y_z@x_y_z` looks from one point to another. Needs `npm install` in `tools/` and `npx playwright-core install chromium-headless-shell`.
- `tools/art.mjs` makes the pictures and woven bands on `site/basic.html` from the room itself. Run `node tools/art.mjs` when the room changes.

See `AGENTS.md` for how it works and what to watch for, and `TOOLS.md` for the tools: which one to use when, and how. The `organic` branch keeps a second, grown version of the room; its model is `site/assets/grown.glb`.
