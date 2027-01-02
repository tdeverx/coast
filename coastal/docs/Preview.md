# Preview

<!-- options: written by `bun run docs`, from the piece itself -->

What someone sets up, small, for above its options where the side covers the page. What is larger than the room it has is drawn smaller, so all of it is in sight. `Studio` draws it by itself. Use it alone for something that is not in a `Studio`, like a film that plays on behind the side.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `art` | `string` |  | A picture behind it. |
| `low` | `boolean` | `false` | It stands at the foot, where it is when it is used, like subtitles. |
| `fill` | `boolean` | `false` | It takes all of it, from edge to edge, and says itself what stands where. |
| `page` | `boolean` | `false` | With `fill`: it is the top of a page and as high as the screen, like a `Hero`, so all of it is drawn smaller. |
| `behind` | `Snippet` |  | What it stands on, in place of a picture. |
| `children` | `Snippet` | required |  |

<!-- /options -->

## Use

Goes in the `preview` of a [Side](Side.md) that covers the page. [Studio](Studio.md) hands one over by itself, so this is only for what has the screen anyway, and is hidden by the side while someone sets it up.

```svelte
{#snippet preview()}<Preview art={film.wide} low><Words {...look}>{words}</Words></Preview>{/snippet}
<Side label="Subtitles" open preview={screen.narrow ? preview : undefined}>…</Side>
```
