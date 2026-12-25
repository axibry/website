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
| `scene/robot.py` | The robot by the bookcase: ribs, spine and cables round a glowing core, a woven cape and a scarf, felt boots. `cape()` is the cape's surface, and `laid()` lays a strip of cloth on it (the scarf's ends): use it for anything that rests there, or the two cut through each other. The shoulder joints sit 16 mm inside the cape, so check them if either moves. `skin()` is the boots' surface |
| `scene/geo.py` | The modelling kit: `box lathe tube limb ring band prism sheet`, `at()` for nested transforms, `rig()` for what the cats move, `build()` for baking |
| `scene/lamplight.py` | Bakes the night lamps' light, and the shadows they cast, into the vertices |
| `scene/walls.py` | Evens out the light baked into the plaster walls, then drops the points it doesn't need |
| `scene/check_geo.py` | Checks `prism()` winding, closed-solid normals, material names, single-sided backfaces, camera clearance, click boxes and lamp bounds. With `--cuts` it lists what cuts through what |
| `site/main.js` | Starts everything: loading, pointer events, and when to draw |
| `site/lamps.js` | The lights in the room: `DAY` (five) and `NIGHT` (everything that glows) |
| `site/stage.js` | Renderer, the sun's shadow (the moon's too), materials from `materials.js`, the passes that make a frame |
| `site/view.js` | The camera's spring, leaning after the pointer, picking and highlighting stations |
| `site/extras.js` | What isn't in the model: sky, the moon's place at night, the projector's orrery, smoke from the censer and the kettle, and the fireflies in the forest at night |
| `site/walker.js` | The beast that walks past the window now and then: its shapes, coat and gait. One mesh, posed by joints |
| `site/visit.js` | The timetable of the beast's visits (every 2 minutes, from 8 s on): its path, how far along it is at any time, when and where each foot lands. `walker.js` draws from it and `sound.js` plays from it |
| `site/common.js` | URL parameters, `P()`, the reduced-motion query |
| `site/stations.js` | For each section: where the camera stands and looks, and its click box |
| `site/materials.js` | Material name → base colour, pattern number, options (`gleam`, `sheen`, `sway`, `two`, `lw`, `jit`, `out`, `sky`), and the beast's colours (`WALKER`) |
| `site/shaders.js` | `vert`: the cats' pose, wind sway and pinned banner billow. `frag`: patterns, the four flat tones by day and (`nightTone`) by night, hatching, warm flame shimmer. `postFrag`: ink lines, paper grain and the lamps' haze at night. `smokeVert` and `smokeFrag`: smoke, painted over the inked picture. `flyVert` and `flyFrag`: fireflies, painted over it too. `skyFrag`: sky and stars |
| `site/textures.js` | Textiles, banners and script, drawn on canvases |
| `site/script.js` | The script round the window: an alphabet of its own, the words it spells (`TEXT`), and `layScript()`, which lays the ring along the lines of its texture. `SCRIPT.md` shows which sign is which letter and how to change the words |
| `site/screen.js` | The desk terminal's screen: a scrolling contour map under fixed instruments, each painted once; `SCREEN_GLSL` moves the map |
| `site/cats.js` | The cats' breathing, blinks, ears, glances and tail swishes, and how they crane after the beast outside: where each part has got to, frame by frame, for `vert` |
| `site/sound.js` | Optional 3D ambient soundscape: CC0/Public Domain loops in `site/assets/audio/` + Web Audio synthesis (hums, the orrery's chimes, the terminal's ping), and the beast's steps and breath outside, lazy-loaded via `#sound` |
| `site/ui.js` | HUD, panel and label. The address hash is the only navigation state |
| `site/cabin.css`, `site/edges.css` | How the HUD, panel and label look. `edges.css` holds their ink lines, drawn by `tools/edges.mjs`: change them there. The back button's drawing is in `index.html` |
| `content/*.md` | **All the words** (one Markdown file per station, plus posts in `content/writing/*.md`, see below) |
| `site/basic.html` | Compiled from `content/*.md` by `node tools/content.mjs`. The panels fetch their text from its `<section id>`s |
| `tools/` | `content.mjs` compiles Markdown to HTML, `lint.mjs` runs fast static/GLB/asset checks, `compress.mjs` Draco-compresses `cabin.glb`, `shot.mjs` renders previews, `compare.mjs` lays versions of the room over each other on a page, `serve.mjs` serves several at once, `clip.mjs` films what moves, `bench.mjs` times frames, `listen.mjs` renders the sound and says what can be heard in it (with `ear.mjs`, a model of hearing), `script.mjs` writes words out in the window's script, `art.mjs` makes `site/assets/og.jpg`, the loading medallions (`load-window*.webp`, via `ffmpeg`) and the pictures and woven bands on `basic.html`, `edges.mjs` draws the panel's ink lines, `panel.mjs` photographs the HUD and panel without the room, `check.mjs` tests navigation and runtime invariants |
| `PERFORMANCE.md` | Benchmarking workflow, active GPU/CPU/compositor optimizations, critical invariants (`gpuTurn`, `outsideVisible`, CSS layers), and rejected ideas |
| `IDEAS.md` | What was tried for the room's look: what is in, what was turned down, what waits for the owner |
| `.github/workflows/pages.yml` | Compiles `content/*.md`, runs `lint.mjs` and `check.mjs` and, if they pass, deploys `site/` to GitHub Pages on push to `master` |

`site/` is static and has no bundler. Three.js, the Draco WASM decoder and the fonts are vendored in it (local/custom servers must serve `.wasm` as `application/wasm`).

## Commands

Run from the repo root.

```sh
python3 -m http.server -d site 8080 --bind 127.0.0.1     # serve it
node tools/content.mjs                                   # compile content/*.md -> site/basic.html
.venv-blender/bin/python scene/build.py                  # rebuild the room, ~1 min
.venv-blender/bin/python scene/build.py --no-ao          # ~5 s, no baked shadow or lamplight: drafts only
.venv-blender/bin/python scene/check_geo.py              # check winding, backfaces, cameras, click boxes & lamps, ~5 s
.venv-blender/bin/python scene/check_geo.py --cuts cape,scarf  # and list where things of these materials cut through anything else, ~8 s
node tools/compress.mjs                                  # Draco-compress cabin.glb (~23 MB -> ~2.6 MB, ~2 s)
node tools/shot.mjs /tmp/previews home 1600 900 2        # render a preview
node tools/shot.mjs /tmp/previews home 1600 900 2 --fast # a draft of it on a quicker renderer, about 5x faster
node tools/shot.mjs /tmp/previews home 1600 900 2 --gpu  # the same on the graphics card, 4-5x faster (also art.mjs, for drafts)
node tools/compare.mjs /tmp/stone home,night-home master=Today look/stone=Stone --fast  # how far versions differ, and a page to compare them on, ~6 s a picture
node tools/serve.mjs                                     # every branch not merged yet, each on a port of its own from 8081 up
node tools/clip.mjs /tmp/visit.mp4 about 14 34 --fps 15 --fast  # film a moment, here the beast's visit: ~half a second a picture
node tools/bench.mjs home,night-home                     # time a frame (median ms), ~1 min (--gpu: on the graphics card)
node tools/art.mjs                                       # remake og.jpg, load-window*.webp & basic.html art, ~7 min
node tools/art.mjs load                                  # remake only the loading WebPs (needs ffmpeg with libwebp_anim), ~30 s
node tools/edges.mjs                                     # redraw the ink lines of the panel, its boxes and the HUD's buttons (site/edges.css)
node tools/panel.mjs /tmp/panel about,night-about        # the HUD and panel alone, without the room: a second a picture (--browser firefox or webkit)
node tools/lint.mjs                                      # static GLB, material/texture, station & asset checks, <1 s
node tools/script.mjs /tmp/try.svg "words to try"        # the window's script with its letters under it, <1 s (alone: remakes the chart in SCRIPT.md)
node tools/listen.mjs /tmp/audio home,night-home 15      # render offline ambient sound mixes to WAV and print levels
node tools/listen.mjs --matrix all 10 --geom             # print view x source RMS/peak dBFS matrix & spatial geometry (~20 s)
node tools/listen.mjs --heard steps,breath all 24 --from 12  # can these be heard while all the rest plays? In sones (~30 s, two views 9 s)
node tools/check.mjs                                     # browser test (nav, theme, sound, idle fps, mobile, no-JS), ~7 min
node tools/check.mjs --fast                              # the same checks on the quicker renderer, ~2 min
node tools/check.mjs --lofi                              # only the plain pages (basic.html, writing posts): no 3D cabin, ~3 s
```

- `--no-ao` overwrites the same `cabin.glb`. Do a full build and run `node tools/compress.mjs` before committing.
- Compression is a separate Node step because the PyPI `bpy` wheel omits native Draco/Meshopt `.so` bridges. `compress.mjs` uses 12-bit vertex color quantization so `pid` ink seams stay crisp and out-of-`[0,1]` metre UVs survive without `KHR_texture_transform`.
- A full build + compress is repeatable: the same source gives a byte-identical `.glb`.
- The shadow bake's 24 samples are enough. 512 looked nearly identical, because the shading is flattened into four tones, and took only about 20 s longer on a 4-core CPU. There is nothing here for a GPU to speed up. The plaster alone gets 512, because its walls are broad and plain enough to show the noise (`scene/walls.py`).
- Build output is noisy. Pipe it through `grep -E 'OBJS|Error'`; success ends with an `OBJS … TRIS … SEC` line.
- Commit the compressed `cabin.glb` with the source that made it: the deploy doesn't run Blender. `cabin.blend` is ignored output, for looking at; edits made in it are lost at the next build.
- Every committed version of a binary stays in the history for good: about 2.6 MB for `cabin.glb`. Commit it when a change is finished, not at every draft.

Setup on a new machine: a Python 3.13 venv at `.venv-blender` with `bpy==5.2.5`, `ffmpeg` (with `libwebp_anim`, for `tools/art.mjs load`; `clip.mjs` needs it too) and `mesa-vulkan-drivers` (for `--fast`); then `npm install` and `npx playwright-core install chromium-headless-shell` in `tools/`.

### Which tool when

| To … | Use |
| --- | --- |
| look at your own work | `shot.mjs`: `--fast` while drafting, close up and from two sides |
| let the owner choose a look | A branch for each, all of them on one page with `compare.mjs`, and `serve.mjs` to walk through them live. Merge only what they pick |
| be sure that a change left the rest alone | `compare.mjs /tmp/cmp home,night-home,… master .` without `--fast`. It says "the same, pixel for pixel", or how much differs and where. *Only what changed* on its page shows it |
| work on the HUD, the panel or its words | `panel.mjs`: `--clip panel,-30,-14,180,70 --scale 1,1.25,1.6,2 --zoom 4` for the panel's corner. The room doesn't load, so look at the finished thing with `shot.mjs` or live as well |
| judge something that moves | `clip.mjs`. The command that turns a clip into one sheet of pictures, for a look without a player, is at the top of the file, and so is how to add the sound |
| know whether a sound can be heard | `listen.mjs --heard`. For levels and distances `--matrix … --geom` (see [Sound](#sound)) |
| know whether cloth, pipes or props cut through each other | `check_geo.py --cuts` with their materials: a pair that should only touch shouldn't be in the list |
| know what a change costs | `bench.mjs` on both versions with `--root`, in turns ([PERFORMANCE.md](PERFORMANCE.md)) |
| test | `lint.mjs` after every change, `check.mjs --fast` before a commit. The deploy runs `check.mjs` without it |

A **version** (for `compare.mjs`, `serve.mjs`, and `--root` on `shot.mjs`, `panel.mjs`, `clip.mjs`, `bench.mjs` and `listen.mjs`) is a branch, tag or commit, read straight from git: nothing is checked out, and your own files stay as they are. Or it is a folder with a checkout in it, with whatever isn't committed yet; `.` is this one. A new tool gets all this, and the names of the views, from `tools/site.mjs`, and its browser from `tools/browser.mjs`.

## Rendering previews

`node tools/shot.mjs <out-dir> <view,view,…> [width] [height] [supersampling] [--root version] [--fast|--gpu]`. It runs its own server and creates the folder if needed.

| View | Shows |
| --- | --- |
| `home` | The whole room |
| `about` `projects` `writing` `links` `colophon` | A station with its panel open |
| `lit-projects` | The home view with that station highlighted |
| `night-home`, `night-links`, … | Any of these in dark mode, when it is night |
| `foot@2.2_-2.6_1.6@3.5_-1.4_2.2` | A free camera: `name@eye@target`, in Blender coordinates, saved as `foot.png`. URL parameters can follow the target, with `_` for commas: `…@3.5_-1.4_2.2&catpose=60_-10` |

- **Use the free camera to check your work.** Faults that are invisible from `home` are obvious at a metre away, and visitors zoom in. Stand 1 to 2 m off and look from two sides.
- **`--fast`** (on everything that draws, set up in `tools/browser.mjs`) stays headless and on the processor, but draws with Mesa's llvmpipe instead of SwiftShader, about 5 times as fast. It repeats itself byte for byte too, but its pictures aren't SwiftShader's: about a fifth of the pixels differ a little. So compare like with like, and make the pictures you commit without it.
- **`--gpu`** (on the same tools) renders in a visible window of full Chromium, which reaches the graphics card; headless Chromium falls back to SwiftShader even when there is one. Install it once with `npx playwright-core install chromium` in `tools/`. It prints the renderer and stops if it got SwiftShader or llvmpipe. On a ChromeOS Linux container, turn on GPU support for Linux first (`/dev/dri` appears). A 1400×800 home took 4 s instead of 18 s on an Intel UHD laptop. Its pictures differ from SwiftShader's along edges, so compare renders made the same way, and on rare runs a pixel or two differ by 1/255. The deploy stays on SwiftShader. Make the pictures you commit (`art.mjs`) without it: the banner it made on 18 Dec 2026 came out visibly softer than SwiftShader's, its hatching blotchy.
- Without either this is slow: about 10 s for 900×700 at 1.25, about a minute for 1600×900 at 2. Use 1.25 for drafts. Don't run two large `shot.mjs` renders in parallel — CPU contention can trigger the screenshot timeout; if a single large shot times out, lower the supersampling.
- Make close-ups wider than 760 px; at or below that the taller phone HUD hides the top of the picture.
- Put scratch renders outside the repo (e.g. `/tmp/previews`).
- `shot.mjs` is repeatable, byte for byte (on SwiftShader; see `--gpu`). After a refactor, compare renders from before and after with `cmp`, or with `compare.mjs`. `art.mjs` very nearly is: of its 26 `basic.html` pictures made twice in a row, two differed in one spot about 15 px across, by at most 6/255. Don't commit a picture that changed when the room didn't (`git checkout` it), as `trim-*.webp` did at the December 2026 remake: a few levels all over, from unchanged patterns.
- For phones, try `390 800`. `home` uses a wider lens there, so check it when moving things near the edges.
- Frame rate can't be judged in a software renderer. Time it with `bench.mjs --gpu`, or ask for a test on a real graphics card.
- If `check.mjs` stops with `page.click: Timeout 30000ms exceeded`, rerun it with nothing else going on before suspecting your change. In software rendering, the first click while the camera flies can take 4 to 10 s on a 4-core laptop, and a second browser running beside it makes that worse.
- If `--gpu` renders come out black or in scattered triangles, compare with a SwiftShader render of the same view. When only the card's is wrong, the Linux container's graphics are at fault, not the page, and restarting the machine has fixed it. Timings taken in that state mean nothing, even with no GL error.
- To test logic that depends on time (the slow-card check, the 30 fps limit), replace `requestAnimationFrame` with a fake clock through Playwright's `addInitScript`, and count `CABIN.frames` (`handClock` in `check.mjs`). Checks never wait a fixed time: they wait for the page's state (`until`, `expect`), or count frames on that clock.

URL parameters, mostly for tools: `?still` draws one fixed frame and ignores the pointer, `?ss=` sets supersampling, `?fps` shows the live FPS/frame-gap HUD, `?lit=` highlights a station, `?eye=&at=` move the home camera (comma separated), `?lamps` works out the night lamps live instead of using the baked light, `?solo=stove,cat` loads only those sound sources when audio is turned on, `?cats=breath,blink,ears,look,tail` chooses what the cats do (`none`: nothing), `?catpose=yaw,pitch,roll,ear,flick,blink,breath,sway,curl,crane` holds both cats in one pose (degrees; blink, breath and crane 0 to 1), with `?still` too. `window.CABIN` exposes the camera, state and live audio controls (`CABIN.audio`) in the console. In a `?still`, `CABIN.shoot(eye, at)` draws the home view again from another camera (Blender coordinates) at the window's present size, without loading the room again: `art.mjs` takes all of a theme's pictures from one page this way. `CABIN.shoot(eye, at, time)` draws another moment than the usual 3.2 s: the beast outside stands at the window from 22.4 to 28.4 s, and no other still shows it. After resizing the window, wait for the page's `resize` event before shooting, or the resize wipes the picture.

## Performance & Benchmarking

See [PERFORMANCE.md](PERFORMANCE.md) for the full benchmarking workflow (`tools/bench.mjs`, `?fps`, `--gpu`, interleaved AB/BA timing), active render/pacing/compositor optimizations, and the list of tested-and-rejected ideas (to avoid repeating dead ends on integrated GPUs).

Key invariants to preserve when editing `site/`:
- **Anything new that changes the picture must set `awake = true`.**
- **Keep static meshes static:** `main.js` freezes `matrixAutoUpdate = false` on every `cabin.glb` mesh except `o_moon`; if you animate another GLB mesh's transform in JS, exclude it there.
- **Keep `shaders.js` lamp arrays synced with `lamps.js`:** `shaders.js` compiles `LP`/`LC`/`LR2`/`LW`/`NP`/`NC`/`NR2` as GLSL `const` arrays from `lamps.js` (keeping literal `5` for `DAY` so `lint.mjs` passes).
- **Avoid non-composited CSS transitions** (`background`, `color`) on HUD/panel elements toggled during camera flights, and never hide `#panel` with `visibility: hidden` (keep `inert` + `pointer-events: none` + `translate3d`).
- **Keep `gpuTurn` on `queueMicrotask`** in `stage.js` (not `MessageChannel` or `setTimeout`), and keep `check.mjs`'s synchronous `handClock()` passing.
- **Visual parity:** optimisations should change no pixels — verify day and night renders on SwiftShader (`shot.mjs` + `cmp`).

## Coordinates

Blender's, in metres, everywhere you write numbers: **x right, y into the room toward the window, z up**. `P(x,y,z)` in `common.js` converts to Three.js, which is `(x, z, -y)`; the shaders see that version.

Floor z=0. Side walls x=±3.6, window wall y=3.2, eaves z=2.7, ridge z=4.5. The window is centred on (0.35, 3.2, 2.0), radius 1.5. The home camera is at (-0.1, -5, 1.75), so things right beside it are out of frame. The underside of the roof is `z = 4.5 - |x|/2`.

## Modelling notes

- **Ink follows part ids.** Each primitive gets a random `pid`, and a line is drawn where it changes. To make several primitives read as one body (the cats, the driftwood), give them the same `pid` *and* `tint` *and* the same material — `postFrag` checks `id + seed` in the `RGBA8` `oI` buffer (`seed = ++made / 255` in `stage.js`), so different materials always get an ink seam between them. Lines also appear at creases and depth steps.
- **The cats move.** Whatever is built inside `with rig(f)` (`geo.py`) carries `_RIG`: which part of which cat it is, how much the head's turn and the breath carry it, how far along the tail it lies. `build.py` also writes each cat's frame and where its head, ears, eyes and tail joints turn (`RIGS`) into the `.glb`'s scene extras, and `cats.js` reads them. Add anything to a cat inside the right `rig` block, or it stays put while the cat moves. Only the meshes that carry `_RIG` get the pose in their vertex shader (`#define RIG`). The sun's shadow is drawn once, in the pose the cats were modelled in, so keep motions small. Check a pose close up with `?catpose=` and the free camera.
- **The cats crane after the beast** (`beast` in `MOODS`, `cats.js`): the tabby from its shoulders, the calico by lifting her head out of the loaf. How much of that each point of a body takes is worked out in `pose()` (`shaders.js`) from where it lies in the cat's own frame, not kept in `_RIG`, so changing it needs no rebuild. They stop short of looking straight at the beast on purpose: turned all the way, they show the room only the backs of their heads.
- **Light and haze on a thing that moves must belong to it.** The forest's patches of light are placed by world position, and its haze steps by distance; on the beast outside both slid over its side as it walked, and looked wrong at once. Pattern 11 lights it by the way each lock of its coat faces, and hazes all of it the same.
- **Long fur reads through its outline.** `fur()` (in the cat tree section of `build.py`) lays pointed locks on any surface function, flush with it at the root and lifted at the tip, so ink lands only on the tips. Each is painted with the coat beneath it, so stripes run on. Curl and fan them (the ginger cat's bib parts down the middle) or they read as feathers.
- **Winding matters.** Faces are single sided unless the material has `two:1` or pattern `4` (`k === 4` is automatically `DoubleSide` in `stage.js`, which hides inverted normals in `--no-ao` drafts until Cycles AO bakes them dark). `lathe` profiles run bottom to top, `prism` outlines run counter-clockwise. A shape that looks hollow or like a tray is inside out: reverse its points. With rotation `(H90,0,0)` a prism's outline lies in the x–z plane. Run `.venv-blender/bin/python scene/check_geo.py` after any geometry change.
- **Mirroring:** `at((0,0,0),(0,0,0),(-1,1,1))` mirrors whatever is inside and fixes the winding.
- **UVs:** `v=1` is the top of the canvas a texture is drawn on. Patterned cloth needs UVs that follow its length and a canvas with the cloth's proportions, or the pattern stretches. For draped cloth, measure along the path, as `along()` and `thread()` do. `ball()` writes UVs in metres rather than `[0,1]`; for painted pattern-4 organic forms, use `sheet()` with explicit `[0,1]` UVs (and a full periodic `0..1` wrap on closed limbs to avoid seam jumps).
- **Randomness** is one seeded stream, `R`. An extra draw reshuffles everything after it until the next `R.seed(...)`. Sections that should stay put have their own seed; give new ones a seed too. To add detail without moving anything after it, build it inside `with aside():` (`geo.py`), which puts `R` back as it was. Passing `pid=` is not enough: `lathe` draws from `R` anyway. The robot is built that way too, and `build.py` then moves `R` on by the 224 draws an earlier robot made, so the room built after it stayed exactly as it was.
- **Plaster walls are baked fine and drawn thin.** Baked light is kept at a wall's points and runs straight between them, and the four flat tones turn every unevenness into a hard edge. So a wall is one `sheet` or `emit`, flat, with a point about every 10 cm that neighbouring squares share: squares made one by one each get their own shade, and their shadows come out jagged. After the bake `walls.py` averages the light over 8 cm and keeps about a quarter of the triangles. `OFF` there sets how closely the thinned wall must follow the baked one. A `--no-ao` draft keeps them all.
- **New material:** add the name to `materials.js`. Pattern 4 also needs a texture of the same name in `makeTextures()`. A missing name shows as magenta, with a console warning.
- `build.py` is dense and runs top to bottom. Find things by the `# ----` headings.

### Things the owner looks for

Earlier reviews were mostly about physical plausibility and keeping the comic-illustrated look cohesive. Before showing work, check close up that:

- nothing intersects (`check_geo.py --cuts` with the materials of what you made finds what the eye misses): neighbours on a shelf, cushions and table legs, pipes and stonework, vines and rafters/arches, wall wheels/charts and frieze trim, window medallions and stone plinths;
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
- **Moving trees, toadstools or the ground outside:** the beast's `PATH` in `visit.js` runs between them, by hand; its feet find the ground by themselves when the room loads, and its steps are heard as they land. After moving the window or `colophon`'s camera, check `SEEN` in `walker.js`: the seconds of each visit in which that view shows it. After moving the window, the cat tree or the path, check `beast` in `MOODS` (`cats.js`): where the beast is when each cat hears it, looks, and gives it up. The fireflies keep to the path as `outside()` in `props.py` lays it, where the home view or `about` sees them through the window (`flies` in `extras.js`): after moving any of these, look whether they are still well spread.
- **Changing the window's ring** (`'glyph'` in `build.py`): `ROUND` in `script.js` is its length measured in its own width. For its words and letters see `SCRIPT.md`: `lint.mjs` checks that the words fit, and `node tools/script.mjs` remakes the chart of the alphabet after a letter changed.
- **Changing the orrery's ring speeds:** `RINGS` in `extras.js` sets how fast the planets go round, and each planet strikes one chime per orbit: `ORBITS` (and `TURN`, the whole orrery's spin) in `sound.js` must match.
- **Adding or removing an audio file:** list it in `FILES` in `sound.js` (`lint.mjs` checks that the files exist and stay under 2.5 MB in all) and credit it in `site/assets/audio/SOURCES.md`; use only CC0 or Public Domain recordings. List and link it in `content/colophon.md` too (it names each recording, its author and where it plays) and run `node tools/content.mjs`, and change how many audio fetches `check.mjs` expects (`audioHits.length >= 7`).
- **Reshaping a cat:** its pivots are in its own frame, so moving or turning a whole cat needs only a rebuild. After reshaping a head or tail, check `RIGS` in `build.py` (the neck pivot, the breath's centre, where the tail's joints start) with `?catpose=`, craning too (`0,0,0,0,0,0,0,0,0,1`; the heights and distances in `pose()` are the cats' own). `TAIL_JOINTS` in `cats.js` must match the joints `tailrig()` writes (`lint.mjs` checks).
- **Changing the panel's ink lines:** the panel scrolls, so its woven band and its words are cut off dead straight at its border, and that cut has to fall inside the ink (`edges.mjs` says how). Look at the corner at several screen scales, by day and night, and in Firefox and WebKit too (`panel.mjs --browser`): browsers round neighbouring pieces to different pixels, and a gap of one shows as a light line.
- **Moving an arch:** the front truss is at `FY`, in line with the bed's corner post. The back one is at y=1.6, and `rail()` gives its height for things roped to it.
- **Adding a section:** (its picture and band are optional: `PICTURES` in `art.mjs` and `content.mjs`, `--trim` in `basic.css` and `#panel[data-station]` in `cabin.css`, where `--cloth` and `--thread` colour the back button to match) add `content/<id>.md`, a nav link in `index.html`, and an entry in `stations.js`, all with the same id, then run `node tools/content.mjs` (which updates `basic.html` and its nav automatically) and `node tools/lint.mjs`.
- **Changing the home look or `.glb` size:** run `node tools/art.mjs` to regenerate all committed images in one go (`site/assets/og.jpg`, `load-window*.webp` for the loading screen, and `basic.html`'s `cabin-*`, `pic-*`, their `-night` versions and `trim-*.webp` in `site/assets/`, none of which are remade by the deploy). The banner and section pictures come in several widths for the browser to choose from: `CABIN.widths` and `WIDTHS` in `art.mjs` must match `BANNER_WIDTHS` and `PIC_WIDTHS` in `content.mjs`. Pass targets to rebuild a subset, e.g. `node tools/art.mjs og`, `node tools/art.mjs load`, or `node tools/art.mjs about,trim`. Moved furniture or window geometry may need a new camera or crop in `PICTURES` or `LOAD` there; look at the results. If compressed `cabin.glb` changes size significantly, update the fallback byte count (`2.9e6`) in `site/main.js`.

## Writing a post

Add `content/writing/<slug>.md` and run `node tools/content.mjs`, then `node tools/check.mjs --lofi`. It makes `site/writing/<slug>.html` and lists the post under Writing, newest first, after whatever `content/writing.md` says. Optional front matter: `title`, `date` (write `2026-12-13`, so posts sort), `description`. Deleting the Markdown removes the page at the next run.

## Day and night

Dark mode (`prefers-color-scheme`) is night by default, and visitors can also toggle manually via the HUD `#theme` button (`data-theme="day"|"night"` on `<html>`; OS scheme changes clear the manual override). `shared.night` eases from 0 (day) to 1 (night) over `DUSK` seconds, or snaps at once under `prefers-reduced-motion`. `main.js` sets it and the shaders blend by it. `basic.html` shows the `-night` pictures through `<picture>`, and the panel has dark colours in `cabin.css` (driven by both `prefers-color-scheme:dark` and `[data-theme="night"]`).

- Keep the two apart: anything for night sits behind `if(night>0.)` or a blend by `night`, so day renders stay byte-identical. Check with `cmp`.
- At night each lamp lights a pool of its own (the falloff is squared). If the lamps reach too far the room turns evenly orange and stops looking like night.
- The lamps' light is baked by `scene/lamplight.py`, which reads `lamps.js` (so it needs `node`) and adds the lamps up as `nightTone` does: **keep the two formulas the same**. It splits big flat faces so there are enough vertices to hold a shadow, and stores the light as `_LAMP`. The halos and reflections are still worked out live, because they depend on the camera.
- To tune lamps without rebuilding, edit `NIGHT` and open the page with `?lamps` in dark mode. It has no lamp shadows, so it looks a little brighter. A `--no-ao` draft always works this way.
- `gleam` in `materials.js` makes a material glow at night: the window's script, crystals, the forest's mushrooms.
- The moon moves to a gap in the trees that shows from `home` and `about` (`MOON` in `extras.js`). Its light on the floor is the sun's shadow map in another colour.
- The fireflies (`flies` in `extras.js`, `flyVert` and `flyFrag` in `shaders.js`) come out one by one as it gets dark. Where each one is, and how bright, follows from the time alone, so stills and clips repeat. The light they throw on the ground is worked out from the pictures that the ink pass reads (colour, normals and distance), so the forest's own shader knows nothing of them. From far off they are drawn larger than life, or they would be lost from `home`. A still shows one moment only: judge a change with `clip.mjs`.

## Loading

`#load` shows a prerendered circular medallion of the round runic window (`site/assets/load-window*.webp`, 320×320, 8 frames at 3 fps) selected declaratively via `<picture>` for day/night (`prefers-color-scheme`) and static single-frame fallbacks (`prefers-reduced-motion`), paired with a compositor-only breathing aura and a thin `--p` hairline progress bar. Because WebP animation advances off the main thread in Chromium and uses a calm 3 fps cadence, any brief driver stall during shader compilation stays unobtrusive.

- **HUD & deep links:** `index.html` starts with `class="loading"` on `<html>`, hiding `#hud nav`, `#theme` and `#sound` until reveal. `ui.js` holds off acting on the address hash until `ui.start()` runs at reveal (or immediately in `?still`), so deep links open and fly in from home rather than over the loading screen.
- **Warmup & reveal:** `stage.js` (`warmup()`, `bakeCracks()`, `measureFrame()`), `main.js`, and `ui.js` (`ui.warm()`) precompile shaders, bake cracks + plaster `fbm`, upload textures in small slices, prime VAOs, warm `#panel` fonts/trims/layout, and probe 2 hot frames behind `#load` before reveal. `CABIN.frames` excludes startup bake passes so `check.mjs` waits for real frames. See [PERFORMANCE.md](PERFORMANCE.md) for details.
- **Regenerating the medallion:** run `node tools/art.mjs load` (supports `--gpu`; requires `ffmpeg` with `libwebp_anim`).

## Sound

`site/sound.js` places nine sources (`room`, `window`, `stove`, `orrery`, `terminal`, `robot`, `cat`, and outside it the beast's `steps` and `breath`) in and around the room using Web Audio HRTF panners, gaze-alignment focus (`addFocus`), and a `-10 dBFS` master compressor. Nothing is fetched until the visitor clicks `#sound`.

- **Check every station, not just `home` and the source's own view.** Run `node tools/listen.mjs --matrix all 10 --geom` to see per-source RMS/peak dBFS and camera-to-source distance/gaze alignment across all views. Camera sightlines create non-obvious proximity (`colophon` sits 1.7 m off-axis from the stove; `about` stands 1.0 m from the orrery, side-on), so a wide `refDistance`, low `rolloffFactor`, or high `addFocus` `floor` easily makes an off-axis source drown out a neighbour. A station's camera can also be farther from its own source than a neighbour's is (`projects` stands 2.1 m from the orrery): rather than raising the gain, set `refDistance` to reach the station's camera and pass `sharp` to `addFocus` (3 for the orrery) so the source comes forward only when faced head-on.
- **Watch peaks and frequency bands, not just RMS.** Transient-heavy samples (like `fire.mp3`, ~22 dB crest factor) sound louder than their RMS and can cross the `-10 dBFS` master compressor threshold (marked `*` in `--matrix`), ducking quieter sources. Raw field recordings can also carry sub-150 Hz rumble that masks `purr`, `robot` and `terminal`; inspect bands with `ffmpeg -i <file> -af "highpass=…,volumedetect" -f null -` and shape them with `BiquadFilterNode`s in `sound.js`. To compare alternatives fairly, match loudness in LUFS (`ffmpeg -i <wav> -af ebur128 -f null -`), not RMS: a sparse chime or tick and a steady drone at the same RMS sound nothing alike.
- **To know whether a sound can be heard, ask `--heard`, not a level meter.** `node tools/listen.mjs --heard steps,breath all 24 --from 12` works out how loud a sound seems to someone who hears everything else too, on a laptop's speakers and on headphones (`tools/ear.mjs`; `--root` takes another version). RMS and LUFS measure a sound by itself. When the beast was put behind glass its LUFS were kept the same, but what was left of it lay in the lows, under the stove's hum and below what a laptop plays, and the owner could no longer make it out: from `home` at night its steps were 6% as loud as the rest and its breath 1%. They are 41% and 21% now. For comparison, there the stove is 51%, the cats 36% and the orrery 30%.
- **Scale paired layers together.** Multi-layer sources (`orrery` glass strikes + sun glow, `terminal` CRT hum + telemetry + ping) lose their balance if you adjust only the sample gain without scaling the companion synth bus.
- **Build repeating synthesised sounds as loop buffers.** The orrery's chimes are drawn into buffers one orbit long (`glassLoop`, using damped phasor recurrences so audio startup stays fast), so they play the same live and in `listen.mjs`'s `OfflineAudioContext`. Anything on `setInterval` (the terminal's ping) needs its own offline schedule as well.
- **The beast is heard when it is seen.** Every half second `sound.js` books the next second or so of footfalls and breaths (`book`) from `visit.js`, on the page's clock, so they keep time with the picture at any frame rate, and when no frames are drawn. `steps.mp3` and `breath.mp3` aren't loops but sets of eight short sounds, one every 1 s and 2 s (`SETS`). How loud they are follows from how near the beast is to the window, and whether the camera faces it. It comes every 2 minutes, so keep it modest: from `home` its steps are about as loud as the fire, and at the stations that face away from the window softer. Check both with `--heard` after any change. `listen.mjs` starts recording 18 s into the page's clock, as it walks up; `node tools/listen.mjs /tmp/audio about 36 --from 8` records a whole visit, and `?solo=steps,breath` plays it by itself.
- **The beast is heard through a window.** Its sounds come from the spot on the window it is behind (`entry`), not from where it stands, which is mostly behind the wall. They are dulled as thin old glass dulls, 2 mm (`GLASS`: one fixed shelf that takes the highs down 16 dB and leaves the thud; a 4 mm pane starts an octave lower, and took the middle, where it is heard, as well) and carry a little of the room's echo (`makeEcho`). The first version had a low-pass that opened as the camera came near, as the forest's own still does, and at `about` the beast sounded as if the window were open. The forest's opening is older and deliberate.
- **The crickets hush for the beast** (`hush()`), as real ones do for anything heavy: they sink by 9 dB as it comes and take their time to start again. It doesn't make the beast louder, but it leaves less for it to stand out from, and tells you it is there. Only by night.
- **Check both day and night mixes.** `orrery` and `robot` get a `nightBoost`, and `window` crossfades to `forest-night.mp3`. Render offline WAVs to a scratch folder outside the repo with `node tools/listen.mjs /tmp/audio all 15` (add `--only stove,cat` to isolate sources).
- **Tune live in the browser:** open the cabin with `?solo=stove,cat` to load only those sources, or turn sound on and use `CABIN.audio` in DevTools (`CABIN.audio.solo("stove")`, `CABIN.audio.mute("orrery")`, `CABIN.audio.unmute()`, `CABIN.audio.mix.stove.gain.value = 0.5`, `CABIN.audio.levels()`, `CABIN.audio.reduction`).

## When frames are drawn

Drawing is costly, so `main.js` does it only as needed:
- At full speed while `awake` (paced to at most 2 in-flight GPU frames via `gpuBusy()`/`paintTracked()`): the camera, the pointer's lean, a highlight or day/night dusk is moving.
- At 30 fps (`IDLE`) on animated stations: `LIVE_DAY` (`home`, `about`, `projects`, `links` — smoke, fire, orrery, forest sway, banner billow, warm flame shimmer, the cats) and `LIVE_NIGHT` (adds `colophon`).
- At ~8 fps (`SCREEN_MS`, 120 ms) on `writing`, where only the desk terminal's screen moves. Its map slides by the time alone, in the shader, so it keeps up with every frame that is drawn, whatever the rate.
- At 0 fps (stopped) once settled on daytime `colophon`, except for the 22 s in every 120 in which the beast outside goes by its corner of the window (`passing()` in `walker.js`, at 30 fps), or anywhere under `prefers-reduced-motion` (where time is frozen too).

See [PERFORMANCE.md](PERFORMANCE.md) for render-target sizing, culling, and frame-pacing details. **Anything new that changes the picture must set `awake = true`.**

## Rules

- Never commit `refs/copyrighted/` (other people's art) or `node_modules/`. Both are gitignored.
- Text in `[square brackets]` in `content/*.md` is a placeholder for the owner to fill in. Don't invent biography, projects or posts.
- Keep `basic.html` working without JavaScript, and keep all asset/link paths inside `site/` relative (no leading `/`) so the site works on both a custom domain and a GitHub Pages project subpath. In the cabin, keep keyboard navigation, focus handling and `prefers-reduced-motion` support.
- `master` is the live direction. The `organic` branch is an archived alternative room and isn't kept up to date.

## Not done yet

- Looks that wait for the owner's choice: see [IDEAS.md](IDEAS.md).
- iOS Safari WebGL2/MRT and discrete/mobile GPU performance are untested (Intel UHD integrated graphics on ChromeOS has been profiled and tuned; see [PERFORMANCE.md](PERFORMANCE.md)).
- Most of the text in `content/*.md`.
- Update `og:image` / `twitter:image` in `site/index.html` to absolute URLs once deployed on a domain.
