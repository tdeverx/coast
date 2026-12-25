# Bar

<!-- options: written by `bun run docs`, from the piece itself -->

The strip along the top: one thing on the left, one on the right, both on the edge.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `shown` | `boolean` | `true` | Lets it step aside, like when a film hides its controls. |
| `start` | `Snippet` |  |  |
| `end` | `Snippet` |  |  |
| `leave` | `number` | `0` | Room on the right, in px, for what stands there in another layer. |
| `width` | `number` | `$bindable(0)` | How wide what stands on the right is, to pass on as `leave`. |

<!-- /options -->

## Use

What stands on the left takes the room it needs, up to what stands on the right.

Once in the bar layer with the search, and once in the pill layer with the pill. The second one says how wide the pill is, and the first leaves that much room, so the search never runs under it.

```svelte
{#snippet bar()}<Bar shown={!watching} leave={room}>{#snippet start()}…{/snippet}</Bar>{/snippet}
{#snippet pill()}<Bar shown={!watching} bind:width={room}>{#snippet end()}…{/snippet}</Bar>{/snippet}
```
