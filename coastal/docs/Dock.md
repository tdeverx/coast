# Dock

<!-- options: written by `bun run docs`, from the piece itself -->

Stands things in their layer, always the same distance from the edge. One thing, one panel wide. Or the strip along the top, with one thing on the left, one in the middle and one on the right.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `at` | `'bottom' \| 'center' \| 'left' \| 'top'` | required | Middle of the foot, middle of the screen, the foot of the left side, or middle of the top. With `start`, `middle` or `end` it is the strip along the top. |
| `wide` | `boolean` | `false` | From edge to edge instead of one panel wide. |
| `above` | `boolean \| number` | `false` | Leaves the strip along the bottom free, for the player. Or this much of it, in px, and it goes along when that changes. |
| `shown` | `boolean` | `true` | Lets it step aside, like when a film hides its controls. |
| `aside` | `boolean` | `false` | The side is open. What stands in the `middle` moves over, to the middle of what that leaves. On a small screen the side lies over it. |
| `whole` | `boolean` | `false` | What stands in the `middle` needs the whole strip, like a search on a phone. The rest steps aside. |
| `children` | `Snippet` |  | The one thing that stands there. |
| `start` | `Snippet` |  | In place of one thing: what stands on the left of the strip along the top. It takes the room it needs, up to what stands on the right. |
| `middle` | `Snippet<[room: number \| undefined]>` |  | What stands in the middle of that strip. Without room for that it moves over, away from what stands on the right. Hears how much room there is, in px. |
| `end` | `Snippet` |  | What stands on the right of that strip. |
| `under` | `Snippet` |  | With a `middle`: a line of its own under all of that, for what has no room on the strip. |
| `leave` | `number` | `0` | Room on the right of the strip, in px, for what stands there in another layer. |
| `width` | `number` | `$bindable(0)` | How wide what stands on the right is, to pass on as `leave`. |

<!-- /options -->

## Use

For a player or a toast: one thing standing in its layer.

```svelte
<Dock at="bottom" wide><Surface material="glass" size="row">…</Surface></Dock>
```

With `start`, `middle` or `end` it is the strip along the top: one thing on the left, one in the middle, one on the right, the outer two on the edge. What stands on the left takes the room it needs, up to what stands on the right.

What stands in the `middle` is in the middle of the window for as long as there is room for that, and it is handed how much there is. With `aside` it moves over to the middle of what an open side leaves. What has no room on the strip on a phone goes in `under`, on a line of its own. With `whole` the middle has the strip to itself, like an open [Search](Search.md) on a phone, and the rest goes out of focus.

Once in the bar layer with the search, and once in the pill layer with the pill. The second one says how wide the pill is, and the first leaves that much room, so the search never runs under it.

```svelte
{#snippet bar()}<Dock at="top" shown={!watching} leave={room} aside={open}>{#snippet middle()}…{/snippet}</Dock>{/snippet}
{#snippet pill()}<Dock at="top" shown={!watching} bind:width={room}>{#snippet end()}…{/snippet}</Dock>{/snippet}
```

A toast uses `above`, so it never covers the player. For something to answer or fill in, use [Dialog](Dialog.md), which places itself.
