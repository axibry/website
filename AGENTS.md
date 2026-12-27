# AGENTS.md

A personal website whose front page is a live 3D room: a cabin in an alien forest, cel shaded with ink lines. Six things in the room are the site's sections. There is also a plain HTML page with the same words.

**Art direction:** Moebius, *Kill Six Billion Demons*, *Sable*. Maximalist, futuristic, alien, warm; wood, textiles, stone, metal; saturated colours. Reference images live in `refs/` (`refs/inspo_desert.png` and `refs/temperate.png` are closest to the target; `refs/copyrighted/` holds third-party art and is kept on the owner's machine only).

## How it fits together

```
scene/*.py  --Blender, headless-->  site/assets/cabin.glb  --Three.js-->  the page
(geometry, baked shadow and lamplight)  (one mesh per material)      (all colour, pattern, light and ink)
```

The `.glb` carries only shapes, UVs, material *names* and baked light: contact shadows, and the night lamps' light with its shadows. Every colour, texture and line is made in the browser, so a palette or pattern change needs no Blender run.

| File | What it holds |
| --- | --- |
| `scene/build.py` | The room, top to bottom: shell, arches, window, bed, stove, table, desk, shelves, hangings, cat tree, forest |
| `scene/props.py` | Reusable things: bottles, books, cushions, rugs, banners, plants, `outside()` |
| `scene/robot.py` | The robot by the bookcase: ribs, spine and cables round a glowing core, a woven cape and a scarf, felt boots. `cape()` is the cape's surface, and `laid()` lays a strip of cloth on it (the scarf's ends): use it for anything that rests there, or the two cut through each other. The shoulder joints sit 16 mm inside the cape, so check them if either moves. `skin()` is the boots' surface. `robot()` returns its own frame and its head's, which `build.py` puts into the `.glb` for `site/robot.js` |
| `scene/geo.py` | The modelling kit: `box lathe tube limb ring band prism sheet`, `at()` for nested transforms, `rig()` for what the cats move, `build()` for baking |
| `scene/lamplight.py` | Bakes the night lamps' light, and the shadows they cast, into the vertices |
| `scene/walls.py` | Evens out the light baked into the plaster walls, then drops the points it doesn't need |
| `scene/check_geo.py` | Checks `prism()` winding, closed-solid normals, material names, single-sided backfaces, camera clearance, click boxes and lamp bounds. With `--cuts` it lists what cuts through what |
| `site/main.js` | Starts everything: loading, pointer events, and when to draw |
| `site/lamps.js` | The lights in the room: `DAY` (five) and `NIGHT` (everything that glows) |
| `site/stage.js` | Renderer, the sun's shadow (the moon's too), materials from `materials.js`, the passes that make a frame |
| `site/view.js` | The camera's spring, leaning after the pointer or a finger, picking and highlighting stations |
| `site/extras.js` | What isn't in the model: sky, the moon's place at night, the projector's orrery, smoke from the censer and the kettle, and the fireflies in the forest at night |
| `site/moon.js` | Works out the phase of tonight's real moon, for the one outside the window. A `?still` always has a full moon, so that pictures repeat |
| `site/walker.js` | The beast that walks past the window now and then: its shapes, coat and gait. One mesh, posed by joints |
| `site/visit.js` | The timetable of the beast's visits (every 2 minutes, the first after 2 minutes; `?creature`: after 8 s): its path, how far along it is at any time, when and where each foot lands. `walker.js` draws from it and `sound.js` plays from it |
| `site/robot.js` | The robot's head, cut out of the room's meshes once they have loaded and turned as a whole: it dozes, wakes for a visitor at `colophon` or a click, and stirs now and then |
| `site/common.js` | URL parameters, `P()`, the reduced-motion query |
| `site/stations.js` | For each section: where the camera stands and looks, and its click box |
| `site/materials.js` | Material name → base colour, pattern number, options (`gleam`, `sheen`, `rust`, `sway`, `two`, `lw`, `jit`, `out`, `sky`), and the beast's colours (`WALKER`) |
| `site/shaders.js` | `vert`: the cats' pose, wind sway and pinned banner billow. `frag`: patterns, the four flat tones by day and (`nightTone`) by night, hatching, warm flame shimmer, moon phase and robot core pulse. `postFrag`: ink lines, paper grain and the lamps' haze at night. `smokeVert` and `smokeFrag`: smoke, painted over the inked picture. `flyVert` and `flyFrag`: fireflies, painted over it too. `skyFrag`: sky, stars and rare nocturnal shooting stars (shared with `IS_SKY==1` in `frag`) |
| `site/textures.js` | Textiles, banners and script, drawn on canvases |
| `site/script.js` | The script round the window: an alphabet of its own, the words it spells (`TEXT`), and `layScript()`, which lays the ring along the lines of its texture. `SCRIPT.md` shows which sign is which letter and how to change the words |
| `site/screen.js` | The desk terminal's screen: a contour map with a station in the middle, painted once; `SCREEN_GLSL` adds the pings and the beast's moving contact |
| `site/cats.js` | The cats' breathing, blinks, ears, glances and tail swishes, how they crane after the beast outside, and how they answer a click: where each part has got to, frame by frame, for `vert` |
| `site/sound.js` | Optional 3D ambient soundscape: CC0/Public Domain loops in `site/assets/audio/` + Web Audio synthesis (hums, the orrery's chimes, the terminal's ping), and the beast's steps and breath outside, lazy-loaded via `#sound` |
| `site/ui.js` | HUD, panel and label. The address hash is the only navigation state |
| `site/cabin.css`, `site/edges.css` | How the HUD, panel and label look. `edges.css` holds their ink lines, drawn by `tools/edges.mjs`: change them there. The back button's drawing is in `index.html` |
| `content/*.md` | **All the words** (one Markdown file per station, plus posts in `content/writing/*.md`, see below) |
| `site/basic.html` | Compiled from `content/*.md` by `node tools/content.mjs`, which also writes the menu in `site/index.html`. The panels fetch their text from its `<section id>`s |
| `site/basic.css`, `site/basic.js` | How `basic.html` and the posts look, and their day/night button, which keeps the same choice as the cabin's (`main.js`). It works by rewriting the `prefers-color-scheme` queries, so night is written once and works without JavaScript |
| `tools/`, [TOOLS.md](TOOLS.md) | Compiling the words, taking and comparing pictures, filming, timing, listening, testing, and drawing what is committed: which tool to use when, and how |
| `PERFORMANCE.md` | Benchmarking workflow, active GPU/CPU/compositor optimizations, critical invariants (`gpuTurn`, `outsideVisible`, CSS layers), and rejected ideas |
| `IDEAS.md` | What was tried for the room's look: what is in, what was turned down, what waits for the owner |
| `.github/workflows/pages.yml` | Compiles `content/*.md`, runs `lint.mjs` and `check.mjs` and, if they pass, deploys `site/` to GitHub Pages on push to `master` |

`site/` is static and has no bundler. Three.js, the Draco WASM decoder and the fonts are vendored in it (local/custom servers must serve `.wasm` as `application/wasm`).

## Commands

Run from the repo root. These are the everyday ones:

```sh
python3 -m http.server -d site 8080 --bind 127.0.0.1     # serve it
node tools/content.mjs                                   # compile content/*.md -> site/basic.html
.venv-blender/bin/python scene/build.py                  # rebuild the room, ~1 min (--no-ao: a draft without baked light, ~5 s)
.venv-blender/bin/python scene/check_geo.py              # check its geometry, ~5 s
node tools/compress.mjs                                  # compress cabin.glb (~27 MB -> ~2.9 MB), ~2 s
node tools/shot.mjs /tmp/previews home,night-home 1600 900 1.25 --fast  # take pictures of it
node tools/lint.mjs                                      # quick checks, <1 s: after every change
node tools/check.mjs --fast                              # browser test, ~40 s: before a commit
```

**Read [TOOLS.md](TOOLS.md) before you render, compare, film, time or listen to anything, or show the owner a choice of looks.** It says which tool to use when, and has every command, the names of the views, the URL parameters (`?still`, `?creature`, `?catpose=`, `?lamps` and more), what to do when a tool fails, and the setup for a new machine.

- **Look at your work before you show it:** from `home`, and with a camera of your own (`name@eye@target`) from 1 to 2 m away on two sides. Faults that are invisible from `home` are obvious up close, and visitors zoom in.
- Make the pictures you commit without `--fast` or `--gpu`, and put scratch renders outside the repo (e.g. `/tmp/previews`).
- `--no-ao` overwrites the same `cabin.glb`. Do a full build and run `node tools/compress.mjs` before committing.
- Build output is noisy. Pipe it through `grep -E 'OBJS|Error'`; success ends with an `OBJS … TRIS … SEC` line.
- Commit the compressed `cabin.glb` with the source that made it: the deploy doesn't run Blender. `cabin.blend` is ignored output, for looking at; edits made in it are lost at the next build.
- Every committed version of a binary stays in the history for good: about 2.9 MB for `cabin.glb`. Commit it when a change is finished, not at every draft.

## Performance & Benchmarking

See [PERFORMANCE.md](PERFORMANCE.md) for the full benchmarking workflow (`tools/bench.mjs`, `?fps`, `--gpu`, interleaved AB/BA timing), active render/pacing/compositor optimizations, and the list of tested-and-rejected ideas (to avoid repeating dead ends on integrated GPUs).

Key invariants to preserve when editing `site/`:
- **Anything new that changes the picture must set `awake = true`.**
- **Keep static meshes static:** `main.js` freezes `matrixAutoUpdate = false` on every `cabin.glb` mesh except `o_moon`; if you animate another GLB mesh's transform in JS, exclude it there.
- **Keep `shaders.js` lamp arrays synced with `lamps.js`:** `shaders.js` compiles `LP`/`LC`/`LR2`/`LW`/`NP`/`NC`/`NR2` as GLSL `const` arrays from `lamps.js` (keeping literal `5` for `DAY` so `lint.mjs` passes).
- **Avoid non-composited CSS transitions** (`background`, `color`, `border-color`) on HUD/panel elements (`#panel` especially: transitioning its fill against instant `border-image` swap leaves a 5 px theme-toggle seam and triggers off-screen repaints), and never hide `#panel` with `visibility: hidden` (keep `inert` + `pointer-events: none` + `translate3d`).
- **Keep `gpuTurn` on `queueMicrotask`** in `stage.js` (not `MessageChannel` or `setTimeout`), and keep `check.mjs`'s synchronous `handClock()` passing.
- **Keep WebGL context-loss recovery intact:** `stage.js` and `main.js` show a fallback link to `basic.html` on `webglcontextlost`, and re-bake procedural targets (`bakeCracks`, `shadow`) and reset GPU pacing queries on `webglcontextrestored`.
- **Visual parity:** optimisations should change no pixels — verify day and night renders on SwiftShader (`shot.mjs` + `cmp`).

## Coordinates

Blender's, in metres, everywhere you write numbers: **x right, y into the room toward the window, z up**. `P(x,y,z)` in `common.js` converts to Three.js, which is `(x, z, -y)`; the shaders see that version.

Floor z=0 (individual planks vary randomly in `z ∈ [-0.006, 0.006]`, so rest flat floor props at `z ≥ 0.006` at their underside, or above a rug). Side walls x=±3.6, window wall y=3.2, eaves z=2.7, ridge z=4.5. The window is centred on (0.35, 3.2, 2.0), radius 1.5; its frame sits at `y = Y1 - 0.08` with the outer brass ring reaching forward to `y = 3.02`, which sets rear clearance for anything on the stone plinth. The home camera is at (-0.1, -5, 1.75), so things right beside it are out of frame. The underside of the roof is `z = 4.5 - |x|/2`.

## Modelling notes

- **Ink follows part ids.** Each primitive gets a random `pid`, and a line is drawn where it changes. To make several primitives read as one body (the cats, the driftwood), give them the same `pid` *and* `tint` *and* the same material — `postFrag` checks `id + seed` in the `RGBA8` `oI` buffer (`seed = ++made / 255` in `stage.js`), so different materials always get an ink seam between them. Lines also appear at creases and depth steps.
- **The cats move.** Whatever is built inside `with rig(f)` (`geo.py`) carries `_RIG`: which part of which cat it is, how much the head's turn and the breath carry it, how far along the tail it lies. `build.py` also writes each cat's frame and where its head, ears, eyes and tail joints turn (`RIGS`) into the `.glb`'s scene extras, and `cats.js` reads them. Add anything to a cat inside the right `rig` block, or it stays put while the cat moves. Only the meshes that carry `_RIG` get the pose in their vertex shader (`#define RIG`). The sun's shadow is drawn once, in the pose the cats were modelled in, so keep motions small. Check a pose close up with `?catpose=` and the free camera.
- **The cats crane after the beast** (`beast` in `MOODS`, `cats.js`): the tabby from its shoulders, the calico by lifting her head out of the loaf. How much of that each point of a body takes is worked out in `pose()` (`shaders.js`) from where it lies in the cat's own frame, not kept in `_RIG`, so changing it needs no rebuild. They stop short of looking straight at the beast on purpose: turned all the way, they show the room only the backs of their heads.
- **The cats answer a click** (`call` in `MOODS`, `answer()` in `cats.js`) with an ear, a look and a slow blink, and if the sound is on the purr swells (`glad()` in `sound.js`; less from close by, where it is loud already). After three clicks in a row a cat has had enough and turns away. While the beast is outside only an ear answers. A click on a cat opens nothing, so the box it is clicked on (`call.box`) must stay tight: the window behind both of them is About. For visitors who asked for less motion there is nothing to click on, and About opens as if the cats weren't there.
- **Light and haze on a thing that moves must belong to it.** The forest's patches of light are placed by world position, and its haze steps by distance; on the beast outside both slid over its side as it walked, and looked wrong at once. Pattern 11 lights it by the way each lock of its coat faces, and hazes all of it the same.
- **Long fur reads through its outline.** `fur()` (in the cat tree section of `build.py`) lays pointed locks on any surface function, flush with it at the root and lifted at the tip, so ink lands only on the tips. Each is painted with the coat beneath it, so stripes run on. Curl and fan them (the ginger cat's bib parts down the middle) or they read as feathers.
- **The robot's head turns, though the model holds it in one piece with the room.** `robot.js` takes from the eight materials it is made of (`HEAD`) every triangle inside a cylinder round it. So a new part of the head in another material must be added there, or it stays behind; and nothing else made of those eight may come within 23 cm of the head's axis, or it goes along. Whatever is turned or moved as a whole needs a material with `HELD`, or its hatching and scratches slide over it. The lids are made in the browser. The sun's shadow stays as it was drawn with the head as modelled. Hold it in a pose with `?robotpose=`.
- **Winding matters.** Faces are single sided unless the material has `two:1` or pattern `4` (`k === 4` is automatically `DoubleSide` in `stage.js`, which hides inverted normals in `--no-ao` drafts until Cycles AO bakes them dark). `lathe` profiles run bottom to top, `prism` outlines run counter-clockwise. A shape that looks hollow or like a tray is inside out: reverse its points. With rotation `(H90,0,0)` a prism's outline lies in the x–z plane. Run `.venv-blender/bin/python scene/check_geo.py` after any geometry change.
- **Mirroring:** `at((0,0,0),(0,0,0),(-1,1,1))` mirrors whatever is inside and fixes the winding.
- **UVs:** `v=1` is the top of the canvas a texture is drawn on. Patterned cloth needs UVs that follow its length and a canvas with the cloth's proportions, or the pattern stretches. For draped cloth, measure along the path, as `along()` and `thread()` do. `ball()` writes UVs in metres rather than `[0,1]`; for painted pattern-4 organic forms, use `sheet()` with explicit `[0,1]` UVs (and a full periodic `0..1` wrap on closed limbs to avoid seam jumps).
- **Randomness** is one seeded stream, `R`. An extra draw (or removing/skipping an existing primitive) reshuffles everything after it until the next `R.seed(...)`. Sections that should stay put have their own seed; give new ones a seed too. To add detail without moving anything after it, build it inside `with aside():` (`geo.py`), which puts `R` back as it was. Passing `pid=` is not enough: `lathe` draws from `R` anyway, and helpers like `sun(x, z, r)` switch primitive types across thresholds (`r < 0.2` uses `lathe('glowcyan', …)` instead of `disc_face('dial', …)`), changing both look and draw count. The robot is built that way too, and `build.py` then moves `R` on by the 224 draws an earlier robot made, so the room built after it stayed exactly as it was.
- **Plaster walls are baked fine and drawn thin.** Baked light is kept at a wall's points and runs straight between them, and the four flat tones turn every unevenness into a hard edge. So a wall is one `sheet` or `emit`, flat, with a point about every 10 cm that neighbouring squares share: squares made one by one each get their own shade, and their shadows come out jagged. After the bake `walls.py` averages the light over 8 cm and keeps about a quarter of the triangles. `OFF` there sets how closely the thinned wall must follow the baked one. A `--no-ao` draft keeps them all.
- **The iron arches rust** (`arch`, `arch2`, `rust` in `materials.js`): the shader works out where, from the place in the room, so changing how much needs no rebuild. The height of the arches' feet is written there by hand (`zf`). The tongues under the rivets are shapes (`weep()` in `build.py`).
- **New material:** add the name to `materials.js`. Pattern 4 also needs a texture of the same name in `makeTextures()`. A missing name shows as magenta, with a console warning.
- `build.py` is dense and runs top to bottom. Find things by the `# ----` headings.

### Things the owner looks for

Earlier reviews were mostly about physical plausibility and keeping the comic-illustrated look cohesive. Before showing work, check close up that:

- nothing intersects (`check_geo.py --cuts` with the materials of what you made finds what the eye misses): neighbours on a shelf, cushions and table legs, pipes and stonework, vines and rafters/arches, wall wheels/charts and frieze trim, window medallions and stone plinths;
- nothing that moves goes through something else, or looks as if it did: a small light well in front of the beast seemed to sink into its coat;
- everything is held up by something visible: hooks, ropes, brackets, a foot against a wall, stalks/stems under buds and berries, gold bobs seated on pennant tips;
- pipes and cables start and end somewhere;
- cloth falls the way cloth does, and patterns keep their proportions;
- vertex motion (`sway`) never detaches or clips adjacent static parts (keep cloth poles/fringes pinned, ground fronds rooted, and wind phase spatially coherent rather than per-part random);
- textiles next to each other differ in kind, not just in colour;
- organic subjects (animals, plants, skulls) keep grounded, illustrative proportions rather than cartoonish/chibi features (no bobbleheads, oversized round eyes or sticker-like markings);
- shadows on broad plain surfaces have smooth edges, not sawteeth or steps (see the plaster walls above);
- the pen hatching keeps its flat, even cross-hatch: strokes that follow each form and leave open wall clean were mocked up in December 2026 and turned down;
- surfaces feel painted, woven and lived-in rather than bare geometric primitives or regular polka dots, with silhouettes that read cleanly from both `home` and a metre away.

## Values that must change together

- **Moving furniture:** update its eye, target and click box in `stations.js` and its sound position in `AT` (`site/sound.js`), then run `check.mjs`. Click boxes must not cover each other from the home view.
- **Moving the table:** the orrery and the kettle's steam (`SMOKE`, from the spout) are placed by hand in `extras.js`, the orrery's light in `lamps.js`, and `AT.orrery` in `sound.js`.
- **Moving the censer, or anything near its smoke:** `SMOKE` in `extras.js` is the path, by hand: out of the slit, in front of the bunting, under the purlin and up behind the front beam.
- **Moving lamps, stove or window:** the lights are in `lamps.js`, `DAY` and `NIGHT`. They are not read from the model. **After changing `NIGHT`, or moving anything, rebuild the room**: that light is baked. The robot, the terminal and the desk lantern have night lights too. Update `AT` in `sound.js` if the window, stove, terminal, robot or cat tree moves.
- **Moving the robot, or re-indexing `NIGHT`:** at night the robot's pink chest core pulses at `0.21 Hz` by world position (`length(vP - vec3(1.958, .412, -2.359)) < .09` in `shaders.js`), `stage.js` modulates `ink.NCW.value[13]` (its `NIGHT[13]` halo) at the same rate, and `sound.js` phase-locks its charging hum to that clock. Keep the core centre, `NIGHT` index `13` and `0.21 Hz` frequency in sync. How it sits and holds its head, `robot.js` learns from the `.glb`; after reshaping the head, check the sizes at the top of that file (the head, the eyes, the antenna, and the boxes it is clicked on).
- **Changing the terminal's radar sweep:** `SCREEN_GLSL` (`site/screen.js`) sweeps on `fract(time * 0.3 + 0.69)`, and `site/sound.js` schedules the terminal's audio ping from `performance.now()` on that same phase (pausing under `prefers-reduced-motion`). Update both together.
- **Moving trees, toadstools or the ground outside:** the beast's `PATH` in `visit.js` runs between them, by hand; its feet find the ground by themselves when the room loads, and its steps are heard as they land. After moving the window or `colophon`'s camera, check `SEEN` in `walker.js`: the seconds of each visit in which that view shows it. After moving the window, the cat tree or the path, check `beast` in `MOODS` (`cats.js`): where the beast is when each cat hears it, looks, and gives it up, and `hush()` in `sound.js` (cricket and cat purr dips). The desk terminal's moving contact (`SCREEN_GLSL` in `screen.js`) tracks `shared.carried` from the same path. The fireflies keep to the path as `outside()` in `props.py` lays it, where the home view or `about` sees them through the window (`flies` in `extras.js`): after moving any of these, look whether they are still well spread, and run `node tools/flies.mjs --fast`.
- **Changing when the beast comes, or its shape:** run `flies.mjs` as above. It goes through eight visits, because where each firefly is depends on the second, and one visit says little about the next. The zone in which they keep dark is the beast's outline as the three views see it, written in `hush` (`shaders.js`) by hand.
- **Changing the window's ring** (`'glyph'` in `build.py`): `ROUND` in `script.js` is its length measured in its own width. For its words and letters see `SCRIPT.md`: `lint.mjs` checks that the words fit, and `node tools/script.mjs` remakes the chart of the alphabet after a letter changed.
- **Changing the orrery's ring speeds:** `RINGS` in `extras.js` sets how fast the planets go round, and each planet strikes one chime per orbit: `ORBITS` (and `TURN`, the whole orrery's spin) in `sound.js` must match.
- **Adding or removing an audio file:** list it in `FILES` in `sound.js` (`lint.mjs` checks that the files exist and stay under 2.5 MB in all) and credit it in `site/assets/audio/SOURCES.md`; use only CC0 or Public Domain recordings. List and link it in `content/colophon.md` too (it names each recording, its author and where it plays) and run `node tools/content.mjs`, and change how many audio fetches `check.mjs` expects (`audioHits.length >= 7`).
- **Reshaping a cat:** its pivots are in its own frame, so moving or turning a whole cat needs only a rebuild. After reshaping a head or tail, check `RIGS` in `build.py` (the neck pivot, the breath's centre, where the tail's joints start) with `?catpose=`, craning too (`0,0,0,0,0,0,0,0,0,1`; the heights and distances in `pose()` are the cats' own), and the box it is clicked on (`call.box` in `MOODS`, `cats.js`). `TAIL_JOINTS` in `cats.js` must match the joints `tailrig()` writes (`lint.mjs` checks).
- **Changing the panel's ink lines:** the panel scrolls, so its woven band and its words are cut off dead straight at its border, and that cut has to fall inside the ink (`edges.mjs` says how). Look at the corner at several screen scales, by day and night, and in Firefox and WebKit too (`panel.mjs --browser`): browsers round neighbouring pieces to different pixels, and a gap of one shows as a light line.
- **Moving an arch:** the front truss is at `FY`, in line with the bed's corner post. The back one is at y=1.6, and `rail()` gives its height for things roped to it.
- **Adding a section:** (its picture and band are optional: `PICTURES` in `art.mjs` and `content.mjs`, `--trim` in `basic.css` and `#panel[data-station]` in `cabin.css`, where `--cloth` and `--thread` colour the back button to match) add `content/<id>.md`, an entry in `stations.js` and an icon in `ICONS` (`content.mjs`), all with the same id, then run `node tools/content.mjs` (which writes `basic.html` and both menus) and `node tools/lint.mjs`. Look at both menus on a phone: `basic.css` puts the links in rows of three, or of two when there are four.
- **Changing the home look or `.glb` size:** run `node tools/art.mjs` to regenerate all committed images in one go (`site/assets/og.jpg`, `load-window*.webp` for the loading screen, and `basic.html`'s `cabin-*`, `pic-*`, their `-night` versions and `trim-*.webp` in `site/assets/`, none of which are remade by the deploy). The banner and section pictures come in several widths for the browser to choose from: `CABIN.widths` and `WIDTHS` in `art.mjs` must match `BANNER_WIDTHS` and `PIC_WIDTHS` in `content.mjs`. Pass targets to rebuild a subset, e.g. `node tools/art.mjs og`, `node tools/art.mjs load`, or `node tools/art.mjs about,trim`. Moved furniture or window geometry may need a new camera or crop in `PICTURES` or `LOAD` there; look at the results. `site/favicon.svg`, a toadstool in the round window, is drawn by hand: see whether it still fits. If compressed `cabin.glb` changes size significantly, update the fallback byte count (`2.9e6`) in `site/main.js`.

## Writing a post

Add `content/writing/<slug>.md` and run `node tools/content.mjs`, then `node tools/check.mjs --lofi`. It makes `site/writing/<slug>.html` (with Open Graph and Twitter Card tags) and lists the post under Writing, newest first, after whatever `content/writing.md` says. Optional front matter: `title`, `date` (write `2026-12-13`, so posts sort), `description`, `image` (defaults to `../assets/og.jpg`). Deleting the Markdown removes the page at the next run.

**No posts, no Writing.** While `content/writing/` holds no Markdown, `content.mjs` leaves Writing out of `basic.html` and out of both menus, and the room follows its menu (`view.js`): the desk doesn't light up or open, and `#writing` leads home. The first post brings it all back, in the deploy too. `check.mjs` tests both ways, whatever posts there are. `og.jpg` shows the cabin's menu, so run `node tools/art.mjs og` when Writing comes or goes.

## Search engines

`content.mjs` writes `site/sitemap.xml` (the cabin, `basic.html` and every post) and `site/robots.txt` (everything may be crawled) when `SITE_URL` holds the site's address. It then also gives each page its full address (`canonical`, `og:url`) and that of its preview picture (`og:image`, `twitter:image`), which some sites need to show it. The deploy takes it from GitHub Pages, so a custom domain set there is picked up by itself at the next deploy. None of this is committed: after a local run with `SITE_URL`, run `content.mjs` without it, which takes it all out again. Crawlers read `robots.txt` only at the root of a domain: at `<user>.github.io/<repo>/` it does nothing, and the sitemap has to be submitted by hand (Google Search Console).

## Day and night

Dark mode (`prefers-color-scheme`) is night by default, and visitors can also toggle manually via the HUD `#theme` button (`data-theme="day"|"night"` on `<html>`; OS scheme changes clear the manual override). The button's choice is kept for the next visit (`localStorage`, `cabin-theme`) as long as it differs from the system's mode; `main.js` keeps it, and a script in the head of `index.html` reads it before anything is drawn, so the loading screen opens in it too. A `?still` ignores it. `shared.night` eases from 0 (day) to 1 (night) over `DUSK` seconds, or snaps at once under `prefers-reduced-motion`. `main.js` sets it and the shaders blend by it. `basic.html` shows the `-night` pictures through `<picture>`, and the panel has dark colours in `cabin.css` (driven by both `prefers-color-scheme:dark` and `[data-theme="night"]`).

- Keep the two apart: anything for night sits behind `if(night>0.)` or a blend by `night`, so day renders stay byte-identical. Check with `cmp`.
- At night each lamp lights a pool of its own (the falloff is squared). If the lamps reach too far the room turns evenly orange and stops looking like night.
- The lamps' light is baked by `scene/lamplight.py`, which reads `lamps.js` (so it needs `node`) and adds the lamps up as `nightTone` does: **keep the two formulas the same**. It splits big flat faces so there are enough vertices to hold a shadow, and stores the light as `_LAMP`. The halos and reflections are still worked out live, because they depend on the camera.
- To tune lamps without rebuilding, edit `NIGHT` and open the page with `?lamps` in dark mode. It has no lamp shadows, so it looks a little brighter. A `--no-ao` draft always works this way.
- `gleam` in `materials.js` makes a material glow at night: the window's script, crystals, the forest's mushrooms.
- The moon moves to a gap in the trees that shows from `home` and `about` (`MOON` in `extras.js`). It carries tonight's real lunar phase (`site/moon.js`; `?moon=0..1` overrides it; `?still` stays full) with a sharp flat terminator, coupling both the sky halo and the floor's moonbeam to the illuminated fraction. Its light on the floor is the sun's shadow map in another colour. Sky bodies (`IS_SKY==1`) write `oI.w = 1.` so they use outside atmospheric ink rather than interior plum ink.
- Rare shooting stars (`SHOOTING_STAR` in `shaders.js`, `starCfg` in `stage.js`) streak across the canopy gap every ~60–90 s at night (`?star` triggers at 5 s and every 10 s; hidden at 3.2 s stills and under `prefers-reduced-motion`). The helper runs in both `skyFrag` and `frag` (`IS_SKY==1`) so meteors pass in front of the moon and ringed planet while staying behind the forest trees.
- The fireflies (`flies` in `extras.js`, `flyVert` and `flyFrag` in `shaders.js`) come out one by one as it gets dark. Where each one is, and how bright, follows from the time alone, so stills and clips repeat. The light they throw on the ground is worked out from the pictures that the ink pass reads (colour, normals and distance), so the forest's own shader knows nothing of them. From far off they are drawn larger than life, or they would be lost from `home`. A still shows one moment only: judge a change with `clip.mjs`.
- **The fireflies make way for the beast.** Each drifts to its own side of the path as it comes (`where` in `flyVert`), and one that would shine in front of its body keeps dark until it has passed (`hush`), as the crickets do. The first version did neither: some went right through the beast, and those well in front of it, which are drawn no larger, seemed to. `tools/flies.mjs` finds any that still do. Up against a trunk or a toadstool their light fades.

## Loading

`#load` shows a prerendered circular medallion of the round runic window (`site/assets/load-window*.webp`, 320×320, 8 frames at 3 fps) selected declaratively via `<picture>` for day/night (`prefers-color-scheme`, or the visitor's kept choice, which a script beside it swaps in) and static single-frame fallbacks (`prefers-reduced-motion`), paired with a compositor-only breathing aura and a thin `--p` hairline progress bar. Because WebP animation advances off the main thread in Chromium and uses a calm 3 fps cadence, any brief driver stall during shader compilation stays unobtrusive.

- **HUD & deep links:** `index.html` starts with `class="loading"` on `<html>`, hiding `#hud nav`, `#theme` and `#sound` until reveal. `ui.js` holds off acting on the address hash until `ui.start()` runs at reveal (or immediately in `?still`), so deep links open and fly in from home rather than over the loading screen.
- **Warmup & reveal:** `stage.js` (`warmup()`, `bakeCracks()`, `measureFrame()`), `main.js`, and `ui.js` (`ui.warm()`) precompile shaders, bake cracks + plaster `fbm`, upload textures in small slices, prime VAOs, warm `#panel` fonts/trims/layout, and probe 2 hot frames behind `#load` before reveal. `CABIN.frames` excludes startup bake passes so `check.mjs` waits for real frames. See [PERFORMANCE.md](PERFORMANCE.md) for details.
- **Regenerating the medallion:** run `node tools/art.mjs load` (supports `--gpu`; requires `ffmpeg` with `libwebp_anim`). The 8 frames swing there and back with the trees. Three frames a second hide a stall only as long as each looks like a pose: a thing may hardly move, or change at once and then rest, but a slow drift or fade looks like a film with frames missing. So by night the loop has fireflies of its own, in `LOAD` in `art.mjs`: a row for each, with a digit for what it does in each frame.

## Sound

`site/sound.js` places nine sources (`room`, `window`, `stove`, `orrery`, `terminal`, `robot`, `cat`, and outside it the beast's `steps` and `breath`) in and around the room using Web Audio HRTF panners, gaze-alignment focus (`addFocus`), and a `-10 dBFS` master compressor. Nothing is fetched until the visitor clicks `#sound`. How to measure it, record it and tune it live is under [Listening](TOOLS.md#listening) in `TOOLS.md`.

- **Check every station, not just `home` and the source's own view** (`listen.mjs --matrix all 10 --geom`). Camera sightlines create non-obvious proximity (`colophon` sits 1.7 m off-axis from the stove; `about` stands 1.0 m from the orrery, side-on), so a wide `refDistance`, low `rolloffFactor`, or high `addFocus` `floor` easily makes an off-axis source drown out a neighbour. A station's camera can also be farther from its own source than a neighbour's is (`projects` stands 2.1 m from the orrery): rather than raising the gain, set `refDistance` to reach the station's camera and pass `sharp` to `addFocus` (3 for the orrery) so the source comes forward only when faced head-on.
- **Watch peaks and frequency bands, not just RMS.** Transient-heavy samples (like `fire.mp3`, ~22 dB crest factor) sound louder than their RMS and can cross the `-10 dBFS` master compressor threshold (marked `*` in `--matrix`), ducking quieter sources. Raw field recordings can also carry sub-150 Hz rumble that masks `purr`, `robot` and `terminal`; shape them with `BiquadFilterNode`s in `sound.js`. To compare alternatives fairly, match loudness in LUFS, not RMS: a sparse chime or tick and a steady drone at the same RMS sound nothing alike.
- **To know whether a sound can be heard, ask `listen.mjs --heard`, not a level meter.** RMS and LUFS measure a sound by itself. The beast was once drowned out at night, with the same LUFS as before.
- **Scale paired layers together.** Multi-layer sources (`orrery` glass strikes + sun glow, `terminal` CRT hum + telemetry + ping) lose their balance if you adjust only the sample gain without scaling the companion synth bus.
- **Build repeating synthesised sounds as loop buffers.** The orrery's chimes are drawn into buffers one orbit long (`glassLoop`, using damped phasor recurrences so audio startup stays fast), so they play the same live and in `listen.mjs`'s `OfflineAudioContext`. Live-scheduled synths — the terminal's ping (locked to `SCREEN_GLSL`'s `fract(time * 0.3 + 0.69)` sweep on `performance.now()`) and the robot's `0.21 Hz` charging hum (phase-locked via `PeriodicWave` to its night core pulse) — keep matching offline paths for `listen.mjs`.
- **The beast is heard when it is seen.** Every half second `sound.js` books the next second or so of footfalls and breaths (`book`) from `visit.js`, on the page's clock, so they keep time with the picture at any frame rate, and when no frames are drawn. `steps.mp3` and `breath.mp3` aren't loops but sets of eight short sounds, one every 1 s and 2 s (`SETS`). How loud they are follows from how near the beast is to the window, and whether the camera faces it. It is an easter egg and comes every 2 minutes, so keep it modest: from `home` its steps are about as loud as the fire, and at the stations that face away from the window softer. Check both with `--heard` after any change.
- **The beast is heard through a window.** Its sounds come from the spot on the window it is behind (`entry`), not from where it stands, which is mostly behind the wall. They are dulled as thin old glass dulls, 2 mm (`GLASS`: one fixed shelf that takes the highs down 16 dB and leaves the thud; a 4 mm pane starts an octave lower, and took the middle, where it is heard, as well) and carry a little of the room's echo (`makeEcho`). The first version had a low-pass that opened as the camera came near, as the forest's own still does, and at `about` the beast sounded as if the window were open. The forest's opening is older and deliberate.
- **The crickets and cats hush for the beast** (`hush()`): by night the crickets sink by 9 dB as it comes, and day or night the cats' purring dips while they wake and crane after it at the window, returning smoothly once it has passed.
- **Check both day and night mixes.** `orrery` and `robot` get a `nightBoost`, and `window` crossfades to `forest-night.mp3`.

## Looking around

The view leans toward a mouse: the eye moves sideways, by up to 14% of the distance to what it looks at (6% up or down, and half of both at a station), and goes on looking at it. A finger leans it the same way, by dragging: `main.js` tells a swipe from a tap, `drag()` in `view.js` does the rest.

- **To either side, a phone shows no more of the room than a desktop does** (held upright it shows somewhat more of the roof and the floor, leaning or not). This is the owner's choice (December 2026): that part of the room is the one that has been worked out. A first version, which turned freely as far as the trunk and the sun wheels on the left wall, was turned down.
- **The narrower the window, the more the lean also turns the view**, until the picture's edge is where a wide window's is (`WIDE`). Held upright, a phone sees only 35° of the room, and without the turn the bed and the stove could never be tapped. How far it turns follows from the window's shape alone, for a mouse as for a finger: not at all in a wide window, 2° at 16:9, 8° to 10° in half a desktop's screen, 25° on a phone.
- **The room follows the finger:** a swipe to the right leans to the left and brings in the bed. `SWIPE` pixels lead from the middle to either end, and with that the middle of the room keeps up with the finger on a phone.
- **The lean stays when the finger lets go**, or nothing that it brought in could be tapped. A station starts straight, and home is found as it was left.
- Under `prefers-reduced-motion` a mouse doesn't lean the view, and a finger does so without any easing.
- **On the way to the window the lens stays as it is.** A narrow picture takes a wider lens at a station, or the place wouldn't fit beside its panel. Through the window one sees far, and there it showed: the moon shrank to half its size while the window grew. So at About a narrow picture keeps the lens of home, and the camera stops further back (`pane` in `stations.js`, `fillFrame` in `view.js`). Only the camera does: the sound is heard from the station's usual place (`view.ear`), or the fire would drown the forest.
- **The pen follows the lens.** At the other stations a phone does take a wide lens (96°), and everything is 2.5 times smaller than on a desktop. With a pen as thick as there, two thirds of the robot's chest was ink. So past 58° (`PLAIN` in `stage.js`), wider than on any usual desktop, outlines and hatching get finer in step (`ink.pen`), but never finer than a pixel. The paper's grain keeps its size, or it would swim on the way there. If something looks too fine for a phone, try the pen before you simplify the model.

After moving the home camera, the bed nook or the trunk, look at both ends of the lean on a phone ([Taking pictures](TOOLS.md#taking-pictures) has the views): it stops just short of the trunk.

## When frames are drawn

Drawing is costly, so `main.js` does it only as needed:
- At full speed while `awake` (paced to at most 2 in-flight GPU frames via `gpuBusy()`/`paintTracked()`): the camera, the pointer's lean, a highlight or day/night dusk is moving.
- At 30 fps (`IDLE`) on animated stations: `LIVE_DAY` (`home`, `about`, `projects`, `writing`, `links` — smoke, fire, orrery, terminal radar pings & beast contact, forest sway, banner billow, warm flame shimmer, the cats) and `LIVE_NIGHT` (adds `colophon`).
- At 0 fps (stopped) once settled on daytime `colophon`, except for the 22 s in every 120 in which the beast outside goes by its corner of the window (`passing()` in `walker.js`, at 30 fps) and while the robot moves (`busy()` in `robot.js`: about 15 s after a visitor comes, then for some seconds every half minute or so), or anywhere under `prefers-reduced-motion` (where time is frozen too).

See [PERFORMANCE.md](PERFORMANCE.md) for render-target sizing, culling, and frame-pacing details. **Anything new that changes the picture must set `awake = true`.**

## Rules

- Never commit `refs/copyrighted/` (other people's art) or `node_modules/`. Both are gitignored.
- Text in `[square brackets]` in `content/*.md` is a placeholder for the owner to fill in. Don't invent biography, projects or posts.
- Keep `basic.html` working without JavaScript, and keep all asset/link paths inside `site/` relative (no leading `/`) so the site works on both a custom domain and a GitHub Pages project subpath. In the cabin, keep keyboard navigation, focus handling and `prefers-reduced-motion` support.
- `master` is the live direction. The `organic` branch is an archived alternative room and isn't kept up to date.

## Not done yet

- iOS Safari WebGL2/MRT and discrete/mobile GPU performance are untested (Intel UHD integrated graphics on ChromeOS has been profiled and tuned; see [PERFORMANCE.md](PERFORMANCE.md)).
