# Side

<!-- options: written by `bun run docs`, from the piece itself -->

The right side of the screen. No box of its own: it stands on the blur layer. Its content scrolls under the blur at both ends, right to the edge. A header and a foot stay put over all of it. A page can take the place of the content, with its title and the way back in place of the header.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `open` | `boolean` | required |  |
| `label` | `string` | required |  |
| `header` | `Snippet` |  | Stays put along the top, and may take the whole side. It places itself. |
| `foot` | `Snippet` |  | Stays put in the middle of the foot, on the blur, like a button that goes back to somewhere. |
| `footed` | `boolean` | `true` | Brings the foot in, and out again. |
| `covered` | `boolean` | `false` | The header has the whole side, so the content steps out of sight and out of reach. |
| `page` | `SidePage` |  | Takes the place of the content and the header. The content stays where it was, for the way back. |
| `leave` | `number` | `0` | Room on the right of the title of a page, in px, for what stands there in another layer. |
| `onback` | `() => void` |  | The way back from a page was pressed: take `page` away. |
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

A `page` takes the place of the content and of the header, for what one button up there opens, like settings. Its title stands where the header was, with the way back beside it, and leads to the whole of it with `href`. Take `page` away again in `onback`, and when its button is pressed once more. The content underneath keeps its place.

```svelte
<Side label="Your hub" open={hub} page={at && pages[at]} leave={room} onback={() => (at = undefined)}>…</Side>
```

Each page scrolls by itself and is made anew when it opens, so what is in it can scroll to where it wants to start as it is made (`onMount`), and hears when it goes: its snippet is handed `here`, which turns false the moment it is left.
