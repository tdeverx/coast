# Frame

<!-- options: written by `bun run docs`, from the piece itself -->

The whole screen. Takes one snippet per layer and stacks them in the order of tokens/layers.ts. A layer lets the pointer through. Only what stands in it can be touched. Nothing else in the kit, or built on it, decides what sits on top of what.

No options.

<!-- /options -->

## Use

Once per app, round everything. Give each layer its content by name. Leave a layer out and it takes no part.

```svelte
<Frame {content} {bar} {hub} />
```

The order is in `tokens/layers.ts`, and only there. A layer marked `covers` puts everything under it out of reach while it holds something.

The pill has its own layer over the hub, so no blur ever covers it. It is still tabbed to before the hub, because it opens it.
