# Cabin

A personal website set in a cel-shaded cabin in an alien forest.

- `site/` is the whole website: static files, no build step. Serve it with `python3 -m http.server -d site 8080`.
- `site/basic.html` holds all the words. The cabin's panels read their text from its sections, so edit only this.
- `site/stations.js` says where each station is, where the camera stands, and what can be clicked.
- `site/materials.js` is the palette, `site/shaders.js` the cel shading and ink, `site/textures.js` the textiles and script.
- `scene/build.py` models the room in Blender and writes `site/assets/cabin.glb`. Run `.venv-blender/bin/python scene/build.py` (Python 3.13, `bpy==5.2.5`).
- `tools/shot.mjs` renders previews in a headless browser: `node tools/shot.mjs previews home,projects 1280 760 1.5`. Needs `npm install` in `tools/` and `npx playwright-core install chromium-headless-shell`.
