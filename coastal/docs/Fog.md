# Fog

<!-- options: written by `bun run docs`, from the piece itself -->

Fog over the page. It lies low and comes apart on its way up, drifts with the wind, and rests on the top edge of whatever stands on the page. It curls and swirls round a pointer that goes through it, and settles again. Glass is in front of it. The glass never sees it and never redraws for it.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `strength` | `number` | `65` | How thick it is, from 0 to 100. |
| `size` | `number` | `100` | How large its banks are, from 50 to 150. |
| `height` | `number` | `60` | How far up it stands, from 0 to 100. |
| `colours` | `readonly EffectInk[]` | `['silver']` | What it is made of. With more than one, each bank takes another. |
| `wind` | `number` |  | The wind it alone is in, from -100 to 100. Left out, it is in the air all effects share. |
| `reacts` | `boolean` | `true` | A pointer stirs it. |
| `shown` | `boolean` | `true` | Lets it roll in and thin out. Gone, it costs nothing. |

<!-- /options -->

## Use

Once per screen, in the same layer as [Weather](Weather.md), and it can go with it: fog over rain is a grey day.

```svelte
{#snippet sfx()}<Fog strength={65} height={60} shown={!film} />{/snippet}
<Frame {content} {bar} {pill} {sfx} />
```

- It is thick at the foot of the screen and comes apart on its way up, and drifts slowly even without any wind. Over what stands on the page it is thinner, and it rests on the top edge of it.
- Glass is in front of it: only a little of it is seen there, so a label stays easy to read. The words of the page are behind it. At full `strength` they get paler low on the screen.
- It curls and swirls round a pointer that goes through it, like smoke behind a hand: more the faster that goes. Stirred, it stays about as thick as it was in that spot, and none comes in from beyond the edge of the screen. After some seconds it has settled. `air.linger` says how long that takes, `air.wind` where it goes, and `air.gravity` keeps it down.
- The swirl is air worked out in a coarse grid (`effects/fog-swirl.ts`), only while something stirs it. Left alone it costs nothing.
- With several `colours` each bank takes another and they run into each other: green and violet, for a Halloween night.
- With `shown` off it thins out, and then all of it is gone. Do that while a film plays.
- With reduced motion there is none at all.
- It is worked out in one point for every six px each way and spread over the screen, so a large screen costs little more than a small one. It draws with every picture for as long as it is there. The glass never redraws for it, because it is marked `data-lg-ignore`.
- What can be set is in `effectSettings.fog`. Its shape is in `effects/fog-card.ts`, how it drifts in `effects/fog.ts`.
