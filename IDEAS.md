# The room's look: tried, and waiting

What has been tried, so that nobody proposes it again. The owner chooses from variants on one page. Until then each lives on a branch of its own (see "Which tool when" in `AGENTS.md`).

**In:** smoke, smooth wall shadows, the beast that passes outside, the script round the window, inked panels with a cloth back button.

**Turned down:** pen strokes that follow each form, shafts of light from the window, mossy fitted stone, carved timber over the bed, a stove gilded with suns, two other robots (garden and shrine), two other scripts (maze and cord).

**Waiting for the owner** (24 December 2026):

| Branch | What |
| --- | --- |
| `look/window-open`, `-lagoon`, `-jade`, `-lemon`, `-lilac`, `-moss` | The window without its hub, which is decided, in six colourings of the forest by day: `FOREST` in `materials.js` |
| `look/rust-touch`, `-flakes`, `-patches` | Three ways for the iron arches to rust: one model, three shaders |
| `look/robot-nomad` | A new robot (`scene/robot.py`). Chosen, and waiting for a last look |
| `look/fireflies` | Fireflies between the trees at night |

The nomad, the window and the rust each have a `cabin.glb` of their own. When a second one of them is merged, take either file and rebuild the room. After the last, remake the pictures (`node tools/art.mjs`): they still show the old script and the hub.
