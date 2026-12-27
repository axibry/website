# Performance & Benchmarking

Reference for how the 3D cabin stays smooth on weak integrated GPUs (profiled and tuned on Intel UHD CML GT2 at `1616×822` night mode, `ss=1`), how to measure changes accurately, and which optimizations were tested and rejected.

## Live & Offline Measurement

- **Live HUD (`?fps`):** Append `?fps` (optionally with `&ss=1` or `&ss=0.5`) to inspect real-time painted WebGL FPS, worst active frame gap (ignoring idle waits), supersampling scale, canvas dimensions, and `active`/`idle` state.
- **Offline benchmark (`tools/bench.mjs`):**
  ```sh
  node tools/bench.mjs [view,view,…] [width] [height] [supersampling] [frames] [--root version] [--gpu]
  ```
  Defaults to `home,night-home 1280 720 2 15`. Loads `?still`, times `frames` calls of `paint()` (waited for via a 1-pixel `readPixels`), and reports median/fastest ms and ready time. To compare against another branch, pass `--root look/stone`: it is read from git, with nothing to check out (a folder works too). Leave out `--fast`: llvmpipe's timings say nothing about either of the renderers below.
- **SwiftShader vs `--gpu`:**
  - Headless Chromium uses SwiftShader (CPU). Fragment shading dominates there, so it ranks fragment-ALU changes and checks byte-exact pixel parity (`shot.mjs` + `cmp`), but says nothing about draw-call overhead, GPU bandwidth, or Early-Z (SwiftShader runs fragment shaders even for occluded fragments; count shaded fragments with an additive render target instead). In SwiftShader, vertex shader code also costs even behind a never-taken runtime `if` — guard mesh-specific vertex paths behind a `#define` (`RIG` for the cats).
  - `--gpu` launches a visible Chromium window reaching the real graphics card (`tools/browser.mjs`). In a ChromeOS Linux container it runs through `virgl`, which adds IPC/driver overhead: compare branches rather than treating `bench.mjs --gpu` numbers as native visitor frame rates.
- **Avoiding measurement traps:**
  - **Interleave AB/BA in the same GL context** for shader or pipeline micro-benchmarks; sequential runs drift by 5–15% as laptop GPU clocks ramp or thermally throttle.
  - **To time a geometry change, swap only that mesh's `geometry`** between frames of one page. Shuffle the order each round, draw one uncounted frame after every swap, and load today's geometry a second time as a control: its distance from zero is the noise. Without the shuffle and the uncounted frame, that control came out 4–12% "faster" than itself.
  - **Look at a frame from the card before trusting its timings.** A glitching driver can drop most triangles with no GL error (see [When a tool fails](TOOLS.md#when-a-tool-fails)).
  - **Use `EXT_disjoint_timer_query_webgl2` (`TIME_ELAPSED_EXT`)** for per-pass GPU timing, and assert `gl.getError() === 0` plus zero console errors/warnings (a silently broken shader compiles to a fast black frame).
  - **Do not use a `1×1` viewport** to isolate vertex cost (all triangles pile onto one pixel and serialize depth/fragment stages); use `gl.enable(gl.RASTERIZER_DISCARD)` instead.
  - **Verify visual parity** on SwiftShader (`0/255` diff on day + night views, plus `?lamps`) unless a tiny sub-texel trade-off is explicitly accepted (as with the baked `plasterFbm` LUT).

## Active Optimizations & Invariants

### Startup & Warmup (`#load`)

Everything expensive runs behind the opaque `#load` medallion so the first revealed frame and first station click never hitch:

- **Shader compilation (`warmup()` in `site/stage.js`):** Precompiles every unique `MATS` variant, `#define RIG` cat variants, depth-prepass twins, `sky`, `inkPass` (with the smoke and the fireflies in it), and `copyPass` while `cabin.glb` downloads — concurrently when `KHR_parallel_shader_compile` is present, or finalizing one program per frame via `getUniforms()` when absent.
- **Procedural bakes & texture uploads:** `bakeCracks()` slices the 2048×2048 Voronoi crack bake into 8 scissor strips and bakes the plaster's four low-frequency `fbm` fields into a 512×512 `RGBA16F` LUT (`plasterFbmFrag`). Procedural canvas textures upload in slices of 4 (`renderer.initTexture`).
- **VAO & pipeline priming:** Behind `#load`, one full frame draws with `frustumCulled = false` on every mesh followed by `syncGpu()` (`gl.finish()`), so off-screen meshes never trigger first-use VAO/buffer/PSO stalls during the first camera pan. The fireflies, which only show at night, are in that frame by day too (`met` in `extras.js`), so nothing is left to set up at dusk.
- **Startup GPU probe (`PROBE_SLOW = 18 ms`):** Unless `?ss=` is set, `main.js` times 2 hot frames via `measureFrame()` (`TIME_ELAPSED_EXT` with `gl.finish()` fallback) behind `#load` and steps `supersample` down (`2 → 1.5 → 1`) before reveal instead of waiting for 34 slow live frames.
- **Panel & font warmup (`ui.warm()` in `site/ui.js`):** Preloads all 3 `Alegreya Sans` faces (`400`, `700`, `italic`), decodes all `trim-*.webp` headers, pre-clones all 5 station DOM subtrees (`nodesFor`), and runs off-screen layout passes inside `#panel` behind `#load` (eliminating a ~62 ms HarfBuzz shaping stall on the first click). `#load` is removed on `opacity` `transitionend`.

### Rendering Pipeline & Culling

- **Occluder-only depth prepass (`OCCLUDERS` in `site/stage.js`):** Only the 18 large opaque room-shell and furniture meshes run in `prepass()` (using pooled `twinPool` depth materials, ~88% less prepass geometry). Non-occluders write depth once in the main pass.
- **Thinned plaster walls (`scene/walls.py`):** Smooth shadow edges on the plaster need its light baked on a fine grid (26K triangles), and plaster is an occluder, so every triangle of it is drawn twice. `walls.tidy()` keeps only the points the light needs: 7.0K triangles and 3.8K vertices, against 5.8K and 6.2K for the coarse, jagged walls before it. On SwiftShader a `home` frame costs the same as with those (`+0.1%`, within noise, day and night); the whole grid cost `+4%` to `+9%`. On Intel UHD the difference is within noise too (`±0.6%` at night, `±1.2%` by day).
- **Clip-space outside culling (`outsideVisible()` in `site/stage.js`):** When the camera is inside the cabin, `rectInView()` runs a zero-allocation Sutherland-Hodgman clip of `WINDOW_PTS` and `BACK_PTS` against the 6 clip-space frustum planes. Whenever neither opening intersects the viewport (e.g., `#links` and the second half of `home → #links`), all ~167K `o_*` + `sky` triangles are skipped (`-30.6%` GPU time at `#links`). Do not replace this with a naive `z < 0` check — side-straddling openings will fail to cull.
- **One mesh for the beast outside (`site/walker.js`):** Its 13 moving parts are one draw call, posed in `vert` by an array of joint matrices, with its 13 colours in the vertices. As 30 meshes it cost about 1.4 ms of main-thread JS a frame; as one, none that can be measured. It is in the first frame behind the loading cover whatever the time, or the page stalls for 50 ms as it first walks on. Its GPU time measured about 0.6 ms at 1616×822, but in a container whose graphics had begun to fail: measure again. `bench.mjs` times second 3.2 and never has it in the picture: open `?still&creature` and call `CABIN.shoot(null, null, 25)` before timing `paint()`. On SwiftShader it adds about 1% to a `home` frame.
- **The fireflies outside (`flies` in `site/extras.js`):** All 72 are one draw call, painted over the inked picture, and by day they aren't drawn at all. The light each one throws is worked out there too, from the pictures the ink pass reads, so the forest's own shader is no slower for it. On SwiftShader a `night-home` frame costs the same with them, within noise (406 and 425 ms against 404 and 420, in turns). There is no timing from a graphics card, because the container's drew broken frames, but the owner watched the live page and saw no slowdown (25 December 2026).
- **Minimal per-draw JS & command-buffer overhead:**
  - Static lamp arrays (`LP`, `LC`, `LR2`, `LW`, `NP`, `NC`, `NR2`) are compiled as GLSL `const` arrays in `site/shaders.js` (generated directly from `site/lamps.js`), and `kind`/`outside` are compile-time `#define`s rather than uniforms. This avoids flattening/comparing 138 floats across ~123 `ShaderMaterial`s every frame (`-37%` to `-65%` main-thread `paint()` JS CPU time).
  - `room` and every static `cabin.glb` mesh (everything except `o_moon`) set `matrixAutoUpdate = false` after initial world-matrix update.
  - `prepass()` and `paint()` reuse module-level scratch arrays (`_hidPre`, `_hidOut`, `_polyA`, `_polyB`) to avoid per-frame GC.
- **Render targets & swapchain:**
  - `WebGLRenderer` uses `{ antialias: false, alpha: false, depth: false, stencil: false, powerPreference: "high-performance" }`. The default backbuffer only receives fullscreen opaque `inkPass`/`copyPass` (`depthTest: false`), saving ~5.3 MB of swapchain depth memory and letting the compositor treat the canvas as an opaque surface without full-screen alpha blending.
  - `targets` caps at `MAX_PIXELS = 3840 * 2160` (unless `?ss=` is set), packs `oI` into `RGBA8`, uses an `R8` shadow target (`shadowRT`), and skips the intermediate `inked` target + `copyPass` whenever `k <= dpr + 0.01` (matching native physical pixels, including fractional ChromeOS `dpr` values like `0.999999999993`).

### Frame Scheduling & GPU Pacing

- **The terminal's pings are drawn in the shader (`SCREEN_GLSL` in `site/screen.js`, pattern 12):** Its map is one texture, uploaded once behind `#load`. When the map still scrolled, it was at first redrawn on a canvas and uploaded again (512×512 with mipmaps) 8 times a second. To spare camera flights that was skipped while `view.travelling`, so the screen froze for 1.8 s on the way to `writing` and then jumped.
- **Idle throttling (`site/main.js`):** Full rate while `awake`; 30 fps (`IDLE`) on animated stations (`LIVE_DAY`, `LIVE_NIGHT`, including `writing`); 0 fps once settled on daytime `colophon` (but 30 fps while the beast outside passes the corner of the window that view shows, or the robot stirs) or under `prefers-reduced-motion`. **Anything new that changes the picture must set `awake = true`.**
- **Non-blocking GPU frame pacing (`MAX_IN_FLIGHT = 2` in `site/stage.js`):** On integrated GPUs where `1616×822` night frames run ~20–28 ms, unpaced 60 Hz submission overflows Chromium's WebGL swapchain queue into 100–150 ms drain stalls. `paintTracked()` wraps each frame in a pooled `EXT_disjoint_timer_query_webgl2` query (falling back to WebGL2 `fenceSync`), and `gpuBusy()` skips active `rAF`s whenever 2 frames are still in flight (with a 500 ms stale-query guard and context-loss reset).
  - **Critical invariant — `gpuTurn` must use `queueMicrotask`:** WebGL forbids query/sync readiness in the same JS turn, and `tools/check.mjs`'s `handClock()` invokes `rAF` callbacks synchronously in a single call stack. Using `MessageChannel` or `setTimeout` fails under load because Blink prioritizes overdue `BeginMainFrame` tasks ahead of macrotasks, freezing `gpuTurn` and silently disabling pacing mid-transition. `queueMicrotask` always drains at the end of every real `rAF` while staying constant inside synchronous `handClock()` loops.
  - Keep true elapsed `dt` across GPU-paced skips (only cap `wakeCap` when waking from idle) so camera spring velocity stays uniform, and count GPU-paced skips as slow frames for `coarser()`.

### Lossless Shader Optimizations (`site/shaders.js`)

Verified individually via interleaved AB/BA on Intel UHD and SwiftShader:
- Shared-corner `vn()` (`h2f`, 8→4 `fract` per call) — `0/255` diff.
- Baked `512×512` `RGBA16F` `plasterFbm` LUT (replaces 4 per-pixel plaster `fbm()` calls; ~0.25% sub-texel blotch-edge shift, `-4%` to `-10.6%` on Intel UHD).
- Back-face `shadow()` skip (`dot(N, sunDir) > .05 ? step(.5, shadow()) : 0.`) — `0/255` diff.
- `haze()` early-out (`if (l < 3.44) return vec3(0.);`) skipping `fbm(q/7.)` + `log2()` on ~80% of night pixels — `0/255` diff.
- `edge()` outer-tap skip (`if (e < 1.)`) and 6→4 division reduction — `0/255` diff.
- `#if KIND!=4 && KIND!=10` guard skipping `hue()` on textured/fire materials — `0/255` diff.

### DOM, CSS & Audio Transition Hygiene

- Keep `#panel`, `#hud`, `#label` (`translate3d`), and the `?fps` overlay on permanent GPU compositor layers (`will-change: transform`, `contain: layout style`). Do **not** add `contain: paint` to `#panel` or `#label` (it clips their outer `box-shadow`s).
- Never hide `#panel` with `visibility: hidden` (which tears down its compositor layer); use `inert` + `pointer-events: none` off-screen via `translate3d`.
- Avoid non-composited CSS transitions (`background`, `color`, `border-color`) on HUD/panel elements toggled during camera flights or theme switches (e.g., `#hud nav a` `[aria-current]` and `#panel`): they trigger `RendererRasterWorker` work on `CrGpuMain` across multiple frames (stalling WebGL) and, on `#panel`, cause a brief 5 px fill/border-image mismatch seam during dusk.
- Route `#hud nav a` clicks via `history.pushState` (avoiding synchronous fragment-scroll layout), defer `scrollTop = 0` / `focus()` to `rAF`, and skip `words.replaceChildren()` when reopening the station already in `#words` (`shown === at`).
- Synthesize repeating audio buffers via damped phasor recurrences (`glassLoop` in `site/sound.js`) instead of per-sample `sin`/`exp` to avoid main-thread stalls when turning sound on.

## Tested & Rejected Ideas

Benchmarked on Intel UHD (CML GT2) and/or SwiftShader and dropped — avoid re-trying without new profiling data:

- **Warp-divergent fragment branches:** Zero-`inversesqrt` night specular loop (`+3.1%` SwiftShader), threshold-gated `fbm(p*5.)` wobble (`+8.6%` GPU), tighter hatching gate + `sqrt`-free `fine1` (`+4%` to `+6.2%` GPU), and wood `fine > 0.` gate (`+12.6%` GPU). On Intel UHD's SIMD warps, extra branch divergence costs more than the skipped ALU.
- **`postFrag` `haze()` approximations & half-res pass:** Half-res `haze()` RT (`+42%` to `+50%` slower on `postPass` — render-target switch outweighs `haze()`), rational `atan` (`+3.8%` to `+7.0%` SwiftShader + banding), CPU lamp culling (13–14/14 lamps stay active inside the cabin; dynamic loop bound breaks unrolling).
- **Packing `tN` `RGBA16F` → `RGBA8` (octahedral normal + 16-bit depth):** `+1.9%` to `+4.3%` slower on Intel UHD (unpack ALU outweighed bandwidth savings) and shifted `2.72%` of outline pixels.
- **Expanding `OCCLUDERS` or window-scissoring `o_*`:** Adding bed `curtain` (`+4.4%` GPU) or big `o_*` meshes (`+18.2%` GPU) to `prepass()`, or scissoring `o_*` to the round window (`-0.2%`, noise). The outside forest's ~7 ms cost at `home` is fixed-function triangle/setup throughput across 167K tris, not fragment overdraw.
- **Runtime spatial mesh chunking (`2×1×2`) & `#ifdef SWAY`/`STATIC_M` vertex specialization:** Spatial chunking added ~50 draw calls without culling enough triangles at `home`/`projects` (`+6%` to `+24%` slower); splitting vertex defines added extra programs/switches (`+14%` to `+24%` slower).
- **Compile-time `BAKED` / Day-vs-Night shader splits:** No Mesa/Intel UHD register-spill cliff (`+5.5%` to `+10.6%` slower).
- **Dynamic `0.7×` resolution during camera travel (Option A):** With `MAX_IN_FLIGHT = 2` pacing active, cutting pixel count in half during motion showed no real-browser smoothness advantage on Intel UHD (at `ss=1` the scene is largely geometry/compositor limited) while the sharpness snap-back at landing felt jarring.
- **Drawing at a phone's full density (`dpr` 2.6 instead of the cap at 2):** 1.7 times the pixels, for edges that are a little sharper only under a magnifying glass. What was hard to make out on a phone was so because of the pen's thickness (see "The pen follows the lens" in `AGENTS.md`).
- **Aggressive pacing caps (`MAX_IN_FLIGHT = 1` or hard 30 fps travel cap):** Starved the GPU pipeline and produced worse worst-case gaps than `MAX_IN_FLIGHT = 2`.
- **Geometry simplification (472K → 305K tris):** Kept original geometry; frame pacing + the lossless fixes above eliminated stalls above 67 ms without sacrificing detail.
- **Thinning the plaster further:** A looser `OFF` in `scene/walls.py` (5.6K triangles) leaves a visible notch in the shadow under the mask at night. Being strict only where the light crosses from one flat tone to the next saves another 15–20% of the plaster, but copies the shader's daylight formula into the bake. Dropping detail behind the cameras saves 10%, but ultrawide windows see that far back.
