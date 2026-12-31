# Pages

<!-- options: written by `bun run docs`, from the piece itself -->

One page after the other, as layers: the next one comes up over the one before, which steps back, and going back takes it away again. The one that leaves stays as it was and as far down as it was until it is out of sight, and where it is while the next one has nothing to show yet. With less movement the one goes out of focus while the other comes into it.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `id` | `string` | required | Which page it is. Another one turns, the same one only changes. |
| `turn` | `() => Turned` |  | How the page that is there now came about, asked once for each that comes. Without it every page comes up. |
| `empty` | `() => boolean` |  | Whether the page that comes has nothing to show yet. The one before stays for that long, but not for ever. |
| `children` | `Snippet` | required | The page. |

<!-- /options -->

## Use

Goes in the content layer, once, round whatever draws the page. It needs to know which page it is and how it came about.

```svelte
<Pages id={address} turn={() => ({ back: goesBack, side: 'down' })}>{@render page()}</Pages>
```

Every page lies on the one before. A new one comes up from the foot of the screen, on push, and the one under it steps back and dims. Going `back` takes the upper one away again, to the `side` it came from. The other way to see the same thing, like a segment that has two pages, comes in from the `left` or the `right`, and leaves that way too.

Give the same `side` to the `away` of a [Search](Search.md), and the arrow of its way back points where the page will go.

- `id` is for what is another page. What only sorts or filters it is not, so leave that out of it.
- The page that leaves is no longer told anything, and nobody can press it. It is taken away once it is out of sight, so what a page says to the rest of the screen, like a bar at the foot, has to be cleared by whoever turns the page and not when that page is gone.
- `empty` says that the page that comes has nothing to show yet. The one before then stays where it is, so nobody sees a placeholder that is gone again at once. After about half a second it comes as it is, or a press would seem to have done nothing. A page that was turned away from before it came is never seen.
- It scrolls nothing. The page that comes starts wherever the app scrolls to, and the one that leaves stays as far down as it was. Going back, say how far `down` the page was left, and it is long enough to scroll there even when not all of it is in yet.
- With less movement nothing goes anywhere: one page goes out of focus while the other comes into it.
- What measures how far down the page it stands takes off `turnedBy(node)` from `materials/turned.ts`, or it counts the way the page still has to go.
