# Dock

<!-- options: written by `bun run docs`, from the piece itself -->

Stands things in their layer, always the same distance from the edge. One thing, one panel wide. Or the strip along the top, with one thing on the left, one beside it that can open, and one on the right.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `at` | `'bottom' \| 'center' \| 'left' \| 'top'` | required | Middle of the foot, middle of the screen, the foot of the left side, or middle of the top. With `start`, `beside` or `end` it is the strip along the top. |
| `wide` | `boolean` | `false` | From edge to edge instead of one panel wide. |
| `above` | `boolean \| number` | `false` | Leaves the strip along the bottom free, for the player. Or this much of it, in px, and it goes along when that changes. |
| `shown` | `boolean` | `true` | Lets it step aside, like when a film hides its controls. |
| `whole` | `boolean` | `false` | What stands `beside` needs the whole strip, like a search on a phone. The rest steps aside. |
| `over` | `boolean` | `false` | What stands at the `start` has opened over what stands `beside` it, like a `Fold`. That steps aside, and is back in its place after. |
| `children` | `Snippet` |  | The one thing that stands there. |
| `start` | `Snippet` |  | In place of one thing: what stands on the left of the strip along the top. It takes the room it needs, up to what stands on the right. |
| `beside` | `Snippet<[room: number \| undefined]>` |  | What stands right beside that, and can open from there. Hears how much room there is, in px. |
| `end` | `Snippet` |  | What stands on the right of that strip. |
| `under` | `Snippet` |  | With `beside`: a line of its own under all of that, for what has no room on the strip. |
| `leave` | `number` | `0` | Room on the right of the strip, in px, for what stands there in another layer. |
| `width` | `number` | `$bindable(0)` | How wide what stands on the right is, to pass on as `leave`. |

<!-- /options -->

## Use

For a player or a toast: one thing standing in its layer.

```svelte
<Dock at="bottom" wide><Surface material="glass" size="row">…</Surface></Dock>
```

With `start`, `beside` or `end` it is the strip along the top: one thing on the left, one beside that, one on the right, the outer two on the edge. What stands on the left takes the room it needs, up to what stands on the right.

What stands `beside` can open from there, like a [Search](Search.md), and is handed how much room there is. With `whole` it has the strip to itself, like an open search on a phone, and the rest goes out of focus. What has no room on the strip on a phone goes in `under`, on a line of its own. With `over` something at the start has opened over it, like a [Fold](Fold.md), and it steps aside where it stands.

Once in the bar layer with the search, and once in the pill layer with the pill. The second one says how wide the pill is, and the first leaves that much room, so the search never runs under it.

```svelte
{#snippet bar()}<Dock at="top" shown={!watching} leave={room}>{#snippet beside()}…{/snippet}</Dock>{/snippet}
{#snippet pill()}<Dock at="top" shown={!watching} bind:width={room}>{#snippet end()}…{/snippet}</Dock>{/snippet}
```

A toast uses `above`, so it never covers the player. For something to answer or fill in, use [Dialog](Dialog.md), which places itself.
