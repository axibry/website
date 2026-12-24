# Ambient Audio Sources

All ambient audio files in `site/assets/audio/` are derived exclusively from verified **CC0 1.0 (Public Domain Dedication)** or **Public Domain** recordings, trimmed, filtered, and crossfaded into seamless loops. `steps.mp3` and `breath.mp3` are sets of short sounds instead, played one at a time (see below).

| File | Role in the cabin | Source | Author | License |
| --- | --- | --- | --- | --- |
| `fire.mp3` | Wood hearth crackle inside the red reactor-stove | [Fireplace Sound loop](https://opengameart.org/content/fireplace-sound-loop) (OpenGameArt) | PagDev | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| `purr.mp3` | Soft purring of the cats on the driftwood cat tree (`About`) | [Whiskers' purr edit.ogg](https://commons.wikimedia.org/wiki/File:Whiskers%27_purr_edit.ogg) (Wikimedia Commons Featured Sound) | Adam Cuerden (edited by X!) | Public Domain |
| `forest-day.mp3` | Sunlit alien mushroom forest outside the round window by day (`About`, room bed) | [20090610 0 ambience.ogg](https://commons.wikimedia.org/wiki/File:20090610_0_ambience.ogg) (Wikimedia Commons / PDSounds) | nille | Public Domain |
| `forest-night.mp3` | Nocturnal crickets and soft alien night-forest shimmer after dark (`About`, room bed) | [Crickets Ambient Noise - loopable](https://opengameart.org/content/crickets-ambient-noise-loopable) & [Swamp Environment Audio](https://opengameart.org/content/swamp-environment-audio) (OpenGameArt) | Wolfgang_, LokiF | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| `steps.mp3` | The hooves of the beast that walks past the round window | [Footsteps Moss - Forest, walk, jog & run](https://freesound.org/people/Vrymaa/sounds/770095/) & [Horse steps on grass](https://freesound.org/people/Luisa_Sanchez/sounds/813383/) (Freesound) | Vrymaa, Luisa_Sanchez | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| `breath.mp3` | Its breath, and its sniffing at the window | [Breath of cow.wav](https://freesound.org/people/bodot/sounds/51178/) (Freesound) | bodot | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| `space.mp3` | Faint celestial telemetry for the desk survey terminal (`Writing`) | [Cassini RPWS Jupiter 010104.ogg](https://commons.wikimedia.org/wiki/File:Cassini_RPWS_Jupiter_010104.ogg) (Wikimedia Commons / NASA) | NASA / JPL / University of Iowa | Public Domain |

## How the beast's sounds were made

Both files are mono, 32 kHz, encoded with LAME at `-q:a 4`. Everything is slowed down, so that it comes from a bigger animal.

- **`steps.mp3`**: eight footfalls, one a second. The weight comes down 95 ms into each (`sound.js` counts on that). Three layers: a step on moss at 0.66 of its speed; the heel of the same step at 0.92, below 420 Hz, for the thud; and a hoof on grass at 0.67 to 0.92, a different speed for each, with its two ringing notes (145 and 263 Hz) damped. The moss steps land at 0.47, 0.97, 1.96, 2.46, 2.93, 3.91, 4.85 and 5.83 s of the recording, which repeats itself after 7.4 s.
- **`breath.mp3`**: four blows, then four sniffs, one every two seconds, each beginning 50 ms in. The blows are from 6.5, 47.2, 18.1 and 58.7 s of the recording at 0.62 of its speed, the sniffs from 43.0, 45.8, 46.4 and 55.0 s at 0.72, all without the rumble below 170 Hz.
