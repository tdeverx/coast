# Fireworks

<!-- options: written by `bun run docs`, from the piece itself -->

Fireworks far behind the page. They burst behind the cards and the glass, light up the edges of what stands near, and let a few sparks fall that jump off whatever they land on. Between one few and the next nothing is drawn at all. The glass never sees them and never redraws for them.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `strength` | `number` | `65` | How many go up and how often, from 0 to 100. |
| `shown` | `boolean` | `true` | Lets them come and go. What is in the air burns out first. Gone, it costs nothing. |

<!-- /options -->

## Use

Once per screen, in the same layer as `Weather`, and it can go with it: snow and fireworks do not know of each other.

```svelte
{#snippet sfx()}<Weather kind="snow" /><Fireworks strength={65} shown={!film} />{/snippet}
<Frame {content} {bar} {pill} {sfx} />
```

- One, two or three go up close after each other, and then it is quiet for a while. In that time nothing is drawn or worked out. `strength` says how many and how often.
- They burst behind the cards and behind all glass, so nothing on those gets harder to read. In front of them only a few loose sparks come down, which jump off the edge of whatever they land on.
- Each burst throws its light on the edges of what stands round it, glass or plain (`lit.ts`). That light stands in the page with its card, so it scrolls along under a finger.
- With `shown` off no more go up. What is in the air burns out, and then all of it is gone. Do that while a film plays.
- With reduced motion there are none at all.
- The glass never redraws for them, because they are marked `data-lg-ignore`.
- Their colours are the gold, the ink and the accent of the page. Where each star of a burst is follows from its age, on the graphics card (`fireworks-card.ts`). When and where one goes up is in `effects/fireworks.ts`.
