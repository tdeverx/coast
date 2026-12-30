# Weather

<!-- options: written by `bun run docs`, from the piece itself -->

Rain or snow over the page. It lands on whatever has a body: snow comes to lie on it, rain splashes, runs down and drips. What is far away falls behind the cards, and all of it goes behind glass. It falls in front of the blur a side stands on. The glass never sees what falls and never redraws for it.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `kind` | `WeatherKind` | required |  |
| `strength` | `number` | `65` | How much of it there is, from 0 to 100. |
| `size` | `number` | `100` | How large a flake or a drop is, from 50 to 150. |
| `settles` | `number` | `100` | How much of it stays on what it lands on, from 0 to 100. |
| `pours` | `boolean` | `false` | A downpour: twice as much rain, and faster. |
| `wind` | `number` |  | The wind it alone is in, from -100 to 100. Left out, it is in the air all effects share. |
| `reacts` | `boolean` | `true` | A pointer stirs it. |
| `shown` | `boolean` | `true` | Lets it come and go. Gone, it costs nothing. |

<!-- /options -->



## Use

Once per screen, in a layer over everything it should land on. It finds that by itself.

```svelte
{#snippet sfx()}<Weather kind="snow" strength={65} shown={!film} />{/snippet}
<Frame {content} {bar} {pill} {sfx} />
```

- It lands on whatever has a body in the layers up to its own: cards, buttons, the bar, the pill. What lies in another one, like a badge on a card, is part of that one.
- Glass hides what falls behind it, and so does a blur on the page or the bar. The blur a side or its `Rail` stands on does not: the weather goes on across the whole screen there, in front of the blur and behind the side's glass, so nothing is cut off while a side comes and goes. Nothing lies on what stands on that blur. While a side is open, a pointer brushes nothing off. Its `Rail` changes nothing about that. What lies on the page under that blur is seen through it, a little late: the glass takes a new look every second and a half. What a side covers keeps its snow until the side is gone.
- Snow lies up to 14 px high at the usual strength, in drifts that wander slowly, so it never settles flat. Now and then a lump comes down. It hangs over the edge by a little here and more there. No two pieces get the same. On something low, like a button, it hangs over by a tenth of the height at most, so a label stays free. It scrolls along with what it lies on. On the page it is a picture that stands in what it lies on, so a finger's scroll takes it along too (`settled.ts`). What falls, and what lies on the bar and the pill, is drawn over the screen. Glass that changes its own size shakes it off, a pointer brushes it away, and rain melts it. What is lifted, pressed, pulled or moved keeps its snow where it lies: the snow grows and shrinks with it. A segment that grows under a pointer or is pulled past its end takes it along too, though its box stays as it is (`reaches.ts`). Only what changes its own size shakes some off.
- Rain splashes on the top edge, and drops on the face run down and drip.
- With `shown` off, or `strength` at 0, it stops, fades and is gone. Do that while a film plays.
- With reduced motion there is none at all.
- The glass never redraws for it, because it is marked `data-lg-ignore`. So glass over the weather shows none of it either. It draws with every picture for as long as it falls: leave it out where nobody sees it.
- All effects are in the same air, `air`: one for the whole page, so the same wind slants rain, drifts snow and carries off the sparks of [Fireworks](Fireworks.md) in the same moment. Set it once, `air.wind = 40`, and never per effect. `usualAir` is how it is at first. `wind` goes to the left below 0, `gusts` is how much it swells, `gravity` how fast things fall, and `linger` how long they last before they fade.
- `airSettings` and `effectSettings` say what can be set, for the air and for each effect: a label, its ends, its step and its usual value. A page of settings is made from them, and anything that picks an effect by itself can fill them in. What lies outside is brought back inside. A new effect gets a neutral name, a few plain values there, and takes the air as it is.
- Its sizes and colours are tokens. How things fall, splash and slide is in `effects/weather.ts`.
