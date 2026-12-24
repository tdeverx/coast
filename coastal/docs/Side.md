# Side

<!-- options: written by `bun run docs`, from the piece itself -->

The right side of the screen. No box of its own: it stands on the blur layer. Its content scrolls under the blur at both ends, right to the edge. A header and a foot stay put over all of it.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `open` | `boolean` | required |  |
| `label` | `string` | required |  |
| `header` | `Snippet` |  | Stays put along the top, and may take the whole side. It places itself. |
| `foot` | `Snippet` |  | Stays put in the middle of the foot, on the blur, like a button that goes back to somewhere. |
| `footed` | `boolean` | `true` | Brings the foot in, and out again. |
| `covered` | `boolean` | `false` | The header has the whole side, so the content steps out of sight and out of reach. |
| `children` | `Snippet` | required |  |

<!-- /options -->

## Use

Goes in the hub layer, with `<Edge at="right" shade />` in the blur layer behind it. Open and close both together.

```svelte
<Side label="Your hub" open={hub}>…</Side>
```

What opens it, the pill, stands over it in a layer of its own.

The content scrolls to the very top and bottom of the screen. At rest, its first and last pieces stand where the blurs end, and both come from `--reach-blur`, so they cannot drift apart. Like the blurs it goes on past the screen by `--space-section`, so no blur over it is cut off. That is built in: another project that uses it gets the same. Pieces keep the margin at the sides, only a `Section` runs past it.

It slides in step with the glass (`useMotion` in `materials/linked.svelte.ts`), on the same spring and over the same distance as the `Edge` behind it.

A `header` stays put along the top, over the content and its blurs. When it opens over the whole side, like `Switcher`, set `covered`, and the content steps out of sight until it closes.
