# Storm

<!-- options: written by `bun run docs`, from the piece itself -->

A storm over the page: dark clouds along the top, lightning behind the page, and rain in the wind it brings. No two bolts are the same, and some only light up the clouds. Each one lights the page for a moment, and the edges of cards and glass catch it. It never flickers: a strike is two soft swells of light, and the next comes seconds later. The glass never sees it and never redraws for it.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `rain` | `number` | `90` | How much it rains, from 0 to 100. |
| `clouds` | `number` | `65` | How low the clouds hang and how dark they are, from 0 to 100. |
| `often` | `number` | `50` | How often it strikes, from 0 to 100. At 0 it never does. |
| `bright` | `number` | `60` | How bright a strike is, from 0 to 100. |
| `gale` | `number` | `50` | How much wind it brings, on top of the wind there is, from 0 to 100. All effects feel it. |
| `colours` | `readonly EffectInk[]` | `['blue']` | What the lightning glows in. With more than one, each strike takes one of them. |
| `wind` | `number` |  | The wind it alone is in, from -100 to 100. Left out, it is in the air all effects share. |
| `shown` | `boolean` | `true` | Lets it come up and move on. Gone, it costs nothing. |

<!-- /options -->

# Storm

## Use

Once per screen, in the same layer as [Weather](Weather.md). It brings its own rain, so leave that one out.

```svelte
{#snippet sfx()}<Storm rain={90} clouds={65} often={50} shown={!film} />{/snippet}
<Frame {content} {bar} {pill} {sfx} />
```

- Each part goes by itself: without `rain` it is a dry storm, with `often` at 0 only a dark sky, and with `clouds` and `rain` at 0 only lightning.
- Clouds and bolts are far behind the page: cards and glass stand in front. The rain is [Weather](Weather.md) as it `pours`, with everything it does: it splashes, runs down and drips.
- No two bolts are the same. About four in ten strikes have none, and only light up the clouds. Each strike lights the page a little, and the edges of cards and glass catch it.
- It never flickers. Fast flashes can bring on a seizure, so a strike is two soft swells of light, the second one weaker, and there are always 2.5 seconds or more before the next. Nothing that can be set changes that.
- It brings wind, `gale`, on top of the wind there is, and goes the same way. All effects are in the same `air`, so snow or fog beside it feel it too. It is gone with the storm.
- With `shown` off it moves on, and then all of it is gone. Do that while a film plays.
- With reduced motion there is none at all. It makes no sound.
- Clouds are worked out in one point for every six px each way, every other picture, and only where they hang (`effects/coarse.ts`, shared with [Fog](Fog.md)). A bolt is made once and drawn while it is seen. The glass never redraws for it, because it is marked `data-lg-ignore`.
- What can be set is in `effectSettings.storm`. When and where it strikes is in `effects/storm.ts`, how it looks in `effects/storm-card.ts`.
