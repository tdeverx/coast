# Fireworks

<!-- options: written by `bun run docs`, from the piece itself -->

Fireworks far behind the page. They burst behind the cards and the glass, light up the edges of what stands near, and let a few sparks fall that jump off whatever they land on. Between one few and the next nothing is drawn at all. The glass never sees them and never redraws for them.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `strength` | `number` | `65` | How many go up close after each other, from 0 to 100. |
| `often` | `number` | `65` | How soon the next few come, from 0 to 100. |
| `size` | `number` | `100` | How large they are, from 50 to 150. |
| `sparks` | `number` | `100` | How many loose sparks come down and jump off things, from 0 to 200. |
| `colours` | `readonly EffectInk[]` | `effectInks` | What they burn in, for a date that has colours of its own. All of them if left out. |
| `kinds` | `readonly FireworkKind[]` | `every` | Which kinds of it go up: `willow`, `peony`, `ring`, `palm`, `crackle`. |
| `wind` | `number` |  | The wind it alone is in, from -100 to 100. Left out, it is in the air all effects share. |
| `shown` | `boolean` | `true` | Lets them come and go. What is in the air burns out first. Gone, it costs nothing. |

<!-- /options -->

## Use

Once per screen, in the same layer as `Weather`, and it can go with it: snow and fireworks do not know of each other.

```svelte
{#snippet sfx()}<Weather kind="snow" /><Fireworks strength={65} colours={['gold', 'silver']} shown={!film} />{/snippet}
<Frame {content} {bar} {pill} {sfx} />
```

- One, two or three go up close after each other, and then it is quiet for a while. In that time nothing is drawn or worked out. `strength` says how many, `often` how soon the next come.
- They burst behind the cards and behind all glass, so nothing on those gets harder to read. In front of them only a few loose sparks come down, which jump off the edge of whatever they land on.
- Each burst throws its light on the edges of what stands round it, glass or plain (`lit.ts`). That light stands in the page with its card, so it scrolls along under a finger.
- With `shown` off no more go up. What is in the air burns out, and then all of it is gone. Do that while a film plays.
- With reduced motion there are none at all.
- The glass never redraws for them, because they are marked `data-lg-ignore`.
- There are five kinds: `willow` hangs long and glitters, `peony` is a round ball, `ring` a hoop with a small ball in it, `palm` a few thick arms, and `crackle` ends in small pops. Some change colour on their way. No kind and no colour comes twice in a row.
- They belong to no date. A date hands over its own `colours`, `kinds` and amounts: gold and silver for New Year, or only `ring` in pink.
- What can be set, with its ends and its usual value, is in `effectSettings.fireworks`, as plain values to show, save or fill in from elsewhere. No value makes them slow. Wind, gravity and how long things last are for all effects at once, see [Weather](Weather.md).
- Their colours are the gold, the ink, the accent and the state colours of the page, mixed (`inksOf`). Where each star of a burst is follows from its age, on the graphics card (`fireworks-card.ts`). When and where one goes up is in `effects/fireworks.ts`.
