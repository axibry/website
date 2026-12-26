# The script round the window

The ring round the cabin's window spells real words, in an alphabet of its own. Read it clockwise, starting from the flower at the top.

![Each sign with its letter](refs/window-script.svg)

- Every consonant has a sign.
- A vowel is a small mark over the consonant before it. At the start of a word, or after another vowel, it sits on a short stem.
- A full stop is a flower.

## Changing the words

1. Edit `TEXT`, near the top of `site/script.js`, in plain English. Capitals count as small letters, and accents are dropped. Commas, apostrophes, digits and anything else without a sign are left out, so write numbers as words.
2. Keep it to about 137 letters. The gaps between the words take up the difference, so 25 letters more or fewer is fine. `node tools/lint.mjs` says when it is too long or too short.
3. Reload the cabin.

The text starts at the top of the window, so begin with a full stop to keep the flower there.

**For a verse,** put a slash between its lines, as the one there now has it: `But leave the Wise to wrangle, and with me / The Quarrel of the Universe let be: / …`. Every line then starts with a flower by itself, and gets an equal share of the ring; full stops add none. With four lines the flowers stand at the top, the bottom and beside the two round studs. Lines of about the same length look best, some 28 to 40 letters each when there are four.

To read new words before they go in, or to check what they turn into, have them written out with their letters underneath:

```sh
node tools/script.mjs /tmp/try.svg "Come in and sit down. Mind the cats."
```

The ring shows in the link picture, the loading screen and the plain page's pictures too: `node tools/art.mjs` remakes them.

## Changing a letter

Each one is two brush strokes, in `LETTERS` (the vowels in `VOWELS`). A stroke is a start, a heading, a length and how it bends, which is explained above the list. Run `node tools/script.mjs` afterwards to remake the chart.

The banners, maps and books still carry the older signs (`glyph()` in `site/textures.js`). Those are only patterns and say nothing.
