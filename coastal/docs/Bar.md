# Bar

<!-- options: written by `bun run docs`, from the piece itself -->

The strip along the top: one thing on the left, one on the right, both on the edge.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `shown` | `boolean` | `true` | Lets it step aside, like when a film hides its controls. |
| `start` | `Snippet` | required |  |
| `end` | `Snippet` |  |  |
| `slot` | `HTMLElement` | `$bindable()` | The place on the right, for a piece that travels. See Traveller. |

<!-- /options -->

## Use

Goes in the bar layer. The search on the left, and on the right either `end` or a `slot` for a `Traveller`.

```svelte
<Bar shown={!watching} bind:slot={inBar}>{#snippet start()}…{/snippet}</Bar>
```
