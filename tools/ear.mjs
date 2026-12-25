// How loud a sound seems to someone who hears others at the same time, in sones: twice as many sones, twice as loud.
// `listen.mjs --heard` runs it, in the browser. A level (RMS, LUFS) measures a sound by itself, so it can't tell when others drown it.
//
// This is the partial loudness of Moore, Glasberg & Baer (1997), with the build-up and decay of Glasberg & Moore (2002), and their
// fixed ear filters. `node tools/ear.mjs` tries it on tones: at 1 kHz, 40, 50 and 60 dB should come out near 1, 2 and 4 sones.

export const RATE = 44100;
const FULL_SCALE = 90; // how loud the loudest possible sine is, in dB: a laptop at a comfortable volume
const QUIET = 32;      // the listener's own room, in dB: nobody hears the cabin in a studio
const HOP = 441;       // a value every 10 ms

// Gain in dB against frequency. A laptop's speakers give next to nothing under 200 Hz, where thuds, hums and purrs have most of theirs
const SPEAKERS = {
  laptop: [[20, -70], [60, -45], [100, -30], [150, -19], [200, -11], [250, -6], [300, -3], [400, -1], [600, 0]],
  headphones: [[20, 0]],
};
export const speakers = Object.keys(SPEAKERS);

const interp = (table, f) => { // on a logarithmic frequency axis, flat past either end
  if (f <= table[0][0]) return table[0][1];
  for (let i = 1; i < table.length; i++) {
    const [f0, v0] = table[i - 1], [f1, v1] = table[i];
    if (f <= f1) return v0 + ((v1 - v0) * Math.log(f / f0)) / Math.log(f1 / f0);
  }
  return table.at(-1)[1];
};
const pairs = (f, v) => f.map((hz, i) => [hz, v[i]]);
const power = db => 10 ** (db / 10);

// What reaches the inner ear, in dB: the outer ear (sound from in front) and the middle ear together
const HZ = [20, 25, 31.5, 40, 50, 63, 80, 100, 125, 160, 200, 250, 315, 400, 500, 630, 750, 800, 1000, 1250, 1500, 1600, 2000, 2500, 3000, 3150, 4000, 5000, 6000, 6300, 8000, 9000, 10000, 11200, 12500, 14000, 15000, 16000, 20000];
const OUTER = pairs(HZ, [0, 0, 0, 0, 0, 0, 0, 0, 0.1, 0.3, 0.5, 0.9, 1.4, 1.6, 1.7, 2.5, 2.7, 2.6, 2.6, 3.2, 5.2, 6.6, 12, 16.8, 15.3, 15.2, 14.2, 10.7, 7.1, 6.4, 1.8, -0.9, -1.6, 1.9, 4.9, 2, -2, 2.5, 2.5]);
const MIDDLE = pairs(HZ, [-39.6, -32, -25.85, -21.4, -18.5, -15.9, -14.1, -12.4, -11, -9.6, -8.3, -7.4, -6.2, -4.8, -3.8, -3.3, -2.9, -2.6, -2.6, -4.5, -5.4, -6.1, -8.5, -10.4, -7.3, -7, -6.6, -7, -9.2, -10.2, -12.2, -10.8, -10.1, -12.7, -15, -18.2, -23.8, -32.3, -50]);
// The faintest a channel can hear, how far a sound may lie under the others and still be made out, and the shape of the loudness
// curve, which is steeper where the ear is duller (all in dB against frequency, or against that dullness)
const FAINTEST = pairs([50, 63, 80, 100, 125, 160, 200, 250, 315, 400, 500], [28.18, 23.9, 19.2, 15.68, 12.67, 10.09, 8.08, 6.3, 5.3, 4.5, 3.73]);
const MADE_OUT = pairs([50, 63, 100, 200, 300, 500, 1000], [13, 10, 5, 0.5, -1, -2.4, -3]);
const byDullness = (d, values) => { const u = Math.min(5, Math.max(0, (d + 25) / 5)), i = Math.min(4, Math.floor(u)); return values[i] + (values[i + 1] - values[i]) * (u - i); };

// The ear's channels, a quarter of their own width apart, from 47 Hz to 8.6 kHz
const CHANNELS = Array.from({ length: 129 }, (_, i) => {
  const hz = (1000 / 4.37) * (10 ** ((1.8 + i / 4) / 21.366) - 1), width = 24.673 * (0.004368 * hz + 1);
  const quiet = power(interp(FAINTEST, hz)), gain = power(3.73) / quiet, d = 10 * Math.log10(gain);
  const a = byDullness(d, [8.8, 7.6, 6.7, 5.9, 5.3, 4.72]), exp = byDullness(d, [0.26692, 0.25016, 0.23679, 0.22228, 0.21055, 0.2]);
  return { hz, width, quiet, gain, a, exp, k: power(interp(MADE_OUT, hz)), none: a ** exp, least: (quiet * gain + a) ** exp };
});

// Long looks at the lows, short ones above. Each channel takes in the bins around it, weighed by its filter
const LOOKS = [[4096, 0, 500], [2048, 500, Infinity]].map(([n, from, to]) => {
  const window = Float64Array.from({ length: n }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1)));
  const scale = 4 / (window.reduce((s, w) => s + w * w, 0) * n), channels = [];
  CHANNELS.forEach(({ hz, width }, c) => {
    if (hz < from || hz >= to) return;
    const p = (4 * hz) / width, first = Math.max(1, Math.ceil(((hz * (1 - 14 / p)) * n) / RATE)), last = Math.min(n / 2, Math.floor(((hz * (1 + 14 / p)) * n) / RATE));
    speakers.forEach((s, which) => channels.push({ c, which, first, weights: Float64Array.from({ length: last - first + 1 }, (_, i) => {
      const f = ((first + i) * RATE) / n, g = (p * Math.abs(f - hz)) / hz;
      return (1 + g) * Math.exp(-g) * power(FULL_SCALE + interp(OUTER, f) + interp(MIDDLE, f) + interp(SPEAKERS[s], f)) * scale;
    }) }));
  });
  return { n, window, channels, fft: makeFFT(n) };
});

function makeFFT(n) { // in place, on a real and an imaginary part
  const cos = new Float64Array(n), sin = new Float64Array(n), order = new Uint32Array(n); // each stage's turns lie side by side, from `half` on
  for (let half = 1; half < n; half *= 2) for (let k = 0; k < half; k++) { cos[half + k] = Math.cos((Math.PI * k) / half); sin[half + k] = -Math.sin((Math.PI * k) / half); }
  for (let i = 1; i < n; i++) order[i] = (order[i >> 1] >> 1) | (i & 1 ? n >> 1 : 0);
  return (re, im) => {
    for (let i = 0; i < n; i++) {
      const j = order[i];
      if (j > i) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
    }
    for (let half = 1; half < n; half *= 2)
      for (let a = 0; a < n; a += 2 * half)
        for (let k = 0; k < half; k++) {
          const i = a + k, j = i + half, c = cos[half + k], s = sin[half + k], x = re[j] * c - im[j] * s, y = re[j] * s + im[j] * c;
          re[j] = re[i] - x; im[j] = im[i] - y; re[i] += x; im[i] += y;
        }
  };
}

// What a stereo sound ([left, right], samples at RATE) sets going in each channel of each ear, every 10 ms, through each kind of speaker
export function hear([left, right]) {
  const times = Math.max(0, Math.floor((left.length - 4096) / HOP)), size = CHANNELS.length, through = speakers.map(() => new Float32Array(times * 2 * size));
  for (const { n, window, channels, fft } of LOOKS) {
    const re = new Float64Array(n), im = new Float64Array(n), l = new Float64Array(n / 2 + 1), r = new Float64Array(n / 2 + 1);
    for (let t = 0; t < times; t++) {
      const start = t * HOP + (4096 - n) / 2;
      for (let i = 0; i < n; i++) { re[i] = left[start + i] * window[i]; im[i] = right[start + i] * window[i]; }
      fft(re, im); // both ears at once: they come apart by symmetry
      for (let k = 1; k <= n / 2; k++) {
        const j = n - k, a = re[k] + re[j], b = im[k] - im[j], c = im[k] + im[j], d = re[j] - re[k];
        l[k] = (a * a + b * b) / 4;
        r[k] = (c * c + d * d) / 4;
      }
      for (const { c, which, first, weights } of channels) {
        let inLeft = 0, inRight = 0;
        for (let i = 0; i < weights.length; i++) { inLeft += weights[i] * l[first + i]; inRight += weights[i] * r[first + i]; }
        through[which][t * 2 * size + c] = inLeft;
        through[which][(t * 2 + 1) * size + c] = inRight;
      }
    }
  }
  return { times, ...Object.fromEntries(speakers.map((s, which) => [s, through[which]])) };
}

// The hush of the listener's own room, there whatever else plays
const hush = (() => {
  let seed = 1;
  const noise = Float32Array.from({ length: RATE }, () => { let s = 0; for (let i = 0; i < 12; i++) s += (seed = (seed * 16807) % 2147483647) / 2147483647; return (s - 6) * 10 ** ((QUIET - FULL_SCALE) / 20); });
  const h = hear([noise, noise]), size = CHANNELS.length;
  return Float64Array.from({ length: size }, (_, c) => { let s = 0; for (let t = 0; t < h.times; t++) s += h.headphones[t * 2 * size + c]; return s / h.times; });
})();

// How loud `sound` seems, in sones, every 10 ms, while `others` play. All of them come from hear()
export function loudness(sound, others = [], through = "laptop") {
  const size = CHANNELS.length, out = new Float64Array(sound.times);
  let now = 0;
  for (let t = 0; t < sound.times; t++) {
    let sones = 0;
    for (let e = 0; e < 2; e++)
      for (let c = 0; c < size; c++) {
        const at = (t * 2 + e) * size + c, { quiet, gain, k, a, exp, none, least } = CHANNELS[c], own = sound[through][at];
        let rest = hush[c];
        for (const o of others) rest += o[through][at];
        const drowned = k * rest + quiet; // under this it can't be made out
        if (own < drowned * 1e-3) continue;
        const both = (Math.min(own + rest, 1e10) * gain + a) ** exp, edge = ((rest + drowned) * gain + a) ** exp;
        let s;
        if (own >= drowned) s = both - none - (edge - least) * (drowned / own) ** 0.3;
        else {
          const alone = (rest * gain + a) ** exp;
          s = (((2 * own) / (own + drowned)) ** 1.5 * (least - none) * (both - alone)) / Math.max(1e-12, edge - alone);
        }
        if (s > 0) sones += s;
      }
    sones *= 0.046871 / 4; // four channels to each width
    now += (sones - now) * (1 - Math.exp(-0.01 / (sones > now ? 0.022 : 0.05))); // it builds up fast and dies away slower
    out[t] = now;
  }
  return out;
}

if (globalThis.process?.argv[1] === import.meta.filename) {
  const tone = (hz, db) => { const x = Float32Array.from({ length: RATE }, (_, i) => Math.sin((2 * Math.PI * hz * i) / RATE) * 10 ** ((db - FULL_SCALE) / 20)); return hear([x, x]); };
  for (const [hz, db] of [[1000, 40], [1000, 50], [1000, 60], [100, 50], [3000, 40]]) console.log(`${hz} Hz at ${db} dB: ${loudness(tone(hz, db), [], "headphones")[60].toFixed(2)} sones`);
  for (const db of [50, 56, 62, 70]) console.log(`the 50 dB one while 1.1 kHz plays at ${db} dB: ${loudness(tone(1000, 50), [tone(1100, db)], "headphones")[60].toFixed(2)}`);
}
