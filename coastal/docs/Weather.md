# Weather

<!-- options: written by `bun run docs`, from the piece itself -->

Rain or snow over the page. It lands on whatever has a body: snow comes to lie on it, rain splashes, runs down and drips. What is far away falls behind the cards, and all of it goes behind glass and blur. The glass never sees it and never redraws for it.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `kind` | `WeatherKind` | required |  |
| `strength` | `number` | `65` | How much of it there is, from 0 to 100. |
| `shown` | `boolean` | `true` | Lets it come and go. Gone, it costs nothing. |

<!-- /options -->



## Use

Once per screen, in a layer over everything it should land on. It finds that by itself.

```svelte
{#snippet weather()}<Weather kind="snow" strength={65} shown={!film} />{/snippet}
<Frame {content} {bar} {pill} {weather} />
```

- It lands on whatever has a body in the layers up to its own: cards, buttons, the bar, the pill. What lies in another one, like a badge on a card, is part of that one.
- Glass and blur hide what falls behind them. Nothing gets to what stands on a blur, like the side.
- Snow lies up to 14 px high at the usual strength, in drifts that wander slowly, so it never settles flat. Now and then a lump comes down. It hangs over the edge by a little here and more there. No two pieces get the same. On something low, like a button, it hangs over by a tenth of the height at most, so a label stays free. It scrolls along with what it lies on. On the page it is a picture that stands in what it lies on, so a finger's scroll takes it along too (`settled.ts`). What falls, and what lies on the bar and the pill, is drawn over the screen. Glass that moves or changes shape shakes it off, a pointer brushes it away, and rain melts it.
- Rain splashes on the top edge, and drops on the face run down and drip.
- With `shown` off, or `strength` at 0, it stops, fades and is gone. Do that while a film plays.
- With reduced motion there is none at all.
- The glass never redraws for it, because it is marked `data-lg-ignore`. So glass over the weather shows none of it either. It draws with every picture for as long as it falls: leave it out where nobody sees it.
- Its sizes and colours are tokens. How things fall, splash and slide is in `materials/weather.ts`.
