# Sky

<!-- options: written by `bun run docs`, from the piece itself -->

A stretch of sea with a lighthouse, for where there is nothing else to show. The weather says how things are, and from one to the next the sun moves, it never cuts. It is drawn, so it needs nothing to load. It fills what it stands in.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `weather` | `'dawn' \| 'clear' \| 'overcast' \| 'night' \| 'search' \| 'dark' \| 'fog' \| 'dusk'` | required | On its way, nothing yet, it did not work, something is away, trying again, no connection, no such place, still being made. |
| `moves` | `boolean` | `false` | The water, the clouds and the lamp move. Only for one as large as a hero: all glass over it is drawn along with it. |

<!-- /options -->

## Use

For where there is nothing to show and something to say. It fills what it stands in, so the words go over it, on a `Shade`. Most of the time you want an `Empty`, or a `Hero` with `sky`, which do that by themselves.

```svelte
<Sky weather="clear" />
```

| Weather | Says |
| --- | --- |
| `dawn` | It is on its way |
| `clear` | There is nothing yet, and nothing is wrong |
| `overcast` | It did not work |
| `night` | Something it needs is away, and the lamp looks out for it |
| `search` | The same, while it is trying again |
| `dark` | No connection at all, the lamp is out |
| `fog` | There is no such place |
| `dusk` | Still being made |

- The same weather always says the same thing, and the words say it too.
- It is one place. Going from one weather to the next, the sun moves and the clouds come over, so keep one `Sky` and change its `weather`.
- The sun goes on refocus, the same movement as the words that change along with it.
- `moves` is for one as large as a `Hero`. The glass over it is drawn with every one of its pictures, as with a trailer. Out of sight, or under a filled stage, it stops. Without it, it is one picture, painted once and kept.
- With reduced motion it never moves. Without a graphics card there is a glow.
- Its colours are mixes of the kit's own, in `tokens/sky.ts`. Only the violet of its nights is its own, and nothing else may use it.
