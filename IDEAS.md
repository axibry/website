# The room's look: tried, and waiting

What has been tried, so that nobody proposes it again. The owner chooses from variants on one page. Until then each lives on a branch of its own (see "Which tool when" in `AGENTS.md`).

**In:** smoke, smooth wall shadows, the beast that passes outside, the script round the window, inked panels with a cloth back button, the nomad as the robot in the corner (`scene/robot.py`).

**Turned down:** pen strokes that follow each form, shafts of light from the window, mossy fitted stone, carved timber over the bed, a stove gilded with suns, two more robots (garden and shrine), two more scripts (maze and cord).

**Waiting for the owner** (24 December 2026):

| Branch | What |
| --- | --- |
| `look/window-open`, `-lagoon`, `-jade`, `-lemon`, `-lilac`, `-moss` | The window without its hub, which is decided, in six colourings of the forest by day: `FOREST` in `materials.js` |
| `look/rust-touch`, `-flakes`, `-patches` | Three ways for the iron arches to rust: one model, three shaders |
| `look/fireflies` | Fireflies between the trees at night |

The window and the rust each have a `cabin.glb` of their own. When the second of them is merged, take either file and rebuild the room. After the last, remake the pictures (`node tools/art.mjs`): they still show the old script, the old robot and the hub.
