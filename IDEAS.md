# Look ideas, not tried yet

Four ideas for bringing the room closer to `refs/inspo_desert.png` and `refs/temperate.png`, in the order they seem worth trying. Nobody has mocked them up. Facts about today's room were checked on 22 December 2026; the approaches are suggestions, untested unless it says so.

For each: render variants side by side, let the owner pick, and only then build it, on its own `look/*` branch. The geometry ones need a rebuild; all of them need the pictures remade at the end (`AGENTS.md`).

Already settled: smoke and smooth wall shadows are in. New pen strokes and shafts of light from the window were turned down. A jade window with an open middle, and a stove gilded with suns, are mocked up and wait for the owner.

## 1. Fitted, mossy stone instead of lavender blocks

- **Why:** the stones along the foot of the walls are two rows of near-identical boxes, and read as bricks. In `temperate.png` they are rounded, uneven and fitted together, with moss in the joints.
- **Ask first:** the references disagree. `temperate.png` has mossy grey stone up the whole wall; `inspo_desert.png` has cracked plaster and no moss. Suggested: keep stone to the foot of the walls, warm the grey, and let moss be the accent.
- **Where:** the two loops under `# wainscot of fitted stones` and `# back wall: stones at the foot` in `build.py`, the bed's base, and `stone` in `materials.js`.
- **Start with** colour and moss in the shader, which needs no rebuild: in pattern 3, green where a stone faces up (`N.y`) or sits in a joint (low `ao`), broken up with noise and given an ink edge like the plaster's blotches. If the outlines still look like bricks, cut uneven `prism`s from a shared layout, so that neighbours fit.
- **Watch out:** pattern 3 also draws `slate`, the rocks outside and the gate, so give moss its own option. The wall loops draw from `R`, and the next `R.seed` is not until the window: a different number of draws reshuffles the roof boards and arches too.

## 2. Rust on the blue iron, and carved timber

- **Why:** in both references the arches rust at the feet, the edges and round the rivets, and the corbels over the bed are carved with a square spiral. Ours are clean and plain.
- **Rust:** `arch()` in `build.py` uses `metal` and `metal2`, but so do the window, the pipes, the chest and the projector. Give the arches materials of their own, or everything rusts. Paint flat orange-brown patches with an inked edge, placed by world position so that they run across joints. `fbm` in every pixel is slow on weak graphics cards (`PERFORMANCE.md`), so try one cheap `vn` first and time it.
- **Carving: not the front beam.** That was the first idea, but on a wide screen the navigation bar hides nearly all of it from `home`; only phones show it. Carve the bed's lintel and corbels (`# carved timber alcove frame`), which `home` and `links` both show, or the beam over the window at y=1.6.
- **Start with** a painted texture on a thin `sheet` just proud of the wood. The table's `apron` (`apronTex` in `textures.js`) already does this.

## 3. A creature passing outside the window

- **Why:** the forest never does anything. A rare visitor would make it feel inhabited, and reward staying.
- **Where it can be seen** (tried with 3 m stand-ins): crossing at about y=9.7, from x=-3 to 4, it shows well from `home` (about a fifth of the picture's height) and `about` (a third). At y=17 it is lost behind the mushrooms and haze. In the middle it passes behind the window's crystal hub, so settle the jade window first: that one has no hub.
- **Start with** something that drifts or floats, large, slow and calm. That needs only its position moved. Walking needs a walk cycle in `vert`, like the cats' `_RIG`.
- **How:** build it in `outside()` with an `o_` material, which leaves it out of the sun's shadow and hides it when the window is out of view. Move it in `extras.js`, as the moon is, and leave it out of the matrix freeze in `main.js`.
- **Watch out:** work out when it passes from `time`, not `Math.random`, so that renders repeat. Keep it out of sight at 1.8 to 4.6 s: stills and reduced motion show 3.2 s, and the loading picture loops over the rest. At night it needs a glow or a pale edge to be seen at all.

## 4. Inked, hand-drawn edges on the text panels

- **Why:** every line in the room wanders like a pen's, and then the panel, its buttons and its quotes have ruler-straight borders.
- **How** (tried on the live panel by day, and it works): `border-image` with a small repeating SVG that holds the ink line, the paper to its right and the shadow to its left. It stays put while the text scrolls, where a pseudo-element would scroll away.
  ```css
  #panel{border-left:12px solid transparent;border-image:url("data:image/svg+xml,…") 0 0 0 12 round;background-clip:padding-box;box-shadow:none}
  ```
- **Keep it subtle:** a wander of about 1 px over 100 px or more, with a little change in thickness. Tighter ripples looked like torn paper.
- **Watch out:** an SVG in a `url()` can't read `--border`, so night needs its own copy, in the same three places as `--divider`. On phones the panel comes up from below and needs a top edge instead. The woven band stops short of the new border and leaves a sliver of paper; widen its left margin. Avoid SVG filters: anything that makes the panel repaint can stall the flight to a station (`PERFORMANCE.md`).
- **If it's liked,** do the label, the HUD buttons and the boxes on `basic.html` as well, so they match.
