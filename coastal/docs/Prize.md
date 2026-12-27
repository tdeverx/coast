# Prize

<!-- options: written by `bun run docs`, from the piece itself -->

What a title won, for the one `Card` in it: the light of the stage falls on it, or everything it won hangs under it and swings when it is pointed at. It is only what stands round the card. The card stays the same card.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `won` | `boolean` | `false` | The light is on it while nobody points at another one. |
| `many` | `number` | `0` | How many hang under it, in place of the light. Above eight they are no longer counted by eye, so say it in the line too. |
| `children` | `Snippet` | required | The `Card`. |

<!-- /options -->

## Use

A concept, not approved. Stands round the one [Card](Card.md) in a row about awards.

```svelte
<Prize won><Card caption name={film.name} line="Won" art={film.tall} onclick={open} /></Prize>
<Prize many={8}><Card name={film.name} art={film.tall} onclick={open} /></Prize>
```

- With the light: everyone who was up for one prize, and one of them `won`. The light goes to the one that is pointed at, and back.
- With `many`: no light. The medal is nobody’s own statue, so it stands for any prize.
