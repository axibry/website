# Tools

Everything in `tools/`, and the Blender scripts that are run by hand. Run them from the repo root. This page says which one to use when, and what to watch for. The comment at the top of each file lists all its switches.

## Which tool when

| To … | Use |
| --- | --- |
| look at your own work | `shot.mjs`: `--fast` while drafting, close up and from two sides, all the cameras in one go |
| let the owner choose a look | A branch for each, all of them on one page with `compare.mjs`, and `serve.mjs` to walk through them live. Merge only what they pick, and note in [IDEAS.md](IDEAS.md) what they turned down |
| be sure that a change left the rest alone | `compare.mjs /tmp/cmp home,night-home,… master .` without `--fast`. It says "the same, pixel for pixel", or how much differs and where. *Only what changed* on its page shows it |
| work on the HUD, the panel or its words | `panel.mjs`: `--clip panel,-30,-14,180,70 --scale 1,1.25,1.6,2 --zoom 4` for the panel's corner. The room doesn't load, so look at the finished thing with `shot.mjs` or live as well |
| look at the loading screen | `serve.mjs <branch or .> --slow 10`: the room takes 10 s to come in, as on a slow line. Without it the screen is gone in a second or two, too soon to judge it. Its loop has to look right through the stalls at the end, so watch it in a real browser on a real graphics card |
| judge something that moves | `clip.mjs`. The command that turns a clip into one sheet of pictures, for a look without a player, is at the top of the file, and so is how to add the sound, and to have it click on something (`--click tabby@1`) |
| know whether a sound can be heard | `listen.mjs --heard`. For levels and distances `--matrix … --geom` (see [Listening](#listening)) |
| know whether cloth, pipes or props cut through each other | `check_geo.py --cuts` with their materials: a pair that should only touch shouldn't be in the list |
| know whether a firefly goes through the beast outside | `flies.mjs`, after a change to its shape, its path or its times, or to where they live. Where each one is depends on the second, so it goes through eight visits. All should be none |
| know what a change costs | `bench.mjs` on both versions with `--root`, in turns ([PERFORMANCE.md](PERFORMANCE.md)) |
| change the words round the window | `script.mjs`, to see them written out first ([SCRIPT.md](SCRIPT.md)) |
| bring the committed pictures up to date | `art.mjs`, once a new look is settled |
| test | `lint.mjs` after every change, `check.mjs --fast` before a commit, `check.mjs` before a push, which is how the deploy runs it. While you work on one thing, only its part, in seconds: `check.mjs phone --fast` |

## Commands

```sh
# the site
python3 -m http.server -d site 8080 --bind 127.0.0.1     # serve it
node tools/serve.mjs                                     # every branch not merged yet, each on a port of its own from 8081 up
node tools/serve.mjs . --slow 10                         # this folder, with a loading screen that stays for 10 s
node tools/content.mjs                                   # compile content/*.md -> site/basic.html, and the cabin's menu
SITE_URL=https://example.com node tools/content.mjs      # the same, with sitemap.xml, robots.txt and full addresses in the pages (the deploy does this; run it without SITE_URL before a commit)

# the room
.venv-blender/bin/python scene/build.py                  # rebuild it, ~1 min
.venv-blender/bin/python scene/build.py --no-ao          # ~5 s, no baked shadow or lamplight: drafts only
.venv-blender/bin/python scene/check_geo.py              # check winding, backfaces, cameras, click boxes & lamps, ~5 s
.venv-blender/bin/python scene/check_geo.py --cuts cape,scarf  # and list where things of these materials cut through anything else, ~8 s
node tools/compress.mjs                                  # Draco-compress cabin.glb (~27 MB -> ~2.9 MB, ~2 s)

# pictures and films
node tools/shot.mjs /tmp/previews home 1600 900 2        # a picture of a view
node tools/shot.mjs /tmp/previews home,foot@2.2_-2.6_1.6@3.5_-1.4_2.2 1600 900 1.25 --fast  # drafts of two, on a quicker renderer
node tools/compare.mjs /tmp/idea home,night-home master=Today look/idea=Idea --fast  # how far versions differ, and a page to compare them on
node tools/clip.mjs /tmp/visit.mp4 'about&creature' 14 34 --fps 15 --fast  # film a moment, here the beast's visit: ~half a second a picture
node tools/panel.mjs /tmp/panel about,night-about        # the HUD and panel alone, without the room: a second a picture (--browser firefox or webkit)
node tools/flies.mjs --fast                              # do the fireflies keep clear of the beast? ~45 s

# drawings that are committed
node tools/art.mjs                                       # og.jpg, load-window*.webp & basic.html art, ~7 min
node tools/art.mjs load                                  # only the loading WebPs (needs ffmpeg with libwebp_anim), ~30 s
node tools/edges.mjs                                     # the ink lines of the panel, its boxes and the HUD's buttons (site/edges.css)
node tools/script.mjs                                    # the chart of the window's alphabet in SCRIPT.md, <1 s
node tools/script.mjs /tmp/try.svg "words to try"        # not committed: words in the window's script, with their letters under them

# sound
node tools/listen.mjs /tmp/audio home,night-home 15      # mixes to WAV, with their levels
node tools/listen.mjs --matrix all 10 --geom             # each source's level at each view, distances and angles (~20 s)
node tools/listen.mjs --heard steps,breath all 24 --from 12  # can these be heard while all the rest plays? (~30 s, two views 9 s)

# timing and testing
node tools/bench.mjs home,night-home                     # time a frame (median ms), ~1 min (--gpu: on the graphics card)
node tools/lint.mjs                                      # static GLB, material/texture, station & asset checks, <1 s
node tools/check.mjs                                     # browser test (nav, theme, sound, idle fps, phone and swipes, no-JS), ~1.5 min
node tools/check.mjs --fast                              # the same checks on the quicker renderer, ~40 s
node tools/check.mjs phone idle --fast                   # only these parts: room, sound, kept, calm, phone, idle or plain, 2 to 15 s each
node tools/check.mjs --lofi                              # only the plain pages (basic.html, writing posts): no 3D cabin, ~2 s
```

## Versions and views

A **version** is a branch, tag or commit, read straight from git: nothing is checked out, and your own files stay as they are. Or it is a folder with a checkout in it, with whatever isn't committed yet; `.` is this one. `compare.mjs` and `serve.mjs` take several. `shot.mjs`, `panel.mjs`, `clip.mjs`, `flies.mjs`, `bench.mjs` and `listen.mjs` take one, with `--root`.

To work on a version without touching the files that `localhost:8080` serves, give it a folder of its own: `git worktree add --detach <folder> <version>`, then `ln -s "$PWD/tools/node_modules" <folder>/tools/`, so that the tools run there too. Test it there, and move `master` on once it is done (`git merge --ff-only`).

A **view** is where to look from:

| View | Shows |
| --- | --- |
| `home` | The whole room |
| `about` `projects` `writing` `links` `colophon` | A station with its panel open. `writing` is there only while there are posts |
| `lit-projects` | The home view with that station highlighted |
| `night-home`, `night-links`, … | Any of these in dark mode, when it is night |
| `foot@2.2_-2.6_1.6@3.5_-1.4_2.2` | A free camera: `name@eye@target`, in Blender coordinates, saved as `foot.png` |
| `about@25` `foot@…@…@25` | Any of these at another second than the usual 3.2, saved as `about-25.png` (`shot.mjs` and `compare.mjs`). With `&creature` the beast outside stands at the window from 22.4 to 28.4 s, without it 112 s later |
| `…&catpose=60_-10` | Any of these with [URL parameters](#url-parameters-and-the-console), `_` for commas. When combining `@time` and `&params`, put `@time` first (`night-home@15.35&star&moon=0.25`) |

## Taking pictures

`node tools/shot.mjs <out-dir> <view,view,…> [width] [height] [supersampling] [--dpr n] [--root version] [--fast|--gpu]`. It runs its own server and creates the folder if needed.

- **Use the free camera to check your work.** Faults that are invisible from `home` are obvious at a metre away, and visitors zoom in. Stand 1 to 2 m off and look from two sides.
- **Ask for all the cameras in one go.** With the same theme and parameters they share a page, so the room loads only once. At 900×506 with `--fast` the first picture takes 6 to 10 s and each further one 0.4 s; without it a further one takes about 2 s. Another station, the other theme or other parameters load the room again. Note that `&…` parameters are stripped from output filenames (`night-about&moon=0.25` and `night-about&moon=0` both write `night-about.png`), so use separate output directories or distinct free-camera `name@eye@target` names when comparing parameter variants. If a page fails, the rest of its pictures fail with it: the `FAIL` line names them.
- Use supersampling 1.25 for drafts.
- Make close-ups wider than 760 px; at or below that the taller phone HUD hides the top of the picture.
- For phones, try `390 800`, and `412 729 2 --dpr 2.625` to see just what a phone shows, pixel for pixel (`compare.mjs` takes `--dpr` too). Without `--dpr` the picture is smoothed on its way down to the window's size, as on a desktop, and looks better than on a phone. `home` uses a wider lens there, so check it when moving things near the edges. A finger can lean that view: `left@-.8_-5_1.75@-2.04_-.16_1.62` and `right@.6_-5_1.75@2.24_-.28_1.62` are the two ends on a phone.
- Put scratch renders outside the repo (e.g. `/tmp/previews`).
- **Pictures repeat, byte for byte**, on SwiftShader and with `--fast`. After a refactor, compare renders from before and after with `cmp`, or with `compare.mjs`. Two patches of `home` don't always repeat: on SwiftShader the rug by the stove, at the bottom right (170×30 px of 1200×674, by at most 12/255, by day or night), and once with `--fast` the cushion beside the table. Nor does the rug in front at `projects` on SwiftShader (1.5% of the pixels, by at most 12/255, in one comparison of three). If only those differ, compare `master` with itself before you blame the change. `art.mjs` very nearly repeats: of its 26 `basic.html` pictures made twice in a row, two differed in one spot about 15 px across, by at most 6/255. Don't commit a picture that changed when the room didn't (`git checkout` it), as `trim-*.webp` did at the December 2026 remake: a few levels all over, from unchanged patterns.

## Renderers

Everything that draws takes these switches (set up in `tools/browser.mjs`):

| Switch | Draws with | For |
| --- | --- | --- |
| none | SwiftShader, on the processor. Slow: about 10 s for 900×700 at 1.25, about a minute for 1600×900 at 2 | The pictures you commit, and checking that no pixel changed. The deploy stays on it |
| `--fast` | Mesa's llvmpipe, headless and on the processor too, about 5 times as fast | Drafts, comparing looks, films, `check.mjs` |
| `--gpu` | The graphics card, in a visible window of full Chromium | Frame times |

- **Compare like with like.** About a fifth of the pixels differ a little between SwiftShader and `--fast`, and the card's differ from both along edges. On rare runs a pixel or two of the card's differ by 1/255 from its own.
- **Make the pictures you commit without either switch.** The banner that the card made on 18 Dec 2026 came out visibly softer than SwiftShader's, its hatching blotchy.
- **Frame rate can't be judged in a software renderer.** Time it with `bench.mjs --gpu`, or ask for a test on a real graphics card.
- **To use `--gpu`,** install its browser once with `npx playwright-core install chromium` in `tools/`: headless Chromium falls back to SwiftShader even when there is a card. On a ChromeOS Linux container, turn on GPU support for Linux first (`/dev/dri` appears). It prints the renderer and stops if it got SwiftShader or llvmpipe. A 1400×800 home took 4 s instead of 18 s on an Intel UHD laptop.

## Listening

`listen.mjs` works out the sound of `site/sound.js` offline, without playing it. What to aim for is under [Sound](AGENTS.md#sound) in `AGENTS.md`.

- **Levels at every view:** `node tools/listen.mjs --matrix all 10 --geom` prints each source's RMS and peak in dBFS, how far each camera stands from it and how squarely it faces it. `*` marks peaks over the master compressor's threshold.
- **Whether something can be heard:** `node tools/listen.mjs --heard steps,breath all 24 --from 12` works out how loud a sound seems to someone who hears everything else too, on a laptop's speakers and on headphones (`tools/ear.mjs`). RMS and LUFS measure a sound by itself. When the beast was put behind glass its LUFS were kept the same, but what was left of it lay in the lows, under the stove's hum and below what a laptop plays, and the owner could no longer make it out: from `home` at night its steps were 6% as loud as the rest and its breath 1%. They are 41% and 21% now. For comparison, there the stove is 51%, the cats 36% and the orrery 30%.
- **Recordings:** `node tools/listen.mjs /tmp/audio all 15` writes WAVs, day and night. Add `--only stove,cat` to isolate sources.
- **The beast's visit:** `listen.mjs` opens the page with `?creature` and starts 18 s into its clock, as the beast walks up. `node tools/listen.mjs /tmp/audio about 36 --from 8` records a whole visit, and `?creature&solo=steps,breath` plays it by itself in the browser.
- **A cat that is clicked on:** `--purr 2` has a visitor click on one after two seconds, and its purr swells: `node tools/listen.mjs --heard cat home,about,writing 5 --from 60 --purr 0`. At its loudest it should be plain to hear from `home` (5 sones, against 7 for all the rest) but only a little louder than usual at `writing` (11 against 8), where the cats sit beside the visitor.
- **One file:** `ffmpeg -i <file> -af "highpass=…,volumedetect" -f null -` for its frequency bands, `ffmpeg -i <wav> -af ebur128 -f null -` for its loudness in LUFS.
- **Live in the browser:** open the cabin with `?solo=stove,cat` to load only those sources, or turn sound on and use `CABIN.audio` in DevTools (`CABIN.audio.solo("stove")`, `CABIN.audio.mute("orrery")`, `CABIN.audio.unmute()`, `CABIN.audio.mix.stove.gain.value = 0.5`, `CABIN.audio.levels()`, `CABIN.audio.reduction`).

## URL parameters and the console

| Parameter | What it does |
| --- | --- |
| `?still` | Draws one fixed frame and ignores the pointer |
| `?ss=` | Sets supersampling |
| `?fps` | Shows the live FPS/frame-gap HUD |
| `?lit=` | Highlights a station |
| `?eye=&at=` | Move the home camera (comma separated, Blender coordinates) |
| `?creature` | The beast outside sets out 8 seconds after the page opened, not two minutes |
| `?star` | Triggers the nocturnal shooting star 5 seconds after load (and every 10 s after) |
| `?moon=0.25` | Override tonight's lunar phase (`0` new, `0.25` first quarter, `0.5` full, `0.75` last quarter) |
| `?lamps` | Works out the night lamps live instead of using the baked light |
| `?solo=stove,cat` | Loads only those sound sources when audio is turned on |
| `?cats=breath,blink,ears,look,tail` | Chooses what the cats do (`none`: nothing) |
| `?catpose=yaw,pitch,roll,ear,flick,blink,breath,sway,curl,crane` | Holds both cats in one pose (degrees; blink, breath and crane 0 to 1), with `?still` too |
| `?robotpose=yaw,pitch,roll,lid,antenna` | Holds the robot's head in one pose (degrees from how it was modelled; lid 0 open to 1 shut), with `?still` too. Asleep it is `-8,-7,5,.56`, and looking up at a visitor about `5,20` |

`window.CABIN` exposes the camera, state and live audio controls (`CABIN.audio`) in the console. In a `?still`, `CABIN.shoot(eye, at, time)` draws the home view again from another camera (Blender coordinates) or at another second, at the window's present size, without loading the room again. `shot.mjs`, `compare.mjs` and `art.mjs` take several pictures from one page this way. After resizing the window, wait for the page's `resize` event before shooting, or the resize wipes the picture.

## Building the room

What to do before committing a `cabin.glb` is under [Commands](AGENTS.md#commands) in `AGENTS.md`.

- A full build + compress is repeatable: the same source gives a byte-identical `.glb`. When a material gains or loses parts, though, the bake's noise falls differently on everything else made of it, and a few small facets elsewhere in the room take another of the four tones. Expect that when you compare pictures after a change of geometry.
- `scene/check_geo.py` (including `--cuts`) builds the geometry in memory directly from `scene/build.py` without baking or writing `cabin.glb`, so iterate intersection fixes with it (~10 s) before running a `--no-ao` draft or full bake.
- Full `scene/build.py` calls `node` on `PATH` from `scene/lamplight.py` to read `site/lamps.js` and `site/materials.js`; `--no-ao` skips it, so if `node` isn't on `PATH` (for instance inside a restricted sandbox where only `bun` is mounted), drafts succeed while a full build fails after the AO bake unless `node` is reachable. Most JS scripts in `tools/` also run under `bun` (`listen.mjs` needs `node` for its `data:` URL import).
- Compression is a separate Node step because the PyPI `bpy` wheel omits native Draco/Meshopt `.so` bridges. `compress.mjs` uses 12-bit vertex color quantization so `pid` ink seams stay crisp and out-of-`[0,1]` metre UVs survive without `KHR_texture_transform`.
- The shadow bake's 24 samples are enough. 512 looked nearly identical, because the shading is flattened into four tones, and took only about 20 s longer on a 4-core CPU. There is nothing here for a GPU to speed up. The plaster alone gets 512, because its walls are broad and plain enough to show the noise (`scene/walls.py`).

## When a tool fails

- **`check.mjs` fails:** run the part that failed by itself (`node tools/check.mjs phone`), without `--fast` too. What it finds doesn't depend on how fast the computer is or what else it is doing, so it isn't bad luck: something is broken, on the site or in the check. A check that fails only now and then is itself at fault (see below).
- **`check.mjs` says it is stuck:** run it again. It gives up when no check has finished for three minutes. Until December 2026 Chrome froze now and then while it recorded the beast's steps, with nothing wrong on the site: a recording that began at once could wait for ever for the browser's own 3D sound tables (`headStart` in `sound.js` cures it).
- **A large picture times out:** don't run two large `shot.mjs` renders in parallel, because they compete for the processor. If a single one times out, lower the supersampling.
- **`--gpu` renders come out black or in scattered triangles:** compare with a SwiftShader render of the same view. When only the card's is wrong, the Linux container's graphics are at fault, not the page, and restarting the machine has fixed it. Timings taken in that state mean nothing, even with no GL error.

## Writing a tool

- `tools/site.mjs` gives it versions, the names of the views and pictures of them; `tools/browser.mjs` gives it a browser, with `--fast` and `--gpu`.
- To test a swipe, open a page with `hasTouch` and send real touches (`Input.dispatchTouchEvent`, as `check.mjs` does). Pointer events made in the page don't show when the browser takes a swipe for its own scrolling. How far the view leans shows in `CABIN.cam.position`, against `CABIN.places.home.eye`.
- **A check must not depend on how fast the computer is.** Until December 2026 `check.mjs` watched the page in real time, and failed now and then with nothing wrong on the site, once in the deploy. Drawing in software keeps the browser so busy that a click or the change to dark mode reaches the page seconds late, and a check that looks after a while catches the camera half way. So never wait for a while and then look:
  - What the page does by itself, let it do by hand: `handClock` replaces `requestAnimationFrame` through Playwright's `addInitScript`, `__tick(steps, ms)` runs so many frames at once, and `__rest()` goes on until the view and the light have come to rest. Frame rates are counted there with `CABIN.frames`.
  - What the browser does, wait for with `until()`, however long it takes. Before stepping on after a click or a touch, wait until the page has heard of it.
  - Nothing is drawn meanwhile, only counted, which also makes the test five times as fast. `__show()` draws a picture for a check that looks at it.
  - Plant the fault that the check is meant to find in a copy of the site, and see that it does.
- Say at the top of its file how to use it, and add it to the two lists at the top of this page.

## Setup on a new machine

A Python 3.13 venv at `.venv-blender` with `bpy==5.2.5`, `ffmpeg` (with `libwebp_anim`, for `tools/art.mjs load`; `clip.mjs` needs it too) and `mesa-vulkan-drivers` (for `--fast`); then `npm install` and `npx playwright-core install chromium-headless-shell` in `tools/`.
