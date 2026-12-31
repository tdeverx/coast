# Frame

<!-- options: written by `bun run docs`, from the piece itself -->

The whole screen. Takes one snippet per layer and stacks them in the order of tokens/layers.ts. A layer lets the pointer through. Only what stands in it can be touched. Nothing else in the kit, or built on it, decides what sits on top of what.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `highlight` | `string` |  | The colour of what is chosen under clear glass, and of what that glass passes over, for a person who wants their own. White without it. |
| `…` | `Partial<Record<LayerName, Snippet>>` |  |  |

<!-- /options -->

## Use

Once per app, round everything. Give each layer its content by name. Leave a layer out and it takes no part.

```svelte
<Frame {content} {bar} {hub} />
```

`highlight` is the one place for the colour of what is chosen. Hand it what a person picked, and every piece with clear glass follows at once.

```svelte
<Frame highlight={picked} {content} />
```

The order is in `tokens/layers.ts`, and only there. A layer marked `covers` puts everything under it out of reach while it holds something. The page does not scroll meanwhile, and neither while a side is open that has to close first.

While the stage is filled, every layer under it carries `data-hidden`. Whatever moves by itself down there can look for that and stand still, as the `Sky`, the `Hero` and the `Trailer` do. A browser still says that it is in sight, so that alone is not enough. `under` in `materials/under.ts` tells a piece when it begins and ends.

Over a film, only the hero's own glass, the search, the pill and the players follow it. In a layer marked `still` the glass shows it as a still picture.

On a phone held upright the page goes on under the camera and the bar along the bottom, when the app says `viewport-fit=cover`. A layer marked `clear` keeps out of there, all of it, so what stands in it needs to know nothing about that. In the others, like the page and the stage, a piece that puts something to press at the top or the foot adds `--outer-head` or `--outer-foot`. Both are 0 where there is nothing to keep clear of.

The pill has its own layer over the hub, so no blur ever covers it. It is still tabbed to before the hub, because it opens it.

Dialogs and menus need no snippet. Whatever opens one, wherever it is written down, `Frame` draws it in its own layer.
